import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Eye,
  FileText,
  Film,
  Heart,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Menu,
  Plus,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  BarChart3,
  Clock,
  X,
} from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import {
  DIFFICULTY_LABELS_FA,
  QUESTION_TYPES_18,
  QUESTION_TYPES_EXTENDED,
  STATUS_LABELS_FA,
  STUDIO_SECTIONS,
  type StudioQuestionType,
  type StudioSectionId,
} from '@/features/studio/studioConstants';
import {
  deleteStudioMedia,
  duplicateQuiz,
  fetchAuditLogs,
  fetchEditorsList,
  fetchMediaLibrary,
  fetchStudioCampaigns,
  fetchStudioCategories,
  fetchStudioDashboardStats,
  fetchStudioQuestions,
  fetchStudioQuizzes,
  fetchStudioSettings,
  saveQuizDraftToSupabase,
  transitionStudioStatus,
  updateStudioSettings,
  updateUserRole,
  uploadStudioMedia,
  type QuizQuestionDraft,
} from '@/features/studio/studioApi';
import { ChannelSupportSettingsPanel } from '@/features/studio/ChannelSupportSettingsPanel';
import { BilingualLabel } from '@/features/studio/BilingualLabel';
import { DEFAULT_VISUAL_CONFIG, VisualQuestionDesigner } from '@/features/studio/VisualQuestionDesigner';
import { getSiteLogoUrl, resetSiteLogo, uploadSiteLogo } from '@/services/brandLogoService';
import type { AppRole, ContentStatus, DifficultyLevel } from '@/types/database';

const DEFAULT_STUDIO_SETTINGS = {
  id: 1,
  allow_reviewer_publish: false,
  map_display_mode: 'adventure',
  default_question_time_sec: 20,
  default_question_points: 100,
  max_upload_mb: 10,
};

function makeEmptyQuestion(type: StudioQuestionType = 'text'): QuizQuestionDraft {
  const meta = QUESTION_TYPES_18.find((t) => t.id === type) ?? QUESTION_TYPES_18[0];
  return {
    localId: crypto.randomUUID(),
    questionType: type,
    answerMode: type === 'true_false' ? 'choice' : meta.defaultMode,
    promptTr: '',
    promptEn: '',
    hintTr: '',
    hintEn: '',
    explanationTr: '',
    explanationEn: '',
    clues: meta.needsClues ? [''] : [],
    options:
      type === 'true_false'
        ? [
            { labelTr: 'Doğru', labelEn: 'True' },
            { labelTr: 'Yanlış', labelEn: 'False' },
          ]
        : [
            { labelTr: '', labelEn: '' },
            { labelTr: '', labelEn: '' },
            { labelTr: '', labelEn: '' },
            { labelTr: '', labelEn: '' },
          ],
    correctOptionIndex: 0,
    acceptedTextAnswers: [],
    caseSensitive: false,
    points: 100,
    wrongPenalty: 0,
    timeLimitSec: 20,
    timerEnabled: true,
    speedBonusEnabled: true,
    timeBonusEnabled: false,
    timeoutBehavior: 'next_question',
    difficulty: 'medium',
    imageAssetId: null,
    imagePreviewUrl: null,
    audioAssetId: null,
    audioPreviewUrl: null,
    blurPx: meta.defaultBlur ?? 0,
    silhouette: Boolean(meta.defaultSilhouette),
    imageFit: 'contain',
    promptFa: '',
    explanationFa: '',
    editorNoteFa: '',
    visualConfig: { ...DEFAULT_VISUAL_CONFIG },
  };
}

const SECTION_ICONS: Record<StudioSectionId, React.ReactNode> = {
  dashboard: <LayoutDashboard className="h-4 w-4" />,
  builder: <Plus className="h-4 w-4" />,
  quizzes: <Layers className="h-4 w-4" />,
  question_bank: <FileText className="h-4 w-4" />,
  media: <ImageIcon className="h-4 w-4" />,
  campaigns: <Film className="h-4 w-4" />,
  drafts: <FileText className="h-4 w-4" />,
  in_review: <Clock className="h-4 w-4" />,
  approved: <CheckCircle2 className="h-4 w-4" />,
  published: <ShieldCheck className="h-4 w-4" />,
  analytics: <BarChart3 className="h-4 w-4" />,
  editors: <Users className="h-4 w-4" />,
  channel_support: <Heart className="h-4 w-4 text-brand-red" />,
  settings: <Settings className="h-4 w-4" />,
};

