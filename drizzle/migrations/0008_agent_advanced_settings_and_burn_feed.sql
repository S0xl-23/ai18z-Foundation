ALTER TABLE public.agent_tiers
  ADD COLUMN advanced boolean NOT NULL DEFAULT false,
  ADD COLUMN deep_thinking boolean NOT NULL DEFAULT false;
UPDATE public.agent_tiers SET advanced = true WHERE tier IN ('pro', 'max');
UPDATE public.agent_tiers SET deep_thinking = true WHERE tier = 'max';

ALTER TABLE public.agents
  ADD COLUMN starters text[] NOT NULL DEFAULT '{}',
  ADD COLUMN reply_language text NOT NULL DEFAULT '',
  ADD COLUMN focus text NOT NULL DEFAULT '',
  ADD COLUMN off_topic_reply text NOT NULL DEFAULT '',
  ADD COLUMN deep_thinking boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT agents_starters_count CHECK (cardinality(starters) <= 4),
  ADD CONSTRAINT agents_reply_language_length CHECK (char_length(reply_language) <= 40),
  ADD CONSTRAINT agents_focus_length CHECK (char_length(focus) <= 300),
  ADD CONSTRAINT agents_off_topic_reply_length CHECK (char_length(off_topic_reply) <= 300);

CREATE OR REPLACE FUNCTION public.enforce_agent_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  rules public.agent_tiers%ROWTYPE;
  owned integer;
  starter text;
BEGIN
  -- People using the app never set a tier themselves; only the credit functions do.
  IF current_user IN ('authenticated', 'anon') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.tier := 'basic';
    ELSIF NEW.tier IS DISTINCT FROM OLD.tier THEN
      RAISE EXCEPTION 'An agent''s tier changes only by spending credits.' USING ERRCODE = '42501';
    END IF;
  END IF;
  SELECT * INTO rules FROM public.agent_tiers t WHERE t.tier = NEW.tier;
  IF char_length(NEW.instructions) > rules.max_instructions THEN
    RAISE EXCEPTION 'Instructions are longer than this agent''s tier allows.' USING ERRCODE = '23514';
  END IF;
  IF char_length(NEW.knowledge) > rules.max_knowledge THEN
    RAISE EXCEPTION 'Knowledge is longer than this agent''s tier allows.' USING ERRCODE = '23514';
  END IF;
  -- Advanced settings belong to the tiers that include them.
  IF NOT rules.advanced AND (
    cardinality(NEW.starters) > 0 OR NEW.reply_language <> '' OR NEW.focus <> '' OR NEW.off_topic_reply <> ''
  ) THEN
    RAISE EXCEPTION 'Advanced settings need a higher tier for this agent.' USING ERRCODE = '23514';
  END IF;
  IF NOT rules.deep_thinking AND NEW.deep_thinking THEN
    RAISE EXCEPTION 'Deeper thinking needs a higher tier for this agent.' USING ERRCODE = '23514';
  END IF;
  FOREACH starter IN ARRAY NEW.starters LOOP
    IF starter IS NULL OR char_length(starter) = 0 OR char_length(starter) > 80 THEN
      RAISE EXCEPTION 'A suggested question must be 1 to 80 characters.' USING ERRCODE = '23514';
    END IF;
  END LOOP;
  IF TG_OP = 'INSERT' THEN
    SELECT count(*) INTO owned FROM public.agents a WHERE a.user_id = NEW.user_id;
    IF owned >= public.agent_limit(NEW.user_id) THEN
      RAISE EXCEPTION 'This account has as many agents as it can keep.' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Burns are public on Solana already; this shows them without saying which account made them.
CREATE FUNCTION public.burn_totals()
RETURNS TABLE (tokens bigint, burns integer, credits integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(sum(b.tokens) / 1000000, 0)::bigint, count(*)::integer, coalesce(sum(b.credits), 0)::integer
  FROM public.token_burns b;
$$;
REVOKE EXECUTE ON FUNCTION public.burn_totals() FROM public;
GRANT EXECUTE ON FUNCTION public.burn_totals() TO anon, authenticated, service_role;

CREATE FUNCTION public.recent_burns(_wallet text DEFAULT NULL)
RETURNS TABLE (signature text, wallet text, tokens bigint, credits integer, created_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT b.signature, b.wallet, (b.tokens / 1000000)::bigint, b.credits, b.created_at
  FROM public.token_burns b
  WHERE _wallet IS NULL OR b.wallet = _wallet
  ORDER BY b.created_at DESC
  LIMIT 20;
$$;
REVOKE EXECUTE ON FUNCTION public.recent_burns(text) FROM public;
GRANT EXECUTE ON FUNCTION public.recent_burns(text) TO anon, authenticated, service_role;