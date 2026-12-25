-- ============================================================================
-- GOL VE BILGI — Migration 0006: Voluntary YouTube Support Showcase &
-- Independent Server-Validated 4-Minute Daily Quiz Mission
-- ============================================================================
-- IMPORTANT COMPLIANCE RULE:
-- YouTube video clicks/watches/likes NEVER grant points, XP, or rewards.
-- Daily mission rewards are strictly independent and validated server-side.
-- ============================================================================

-- 1. Admin-Managed Featured YouTube Videos (Voluntary Support Only)
CREATE TABLE public.youtube_featured_videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  youtube_video_id TEXT NOT NULL CHECK (char_length(youtube_video_id) BETWEEN 5 AND 32),
  youtube_url TEXT NOT NULL,
  thumbnail_url TEXT NOT NULL,
  title_tr TEXT NOT NULL,
  title_en TEXT NOT NULL,
  description_tr TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_youtube_featured_videos_updated_at
  BEFORE UPDATE ON public.youtube_featured_videos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Admin-Managed Independent Daily Quiz Missions (Default: 4 minutes = 240s)
CREATE TABLE public.daily_missions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  title_tr TEXT NOT NULL,
  title_en TEXT NOT NULL,
  description_tr TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  required_duration_sec INT NOT NULL DEFAULT 240 CHECK (required_duration_sec >= 60 AND required_duration_sec <= 1800),
  min_correct_answers INT NOT NULL DEFAULT 3 CHECK (min_correct_answers >= 1),
  xp_reward INT NOT NULL DEFAULT 150 CHECK (xp_reward >= 0),
  score_reward INT NOT NULL DEFAULT 100 CHECK (score_reward >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_daily_missions_updated_at
  BEFORE UPDATE ON public.daily_missions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. Server-Timestamped User Daily Mission Runs (1 run per user per mission per UTC day)
CREATE TABLE public.user_daily_mission_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mission_id UUID NOT NULL REFERENCES public.daily_missions(id) ON DELETE CASCADE,
  mission_date DATE NOT NULL DEFAULT (NOW() AT TIME ZONE 'UTC')::date,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  elapsed_seconds INT NOT NULL DEFAULT 0,
  correct_answers INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed')),
  reward_granted BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (user_id, mission_id, mission_date)
);

CREATE INDEX idx_mission_runs_user_date ON public.user_daily_mission_runs(user_id, mission_date DESC);

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.youtube_featured_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_daily_mission_runs ENABLE ROW LEVEL SECURITY;

-- Public read of active featured videos; Owner full management
CREATE POLICY "yt_videos_read_active" ON public.youtube_featured_videos
  FOR SELECT USING (is_active = TRUE OR public.is_owner());
CREATE POLICY "yt_videos_manage_owner" ON public.youtube_featured_videos
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

-- Public read of active missions; Owner full management
CREATE POLICY "daily_missions_read_active" ON public.daily_missions
  FOR SELECT USING (is_active = TRUE OR public.is_owner());
CREATE POLICY "daily_missions_manage_owner" ON public.daily_missions
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

-- Users can ONLY read their own mission runs; ALL inserts/updates via Server RPCs
CREATE POLICY "mission_runs_select_own_or_owner" ON public.user_daily_mission_runs
  FOR SELECT USING (auth.uid() = user_id OR public.is_owner());

