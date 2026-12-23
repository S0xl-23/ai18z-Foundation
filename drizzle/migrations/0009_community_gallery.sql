CREATE TABLE public.creator_profiles (
  user_id uuid PRIMARY KEY DEFAULT auth.uid(),
  username text NOT NULL,
  bio text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT creator_profiles_username_format CHECK (username ~ '^[a-z0-9_]{3,24}$'),
  CONSTRAINT creator_profiles_username_reserved CHECK (username NOT IN ('ai18z', 'admin', 'official', 'support', 'team', 'staff')),
  CONSTRAINT creator_profiles_bio_length CHECK (char_length(bio) <= 280)
);
CREATE UNIQUE INDEX creator_profiles_username_key ON public.creator_profiles (username);
GRANT SELECT, INSERT ON public.creator_profiles TO authenticated;
GRANT UPDATE (username, bio, updated_at) ON public.creator_profiles TO authenticated;
GRANT ALL ON public.creator_profiles TO service_role;
ALTER TABLE public.creator_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their creator profile" ON public.creator_profiles FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Owners create their creator profile" ON public.creator_profiles FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Owners update their creator profile" ON public.creator_profiles FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

CREATE TABLE public.community_agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  agent_id uuid REFERENCES public.agents(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text NOT NULL,
  category text NOT NULL,
  icon text NOT NULL DEFAULT 'star',
  tags text[] NOT NULL DEFAULT '{}',
  visibility text NOT NULL DEFAULT 'public',
  version text NOT NULL,
  likes_count integer NOT NULL DEFAULT 0,
  forks_count integer NOT NULL DEFAULT 0,
  published_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT community_agents_name_length CHECK (char_length(btrim(name)) BETWEEN 1 AND 60 AND char_length(name) <= 60),
  CONSTRAINT community_agents_description_length CHECK (char_length(btrim(description)) BETWEEN 1 AND 300 AND char_length(description) <= 300),
  CONSTRAINT community_agents_category CHECK (category IN ('research', 'software', 'productivity', 'writing', 'education', 'business', 'data', 'assistant', 'other')),
  CONSTRAINT community_agents_icon_length CHECK (char_length(icon) BETWEEN 1 AND 24),
  CONSTRAINT community_agents_tags CHECK (cardinality(tags) <= 5 AND char_length(array_to_string(tags, ',')) <= 130),
  CONSTRAINT community_agents_visibility CHECK (visibility IN ('public', 'unlisted', 'private'))
);
CREATE UNIQUE INDEX community_agents_agent_id_key ON public.community_agents (agent_id);
CREATE INDEX community_agents_owner_idx ON public.community_agents (owner_id, published_at DESC);
CREATE INDEX community_agents_public_idx ON public.community_agents (visibility, published_at DESC);
GRANT SELECT, DELETE ON public.community_agents TO authenticated;
GRANT UPDATE (name, description, category, icon, tags, visibility) ON public.community_agents TO authenticated;
GRANT ALL ON public.community_agents TO service_role;
ALTER TABLE public.community_agents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Creators read their published agents" ON public.community_agents FOR SELECT TO authenticated USING (owner_id = (select auth.uid()));
CREATE POLICY "Creators edit their published agents" ON public.community_agents FOR UPDATE TO authenticated USING (owner_id = (select auth.uid())) WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "Creators delete their published agents" ON public.community_agents FOR DELETE TO authenticated USING (owner_id = (select auth.uid()));

CREATE TABLE public.agent_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_agent_id uuid NOT NULL REFERENCES public.community_agents(id) ON DELETE CASCADE,
  version text NOT NULL,
  notes text NOT NULL DEFAULT '',
  config jsonb NOT NULL,
  changes text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT agent_versions_notes_length CHECK (char_length(notes) <= 500),
  CONSTRAINT agent_versions_unique UNIQUE (community_agent_id, version)
);
GRANT ALL ON public.agent_versions TO service_role;
ALTER TABLE public.agent_versions ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.agent_forks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  agent_id uuid NOT NULL UNIQUE REFERENCES public.agents(id) ON DELETE CASCADE,
  community_agent_id uuid REFERENCES public.community_agents(id) ON DELETE SET NULL,
  version text NOT NULL,
  source_name text NOT NULL,
  source_creator text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX agent_forks_user_idx ON public.agent_forks (user_id, created_at DESC);
