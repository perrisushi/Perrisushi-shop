-- Las noticias ilustradas pueden publicarse sin un texto adicional.
-- Solo ajusta la validación de la tabla de Noticias, sin actualizar filas.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='15s';
ALTER TABLE public.pw2_news_articles
  DROP CONSTRAINT IF EXISTS pw2_news_articles_body_check,
  DROP CONSTRAINT IF EXISTS pw2_news_articles_content_check,
  ADD CONSTRAINT pw2_news_articles_content_check CHECK (
    char_length(btrim(body)) <= 2000
    AND (char_length(btrim(body)) >= 1 OR image_webp IS NOT NULL)
  );
COMMIT;
