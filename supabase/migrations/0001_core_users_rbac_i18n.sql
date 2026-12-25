-- ============================================================================
-- GOL VE BILGI — Migration 0001: Core Users, RBAC, i18n, Notifications & Audit
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enums
CREATE TYPE public.app_role AS ENUM ('user', 'editor', 'reviewer', 'owner');
CREATE TYPE public.locale_code AS ENUM ('tr', 'en');
CREATE TYPE public.content_status AS ENUM (
  'draft',
  'in_review',
  'changes_requested',
  'approved',
  'published',
  'archived'
);

-- Generic updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. Profiles (1:1 with auth.users; email is kept private and never exposed on public leaderboards)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE CHECK (char_length(username) BETWEEN 3 AND 32),
  display_name TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 48),
  avatar_url TEXT,
  bio TEXT DEFAULT '',
  xp BIGINT NOT NULL DEFAULT 0 CHECK (xp >= 0),
  user_level INT NOT NULL DEFAULT 1 CHECK (user_level >= 1),
  total_score BIGINT NOT NULL DEFAULT 0 CHECK (total_score >= 0),
  total_games INT NOT NULL DEFAULT 0 CHECK (total_games >= 0),
  total_correct INT NOT NULL DEFAULT 0 CHECK (total_correct >= 0),
  total_wrong INT NOT NULL DEFAULT 0 CHECK (total_wrong >= 0),
  completed_levels_count INT NOT NULL DEFAULT 0 CHECK (completed_levels_count >= 0),
  current_streak INT NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  best_streak INT NOT NULL DEFAULT 0 CHECK (best_streak >= 0),
  best_score BIGINT NOT NULL DEFAULT 0 CHECK (best_score >= 0),
  last_active_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. User Roles (Separate table — NEVER trust user-editable profile columns for authorization)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'user',
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, role)
);

CREATE INDEX idx_user_roles_user_id ON public.user_roles(user_id);

-- 3. User Preferences (Persisted language & UI settings)
CREATE TABLE public.user_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  preferred_locale public.locale_code NOT NULL DEFAULT 'tr',
  sound_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  email_notifications BOOLEAN NOT NULL DEFAULT TRUE,
  profile_theme TEXT NOT NULL DEFAULT 'default',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_user_preferences_updated_at
  BEFORE UPDATE ON public.user_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Editor Assignments (Owner assigns specific categories, levels, or campaigns to an editor)
CREATE TABLE public.editor_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  editor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  scope_type TEXT NOT NULL CHECK (scope_type IN ('category', 'level', 'campaign', 'question')),
  scope_id UUID NOT NULL,
  assigned_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (editor_id, scope_type, scope_id)
);

CREATE INDEX idx_editor_assignments_editor ON public.editor_assignments(editor_id);

-- 5. Notifications
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN (
    'level_unlocked', 'achievement_earned', 'campaign_published',
    'match_recorded', 'review_status_changed', 'vip_status_changed', 'system'
  )),
  title_tr TEXT NOT NULL,
  title_en TEXT NOT NULL,
  body_tr TEXT NOT NULL,
  body_en TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);

-- 6. Legal & Info Pages (Editable from Owner Studio)
CREATE TABLE public.legal_pages (
  slug TEXT PRIMARY KEY CHECK (slug IN ('privacy', 'terms', 'cookies', 'contact', 'about')),
  title_tr TEXT NOT NULL,
  title_en TEXT NOT NULL,
  content_tr TEXT NOT NULL,
  content_en TEXT NOT NULL,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Audit Logs (Immutable record of all privileged actions)
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address INET,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_created ON public.audit_logs(created_at DESC);

-- ============================================================================
-- Security Helper Functions (Server-side RBAC)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.has_role(p_user_id UUID, p_role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = p_user_id AND role = p_role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_owner(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(p_user_id, 'owner');
$$;

CREATE OR REPLACE FUNCTION public.is_staff(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = p_user_id AND role IN ('owner', 'reviewer', 'editor')
  );
$$;

-- Trigger: Provision profile, default 'user' role, and preferences on auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_username TEXT;
  v_display TEXT;
BEGIN
  v_username := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'username'), ''),
    'player_' || substr(replace(NEW.id::text, '-', ''), 1, 8)
  );
  v_display := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'display_name'), ''),
    v_username
  );

  INSERT INTO public.profiles (id, username, display_name)
  VALUES (NEW.id, v_username, v_display);

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user');

  INSERT INTO public.user_preferences (user_id, preferred_locale)
  VALUES (
    NEW.id,
    CASE WHEN (NEW.raw_user_meta_data->>'locale') = 'en' THEN 'en'::public.locale_code ELSE 'tr'::public.locale_code END
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Guard trigger: Prevent regular users from tampering with server-computed stats on profiles
CREATE OR REPLACE FUNCTION public.guard_profile_stat_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_owner(auth.uid()) AND current_setting('role', true) <> 'service_role' THEN
    IF NEW.xp IS DISTINCT FROM OLD.xp
       OR NEW.user_level IS DISTINCT FROM OLD.user_level
       OR NEW.total_score IS DISTINCT FROM OLD.total_score
       OR NEW.total_games IS DISTINCT FROM OLD.total_games
       OR NEW.total_correct IS DISTINCT FROM OLD.total_correct
       OR NEW.total_wrong IS DISTINCT FROM OLD.total_wrong
       OR NEW.completed_levels_count IS DISTINCT FROM OLD.completed_levels_count
       OR NEW.best_score IS DISTINCT FROM OLD.best_score THEN
      RAISE EXCEPTION 'Direct modification of server-computed profile statistics is forbidden';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_profile_stats
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_stat_columns();

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.editor_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.legal_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles: public read of non-sensitive fields (email is in auth.users, not here); self update display_name/avatar/bio
CREATE POLICY "profiles_select_public" ON public.profiles
  FOR SELECT USING (TRUE);

CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public.is_owner());

-- User Roles: user sees own roles, owner manages all
CREATE POLICY "user_roles_select_own_or_owner" ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id OR public.is_owner());

CREATE POLICY "user_roles_manage_owner" ON public.user_roles
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

-- Preferences: own only
CREATE POLICY "preferences_own" ON public.user_preferences
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Editor Assignments: editor sees own, owner manages all
CREATE POLICY "editor_assignments_select" ON public.editor_assignments
  FOR SELECT USING (auth.uid() = editor_id OR public.is_owner() OR public.has_role(auth.uid(), 'reviewer'));

CREATE POLICY "editor_assignments_manage_owner" ON public.editor_assignments
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

-- Notifications: own read & mark-read only (inserts via server RPC/service_role)
CREATE POLICY "notifications_select_own" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "notifications_update_own" ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Legal Pages: public read, owner write
CREATE POLICY "legal_pages_select_all" ON public.legal_pages
  FOR SELECT USING (TRUE);

CREATE POLICY "legal_pages_manage_owner" ON public.legal_pages
  FOR ALL USING (public.is_owner()) WITH CHECK (public.is_owner());

-- Audit Logs: owner read only (inserts via SECURITY DEFINER / service_role)
CREATE POLICY "audit_logs_select_owner" ON public.audit_logs
  FOR SELECT USING (public.is_owner());
