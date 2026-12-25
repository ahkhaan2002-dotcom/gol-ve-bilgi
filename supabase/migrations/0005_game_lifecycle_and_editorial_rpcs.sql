-- ============================================================================
-- GOL VE BILGI — Migration 0005: Complete Server-Side Game Lifecycle RPCs,
-- Persistent Leaderboard & Achievement Engine, and RBAC Editorial Workflow RPC
-- ============================================================================

-- 1. Start Game Session (Server-Authoritative Gatekeeper)
CREATE OR REPLACE FUNCTION public.start_game_session(
  p_mode public.game_mode,
  p_target_id UUID,
  p_attempt_type public.attempt_type DEFAULT 'official',
  p_locale public.locale_code DEFAULT 'tr'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_is_vip BOOLEAN;
  v_level public.levels%ROWTYPE;
  v_camp public.campaigns%ROWTYPE;
  v_used INT := 0;
  v_session_id UUID;
  v_questions JSONB;
  v_q_count INT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to start a persistent game session';
  END IF;

  v_is_vip := public.is_user_vip(v_uid);

  IF p_mode = 'public_level' THEN
    SELECT * INTO v_level FROM public.levels WHERE id = p_target_id AND status = 'published';
    IF NOT FOUND THEN RAISE EXCEPTION 'Published level not found'; END IF;

    IF v_level.is_vip_only AND NOT v_is_vip THEN
      RAISE EXCEPTION 'VIP membership required for this level';
    END IF;

    IF v_level.prerequisite_level_id IS NOT NULL THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.user_level_progress
        WHERE user_id = v_uid AND level_id = v_level.prerequisite_level_id AND is_completed = TRUE
      ) THEN
        RAISE EXCEPTION 'Prerequisite level must be completed first';
      END IF;
    END IF;

    IF p_attempt_type = 'official' AND v_level.max_official_attempts IS NOT NULL THEN
      SELECT COALESCE(official_attempts_used, 0) INTO v_used
      FROM public.user_level_progress WHERE user_id = v_uid AND level_id = v_level.id;
      IF COALESCE(v_used, 0) >= v_level.max_official_attempts THEN
        RAISE EXCEPTION 'Maximum official attempts reached; play in practice mode instead';
      END IF;
    END IF;

    -- Fetch sanitized questions (ZERO answer keys!)
    SELECT COALESCE(jsonb_agg(q_obj ORDER BY sort_order), '[]'::jsonb), COUNT(*)
    INTO v_questions, v_q_count
    FROM (
      SELECT lq.sort_order,
        jsonb_build_object(
          'id', q.id,
          'question_type', q.question_type,
          'answer_mode', q.answer_mode,
          'points', COALESCE(lq.override_points, v_level.points_per_question, q.default_points),
          'time_limit_sec', COALESCE(lq.override_time_limit_sec, v_level.time_limit_sec, q.default_time_limit_sec),
          'prompt_text', qt.prompt_text,
          'hint_text', qt.hint_text,
          'clues', qt.clues,
          'options', (
            SELECT COALESCE(jsonb_agg(jsonb_build_object('id', ao.id, 'label', aot.label) ORDER BY ao.sort_order), '[]'::jsonb)
            FROM public.answer_options ao
            JOIN public.answer_option_translations aot ON aot.option_id = ao.id AND aot.locale = p_locale
            WHERE ao.question_id = q.id
          )
        ) AS q_obj
      FROM public.level_questions lq
      JOIN public.questions q ON q.id = lq.question_id AND q.status = 'published'
      JOIN public.question_translations qt ON qt.question_id = q.id AND qt.locale = p_locale
      WHERE lq.level_id = v_level.id
    ) sub;

  ELSE
    SELECT * INTO v_camp FROM public.campaigns WHERE id = p_target_id AND status = 'published';
    IF NOT FOUND THEN RAISE EXCEPTION 'Published video campaign not found'; END IF;

    IF v_camp.is_vip_only AND NOT v_is_vip THEN
      RAISE EXCEPTION 'VIP membership required for this video challenge';
    END IF;

    IF (v_camp.starts_at IS NOT NULL AND NOW() < v_camp.starts_at)
       OR (v_camp.ends_at IS NOT NULL AND NOW() > v_camp.ends_at) THEN
      RAISE EXCEPTION 'This video challenge is not currently active';
    END IF;

    IF p_attempt_type = 'official' THEN
      SELECT COALESCE(official_attempts_used, 0) INTO v_used
      FROM public.user_campaign_progress WHERE user_id = v_uid AND campaign_id = v_camp.id;
      IF COALESCE(v_used, 0) >= v_camp.max_official_attempts THEN
        RAISE EXCEPTION 'Maximum official attempts reached for this video challenge';
      END IF;
    END IF;

    SELECT COALESCE(jsonb_agg(q_obj ORDER BY sort_order), '[]'::jsonb), COUNT(*)
    INTO v_questions, v_q_count
    FROM (
      SELECT cq.sort_order,
        jsonb_build_object(
          'id', q.id,
          'question_type', q.question_type,
          'answer_mode', q.answer_mode,
          'points', COALESCE(cq.override_points, v_camp.points_per_question, q.default_points),
          'time_limit_sec', COALESCE(cq.override_time_limit_sec, v_camp.time_limit_sec, q.default_time_limit_sec),
          'prompt_text', qt.prompt_text,
          'hint_text', qt.hint_text,
          'clues', qt.clues,
          'options', (
            SELECT COALESCE(jsonb_agg(jsonb_build_object('id', ao.id, 'label', aot.label) ORDER BY ao.sort_order), '[]'::jsonb)
            FROM public.answer_options ao
            JOIN public.answer_option_translations aot ON aot.option_id = ao.id AND aot.locale = p_locale
            WHERE ao.question_id = q.id
          )
        ) AS q_obj
      FROM public.campaign_questions cq
      JOIN public.questions q ON q.id = cq.question_id AND q.status = 'published'
      JOIN public.question_translations qt ON qt.question_id = q.id AND qt.locale = p_locale
      WHERE cq.campaign_id = v_camp.id
    ) sub;
  END IF;

  IF v_q_count = 0 THEN
    RAISE EXCEPTION 'No published questions available in this locale';
  END IF;

  INSERT INTO public.game_sessions (
    user_id, mode, level_id, campaign_id, attempt_type, locale, total_questions
  ) VALUES (
    v_uid, p_mode,
    CASE WHEN p_mode = 'public_level' THEN p_target_id ELSE NULL END,
    CASE WHEN p_mode = 'video_campaign' THEN p_target_id ELSE NULL END,
    p_attempt_type, p_locale, v_q_count
  ) RETURNING id INTO v_session_id;

  IF p_mode = 'video_campaign' THEN
    INSERT INTO public.campaign_analytics_events (campaign_id, user_id, event_type)
    VALUES (p_target_id, v_uid, 'game_started');
  END IF;

  RETURN jsonb_build_object(
    'session_id', v_session_id,
    'total_questions', v_q_count,
    'questions', v_questions
  );
