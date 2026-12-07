-- PerriWeb: estado persistente de las dos Perruletas.
-- Preparar y revisar antes de ejecutar en Supabase. No altera aún los sorteos antiguos.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

CREATE TABLE IF NOT EXISTS public.pw2_perruleta_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nick text NOT NULL UNIQUE REFERENCES public.shop_players(nick) ON UPDATE CASCADE ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.pw2_perruleta_users(nick)
SELECT nick FROM public.shop_players ON CONFLICT(nick) DO NOTHING;
CREATE OR REPLACE FUNCTION public.pw2_perruleta_register_user()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  INSERT INTO public.pw2_perruleta_users(nick) VALUES(NEW.nick)
    ON CONFLICT(nick) DO NOTHING;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_pw2_perruleta_register_user ON public.shop_players;
CREATE TRIGGER trg_pw2_perruleta_register_user AFTER INSERT ON public.shop_players
  FOR EACH ROW EXECUTE FUNCTION public.pw2_perruleta_register_user();

CREATE TABLE IF NOT EXISTS public.pw2_perruleta_rounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game text NOT NULL CHECK (game IN ('v4','classic')),
  number integer NOT NULL CHECK (number > 0),
  title text NOT NULL DEFAULT '',
  prize text NOT NULL DEFAULT '',
  wheel_rotation double precision NOT NULL DEFAULT 0,
  display_direct smallint NOT NULL DEFAULT 0 CHECK(display_direct BETWEEN 0 AND 3),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed')),
  winner_user_id uuid REFERENCES public.pw2_perruleta_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  UNIQUE(game, number)
);
CREATE UNIQUE INDEX IF NOT EXISTS pw2_perruleta_one_active_round
  ON public.pw2_perruleta_rounds(game) WHERE status = 'active';
INSERT INTO public.pw2_perruleta_rounds(game,number,title)
VALUES ('v4',1,'Sorteo 1'),('classic',1,'Ronda 1')
ON CONFLICT(game,number) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.pw2_perruleta_progress (
  round_id uuid NOT NULL REFERENCES public.pw2_perruleta_rounds(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES public.pw2_perruleta_users(id) ON DELETE RESTRICT,
  direct_tickets integer NOT NULL DEFAULT 0 CHECK (direct_tickets BETWEEN 0 AND 3),
  pc_tickets integer NOT NULL DEFAULT 0 CHECK (pc_tickets BETWEEN 0 AND 3),
  fragment_ticket boolean NOT NULL DEFAULT false,
  fragments_obtained integer NOT NULL DEFAULT 0 CHECK (fragments_obtained BETWEEN 0 AND 3),
  spins_remaining integer NOT NULL DEFAULT 0 CHECK (spins_remaining BETWEEN 0 AND 3),
  classic_gems jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(classic_gems) = 'object'),
  won_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(round_id, user_id),
  CHECK (direct_tickets + pc_tickets + fragment_ticket::int <= 7)
);
ALTER TABLE public.pw2_perruleta_progress
  ADD COLUMN IF NOT EXISTS fragments_obtained integer NOT NULL DEFAULT 0
    CHECK (fragments_obtained BETWEEN 0 AND 3);

