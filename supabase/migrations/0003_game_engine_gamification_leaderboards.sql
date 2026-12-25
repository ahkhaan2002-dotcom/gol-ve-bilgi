-- ============================================================================
-- GOL VE BILGI — Migration 0003: Server-Authoritative Game Engine,
-- Gamification (XP, Achievements) & Fair Leaderboards
-- ============================================================================

CREATE TYPE public.game_mode AS ENUM ('public_level', 'video_campaign');
CREATE TYPE public.attempt_type AS ENUM ('official', 'practice');
CREATE TYPE public.session_status AS ENUM ('active', 'completed', 'expired', 'abandoned');
CREATE TYPE public.leaderboard_scope AS ENUM ('daily', 'weekly', 'all_time', 'public_levels', 'campaign');

-- 1. Game Sessions (Server-owned; prevents score spoofing & duplicate submissions)
CREATE TABLE public.game_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mode public.game_mode NOT NULL,
  level_id UUID REFERENCES public.levels(id) ON DELETE CASCADE,
  campaign_id UUID REFERENCES public.campaigns(id) ON DELETE CASCADE,
  attempt_type public.attempt_type NOT NULL DEFAULT 'official',
  locale public.locale_code NOT NULL DEFAULT 'tr',
  status public.session_status NOT NULL DEFAULT 'active',
  total_questions INT NOT NULL DEFAULT 0,
  answered_count INT NOT NULL DEFAULT 0,
  correct_count INT NOT NULL DEFAULT 0,
  wrong_count INT NOT NULL DEFAULT 0,
  timeout_count INT NOT NULL DEFAULT 0,
  score INT NOT NULL DEFAULT 0,
  xp_earned INT NOT NULL DEFAULT 0,
  duration_ms INT NOT NULL DEFAULT 0,
  current_question_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  CONSTRAINT chk_session_target CHECK (
    (mode = 'public_level' AND level_id IS NOT NULL AND campaign_id IS NULL) OR
    (mode = 'video_campaign' AND campaign_id IS NOT NULL AND level_id IS NULL)
  )
);

CREATE INDEX idx_game_sessions_user ON public.game_sessions(user_id, started_at DESC);

-- 2. Game Answers (Unique per session + question to prevent double-answering)
CREATE TABLE public.game_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE RESTRICT,
  selected_option_id UUID REFERENCES public.answer_options(id) ON DELETE SET NULL,
  submitted_text TEXT,
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  is_timeout BOOLEAN NOT NULL DEFAULT FALSE,
  response_time_ms INT NOT NULL DEFAULT 0,
  points_awarded INT NOT NULL DEFAULT 0,
  answered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (session_id, question_id)
);

-- 3. Score Transactions Ledger (Full auditability of points & XP)
CREATE TABLE public.score_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  session_id UUID REFERENCES public.game_sessions(id) ON DELETE SET NULL,
  source TEXT NOT NULL CHECK (source IN ('public_level', 'video_campaign', 'achievement', 'daily_reward', 'admin_adjustment')),
  score_delta INT NOT NULL DEFAULT 0,
  xp_delta INT NOT NULL DEFAULT 0,
  is_official BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Achievements
CREATE TABLE public.achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE, -- e.g. first_goal, perfect_match, speed_master, video_hunter
  icon TEXT NOT NULL DEFAULT 'award',
  badge_asset_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  condition_type TEXT NOT NULL CHECK (condition_type IN (
    'games_completed', 'correct_answers', 'perfect_match',
    'fast_answers', 'levels_completed', 'campaigns_completed',
    'streak_days', 'leaderboard_rank', 'vip_exclusive'
  )),
  condition_threshold INT NOT NULL DEFAULT 1,
  xp_reward INT NOT NULL DEFAULT 50 CHECK (xp_reward >= 0),
  is_vip_exclusive BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.achievement_translations (
  achievement_id UUID NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  locale public.locale_code NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  PRIMARY KEY (achievement_id, locale)
);

CREATE TABLE public.user_achievements (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  achievement_id UUID NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, achievement_id)
);