CREATE INDEX agent_forks_source_idx ON public.agent_forks (community_agent_id, created_at DESC);
GRANT SELECT ON public.agent_forks TO authenticated;
GRANT ALL ON public.agent_forks TO service_role;
ALTER TABLE public.agent_forks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their forks" ON public.agent_forks FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.agent_likes (
  community_agent_id uuid NOT NULL REFERENCES public.community_agents(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (community_agent_id, user_id)
);
CREATE INDEX agent_likes_recent_idx ON public.agent_likes (community_agent_id, created_at DESC);
GRANT ALL ON public.agent_likes TO service_role;
ALTER TABLE public.agent_likes ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.community_preview_usage (
  community_agent_id uuid NOT NULL REFERENCES public.community_agents(id) ON DELETE CASCADE,
  visitor text NOT NULL,
  day date NOT NULL DEFAULT current_date,
  messages integer NOT NULL DEFAULT 0,
  PRIMARY KEY (community_agent_id, visitor, day)
);
GRANT ALL ON public.community_preview_usage TO service_role;
ALTER TABLE public.community_preview_usage ENABLE ROW LEVEL SECURITY;

-- A deleted fork no longer counts towards the original's forks.
CREATE FUNCTION public.recount_forks_after_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.community_agent_id IS NOT NULL THEN
    UPDATE public.community_agents c
    SET forks_count = (SELECT count(*) FROM public.agent_forks f WHERE f.community_agent_id = c.id)
    WHERE c.id = OLD.community_agent_id;
  END IF;
  RETURN OLD;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.recount_forks_after_delete() FROM public, anon, authenticated;
CREATE TRIGGER agent_forks_recount AFTER DELETE ON public.agent_forks
FOR EACH ROW EXECUTE FUNCTION public.recount_forks_after_delete();