CREATE TABLE IF NOT EXISTS public.pw2_perruleta_spins (
  id uuid PRIMARY KEY,
  round_id uuid NOT NULL REFERENCES public.pw2_perruleta_rounds(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES public.pw2_perruleta_users(id) ON DELETE RESTRICT,
  game text NOT NULL CHECK (game IN ('v4','classic')),
  start_rotation double precision NOT NULL,
  final_rotation double precision NOT NULL,
  prize_kind text NOT NULL,
  direct_before smallint CHECK(direct_before BETWEEN 0 AND 3),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  awarded_at timestamptz,
  CHECK (awarded_at IS NULL OR finished_at IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS pw2_perruleta_one_pending_spin
  ON public.pw2_perruleta_spins(game) WHERE awarded_at IS NULL;
CREATE INDEX IF NOT EXISTS pw2_perruleta_spins_round_user
  ON public.pw2_perruleta_spins(round_id, user_id, started_at);

-- Respeta los saldos existentes; únicamente importa sus contadores de origen.
-- Los saldos históricos superiores a los límites nuevos quedan conservados,
-- pero no permiten nuevas entregas hasta la siguiente renovación manual.
INSERT INTO public.pw2_perruleta_progress(round_id,user_id,direct_tickets,pc_tickets,fragments_obtained)
SELECT r.id,u.id,LEAST(3,GREATEST(0,i.boleto_sorteo1)),
       LEAST(3,GREATEST(0,i.boleto_sorteo2)),
       LEAST(3,GREATEST(0,i.mini_sorteo))
FROM public.pw2_perruleta_rounds r
CROSS JOIN public.pw2_perruleta_users u
JOIN public.shop_inventories i ON i.nick=u.nick
WHERE r.game='v4' AND r.status='active'
ON CONFLICT(round_id,user_id) DO NOTHING;
UPDATE public.pw2_perruleta_progress p
SET fragments_obtained=LEAST(3,GREATEST(0,i.mini_sorteo)),updated_at=now()
FROM public.pw2_perruleta_rounds r,public.pw2_perruleta_users u,public.shop_inventories i
WHERE p.round_id=r.id AND p.user_id=u.id AND i.nick=u.nick
  AND r.game='v4' AND r.status='active' AND p.fragments_obtained=0
  AND p.fragment_ticket=false AND i.mini_sorteo>0;

CREATE TABLE IF NOT EXISTS public.pw2_perruleta_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  round_id uuid NOT NULL REFERENCES public.pw2_perruleta_rounds(id) ON DELETE RESTRICT,
  actor_nick text NOT NULL REFERENCES public.shop_players(nick) ON UPDATE CASCADE ON DELETE RESTRICT,
  user_id uuid REFERENCES public.pw2_perruleta_users(id) ON DELETE RESTRICT,
  action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- La compra existente por PC continúa usando pw2_economy_operation. Su
-- registro en shop_operations incrementa el origen de la compra dentro de la
-- misma transacción; si excede tres, la compra y el cargo de PC se revierten.
CREATE OR REPLACE FUNCTION public.pw2_perruleta_count_pc_ticket()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE active_round uuid; player_id uuid; changed integer;
BEGIN
  IF NEW.action <> 'raffle-buy' THEN RETURN NEW; END IF;
  SELECT id INTO active_round FROM public.pw2_perruleta_rounds
    WHERE game='v4' AND status='active' FOR UPDATE;
  IF active_round IS NULL THEN RAISE EXCEPTION 'raffle_state'; END IF;
  IF EXISTS(SELECT 1 FROM public.pw2_perruleta_spins s
            JOIN public.pw2_perruleta_users u ON u.id=s.user_id
            WHERE s.round_id=active_round AND u.nick=NEW.nick AND s.awarded_at IS NULL)
  THEN RAISE EXCEPTION 'spin_pending'; END IF;
  INSERT INTO public.pw2_perruleta_users(nick) VALUES(NEW.nick)
    ON CONFLICT(nick) DO UPDATE SET nick=EXCLUDED.nick
    RETURNING id INTO player_id;
  INSERT INTO public.pw2_perruleta_progress(round_id,user_id)
    VALUES(active_round,player_id) ON CONFLICT DO NOTHING;
  UPDATE public.pw2_perruleta_progress SET pc_tickets=pc_tickets+1,updated_at=now()
    WHERE round_id=active_round AND user_id=player_id AND pc_tickets<3
      AND direct_tickets+pc_tickets+fragment_ticket::int<7;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 1 THEN RAISE EXCEPTION 'ticket_limit'; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_pw2_perruleta_pc_ticket ON public.shop_operations;
CREATE TRIGGER trg_pw2_perruleta_pc_ticket
  AFTER INSERT ON public.shop_operations FOR EACH ROW
  EXECUTE FUNCTION public.pw2_perruleta_count_pc_ticket();
REVOKE ALL ON FUNCTION public.pw2_perruleta_count_pc_ticket() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.pw2_perruleta_register_user() FROM PUBLIC, anon, authenticated;

-- El backend accede a estas tablas con su conexión de servidor. Ningún cliente
-- de Supabase puede leer ni modificar los registros directamente.
REVOKE ALL ON public.pw2_perruleta_users, public.pw2_perruleta_rounds,
  public.pw2_perruleta_progress, public.pw2_perruleta_spins,
  public.pw2_perruleta_audit FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SEQUENCE public.pw2_perruleta_audit_id_seq FROM PUBLIC, anon, authenticated;

COMMIT;