-- 5. Leaderboards (Official Competitive — Fair for FREE and VIP alike)
CREATE TABLE public.leaderboards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope public.leaderboard_scope NOT NULL,
  campaign_id UUID REFERENCES public.campaigns(id) ON DELETE CASCADE,
  period_key TEXT NOT NULL DEFAULT 'all', -- e.g. '2026-12-24', '2026-W52', 'all'
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (scope, campaign_id, period_key)
);

CREATE TABLE public.leaderboard_entries (
  leaderboard_id UUID NOT NULL REFERENCES public.leaderboards(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  score BIGINT NOT NULL DEFAULT 0,
  correct_count INT NOT NULL DEFAULT 0,
  total_questions INT NOT NULL DEFAULT 0,
  duration_ms INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (leaderboard_id, user_id)
);

-- Deterministic Tie-Breaker Index: Highest score -> Fastest duration -> Most correct answers
CREATE INDEX idx_leaderboard_ranking
  ON public.leaderboard_entries(leaderboard_id, score DESC, duration_ms ASC, correct_count DESC);

CREATE TABLE public.leaderboard_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  leaderboard_id UUID NOT NULL REFERENCES public.leaderboards(id) ON DELETE CASCADE,
  snapshot_data JSONB NOT NULL,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Row Level Security (Strictly read-only for clients; mutations via Server RPCs)
-- ============================================================================
ALTER TABLE public.game_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.score_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievement_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leaderboards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leaderboard_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leaderboard_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sessions_read_own_or_owner" ON public.game_sessions FOR SELECT USING (auth.uid() = user_id OR public.is_owner());
CREATE POLICY "answers_read_own_or_owner" ON public.game_answers FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.game_sessions gs WHERE gs.id = session_id AND (gs.user_id = auth.uid() OR public.is_owner()))
);
CREATE POLICY "score_tx_read_own_or_owner" ON public.score_transactions FOR SELECT USING (auth.uid() = user_id OR public.is_owner());

CREATE POLICY "achievements_read_public" ON public.achievements FOR SELECT USING (is_active = TRUE OR public.is_owner());
CREATE POLICY "achievements_manage_owner" ON public.achievements FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY "achievement_tr_read" ON public.achievement_translations FOR SELECT USING (TRUE);
CREATE POLICY "achievement_tr_manage_owner" ON public.achievement_translations FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY "user_achievements_read_public" ON public.user_achievements FOR SELECT USING (TRUE);

CREATE POLICY "leaderboards_read_public" ON public.leaderboards FOR SELECT USING (TRUE);
CREATE POLICY "leaderboard_entries_read_public" ON public.leaderboard_entries FOR SELECT USING (TRUE);
CREATE POLICY "leaderboard_snapshots_read_public" ON public.leaderboard_snapshots FOR SELECT USING (TRUE);

