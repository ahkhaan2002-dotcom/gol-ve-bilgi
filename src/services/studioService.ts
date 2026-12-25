import { supabase } from '@/lib/supabase';
import type { ContentStatus, QuestionType } from '@/types/database';

export async function transitionContentStatus(params: {
  entityType: 'question' | 'level' | 'campaign';
  entityId: string;
  toStatus: ContentStatus;
  comment?: string;
}) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('transition_content_status', {
    p_entity_type: params.entityType,
    p_entity_id: params.entityId,
    p_to_status: params.toStatus,
    p_comment: params.comment ?? '',
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function createQuestionDraft(params: {
  categoryId: string | null;
  questionType: QuestionType;
  promptTr: string;
  promptEn: string;
  answerMode: 'choice' | 'typing';
  points: number;
  timeLimitSec: number;
}) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data: q, error: qErr } = await supabase
    .from('questions')
    .insert({
      category_id: params.categoryId,
      question_type: params.questionType,
      answer_mode: params.answerMode,
      default_points: params.points,
      default_time_limit_sec: params.timeLimitSec,
      status: 'draft',
    })
    .select()
    .single();
  if (qErr || !q) throw new Error(qErr?.message || 'Failed to create question');

  const rows = [{ question_id: q.id, locale: 'tr', prompt_text: params.promptTr }];
  if (params.promptEn.trim()) {
    rows.push({ question_id: q.id, locale: 'en', prompt_text: params.promptEn });
  }
  const { error: trErr } = await supabase.from('question_translations').insert(rows);
  if (trErr) throw new Error(trErr.message);
  return q;
}

export async function adminManageVip(params: {
  targetUserId: string;
  action: 'activate' | 'extend' | 'expire' | 'cancel';
  durationDays?: number;
  planId?: string | null;
  note?: string;
}) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.rpc('admin_manage_vip_subscription', {
    p_target_user_id: params.targetUserId,
    p_action: params.action,
    p_duration_days: params.durationDays ?? 30,
    p_plan_id: params.planId ?? null,
    p_note: params.note ?? '',
  });
  if (error) throw new Error(error.message);
  return data;
}
