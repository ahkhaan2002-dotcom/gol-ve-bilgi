import React, { useState } from 'react';
import { Copy, Monitor, Smartphone, Sparkles } from 'lucide-react';
import { BilingualLabel } from './BilingualLabel';
import { CanvasQuestionEditor, CanvasStageRenderer, type CanvasElement } from './CanvasQuestionEditor';

export type QuestionLayoutTemplate = 'classic' | 'split_horizontal' | 'card_overlay' | 'comparison_2img';
export type ImagePositionMode = 'top' | 'left' | 'right' | 'background';
export type ImageAspectRatio = '16:9' | '4:3' | '1:1' | 'auto';
export type TextSizePreset = 'sm' | 'md' | 'lg';
export type OptionStylePreset = 'grid_2' | 'stack_1' | 'pills';
export type ThemePreset = 'crystal_navy' | 'stadium_gold' | 'champions_violet' | 'derby_red';
export type AnimationPreset = 'none' | 'fade_up' | 'scale_pop' | 'slide_in';

export interface QuestionVisualConfig {
  layout: QuestionLayoutTemplate;
  imagePosition: ImagePositionMode;
  aspectRatio: ImageAspectRatio;
  textSize: TextSizePreset;
  optionStyle: OptionStylePreset;
  themePreset: ThemePreset;
  backgroundUrl: string;
  animation: AnimationPreset;
  extraImageUrl: string;
  correctMessageTr: string;
  wrongMessageTr: string;
  multipleCorrectIndices: number[];
  multiSteps: Array<{ promptTr: string; answerTr: string }>;
  canvasEnabled?: boolean;
  canvasBackground?: string;
  canvasElements?: CanvasElement[];
}

export const DEFAULT_VISUAL_CONFIG: QuestionVisualConfig = {
  layout: 'classic',
  imagePosition: 'top',
  aspectRatio: '16:9',
  textSize: 'md',
  optionStyle: 'grid_2',
  themePreset: 'crystal_navy',
  backgroundUrl: '',
  animation: 'fade_up',
  extraImageUrl: '',
  correctMessageTr: 'Harika! Doğru cevap ⚽',
  wrongMessageTr: 'Yanlış cevap, tekrar odaklan!',
  multipleCorrectIndices: [],
  multiSteps: [],
  canvasEnabled: false,
  canvasBackground: 'navy_stadium',
  canvasElements: [],
};

const THEME_CLASSES: Record<ThemePreset, string> = {
  crystal_navy: 'from-[#07142b]/90 via-[#0b1f42]/85 to-[#040c1a]/95 border-sky-400/30',
  stadium_gold: 'from-[#1a1506]/90 via-[#2a2008]/85 to-[#0b0904]/95 border-brand-gold/45',
  champions_violet: 'from-[#120b2e]/90 via-[#1f134f]/85 to-[#08051a]/95 border-violet-400/40',
  derby_red: 'from-[#24070d]/90 via-[#380b15]/85 to-[#0d0407]/95 border-brand-red/45',
};

interface Props {
  config: QuestionVisualConfig;
  promptTr: string;
  optionsTr: string[];
  imageUrl?: string | null;
  promptFa: string;
  explanationFa: string;
  editorNoteFa: string;
  onChangeConfig: (next: QuestionVisualConfig) => void;
  onChangeInternalFa: (patch: { promptFa?: string; explanationFa?: string; editorNoteFa?: string }) => void;
  onDuplicateQuestion: () => void;
}

