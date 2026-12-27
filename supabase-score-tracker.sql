-- Run this in your Supabase SQL editor
CREATE TABLE public.game_sessions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  game_name   text NOT NULL DEFAULT 'flip7',
  players     jsonb NOT NULL DEFAULT '[]',  -- [{name, color}]
  rounds      jsonb NOT NULL DEFAULT '[]',  -- [{scores:[{playerIdx,cards[],points,busted}]}]
  finished    boolean NOT NULL DEFAULT false,
  winner      text,
  created_at  timestamptz DEFAULT now(),
  updated_at  timestamptz DEFAULT now()
);

ALTER TABLE public.game_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own sessions" ON public.game_sessions
  FOR ALL USING (auth.uid() = user_id);
