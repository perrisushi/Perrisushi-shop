-- Corte único a Boleto 3. Ejecutar como propietario de la BD antes del backend nuevo.
-- No borra historial, PC, gemas, fragmentos ni giros. Archiva saldos antiguos para recuperación.
BEGIN;
SET LOCAL lock_timeout='10s';
SET LOCAL statement_timeout='60s';
SELECT pg_advisory_xact_lock(hashtextextended('pw2:shared-games-economy',0));
CREATE TABLE IF NOT EXISTS public.pw2_ticket_v3_cutover (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), applied_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.pw2_ticket_v3_backup (
 nick text PRIMARY KEY, old_ticket1 integer, old_ticket2 integer, active_progress jsonb,
 saved_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pw2_ticket_v3_cutover ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pw2_ticket_v3_backup ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pw2_ticket_v3_cutover,public.pw2_ticket_v3_backup FROM PUBLIC,anon,authenticated;
ALTER TABLE public.shop_inventories ADD COLUMN IF NOT EXISTS boleto_sorteo3 integer NOT NULL DEFAULT 0 CHECK(boleto_sorteo3 BETWEEN 0 AND 7);
ALTER TABLE public.pw2_raffles DROP CONSTRAINT IF EXISTS pw2_raffles_ticket_field_check;
ALTER TABLE public.pw2_raffles ADD CONSTRAINT pw2_raffles_ticket_field_check CHECK(ticket_field IN ('boleto_sorteo2','boleto_sorteo3','mini_sorteo'));
ALTER TABLE public.pw2_raffle_ticket_reservations DROP CONSTRAINT IF EXISTS pw2_raffle_ticket_reservations_ticket_field_check;
ALTER TABLE public.pw2_raffle_ticket_reservations ADD CONSTRAINT pw2_raffle_ticket_reservations_ticket_field_check CHECK(ticket_field IN ('boleto_sorteo2','boleto_sorteo3','mini_sorteo'));

CREATE OR REPLACE FUNCTION public.pw2_economy_operation(
 p_nick text,p_operation uuid,p_action text,p_price integer DEFAULT NULL,p_max integer DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public
SET lock_timeout='5s' SET statement_timeout='8s'
AS $$
DECLARE
 op text := 'pw2:economy:'||p_operation::text;
 prior public.shop_operations%ROWTYPE;
 inv public.shop_inventories%ROWTYPE;
 result jsonb;
 reserved bigint; paid integer;
 request jsonb := jsonb_build_object('price',p_price,'max',p_max);
BEGIN
 IF p_operation IS NULL OR p_nick IS NULL OR length(p_nick) NOT BETWEEN 1 AND 80
  OR p_action NOT IN ('random-redeem','raffle-buy') OR p_action IS NULL THEN
  RAISE EXCEPTION 'invalid_operation';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('pw2:shared-games-economy',0));
 PERFORM pg_advisory_xact_lock(hashtextextended(op,0));
 -- Autorización ANTES de devolver cualquier recibo, también si ya existe.
 PERFORM 1 FROM public.shop_access WHERE nick=p_nick AND active IS TRUE FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'account_inactive'; END IF;
 PERFORM 1 FROM public.shop_players WHERE nick=p_nick AND active IS TRUE FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'account_inactive'; END IF;
 PERFORM public.pw2_assert_account_available(p_nick);
 -- Ningún canje nuevo ni repetición por esta RPC. Historial: consultas de solo lectura.
 IF p_action='random-redeem' THEN RAISE EXCEPTION 'operation_disabled'; END IF;
 PERFORM public.pw2_assert_service_available('raffles');
 SELECT * INTO prior FROM public.shop_operations WHERE operation_id=op;
 IF FOUND THEN
  IF prior.nick<>p_nick OR prior.action<>p_action OR prior.response->'request' IS DISTINCT FROM request THEN
   RAISE EXCEPTION 'operation_conflict';
  END IF;
  RETURN prior.response->'result';
 END IF;
 SELECT * INTO inv FROM public.shop_inventories WHERE nick=p_nick FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'inventory_missing'; END IF;
 IF p_price IS NULL OR p_price<=0 OR p_max IS NULL OR p_max<1 THEN
  RAISE EXCEPTION 'raffle_policy_missing';
 END IF;
 -- Regla fija de servidor: un cliente nunca puede elevar el máximo a 100.
 IF p_max>4 THEN RAISE EXCEPTION 'ticket_limit'; END IF;
 IF inv.pc IS NULL OR inv.pc<p_price THEN RAISE EXCEPTION 'insufficient_balance'; END IF;
 IF inv.boleto_sorteo3 IS NULL OR inv.boleto_sorteo3<0 THEN RAISE EXCEPTION 'invalid_balance'; END IF;
 -- Los boletos reservados siguen contando hasta resolver el sorteo; no contar históricos resueltos.
 SELECT coalesce(sum(e.tickets),0) INTO reserved
 FROM public.pw2_raffle_entries e JOIN public.pw2_raffles r ON r.id=e.raffle_id
 WHERE e.nick=p_nick AND r.ticket_field='boleto_sorteo3' AND r.state IN ('draft','open','closed');
 SELECT coalesce(p.pc_tickets,0) INTO paid
 FROM public.pw2_perruleta_rounds r LEFT JOIN public.pw2_perruleta_users u ON u.nick=p_nick
 LEFT JOIN public.pw2_perruleta_progress p ON p.round_id=r.id AND p.user_id=u.id
 WHERE r.game='v4' AND r.status='active';
 IF NOT FOUND THEN RAISE EXCEPTION 'raffle_state'; END IF;
 IF coalesce(paid,0)+reserved>=p_max OR inv.boleto_sorteo3>=7 THEN RAISE EXCEPTION 'ticket_limit'; END IF;
 UPDATE public.shop_inventories SET pc=pc-p_price,boleto_sorteo3=boleto_sorteo3+1,updated_at=now()
  WHERE nick=p_nick RETURNING * INTO inv;
 UPDATE public.shop_public_users SET pc=inv.pc,updated_at=now() WHERE nick=p_nick;
 INSERT INTO public.shop_activity(nick,game,result,details,created_at)
  VALUES(p_nick,'Tienda','Compra Boleto 3','1 boleto por '||p_price::text||' PC',now());
 result:=jsonb_build_object('ok',true,'operationId',p_operation,'kind',p_action,'pc',inv.pc,'tickets',inv.boleto_sorteo3);
 INSERT INTO public.shop_operations(operation_id,action,nick,response,created_at)
  VALUES(op,p_action,p_nick,jsonb_build_object('request',request,'result',result),now());
 RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.pw2_economy_status()
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog,public
AS $$ SELECT jsonb_build_object('version',3,'transactional',true); $$;

CREATE OR REPLACE FUNCTION public.pw2_perruleta_assert_balance()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE player_nick text; active_round uuid; inv record; counters record;
BEGIN
  IF TG_TABLE_NAME = 'shop_inventories' THEN
    player_nick := NEW.nick;
  ELSE
    SELECT nick INTO player_nick FROM public.pw2_perruleta_users
      WHERE id=COALESCE(NEW.user_id,OLD.user_id);
  END IF;
  SELECT id INTO active_round FROM public.pw2_perruleta_rounds
    WHERE game='v4' AND status='active';
  IF active_round IS NULL THEN RETURN NULL; END IF;
  SELECT boleto_sorteo3,mini_sorteo INTO inv
    FROM public.shop_inventories WHERE nick=player_nick;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT direct_tickets,pc_tickets,fragment_ticket,fragments_obtained INTO counters
    FROM public.pw2_perruleta_progress p
    JOIN public.pw2_perruleta_users u ON u.id=p.user_id
    WHERE p.round_id=active_round AND u.nick=player_nick;
  IF inv.boleto_sorteo3 <> COALESCE(counters.direct_tickets,0) + COALESCE(counters.pc_tickets,0) + COALESCE(counters.fragment_ticket,false)::int
    OR inv.mini_sorteo <> COALESCE(counters.fragments_obtained,0) - 3*COALESCE(counters.fragment_ticket,false)::int
  THEN RAISE EXCEPTION 'perruleta_balance_mismatch'; END IF;
  RETURN NULL;
END $$;


DO $cutover$
BEGIN
 IF EXISTS(SELECT 1 FROM public.pw2_ticket_v3_cutover WHERE singleton) THEN RETURN; END IF;
 IF EXISTS(SELECT 1 FROM public.pw2_perruleta_spins WHERE game='v4' AND awarded_at IS NULL)
 THEN RAISE EXCEPTION 'Hay giros pendientes: liquidar antes del corte'; END IF;
 IF EXISTS(SELECT 1 FROM public.pw2_raffle_entries e JOIN public.pw2_raffles r ON r.id=e.raffle_id
   WHERE r.ticket_field='boleto_sorteo2' AND r.state IN ('draft','open','closed'))
 THEN RAISE EXCEPTION 'Hay inscripciones antiguas sin resolver: revisar antes del corte'; END IF;
 IF EXISTS(SELECT 1 FROM public.shop_inventories WHERE boleto_sorteo3<>0)
 THEN RAISE EXCEPTION 'Boleto 3 ya contiene saldos sin registro de corte'; END IF;
 INSERT INTO public.pw2_ticket_v3_backup(nick,old_ticket1,old_ticket2,active_progress)
 SELECT i.nick,i.boleto_sorteo1,i.boleto_sorteo2,
  (SELECT to_jsonb(p) FROM public.pw2_perruleta_progress p JOIN public.pw2_perruleta_users u ON u.id=p.user_id
   JOIN public.pw2_perruleta_rounds r ON r.id=p.round_id WHERE u.nick=i.nick AND r.game='v4' AND r.status='active')
 FROM public.shop_inventories i
 WHERE coalesce(i.boleto_sorteo1,0)<>0 OR coalesce(i.boleto_sorteo2,0)<>0
 ON CONFLICT(nick) DO NOTHING;
 UPDATE public.shop_inventories SET boleto_sorteo1=0,boleto_sorteo2=0,updated_at=now()
 WHERE coalesce(boleto_sorteo1,0)<>0 OR coalesce(boleto_sorteo2,0)<>0;
 UPDATE public.pw2_perruleta_progress p SET direct_tickets=0,pc_tickets=0,fragment_ticket=false,
  fragments_obtained=coalesce(i.mini_sorteo,0),updated_at=now()
 FROM public.pw2_perruleta_rounds r,public.pw2_perruleta_users u,public.shop_inventories i
 WHERE p.round_id=r.id AND r.game='v4' AND r.status='active' AND p.user_id=u.id AND i.nick=u.nick;
 UPDATE public.pw2_perruleta_rounds SET display_direct=0 WHERE game='v4' AND status='active';
 UPDATE public.pw2_raffles SET ticket_field='boleto_sorteo3',version=version+1
 WHERE ticket_field='boleto_sorteo2' AND state IN ('draft','open','closed');
 INSERT INTO public.pw2_ticket_v3_cutover(singleton) VALUES(true);
END $cutover$;
COMMIT;
