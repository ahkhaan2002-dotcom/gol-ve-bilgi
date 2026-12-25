import { supabase } from '@/lib/supabase';
import type { AppRole, ContentStatus, DifficultyLevel } from '@/types/database';
import { ALLOWED_MEDIA_MIME, MAX_MEDIA_BYTES, type StudioQuestionType } from './studioConstants';
import type { QuestionVisualConfig } from './VisualQuestionDesigner';

export interface QuizQuestionDraft {
  localId: string;
  dbId?: string;
  questionType: StudioQuestionType;
  answerMode: 'choice' | 'typing';
  promptTr: string;
  promptEn: string;
  hintTr: string;
  hintEn: string;
  explanationTr: string;
  explanationEn: string;
  clues: string[];
  options: Array<{ id?: string; labelTr: string; labelEn: string }>;
  correctOptionIndex: number;
  acceptedTextAnswers: string[];
  caseSensitive: boolean;
  points: number;
  wrongPenalty: number;
  timeLimitSec: number;
  timerEnabled: boolean;
  speedBonusEnabled: boolean;
  timeBonusEnabled: boolean;
  timeoutBehavior: 'next_question' | 'show_answer_then_next' | 'end_quiz';
  difficulty: DifficultyLevel;
  imageAssetId?: string | null;
  imagePreviewUrl?: string | null;
  audioAssetId?: string | null;
  audioPreviewUrl?: string | null;
  blurPx: number;
  silhouette: boolean;
  imageFit: 'contain' | 'cover';
  promptFa?: string;
  explanationFa?: string;
  editorNoteFa?: string;
  visualConfig?: QuestionVisualConfig;
}

export interface QuizDraftPayload {
  existingLevelId?: string;
  categoryId: string;
  internalTitleFa: string;
  titleTr: string;
  titleEn: string;
  descriptionTr: string;
  descriptionEn: string;
  coverAssetId?: string | null;
  difficulty: DifficultyLevel;
  randomizeOrder: boolean;
  overallTimerSec: number | null;
  countdownStartSec: number;
  defaultTimeLimitSec: number;
  defaultPoints: number;
  wrongPenalty: number;
  speedBonusEnabled: boolean;
  timeoutBehavior: 'next_question' | 'show_answer_then_next' | 'end_quiz';
  minUnlockScore: number;
  isVipOnly: boolean;
  campaignId?: string | null;
  internalDescriptionFa?: string;
  passMinScore?: number;
  star1MinScore?: number;
  star2MinScore?: number;
  star3MinScore?: number;
  allowPracticeReplay?: boolean;
  maxOfficialAttempts?: number | null;
  prerequisiteLevelId?: string | null;
  questions: QuizQuestionDraft[];
}

function requireDb() {
  if (!supabase) {
    throw new Error('اتصال به Supabase برقرار نیست. ابتدا متغیرهای محیطی را در .env.local تنظیم کنید.');
  }
  return supabase;
}

export async function fetchStudioDashboardStats() {
  const db = requireDb();
  const [levels, questions, campaigns, media, reviews] = await Promise.all([
    db.from('levels').select('id, status', { count: 'exact' }),
    db.from('questions').select('id, status', { count: 'exact' }),
    db.from('campaigns').select('id, status', { count: 'exact' }),
    db.from('media_assets').select('id', { count: 'exact' }),
    db.from('content_reviews').select('*').order('created_at', { ascending: false }).limit(20),
  ]);

  const lvlRows = levels.data ?? [];
  return {
    totalQuizzes: lvlRows.length,
    drafts: lvlRows.filter((r) => r.status === 'draft').length,
    inReview: lvlRows.filter((r) => r.status === 'in_review').length,
    approved: lvlRows.filter((r) => r.status === 'approved').length,
    published: lvlRows.filter((r) => r.status === 'published').length,
    totalQuestions: questions.data?.length ?? 0,
    totalCampaigns: campaigns.data?.length ?? 0,
    totalMedia: media.data?.length ?? 0,
    recentReviews: reviews.data ?? [],
  };
}

