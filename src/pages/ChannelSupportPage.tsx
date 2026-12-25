import React, { useEffect, useState } from 'react';
import {
  Bell,
  ExternalLink,
  Heart,
  MessageCircle,
  PlayCircle,
  ShieldCheck,
  ThumbsUp,
  Trophy,
  Youtube,
} from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import {
  DEFAULT_CHANNEL_SUPPORT_SETTINGS,
  fetchActiveSupportVideos,
  fetchChannelSupportSettings,
  normalizeOptionalUrl,
  type ChannelSupportSettings,
  type ChannelSupportVideo,
} from '@/services/channelSupportService';

export function ChannelSupportPage() {
  const { isConfigured } = useAuth();
  const [settings, setSettings] = useState<ChannelSupportSettings>(DEFAULT_CHANNEL_SUPPORT_SETTINGS);
  const [videos, setVideos] = useState<ChannelSupportVideo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (!isConfigured) {
      setLoading(false);
      return;
    }
    Promise.all([
      fetchChannelSupportSettings().catch(() => DEFAULT_CHANNEL_SUPPORT_SETTINGS),
      fetchActiveSupportVideos().catch(() => []),
    ])
      .then(([s, v]) => {
        if (!active) return;
        setSettings(s);
        setVideos(v);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isConfigured]);

  const channelUrl = normalizeOptionalUrl(settings.youtube_channel_url);
  const subscribeUrl = normalizeOptionalUrl(settings.subscribe_url) || channelUrl;
  const videosUrl = normalizeOptionalUrl(settings.videos_url) || channelUrl;

  const buttons = [
    {
      key: 'subscribe',
      enabled: settings.subscribe_btn_enabled,
      label: settings.subscribe_btn_label || 'ABONE OL',
      url: subscribeUrl,
      icon: Heart,
      className:
        'bg-gradient-to-r from-brand-red to-rose-600 text-white shadow-lg shadow-brand-red/30 hover:from-rose-500 hover:to-brand-red',
    },
    {
      key: 'channel',
      enabled: settings.channel_btn_enabled,
      label: settings.channel_btn_label || 'YOUTUBE KANALIMIZ',
      url: channelUrl,
      icon: Youtube,
      className:
        'bg-gradient-to-r from-brand-gold via-amber-400 to-yellow-500 text-pitch-950 shadow-gold hover:brightness-105',
    },
    {
      key: 'videos',
      enabled: settings.videos_btn_enabled,
      label: settings.videos_btn_label || 'VİDEOLARIMIZI KEŞFET',
      url: videosUrl,
      icon: PlayCircle,
      className:
        'border border-white/25 bg-white/10 text-white backdrop-blur hover:border-brand-gold/60 hover:bg-white/15',
    },
  ].filter((btn) => btn.enabled);

  const paragraphs = settings.message_tr.split('\n');
  const anyUrlConfigured = Boolean(channelUrl || subscribeUrl || videosUrl);

  return (
    <div lang="tr" className="relative overflow-hidden bg-pitch-950 text-white">
      {/* Ambient football stadium glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-96 w-[44rem] -translate-x-1/2 rounded-full bg-brand-red/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-64 h-80 w-80 rounded-full bg-brand-gold/10 blur-3xl"
      />

      <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        {/* Hero Card */}
        <section className="overflow-hidden rounded-3xl border border-brand-gold/30 bg-gradient-to-br from-pitch-900 via-pitch-800 to-pitch-950 shadow-2xl">
          {/* Cover Banner */}
          <div className="relative h-48 w-full overflow-hidden sm:h-64">
            <img
              src={settings.cover_image_url || '/assets/gol_ve_bilgi_banner.jpg'}
              alt="GOL VE BILGI — Kanalımıza Destek Ol"
              className="h-full w-full object-cover object-center transition duration-700 hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-pitch-950 via-pitch-950/55 to-transparent" />
            <div className="absolute bottom-4 left-6 right-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-brand-gold/50 bg-pitch-950/80 px-3.5 py-1 text-xs font-extrabold tracking-widest text-brand-gold backdrop-blur">
                  <Trophy className="h-3.5 w-3.5" />
                  ÜCRETSİZ & GÖNÜLLÜ DESTEK
                </span>
                <h1 className="mt-3 font-display text-3xl font-black tracking-tight text-white sm:text-5xl">
                  {settings.title_tr}
                </h1>
              </div>
              <img
                src="/assets/mascot_heart.png"
                alt="GOL VE BILGI Maskotu"
                className="hidden h-28 w-28 animate-bounce object-contain drop-shadow-2xl sm:block"
                style={{ animationDuration: '3.2s' }}
              />
            </div>
          </div>

          <div className="p-6 sm:p-10">
            <p className="inline-flex items-center gap-2 rounded-xl bg-brand-red/15 px-4 py-2 text-sm font-black tracking-wider text-rose-300 ring-1 ring-brand-red/40 sm:text-base">
              {settings.subtitle_tr}
            </p>

            {/* Support Message & Mascot */}
            <div className="mt-8 grid items-center gap-8 lg:grid-cols-12">
              <div className="space-y-3 rounded-2xl border border-white/10 bg-pitch-950/60 p-6 text-base leading-relaxed text-slate-100 lg:col-span-8 sm:p-8 sm:text-lg">
                {paragraphs.map((line, idx) =>
                  line.trim() === '' ? (
                    <div key={idx} className="h-1" />
                  ) : (
                    <p
                      key={idx}
                      className={
                        line.includes('UNUTMA:')
                          ? 'pt-2 font-display text-lg font-black tracking-wide text-brand-gold sm:text-xl'
                          : 'text-slate-100'
                      }
                    >
                      {line}
                    </p>
                  )
                )}
              </div>

              <div className="flex flex-col items-center justify-center rounded-2xl border border-brand-gold/25 bg-gradient-to-b from-pitch-800/80 to-pitch-950/80 p-6 text-center lg:col-span-4">
                <img
                  src="/assets/mascot_hearthands.png"
                  alt="GOL VE BILGI Ailesi"
                  className="h-44 w-44 object-contain drop-shadow-[0_12px_30px_rgba(245,183,0,0.22)] transition duration-500 hover:scale-105"
                />
                <div className="mt-4 grid w-full grid-cols-2 gap-2.5 text-xs font-bold text-slate-200">
                  <div className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-pitch-900 px-2.5 py-2">
                    <Heart className="h-3.5 w-3.5 text-brand-red" /> Abone Ol
                  </div>
                  <div className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-pitch-900 px-2.5 py-2">
                    <ThumbsUp className="h-3.5 w-3.5 text-brand-gold" /> Beğen
                  </div>
                  <div className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-pitch-900 px-2.5 py-2">
                    <MessageCircle className="h-3.5 w-3.5 text-white" /> Yorum Yap
                  </div>
                  <div className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-pitch-900 px-2.5 py-2">
                    <Bell className="h-3.5 w-3.5 text-brand-gold" /> Bildirim Aç
                  </div>
                </div>
              </div>
            </div>

            {/* Three Support Buttons */}
            {buttons.length > 0 && (
              <div className="mt-8 grid gap-4 sm:grid-cols-3">
                {buttons.map((btn) => {
                  const Icon = btn.icon;
                  if (!btn.url) {
                    return (
                      <button
                        key={btn.key}
                        type="button"
                        disabled
                        title="Bu YouTube bağlantısı henüz yönetici panelinden tanımlanmadı."
                        className="inline-flex cursor-not-allowed items-center justify-center gap-2.5 rounded-2xl border border-white/10 bg-pitch-900/70 px-6 py-4 text-sm font-black tracking-wide text-slate-400"
                      >
                        <Icon className="h-5 w-5" />
                        <span>{btn.label}</span>
                      </button>
                    );
                  }
                  return (
                    <a
                      key={btn.key}
                      href={btn.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`group inline-flex items-center justify-center gap-2.5 rounded-2xl px-6 py-4 text-sm font-black tracking-wide transition duration-300 hover:-translate-y-0.5 active:translate-y-0 ${btn.className}`}
                    >
                      <Icon className="h-5 w-5 transition group-hover:scale-110" />
                      <span>{btn.label}</span>
                      <ExternalLink className="h-4 w-4 opacity-80" />
                    </a>
                  );
                })}
              </div>
            )}

            {!anyUrlConfigured && !loading && (
              <p className="mt-4 text-center text-xs text-amber-200/85">
                YouTube kanal ve video bağlantıları, yönetici panelindeki{' '}
                <strong className="text-brand-gold">KANAL DESTEĞİ AYARLARI</strong> bölümünden eklendiğinde bu butonlar aktif olacaktır.
              </p>
            )}

            {/* Voluntary / Fair Play Notice */}
            <div className="mt-8 flex items-start gap-3 rounded-2xl border border-white/10 bg-pitch-900/70 p-4 text-xs leading-relaxed text-slate-300 sm:text-sm">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-gold" />
              <p>
                Kanalımıza destek tamamen <strong className="text-white">gönüllü ve ücretsizdir</strong>. Abonelik, beğeni, yorum veya izlenme karşılığında oyun içi puan, XP, ödül ya da sıralama avantajı verilmez. Tüm yarışma ve quiz özellikleri herkese açık ve adildir.
              </p>
            </div>
          </div>
        </section>

        {/* Owner-managed Featured Videos */}
        {videos.length > 0 && (
          <section className="mt-10">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="font-display text-2xl font-black text-white">
                Öne Çıkan Futbol Quiz Videolarımız
              </h2>
              <span className="text-xs font-semibold text-slate-400">
                YouTube&apos;da açılır
              </span>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {videos.map((video) => (
                <article
                  key={video.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-pitch-900 transition hover:border-brand-gold/50"
                >
                  {video.thumbnail_url ? (
                    <div className="relative h-44 overflow-hidden bg-pitch-950">
                      <img
                        src={video.thumbnail_url}
                        alt={video.title_tr}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    </div>
                  ) : (
                    <div className="flex h-44 items-center justify-center bg-gradient-to-br from-pitch-800 to-pitch-950">
                      <Youtube className="h-12 w-12 text-brand-red" />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="font-display text-base font-extrabold text-white">
                      {video.title_tr}
                    </h3>
                    {video.description_tr && (
                      <p className="mt-2 line-clamp-2 text-xs text-slate-400">
                        {video.description_tr}
                      </p>
                    )}
                    <a
                      href={video.youtube_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-brand-red px-4 py-2.5 text-xs font-black text-white transition hover:bg-rose-500"
                    >
                      <PlayCircle className="h-4 w-4" />
                      YOUTUBE&apos;DA İZLE
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