export function VisualQuestionDesigner({
  config,
  promptTr,
  optionsTr,
  imageUrl,
  promptFa,
  explanationFa,
  editorNoteFa,
  onChangeConfig,
  onChangeInternalFa,
  onDuplicateQuestion,
}: Props) {
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');

  const aspectCls =
    config.aspectRatio === '16:9'
      ? 'aspect-video'
      : config.aspectRatio === '4:3'
        ? 'aspect-[4/3]'
        : config.aspectRatio === '1:1'
          ? 'aspect-square max-h-48'
          : 'max-h-56';

  const textCls =
    config.textSize === 'lg' ? 'text-lg' : config.textSize === 'sm' ? 'text-xs' : 'text-sm';

  const optionGridCls =
    config.optionStyle === 'stack_1'
      ? 'grid-cols-1'
      : config.optionStyle === 'pills'
        ? 'flex flex-wrap gap-2'
        : 'grid-cols-2';

  return (
    <div className="mt-4 space-y-4 rounded-2xl border border-sky-400/25 bg-pitch-950/80 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-brand-gold" />
          <BilingualLabel
            tech="Visual Quiz Editor & Internal Persian Notes"
            fa="طراحی ظاهری سؤال + یادداشت‌های داخلی فارسی (فقط برای تیم مدیریت)"
          />
        </div>
        <button
          type="button"
          onClick={onDuplicateQuestion}
          className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25"
        >
          <Copy className="h-3.5 w-3.5" />
          کپی سؤال برای استفاده مجدد
        </button>
      </div>

      {/* Staff-only Internal Persian Notes (NEVER shown to players) */}
      <div className="rounded-xl border border-amber-400/30 bg-amber-500/5 p-3 space-y-2.5">
        <p className="text-[11px] font-black text-amber-300">
          ترجمه و یادداشت فارسی داخلی (محرمانه — هرگز برای بازیکنان ترکی نمایش داده نمی‌شود)
        </p>
        <div className="grid gap-2.5 md:grid-cols-2">
          <div>
            <BilingualLabel tech="Internal Persian Prompt" fa="ترجمه فارسی متن سؤال" />
            <input
              type="text"
              value={promptFa}
              onChange={(e) => onChangeInternalFa({ promptFa: e.target.value })}
              placeholder="ترجمه فارسی سؤال برای درک سریع ادیتور و مالک..."
              className="mt-1 w-full rounded-lg border border-white/15 bg-pitch-900 px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <BilingualLabel tech="Internal Persian Explanation" fa="توضیح فارسی پاسخ (داخلی)" />
            <input
              type="text"
              value={explanationFa}
              onChange={(e) => onChangeInternalFa({ explanationFa: e.target.value })}
              placeholder="توضیح فارسی برای تیم بررسی و مالک..."
              className="mt-1 w-full rounded-lg border border-white/15 bg-pitch-900 px-3 py-2 text-xs text-white"
            />
          </div>
          <div className="md:col-span-2">
            <BilingualLabel tech="Editor Note (FA)" fa="یادداشت داخلی ادیتور / بازبین" />
            <input
              type="text"
              value={editorNoteFa}
              onChange={(e) => onChangeInternalFa({ editorNoteFa: e.target.value })}
              placeholder="مثلاً: منبع آمار، نکته اصلاحی یا دستور مالک..."
              className="mt-1 w-full rounded-lg border border-white/15 bg-pitch-900 px-3 py-2 text-xs text-white"
            />
          </div>
        </div>
      </div>

      {/* Visual Appearance Controls */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <BilingualLabel tech="Question Layout" fa="چیدمان صفحه سؤال" />
          <select
            value={config.layout}
            onChange={(e) => onChangeConfig({ ...config, layout: e.target.value as QuestionLayoutTemplate })}
            className="mt-1 w-full rounded-lg border border-white/15 bg-pitch-900 px-2.5 py-2 text-xs text-white"
          >
            <option value="classic">کلاسیک عمودی (Classic)</option>
            <option value="split_horizontal">دوستونه افقی (Split TV)</option>
            <option value="card_overlay">کارت کریستالی روی تصویر</option>
            <option value="comparison_2img">مقایسه‌ای ۲ تصویری</option>
          </select>
        </div>

        <div>
          <BilingualLabel tech="Image Position" fa="محل نمایش تصویر" />
          <select
            value={config.imagePosition}
            onChange={(e) => onChangeConfig({ ...config, imagePosition: e.target.value as ImagePositionMode })}
            className="mt-1 w-full rounded-lg border border-white/15 bg-pitch-900 px-2.5 py-2 text-xs text-white"
          >
            <option value="top">بالای سؤال (Top)</option>
            <option value="left">سمت چپ (Left)</option>
            <option value="right">سمت راست (Right)</option>
            <option value="background">پس‌زمینه کارت (Background)</option>
          </select>
        </div>

        <div>
          <BilingualLabel tech="Image Aspect Ratio" fa="نسبت و اندازه تصویر" />
          <select
            value={config.aspectRatio}
            onChange={(e) => onChangeConfig({ ...config, aspectRatio: e.target.value as ImageAspectRatio })}
            className="mt-1 w-full rounded-lg border border-white/15 bg-pitch-900 px-2.5 py-2 text-xs text-white"
          >
            <option value="16:9">16:9 (تلویزیونی / عریض)</option>
            <option value="4:3">4:3 (استاندارد)</option>
            <option value="1:1">1:1 (مربعی / لوگو)</option>
            <option value="auto">خودکار (Auto)</option>
          </select>
        </div>

        <div>
          <BilingualLabel tech="Option Display" fa="قالب نمایش گزینه‌ها" />
          <select
            value={config.optionStyle}
            onChange={(e) => onChangeConfig({ ...config, optionStyle: e.target.value as OptionStylePreset })}
            className="mt-1 w-full rounded-lg border border-white/15 bg-pitch-900 px-2.5 py-2 text-xs text-white"
          >
            <option value="grid_2">شبکه دوتایی (Grid 2x2)</option>
            <option value="stack_1">لیست عمودی (List)</option>
            <option value="pills">کپسولی فشرده (Pills)</option>
          </select>
        </div>

        <div>
          <BilingualLabel tech="Theme Preset" fa="تم کریستالی مجاز" />
          <select
            value={config.themePreset}
            onChange={(e) => onChangeConfig({ ...config, themePreset: e.target.value as ThemePreset })}
            className="mt-1 w-full rounded-lg border border-white/15 bg-pitch-900 px-2.5 py-2 text-xs text-white"
          >
            <option value="crystal_navy">کریستالی سرمه‌ای (GOL VE BILGI)</option>
            <option value="stadium_gold">طلایی قهرمانی (Gold)</option>
            <option value="champions_violet">بنفش لیگ قهرمانان</option>
            <option value="derby_red">قرمز دربی هیجانی</option>
          </select>
        </div>

        <div>
          <BilingualLabel tech="Text Size" fa="اندازه متن و گزینه‌ها" />
          <select
            value={config.textSize}
            onChange={(e) => onChangeConfig({ ...config, textSize: e.target.value as TextSizePreset })}
            className="mt-1 w-full rounded-lg border border-white/15 bg-pitch-900 px-2.5 py-2 text-xs text-white"
          >
            <option value="sm">کوچک (متراکم)</option>
            <option value="md">متوسط (پیشنهادی)</option>
            <option value="lg">بزرگ (مناسب تلویزیون)</option>
          </select>
        </div>

        <div>
          <BilingualLabel tech="Animation" fa="افکت و انیمیشن ورود" />
          <select
            value={config.animation}
            onChange={(e) => onChangeConfig({ ...config, animation: e.target.value as AnimationPreset })}
            className="mt-1 w-full rounded-lg border border-white/15 bg-pitch-900 px-2.5 py-2 text-xs text-white"
          >
            <option value="fade_up">محو و بالا آمدن (Fade Up)</option>
            <option value="scale_pop">بزرگ‌نمایی نرم (Scale Pop)</option>
            <option value="slide_in">ورود کشویی (Slide In)</option>
            <option value="none">بدون انیمیشن</option>
          </select>
        </div>

        <div>
          <BilingualLabel tech="Background Image URL" fa="تصویر پس‌زمینه سفارشی" />
          <input
            type="url"
            dir="ltr"
            value={config.backgroundUrl}
            onChange={(e) => onChangeConfig({ ...config, backgroundUrl: e.target.value })}
            placeholder="https://..."
            className="mt-1 w-full rounded-lg border border-white/15 bg-pitch-900 px-2.5 py-2 text-xs text-white"
          />
        </div>
      </div>

      {/* Custom Correct / Wrong Feedback Messages in Turkish */}
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <BilingualLabel tech="Correct Feedback (TR)" fa="پیام ترکی برای پاسخ صحیح" />
          <input
            type="text"
            dir="ltr"
            value={config.correctMessageTr}
            onChange={(e) => onChangeConfig({ ...config, correctMessageTr: e.target.value })}
            className="mt-1 w-full rounded-lg border border-white/15 bg-pitch-900 px-3 py-2 text-xs text-white"
          />
        </div>
        <div>
          <BilingualLabel tech="Wrong Feedback (TR)" fa="پیام ترکی برای پاسخ غلط" />
          <input
            type="text"
            dir="ltr"
            value={config.wrongMessageTr}
            onChange={(e) => onChangeConfig({ ...config, wrongMessageTr: e.target.value })}
            className="mt-1 w-full rounded-lg border border-white/15 bg-pitch-900 px-3 py-2 text-xs text-white"
          />
        </div>
      </div>

      {/* Live Turkish Player Preview (Mobile / Desktop-TV Switch) */}

      {/* Canva-style Freeform Drag & Drop Mode Toggle */}
      <div className="rounded-xl border border-neon/30 bg-neon/5 p-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-black text-neon">🎨 طراحی آزاد شبیه Canva (Drag & Drop)</p>
            <p className="text-[11px] text-slate-300">
              متن، عکس، لوگو، برچسب و استیکر اضافه کنید و با موس آزادانه روی بوم بچینید.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-neon/40 bg-pitch-950 px-3 py-1.5 text-xs font-bold text-white">
            <input
              type="checkbox"
              checked={Boolean(config.canvasEnabled)}
              onChange={(e) => onChangeConfig({ ...config, canvasEnabled: e.target.checked })}
            />
            فعال‌سازی بوم طراحی آزاد
          </label>
        </div>

        {config.canvasEnabled && (
          <CanvasQuestionEditor
            elements={config.canvasElements ?? []}
            background={config.canvasBackground || 'navy_stadium'}
            backgroundImageUrl={config.backgroundUrl || ''}
            onChangeElements={(nextEls) => onChangeConfig({ ...config, canvasElements: nextEls })}
            onChangeBackground={(bgId, bgImg) =>
              onChangeConfig({ ...config, canvasBackground: bgId, backgroundUrl: bgImg })
            }
          />
        )}
      </div>

      <div className="rounded-xl border border-white/10 bg-pitch-900 p-3">
        <div className="mb-3 flex items-center justify-between">
          <BilingualLabel
            tech="Turkish Live Preview"
            fa="پیش‌نمایش زنده خروجی ترکی (بدون نمایش یادداشت‌های فارسی)"
          />
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setPreviewDevice('desktop')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                previewDevice === 'desktop' ? 'bg-neon text-pitch-950' : 'bg-pitch-950 text-slate-300'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" /> دسکتاپ / TV
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice('mobile')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                previewDevice === 'mobile' ? 'bg-neon text-pitch-950' : 'bg-pitch-950 text-slate-300'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" /> موبایل
            </button>
          </div>
        </div>

        <div
          dir="ltr"
          lang="tr"
          className={`mx-auto rounded-2xl border bg-gradient-to-br p-4 backdrop-blur-xl transition-all ${
            THEME_CLASSES[config.themePreset]
          } ${previewDevice === 'mobile' ? 'max-w-[340px]' : 'w-full'}`}
          style={
            config.backgroundUrl
              ? { backgroundImage: `linear-gradient(rgba(5,12,26,0.75), rgba(5,12,26,0.85)), url(${config.backgroundUrl})`, backgroundSize: 'cover' }
              : undefined
          }
        >
          {config.canvasEnabled && (config.canvasElements?.length ?? 0) > 0 ? (
            <div className="mb-3">
              <CanvasStageRenderer
                elements={config.canvasElements ?? []}
                background={config.canvasBackground || 'navy_stadium'}
                backgroundImageUrl={config.backgroundUrl || ''}
              />
            </div>
          ) : imageUrl && (
            <div className={`mb-3 overflow-hidden rounded-xl border border-white/15 bg-black/30 ${aspectCls}`}>
              <img src={imageUrl} alt="Soru Görseli" className="h-full w-full object-contain" />
            </div>
          )}
          <p className={`font-display font-black text-white ${textCls}`}>
            {promptTr.trim() || 'Türkçe soru metni burada görünecek...'}
          </p>
          <div className={`mt-3 grid gap-2 ${optionGridCls}`}>
            {(optionsTr.length ? optionsTr : ['Seçenek A', 'Seçenek B', 'Seçenek C', 'Seçenek D']).map(
              (opt, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white backdrop-blur"
                >
                  {opt.trim() || `Seçenek ${idx + 1}`}
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
