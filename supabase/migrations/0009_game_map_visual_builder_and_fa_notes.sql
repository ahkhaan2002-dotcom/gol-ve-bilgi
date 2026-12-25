-- ============================================================================
-- GOL VE BILGI - Migration 0009:
-- 1. Owner-configurable Game Map mode ('adventure' | 'grid')
-- 2. Stage star thresholds, pass score, total timer & difficulty multiplier
-- 3. Visual Quiz Builder layout_config JSONB on questions
-- 4. Staff-only internal Persian translation tables (NEVER exposed to players)
-- 5. Server-side unlock check & Turkish-only public game map RPCs
-- Strictly additive — preserves all existing tables, users, scores & data.
-- ============================================================================

-- 1. Map display mode in studio_settings ('adventure' | 'grid')
ALTER TABLE public.studio_settings
  ADD COLUMN IF NOT EXISTS map_display_mode TEXT NOT NULL DEFAULT 'adventure'
  CHECK (map_display_mode IN ('adventure', 'grid'));

-- 2. Stage progression, star thresholds, pass score & difficulty multiplier
ALTER TABLE public.levels
  ADD COLUMN IF NOT EXISTS pass_min_score INT NOT NULL DEFAULT 100 CHECK (pass_min_score >= 0),
  ADD COLUMN IF NOT EXISTS star_1_min_score INT NOT NULL DEFAULT 100 CHECK (star_1_min_score >= 0),
  ADD COLUMN IF NOT EXISTS star_2_min_score INT NOT NULL DEFAULT 200 CHECK (star_2_min_score >= 0),
  ADD COLUMN IF NOT EXISTS star_3_min_score INT NOT NULL DEFAULT 300 CHECK (star_3_min_score >= 0),
  ADD COLUMN IF NOT EXISTS total_time_limit_sec INT CHECK (total_time_limit_sec IS NULL OR total_time_limit_sec >= 15),
  ADD COLUMN IF NOT EXISTS difficulty_points_multiplier NUMERIC(4,2) NOT NULL DEFAULT 1.00;

-- 3. Visual Quiz Editor layout & appearance configuration on questions
ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS layout_config JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 4. Additional question types for comparative & multi-step quizzes
ALTER TYPE public.question_type ADD VALUE IF NOT EXISTS 'image_comparison';
ALTER TYPE public.question_type ADD VALUE IF NOT EXISTS 'multi_step';