export function StudioPage() {
  const { user, roles, isOwner, hasRole, isConfigured } = useAuth();
  const isReviewer = hasRole('reviewer');
  const [activeSection, setActiveSection] = useState<StudioSectionId>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Remote Supabase State (zero localStorage DB)
  const [stats, setStats] = useState<Awaited<ReturnType<typeof fetchStudioDashboardStats>> | null>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [questionsBank, setQuestionsBank] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [mediaItems, setMediaItems] = useState<any[]>([]);
  const [editors, setEditors] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(DEFAULT_STUDIO_SETTINGS);

  // Quiz Management Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<ContentStatus | 'all'>('all');
  const [diffFilter, setDiffFilter] = useState<DifficultyLevel | 'all'>('all');
  const [sortBy, setSortBy] = useState<'updated_at' | 'title'>('updated_at');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  // Media Center State
  const [mediaSearch, setMediaSearch] = useState('');
  const [mediaCategory, setMediaCategory] = useState('all');
  const [uploadCategory, setUploadCategory] = useState<'player' | 'logo' | 'flag' | 'question' | 'blurred' | 'silhouette' | 'audio' | 'thumbnail'>('player');
  const [uploadFolder, setUploadFolder] = useState('general');

  // Review Comment Modal
  const [reviewModal, setReviewModal] = useState<{ entityId: string; toStatus: ContentStatus; title: string } | null>(null);
  const [reviewComment, setReviewComment] = useState('');
  const [brandLogoPreview, setBrandLogoPreview] = useState<string | null>(() => getSiteLogoUrl());
  const [brandLogoBusy, setBrandLogoBusy] = useState(false);

  // Visual Quiz Builder State
  const [internalTitleFa, setInternalTitleFa] = useState('');
  const [titleTr, setTitleTr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [descriptionTr, setDescriptionTr] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedCampaignId, setSelectedCampaignId] = useState('');
  const [quizDifficulty, setQuizDifficulty] = useState<DifficultyLevel>('medium');
  const [randomizeOrder, setRandomizeOrder] = useState(false);
  const [overallTimerSec, setOverallTimerSec] = useState<number | ''>('');
  const [countdownStartSec, setCountdownStartSec] = useState(3);
  const [defaultTimeLimitSec, setDefaultTimeLimitSec] = useState(20);
  const [defaultPoints, setDefaultPoints] = useState(100);
  const [wrongPenalty, setWrongPenalty] = useState(0);
  const [speedBonusEnabled, setSpeedBonusEnabled] = useState(true);
  const [timeoutBehavior, setTimeoutBehavior] = useState<'next_question' | 'show_answer_then_next' | 'end_quiz'>('next_question');
  const [minUnlockScore, setMinUnlockScore] = useState(0);
  const [isVipOnly, setIsVipOnly] = useState(false);
  const [draftQuestions, setDraftQuestions] = useState<QuizQuestionDraft[]>([makeEmptyQuestion('text')]);

  // Live Interactive Quiz Preview State (Never writes to leaderboards/stats)
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [previewScore, setPreviewScore] = useState(0);
  const [previewTimeLeft, setPreviewTimeLeft] = useState(20);
  const [previewAnswered, setPreviewAnswered] = useState<{ correct: boolean; message: string } | null>(null);
  const [previewTyping, setPreviewTyping] = useState('');

  const notify = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 4000);
  };

  const loadAll = async () => {
    if (!isConfigured) return;
    setLoading(true);
    try {
      const [st, cats, qz, qb, camp, med, eds, logs, cfg] = await Promise.all([
        fetchStudioDashboardStats().catch(() => null),
        fetchStudioCategories().catch(() => []),
        fetchStudioQuizzes('all').catch(() => []),
        fetchStudioQuestions().catch(() => []),
        fetchStudioCampaigns().catch(() => []),
        fetchMediaLibrary().catch(() => []),
        isOwner ? fetchEditorsList().catch(() => []) : Promise.resolve([]),
        isOwner ? fetchAuditLogs().catch(() => []) : Promise.resolve([]),
        fetchStudioSettings().catch(() => null),
      ]);
      setStats(st);
      setCategories(cats);
      if (cats.length > 0 && !selectedCategoryId) setSelectedCategoryId(cats[0].id);
      setQuizzes(qz);
      setQuestionsBank(qb);
      setCampaigns(camp);
      setMediaItems(med);
      setEditors(eds);
      setAuditLogs(logs);
      setSettings(cfg ? { ...DEFAULT_STUDIO_SETTINGS, ...cfg } : DEFAULT_STUDIO_SETTINGS);
    } catch (err) {
      notify('err', (err as Error).message || 'خطا در دریافت اطلاعات از سرور');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [isConfigured, isOwner]);

  // Preview countdown timer
  useEffect(() => {
    if (!previewOpen || previewAnswered) return;
    const current = draftQuestions[previewIdx];
    if (!current || !current.timerEnabled) return;
    const id = window.setInterval(() => {
      setPreviewTimeLeft((prev) => {
        if (prev <= 1) {
          setPreviewAnswered({ correct: false, message: 'زمان تمام شد (Timeout)' });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [previewOpen, previewIdx, previewAnswered, draftQuestions]);

  const filteredQuizzes = useMemo(() => {
    let rows = [...quizzes];
    if (activeSection === 'drafts') rows = rows.filter((q) => q.status === 'draft' || q.status === 'changes_requested');
    else if (activeSection === 'in_review') rows = rows.filter((q) => q.status === 'in_review');
    else if (activeSection === 'approved') rows = rows.filter((q) => q.status === 'approved');
    else if (activeSection === 'published') rows = rows.filter((q) => q.status === 'published');
    else if (statusFilter !== 'all') rows = rows.filter((q) => q.status === statusFilter);

    if (diffFilter !== 'all') rows = rows.filter((q) => q.difficulty === diffFilter);
    if (searchTerm.trim()) {
      const s = searchTerm.trim().toLowerCase();
      rows = rows.filter((q) => {
        const fa = String(q.internal_title_fa || '').toLowerCase();
        const tr = String(q.level_translations?.find((t: any) => t.locale === 'tr')?.title || '').toLowerCase();
        return fa.includes(s) || tr.includes(s) || String(q.slug).toLowerCase().includes(s);
      });
    }
    rows.sort((a, b) => {
      if (sortBy === 'title') {
        return String(a.internal_title_fa || a.slug).localeCompare(String(b.internal_title_fa || b.slug));
      }
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });
    return rows;
  }, [quizzes, activeSection, statusFilter, diffFilter, searchTerm, sortBy]);

  const pagedQuizzes = filteredQuizzes.slice((page - 1) * pageSize, page * pageSize);
  const totalPages = Math.max(1, Math.ceil(filteredQuizzes.length / pageSize));

  const updateQuestion = (localId: string, patch: Partial<QuizQuestionDraft>) => {
    setDraftQuestions((prev) => prev.map((q) => (q.localId === localId ? { ...q, ...patch } : q)));
  };

  const moveQuestion = (idx: number, dir: -1 | 1) => {
    setDraftQuestions((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleSaveQuiz = async (submitForReview: boolean) => {
    if (!selectedCategoryId) {
      notify('err', 'لطفاً ابتدا یک دسته‌بندی برای کوییز انتخاب کنید.');
      return;
    }
    if (!titleTr.trim()) {
      notify('err', 'وارد کردن عنوان ترکی (TR) برای نمایش به بازیکنان الزامی است.');
      return;
    }
    if (draftQuestions.some((q) => !q.promptTr.trim())) {
      notify('err', 'متن ترکی تمام سؤالات باید تکمیل شود.');
      return;
    }
    setLoading(true);
    try {
      await saveQuizDraftToSupabase(
        {
          categoryId: selectedCategoryId,
          internalTitleFa: internalTitleFa.trim() || titleTr.trim(),
          titleTr: titleTr.trim(),
          titleEn: titleEn.trim(),
          descriptionTr: descriptionTr.trim(),
          descriptionEn: descriptionEn.trim(),
          difficulty: quizDifficulty,
          randomizeOrder,
          overallTimerSec: overallTimerSec === '' ? null : Number(overallTimerSec),
          countdownStartSec,
          defaultTimeLimitSec,
          defaultPoints,
          wrongPenalty,
          speedBonusEnabled,
          timeoutBehavior,
          minUnlockScore,
          isVipOnly,
          campaignId: selectedCampaignId || null,
          questions: draftQuestions,
        },
        submitForReview
      );
      notify('ok', submitForReview ? 'کوییز با موفقیت برای بازبین ارسال شد.' : 'پیش‌نویس کوییز با موفقیت در دیتابیس ذخیره شد.');
      setInternalTitleFa('');
      setTitleTr('');
      setTitleEn('');
      setDraftQuestions([makeEmptyQuestion('text')]);
      await loadAll();
      setActiveSection(submitForReview ? 'in_review' : 'drafts');
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>, questionLocalId?: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const asset = await uploadStudioMedia({
        file,
        category: questionLocalId ? (file.type.startsWith('audio/') ? 'audio' : 'question') : uploadCategory,
        folderName: uploadFolder.trim() || 'general',
        altText: file.name,
      });
      if (questionLocalId) {
        if (file.type.startsWith('audio/')) {
          updateQuestion(questionLocalId, { audioAssetId: asset.id, audioPreviewUrl: asset.public_url });
        } else {
          updateQuestion(questionLocalId, { imageAssetId: asset.id, imagePreviewUrl: asset.public_url });
        }
      }
      notify('ok', 'فایل با موفقیت در Supabase Storage آپلود و ذخیره شد.');
      await loadAll();
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  };

  const handleTransitionConfirm = async () => {
    if (!reviewModal) return;
    setLoading(true);
    try {
      await transitionStudioStatus('level', reviewModal.entityId, reviewModal.toStatus, reviewComment.trim());
      notify('ok', `وضعیت کوییز به «${STATUS_LABELS_FA[reviewModal.toStatus]?.label ?? reviewModal.toStatus}» تغییر یافت.`);
      setReviewModal(null);
      setReviewComment('');
      await loadAll();
    } catch (err) {
      notify('err', (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const startLivePreview = () => {
    setPreviewIdx(0);
    setPreviewScore(0);
    setPreviewAnswered(null);
    setPreviewTyping('');
    setPreviewTimeLeft(draftQuestions[0]?.timeLimitSec ?? defaultTimeLimitSec);
    setPreviewOpen(true);
  };

  const visibleSections = STUDIO_SECTIONS.filter((s) => !s.ownerOnly || isOwner);

  return (
    <div dir="rtl" lang="fa" className="min-h-[calc(100vh-4rem)] bg-pitch-950 text-slate-100">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 left-5 z-50 rounded-xl border px-4 py-3 text-xs font-bold shadow-2xl ${
            toast.type === 'ok'
              ? 'border-neon/50 bg-pitch-900 text-neon'
              : 'border-brand-red/50 bg-rose-950 text-rose-200'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Top Mobile Bar */}
      <div className="flex items-center justify-between border-b border-white/10 bg-pitch-900 px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2 font-black text-white">
          <ShieldCheck className="h-5 w-5 text-neon" />
          <span>استودیو مدیریت GOL VE BILGI</span>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen((v) => !v)}
          className="rounded-lg border border-white/15 p-2 text-slate-200"
        >
          {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      <div className="mx-auto flex max-w-[1600px]">
        {/* Persian RTL Sidebar */}
        <aside
          className={`${
            sidebarOpen ? 'block' : 'hidden'
          } w-64 shrink-0 border-l border-white/10 bg-pitch-900 p-4 lg:block`}
        >
          <div className="mb-5 rounded-2xl border border-neon/25 bg-pitch-950 p-3.5">
            <p className="text-xs font-black text-neon">GOL VE BILGI STUDIO</p>
            <p className="mt-1 text-[11px] text-slate-400">
              نقش شما: <strong className="text-brand-gold">{roles.join(' / ')}</strong>
            </p>
          </div>

          <nav className="space-y-1">
            {visibleSections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => {
                  setActiveSection(sec.id);
                  setSidebarOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                  activeSection === sec.id
                    ? 'bg-neon/15 text-neon ring-1 ring-neon/40'
                    : 'text-slate-300 hover:bg-pitch-800 hover:text-white'
                }`}
              >
                {SECTION_ICONS[sec.id]}
                <span>{sec.labelFa}</span>
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={loadAll}
            disabled={loading || !isConfigured}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-pitch-950 py-2 text-xs font-bold text-slate-300 hover:border-neon/50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>بروزرسانی اطلاعات سرور</span>
          </button>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {!isConfigured && (
            <div className="mb-6 rounded-2xl border border-brand-gold/40 bg-brand-gold/10 p-4 text-xs text-amber-200">
              <strong className="text-brand-gold">اتصال Supabase برقرار نیست:</strong> این پنل بدون داده جعلی یا
              localStorage ساخته شده است. برای ذخیره‌سازی واقعی کوییزها، آپلود فایل‌ها و گردش کار تأیید، مقادیر
              Supabase را در فایل <code>.env.local</code> وارد کرده و مایگریشن <code>0007_persian_studio_extensions.sql</code> را اجرا کنید.
            </div>
          )}

          {/* 1. DASHBOARD */}
          {activeSection === 'dashboard' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-black text-white">داشبورد اصلی استودیو</h1>
                <p className="mt-1 text-xs text-slate-400">نمای کلی کوییزها، سؤالات، کمپین‌ها و وضعیت تأیید محتوا در دیتابیس واقعی.</p>
              </div>
              <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                <div className="rounded-2xl border border-white/10 bg-pitch-900 p-5">
                  <span className="text-xs text-slate-400">کل کوییزها</span>
                  <p className="mt-1 text-3xl font-black text-white">{stats?.totalQuizzes ?? 0}</p>
                </div>
                <div className="rounded-2xl border border-amber-400/30 bg-pitch-900 p-5">
                  <span className="text-xs text-amber-300">در انتظار تأیید</span>
                  <p className="mt-1 text-3xl font-black text-amber-300">{stats?.inReview ?? 0}</p>
                </div>
                <div className="rounded-2xl border border-neon/30 bg-pitch-900 p-5">
                  <span className="text-xs text-neon">منتشرشده‌ها</span>
                  <p className="mt-1 text-3xl font-black text-neon">{stats?.published ?? 0}</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-pitch-900 p-5">
                  <span className="text-xs text-slate-400">کل سؤالات</span>
                  <p className="mt-1 text-3xl font-black text-white">{stats?.totalQuestions ?? 0}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setActiveSection('builder')}
                  className="inline-flex items-center gap-2 rounded-xl bg-neon px-5 py-3 text-xs font-black text-pitch-950"
                >
                  <Plus className="h-4 w-4" /> ساخت کوییز جدید
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSection('media')}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-pitch-900 px-5 py-3 text-xs font-bold text-white"
                >
                  <FolderOpen className="h-4 w-4 text-neon" /> مدیریت تصاویر و فایل‌ها
                </button>
              </div>
            </div>
          )}

          {/* 2. ADVANCED VISUAL QUIZ BUILDER */}
          {activeSection === 'builder' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-black text-white">ساخت کوییز جدید (بدون کدنویسی)</h1>
                  <p className="mt-1 text-xs text-slate-400">پشتیبانی از ۱۸ نوع سؤال، تنظیمات پیشرفته تایمر، فایل صوتی، سیلوئت، تصویر تار و پیش‌نمایش زنده.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={startLivePreview}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-neon/40 bg-neon/10 px-4 py-2.5 text-xs font-bold text-neon"
                  >
                    <Eye className="h-4 w-4" /> پیش‌نمایش زنده
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleSaveQuiz(false)}
                    className="rounded-xl border border-white/15 bg-pitch-800 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    ذخیره پیش‌نویس
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleSaveQuiz(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-neon px-5 py-2.5 text-xs font-black text-pitch-950 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" /> ارسال برای تأیید
                  </button>
                </div>
              </div>

              {/* Quiz Metadata Card */}
              <div className="rounded-2xl border border-white/10 bg-pitch-900 p-5 space-y-4">
                <h2 className="text-sm font-black text-neon">مشخصات اصلی کوییز</h2>
                <div className="grid gap-3 md:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-300">عنوان داخلی (فارسی)</label>
                    <input value={internalTitleFa} onChange={(e) => setInternalTitleFa(e.target.value)} className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-xs text-white" placeholder="مثلاً: چالش اسطوره‌های جام جهانی" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-300">عنوان بازیکن (ترکی TR) *</label>
                    <input value={titleTr} onChange={(e) => setTitleTr(e.target.value)} dir="ltr" className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-xs text-white" placeholder="Dünya Kupası Efsaneleri" />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-300">عنوان بازیکن (انگلیسی EN)</label>
                    <input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} dir="ltr" className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-xs text-white" placeholder="World Cup Legends" />
                  </div>
                </div>
                <div className="grid gap-3 md:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-300">دسته‌بندی</label>
                    <select value={selectedCategoryId} onChange={(e) => setSelectedCategoryId(e.target.value)} className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-xs text-white">
                      {categories.length === 0 && <option value="">ابتدا دسته‌بندی بسازید</option>}
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.question_category_translations?.find((t: any) => t.locale === 'tr')?.name || c.slug}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-300">سطح دشواری</label>
                    <select value={quizDifficulty} onChange={(e) => setQuizDifficulty(e.target.value as DifficultyLevel)} className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-xs text-white">
                      <option value="easy">آسان</option>
                      <option value="medium">متوسط</option>
                      <option value="hard">سخت</option>
                      <option value="legend">افسانه‌ای</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold text-slate-300">اتصال به کمپین یوتیوب (اختیاری)</label>
                    <select value={selectedCampaignId} onChange={(e) => setSelectedCampaignId(e.target.value)} className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-xs text-white">
                      <option value="">بدون کمپین (مرحله عمومی)</option>
                      {campaigns.map((c) => (
                        <option key={c.id} value={c.id}>{c.slug}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-end gap-4 pb-1 text-xs">
                    <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={randomizeOrder} onChange={(e) => setRandomizeOrder(e.target.checked)} /> ترتیب تصادفی</label>
                    <label className="inline-flex items-center gap-1.5 text-brand-gold"><input type="checkbox" checked={isVipOnly} onChange={(e) => setIsVipOnly(e.target.checked)} /> ویژه VIP</label>
                  </div>
                </div>
              </div>

              {/* Advanced Timer & Scoring Panel */}
              <div className="rounded-2xl border border-white/10 bg-pitch-900 p-5 space-y-3">
                <h2 className="text-sm font-black text-brand-gold">تنظیمات پیشرفته تایمر و امتیازدهی</h2>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-6 text-xs">
                  <div><label className="mb-1 block text-slate-400">تایمر کل کوییز (ثانیه)</label><input type="number" value={overallTimerSec} onChange={(e) => setOverallTimerSec(e.target.value === '' ? '' : Number(e.target.value))} placeholder="اختیاری" className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-white" /></div>
                  <div><label className="mb-1 block text-slate-400">شمارش معکوس شروع</label><input type="number" min={0} max={10} value={countdownStartSec} onChange={(e) => setCountdownStartSec(Number(e.target.value))} className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-white" /></div>
                  <div><label className="mb-1 block text-slate-400">زمان پیش‌فرض هر سؤال</label><input type="number" min={5} value={defaultTimeLimitSec} onChange={(e) => setDefaultTimeLimitSec(Number(e.target.value))} className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-white" /></div>
                  <div><label className="mb-1 block text-slate-400">امتیاز پیش‌فرض درست</label><input type="number" min={0} value={defaultPoints} onChange={(e) => setDefaultPoints(Number(e.target.value))} className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-white" /></div>
                  <div><label className="mb-1 block text-slate-400">جریمه پاسخ غلط</label><input type="number" min={0} value={wrongPenalty} onChange={(e) => setWrongPenalty(Number(e.target.value))} className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-white" /></div>
                  <div><label className="mb-1 block text-slate-400">رفتار پایان زمان</label>
                    <select value={timeoutBehavior} onChange={(e) => setTimeoutBehavior(e.target.value as any)} className="w-full rounded-xl border border-white/15 bg-pitch-950 px-2 py-2 text-white">
                      <option value="next_question">رفتن به سؤال بعد</option>
                      <option value="show_answer_then_next">نمایش جواب و سپس بعدی</option>
                      <option value="end_quiz">پایان کوییز</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-300">
                  <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={speedBonusEnabled} onChange={(e) => setSpeedBonusEnabled(e.target.checked)} /> پاداش سرعت پاسخ</label>
                  <label className="inline-flex items-center gap-1.5">حداقل امتیاز باز شدن مرحله بعد: <input type="number" min={0} value={minUnlockScore} onChange={(e) => setMinUnlockScore(Number(e.target.value))} className="w-20 rounded-lg border border-white/15 bg-pitch-950 px-2 py-1 text-white" /></label>
                </div>
              </div>

              {/* Questions Stack */}
              <div className="space-y-4">
                {draftQuestions.map((q, idx) => (
                  <div key={q.localId} className="rounded-2xl border border-white/10 bg-pitch-900 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                      <span className="text-sm font-black text-neon">سؤال شماره {idx + 1}</span>
                      <div className="flex items-center gap-1.5">
                        <button type="button" onClick={() => moveQuestion(idx, -1)} className="rounded-lg bg-pitch-800 p-1.5 text-slate-300 hover:text-white" title="بالا"><ArrowUp className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={() => moveQuestion(idx, 1)} className="rounded-lg bg-pitch-800 p-1.5 text-slate-300 hover:text-white" title="پایین"><ArrowDown className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={() => setDraftQuestions((p) => [...p, { ...q, localId: crypto.randomUUID() }])} className="rounded-lg bg-pitch-800 p-1.5 text-slate-300 hover:text-neon" title="تکثیر"><Copy className="h-3.5 w-3.5" /></button>
                        <button type="button" onClick={() => setDraftQuestions((p) => (p.length > 1 ? p.filter((x) => x.localId !== q.localId) : p))} className="rounded-lg bg-pitch-800 p-1.5 text-rose-400 hover:bg-rose-950" title="حذف"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </div>

                    <div className="grid gap-3 md:grid-cols-4 text-xs">
                      <div className="md:col-span-2">
                        <label className="mb-1 block text-slate-400">نوع سؤال (۱۸ قالب)</label>
                        <select
                          value={q.questionType}
                          onChange={(e) => {
                            const nextType = e.target.value as StudioQuestionType;
                            const meta = QUESTION_TYPES_18.find((t) => t.id === nextType);
                            updateQuestion(q.localId, {
                              questionType: nextType,
                              answerMode: meta?.defaultMode ?? 'choice',
                              blurPx: meta?.defaultBlur ?? 0,
                              silhouette: Boolean(meta?.defaultSilhouette),
                            });
                          }}
                          className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-white"
                        >
                          {QUESTION_TYPES_EXTENDED.map((qt) => (
                            <option key={qt.id} value={qt.id}>{qt.labelFa}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-slate-400">زمان این سؤال (ثانیه)</label>
                        <input type="number" min={5} value={q.timeLimitSec} onChange={(e) => updateQuestion(q.localId, { timeLimitSec: Number(e.target.value) })} className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-white" />
                      </div>
                      <div>
                        <label className="mb-1 block text-slate-400">امتیاز این سؤال</label>
                        <input type="number" min={0} value={q.points} onChange={(e) => updateQuestion(q.localId, { points: Number(e.target.value) })} className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-white" />
                      </div>
                    </div>

                    <div className="grid gap-3 md:grid-cols-2 text-xs">
                      <div>
                        <label className="mb-1 block text-slate-300">متن سؤال (ترکی TR) *</label>
                        <textarea rows={2} dir="ltr" value={q.promptTr} onChange={(e) => updateQuestion(q.localId, { promptTr: e.target.value })} className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-white" />
                      </div>
                      <div>
                        <label className="mb-1 block text-slate-300">متن سؤال (انگلیسی EN)</label>
                        <textarea rows={2} dir="ltr" value={q.promptEn} onChange={(e) => updateQuestion(q.localId, { promptEn: e.target.value })} className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-white" />
                      </div>
                    </div>

                    {/* Media & Visual Display Controls */}
                    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-pitch-950 p-3 text-xs">
                      <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg bg-pitch-800 px-3 py-1.5 font-bold text-neon hover:bg-pitch-700">
                        <Upload className="h-3.5 w-3.5" /> آپلود تصویر / لوگو / پرچم
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => handleMediaUpload(e, q.localId)} />
                      </label>
                      <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg bg-pitch-800 px-3 py-1.5 font-bold text-amber-300 hover:bg-pitch-700">
                        <Upload className="h-3.5 w-3.5" /> آپلود فایل صوتی
                        <input type="file" accept="audio/*" className="hidden" onChange={(e) => handleMediaUpload(e, q.localId)} />
                      </label>
                      <label className="inline-flex items-center gap-1.5">تاری (Blur): <input type="number" min={0} max={30} value={q.blurPx} onChange={(e) => updateQuestion(q.localId, { blurPx: Number(e.target.value) })} className="w-14 rounded-lg border border-white/15 bg-pitch-900 px-2 py-1 text-white" /></label>
                      <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={q.silhouette} onChange={(e) => updateQuestion(q.localId, { silhouette: e.target.checked })} /> حالت سیلوئت</label>
                      {q.imagePreviewUrl && <span className="text-neon">✓ تصویر متصل شد</span>}
                      {q.audioPreviewUrl && <span className="text-amber-300">✓ صوت متصل شد</span>}
                    </div>

                    {/* Choice vs Typing Answer Editor */}
                    {q.answerMode === 'choice' ? (
                      <div className="space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-300">گزینه‌های پاسخ (گزینه صحیح را علامت بزنید)</span>
                          <button type="button" onClick={() => updateQuestion(q.localId, { options: [...q.options, { labelTr: '', labelEn: '' }] })} className="text-neon font-bold hover:underline">+ افزودن گزینه</button>
                        </div>
                        <div className="grid gap-2 md:grid-cols-2">
                          {q.options.map((opt, oi) => (
                            <div key={oi} className={`flex items-center gap-2 rounded-xl border p-2 ${q.correctOptionIndex === oi ? 'border-neon bg-neon/10' : 'border-white/10 bg-pitch-950'}`}>
                              <input type="radio" name={`correct-${q.localId}`} checked={q.correctOptionIndex === oi} onChange={() => updateQuestion(q.localId, { correctOptionIndex: oi })} />
                              <input dir="ltr" value={opt.labelTr} onChange={(e) => { const next = [...q.options]; next[oi] = { ...opt, labelTr: e.target.value }; updateQuestion(q.localId, { options: next }); }} placeholder={`گزینه ${oi + 1} (TR)`} className="flex-1 bg-transparent text-xs text-white focus:outline-none" />
                              {q.options.length > 2 && (
                                <button type="button" onClick={() => updateQuestion(q.localId, { options: q.options.filter((_, i) => i !== oi), correctOptionIndex: 0 })} className="text-rose-400">×</button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2 text-xs">
                        <label className="block font-bold text-slate-300">پاسخ‌های تایپی قابل قبول (با کاما جدا کنید)</label>
                        <input dir="ltr" value={q.acceptedTextAnswers.join(', ')} onChange={(e) => updateQuestion(q.localId, { acceptedTextAnswers: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} placeholder="Arda Güler, Arda Guler, Guler" className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-white" />
                        <label className="inline-flex items-center gap-1.5 text-slate-300"><input type="checkbox" checked={q.caseSensitive} onChange={(e) => updateQuestion(q.localId, { caseSensitive: e.target.checked })} /> حساسیت به حروف بزرگ و کوچک</label>
                      </div>
                    )}

                    <div className="grid gap-3 md:grid-cols-2 text-xs">
                      <div>
                        <BilingualLabel tech="Explanation (TR)" fa="توضیح پاسخ صحیح (ترکی برای بازیکن)" />
                        <input dir="ltr" value={q.explanationTr} onChange={(e) => updateQuestion(q.localId, { explanationTr: e.target.value })} placeholder="توضیح پاسخ صحیح (ترکی TR)" className="mt-1 w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-white" />
                      </div>
                      <div>
                        <BilingualLabel tech="Optional Hint (TR)" fa="راهنمای اختیاری (ترکی)" />
                        <input dir="ltr" value={q.hintTr} onChange={(e) => updateQuestion(q.localId, { hintTr: e.target.value })} placeholder="راهنمای اختیاری (Hint)" className="mt-1 w-full rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-white" />
                      </div>
                    </div>

                    <VisualQuestionDesigner
                      config={q.visualConfig ?? DEFAULT_VISUAL_CONFIG}
                      promptTr={q.promptTr}
                      optionsTr={q.options.map((o) => o.labelTr)}
                      imageUrl={q.imagePreviewUrl}
                      promptFa={q.promptFa ?? ''}
                      explanationFa={q.explanationFa ?? ''}
                      editorNoteFa={q.editorNoteFa ?? ''}
                      onChangeConfig={(nextCfg) => updateQuestion(q.localId, { visualConfig: nextCfg })}
                      onChangeInternalFa={(patch) => updateQuestion(q.localId, patch)}
                      onDuplicateQuestion={() =>
                        setDraftQuestions((prev) => [
                          ...prev,
                          { ...q, localId: crypto.randomUUID(), visualConfig: { ...(q.visualConfig ?? DEFAULT_VISUAL_CONFIG) } },
                        ])
                      }
                    />
                  </div>
                ))}

                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setDraftQuestions((p) => [...p, makeEmptyQuestion('text')])}
                    className="w-full rounded-2xl border-2 border-dashed border-neon/40 bg-pitch-900 py-4 text-xs font-black text-neon hover:bg-neon/5"
                  >
                    <BilingualLabel tech="Add Question" fa="+ افزودن سؤال جدید به کوییز" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraftQuestions((p) => [...p, makeEmptyQuestion('custom')])}
                    className="w-full rounded-2xl border-2 border-dashed border-brand-gold/50 bg-pitch-900 py-4 text-xs font-black text-brand-gold hover:bg-brand-gold/5"
                  >
                    <BilingualLabel tech="Create Custom Quiz" fa="+ ساخت سؤال سفارشی آزاد" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3 & WORKFLOW TABLES: QUIZZES / DRAFTS / IN REVIEW / APPROVED / PUBLISHED */}
          {(['quizzes', 'drafts', 'in_review', 'approved', 'published'] as StudioSectionId[]).includes(activeSection) && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl font-black text-white">
                  {STUDIO_SECTIONS.find((s) => s.id === activeSection)?.labelFa}
                </h1>
                <div className="flex flex-wrap gap-2 text-xs">
                  <input value={searchTerm} onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }} placeholder="جستجو در عنوان..." className="rounded-xl border border-white/15 bg-pitch-900 px-3 py-2 text-white" />
                  <select value={diffFilter} onChange={(e) => setDiffFilter(e.target.value as any)} className="rounded-xl border border-white/15 bg-pitch-900 px-3 py-2 text-white">
                    <option value="all">همه سطوح</option>
                    <option value="easy">آسان</option>
                    <option value="medium">متوسط</option>
                    <option value="hard">سخت</option>
                    <option value="legend">افسانه‌ای</option>
                  </select>
                  {activeSection === 'quizzes' && (
                    <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} className="rounded-xl border border-white/15 bg-pitch-900 px-3 py-2 text-white">
                      <option value="all">همه وضعیت‌ها</option>
                      {Object.entries(STATUS_LABELS_FA).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                    </select>
                  )}
                  <select value={sortBy} onChange={(e) => setSortBy(e.target.value as any)} className="rounded-xl border border-white/15 bg-pitch-900 px-3 py-2 text-white">
                    <option value="updated_at">جدیدترین تغییر</option>
                    <option value="title">حروف الفبا</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-white/10 bg-pitch-900">
                <table className="w-full text-right text-xs">
                  <thead className="border-b border-white/10 bg-pitch-950 text-slate-400">
                    <tr>
                      <th className="px-4 py-3">عنوان کوییز</th>
                      <th className="px-4 py-3">تعداد سؤال</th>
                      <th className="px-4 py-3">دشواری</th>
                      <th className="px-4 py-3">آخرین تغییر</th>
                      <th className="px-4 py-3">وضعیت</th>
                      <th className="px-4 py-3">عملیات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {pagedQuizzes.length === 0 ? (
                      <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">موردی در این بخش یافت نشد.</td></tr>
                    ) : (
                      pagedQuizzes.map((qz) => {
                        const title = qz.internal_title_fa || qz.level_translations?.find((t: any) => t.locale === 'tr')?.title || qz.slug;
                        const st = STATUS_LABELS_FA[qz.status] ?? { label: qz.status, cls: '' };
                        return (
                          <tr key={qz.id} className="hover:bg-pitch-800/50">
                            <td className="px-4 py-3 font-bold text-white">{title}</td>
                            <td className="px-4 py-3">{qz.level_questions?.length ?? 0}</td>
                            <td className="px-4 py-3">{DIFFICULTY_LABELS_FA[qz.difficulty] ?? qz.difficulty}</td>
                            <td className="px-4 py-3 text-slate-400">{new Date(qz.updated_at).toLocaleDateString('fa-IR')}</td>
                            <td className="px-4 py-3"><span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${st.cls}`}>{st.label}</span></td>
                            <td className="px-4 py-3 flex flex-wrap gap-1.5">
                              <button type="button" onClick={() => duplicateQuiz(qz.id).then(() => { notify('ok', 'کپی پیش‌نویس ساخته شد.'); loadAll(); }).catch((e) => notify('err', e.message))} className="rounded-lg bg-pitch-800 px-2.5 py-1 text-[11px] font-bold text-slate-200">تکثیر</button>
                              {qz.status === 'draft' && <button type="button" onClick={() => setReviewModal({ entityId: qz.id, toStatus: 'in_review', title })} className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold text-amber-300">ارسال</button>}
                              {(isReviewer || isOwner) && qz.status === 'in_review' && (
                                <>
                                  <button type="button" onClick={() => setReviewModal({ entityId: qz.id, toStatus: 'approved', title })} className="rounded-lg bg-sky-500/20 px-2.5 py-1 text-[11px] font-bold text-sky-300">تأیید</button>
                                  <button type="button" onClick={() => setReviewModal({ entityId: qz.id, toStatus: 'changes_requested', title })} className="rounded-lg bg-orange-500/20 px-2.5 py-1 text-[11px] font-bold text-orange-300">درخواست اصلاح</button>
                                  <button type="button" onClick={() => setReviewModal({ entityId: qz.id, toStatus: 'rejected', title })} className="rounded-lg bg-rose-500/20 px-2.5 py-1 text-[11px] font-bold text-rose-300">رد</button>
                                </>
                              )}
                              {isOwner && qz.status !== 'published' && (
                                <button type="button" onClick={() => setReviewModal({ entityId: qz.id, toStatus: 'published', title })} className="rounded-lg bg-neon px-2.5 py-1 text-[11px] font-black text-pitch-950">انتشار</button>
                              )}
                              {isOwner && qz.status !== 'archived' && (
                                <button type="button" onClick={() => setReviewModal({ entityId: qz.id, toStatus: 'archived', title })} className="rounded-lg bg-pitch-800 px-2.5 py-1 text-[11px] text-slate-400">بایگانی</button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>صفحه {page} از {totalPages}</span>
                <div className="flex gap-2">
                  <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-white/15 px-3 py-1 disabled:opacity-40">قبلی</button>
                  <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-white/15 px-3 py-1 disabled:opacity-40">بعدی</button>
                </div>
              </div>
            </div>
          )}

          {/* 4. QUESTION BANK */}
          {activeSection === 'question_bank' && (
            <div className="space-y-4">
              <h1 className="text-2xl font-black text-white">بانک سؤالات</h1>
              <div className="grid gap-3 md:grid-cols-2">
                {questionsBank.length === 0 ? (
                  <p className="text-xs text-slate-400">هنوز سؤالی در دیتابیس ثبت نشده است.</p>
                ) : (
                  questionsBank.map((q) => (
                    <div key={q.id} className="rounded-2xl border border-white/10 bg-pitch-900 p-4 text-xs space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-neon">{q.question_type}</span>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] ${STATUS_LABELS_FA[q.status]?.cls ?? ''}`}>{STATUS_LABELS_FA[q.status]?.label ?? q.status}</span>
                      </div>
                      <p dir="ltr" className="font-bold text-white">{q.question_translations?.find((t: any) => t.locale === 'tr')?.prompt_text || '—'}</p>
                      <p className="text-slate-400">{q.default_points} امتیاز • {q.default_time_limit_sec} ثانیه</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 5. MEDIA UPLOAD CENTER */}
          {activeSection === 'media' && (
            <div className="space-y-5">
              <h1 className="text-2xl font-black text-white">مدیریت تصاویر و فایل‌ها (Supabase Storage)</h1>
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-pitch-900 p-4 text-xs">
                <select value={uploadCategory} onChange={(e) => setUploadCategory(e.target.value as any)} className="rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-white">
                  <option value="player">تصویر بازیکن</option>
                  <option value="logo">لوگوی باشگاه</option>
                  <option value="flag">پرچم کشور</option>
                  <option value="blurred">تصویر تار</option>
                  <option value="silhouette">سیلوئت</option>
                  <option value="audio">فایل صوتی</option>
                  <option value="thumbnail">کاور / تامنیل</option>
                </select>
                <input value={uploadFolder} onChange={(e) => setUploadFolder(e.target.value)} placeholder="نام پوشه" className="rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-white" />
                <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-neon px-4 py-2 font-black text-pitch-950">
                  <Upload className="h-4 w-4" /> آپلود فایل جدید
                  <input type="file" accept="image/*,audio/*" className="hidden" onChange={(e) => handleMediaUpload(e)} />
                </label>
                <input value={mediaSearch} onChange={(e) => setMediaSearch(e.target.value)} placeholder="جستجو در کتابخانه..." className="rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-white" />
                <select value={mediaCategory} onChange={(e) => setMediaCategory(e.target.value)} className="rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-white">
                  <option value="all">همه دسته‌ها</option>
                  <option value="player">بازیکن</option>
                  <option value="logo">لوگو</option>
                  <option value="flag">پرچم</option>
                  <option value="audio">صوت</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-5">
                {mediaItems
                  .filter((m) => (mediaCategory === 'all' || m.category === mediaCategory) && (!mediaSearch || String(m.alt_text || '').toLowerCase().includes(mediaSearch.toLowerCase())))
                  .map((m) => (
                    <div key={m.id} className="rounded-2xl border border-white/10 bg-pitch-900 p-3 space-y-2 text-xs">
                      {String(m.mime_type).startsWith('audio/') ? (
                        <audio controls src={m.public_url} className="w-full" />
                      ) : (
                        <img src={m.public_url} alt={m.alt_text} className="h-24 w-full rounded-xl bg-pitch-950 object-contain" />
                      )}
                      <p className="truncate font-bold text-white">{m.alt_text || m.category}</p>
                      {isOwner && (
                        <button type="button" onClick={() => deleteStudioMedia(m.id, m.storage_path).then(() => { notify('ok', 'فایل حذف شد.'); loadAll(); }).catch((e) => notify('err', e.message))} className="text-[11px] font-bold text-rose-400">حذف</button>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* 6. CAMPAIGNS */}
          {activeSection === 'campaigns' && (
            <div className="space-y-4">
              <h1 className="text-2xl font-black text-white">مسابقات و کمپین‌های ویدئویی</h1>
              <div className="grid gap-4 md:grid-cols-3">
                {campaigns.length === 0 ? (
                  <p className="text-xs text-slate-400">هنوز کمپین فعالی ثبت نشده است.</p>
                ) : (
                  campaigns.map((c) => (
                    <div key={c.id} className="rounded-2xl border border-white/10 bg-pitch-900 p-5 text-xs space-y-2">
                      <span className="font-mono font-bold text-neon">{c.slug}</span>
                      <p className="text-sm font-black text-white">{c.campaign_translations?.find((t: any) => t.locale === 'tr')?.title || c.campaign_code}</p>
                      <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] ${STATUS_LABELS_FA[c.status]?.cls ?? ''}`}>{STATUS_LABELS_FA[c.status]?.label ?? c.status}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 7. ANALYTICS */}
          {activeSection === 'analytics' && (
            <div className="space-y-5">
              <h1 className="text-2xl font-black text-white">آمار، گزارش‌ها و تاریخچه تغییرات</h1>
              <div className="rounded-2xl border border-white/10 bg-pitch-900 p-5">
                <h2 className="text-sm font-black text-neon mb-3">لاگ‌های امنیتی و تغییرات (Audit Logs)</h2>
                <div className="space-y-2 text-xs font-mono">
                  {auditLogs.length === 0 ? <p className="text-slate-400">لاگی ثبت نشده است.</p> : auditLogs.map((l) => (
                    <div key={l.id} className="rounded-lg bg-pitch-950 px-3 py-2 border border-white/5">
                      <span className="text-neon">{l.action}</span> • {l.entity_type} • {new Date(l.created_at).toLocaleString('fa-IR')}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 8. EDITORS MANAGEMENT (OWNER ONLY) */}
          {activeSection === 'editors' && isOwner && (
            <div className="space-y-4">
              <h1 className="text-2xl font-black text-white">مدیریت ادیتورها و بازبین‌ها</h1>
              <div className="overflow-x-auto rounded-2xl border border-white/10 bg-pitch-900">
                <table className="w-full text-right text-xs">
                  <thead className="border-b border-white/10 bg-pitch-950 text-slate-400">
                    <tr><th className="px-4 py-3">کاربر</th><th className="px-4 py-3">نقش فعلی</th><th className="px-4 py-3">تغییر نقش</th></tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {editors.map((ed) => (
                      <tr key={ed.id}>
                        <td className="px-4 py-3 font-bold text-white">{ed.profiles?.display_name || ed.profiles?.username || ed.user_id}</td>
                        <td className="px-4 py-3 text-brand-gold font-bold">{ed.role}</td>
                        <td className="px-4 py-3">
                          {ed.user_id !== user?.id && (
                            <select
                              value={ed.role}
                              onChange={(e) => updateUserRole(ed.user_id, e.target.value as AppRole).then(() => { notify('ok', 'نقش کاربر بروزرسانی شد.'); loadAll(); }).catch((er) => notify('err', er.message))}
                              className="rounded-lg border border-white/15 bg-pitch-950 px-2 py-1 text-white"
                            >
                              <option value="user">user</option>
                              <option value="editor">editor</option>
                              <option value="reviewer">reviewer</option>
                              <option value="owner">owner</option>
                            </select>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 8b. OWNER CHANNEL SUPPORT SETTINGS (KANAL DESTEĞİ AYARLARI) */}
          {activeSection === 'channel_support' && isOwner && (
            <ChannelSupportSettingsPanel onNotify={notify} />
          )}

          {/* 9. OWNER SETTINGS */}
          {activeSection === 'settings' && isOwner && settings && (
            <div className="max-w-2xl space-y-5 rounded-2xl border border-white/10 bg-pitch-900 p-6 text-xs">
              <BilingualLabel
                tech="Studio Security & Game Map Display Settings"
                fa="تنظیمات امنیتی استودیو و مدل نمایش نقشه مراحل بازی"
                hintFa="تغییرات مستقیماً در دیتابیس Supabase ذخیره شده و برای تمام بازیکنان اعمال می‌شود."
              />

              <div className="rounded-xl border border-sky-400/30 bg-pitch-950 p-4 space-y-3">
                <BilingualLabel
                  tech="Game Map Display Mode"
                  fa="نوع نمایش نقشه مراحل در صفحه عمومی بازیکنان"
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setSettings({ ...settings, map_display_mode: 'adventure' })}
                    className={`rounded-xl border p-3.5 text-right transition ${
                      (settings.map_display_mode || 'adventure') === 'adventure'
                        ? 'border-neon bg-neon/15 text-white'
                        : 'border-white/10 bg-pitch-900 text-slate-300'
                    }`}
                  >
                    <BilingualLabel
                      tech="Adventure Map"
                      fa="مسیر ماجراجویی (مرحله‌ای پیچ‌وخم‌دار)"
                      hintFa="مراحل با ستاره، قفل و مسیر پیشرفت نمایش داده می‌شوند."
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSettings({ ...settings, map_display_mode: 'grid' })}
                    className={`rounded-xl border p-3.5 text-right transition ${
                      settings.map_display_mode === 'grid'
                        ? 'border-neon bg-neon/15 text-white'
                        : 'border-white/10 bg-pitch-900 text-slate-300'
                    }`}
                  >
                    <BilingualLabel
                      tech="Level Grid"
                      fa="جدول مراحل (کارت‌های منظم)"
                      hintFa="مراحل در شبکه منظم با شماره، درجه سختی و ستاره‌ها."
                    />
                  </button>
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 rounded-xl bg-pitch-950 p-3.5">
                <BilingualLabel
                  tech="Allow Reviewer Publish"
                  fa="اجازه انتشار نهایی محتوا توسط بازبین (Reviewer)"
                />
                <input
                  type="checkbox"
                  checked={Boolean(settings.allow_reviewer_publish)}
                  onChange={(e) => setSettings({ ...settings, allow_reviewer_publish: e.target.checked })}
                />
              </label>


              <div className="rounded-2xl border border-brand-gold/30 bg-pitch-950 p-4 space-y-3">
                <BilingualLabel
                  tech="Site Brand Logo (Header & Browser Tab Icon)"
                  fa="لوگوی اختصاصی سایت (جایگزین آیکون جام بالای صفحه و تب مرورگر)"
                />
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-pitch-900 p-1">
                    {brandLogoPreview ? (
                      <img
                        src={brandLogoPreview}
                        alt="Site Logo"
                        onError={() => setBrandLogoPreview(null)}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <span className="text-2xl">🏆</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-neon px-4 py-2 text-xs font-black text-pitch-950 hover:bg-neon-glow">
                      {brandLogoBusy ? 'در حال آپلود...' : 'آپلود لوگوی جدید (PNG / JPG / SVG)'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        className="hidden"
                        disabled={brandLogoBusy}
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (!f) return;
                          setBrandLogoBusy(true);
                          try {
                            const url = await uploadSiteLogo(f);
                            setBrandLogoPreview(url);
                            notify('ok', 'لوگوی جدید سایت با موفقیت ذخیره و در هدر سایت فعال شد!');
                          } catch (err: any) {
                            notify('err', err?.message || 'خطا در آپلود لوگو');
                          } finally {
                            setBrandLogoBusy(false);
                          }
                        }}
                      />
                    </label>
                    {brandLogoPreview && (
                      <button
                        type="button"
                        disabled={brandLogoBusy}
                        onClick={async () => {
                          setBrandLogoBusy(true);
                          try {
                            await resetSiteLogo();
                            setBrandLogoPreview(null);
                            notify('ok', 'لوگو به آیکون جام پیش‌فرض بازگردانده شد.');
                          } catch (err: any) {
                            notify('err', err?.message || 'خطا در حذف لوگو');
                          } finally {
                            setBrandLogoBusy(false);
                          }
                        }}
                        className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200"
                      >
                        بازگشت به آیکون جام پیش‌فرض
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  updateStudioSettings({
                    allow_reviewer_publish: settings.allow_reviewer_publish,
                    map_display_mode: settings.map_display_mode || 'adventure',
                  })
                    .then(() => notify('ok', 'تنظیمات استودیو و نقشه مراحل در دیتابیس ذخیره شد.'))
                    .catch((e) => notify('err', e.message))
                }
                className="rounded-xl bg-neon px-5 py-2.5 font-black text-pitch-950"
              >
                ذخیره تنظیمات (Save Settings)
              </button>
            </div>
          )}
        </main>
      </div>

      {/* Reviewer Comment Modal */}
      {reviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-pitch-900 p-6 space-y-4 text-xs">
            <h3 className="text-base font-black text-white">
              تغییر وضعیت «{reviewModal.title}» به {STATUS_LABELS_FA[reviewModal.toStatus]?.label}
            </h3>
            <textarea
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="یادداشت برای ادیتور (اختیاری)..."
              className="w-full rounded-xl border border-white/15 bg-pitch-950 p-3 text-white"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReviewModal(null)} className="rounded-xl border border-white/15 px-4 py-2 text-slate-300">انصراف</button>
              <button type="button" onClick={handleTransitionConfirm} className="rounded-xl bg-neon px-4 py-2 font-black text-pitch-950">تأیید و ثبت</button>
            </div>
          </div>
        </div>
      )}

      {/* Live Interactive Quiz Preview Modal (Isolated from real stats & leaderboards) */}
      {previewOpen && draftQuestions[previewIdx] && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
          <div className="w-full max-w-lg rounded-3xl border border-neon/40 bg-pitch-900 p-6 space-y-4" dir="ltr">
            <div className="flex items-center justify-between text-xs">
              <span className="rounded-full bg-amber-500/20 px-3 py-1 font-black text-amber-300">PREVIEW MODE (NO STATS SAVED)</span>
              <span className="font-mono font-black text-neon">{previewTimeLeft}s</span>
              <button type="button" onClick={() => setPreviewOpen(false)} className="text-slate-300 hover:text-white">✕</button>
            </div>
            {draftQuestions[previewIdx].imagePreviewUrl && (
              <img
                src={draftQuestions[previewIdx].imagePreviewUrl!}
                alt="Preview"
                style={{
                  filter: `${draftQuestions[previewIdx].silhouette ? 'brightness(0)' : ''} blur(${draftQuestions[previewIdx].blurPx}px)`,
                }}
                className="mx-auto max-h-44 rounded-xl object-contain bg-pitch-950 p-1"
              />
            )}
            <h3 className="text-lg font-black text-white">{draftQuestions[previewIdx].promptTr || 'Question prompt'}</h3>
            {draftQuestions[previewIdx].answerMode === 'choice' ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {draftQuestions[previewIdx].options.map((o, oi) => (
                  <button
                    key={oi}
                    type="button"
                    disabled={Boolean(previewAnswered)}
                    onClick={() => {
                      const ok = oi === draftQuestions[previewIdx].correctOptionIndex;
                      if (ok) setPreviewScore((s) => s + draftQuestions[previewIdx].points);
                      setPreviewAnswered({ correct: ok, message: ok ? 'Correct!' : 'Wrong Answer!' });
                    }}
                    className="rounded-xl border border-white/15 bg-pitch-950 px-3 py-2.5 text-xs font-bold text-white hover:border-neon"
                  >
                    {o.labelTr || `Option ${oi + 1}`}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex gap-2">
                <input value={previewTyping} onChange={(e) => setPreviewTyping(e.target.value)} className="flex-1 rounded-xl border border-white/15 bg-pitch-950 px-3 py-2 text-xs text-white" placeholder="Type answer..." />
                <button
                  type="button"
                  onClick={() => {
                    const q = draftQuestions[previewIdx];
                    const ok = q.acceptedTextAnswers.some((a) => (q.caseSensitive ? a === previewTyping.trim() : a.toLowerCase() === previewTyping.trim().toLowerCase()));
                    if (ok) setPreviewScore((s) => s + q.points);
                    setPreviewAnswered({ correct: ok, message: ok ? 'Correct!' : 'Wrong Answer!' });
                  }}
                  className="rounded-xl bg-neon px-4 py-2 text-xs font-black text-pitch-950"
                >
                  Check
                </button>
              </div>
            )}
            {previewAnswered && (
              <div className={`rounded-xl p-3 text-xs font-bold flex items-center justify-between ${previewAnswered.correct ? 'bg-neon/20 text-neon' : 'bg-rose-500/20 text-rose-200'}`}>
                <span>{previewAnswered.message} (Score: {previewScore})</span>
                <button
                  type="button"
                  onClick={() => {
                    if (previewIdx + 1 < draftQuestions.length) {
                      const next = previewIdx + 1;
                      setPreviewIdx(next);
                      setPreviewAnswered(null);
                      setPreviewTyping('');
                      setPreviewTimeLeft(draftQuestions[next].timeLimitSec);
                    } else {
                      setPreviewOpen(false);
                    }
                  }}
                  className="rounded-lg bg-white px-3 py-1 text-pitch-950"
                >
                  {previewIdx + 1 < draftQuestions.length ? 'Next →' : 'Close'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
