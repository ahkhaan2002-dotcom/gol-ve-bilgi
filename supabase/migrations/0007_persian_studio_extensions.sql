-- ============================================================================
-- GOL VE BILGI STUDIO — Migration 0007: Persian Editor Control Panel
-- Additive extensions for 18 question types, audio/silhouette/blurred media,
-- advanced timer/scoring configs, rejected status, and studio settings.
-- Preserves all existing tables, RPCs, and data from migrations 0001–0006.
-- ============================================================================

-- 1. Expand question_type enum to cover all 18 requested formats
ALTER TYPE public.question_type ADD VALUE IF NOT EXISTS 'match_player_club';
ALTER TYPE public.question_type ADD VALUE IF NOT EXISTS 'match_player_position';
ALTER TYPE public.question_type ADD VALUE IF NOT EXISTS 'odd_one_out';
ALTER TYPE public.question_type ADD VALUE IF NOT EXISTS 'find_mistake';

-- 2. Expand content_status enum to include 'rejected'
ALTER TYPE public.content_status ADD VALUE IF NOT EXISTS 'rejected';

-- 3. Expand media_category enum for audio, silhouette, blurred assets
ALTER TYPE public.media_category ADD VALUE IF NOT EXISTS 'audio';
ALTER TYPE public.media_category ADD VALUE IF NOT EXISTS 'silhouette';
ALTER TYPE public.media_category ADD VALUE IF NOT EXISTS 'blurred';

-- 4. Allow safe audio MIME types and folders in media_assets
ALTER TABLE public.media_assets
  ADD COLUMN IF NOT EXISTS folder_name TEXT NOT NULL DEFAULT 'general';

ALTER TABLE public.media_assets DROP CONSTRAINT IF EXISTS media_assets_mime_type_check;
ALTER TABLE public.media_assets
  ADD CONSTRAINT media_assets_mime_type_check
  CHECK (mime_type IN (
    'image/jpeg', 'image/png', 'image/webp', 'image/svg+xml',
    'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg'
  ));

-- Expand file size limit to 10 MB for short audio clips & high-res club packs
ALTER TABLE public.media_assets DROP CONSTRAINT IF EXISTS media_assets_file_size_bytes_check;
ALTER TABLE public.media_assets
  ADD CONSTRAINT media_assets_file_size_bytes_check
  CHECK (file_size_bytes > 0 AND file_size_bytes <= 10485760);

-- 5. Advanced per-question configuration columns
ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS audio_asset_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS wrong_penalty INT NOT NULL DEFAULT 0 CHECK (wrong_penalty >= 0),
  ADD COLUMN IF NOT EXISTS case_sensitive BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS timer_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS speed_bonus_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS time_bonus_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS timeout_behavior TEXT NOT NULL DEFAULT 'next_question'
    CHECK (timeout_behavior IN ('next_question', 'show_answer_then_next', 'end_quiz')),
  ADD COLUMN IF NOT EXISTS image_display_config JSONB NOT NULL DEFAULT '{"fit":"contain","blurPx":0,"silhouette":false}'::jsonb;

-- 6. Advanced quiz/level configuration columns (Persian internal title + timer/order)
ALTER TABLE public.levels
  ADD COLUMN IF NOT EXISTS internal_title_fa TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS randomize_order BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS overall_timer_sec INT CHECK (overall_timer_sec IS NULL OR overall_timer_sec >= 30),
  ADD COLUMN IF NOT EXISTS countdown_start_sec INT NOT NULL DEFAULT 3 CHECK (countdown_start_sec BETWEEN 0 AND 10),
  ADD COLUMN IF NOT EXISTS wrong_penalty INT NOT NULL DEFAULT 0 CHECK (wrong_penalty >= 0),
  ADD COLUMN IF NOT EXISTS timeout_behavior TEXT NOT NULL DEFAULT 'next_question'
    CHECK (timeout_behavior IN ('next_question', 'show_answer_then_next', 'end_quiz'));