-- ============================================================================
-- Server-Authoritative Anti-Cheat RPC: Submit Answer
-- Checks session validity, prevents double submit, enforces timer, reads
-- private question_answer_keys, computes fair score on the server.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.submit_game_answer(
  p_session_id UUID,
  p_question_id UUID,
  p_selected_option_id UUID DEFAULT NULL,
  p_submitted_text TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.game_sessions%ROWTYPE;
  v_key public.question_answer_keys%ROWTYPE;
  v_question public.questions%ROWTYPE;
  v_time_limit_sec INT := 20;
  v_base_points INT := 100;
  v_speed_bonus_enabled BOOLEAN := TRUE;
  v_elapsed_ms INT;
  v_is_timeout BOOLEAN := FALSE;
  v_is_correct BOOLEAN := FALSE;
  v_points INT := 0;
  v_explanation TEXT := '';
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_session
  FROM public.game_sessions
  WHERE id = p_session_id AND user_id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid game session';
  END IF;

  IF v_session.status <> 'active' THEN
    RAISE EXCEPTION 'Game session is not active';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.game_answers
    WHERE session_id = p_session_id AND question_id = p_question_id
  ) THEN
    RAISE EXCEPTION 'Question already answered in this session';
  END IF;

  SELECT * INTO v_question FROM public.questions WHERE id = p_question_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Question not found';
  END IF;

  -- Verify question belongs to this level or campaign & read overrides
  IF v_session.mode = 'public_level' THEN
    SELECT COALESCE(lq.override_time_limit_sec, l.time_limit_sec, v_question.default_time_limit_sec),
           COALESCE(lq.override_points, l.points_per_question, v_question.default_points),
           l.speed_bonus_enabled
    INTO v_time_limit_sec, v_base_points, v_speed_bonus_enabled
    FROM public.level_questions lq
    JOIN public.levels l ON l.id = lq.level_id
    WHERE lq.level_id = v_session.level_id AND lq.question_id = p_question_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Question does not belong to this level';
    END IF;
  ELSE
    SELECT COALESCE(cq.override_time_limit_sec, c.time_limit_sec, v_question.default_time_limit_sec),
           COALESCE(cq.override_points, c.points_per_question, v_question.default_points),
           c.speed_bonus_enabled
    INTO v_time_limit_sec, v_base_points, v_speed_bonus_enabled
    FROM public.campaign_questions cq
    JOIN public.campaigns c ON c.id = cq.campaign_id
    WHERE cq.campaign_id = v_session.campaign_id AND cq.question_id = p_question_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Question does not belong to this video campaign';
    END IF;
  END IF;

  v_elapsed_ms := GREATEST(0, EXTRACT(EPOCH FROM (NOW() - v_session.current_question_started_at)) * 1000)::INT;

  -- Allow 1500ms network latency grace period
  IF v_elapsed_ms > (v_time_limit_sec * 1000 + 1500) THEN
    v_is_timeout := TRUE;
  END IF;

  SELECT * INTO v_key FROM public.question_answer_keys WHERE question_id = p_question_id;

  IF NOT v_is_timeout THEN
    IF v_question.answer_mode = 'choice' AND p_selected_option_id IS NOT NULL THEN
      v_is_correct := (p_selected_option_id = v_key.correct_option_id);
    ELSIF v_question.answer_mode = 'typing' AND p_submitted_text IS NOT NULL THEN
      v_is_correct := LOWER(TRIM(p_submitted_text)) = ANY (
        SELECT LOWER(TRIM(ans)) FROM unnest(v_key.accepted_text_answers) AS ans
      );
    END IF;
  END IF;

  -- Fair server-side scoring (identical rules for FREE and VIP players)
  IF v_is_correct THEN
    v_points := v_base_points;
    IF v_speed_bonus_enabled THEN
      v_points := v_points + GREATEST(0, ROUND(((v_time_limit_sec * 1000.0 - v_elapsed_ms) / (v_time_limit_sec * 1000.0)) * (v_base_points * 0.5)))::INT;
    END IF;
  END IF;

  INSERT INTO public.game_answers (
    session_id, question_id, selected_option_id, submitted_text,
    is_correct, is_timeout, response_time_ms, points_awarded
  ) VALUES (
    p_session_id, p_question_id, p_selected_option_id, p_submitted_text,
    v_is_correct, v_is_timeout, v_elapsed_ms, v_points
  );

  UPDATE public.game_sessions
  SET answered_count = answered_count + 1,
      correct_count = correct_count + CASE WHEN v_is_correct THEN 1 ELSE 0 END,
      wrong_count = wrong_count + CASE WHEN (NOT v_is_correct AND NOT v_is_timeout) THEN 1 ELSE 0 END,
      timeout_count = timeout_count + CASE WHEN v_is_timeout THEN 1 ELSE 0 END,
      score = score + v_points,
      duration_ms = duration_ms + v_elapsed_ms,
      current_question_started_at = NOW()
  WHERE id = p_session_id;

  SELECT COALESCE(explanation_text, '') INTO v_explanation
  FROM public.question_translations
  WHERE question_id = p_question_id AND locale = v_session.locale;

  RETURN jsonb_build_object(
    'is_correct', v_is_correct,
    'is_timeout', v_is_timeout,
    'points_awarded', v_points,
    'correct_option_id', v_key.correct_option_id,
    'explanation', v_explanation
  );
END;
$$;
