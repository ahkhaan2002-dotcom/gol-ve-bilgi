import React, { useEffect, useState } from 'react';
import { ExternalLink, Heart, Plus, Save, Trash2, Youtube } from 'lucide-react';
import {
  DEFAULT_CHANNEL_SUPPORT_SETTINGS,
  addSupportVideoAdmin,
  deleteSupportVideoAdmin,
  fetchAllSupportVideosAdmin,
  fetchChannelSupportSettings,
  toggleSupportVideoAdmin,
  updateChannelSupportSettings,
  type ChannelSupportSettings,
  type ChannelSupportVideo,
} from '@/services/channelSupportService';

interface Props {
  onNotify: (type: 'ok' | 'err', msg: string) => void;
}

export function ChannelSupportSettingsPanel({ onNotify }: Props) {
  const [form, setForm] = useState<ChannelSupportSettings>(DEFAULT_CHANNEL_SUPPORT_SETTINGS);
  const [videos, setVideos] = useState<ChannelSupportVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [newVideoTitle, setNewVideoTitle] = useState('');
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [newVideoThumb, setNewVideoThumb] = useState('');
  const [newVideoDesc, setNewVideoDesc] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [s, v] = await Promise.all([
        fetchChannelSupportSettings(),
        fetchAllSupportVideosAdmin(),
      ]);
      setForm(s);
      setVideos(v);
    } catch (e: any) {
      onNotify('err', e?.message || 'خطا در دریافت تنظیمات حمایت از کانال.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await updateChannelSupportSettings({
        title_tr: form.title_tr,
        subtitle_tr: form.subtitle_tr,
        message_tr: form.message_tr,
        cover_image_url: form.cover_image_url,
        youtube_channel_url: form.youtube_channel_url,
        subscribe_url: form.subscribe_url,
        videos_url: form.videos_url,
        subscribe_btn_label: form.subscribe_btn_label,
        subscribe_btn_enabled: form.subscribe_btn_enabled,
        channel_btn_label: form.channel_btn_label,
        channel_btn_enabled: form.channel_btn_enabled,
        videos_btn_label: form.videos_btn_label,
        videos_btn_enabled: form.videos_btn_enabled,
      });
      setForm(updated);
      onNotify('ok', 'تنظیمات KANAL DESTEĞİ AYARLARI در دیتابیس ذخیره شد.');
    } catch (e: any) {
      onNotify('err', e?.message || 'خطا در ذخیره تنظیمات.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddVideo = async () => {
    if (!newVideoTitle.trim() || !newVideoUrl.trim()) {
      onNotify('err', 'عنوان ترکی و لینک ویدیوی یوتیوب الزامی است.');
      return;
    }
    try {
      const created = await addSupportVideoAdmin({
        title_tr: newVideoTitle,
        youtube_url: newVideoUrl,
        thumbnail_url: newVideoThumb,
        description_tr: newVideoDesc,
        sort_order: videos.length,
      });
      setVideos((prev) => [...prev, created]);
      setNewVideoTitle('');
      setNewVideoUrl('');
      setNewVideoThumb('');
      setNewVideoDesc('');
      onNotify('ok', 'ویدیوی جدید به لیست حمایت از کانال اضافه شد.');
    } catch (e: any) {
      onNotify('err', e?.message || 'خطا در افزودن ویدیو.');
    }
  };

  const handleToggleVideo = async (video: ChannelSupportVideo) => {
    try {
      await toggleSupportVideoAdmin(video.id, !video.is_active);
      setVideos((prev) =>
        prev.map((v) => (v.id === video.id ? { ...v, is_active: !v.is_active } : v))
      );
    } catch (e: any) {
      onNotify('err', e?.message || 'خطا در تغییر وضعیت ویدیو.');
    }
  };

  const handleDeleteVideo = async (id: string) => {
    try {
      await deleteSupportVideoAdmin(id);
      setVideos((prev) => prev.filter((v) => v.id !== id));
      onNotify('ok', 'ویدیو حذف شد.');
    } catch (e: any) {
      onNotify('err', e?.message || 'خطا در حذف ویدیو.');
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-white/10 bg-pitch-900 p-6 text-sm text-slate-400">
        در حال بارگذاری تنظیمات کانال...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-brand-gold/30 bg-pitch-900 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-xl font-black text-brand-gold">
              <Heart className="h-5 w-5 text-brand-red" />
              KANAL DESTEĞİ AYARLARI
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              مدیریت کامل صفحه ترکی حمایت داوطلبانه از کانال یوتیوب (بدون پرداخت، اشتراک پولی یا امتیازدهی).
            </p>
          </div>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-neon px-5 py-2.5 text-sm font-black text-pitch-950 transition hover:bg-neon-glow disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? 'در حال ذخیره...' : 'ذخیره تنظیمات'}
          </button>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-300">عنوان صفحه (ترکی)</label>
            <input
              type="text"
              dir="ltr"
              value={form.title_tr}
              onChange={(e) => setForm({ ...form, title_tr: e.target.value })}
              className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-300">زیرعنوان (ترکی)</label>
            <input
              type="text"
              dir="ltr"
              value={form.subtitle_tr}
              onChange={(e) => setForm({ ...form, subtitle_tr: e.target.value })}
              className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
        </div>

        <div className="mt-4">
          <label className="mb-1 block text-xs font-bold text-slate-300">متن اصلی حمایت (ترکی)</label>
          <textarea
            dir="ltr"
            rows={9}
            value={form.message_tr}
            onChange={(e) => setForm({ ...form, message_tr: e.target.value })}
            className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3.5 py-2.5 text-sm leading-relaxed text-white"
          />
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-300">آدرس تصویر کاور (Cover Image URL)</label>
            <input
              type="text"
              dir="ltr"
              value={form.cover_image_url}
              onChange={(e) => setForm({ ...form, cover_image_url: e.target.value })}
              placeholder="/assets/gol_ve_bilgi_banner.jpg"
              className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-300">لینک رسمی کانال یوتیوب</label>
            <input
              type="url"
              dir="ltr"
              value={form.youtube_channel_url}
              onChange={(e) => setForm({ ...form, youtube_channel_url: e.target.value })}
              placeholder="https://www.youtube.com/@..."
              className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-300">لینک دکمه ABONE OL (اختیاری)</label>
            <input
              type="url"
              dir="ltr"
              value={form.subscribe_url}
              onChange={(e) => setForm({ ...form, subscribe_url: e.target.value })}
              placeholder="در صورت خالی بودن از لینک کانال استفاده می‌شود"
              className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-300">لینک دکمه VİDEOLARIMIZI KEŞFET (اختیاری)</label>
            <input
              type="url"
              dir="ltr"
              value={form.videos_url}
              onChange={(e) => setForm({ ...form, videos_url: e.target.value })}
              placeholder="در صورت خالی بودن از لینک کانال استفاده می‌شود"
              className="w-full rounded-xl border border-white/15 bg-pitch-950 px-3.5 py-2.5 text-sm text-white"
            />
          </div>
        </div>

        {/* Button Labels & Toggles */}
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-pitch-950/70 p-4">
            <label className="flex items-center justify-between text-xs font-bold text-slate-200">
              <span>دکمه اشتراک</span>
              <input
                type="checkbox"
                checked={form.subscribe_btn_enabled}
                onChange={(e) => setForm({ ...form, subscribe_btn_enabled: e.target.checked })}
                className="h-4 w-4 accent-neon"
              />
            </label>
            <input
              type="text"
              dir="ltr"
              value={form.subscribe_btn_label}
              onChange={(e) => setForm({ ...form, subscribe_btn_label: e.target.value })}
              className="mt-2 w-full rounded-lg border border-white/15 bg-pitch-900 px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="rounded-xl border border-white/10 bg-pitch-950/70 p-4">
            <label className="flex items-center justify-between text-xs font-bold text-slate-200">
              <span>دکمه کانال</span>
              <input
                type="checkbox"
                checked={form.channel_btn_enabled}
                onChange={(e) => setForm({ ...form, channel_btn_enabled: e.target.checked })}
                className="h-4 w-4 accent-neon"
              />
            </label>
            <input
              type="text"
              dir="ltr"
              value={form.channel_btn_label}
              onChange={(e) => setForm({ ...form, channel_btn_label: e.target.value })}
              className="mt-2 w-full rounded-lg border border-white/15 bg-pitch-900 px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="rounded-xl border border-white/10 bg-pitch-950/70 p-4">
            <label className="flex items-center justify-between text-xs font-bold text-slate-200">
              <span>دکمه ویدیوها</span>
              <input
                type="checkbox"
                checked={form.videos_btn_enabled}
                onChange={(e) => setForm({ ...form, videos_btn_enabled: e.target.checked })}
                className="h-4 w-4 accent-neon"
              />
            </label>
            <input
              type="text"
              dir="ltr"
              value={form.videos_btn_label}
              onChange={(e) => setForm({ ...form, videos_btn_label: e.target.value })}
              className="mt-2 w-full rounded-lg border border-white/15 bg-pitch-900 px-3 py-2 text-xs text-white"
            />
          </div>
        </div>
      </div>

      {/* Featured YouTube Videos Manager */}
      <div className="rounded-2xl border border-white/10 bg-pitch-900 p-6">
        <h3 className="flex items-center gap-2 font-display text-lg font-bold text-white">
          <Youtube className="h-5 w-5 text-brand-red" />
          مدیریت ویدیوهای پیشنهادی کانال (بدون امتیاز / XP)
        </h3>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <input
            type="text"
            dir="ltr"
            value={newVideoTitle}
            onChange={(e) => setNewVideoTitle(e.target.value)}
            placeholder="Video Başlığı (TR)"
            className="rounded-xl border border-white/15 bg-pitch-950 px-3.5 py-2.5 text-sm text-white"
          />
          <input
            type="url"
            dir="ltr"
            value={newVideoUrl}
            onChange={(e) => setNewVideoUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
            className="rounded-xl border border-white/15 bg-pitch-950 px-3.5 py-2.5 text-sm text-white"
          />
          <input
            type="url"
            dir="ltr"
            value={newVideoThumb}
            onChange={(e) => setNewVideoThumb(e.target.value)}
            placeholder="Thumbnail URL (اختیاری)"
            className="rounded-xl border border-white/15 bg-pitch-950 px-3.5 py-2.5 text-sm text-white"
          />
          <input
            type="text"
            dir="ltr"
            value={newVideoDesc}
            onChange={(e) => setNewVideoDesc(e.target.value)}
            placeholder="Kısa Açıklama (اختیاری)"
            className="rounded-xl border border-white/15 bg-pitch-950 px-3.5 py-2.5 text-sm text-white"
          />
        </div>
        <button
          type="button"
          onClick={handleAddVideo}
          className="mt-3 inline-flex items-center gap-2 rounded-xl bg-brand-red px-4 py-2 text-xs font-black text-white hover:bg-rose-500"
        >
          <Plus className="h-4 w-4" />
          افزودن ویدیو
        </button>

        <div className="mt-5 space-y-2.5">
          {videos.length === 0 ? (
            <p className="text-xs text-slate-400">هنوز ویدیویی اضافه نشده است.</p>
          ) : (
            videos.map((v) => (
              <div
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-pitch-950/70 px-4 py-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p dir="ltr" className="truncate font-bold text-white">
                    {v.title_tr}
                  </p>
                  <a
                    href={v.youtube_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    dir="ltr"
                    className="mt-0.5 inline-flex items-center gap-1 text-slate-400 hover:text-brand-gold"
                  >
                    {v.youtube_url} <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleVideo(v)}
                    className={`rounded-lg px-3 py-1.5 font-bold ${
                      v.is_active
                        ? 'bg-neon/20 text-neon'
                        : 'bg-slate-700/40 text-slate-300'
                    }`}
                  >
                    {v.is_active ? 'فعال' : 'غیرفعال'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteVideo(v.id)}
                    className="rounded-lg border border-rose-500/40 p-1.5 text-rose-300 hover:bg-rose-500/20"
                    title="حذف ویدیو"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