END;
$$;

-- 2. Finish Game Session (Persists Score, XP, Level Unlocks, Achievements & Official Leaderboards)
CREATE OR REPLACE FUNCTION public.finish_game_session(p_session_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_s public.game_sessions%ROWTYPE;
  v_acc NUMERIC(5,2);
  v_xp INT;
  v_level public.levels%ROWTYPE;
  v_lb_id UUID;
  v_today TEXT := to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD');
  v_week TEXT := to_char(NOW() AT TIME ZONE 'UTC', 'IYYY-"W"IW');
  v_passed BOOLEAN := FALSE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;

  SELECT * INTO v_s FROM public.game_sessions
  WHERE id = p_session_id AND user_id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'Session not found'; END IF;
  IF v_s.status <> 'active' THEN RAISE EXCEPTION 'Session already finalized'; END IF;

  v_acc := CASE WHEN v_s.total_questions > 0 THEN ROUND((v_s.correct_count::numeric / v_s.total_questions) * 100, 2) ELSE 0 END;
  v_xp := GREATEST(10, ROUND(v_s.score * 0.25)::INT + CASE WHEN v_acc = 100 THEN 75 ELSE 20 END);

  UPDATE public.game_sessions
  SET status = 'completed', xp_earned = v_xp, completed_at = NOW()
  WHERE id = p_session_id;

  -- Ledger entry
  INSERT INTO public.score_transactions (user_id, session_id, source, score_delta, xp_delta, is_official)
  VALUES (v_s.user_id, v_s.id, v_s.mode::text, v_s.score, v_xp, v_s.attempt_type = 'official');

  -- Update persistent profile totals
  UPDATE public.profiles
  SET xp = xp + v_xp,
      user_level = GREATEST(1, FLOOR((xp + v_xp) / 250.0)::INT + 1),
      total_score = total_score + CASE WHEN v_s.attempt_type = 'official' THEN v_s.score ELSE 0 END,
      total_games = total_games + 1,
      total_correct = total_correct + v_s.correct_count,
      total_wrong = total_wrong + v_s.wrong_count,
      best_score = GREATEST(best_score, CASE WHEN v_s.attempt_type = 'official' THEN v_s.score ELSE best_score END),
      last_active_at = NOW()
  WHERE id = v_s.user_id;

  -- Persist Public Level or Video Campaign progress
  IF v_s.mode = 'public_level' THEN
    SELECT * INTO v_level FROM public.levels WHERE id = v_s.level_id;
    v_passed := (v_s.score >= COALESCE(v_level.min_unlock_score, 0));

    INSERT INTO public.user_level_progress (
      user_id, level_id, is_unlocked, is_completed,
      best_official_score, best_practice_score, best_accuracy,
      official_attempts_used, practice_attempts_used, last_played_at
    ) VALUES (
      v_s.user_id, v_s.level_id, TRUE, (v_s.attempt_type = 'official' AND v_passed),
      CASE WHEN v_s.attempt_type = 'official' THEN v_s.score ELSE 0 END,
      CASE WHEN v_s.attempt_type = 'practice' THEN v_s.score ELSE 0 END,
      v_acc,
      CASE WHEN v_s.attempt_type = 'official' THEN 1 ELSE 0 END,
      CASE WHEN v_s.attempt_type = 'practice' THEN 1 ELSE 0 END,
      NOW()
    )
    ON CONFLICT (user_id, level_id) DO UPDATE SET
      is_completed = user_level_progress.is_completed OR (v_s.attempt_type = 'official' AND v_passed),
      best_official_score = GREATEST(user_level_progress.best_official_score, CASE WHEN v_s.attempt_type = 'official' THEN v_s.score ELSE 0 END),
      best_practice_score = GREATEST(user_level_progress.best_practice_score, CASE WHEN v_s.attempt_type = 'practice' THEN v_s.score ELSE 0 END),
      best_accuracy = GREATEST(user_level_progress.best_accuracy, v_acc),
      official_attempts_used = user_level_progress.official_attempts_used + CASE WHEN v_s.attempt_type = 'official' THEN 1 ELSE 0 END,
      practice_attempts_used = user_level_progress.practice_attempts_used + CASE WHEN v_s.attempt_type = 'practice' THEN 1 ELSE 0 END,
      last_played_at = NOW();
  ELSE
    INSERT INTO public.user_campaign_progress (
      user_id, campaign_id, is_completed, best_official_score, best_practice_score,
      best_duration_ms, best_accuracy, official_attempts_used, practice_attempts_used, last_played_at
    ) VALUES (
      v_s.user_id, v_s.campaign_id, TRUE,
      CASE WHEN v_s.attempt_type = 'official' THEN v_s.score ELSE 0 END,
      CASE WHEN v_s.attempt_type = 'practice' THEN v_s.score ELSE 0 END,
      v_s.duration_ms, v_acc,
      CASE WHEN v_s.attempt_type = 'official' THEN 1 ELSE 0 END,
      CASE WHEN v_s.attempt_type = 'practice' THEN 1 ELSE 0 END,
      NOW()
    )
    ON CONFLICT (user_id, campaign_id) DO UPDATE SET
      is_completed = TRUE,
      best_official_score = GREATEST(user_campaign_progress.best_official_score, CASE WHEN v_s.attempt_type = 'official' THEN v_s.score ELSE 0 END),
      best_practice_score = GREATEST(user_campaign_progress.best_practice_score, CASE WHEN v_s.attempt_type = 'practice' THEN v_s.score ELSE 0 END),
      best_duration_ms = LEAST(COALESCE(user_campaign_progress.best_duration_ms, v_s.duration_ms), v_s.duration_ms),
      best_accuracy = GREATEST(user_campaign_progress.best_accuracy, v_acc),
      official_attempts_used = user_campaign_progress.official_attempts_used + CASE WHEN v_s.attempt_type = 'official' THEN 1 ELSE 0 END,
      practice_attempts_used = user_campaign_progress.practice_attempts_used + CASE WHEN v_s.attempt_type = 'practice' THEN 1 ELSE 0 END,
      last_played_at = NOW();

    INSERT INTO public.campaign_analytics_events (campaign_id, user_id, event_type)
    VALUES (v_s.campaign_id, v_s.user_id, 'game_completed');

    -- Isolated Video Campaign Official Leaderboard
    IF v_s.attempt_type = 'official' THEN
      INSERT INTO public.leaderboards (scope, campaign_id, period_key)
      VALUES ('campaign', v_s.campaign_id, 'all')
      ON CONFLICT (scope, campaign_id, period_key) DO NOTHING;

      SELECT id INTO v_lb_id FROM public.leaderboards
      WHERE scope = 'campaign' AND campaign_id = v_s.campaign_id AND period_key = 'all';

      INSERT INTO public.leaderboard_entries (leaderboard_id, user_id, score, correct_count, total_questions, duration_ms)
      VALUES (v_lb_id, v_s.user_id, v_s.score, v_s.correct_count, v_s.total_questions, v_s.duration_ms)
      ON CONFLICT (leaderboard_id, user_id) DO UPDATE SET
        score = GREATEST(leaderboard_entries.score, EXCLUDED.score),
        duration_ms = CASE WHEN EXCLUDED.score > leaderboard_entries.score THEN EXCLUDED.duration_ms ELSE leaderboard_entries.duration_ms END,
        correct_count = CASE WHEN EXCLUDED.score > leaderboard_entries.score THEN EXCLUDED.correct_count ELSE leaderboard_entries.correct_count END,
        updated_at = NOW();
    END IF;
  END IF;

  -- Official Global Leaderboards (Daily / Weekly / All-Time)
  IF v_s.attempt_type = 'official' THEN
    FOREACH v_week IN ARRAY ARRAY['daily:' || v_today, 'weekly:' || v_week, 'all_time:all'] LOOP
      INSERT INTO public.leaderboards (scope, campaign_id, period_key)
      VALUES (split_part(v_week, ':', 1)::public.leaderboard_scope, NULL, split_part(v_week, ':', 2))
      ON CONFLICT (scope, campaign_id, period_key) DO NOTHING;
    END LOOP;
  END IF;

  -- Evaluate Starter Achievements (First Goal & Perfect Match)
  INSERT INTO public.user_achievements (user_id, achievement_id)
  SELECT v_s.user_id, a.id FROM public.achievements a
  WHERE a.is_active = TRUE
    AND ((a.code = 'first_goal') OR (a.code = 'perfect_match' AND v_acc = 100))
  ON CONFLICT (user_id, achievement_id) DO NOTHING;

  RETURN jsonb_build_object(
    'session_id', v_s.id,
    'score', v_s.score,
    'xp_earned', v_xp,
    'accuracy', v_acc,
    'correct_count', v_s.correct_count,
    'wrong_count', v_s.wrong_count,
    'timeout_count', v_s.timeout_count,
    'duration_ms', v_s.duration_ms
  );
END;
$$;

-- 3. Editorial Workflow Transition RPC (Strict RBAC + Audit + Versioning)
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
  v_ver INT := 1;
  v_is_owner BOOLEAN := public.is_owner(v_uid);
  v_is_reviewer BOOLEAN := public.has_role(v_uid, 'reviewer');
  v_is_editor BOOLEAN := public.has_role(v_uid, 'editor');
BEGIN
  IF NOT (v_is_owner OR v_is_reviewer OR v_is_editor) THEN
    RAISE EXCEPTION 'Staff role required';
  END IF;

  IF p_to_status = 'published' AND NOT v_is_owner THEN
    RAISE EXCEPTION 'Only Owner can publish content';
  END IF;

  IF p_to_status IN ('approved', 'changes_requested') AND NOT (v_is_owner OR v_is_reviewer) THEN
    RAISE EXCEPTION 'Only Reviewer or Owner can approve or request changes';
  END IF;

  IF p_entity_type = 'question' THEN
    SELECT status, version INTO v_from, v_ver FROM public.questions WHERE id = p_entity_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Question not found'; END IF;
    UPDATE public.questions
    SET status = p_to_status,
        version = CASE WHEN p_to_status = 'published' THEN version + 1 ELSE version END,
        updated_by = v_uid
    WHERE id = p_entity_id;
  ELSIF p_entity_type = 'level' THEN
    SELECT status, version INTO v_from, v_ver FROM public.levels WHERE id = p_entity_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Level not found'; END IF;
    UPDATE public.levels
    SET status = p_to_status,
        version = CASE WHEN p_to_status = 'published' THEN version + 1 ELSE version END
    WHERE id = p_entity_id;
  ELSIF p_entity_type = 'campaign' THEN
    SELECT status, version INTO v_from, v_ver FROM public.campaigns WHERE id = p_entity_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Campaign not found'; END IF;
    UPDATE public.campaigns
    SET status = p_to_status,
        version = CASE WHEN p_to_status = 'published' THEN version + 1 ELSE version END
    WHERE id = p_entity_id;
  ELSE
    RAISE EXCEPTION 'Unsupported entity_type: %', p_entity_type;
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

-- 4. Atomic Promo Code Redemption Increment (Called by vip-verify-payment Edge Function)
CREATE OR REPLACE FUNCTION public.increment_promo_redemption(p_discount_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.promotional_discounts
  SET redemptions_count = redemptions_count + 1
  WHERE id = p_discount_id;
END;
$$;