-- 7. Owner-Configurable Studio Settings
CREATE TABLE IF NOT EXISTS public.studio_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  allow_reviewer_publish BOOLEAN NOT NULL DEFAULT FALSE,
  default_question_time_sec INT NOT NULL DEFAULT 20 CHECK (default_question_time_sec BETWEEN 5 AND 180),
  default_question_points INT NOT NULL DEFAULT 100 CHECK (default_question_points >= 0),
  max_upload_mb INT NOT NULL DEFAULT 10 CHECK (max_upload_mb BETWEEN 1 AND 25),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.studio_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.studio_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "studio_settings_read_staff" ON public.studio_settings
  FOR SELECT USING (public.is_staff());
CREATE POLICY "studio_settings_manage_owner" ON public.studio_settings
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

-- 8. Tighten Self-Approval Prevention inside transition_content_status
CREATE OR REPLACE FUNCTION public.transition_content_status(
  p_entity_type TEXT,
  p_entity_id UUID,
  p_to_status public.content_status,
  p_comment TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_from public.content_status;
  v_creator UUID;
  v_ver INT := 1;
  v_is_owner BOOLEAN := public.is_owner(v_uid);
  v_is_reviewer BOOLEAN := public.has_role(v_uid, 'reviewer');
  v_is_editor BOOLEAN := public.has_role(v_uid, 'editor');
  v_allow_rev_pub BOOLEAN := FALSE;
BEGIN
  IF NOT (v_is_owner OR v_is_reviewer OR v_is_editor) THEN
    RAISE EXCEPTION 'دسترسی غیرمجاز: نقش کارمند مورد نیاز است';
  END IF;

  SELECT COALESCE(allow_reviewer_publish, FALSE) INTO v_allow_rev_pub
  FROM public.studio_settings WHERE id = 1;

  IF p_to_status = 'published' AND NOT v_is_owner AND NOT (v_is_reviewer AND v_allow_rev_pub) THEN
    RAISE EXCEPTION 'فقط مالک (Owner) اجازه انتشار محتوا را دارد';
  END IF;

  IF p_to_status IN ('approved', 'changes_requested', 'rejected') AND NOT (v_is_owner OR v_is_reviewer) THEN
    RAISE EXCEPTION 'فقط بازبین (Reviewer) یا مالک می‌تواند محتوا را تأیید یا رد کند';
  END IF;

  IF p_entity_type = 'question' THEN
    SELECT status, version, created_by INTO v_from, v_ver, v_creator FROM public.questions WHERE id = p_entity_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'سؤال یافت نشد'; END IF;
    IF p_to_status = 'approved' AND NOT v_is_owner AND v_creator = v_uid THEN
      RAISE EXCEPTION 'ادیتور اجازه تأیید سؤال خودش را ندارد';
    END IF;
    UPDATE public.questions
    SET status = p_to_status,
        version = CASE WHEN p_to_status = 'published' THEN version + 1 ELSE version END,
        updated_by = v_uid
    WHERE id = p_entity_id;
  ELSIF p_entity_type = 'level' THEN
    SELECT status, version, created_by INTO v_from, v_ver, v_creator FROM public.levels WHERE id = p_entity_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'کوییز/مرحله یافت نشد'; END IF;
    IF p_to_status = 'approved' AND NOT v_is_owner AND v_creator = v_uid THEN
      RAISE EXCEPTION 'ادیتور اجازه تأیید کوییز خودش را ندارد';
    END IF;
    UPDATE public.levels
    SET status = p_to_status,
        version = CASE WHEN p_to_status = 'published' THEN version + 1 ELSE version END
    WHERE id = p_entity_id;
  ELSIF p_entity_type = 'campaign' THEN
    SELECT status, version, created_by INTO v_from, v_ver, v_creator FROM public.campaigns WHERE id = p_entity_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'کمپین یافت نشد'; END IF;
    IF p_to_status = 'approved' AND NOT v_is_owner AND v_creator = v_uid THEN
      RAISE EXCEPTION 'ادیتور اجازه تأیید کمپین خودش را ندارد';
    END IF;
    UPDATE public.campaigns
    SET status = p_to_status,
        version = CASE WHEN p_to_status = 'published' THEN version + 1 ELSE version END
    WHERE id = p_entity_id;
  ELSE
    RAISE EXCEPTION 'نوع محتوای نامعتبر: %', p_entity_type;
  END IF;

  INSERT INTO public.content_reviews (entity_type, entity_id, submitted_by, reviewer_id, from_status, to_status, comment)
  VALUES (p_entity_type, p_entity_id, v_uid, CASE WHEN v_is_reviewer OR v_is_owner THEN v_uid ELSE NULL END, v_from, p_to_status, COALESCE(p_comment, ''));

  IF p_to_status = 'published' THEN
    INSERT INTO public.content_versions (entity_type, entity_id, version_number, snapshot, published_by)
    VALUES (p_entity_type, p_entity_id, v_ver + 1, jsonb_build_object('entity_type', p_entity_type, 'entity_id', p_entity_id, 'published_at', NOW()), v_uid);
  END IF;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (v_uid, 'status_' || p_to_status::text, p_entity_type, p_entity_id::text, jsonb_build_object('from', v_from, 'to', p_to_status, 'comment', p_comment));

  RETURN jsonb_build_object('entity_id', p_entity_id, 'from', v_from, 'to', p_to_status);
END;
$$;

-- 9. Duplicate Quiz RPC (Copies level metadata, translations & question links as new draft)
CREATE OR REPLACE FUNCTION public.duplicate_level_quiz(p_level_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_src public.levels%ROWTYPE;
  v_new_id UUID;
  v_next_num INT;
  v_new_slug TEXT;
BEGIN
  IF NOT public.is_staff(auth.uid()) THEN
    RAISE EXCEPTION 'دسترسی غیرمجاز';
  END IF;

  SELECT * INTO v_src FROM public.levels WHERE id = p_level_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'کوییز مبدا یافت نشد'; END IF;

  SELECT COALESCE(MAX(level_number), 0) + 1 INTO v_next_num
  FROM public.levels WHERE category_id = v_src.category_id;

  v_new_slug := v_src.slug || '-copy-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);

  INSERT INTO public.levels (
    category_id, slug, level_number, difficulty, cover_asset_id, icon,
    min_unlock_score, time_limit_sec, points_per_question, speed_bonus_enabled,
    max_official_attempts, allow_practice_replay, is_vip_only, status,
    internal_title_fa, randomize_order, overall_timer_sec, countdown_start_sec,
    wrong_penalty, timeout_behavior, created_by
  ) VALUES (
    v_src.category_id, v_new_slug, v_next_num, v_src.difficulty, v_src.cover_asset_id, v_src.icon,
    v_src.min_unlock_score, v_src.time_limit_sec, v_src.points_per_question, v_src.speed_bonus_enabled,
    v_src.max_official_attempts, v_src.allow_practice_replay, v_src.is_vip_only, 'draft',
    CASE WHEN v_src.internal_title_fa = '' THEN '' ELSE v_src.internal_title_fa || ' (کپی)' END,
    v_src.randomize_order, v_src.overall_timer_sec, v_src.countdown_start_sec,
    v_src.wrong_penalty, v_src.timeout_behavior, auth.uid()
  ) RETURNING id INTO v_new_id;

  INSERT INTO public.level_translations (level_id, locale, title, short_description)
  SELECT v_new_id, locale, title || ' (Copy)', short_description
  FROM public.level_translations WHERE level_id = p_level_id;

  INSERT INTO public.level_questions (level_id, question_id, sort_order, override_points, override_time_limit_sec)
  SELECT v_new_id, question_id, sort_order, override_points, override_time_limit_sec
  FROM public.level_questions WHERE level_id = p_level_id;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (auth.uid(), 'duplicate_quiz', 'level', v_new_id::text, jsonb_build_object('source_level_id', p_level_id));

  RETURN v_new_id;
END;
$$;
