CREATE TABLE public.agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  tone text NOT NULL DEFAULT 'friendly',
  response_length text NOT NULL DEFAULT 'balanced',
  instructions text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT agents_name_length CHECK (char_length(btrim(name)) BETWEEN 1 AND 40),
  CONSTRAINT agents_tone_known CHECK (tone IN ('friendly', 'professional', 'playful', 'direct')),
  CONSTRAINT agents_length_known CHECK (response_length IN ('short', 'balanced', 'detailed')),
  CONSTRAINT agents_instructions_length CHECK (char_length(instructions) <= 2000)
);
CREATE INDEX agents_user_id_idx ON public.agents (user_id, created_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.agents TO authenticated;
GRANT ALL ON public.agents TO service_role;

ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners read their agents" ON public.agents
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Owners create their agents" ON public.agents
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owners update their agents" ON public.agents
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owners delete their agents" ON public.agents
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

ALTER TABLE public.chat_threads
  ADD COLUMN agent_id uuid REFERENCES public.agents(id) ON DELETE SET NULL;
CREATE INDEX chat_threads_agent_id_idx ON public.chat_threads (agent_id);

CREATE FUNCTION public.search_chat_threads(q text)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH term AS (
    SELECT '%' || replace(replace(replace(btrim(q), '\', '\\'), '%', '\%'), '_', '\_') || '%' AS pat
  )
  SELECT t.id
  FROM public.chat_threads t, term
  WHERE t.user_id = auth.uid()
    AND btrim(q) <> ''
    AND (
      t.title ILIKE term.pat
      OR EXISTS (
        SELECT 1
        FROM public.chat_messages m,
          jsonb_array_elements(
            CASE WHEN jsonb_typeof(m.parts) = 'array' THEN m.parts ELSE '[]'::jsonb END
          ) AS part
        WHERE m.thread_id = t.id AND part->>'text' ILIKE term.pat
      )
    )
  ORDER BY t.updated_at DESC
  LIMIT 200
$$;
REVOKE EXECUTE ON FUNCTION public.search_chat_threads(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.search_chat_threads(text) TO authenticated, service_role;