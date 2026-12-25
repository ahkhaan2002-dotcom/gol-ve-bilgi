-- ============================================================================
-- GOL VE BILGI — Migration 0002: Questions (14 Types), Public Levels,
-- YouTube Video Campaigns & Editorial Workflow
-- ============================================================================

CREATE TYPE public.question_type AS ENUM (
  'text',
  'image',
  'player_id',
  'club_logo',
  'national_flag',
  'silhouette',
  'blurred_image',
  'guess_player',
  'guess_club',
  'guess_country',
  'career_path',
  'multiple_clues',
  'true_false',
  'custom'
);

CREATE TYPE public.difficulty_level AS ENUM ('easy', 'medium', 'hard', 'legend');
CREATE TYPE public.media_category AS ENUM ('question', 'logo', 'flag', 'player', 'thumbnail', 'avatar', 'badge', 'other');

-- 1. Media Assets (Backed by Supabase Storage)
CREATE TABLE public.media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_path TEXT NOT NULL UNIQUE,
  public_url TEXT NOT NULL,
  category public.media_category NOT NULL DEFAULT 'question',
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/svg+xml')),
  file_size_bytes INT NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 5242880),
  alt_text TEXT DEFAULT '',
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Question Categories (Public Levels Grouping)
CREATE TABLE public.question_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  icon TEXT NOT NULL DEFAULT 'trophy',
  cover_asset_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.question_category_translations (
  category_id UUID NOT NULL REFERENCES public.question_categories(id) ON DELETE CASCADE,
  locale public.locale_code NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (category_id, locale)
);

-- 3. Questions (Single canonical ID across all locales)
CREATE TABLE public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES public.question_categories(id) ON DELETE SET NULL,
  question_type public.question_type NOT NULL DEFAULT 'text',
  difficulty public.difficulty_level NOT NULL DEFAULT 'medium',
  default_points INT NOT NULL DEFAULT 100 CHECK (default_points >= 0),
  default_time_limit_sec INT NOT NULL DEFAULT 20 CHECK (default_time_limit_sec BETWEEN 5 AND 180),
  answer_mode TEXT NOT NULL DEFAULT 'choice' CHECK (answer_mode IN ('choice', 'typing')),
  main_asset_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  custom_layout_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  status public.content_status NOT NULL DEFAULT 'draft',
  is_reusable BOOLEAN NOT NULL DEFAULT TRUE,
  version INT NOT NULL DEFAULT 1,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_questions_category_status ON public.questions(category_id, status);

CREATE TRIGGER trg_questions_updated_at
  BEFORE UPDATE ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Question Translations (TR & EN linked to canonical question_id)
CREATE TABLE public.question_translations (
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  locale public.locale_code NOT NULL,
  prompt_text TEXT NOT NULL,
  hint_text TEXT DEFAULT '',
  explanation_text TEXT DEFAULT '',
  clues JSONB NOT NULL DEFAULT '[]'::jsonb,
  PRIMARY KEY (question_id, locale)
);

-- Auxiliary Question Assets (Multiple images per question)
CREATE TABLE public.question_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  asset_id UUID NOT NULL REFERENCES public.media_assets(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'auxiliary' CHECK (role IN ('auxiliary', 'clue', 'reveal', 'option')),
  sort_order INT NOT NULL DEFAULT 0
);

-- Answer Options (Flexible count: 2, 4, 6+ options per question)
CREATE TABLE public.answer_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  asset_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  sort_order INT NOT NULL DEFAULT 0
);

CREATE INDEX idx_answer_options_question ON public.answer_options(question_id, sort_order);

CREATE TABLE public.answer_option_translations (
  option_id UUID NOT NULL REFERENCES public.answer_options(id) ON DELETE CASCADE,
  locale public.locale_code NOT NULL,
  label TEXT NOT NULL,
  PRIMARY KEY (option_id, locale)
);

