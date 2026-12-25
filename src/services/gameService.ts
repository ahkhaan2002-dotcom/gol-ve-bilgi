import { supabase } from '@/lib/supabase';
import type { AttemptType, LocaleCode, SubmitAnswerResponse } from '@/types/database';

export async function startGameSession(params: {
  mode: 'public_level' | 'video_campaign';
  targetId: string;
  attemptType: AttemptType;
  locale: LocaleCode;
}) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('start_game_session', {
    p_mode: params.mode,
    p_target_id: params.targetId,
    p_attempt_type: params.attemptType,
    p_locale: params.locale,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function submitGameAnswer(params: {
  sessionId: string;
  questionId: string;
  selectedOptionId?: string | null;
  submittedText?: string | null;
}): Promise<SubmitAnswerResponse> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('submit_game_answer', {
    p_session_id: params.sessionId,
    p_question_id: params.questionId,
    p_selected_option_id: params.selectedOptionId ?? null,
    p_submitted_text: params.submittedText ?? null,
  });
  if (error) throw new Error(error.message);
  return data as SubmitAnswerResponse;
}

export async function finishGameSession(sessionId: string) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('finish_game_session', {
    p_session_id: sessionId,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function fetchLeaderboard(scope: 'daily' | 'weekly' | 'all_time' | 'campaign', campaignId?: string) {
  if (!supabase) return [];
  let q = supabase.from('leaderboards').select('id').eq('scope', scope);
  if (campaignId) q = q.eq('campaign_id', campaignId);
  const { data: lb } = await q.order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (!lb) return [];

  const { data, error } = await supabase
    .from('leaderboard_entries')
    .select('score, correct_count, total_questions, duration_ms, profiles(username, display_name, avatar_url)')
    .eq('leaderboard_id', lb.id)
    .order('score', { ascending: false })
    .order('duration_ms', { ascending: true })
    .limit(50);

  if (error) throw new Error(error.message);
  return data ?? [];
}
