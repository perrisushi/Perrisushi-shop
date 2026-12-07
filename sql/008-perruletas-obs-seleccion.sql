-- Comparte con OBS el usuario seleccionado en el menú de cada Perruleta.
-- No modifica inventarios, premios ni el historial de giros.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
ALTER TABLE public.pw2_perruleta_rounds
  ADD COLUMN IF NOT EXISTS selected_user_id uuid
    REFERENCES public.pw2_perruleta_users(id) ON DELETE RESTRICT;
COMMIT;
