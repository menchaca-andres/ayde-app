-- Migracion 000007: Permite asociar una fotografia optimizada (recursos_multimedia)
-- a cualquier hito o recuerdo en el modulo de Contador.

ALTER TABLE public.hitos
  ADD COLUMN IF NOT EXISTS foto_recurso_id uuid NULL
  REFERENCES public.recursos_multimedia (id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_hitos_foto_recurso
  ON public.hitos (foto_recurso_id)
  WHERE foto_recurso_id IS NOT NULL;
