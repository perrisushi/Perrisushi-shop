-- Ejecutar solo en el mismo PostgreSQL que las sesiones de PerriWeb.
-- El acceso pasa por el backend. No se publica esta tabla en el cliente.
BEGIN;
CREATE TABLE IF NOT EXISTS public.pw2_news_articles (
  id uuid PRIMARY KEY,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 100),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000),
  published_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  published_by text NOT NULL,
  updated_by text NOT NULL
);
ALTER TABLE public.pw2_news_articles
  ADD COLUMN IF NOT EXISTS image_webp bytea CHECK (octet_length(image_webp) BETWEEN 26 AND 196608),
  ADD COLUMN IF NOT EXISTS rich_body jsonb CHECK (jsonb_typeof(rich_body)='array' AND octet_length(rich_body::text)<=24000);
CREATE INDEX IF NOT EXISTS pw2_news_published_order ON public.pw2_news_articles (published_at DESC,id DESC);
ALTER TABLE public.pw2_news_articles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pw2_news_articles FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.pw2_news_articles TO service_role;
CREATE TABLE IF NOT EXISTS public.pw2_news_seen (
  nick text NOT NULL,
  article_id uuid NOT NULL REFERENCES public.pw2_news_articles(id) ON DELETE CASCADE,
  PRIMARY KEY (nick, article_id)
);
ALTER TABLE public.pw2_news_seen ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pw2_news_seen FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.pw2_news_seen TO service_role;
COMMIT;
