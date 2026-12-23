CREATE TABLE public.shared_agent_daily_stats (
  agent_id uuid NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  day date NOT NULL DEFAULT current_date,
  visitors integer NOT NULL DEFAULT 0,
  messages integer NOT NULL DEFAULT 0,
  PRIMARY KEY (agent_id, day)
);
GRANT SELECT ON public.shared_agent_daily_stats TO authenticated;
GRANT ALL ON public.shared_agent_daily_stats TO service_role;
ALTER TABLE public.shared_agent_daily_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their agents' activity" ON public.shared_agent_daily_stats
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.agents a WHERE a.id = agent_id AND a.user_id = (SELECT auth.uid())));

-- A visitor opening the public link: counted once per agent per day.
CREATE OR REPLACE FUNCTION public.record_shared_agent_visit(_agent uuid, _visitor text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  added integer;
BEGIN
  INSERT INTO public.shared_agent_usage (agent_id, visitor, day, messages) VALUES (_agent, _visitor, current_date, 0)
  ON CONFLICT (agent_id, visitor, day) DO NOTHING;
  GET DIAGNOSTICS added = ROW_COUNT;
  IF added > 0 THEN
    INSERT INTO public.shared_agent_daily_stats (agent_id, day, visitors) VALUES (_agent, current_date, 1)
    ON CONFLICT (agent_id, day) DO UPDATE SET visitors = public.shared_agent_daily_stats.visitors + 1;
  END IF;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.record_shared_agent_visit(uuid, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_shared_agent_visit(uuid, text) TO service_role;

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
  -- A visitor who writes without having been counted as a visit still counts as one.
  INSERT INTO public.shared_agent_daily_stats (agent_id, day, visitors, messages)
  VALUES (_agent, current_date, CASE WHEN mine IS NULL THEN 1 ELSE 0 END, 1)
  ON CONFLICT (agent_id, day) DO UPDATE SET
    messages = public.shared_agent_daily_stats.messages + 1,
    visitors = public.shared_agent_daily_stats.visitors + CASE WHEN mine IS NULL THEN 1 ELSE 0 END;
  DELETE FROM public.shared_agent_usage WHERE day < current_date - 7;
  RETURN 'ok';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.claim_shared_agent_message(uuid, text, integer, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_shared_agent_message(uuid, text, integer, integer) TO service_role;

-- Per-agent activity for the signed-in owner; row rules limit it to their own agents and chats.
CREATE OR REPLACE FUNCTION public.agent_activity()
RETURNS TABLE (
  agent_id uuid,
  link_visitors_week bigint,
  link_visitors_total bigint,
  link_messages_week bigint,
  link_messages_total bigint,
  chat_messages bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH link AS (
    SELECT s.agent_id AS id,
      coalesce(sum(s.visitors) FILTER (WHERE s.day > current_date - 7), 0)::bigint AS visitors_week,
      coalesce(sum(s.visitors), 0)::bigint AS visitors_total,
      coalesce(sum(s.messages) FILTER (WHERE s.day > current_date - 7), 0)::bigint AS messages_week,
      coalesce(sum(s.messages), 0)::bigint AS messages_total
    FROM public.shared_agent_daily_stats s
    GROUP BY s.agent_id
  ), chat AS (
    SELECT t.agent_id AS id, count(*)::bigint AS n
    FROM public.chat_messages m
    JOIN public.chat_threads t ON t.id = m.thread_id
    WHERE m.role = 'user'
    GROUP BY t.agent_id
  )
  SELECT coalesce(link.id, chat.id),
    coalesce(link.visitors_week, 0), coalesce(link.visitors_total, 0),
    coalesce(link.messages_week, 0), coalesce(link.messages_total, 0),
    coalesce(chat.n, 0)
  FROM link FULL JOIN chat ON link.id = chat.id;
$$;
REVOKE EXECUTE ON FUNCTION public.agent_activity() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.agent_activity() TO authenticated, service_role;