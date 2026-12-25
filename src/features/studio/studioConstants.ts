export type StudioSectionId =
  | 'dashboard'
  | 'builder'
  | 'quizzes'
  | 'question_bank'
  | 'media'
  | 'campaigns'
  | 'drafts'
  | 'in_review'
  | 'approved'
  | 'published'
  | 'analytics'
  | 'editors'
  | 'channel_support'
  | 'settings';

export type StudioQuestionType =
  | 'text'
  | 'true_false'
  | 'guess_player'
  | 'player_id'
  | 'club_logo'
  | 'national_flag'
  | 'blurred_image'
  | 'silhouette'
  | 'career_path'
  | 'multiple_clues'
  | 'guess_club'
  | 'guess_country'
  | 'match_player_club'
  | 'match_player_position'
  | 'odd_one_out'
  | 'find_mistake'
  | 'image'
  | 'image_comparison'
  | 'multi_step'
  | 'custom';

export interface StudioSectionItem {
  id: StudioSectionId;
  labelFa: string;
  ownerOnly?: boolean;
}

export const STUDIO_SECTIONS: StudioSectionItem[] = [
  { id: 'dashboard', labelFa: 'داشبورد اصلی' },
  { id: 'builder', labelFa: 'ساخت کوییز جدید' },
  { id: 'quizzes', labelFa: 'مدیریت کوییزها' },
  { id: 'question_bank', labelFa: 'بانک سؤالات' },
  { id: 'media', labelFa: 'مدیریت تصاویر و فایل‌ها' },
  { id: 'campaigns', labelFa: 'مسابقات و کمپین‌ها' },
  { id: 'drafts', labelFa: 'پیش‌نویس‌ها' },
  { id: 'in_review', labelFa: 'در انتظار تأیید' },
  { id: 'approved', labelFa: 'تأییدشده‌ها' },
  { id: 'published', labelFa: 'منتشرشده‌ها' },
  { id: 'analytics', labelFa: 'آمار و گزارش‌ها' },
  { id: 'editors', labelFa: 'مدیریت ادیتورها', ownerOnly: true },
  { id: 'channel_support', labelFa: 'KANAL DESTEĞİ AYARLARI', ownerOnly: true },
  { id: 'settings', labelFa: 'تنظیمات', ownerOnly: true },
];

export const QUESTION_TYPES_18: Array<{
  id: StudioQuestionType;
  labelFa: string;
  defaultMode: 'choice' | 'typing';
  needsImage?: boolean;
  needsClues?: boolean;
  defaultBlur?: number;
  defaultSilhouette?: boolean;
}> = [
  { id: 'text', labelFa: '۱. چهارگزینه‌ای (تعداد گزینه پویا)', defaultMode: 'choice' },
  { id: 'true_false', labelFa: '۲. درست / غلط', defaultMode: 'choice' },
  { id: 'guess_player', labelFa: '۳. حدس بازیکن (متنی / تایپی)', defaultMode: 'typing' },
  { id: 'player_id', labelFa: '۴. تشخیص بازیکن از روی تصویر', defaultMode: 'choice', needsImage: true },
  { id: 'club_logo', labelFa: '۵. تشخیص لوگوی باشگاه', defaultMode: 'choice', needsImage: true },
  { id: 'national_flag', labelFa: '۶. تشخیص پرچم کشور', defaultMode: 'choice', needsImage: true },
  { id: 'blurred_image', labelFa: '۷. تصویر تار‌شده بازیکن', defaultMode: 'choice', needsImage: true, defaultBlur: 12 },
  { id: 'silhouette', labelFa: '۸. سیلوئت (سایه) بازیکن', defaultMode: 'choice', needsImage: true, defaultSilhouette: true },
  { id: 'career_path', labelFa: '۹. مسیر حرفه‌ای و تاریخچه باشگاه‌ها', defaultMode: 'choice', needsClues: true },
  { id: 'multiple_clues', labelFa: '۱۰. چند سرنخ و راهنمایی مرحله‌ای', defaultMode: 'choice', needsClues: true },
  { id: 'image', labelFa: '۱۱. سؤال تصویری عمومی', defaultMode: 'choice', needsImage: true },
  { id: 'guess_club', labelFa: '۱۲. حدس نام باشگاه', defaultMode: 'choice' },
  { id: 'guess_country', labelFa: '۱۳. حدس تیم ملی / کشور', defaultMode: 'choice' },
  { id: 'match_player_club', labelFa: '۱۴. تطبیق بازیکن با باشگاه', defaultMode: 'choice', needsClues: true },
  { id: 'match_player_position', labelFa: '۱۵. تطبیق بازیکن با پست بازی', defaultMode: 'choice', needsClues: true },
  { id: 'odd_one_out', labelFa: '۱۶. پیدا کردن گزینه متفاوت (Odd One Out)', defaultMode: 'choice' },
  { id: 'find_mistake', labelFa: '۱۷. پیدا کردن اشتباه در تصویر / متن', defaultMode: 'choice' },
  { id: 'custom', labelFa: '۱۸. قالب سفارشی با فیلدهای دلخواه', defaultMode: 'choice' },
];

export const STATUS_LABELS_FA: Record<string, { label: string; cls: string }> = {
  draft: { label: 'پیش‌نویس', cls: 'bg-slate-700/40 text-slate-200 border-slate-500/40' },
  in_review: { label: 'در انتظار تأیید', cls: 'bg-amber-500/20 text-amber-300 border-amber-400/40' },
  changes_requested: { label: 'نیاز به اصلاح', cls: 'bg-orange-500/20 text-orange-300 border-orange-400/40' },
  approved: { label: 'تأییدشده', cls: 'bg-sky-500/20 text-sky-300 border-sky-400/40' },
  rejected: { label: 'ردشده', cls: 'bg-rose-500/20 text-rose-300 border-rose-400/40' },
  published: { label: 'منتشرشده', cls: 'bg-neon/20 text-neon border-neon/40' },
  archived: { label: 'بایگانی‌شده', cls: 'bg-pitch-800 text-slate-400 border-white/10' },
};

export const DIFFICULTY_LABELS_FA: Record<string, string> = {
  easy: 'آسان',
  medium: 'متوسط',
  hard: 'سخت',
  legend: 'افسانه‌ای',
};

export const ALLOWED_MEDIA_MIME = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/svg+xml',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
];
export const MAX_MEDIA_BYTES = 10 * 1024 * 1024;

export const QUESTION_TYPES_EXTENDED = [
  ...QUESTION_TYPES_18,
  { id: 'image_comparison' as StudioQuestionType, labelFa: '۱۹. کوییز تصویری و مقایسه‌ای', defaultMode: 'choice' as const, needsImage: true },
  { id: 'multi_step' as StudioQuestionType, labelFa: '۲۰. سؤال چندمرحله‌ای / ترکیبی', defaultMode: 'choice' as const, needsClues: true },
];
