CREATE TABLE public.demo_usage (
  visitor text NOT NULL,
  day date NOT NULL DEFAULT current_date,
  questions integer NOT NULL DEFAULT 0,
  PRIMARY KEY (visitor, day)
);
GRANT ALL ON public.demo_usage TO service_role;
ALTER TABLE public.demo_usage ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.claim_demo_question(_visitor text, _per_visitor integer, _per_day integer)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  total integer;
  mine integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('demo_usage'));
  SELECT coalesce(sum(questions), 0) INTO total FROM public.demo_usage WHERE day = current_date;
  IF total >= _per_day THEN RETURN 'site'; END IF;
  SELECT questions INTO mine FROM public.demo_usage WHERE visitor = _visitor AND day = current_date;
  IF coalesce(mine, 0) >= _per_visitor THEN RETURN 'visitor'; END IF;
  INSERT INTO public.demo_usage (visitor, day, questions) VALUES (_visitor, current_date, 1)
  ON CONFLICT (visitor, day) DO UPDATE SET questions = public.demo_usage.questions + 1;
  DELETE FROM public.demo_usage WHERE day < current_date - 7;
  RETURN 'ok';
END;
$$;
REVOKE EXECUTE ON FUNCTION public.claim_demo_question(text, integer, integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_demo_question(text, integer, integer) TO service_role;