-- STRICTLY PRIVATE Answer Keys (NEVER exposed to regular players before answering!)
CREATE TABLE public.question_answer_keys (
  question_id UUID PRIMARY KEY REFERENCES public.questions(id) ON DELETE CASCADE,
  correct_option_id UUID REFERENCES public.answer_options(id) ON DELETE SET NULL,
  accepted_text_answers TEXT[] NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Public Levels
CREATE TABLE public.levels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES public.question_categories(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  level_number INT NOT NULL CHECK (level_number >= 1),
  difficulty public.difficulty_level NOT NULL DEFAULT 'easy',
  cover_asset_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  icon TEXT NOT NULL DEFAULT 'shield',
  min_unlock_score INT NOT NULL DEFAULT 0 CHECK (min_unlock_score >= 0),
  prerequisite_level_id UUID REFERENCES public.levels(id) ON DELETE SET NULL,
  time_limit_sec INT NOT NULL DEFAULT 20 CHECK (time_limit_sec BETWEEN 5 AND 300),
  points_per_question INT NOT NULL DEFAULT 100 CHECK (points_per_question >= 0),
  speed_bonus_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  max_official_attempts INT CHECK (max_official_attempts IS NULL OR max_official_attempts >= 1),
  allow_practice_replay BOOLEAN NOT NULL DEFAULT TRUE,
  is_vip_only BOOLEAN NOT NULL DEFAULT FALSE,
  status public.content_status NOT NULL DEFAULT 'draft',
  version INT NOT NULL DEFAULT 1,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (category_id, level_number)
);

CREATE TRIGGER trg_levels_updated_at
  BEFORE UPDATE ON public.levels
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.level_translations (
  level_id UUID NOT NULL REFERENCES public.levels(id) ON DELETE CASCADE,
  locale public.locale_code NOT NULL,
  title TEXT NOT NULL,
  short_description TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (level_id, locale)
);

CREATE TABLE public.level_questions (
  level_id UUID NOT NULL REFERENCES public.levels(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE RESTRICT,
  sort_order INT NOT NULL DEFAULT 0,
  override_points INT,
  override_time_limit_sec INT,
  PRIMARY KEY (level_id, question_id)
);

CREATE TABLE public.user_level_progress (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  level_id UUID NOT NULL REFERENCES public.levels(id) ON DELETE CASCADE,
  is_unlocked BOOLEAN NOT NULL DEFAULT FALSE,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  best_official_score INT NOT NULL DEFAULT 0,
  best_practice_score INT NOT NULL DEFAULT 0,
  best_accuracy NUMERIC(5,2) NOT NULL DEFAULT 0,
  official_attempts_used INT NOT NULL DEFAULT 0,
  practice_attempts_used INT NOT NULL DEFAULT 0,
  last_played_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, level_id)
);

-- 5. YouTube Video Challenges (Campaigns)
CREATE TABLE public.campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_code TEXT NOT NULL UNIQUE, -- e.g. video-025
  slug TEXT NOT NULL UNIQUE,          -- e.g. /play/video-025
  difficulty public.difficulty_level NOT NULL DEFAULT 'medium',
  time_limit_sec INT NOT NULL DEFAULT 20,
  points_per_question INT NOT NULL DEFAULT 100,
  speed_bonus_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  max_official_attempts INT NOT NULL DEFAULT 1 CHECK (max_official_attempts >= 1),
  allow_practice_replay BOOLEAN NOT NULL DEFAULT TRUE,
  show_correct_answer_after TEXT NOT NULL DEFAULT 'after_answer' CHECK (show_correct_answer_after IN ('after_answer', 'after_match', 'never')),
  is_vip_only BOOLEAN NOT NULL DEFAULT FALSE,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  status public.content_status NOT NULL DEFAULT 'draft',
  version INT NOT NULL DEFAULT 1,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_campaigns_updated_at
  BEFORE UPDATE ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.campaign_translations (
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  locale public.locale_code NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  rules_text TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (campaign_id, locale)
);

CREATE TABLE public.campaign_videos (
  campaign_id UUID PRIMARY KEY REFERENCES public.campaigns(id) ON DELETE CASCADE,
  youtube_video_id TEXT,
  youtube_url TEXT,
  video_title TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT,
  published_at TIMESTAMPTZ
);

CREATE TABLE public.campaign_questions (
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE RESTRICT,
  sort_order INT NOT NULL DEFAULT 0,
  override_points INT,
  override_time_limit_sec INT,
  PRIMARY KEY (campaign_id, question_id)
);

CREATE TABLE public.user_campaign_progress (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  best_official_score INT NOT NULL DEFAULT 0,
  best_practice_score INT NOT NULL DEFAULT 0,
  best_duration_ms INT,
  best_accuracy NUMERIC(5,2) NOT NULL DEFAULT 0,
  official_attempts_used INT NOT NULL DEFAULT 0,
  practice_attempts_used INT NOT NULL DEFAULT 0,
  last_played_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, campaign_id)
);

-- Real Campaign Funnel Analytics (No fake metrics)
CREATE TABLE public.campaign_analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  visitor_hash TEXT,
  event_type TEXT NOT NULL CHECK (event_type IN ('page_view', 'start_click', 'game_started', 'game_completed', 'signup_from_campaign')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_campaign_analytics_campaign ON public.campaign_analytics_events(campaign_id, event_type, created_at);

-- 6. Editorial Review Workflow & Versioning
CREATE TABLE public.content_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('question', 'level', 'campaign')),
  entity_id UUID NOT NULL,
  submitted_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  reviewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  from_status public.content_status NOT NULL,
  to_status public.content_status NOT NULL,
  comment TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.content_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('question', 'level', 'campaign')),
  entity_id UUID NOT NULL,
  version_number INT NOT NULL,
  snapshot JSONB NOT NULL,
  published_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (entity_type, entity_id, version_number)
);

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_category_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.answer_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.answer_option_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_answer_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.level_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.level_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_level_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_campaign_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_versions ENABLE ROW LEVEL SECURITY;

