ALTER TABLE public.agents ADD COLUMN share_id text;
ALTER TABLE public.agents ADD CONSTRAINT agents_share_id_format CHECK (share_id IS NULL OR share_id ~ '^[a-z0-9]{24,40}$');
CREATE UNIQUE INDEX agents_share_id_key ON public.agents (share_id) WHERE share_id IS NOT NULL;

CREATE TABLE public.shared_agent_usage (
  agent_id uuid NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  visitor text NOT NULL,
  day date NOT NULL DEFAULT current_date,
  messages integer NOT NULL DEFAULT 0,
  PRIMARY KEY (agent_id, visitor, day)
);
CREATE INDEX shared_agent_usage_day_idx ON public.shared_agent_usage (day);
GRANT ALL ON public.shared_agent_usage TO service_role;
ALTER TABLE public.shared_agent_usage ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.claim_shared_agent_message(_agent uuid, _visitor text, _per_visitor integer, _per_agent integer)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  total integer;
  mine integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('shared_agent_usage:' || _agent::text));
  SELECT coalesce(sum(messages), 0) INTO total FROM public.shared_agent_usage WHERE agent_id = _agent AND day = current_date;
  IF total >= _per_agent THEN RETURN 'agent'; END IF;
  SELECT messages INTO mine FROM public.shared_agent_usage WHERE agent_id = _agent AND visitor = _visitor AND day = current_date;
  IF coalesce(mine, 0) >= _per_visitor THEN RETURN 'visitor'; END IF;
  INSERT INTO public.shared_agent_usage (agent_id, visitor, day, messages) VALUES (_agent, _visitor, current_date, 1)
  ON CONFLICT (agent_id, visitor, day) DO UPDATE SET messages = public.shared_agent_usage.messages + 1;
  DELETE FROM public.shared_agent_usage WHERE day < current_date - 7;
  RETURN 'ok';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.claim_shared_agent_message(uuid, text, integer, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_shared_agent_message(uuid, text, integer, integer) TO service_role;