-- ============================================================================
-- Subscriptions & Token Timers Backend (Supabase)
-- Run this in the Supabase SQL Editor.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.subs_state (
  id TEXT PRIMARY KEY DEFAULT 'default',
  subs JSONB NOT NULL DEFAULT '[]'::jsonb,
  accts JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.subs_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public read subs_state" ON public.subs_state;
CREATE POLICY "Allow public read subs_state"
  ON public.subs_state FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow public insert subs_state" ON public.subs_state;
CREATE POLICY "Allow public insert subs_state"
  ON public.subs_state FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public update subs_state" ON public.subs_state;
CREATE POLICY "Allow public update subs_state"
  ON public.subs_state FOR UPDATE
  USING (true)
  WITH CHECK (true);

INSERT INTO public.subs_state (id, subs, accts)
VALUES ('default', '[]'::jsonb, '[]'::jsonb)
ON CONFLICT (id) DO NOTHING;
