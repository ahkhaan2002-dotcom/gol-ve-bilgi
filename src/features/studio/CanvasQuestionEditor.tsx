import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Image as ImageIcon,
  Palette,
  RotateCw,
  Smile,
  Sparkles,
  Square,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { uploadStudioMedia } from './studioApi';

export type CanvasElementKind = 'text' | 'image' | 'badge' | 'shape' | 'sticker';

export interface CanvasElement {
  id: string;
  kind: CanvasElementKind;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  w: number; // percentage 5..100
  h: number; // percentage 5..100
  rotation: number; // degrees
  zIndex: number;
  text?: string;
  imageUrl?: string;
  color?: string;
  bgColor?: string;
  fontSize?: number; // px at reference width
  fontWeight?: 'normal' | 'bold' | 'black';
  borderRadius?: number;
  opacity?: number;
  blurPx?: number;
  silhouette?: boolean;
}

export const CANVAS_BG_PRESETS: Array<{ id: string; label: string; style: string }> = [
  { id: 'navy_stadium', label: 'سرمه‌ای استادیوم', style: 'linear-gradient(135deg, #07142b 0%, #0d254e 55%, #050b18 100%)' },
  { id: 'neon_pitch', label: 'چمن شب نئون', style: 'linear-gradient(135deg, #041d15 0%, #0a3d2b 55%, #041118 100%)' },
  { id: 'gold_cup', label: 'جام طلایی', style: 'linear-gradient(135deg, #1d1504 0%, #3b2a06 55%, #0d0a04 100%)' },
  { id: 'derby_fire', label: 'دربی قرمز', style: 'linear-gradient(135deg, #27060d 0%, #4a0d1b 55%, #0e0408 100%)' },
  { id: 'champions', label: 'لیگ قهرمانان', style: 'linear-gradient(135deg, #110a2e 0%, #24145c 55%, #09051a 100%)' },
];

const FOOTBALL_STICKERS = ['⚽', '🏆', '🥅', '🔥', '⭐', '👑', '🧤', '🏟️', '🟨', '🟥'];

function clamp(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val));
}

/**
 * Pure read-only renderer used BOTH in Studio preview and live PlayQuizPage
 * so players see the exact Canva-style composition designed by the Owner/Editor.
 */