-- 5. Staff-only Internal Persian Notes (ZERO player SELECT policies)
CREATE TABLE IF NOT EXISTS public.question_internal_notes (
  question_id UUID PRIMARY KEY REFERENCES public.questions(id) ON DELETE CASCADE,
  prompt_fa TEXT NOT NULL DEFAULT '',
  explanation_fa TEXT NOT NULL DEFAULT '',
  editor_note_fa TEXT NOT NULL DEFAULT '',
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.level_internal_notes (
  level_id UUID PRIMARY KEY REFERENCES public.levels(id) ON DELETE CASCADE,
  title_fa TEXT NOT NULL DEFAULT '',
  description_fa TEXT NOT NULL DEFAULT '',
  editor_note_fa TEXT NOT NULL DEFAULT '',
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.campaign_internal_notes (
  campaign_id UUID PRIMARY KEY REFERENCES public.campaigns(id) ON DELETE CASCADE,
  title_fa TEXT NOT NULL DEFAULT '',
  description_fa TEXT NOT NULL DEFAULT '',
  editor_note_fa TEXT NOT NULL DEFAULT '',
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.question_internal_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.level_internal_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_internal_notes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "q_internal_fa_staff_only" ON public.question_internal_notes;
CREATE POLICY "q_internal_fa_staff_only" ON public.question_internal_notes
  FOR ALL USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "l_internal_fa_staff_only" ON public.level_internal_notes;
CREATE POLICY "l_internal_fa_staff_only" ON public.level_internal_notes
  FOR ALL USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "c_internal_fa_staff_only" ON public.campaign_internal_notes;
CREATE POLICY "c_internal_fa_staff_only" ON public.campaign_internal_notes
  FOR ALL USING (public.is_staff(auth.uid()))
  WITH CHECK (public.is_staff(auth.uid()));

-- 6. Server-side Level Unlock Verification RPC
CREATE OR REPLACE FUNCTION public.check_level_unlocked(p_level_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_lvl RECORD;
  v_prev_prog RECORD;
  v_prog RECORD;
  v_unlocked BOOLEAN := FALSE;
  v_stars INT := 0;
BEGIN
  SELECT * INTO v_lvl FROM public.levels WHERE id = p_level_id AND status = 'published';
  IF NOT FOUND THEN
    RETURN jsonb_build_object('unlocked', FALSE, 'reason', 'level_not_published');
  END IF;

  IF v_lvl.prerequisite_level_id IS NULL THEN
    v_unlocked := TRUE;
  ELSIF v_uid IS NOT NULL THEN
    SELECT * INTO v_prev_prog
    FROM public.user_level_progress
    WHERE user_id = v_uid AND level_id = v_lvl.prerequisite_level_id;

    IF FOUND AND (v_prev_prog.is_completed OR v_prev_prog.best_official_score >= v_lvl.min_unlock_score) THEN
      v_unlocked := TRUE;
    END IF;
  END IF;

  IF v_uid IS NOT NULL THEN
    SELECT * INTO v_prog
    FROM public.user_level_progress
    WHERE user_id = v_uid AND level_id = p_level_id;
    IF FOUND THEN
      IF v_prog.best_official_score >= v_lvl.star_3_min_score THEN v_stars := 3;
      ELSIF v_prog.best_official_score >= v_lvl.star_2_min_score THEN v_stars := 2;
      ELSIF v_prog.best_official_score >= v_lvl.star_1_min_score THEN v_stars := 1;
      END IF;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'unlocked', v_unlocked,
    'is_completed', COALESCE(v_prog.is_completed, FALSE),
    'best_score', COALESCE(v_prog.best_official_score, 0),
    'stars_earned', v_stars,
    'attempts_used', COALESCE(v_prog.official_attempts_used, 0),
    'max_attempts', v_lvl.max_official_attempts,
    'allow_retry', v_lvl.allow_practice_replay
  );
END;
$$;

-- 7. Turkish-only Public Game Map RPC (NEVER selects or returns Persian internal notes)
CREATE OR REPLACE FUNCTION public.get_public_game_map()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_mode TEXT := 'adventure';
  v_categories JSONB;
  v_levels JSONB;
  v_campaigns JSONB;
BEGIN
  SELECT COALESCE(map_display_mode, 'adventure') INTO v_mode
  FROM public.studio_settings WHERE id = 1;

  SELECT COALESCE(jsonb_agg(cat_row ORDER BY cat_row.sort_order), '[]'::jsonb)
  INTO v_categories
  FROM (
    SELECT
      c.id,
      c.slug,
      c.icon,
      c.sort_order,
      COALESCE(ct.name, c.slug) AS title_tr,
      COALESCE(ct.description, '') AS description_tr
    FROM public.question_categories c
    LEFT JOIN public.question_category_translations ct
      ON ct.category_id = c.id AND ct.locale = 'tr'
    WHERE c.is_active = TRUE
  ) AS cat_row;

  SELECT COALESCE(jsonb_agg(lvl_row ORDER BY lvl_row.level_number), '[]'::jsonb)
  INTO v_levels
  FROM (
    SELECT
      l.id,
      l.category_id,
      l.slug,
      l.level_number,
      l.difficulty,
      l.time_limit_sec,
      l.total_time_limit_sec,
      l.points_per_question,
      l.pass_min_score,
      l.star_1_min_score,
      l.star_2_min_score,
      l.star_3_min_score,
      l.prerequisite_level_id,
      l.min_unlock_score,
      l.allow_practice_replay,
      l.max_official_attempts,
      COALESCE(lt.title, 'Bölüm ' || l.level_number) AS title_tr,
      COALESCE(lt.short_description, '') AS description_tr,
      (SELECT COUNT(*) FROM public.level_questions lq WHERE lq.level_id = l.id) AS question_count,
      CASE
        WHEN l.prerequisite_level_id IS NULL THEN TRUE
        WHEN v_uid IS NULL THEN FALSE
        ELSE EXISTS (
          SELECT 1 FROM public.user_level_progress prev
          WHERE prev.user_id = v_uid
            AND prev.level_id = l.prerequisite_level_id
            AND (prev.is_completed = TRUE OR prev.best_official_score >= l.min_unlock_score)
        )
      END AS is_unlocked,
      COALESCE(ulp.is_completed, FALSE) AS is_completed,
      COALESCE(ulp.best_official_score, 0) AS best_score,
      COALESCE(ulp.official_attempts_used, 0) AS attempts_used,
      CASE
        WHEN COALESCE(ulp.best_official_score, 0) >= l.star_3_min_score THEN 3
        WHEN COALESCE(ulp.best_official_score, 0) >= l.star_2_min_score THEN 2
        WHEN COALESCE(ulp.best_official_score, 0) >= l.star_1_min_score THEN 1
        ELSE 0
      END AS stars_earned
    FROM public.levels l
    LEFT JOIN public.level_translations lt
      ON lt.level_id = l.id AND lt.locale = 'tr'
    LEFT JOIN public.user_level_progress ulp
      ON ulp.level_id = l.id AND ulp.user_id = v_uid
    WHERE l.status = 'published'
  ) AS lvl_row;

  SELECT COALESCE(jsonb_agg(camp_row ORDER BY camp_row.created_at DESC), '[]'::jsonb)
  INTO v_campaigns
  FROM (
    SELECT
      c.id,
      c.campaign_code,
      c.slug,
      c.difficulty,
      c.time_limit_sec,
      c.points_per_question,
      c.max_official_attempts,
      c.allow_practice_replay,
      c.created_at,
      COALESCE(ct.title, c.campaign_code) AS title_tr,
      COALESCE(ct.description, '') AS description_tr,
      COALESCE(cv.youtube_url, '') AS youtube_url,
      COALESCE(cv.thumbnail_url, '') AS thumbnail_url,
      (SELECT COUNT(*) FROM public.campaign_questions cq WHERE cq.campaign_id = c.id) AS question_count,
      COALESCE(ucp.is_completed, FALSE) AS is_completed,
      COALESCE(ucp.best_official_score, 0) AS best_score
    FROM public.campaigns c
    LEFT JOIN public.campaign_translations ct
      ON ct.campaign_id = c.id AND ct.locale = 'tr'
    LEFT JOIN public.campaign_videos cv
      ON cv.campaign_id = c.id
    LEFT JOIN public.user_campaign_progress ucp
      ON ucp.campaign_id = c.id AND ucp.user_id = v_uid
    WHERE c.status = 'published'
  ) AS camp_row;

  RETURN jsonb_build_object(
    'map_display_mode', v_mode,
    'categories', v_categories,
    'levels', v_levels,
    'campaigns', v_campaigns
  );
END;
$$;

-- 8. Staff Content Version Snapshot RPC (preserves revision history)
CREATE OR REPLACE FUNCTION public.save_content_version_snapshot(
  p_entity_type TEXT,
  p_entity_id UUID,
  p_snapshot JSONB
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_next_ver INT;
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN
    RAISE EXCEPTION 'Only authorized staff can save content versions.';
  END IF;

  SELECT COALESCE(MAX(version_number), 0) + 1 INTO v_next_ver
  FROM public.content_versions
  WHERE entity_type = p_entity_type AND entity_id = p_entity_id;

  INSERT INTO public.content_versions (entity_type, entity_id, version_number, snapshot, published_by)
  VALUES (p_entity_type, p_entity_id, v_next_ver, p_snapshot, auth.uid());

  RETURN v_next_ver;
END;
$$;