-- Public read of published content
CREATE POLICY "categories_read_public" ON public.question_categories FOR SELECT USING (is_active = TRUE OR public.is_staff());
CREATE POLICY "categories_manage_owner" ON public.question_categories FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY "category_tr_read_public" ON public.question_category_translations FOR SELECT USING (TRUE);
CREATE POLICY "category_tr_manage_owner" ON public.question_category_translations FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

CREATE POLICY "media_read_public" ON public.media_assets FOR SELECT USING (TRUE);
CREATE POLICY "media_insert_staff" ON public.media_assets FOR INSERT WITH CHECK (public.is_staff());
CREATE POLICY "media_delete_owner" ON public.media_assets FOR DELETE USING (public.is_owner());

CREATE POLICY "questions_read_published_or_staff" ON public.questions FOR SELECT USING (status = 'published' OR public.is_staff());
CREATE POLICY "questions_insert_staff" ON public.questions FOR INSERT WITH CHECK (public.is_staff());
CREATE POLICY "questions_update_staff" ON public.questions FOR UPDATE USING (
  public.is_owner() OR public.has_role(auth.uid(), 'reviewer')
  OR (public.has_role(auth.uid(), 'editor') AND status IN ('draft', 'changes_requested') AND created_by = auth.uid())
);

CREATE POLICY "question_tr_read" ON public.question_translations FOR SELECT USING (TRUE);
CREATE POLICY "question_tr_write_staff" ON public.question_translations FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "question_assets_read" ON public.question_assets FOR SELECT USING (TRUE);
CREATE POLICY "question_assets_write_staff" ON public.question_assets FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "answer_options_read" ON public.answer_options FOR SELECT USING (TRUE);
CREATE POLICY "answer_options_write_staff" ON public.answer_options FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "answer_option_tr_read" ON public.answer_option_translations FOR SELECT USING (TRUE);
CREATE POLICY "answer_option_tr_write_staff" ON public.answer_option_translations FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- CRITICAL SECURITY POLICY: Players can NEVER read question_answer_keys!
CREATE POLICY "answer_keys_staff_only" ON public.question_answer_keys
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

CREATE POLICY "levels_read_published_or_staff" ON public.levels FOR SELECT USING (status = 'published' OR public.is_staff());
CREATE POLICY "levels_manage_owner" ON public.levels FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY "level_tr_read" ON public.level_translations FOR SELECT USING (TRUE);
CREATE POLICY "level_tr_manage_owner" ON public.level_translations FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY "level_questions_read" ON public.level_questions FOR SELECT USING (TRUE);
CREATE POLICY "level_questions_manage_owner" ON public.level_questions FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

CREATE POLICY "user_level_progress_read_own" ON public.user_level_progress FOR SELECT USING (auth.uid() = user_id OR public.is_owner());

CREATE POLICY "campaigns_read_published_or_staff" ON public.campaigns FOR SELECT USING (status = 'published' OR public.is_staff());
CREATE POLICY "campaigns_manage_owner" ON public.campaigns FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY "campaign_tr_read" ON public.campaign_translations FOR SELECT USING (TRUE);
CREATE POLICY "campaign_tr_manage_owner" ON public.campaign_translations FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY "campaign_videos_read" ON public.campaign_videos FOR SELECT USING (TRUE);
CREATE POLICY "campaign_videos_manage_owner" ON public.campaign_videos FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());
CREATE POLICY "campaign_questions_read" ON public.campaign_questions FOR SELECT USING (TRUE);
CREATE POLICY "campaign_questions_manage_owner" ON public.campaign_questions FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

CREATE POLICY "user_campaign_progress_read_own" ON public.user_campaign_progress FOR SELECT USING (auth.uid() = user_id OR public.is_owner());
CREATE POLICY "campaign_analytics_insert_any" ON public.campaign_analytics_events FOR INSERT WITH CHECK (TRUE);
CREATE POLICY "campaign_analytics_read_owner" ON public.campaign_analytics_events FOR SELECT USING (public.is_owner());

CREATE POLICY "content_reviews_staff" ON public.content_reviews FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY "content_versions_staff" ON public.content_versions FOR SELECT USING (public.is_staff());