export function CanvasStageRenderer({
  elements,
  background,
  backgroundImageUrl,
  className = '',
}: {
  elements: CanvasElement[];
  background?: string;
  backgroundImageUrl?: string;
  className?: string;
}) {
  const preset = CANVAS_BG_PRESETS.find((b) => b.id === background) ?? CANVAS_BG_PRESETS[0];
  const sorted = [...elements].sort((a, b) => a.zIndex - b.zIndex);

  return (
    <div
      dir="ltr"
      className={`relative w-full aspect-video overflow-hidden rounded-2xl border border-white/15 shadow-2xl select-none ${className}`}
      style={{
        background: backgroundImageUrl
          ? `linear-gradient(rgba(5,8,17,0.45), rgba(5,8,17,0.55)), url(${backgroundImageUrl}) center/cover no-repeat`
          : preset.style,
      }}
    >
      {sorted.map((el) => (
        <div
          key={el.id}
          style={{
            position: 'absolute',
            left: `${el.x}%`,
            top: `${el.y}%`,
            width: `${el.w}%`,
            height: `${el.h}%`,
            transform: `rotate(${el.rotation || 0}deg)`,
            zIndex: el.zIndex,
            opacity: el.opacity ?? 1,
          }}
          className="flex items-center justify-center overflow-hidden"
        >
          {el.kind === 'image' && el.imageUrl && (
            <img
              src={el.imageUrl}
              alt=""
              draggable={false}
              style={{
                borderRadius: `${el.borderRadius ?? 12}px`,
                filter: `${el.silhouette ? 'brightness(0)' : ''} blur(${el.blurPx ?? 0}px)`,
              }}
              className="h-full w-full object-contain"
            />
          )}
          {el.kind === 'shape' && (
            <div
              className="h-full w-full border border-white/20"
              style={{
                backgroundColor: el.bgColor || 'rgba(255,255,255,0.12)',
                borderRadius: `${el.borderRadius ?? 16}px`,
              }}
            />
          )}
          {(el.kind === 'text' || el.kind === 'badge') && (
            <div
              className="flex h-full w-full items-center justify-center px-2 text-center leading-snug"
              style={{
                color: el.color || '#ffffff',
                backgroundColor:
                  el.kind === 'badge'
                    ? el.bgColor || '#16E06B'
                    : el.bgColor && el.bgColor !== 'transparent'
                      ? el.bgColor
                      : 'transparent',
                borderRadius: `${el.borderRadius ?? (el.kind === 'badge' ? 999 : 10)}px`,
                fontSize: `clamp(11px, ${(el.fontSize ?? 22) / 9}vw, ${el.fontSize ?? 22}px)`,
                fontWeight: el.fontWeight === 'black' ? 900 : el.fontWeight === 'bold' ? 700 : 400,
              }}
            >
              {el.text || ''}
            </div>
          )}
          {el.kind === 'sticker' && (
            <span
              style={{
                fontSize: `clamp(20px, ${(el.fontSize ?? 48) / 10}vw, ${el.fontSize ?? 48}px)`,
                lineHeight: 1,
              }}
            >
              {el.text || '⚽'}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

interface EditorProps {
  elements: CanvasElement[];
  background: string;
  backgroundImageUrl: string;
  onChangeElements: (next: CanvasElement[]) => void;
  onChangeBackground: (bgId: string, bgImgUrl: string) => void;
}

export function CanvasQuestionEditor({
  elements,
  background,
  backgroundImageUrl,
  onChangeElements,
  onChangeBackground,
}: EditorProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(elements[0]?.id ?? null);
  const [uploadingImg, setUploadingImg] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showStickers, setShowStickers] = useState(false);

  const selected = elements.find((e) => e.id === selectedId) ?? null;

  const updateEl = (id: string, patch: Partial<CanvasElement>) => {
    onChangeElements(elements.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  };

  const nextZ = () => (elements.length ? Math.max(...elements.map((e) => e.zIndex)) + 1 : 1);

  const addElement = (kind: CanvasElementKind, extra?: Partial<CanvasElement>) => {
    const id = `el_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const defaults: Record<CanvasElementKind, CanvasElement> = {
      text: {
        id,
        kind: 'text',
        x: 15,
        y: 12,
        w: 70,
        h: 18,
        rotation: 0,
        zIndex: nextZ(),
        text: 'Bu futbolcu kim?',
        color: '#ffffff',
        bgColor: 'rgba(5,8,17,0.55)',
        fontSize: 26,
        fontWeight: 'black',
        borderRadius: 12,
        opacity: 1,
      },
      badge: {
        id,
        kind: 'badge',
        x: 6,
        y: 6,
        w: 24,
        h: 11,
        rotation: 0,
        zIndex: nextZ(),
        text: 'ZOR SORU',
        color: '#050811',
        bgColor: '#16E06B',
        fontSize: 14,
        fontWeight: 'black',
        borderRadius: 999,
        opacity: 1,
      },
      shape: {
        id,
        kind: 'shape',
        x: 20,
        y: 28,
        w: 60,
        h: 45,
        rotation: 0,
        zIndex: nextZ(),
        bgColor: 'rgba(255,255,255,0.10)',
        borderRadius: 18,
        opacity: 1,
      },
      sticker: {
        id,
        kind: 'sticker',
        x: 78,
        y: 10,
        w: 14,
        h: 22,
        rotation: 0,
        zIndex: nextZ(),
        text: '⚽',
        fontSize: 48,
        opacity: 1,
      },
      image: {
        id,
        kind: 'image',
        x: 30,
        y: 26,
        w: 40,
        h: 55,
        rotation: 0,
        zIndex: nextZ(),
        imageUrl: '',
        borderRadius: 14,
        opacity: 1,
        blurPx: 0,
        silhouette: false,
      },
    };
    const item = { ...defaults[kind], ...extra };
    onChangeElements([...elements, item]);
    setSelectedId(id);
  };

  const handleUploadCanvasImage = async (file: File, asBackground = false) => {
    setUploadingImg(true);
    setUploadError(null);
    try {
      const uploaded = await uploadStudioMedia({
        file,
        category: 'question',
        folderName: 'canvas-designs',
      });
      if (asBackground) {
        onChangeBackground(background, uploaded.public_url);
      } else {
        addElement('image', { imageUrl: uploaded.public_url });
      }
    } catch (e: any) {
      setUploadError(e?.message || 'خطا در آپلود تصویر');
    } finally {
      setUploadingImg(false);
    }
  };

  const startDrag = (ev: React.PointerEvent, el: CanvasElement, mode: 'move' | 'resize') => {
    ev.stopPropagation();
    ev.preventDefault();
    setSelectedId(el.id);

    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const startX = ev.clientX;
    const startY = ev.clientY;
    const origX = el.x;
    const origY = el.y;
    const origW = el.w;
    const origH = el.h;

    const onMove = (moveEv: PointerEvent) => {
      const dxPct = ((moveEv.clientX - startX) / rect.width) * 100;
      const dyPct = ((moveEv.clientY - startY) / rect.height) * 100;
      if (mode === 'move') {
        updateEl(el.id, {
          x: Math.round(clamp(origX + dxPct, -10, 95) * 10) / 10,
          y: Math.round(clamp(origY + dyPct, -10, 95) * 10) / 10,
        });
      } else {
        updateEl(el.id, {
          w: Math.round(clamp(origW + dxPct, 6, 100) * 10) / 10,
          h: Math.round(clamp(origH + dyPct, 6, 100) * 10) / 10,
        });
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const preset = CANVAS_BG_PRESETS.find((b) => b.id === background) ?? CANVAS_BG_PRESETS[0];
  const sorted = [...elements].sort((a, b) => a.zIndex - b.zIndex);

  return (
    <div className="space-y-3 rounded-2xl border border-neon/35 bg-pitch-950/90 p-3.5 text-xs">
      {/* Canva-like Top Add Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="flex items-center gap-1.5 font-black text-neon">
          <Sparkles className="h-4 w-4" />
          <span>بوم طراحی آزاد (شبیه Canva) — با موس بکشید و بزرگ‌کوچک کنید</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => addElement('text')}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-pitch-900 px-2.5 py-1.5 font-bold text-white hover:border-neon"
          >
            <Type className="h-3.5 w-3.5 text-neon" /> + متن
          </button>
          <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-pitch-900 px-2.5 py-1.5 font-bold text-white hover:border-sky-400">
            <ImageIcon className="h-3.5 w-3.5 text-sky-400" />
            {uploadingImg ? 'در حال آپلود...' : '+ آپلود عکس'}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUploadCanvasImage(f, false);
                e.target.value = '';
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => addElement('badge')}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-pitch-900 px-2.5 py-1.5 font-bold text-white hover:border-brand-gold"
          >
            <Palette className="h-3.5 w-3.5 text-brand-gold" /> + برچسب
          </button>
          <button
            type="button"
            onClick={() => addElement('shape')}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-pitch-900 px-2.5 py-1.5 font-bold text-white hover:border-violet-400"
          >
            <Square className="h-3.5 w-3.5 text-violet-400" /> + کادر شیشه‌ای
          </button>
          <button
            type="button"
            onClick={() => setShowStickers((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-pitch-900 px-2.5 py-1.5 font-bold text-white hover:border-amber-400"
          >
            <Smile className="h-3.5 w-3.5 text-amber-400" /> + استیکر
          </button>
        </div>
      </div>

      {showStickers && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-pitch-900 p-2">
          {FOOTBALL_STICKERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                addElement('sticker', { text: st });
                setShowStickers(false);
              }}
              className="rounded-lg bg-white/5 px-2.5 py-1 text-lg hover:bg-white/15"
            >
              {st}
            </button>
          ))}
        </div>
      )}

      {uploadError && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-[11px] text-rose-200">
          {uploadError}
        </div>
      )}

      {/* Background Selector Row */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold text-slate-400">پس‌زمینه بوم:</span>
        {CANVAS_BG_PRESETS.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => onChangeBackground(b.id, '')}
            className={`rounded-lg border px-2 py-1 text-[10px] font-bold ${
              background === b.id && !backgroundImageUrl
                ? 'border-neon text-neon bg-neon/10'
                : 'border-white/10 text-slate-300'
            }`}
          >
            {b.label}
          </button>
        ))}
        <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[10px] font-bold text-sky-300 hover:border-sky-400">
          <Upload className="h-3 w-3" /> آپلود عکس پس‌زمینه
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleUploadCanvasImage(f, true);
              e.target.value = '';
            }}
          />
        </label>
        {backgroundImageUrl && (
          <button
            type="button"
            onClick={() => onChangeBackground(background, '')}
            className="text-[10px] text-rose-300 underline"
          >
            حذف عکس پس‌زمینه
          </button>
        )}
      </div>

      {/* Interactive 16:9 Drag & Drop Stage */}
      <div
        ref={stageRef}
        dir="ltr"
        onPointerDown={() => setSelectedId(null)}
        className="relative w-full aspect-video overflow-hidden rounded-2xl border-2 border-white/20 shadow-2xl select-none touch-none"
        style={{
          background: backgroundImageUrl
            ? `linear-gradient(rgba(5,8,17,0.45), rgba(5,8,17,0.55)), url(${backgroundImageUrl}) center/cover no-repeat`
            : preset.style,
        }}
      >
        {elements.length === 0 && (
          <div className="pointer-events-none flex h-full w-full items-center justify-center text-center text-xs text-slate-400">
            از دکمه‌های بالا متن، عکس، برچسب یا استیکر اضافه کنید و با موس هر جا دوست دارید بچینید
          </div>
        )}

        {sorted.map((el) => {
          const isSel = el.id === selectedId;
          return (
            <div
              key={el.id}
              onPointerDown={(ev) => startDrag(ev, el, 'move')}
              style={{
                position: 'absolute',
                left: `${el.x}%`,
                top: `${el.y}%`,
                width: `${el.w}%`,
                height: `${el.h}%`,
                transform: `rotate(${el.rotation || 0}deg)`,
                zIndex: el.zIndex,
                opacity: el.opacity ?? 1,
                cursor: 'grab',
              }}
              className={`group flex items-center justify-center ${
                isSel ? 'ring-2 ring-neon ring-offset-1 ring-offset-black/40' : 'hover:ring-1 hover:ring-sky-400/70'
              }`}
            >
              {el.kind === 'image' && el.imageUrl && (
                <img
                  src={el.imageUrl}
                  alt=""
                  draggable={false}
                  style={{
                    borderRadius: `${el.borderRadius ?? 12}px`,
                    filter: `${el.silhouette ? 'brightness(0)' : ''} blur(${el.blurPx ?? 0}px)`,
                  }}
                  className="pointer-events-none h-full w-full object-contain"
                />
              )}
              {el.kind === 'shape' && (
                <div
                  className="pointer-events-none h-full w-full border border-white/20"
                  style={{
                    backgroundColor: el.bgColor || 'rgba(255,255,255,0.12)',
                    borderRadius: `${el.borderRadius ?? 16}px`,
                  }}
                />
              )}
              {(el.kind === 'text' || el.kind === 'badge') && (
                <div
                  className="pointer-events-none flex h-full w-full items-center justify-center px-2 text-center leading-snug"
                  style={{
                    color: el.color || '#ffffff',
                    backgroundColor:
                      el.kind === 'badge'
                        ? el.bgColor || '#16E06B'
                        : el.bgColor && el.bgColor !== 'transparent'
                          ? el.bgColor
                          : 'transparent',
                    borderRadius: `${el.borderRadius ?? (el.kind === 'badge' ? 999 : 10)}px`,
                    fontSize: `${Math.max(10, Math.round((el.fontSize ?? 22) * 0.72))}px`,
                    fontWeight: el.fontWeight === 'black' ? 900 : el.fontWeight === 'bold' ? 700 : 400,
                  }}
                >
                  {el.text || ''}
                </div>
              )}
              {el.kind === 'sticker' && (
                <span
                  className="pointer-events-none"
                  style={{ fontSize: `${Math.max(18, Math.round((el.fontSize ?? 48) * 0.8))}px`, lineHeight: 1 }}
                >
                  {el.text || '⚽'}
                </span>
              )}

              {/* Bottom-Right Resize Handle */}
              {isSel && (
                <div
                  onPointerDown={(ev) => startDrag(ev, el, 'resize')}
                  title="تغییر اندازه"
                  className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-full border-2 border-pitch-950 bg-neon shadow"
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Selected Element Properties Inspector */}
      {selected && (
        <div className="rounded-xl border border-white/15 bg-pitch-900 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
            <span className="font-black text-sky-300">
              تنظیمات المان انتخاب‌شده ({selected.kind})
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => updateEl(selected.id, { zIndex: selected.zIndex + 1 })}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2 py-1 text-[10px] text-slate-200 hover:border-neon"
                title="بیار جلو"
              >
                <ArrowUp className="h-3 w-3" /> جلو
              </button>
              <button
                type="button"
                onClick={() => updateEl(selected.id, { zIndex: Math.max(0, selected.zIndex - 1) })}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2 py-1 text-[10px] text-slate-200 hover:border-neon"
                title="ببر عقب"
              >
                <ArrowDown className="h-3 w-3" /> عقب
              </button>
              <button
                type="button"
                onClick={() =>
                  addElement(selected.kind, {
                    ...selected,
                    id: undefined,
                    x: clamp(selected.x + 4, 0, 85),
                    y: clamp(selected.y + 4, 0, 85),
                    zIndex: nextZ(),
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-sky-400/40 px-2 py-1 text-[10px] text-sky-200"
              >
                <Copy className="h-3 w-3" /> کپی
              </button>
              <button
                type="button"
                onClick={() => {
                  onChangeElements(elements.filter((e) => e.id !== selected.id));
                  setSelectedId(null);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2 py-1 text-[10px] text-rose-200"
              >
                <Trash2 className="h-3 w-3" /> حذف
              </button>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {(selected.kind === 'text' || selected.kind === 'badge' || selected.kind === 'sticker') && (
              <div className="sm:col-span-2">
                <label className="text-[10px] text-slate-400">متن نمایشی (ترکی برای بازیکن):</label>
                <input
                  dir="ltr"
                  value={selected.text || ''}
                  onChange={(e) => updateEl(selected.id, { text: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-pitch-950 px-2.5 py-1.5 text-white"
                />
              </div>
            )}

            {(selected.kind === 'text' || selected.kind === 'badge' || selected.kind === 'sticker') && (
              <div>
                <label className="text-[10px] text-slate-400">اندازه فونت: {selected.fontSize ?? 22}px</label>
                <input
                  type="range"
                  min={12}
                  max={72}
                  value={selected.fontSize ?? 22}
                  onChange={(e) => updateEl(selected.id, { fontSize: Number(e.target.value) })}
                  className="mt-1.5 w-full accent-neon"
                />
              </div>
            )}

            {(selected.kind === 'text' || selected.kind === 'badge') && (
              <div>
                <label className="text-[10px] text-slate-400">رنگ متن / رنگ کادر:</label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={selected.color || '#ffffff'}
                    onChange={(e) => updateEl(selected.id, { color: e.target.value })}
                    className="h-7 w-10 cursor-pointer rounded border border-white/15 bg-transparent"
                    title="رنگ متن"
                  />
                  <input
                    type="color"
                    value={selected.bgColor?.startsWith('#') ? selected.bgColor : '#090F1E'}
                    onChange={(e) => updateEl(selected.id, { bgColor: e.target.value })}
                    className="h-7 w-10 cursor-pointer rounded border border-white/15 bg-transparent"
                    title="رنگ پس‌زمینه"
                  />
                  <button
                    type="button"
                    onClick={() => updateEl(selected.id, { bgColor: 'transparent' })}
                    className="rounded border border-white/15 px-2 py-1 text-[10px] text-slate-300"
                  >
                    شفاف
                  </button>
                </div>
              </div>
            )}

            {selected.kind === 'image' && (
              <>
                <div>
                  <label className="text-[10px] text-slate-400">تاری تصویر (Blur): {selected.blurPx ?? 0}px</label>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    value={selected.blurPx ?? 0}
                    onChange={(e) => updateEl(selected.id, { blurPx: Number(e.target.value) })}
                    className="mt-1.5 w-full accent-sky-400"
                  />
                </div>
                <label className="flex items-center gap-2 pt-4 text-[11px] text-slate-200">
                  <input
                    type="checkbox"
                    checked={Boolean(selected.silhouette)}
                    onChange={(e) => updateEl(selected.id, { silhouette: e.target.checked })}
                  />
                  حالت سیلوئت (سیاه‌سفید مخفی)
                </label>
              </>
            )}

            <div>
              <label className="inline-flex items-center gap-1 text-[10px] text-slate-400">
                <RotateCw className="h-3 w-3" /> چرخش: {selected.rotation || 0}°
              </label>
              <input
                type="range"
                min={-45}
                max={45}
                value={selected.rotation || 0}
                onChange={(e) => updateEl(selected.id, { rotation: Number(e.target.value) })}
                className="mt-1.5 w-full accent-brand-gold"
              />
            </div>

            <div>
              <label className="text-[10px] text-slate-400">شفافیت: {Math.round((selected.opacity ?? 1) * 100)}%</label>
              <input
                type="range"
                min={20}
                max={100}
                value={Math.round((selected.opacity ?? 1) * 100)}
                onChange={(e) => updateEl(selected.id, { opacity: Number(e.target.value) / 100 })}
                className="mt-1.5 w-full accent-neon"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
