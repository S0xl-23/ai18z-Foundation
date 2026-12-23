ALTER TABLE public.agents
  ADD COLUMN knowledge text NOT NULL DEFAULT '',
  ADD COLUMN greeting text NOT NULL DEFAULT '';
ALTER TABLE public.agents
  ADD CONSTRAINT agents_knowledge_length CHECK (char_length(knowledge) <= 6000),
  ADD CONSTRAINT agents_greeting_length CHECK (char_length(greeting) <= 300);