-- ============================================================================
-- Server-Authoritative Daily Mission RPCs (Timestamp Validated)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.start_daily_mission(p_mission_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_mission public.daily_missions%ROWTYPE;
  v_run public.user_daily_mission_runs%ROWTYPE;
  v_today DATE := (NOW() AT TIME ZONE 'UTC')::date;
  v_elapsed INT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to start a daily mission';
  END IF;

  SELECT * INTO v_mission FROM public.daily_missions
  WHERE id = p_mission_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active daily mission not found';
  END IF;

  INSERT INTO public.user_daily_mission_runs (user_id, mission_id, mission_date, started_at)
  VALUES (v_uid, v_mission.id, v_today, NOW())
  ON CONFLICT (user_id, mission_id, mission_date) DO NOTHING;

  SELECT * INTO v_run FROM public.user_daily_mission_runs
  WHERE user_id = v_uid AND mission_id = v_mission.id AND mission_date = v_today;

  v_elapsed := GREATEST(0, EXTRACT(EPOCH FROM (NOW() - v_run.started_at))::INT);

  RETURN jsonb_build_object(
    'run_id', v_run.id,
    'mission_id', v_mission.id,
    'started_at', v_run.started_at,
    'server_now', NOW(),
    'elapsed_seconds', v_elapsed,
    'required_duration_sec', v_mission.required_duration_sec,
    'min_correct_answers', v_mission.min_correct_answers,
    'status', v_run.status,
    'reward_granted', v_run.reward_granted
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_daily_mission_reward(
  p_run_id UUID,
  p_correct_answers INT DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_run public.user_daily_mission_runs%ROWTYPE;
  v_mission public.daily_missions%ROWTYPE;
  v_elapsed INT;
  v_server_correct INT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_run FROM public.user_daily_mission_runs
  WHERE id = p_run_id AND user_id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Mission run not found';
  END IF;

  IF v_run.reward_granted THEN
    RETURN jsonb_build_object('status', 'already_claimed', 'reward_granted', TRUE);
  END IF;

  SELECT * INTO v_mission FROM public.daily_missions WHERE id = v_run.mission_id;

  -- Authoritative server-side elapsed duration check
  v_elapsed := GREATEST(0, EXTRACT(EPOCH FROM (NOW() - v_run.started_at))::INT);
  IF v_elapsed < v_mission.required_duration_sec THEN
    RAISE EXCEPTION 'Mission duration not yet met: %s elapsed of %s required',
      v_elapsed, v_mission.required_duration_sec;
  END IF;

  -- Count verified correct quiz answers recorded by server since mission start
  SELECT COUNT(*)::INT INTO v_server_correct
  FROM public.game_answers ga
  JOIN public.game_sessions gs ON gs.id = ga.session_id
  WHERE gs.user_id = v_uid
    AND ga.is_correct = TRUE
    AND ga.answered_at >= v_run.started_at;

  IF v_server_correct < v_mission.min_correct_answers THEN
    RAISE EXCEPTION 'Minimum verified correct answers not met: % of % required',
      v_server_correct, v_mission.min_correct_answers;
  END IF;

  UPDATE public.user_daily_mission_runs
  SET completed_at = NOW(),
      elapsed_seconds = v_elapsed,
      correct_answers = v_server_correct,
      status = 'completed',
      reward_granted = TRUE
  WHERE id = v_run.id;

  INSERT INTO public.score_transactions (user_id, source, score_delta, xp_delta, is_official)
  VALUES (v_uid, 'daily_reward', v_mission.score_reward, v_mission.xp_reward, FALSE);

  UPDATE public.profiles
  SET xp = xp + v_mission.xp_reward,
      user_level = GREATEST(1, FLOOR((xp + v_mission.xp_reward) / 250.0)::INT + 1),
      last_active_at = NOW()
  WHERE id = v_uid;

  INSERT INTO public.notifications (user_id, type, title_tr, title_en, body_tr, body_en)
  VALUES (
    v_uid, 'achievement_earned',
    'Günlük Görev Tamamlandı!', 'Daily Mission Completed!',
    format('+%s XP ödülünüz hesabınıza eklendi.', v_mission.xp_reward),
    format('+%s XP reward has been credited to your account.', v_mission.xp_reward)
  );

  RETURN jsonb_build_object(
    'status', 'completed',
    'reward_granted', TRUE,
    'elapsed_seconds', v_elapsed,
    'verified_correct_answers', v_server_correct,
    'xp_reward', v_mission.xp_reward,
    'score_reward', v_mission.score_reward
  );
END;
$$;

-- Starter 4-Minute Daily Quiz Mission (Editable in Owner Studio)
INSERT INTO public.daily_missions (
  code, title_tr, title_en, description_tr, description_en,
  required_duration_sec, min_correct_answers, xp_reward, score_reward, is_active
) VALUES (
  'daily_4min_quiz',
  '4 Dakikalık Günlük Futbol Görevi',
  '4-Minute Daily Football Quiz Mission',
  'GOL VE BILGI içinde 4 dakika aktif quiz oynayın ve en az 3 doğru cevap verin.',
  'Complete 4 minutes of active quiz play inside GOL VE BILGI with at least 3 correct answers.',
  240, 3, 150, 100, TRUE
) ON CONFLICT (code) DO NOTHING;
