-- Ejecutar antes de publicar el frontend/backend de los avisos de Inicio.
-- Cada ID versionado puede actualizarse manualmente para volver a anunciar una novedad.
BEGIN;
CREATE TABLE IF NOT EXISTS public.shop_home_notices (
  nick text NOT NULL REFERENCES public.shop_players(nick) ON DELETE CASCADE,
  notice_id text NOT NULL CHECK (notice_id IN ('sele-help-v1','perruleta-classic-v1','google-login-v1')),
  dismissed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (nick,notice_id)
);
ALTER TABLE public.shop_home_notices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.shop_home_notices FROM anon, authenticated;
GRANT SELECT, INSERT ON public.shop_home_notices TO service_role;
COMMIT;