export async function fetchStudioCategories() {
  const db = requireDb();
  const { data, error } = await db
    .from('question_categories')
    .select('id, slug, question_category_translations(locale, name)')
    .order('sort_order', { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function fetchStudioQuizzes(statusFilter?: ContentStatus | 'all') {
  const db = requireDb();
  let query = db
    .from('levels')
    .select(`
      id, slug, level_number, difficulty, status, is_vip_only,
      internal_title_fa, created_at, updated_at, created_by,
      level_translations(locale, title),
      level_questions(question_id)
    `)
    .order('updated_at', { ascending: false });

  if (statusFilter && statusFilter !== 'all') {
    query = query.eq('status', statusFilter);
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function fetchStudioQuestions() {
  const db = requireDb();
  const { data, error } = await db
    .from('questions')
    .select('id, question_type, difficulty, status, default_points, default_time_limit_sec, answer_mode, updated_at, question_translations(locale, prompt_text)')
    .order('updated_at', { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function fetchStudioCampaigns() {
  const db = requireDb();
  const { data, error } = await db
    .from('campaigns')
    .select('id, campaign_code, slug, status, difficulty, is_vip_only, campaign_translations(locale, title)')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function fetchMediaLibrary(folder?: string, category?: string) {
  const db = requireDb();
  let q = db.from('media_assets').select('*').order('created_at', { ascending: false });
  if (folder && folder !== 'all') q = q.eq('folder_name', folder);
  if (category && category !== 'all') q = q.eq('category', category);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function uploadStudioMedia(params: {
  file: File;
  category: 'question' | 'logo' | 'flag' | 'player' | 'thumbnail' | 'avatar' | 'badge' | 'audio' | 'silhouette' | 'blurred' | 'other';
  folderName: string;
  altText?: string;
}) {
  const db = requireDb();
  if (!ALLOWED_MEDIA_MIME.includes(params.file.type)) {
    throw new Error('فرمت فایل مجاز نیست. فقط JPG, PNG, WEBP, SVG و فایل‌های صوتی MP3/WAV/OGG مجاز هستند.');
  }
  if (params.file.size > MAX_MEDIA_BYTES) {
    throw new Error('حجم فایل بیش از ۱۰ مگابایت است.');
  }

  const ext = params.file.name.split('.').pop()?.toLowerCase() || 'bin';
  const safeName = `${params.folderName}/${Date.now()}_${crypto.randomUUID().slice(0, 8)}.${ext}`;

  const { error: upErr } = await db.storage
    .from('studio-media')
    .upload(safeName, params.file, { contentType: params.file.type, upsert: false });
  if (upErr) throw new Error(`خطا در آپلود به Storage: ${upErr.message}`);

  const { data: pub } = db.storage.from('studio-media').getPublicUrl(safeName);

  const { data: asset, error: dbErr } = await db
    .from('media_assets')
    .insert({
      storage_path: safeName,
      public_url: pub.publicUrl,
      category: params.category,
      folder_name: params.folderName,
      mime_type: params.file.type,
      file_size_bytes: params.file.size,
      alt_text: params.altText ?? '',
    })
    .select()
    .single();
  if (dbErr) throw new Error(dbErr.message);
  return asset;
}

export async function deleteStudioMedia(assetId: string, storagePath: string) {
  const db = requireDb();
  await db.storage.from('studio-media').remove([storagePath]);
  const { error } = await db.from('media_assets').delete().eq('id', assetId);
  if (error) throw new Error(error.message);
}

export async function saveQuizDraftToSupabase(payload: QuizDraftPayload, submitForReview: boolean) {
  const db = requireDb();
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) throw new Error('لطفاً ابتدا وارد حساب کاربری خود شوید.');

  const slug = `quiz-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const levelPayload = {
    category_id: payload.categoryId,
    slug,
    level_number: Math.floor(Date.now() / 1000) % 100000,
    difficulty: payload.difficulty,
    cover_asset_id: payload.coverAssetId ?? null,
    internal_title_fa: payload.internalTitleFa,
    randomize_order: payload.randomizeOrder,
    overall_timer_sec: payload.overallTimerSec,
    countdown_start_sec: payload.countdownStartSec,
    time_limit_sec: payload.defaultTimeLimitSec,
    points_per_question: payload.defaultPoints,
    wrong_penalty: payload.wrongPenalty,
    speed_bonus_enabled: payload.speedBonusEnabled,
    timeout_behavior: payload.timeoutBehavior,
    min_unlock_score: payload.minUnlockScore,
    pass_min_score: payload.passMinScore ?? 100,
    star_1_min_score: payload.star1MinScore ?? 100,
    star_2_min_score: payload.star2MinScore ?? 200,
    star_3_min_score: payload.star3MinScore ?? 300,
    total_time_limit_sec: payload.overallTimerSec,
    allow_practice_replay: payload.allowPracticeReplay ?? true,
    max_official_attempts: payload.maxOfficialAttempts ?? null,
    prerequisite_level_id: payload.prerequisiteLevelId ?? null,
    is_vip_only: false,
    status: submitForReview ? 'in_review' : 'draft',
    created_by: auth.user.id,
  };

  let levelId = payload.existingLevelId;
  if (levelId) {
    const { error } = await db.from('levels').update(levelPayload).eq('id', levelId);
    if (error) throw new Error(error.message);
  } else {
    const { data: inserted, error } = await db.from('levels').insert(levelPayload).select('id').single();
    if (error || !inserted) throw new Error(error?.message || 'خطا در ثبت کوییز جدید');
    levelId = inserted.id;
  }

  // Upsert staff-only internal Persian notes (NEVER returned in public player APIs)
  await db.from('level_internal_notes').upsert({
    level_id: levelId,
    title_fa: payload.internalTitleFa,
    description_fa: payload.internalDescriptionFa ?? '',
    updated_by: auth.user.id,
    updated_at: new Date().toISOString(),
  });

  // Upsert TR / EN level translations
  await db.from('level_translations').upsert([
    { level_id: levelId, locale: 'tr', title: payload.titleTr, short_description: payload.descriptionTr },
    { level_id: levelId, locale: 'en', title: payload.titleEn || payload.titleTr, short_description: payload.descriptionEn },
  ]);

  // Save each question & private answer key securely
  for (let i = 0; i < payload.questions.length; i++) {
    const q = payload.questions[i];
    const { data: savedQ, error: qErr } = await db
      .from('questions')
      .insert({
        category_id: payload.categoryId,
        question_type: q.questionType,
        difficulty: q.difficulty,
        answer_mode: q.answerMode,
        default_points: q.points,
        wrong_penalty: q.wrongPenalty,
        default_time_limit_sec: q.timeLimitSec,
        timer_enabled: q.timerEnabled,
        speed_bonus_enabled: q.speedBonusEnabled,
        time_bonus_enabled: q.timeBonusEnabled,
        timeout_behavior: q.timeoutBehavior,
        case_sensitive: q.caseSensitive,
        main_asset_id: q.imageAssetId ?? null,
        audio_asset_id: q.audioAssetId ?? null,
        image_display_config: { fit: q.imageFit, blurPx: q.blurPx, silhouette: q.silhouette },
        layout_config: q.visualConfig ?? {},
        status: submitForReview ? 'in_review' : 'draft',
        created_by: auth.user.id,
      })
      .select('id')
      .single();

    if (qErr || !savedQ) throw new Error(qErr?.message || `خطا در ثبت سؤال شماره ${i + 1}`);

    await db.from('question_translations').insert([
      {
        question_id: savedQ.id,
        locale: 'tr',
        prompt_text: q.promptTr,
        hint_text: q.hintTr,
        explanation_text: q.explanationTr,
        clues: q.clues,
      },
      {
        question_id: savedQ.id,
        locale: 'en',
        prompt_text: q.promptEn || q.promptTr,
        hint_text: q.hintEn,
        explanation_text: q.explanationEn,
        clues: q.clues,
      },
    ]);

    let correctOptionId: string | null = null;
    if (q.answerMode === 'choice') {
      for (let oi = 0; oi < q.options.length; oi++) {
        const opt = q.options[oi];
        const { data: savedOpt, error: optErr } = await db
          .from('answer_options')
          .insert({ question_id: savedQ.id, sort_order: oi })
          .select('id')
          .single();
        if (optErr || !savedOpt) throw new Error(optErr?.message || 'خطا در ذخیره گزینه');

        await db.from('answer_option_translations').insert([
          { option_id: savedOpt.id, locale: 'tr', label: opt.labelTr },
          { option_id: savedOpt.id, locale: 'en', label: opt.labelEn || opt.labelTr },
        ]);
        if (oi === q.correctOptionIndex) correctOptionId = savedOpt.id;
      }
    }

    // Staff-only internal Persian translation & editor note (zero public access via RLS)
    await db.from('question_internal_notes').upsert({
      question_id: savedQ.id,
      prompt_fa: q.promptFa ?? '',
      explanation_fa: q.explanationFa ?? '',
      editor_note_fa: q.editorNoteFa ?? '',
      updated_by: auth.user.id,
      updated_at: new Date().toISOString(),
    });

    // Stored strictly in private question_answer_keys (never exposed to players before answering)
    const { error: keyErr } = await db.from('question_answer_keys').upsert({
      question_id: savedQ.id,
      correct_option_id: correctOptionId,
      accepted_text_answers: q.acceptedTextAnswers,
    });
    if (keyErr) throw new Error(keyErr.message);

    // Link to public level
    await db.from('level_questions').upsert({
      level_id: levelId,
      question_id: savedQ.id,
      sort_order: i,
      override_points: q.points,
      override_time_limit_sec: q.timeLimitSec,
    });

    // Optional link to YouTube Video Campaign
    if (payload.campaignId) {
      await db.from('campaign_questions').upsert({
        campaign_id: payload.campaignId,
        question_id: savedQ.id,
        sort_order: i,
        override_points: q.points,
        override_time_limit_sec: q.timeLimitSec,
      });
    }
  }

  // Preserve content version snapshot for rollback/audit
  await db.rpc('save_content_version_snapshot', {
    p_entity_type: 'level',
    p_entity_id: levelId,
    p_snapshot: { title_tr: payload.titleTr, question_count: payload.questions.length, difficulty: payload.difficulty },
  });

  return levelId;
}

export async function transitionStudioStatus(
  entityType: 'question' | 'level' | 'campaign',
  entityId: string,
  toStatus: ContentStatus,
  comment = ''
) {
  const db = requireDb();
  const { data, error } = await db.rpc('transition_content_status', {
    p_entity_type: entityType,
    p_entity_id: entityId,
    p_to_status: toStatus,
    p_comment: comment,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function duplicateQuiz(levelId: string) {
  const db = requireDb();
  const { data, error } = await db.rpc('duplicate_level_quiz', { p_level_id: levelId });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function fetchEditorsList() {
  const db = requireDb();
  const { data, error } = await db
    .from('user_roles')
    .select('id, user_id, role, created_at, profiles(username, display_name, avatar_url)')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function updateUserRole(targetUserId: string, role: AppRole) {
  const db = requireDb();
  const { error } = await db.from('user_roles').upsert({ user_id: targetUserId, role }, { onConflict: 'user_id,role' });
  if (error) throw new Error(error.message);
}

export async function fetchStudioSettings() {
  const db = requireDb();
  const { data, error } = await db.from('studio_settings').select('*').eq('id', 1).single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateStudioSettings(patch: Record<string, unknown>) {
  const db = requireDb();
  const { error } = await db.from('studio_settings').update(patch).eq('id', 1);
  if (error) throw new Error(error.message);
}

export async function fetchAuditLogs() {
  const db = requireDb();
  const { data, error } = await db
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return data ?? [];
}
