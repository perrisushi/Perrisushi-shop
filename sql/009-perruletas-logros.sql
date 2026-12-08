-- Logros permanentes de las Perruletas. Ejecutar una vez en Supabase.
-- Las cantidades se calculan desde el historial existente; no se crean contadores paralelos.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

CREATE OR REPLACE FUNCTION public.pw2_perruleta_refresh_achievements(p_user_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  player_nick text;
  unlocked text[] := ARRAY[]::text[];
  gem text;
  gem_count integer;
  collectors integer := 0;
  spins_total integer;
  coins_total integer;
  wins_total integer;
  winner record;
  streak integer := 0;
  best_streak integer := 0;
  achievement_id text;
BEGIN
  SELECT nick INTO player_nick FROM public.pw2_perruleta_users WHERE id=p_user_id;
  IF player_nick IS NULL THEN RETURN; END IF;

  FOREACH gem IN ARRAY ARRAY['amarilla','naranja','morada','rosa','azul'] LOOP
    SELECT COALESCE(MAX((p.classic_gems->>gem)::integer),0) INTO gem_count
    FROM public.pw2_perruleta_progress p
    JOIN public.pw2_perruleta_rounds r ON r.id=p.round_id
    WHERE r.game='classic' AND p.user_id=p_user_id;
    IF gem_count>=10 THEN
      unlocked:=array_append(unlocked,'classic_coleccionista_'||gem);
      collectors:=collectors+1;
    END IF;
  END LOOP;
  IF collectors=5 THEN unlocked:=array_append(unlocked,'classic_arcoiris_gemantico'); END IF;
  IF EXISTS(SELECT 1 FROM public.pw2_perruleta_rounds WHERE game='classic' AND winner_user_id=p_user_id)
    THEN unlocked:=array_append(unlocked,'classic_senor_gemas'); END IF;

  SELECT COUNT(*)::integer, COUNT(*) FILTER (WHERE prize_kind='coins')::integer
  INTO spins_total,coins_total
  FROM public.pw2_perruleta_spins
  WHERE game='v4' AND user_id=p_user_id AND awarded_at IS NOT NULL;
  IF spins_total>=500 THEN unlocked:=array_append(unlocked,'v4_fan_perruleta'); END IF;
  IF coins_total>=100 THEN unlocked:=array_append(unlocked,'v4_me_gustan_arcades'); END IF;

  SELECT COUNT(*)::integer INTO wins_total FROM public.pw2_perruleta_rounds
  WHERE game='v4' AND winner_user_id=p_user_id;
  IF wins_total>=1 THEN unlocked:=array_append(unlocked,'v4_ganador_perruleta'); END IF;
  IF wins_total>=3 THEN unlocked:=array_append(unlocked,'v4_triganador'); END IF;

  -- Un sorteo 4.0 cerrado sin que gane este usuario rompe la racha.
  FOR winner IN SELECT winner_user_id FROM public.pw2_perruleta_rounds
                WHERE game='v4' AND status='closed' ORDER BY number LOOP
    IF winner.winner_user_id=p_user_id THEN streak:=streak+1; ELSE streak:=0; END IF;
    best_streak:=GREATEST(best_streak,streak);
  END LOOP;
  IF best_streak>=3 THEN unlocked:=array_append(unlocked,'v4_suertudo'); END IF;

  INSERT INTO public.shop_profiles(nick) VALUES(player_nick) ON CONFLICT(nick) DO NOTHING;
  FOREACH achievement_id IN ARRAY unlocked LOOP
    UPDATE public.shop_profiles
       SET achievements=achievements||to_jsonb(ARRAY[achievement_id]),updated_at=now()
     WHERE nick=player_nick AND NOT achievements ? achievement_id;
    UPDATE public.shop_public_users
       SET achievements=achievements||to_jsonb(ARRAY[achievement_id]),updated_at=now()
     WHERE nick=player_nick AND NOT achievements ? achievement_id;
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.pw2_perruleta_achievement_trigger()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE round_game text;
BEGIN
  IF TG_TABLE_NAME='pw2_perruleta_progress' THEN
    SELECT game INTO round_game FROM public.pw2_perruleta_rounds WHERE id=NEW.round_id;
    IF round_game='classic' THEN PERFORM public.pw2_perruleta_refresh_achievements(NEW.user_id); END IF;
  ELSIF TG_TABLE_NAME='pw2_perruleta_spins' THEN
    IF NEW.game='v4' AND NEW.awarded_at IS NOT NULL THEN
      PERFORM public.pw2_perruleta_refresh_achievements(NEW.user_id);
    END IF;
  ELSIF NEW.winner_user_id IS NOT NULL THEN
    PERFORM public.pw2_perruleta_refresh_achievements(NEW.winner_user_id);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_pw2_perruleta_achievements_progress ON public.pw2_perruleta_progress;
CREATE TRIGGER trg_pw2_perruleta_achievements_progress
  AFTER INSERT OR UPDATE OF classic_gems ON public.pw2_perruleta_progress
  FOR EACH ROW EXECUTE FUNCTION public.pw2_perruleta_achievement_trigger();
DROP TRIGGER IF EXISTS trg_pw2_perruleta_achievements_spin ON public.pw2_perruleta_spins;
CREATE TRIGGER trg_pw2_perruleta_achievements_spin
  AFTER UPDATE OF awarded_at ON public.pw2_perruleta_spins
  FOR EACH ROW WHEN (OLD.awarded_at IS NULL AND NEW.awarded_at IS NOT NULL)
  EXECUTE FUNCTION public.pw2_perruleta_achievement_trigger();
DROP TRIGGER IF EXISTS trg_pw2_perruleta_achievements_winner ON public.pw2_perruleta_rounds;
CREATE TRIGGER trg_pw2_perruleta_achievements_winner
  AFTER UPDATE OF winner_user_id ON public.pw2_perruleta_rounds
  FOR EACH ROW WHEN (NEW.winner_user_id IS NOT NULL AND OLD.winner_user_id IS DISTINCT FROM NEW.winner_user_id)
  EXECUTE FUNCTION public.pw2_perruleta_achievement_trigger();

-- Reconoce también logros ya cumplidos antes de instalar esta migración.
SELECT public.pw2_perruleta_refresh_achievements(id) FROM public.pw2_perruleta_users;
REVOKE ALL ON FUNCTION public.pw2_perruleta_refresh_achievements(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.pw2_perruleta_achievement_trigger() FROM PUBLIC, anon, authenticated;
COMMIT;