-- Publishes an agent, or a new version of one already published. Only what is listed in the
-- snapshot below ever becomes public; knowledge only when the creator says so.
CREATE FUNCTION public.publish_agent(
  _agent uuid, _name text, _description text, _category text, _icon text, _tags text[],
  _visibility text, _version text, _notes text, _share_knowledge boolean
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  source public.agents%ROWTYPE;
  listing public.community_agents%ROWTYPE;
  cfg jsonb;
  prev jsonb;
  changed text[] := '{}';
  k text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'sign_in_required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO source FROM public.agents a WHERE a.id = _agent AND a.user_id = uid;
  IF NOT FOUND THEN RAISE EXCEPTION 'agent_not_found' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.creator_profiles p WHERE p.user_id = uid) THEN
    RAISE EXCEPTION 'creator_profile_required' USING ERRCODE = '23514';
  END IF;
  IF _version !~ '^[0-9]{1,4}\.[0-9]{1,4}(\.[0-9]{1,4})?$' THEN
    RAISE EXCEPTION 'version_format' USING ERRCODE = '23514';
  END IF;
  IF _visibility NOT IN ('public', 'unlisted') THEN
    RAISE EXCEPTION 'visibility_invalid' USING ERRCODE = '23514';
  END IF;
  cfg := jsonb_build_object(
    'name', btrim(_name),
    'description', btrim(_description),
    'category', _category,
    'tone', source.tone,
    'response_length', source.response_length,
    'instructions', source.instructions,
    'knowledge', CASE WHEN _share_knowledge THEN source.knowledge ELSE '' END,
    'greeting', source.greeting,
    'starters', to_jsonb(source.starters),
    'reply_language', source.reply_language,
    'focus', source.focus,
    'off_topic_reply', source.off_topic_reply
  );
  SELECT * INTO listing FROM public.community_agents c WHERE c.agent_id = _agent FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.community_agents (owner_id, agent_id, name, description, category, icon, tags, visibility, version)
    VALUES (uid, _agent, btrim(_name), btrim(_description), _category, _icon, _tags, _visibility, _version)
    RETURNING * INTO listing;
  ELSE
    IF string_to_array(_version, '.')::int[] <= string_to_array(listing.version, '.')::int[] THEN
      RAISE EXCEPTION 'version_not_newer' USING ERRCODE = '23514';
    END IF;
    SELECT v.config INTO prev FROM public.agent_versions v
    WHERE v.community_agent_id = listing.id AND v.version = listing.version;
    FOREACH k IN ARRAY ARRAY['name', 'description', 'category', 'tone', 'response_length', 'instructions',
      'knowledge', 'greeting', 'starters', 'reply_language', 'focus', 'off_topic_reply'] LOOP
      IF (prev -> k) IS DISTINCT FROM (cfg -> k) THEN changed := changed || k; END IF;
    END LOOP;
    UPDATE public.community_agents c SET
      name = btrim(_name), description = btrim(_description), category = _category, icon = _icon,
      tags = _tags, visibility = _visibility, version = _version, updated_at = now()
    WHERE c.id = listing.id;
  END IF;
  INSERT INTO public.agent_versions (community_agent_id, version, notes, config, changes)
  VALUES (listing.id, _version, btrim(coalesce(_notes, '')), cfg, changed);
  RETURN listing.id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.publish_agent(uuid, text, text, text, text, text[], text, text, text, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.publish_agent(uuid, text, text, text, text, text[], text, text, text, boolean) TO authenticated, service_role;

-- Makes an independent copy of a published agent in the caller's account.
CREATE FUNCTION public.fork_community_agent(_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  listing public.community_agents%ROWTYPE;
  cfg jsonb;
  creator text;
  basic public.agent_tiers%ROWTYPE;
  new_id uuid;
  trimmed boolean;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'sign_in_required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO listing FROM public.community_agents c
  WHERE c.id = _id AND (c.visibility IN ('public', 'unlisted') OR c.owner_id = uid);
  IF NOT FOUND THEN RAISE EXCEPTION 'listing_not_found' USING ERRCODE = '42501'; END IF;
  SELECT v.config INTO cfg FROM public.agent_versions v
  WHERE v.community_agent_id = listing.id AND v.version = listing.version;
  SELECT p.username INTO creator FROM public.creator_profiles p WHERE p.user_id = listing.owner_id;
  SELECT * INTO basic FROM public.agent_tiers t WHERE t.tier = 'basic';
  -- A copy starts on the free tier, so anything beyond it is left out.
  trimmed := char_length(cfg ->> 'instructions') > basic.max_instructions
    OR char_length(cfg ->> 'knowledge') > basic.max_knowledge
    OR jsonb_array_length(cfg -> 'starters') > 0
    OR (cfg ->> 'reply_language') <> '' OR (cfg ->> 'focus') <> '' OR (cfg ->> 'off_topic_reply') <> '';
  INSERT INTO public.agents (user_id, name, tone, response_length, instructions, knowledge, greeting)
  VALUES (
    uid, left(listing.name, 40), cfg ->> 'tone', cfg ->> 'response_length',
    left(cfg ->> 'instructions', basic.max_instructions),
    left(cfg ->> 'knowledge', basic.max_knowledge),
    left(cfg ->> 'greeting', 300)
  )
  RETURNING id INTO new_id;
  INSERT INTO public.agent_forks (user_id, agent_id, community_agent_id, version, source_name, source_creator)
  VALUES (uid, new_id, listing.id, listing.version, listing.name, coalesce(creator, ''));
  UPDATE public.community_agents c
  SET forks_count = (SELECT count(*) FROM public.agent_forks f WHERE f.community_agent_id = c.id)
  WHERE c.id = listing.id;
  RETURN jsonb_build_object('agent_id', new_id, 'trimmed', trimmed);
END;
$$;
REVOKE EXECUTE ON FUNCTION public.fork_community_agent(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.fork_community_agent(uuid) TO authenticated, service_role;

-- Likes or unlikes; one like per account, and the count is always recounted from the likes.
CREATE FUNCTION public.set_agent_like(_id uuid, _liked boolean)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  total integer;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'sign_in_required' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.community_agents c
    WHERE c.id = _id AND (c.visibility IN ('public', 'unlisted') OR c.owner_id = uid)
  ) THEN
    RAISE EXCEPTION 'listing_not_found' USING ERRCODE = '42501';
  END IF;
  IF _liked THEN
    INSERT INTO public.agent_likes (community_agent_id, user_id) VALUES (_id, uid) ON CONFLICT DO NOTHING;
  ELSE
    DELETE FROM public.agent_likes l WHERE l.community_agent_id = _id AND l.user_id = uid;
  END IF;
  UPDATE public.community_agents c
  SET likes_count = (SELECT count(*) FROM public.agent_likes l WHERE l.community_agent_id = c.id)
  WHERE c.id = _id
  RETURNING c.likes_count INTO total;
  RETURN total;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.set_agent_like(uuid, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_agent_like(uuid, boolean) TO authenticated, service_role;

-- The public gallery: public agents only, with the creator's username instead of an account id.
CREATE FUNCTION public.community_list(
  _q text DEFAULT '', _category text DEFAULT '', _sort text DEFAULT 'popular',
  _creator text DEFAULT '', _limit integer DEFAULT 12, _offset integer DEFAULT 0
)
RETURNS TABLE (
  id uuid, name text, description text, category text, icon text, tags text[], version text,
  likes integer, forks integer, published_at timestamptz, updated_at timestamptz, creator text, liked boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH search AS (
    SELECT '%' || replace(replace(replace(btrim(coalesce(_q, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%' AS pat,
      btrim(coalesce(_q, '')) = '' AS none
  )
  SELECT c.id, c.name, c.description, c.category, c.icon, c.tags, c.version,
    c.likes_count, c.forks_count, c.published_at, c.updated_at, p.username,
    EXISTS (SELECT 1 FROM public.agent_likes l WHERE l.community_agent_id = c.id AND l.user_id = auth.uid())
  FROM public.community_agents c
  JOIN public.creator_profiles p ON p.user_id = c.owner_id
  CROSS JOIN search s
  WHERE c.visibility = 'public'
    AND (coalesce(_category, '') = '' OR c.category = _category)
    AND (coalesce(_creator, '') = '' OR p.username = _creator)
    AND (s.none OR c.name ILIKE s.pat OR c.description ILIKE s.pat OR c.category ILIKE s.pat
      OR p.username ILIKE s.pat OR EXISTS (SELECT 1 FROM unnest(c.tags) t WHERE t ILIKE s.pat))
  ORDER BY
    CASE WHEN _sort = 'trending' THEN
      (SELECT count(*) FROM public.agent_likes l WHERE l.community_agent_id = c.id AND l.created_at > now() - interval '7 days')
      + 2 * (SELECT count(*) FROM public.agent_forks f WHERE f.community_agent_id = c.id AND f.created_at > now() - interval '7 days')
    END DESC NULLS LAST,
    CASE WHEN _sort = 'forked' THEN c.forks_count END DESC NULLS LAST,
    CASE WHEN _sort IN ('popular', 'trending') THEN c.likes_count END DESC NULLS LAST,
    CASE WHEN _sort IN ('popular', 'trending') THEN c.forks_count END DESC NULLS LAST,
    CASE WHEN _sort = 'updated' THEN c.updated_at END DESC NULLS LAST,
    c.published_at DESC, c.id
  LIMIT least(greatest(coalesce(_limit, 12), 1), 48) OFFSET greatest(coalesce(_offset, 0), 0);
$$;
REVOKE EXECUTE ON FUNCTION public.community_list(text, text, text, text, integer, integer) FROM public;
GRANT EXECUTE ON FUNCTION public.community_list(text, text, text, text, integer, integer) TO anon, authenticated, service_role;

-- One published agent's public page: what its creator shared, its versions and its counts.
CREATE FUNCTION public.community_agent(_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'id', c.id, 'name', c.name, 'description', c.description, 'category', c.category,
    'icon', c.icon, 'tags', to_jsonb(c.tags), 'visibility', c.visibility, 'version', c.version,
    'likes', c.likes_count, 'forks', c.forks_count,
    'published_at', c.published_at, 'updated_at', c.updated_at,
    'creator', p.username,
    'is_owner', c.owner_id = auth.uid(),
    'source_agent_id', CASE WHEN c.owner_id = auth.uid() THEN c.agent_id END,
    'liked', EXISTS (SELECT 1 FROM public.agent_likes l WHERE l.community_agent_id = c.id AND l.user_id = auth.uid()),
    'config', v.config,
    'versions', (
      SELECT jsonb_agg(jsonb_build_object(
        'version', h.version, 'notes', h.notes, 'created_at', h.created_at, 'changes', to_jsonb(h.changes)
      ) ORDER BY h.created_at DESC)
      FROM public.agent_versions h WHERE h.community_agent_id = c.id
    )
  )
  FROM public.community_agents c
  JOIN public.creator_profiles p ON p.user_id = c.owner_id
  JOIN public.agent_versions v ON v.community_agent_id = c.id AND v.version = c.version
  WHERE c.id = _id AND (c.visibility IN ('public', 'unlisted') OR c.owner_id = auth.uid());
$$;
REVOKE EXECUTE ON FUNCTION public.community_agent(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.community_agent(uuid) TO anon, authenticated, service_role;

-- A creator's public profile: nothing from the account except when it was made.
CREATE FUNCTION public.creator_profile(_username text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'username', p.username, 'bio', p.bio,
    'joined', coalesce((SELECT a.created_at FROM public.profiles a WHERE a.id = p.user_id), p.created_at),
    'agents', count(c.id), 'likes', coalesce(sum(c.likes_count), 0), 'forks', coalesce(sum(c.forks_count), 0)
  )
  FROM public.creator_profiles p
  LEFT JOIN public.community_agents c ON c.owner_id = p.user_id AND c.visibility = 'public'
  WHERE p.username = lower(_username)
  GROUP BY p.user_id;
$$;
REVOKE EXECUTE ON FUNCTION public.creator_profile(text) FROM public;
GRANT EXECUTE ON FUNCTION public.creator_profile(text) TO anon, authenticated, service_role;

-- Counts a preview message before any AI usage; only the server calls it.
CREATE FUNCTION public.claim_community_preview(_agent uuid, _visitor text, _per_visitor integer, _per_agent integer)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  total integer;
  mine integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('community_preview_usage:' || _agent::text));
  SELECT coalesce(sum(messages), 0) INTO total FROM public.community_preview_usage WHERE community_agent_id = _agent AND day = current_date;
  IF total >= _per_agent THEN RETURN 'agent'; END IF;
  SELECT messages INTO mine FROM public.community_preview_usage WHERE community_agent_id = _agent AND visitor = _visitor AND day = current_date;
  IF coalesce(mine, 0) >= _per_visitor THEN RETURN 'visitor'; END IF;
  INSERT INTO public.community_preview_usage (community_agent_id, visitor, day, messages) VALUES (_agent, _visitor, current_date, 1)
  ON CONFLICT (community_agent_id, visitor, day) DO UPDATE SET messages = public.community_preview_usage.messages + 1;
  DELETE FROM public.community_preview_usage WHERE day < current_date - 7;
  RETURN 'ok';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.claim_community_preview(uuid, text, integer, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_community_preview(uuid, text, integer, integer) TO service_role;