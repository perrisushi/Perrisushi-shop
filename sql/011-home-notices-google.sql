-- Ejecutar después de 010 si la tabla de avisos ya existe en Supabase.
BEGIN;
ALTER TABLE public.shop_home_notices
  DROP CONSTRAINT IF EXISTS shop_home_notices_notice_id_check;
ALTER TABLE public.shop_home_notices
  ADD CONSTRAINT shop_home_notices_notice_id_check
  CHECK (notice_id IN ('sele-help-v1','perruleta-classic-v1','google-login-v1'));
COMMIT;
