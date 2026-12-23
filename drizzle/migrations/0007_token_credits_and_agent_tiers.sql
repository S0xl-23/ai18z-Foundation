CREATE TABLE public.agent_tiers (
  tier text PRIMARY KEY,
  rank integer NOT NULL UNIQUE,
  label text NOT NULL,
  price_credits integer NOT NULL CHECK (price_credits >= 0),
  daily_messages integer NOT NULL CHECK (daily_messages > 0),
  max_instructions integer NOT NULL CHECK (max_instructions > 0),
  max_knowledge integer NOT NULL CHECK (max_knowledge > 0)
);
GRANT SELECT ON public.agent_tiers TO anon, authenticated;
GRANT ALL ON public.agent_tiers TO service_role;
ALTER TABLE public.agent_tiers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads the tiers" ON public.agent_tiers FOR SELECT TO anon, authenticated USING (true);
INSERT INTO public.agent_tiers (tier, rank, label, price_credits, daily_messages, max_instructions, max_knowledge) VALUES
  ('basic', 0, 'Basic', 0, 100, 2000, 6000),
  ('pro', 1, 'Pro', 50, 500, 6000, 20000),
  ('max', 2, 'Max', 150, 2000, 12000, 40000);

-- One row per verified on-chain burn; the transaction signature makes a burn count once.
CREATE TABLE public.token_burns (
  signature text PRIMARY KEY,
  user_id uuid NOT NULL,
  wallet text NOT NULL,
  tokens numeric(40, 0) NOT NULL CHECK (tokens > 0),
  credits integer NOT NULL CHECK (credits >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX token_burns_user_id_idx ON public.token_burns (user_id);
GRANT SELECT ON public.token_burns TO authenticated;
GRANT ALL ON public.token_burns TO service_role;
ALTER TABLE public.token_burns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their burns" ON public.token_burns FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE TABLE public.credit_spends (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('agent_tier', 'agent_slots')),
  credits integer NOT NULL CHECK (credits > 0),
  agent_id uuid,
  detail text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX credit_spends_user_id_idx ON public.credit_spends (user_id);
GRANT SELECT ON public.credit_spends TO authenticated;
GRANT ALL ON public.credit_spends TO service_role;
ALTER TABLE public.credit_spends ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their spends" ON public.credit_spends FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

ALTER TABLE public.agents ADD COLUMN tier text NOT NULL DEFAULT 'basic' REFERENCES public.agent_tiers(tier);
CREATE INDEX agents_tier_idx ON public.agents (tier);
-- Sizes now depend on the agent's tier, so the trigger below checks them.
ALTER TABLE public.agents DROP CONSTRAINT agents_instructions_length, DROP CONSTRAINT agents_knowledge_length;

-- Agents one account may keep: 200, plus 100 for each pack bought with credits.
CREATE FUNCTION public.agent_limit(_user uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT 200 + 100 * (SELECT count(*)::integer FROM public.credit_spends s WHERE s.user_id = _user AND s.kind = 'agent_slots');
$$;
REVOKE EXECUTE ON FUNCTION public.agent_limit(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.agent_limit(uuid) TO authenticated, service_role;

CREATE FUNCTION public.enforce_agent_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  rules public.agent_tiers%ROWTYPE;
  owned integer;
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
  IF TG_OP = 'INSERT' THEN
    SELECT count(*) INTO owned FROM public.agents a WHERE a.user_id = NEW.user_id;
    IF owned >= public.agent_limit(NEW.user_id) THEN
      RAISE EXCEPTION 'This account has as many agents as it can keep.' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER agents_enforce_rules BEFORE INSERT OR UPDATE ON public.agents
  FOR EACH ROW EXECUTE FUNCTION public.enforce_agent_rules();

-- The caller's credits: earned by burning, spent on upgrades.
CREATE FUNCTION public.credit_summary()
RETURNS TABLE (earned integer, spent integer, agent_limit integer, slot_pack_credits integer, slot_pack_agents integer)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    (SELECT coalesce(sum(b.credits), 0)::integer FROM public.token_burns b WHERE b.user_id = (SELECT auth.uid())),
    (SELECT coalesce(sum(s.credits), 0)::integer FROM public.credit_spends s WHERE s.user_id = (SELECT auth.uid())),
    public.agent_limit((SELECT auth.uid())),
    50,
    100;
$$;
REVOKE EXECUTE ON FUNCTION public.credit_summary() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.credit_summary() TO authenticated, service_role;

CREATE FUNCTION public.credit_balance(_user uuid)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (SELECT coalesce(sum(b.credits), 0) FROM public.token_burns b WHERE b.user_id = _user)::integer
       - (SELECT coalesce(sum(s.credits), 0) FROM public.credit_spends s WHERE s.user_id = _user)::integer;
$$;
REVOKE EXECUTE ON FUNCTION public.credit_balance(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.credit_balance(uuid) TO service_role;

-- Moves one of the caller's agents to a higher tier for the price difference.
CREATE FUNCTION public.upgrade_agent_tier(_agent uuid, _tier text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
  have public.agent_tiers%ROWTYPE;
  want public.agent_tiers%ROWTYPE;
  cost integer;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE = '42501'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('credits:' || me::text));
  SELECT t.* INTO have FROM public.agents a JOIN public.agent_tiers t ON t.tier = a.tier
    WHERE a.id = _agent AND a.user_id = me;
  IF NOT FOUND THEN RETURN 'not_found'; END IF;
  SELECT * INTO want FROM public.agent_tiers t WHERE t.tier = _tier;
  IF NOT FOUND THEN RETURN 'not_found'; END IF;
  IF want.rank <= have.rank THEN RETURN 'same'; END IF;
  cost := want.price_credits - have.price_credits;
  IF public.credit_balance(me) < cost THEN RETURN 'credits'; END IF;
  IF cost > 0 THEN
    INSERT INTO public.credit_spends (user_id, kind, credits, agent_id, detail)
    VALUES (me, 'agent_tier', cost, _agent, have.tier || ' to ' || want.tier);
  END IF;
  UPDATE public.agents SET tier = want.tier, updated_at = now() WHERE id = _agent;
  RETURN 'ok';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.upgrade_agent_tier(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.upgrade_agent_tier(uuid, text) TO authenticated, service_role;

-- Room for 100 more agents on the caller's account, for 50 credits.
CREATE FUNCTION public.buy_agent_slots()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  me uuid := auth.uid();
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Sign in first.' USING ERRCODE = '42501'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('credits:' || me::text));
  IF public.credit_balance(me) < 50 THEN RETURN 'credits'; END IF;
  INSERT INTO public.credit_spends (user_id, kind, credits, detail) VALUES (me, 'agent_slots', 50, '100 more agents');
  RETURN 'ok';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.buy_agent_slots() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.buy_agent_slots() TO authenticated, service_role;