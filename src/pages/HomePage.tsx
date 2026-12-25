import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Heart,
  Layers,
  Lock,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Star,
  Trophy,
  Youtube,
} from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import {
  fetchPublicGameMap,
  type PublicGameMapData,
  type PublicLevelTr,
} from '@/services/gameMapService';

const DIFFICULTY_TR: Record<string, string> = {
  easy: 'Kolay',
  medium: 'Orta',
  hard: 'Zor',
  legend: 'Efsane',
};

export function HomePage() {
  const { isConfigured } = useAuth();
  const navigate = useNavigate();
  const [mapData, setMapData] = useState<PublicGameMapData>({
    map_display_mode: 'adventure',
    categories: [],
    levels: [],
    campaigns: [],
  });
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (!isConfigured) {
      setLoading(false);
      return;
    }
    fetchPublicGameMap()
      .then((res) => {
        if (active) setMapData(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isConfigured]);

  const filteredLevels = useMemo(() => {
    if (selectedCategoryId === 'all') return mapData.levels;
    return mapData.levels.filter((l) => l.category_id === selectedCategoryId);
  }, [mapData.levels, selectedCategoryId]);

  const handleOpenLevel = (lvl: PublicLevelTr) => {
    if (!lvl.is_unlocked) return;
    navigate(`/play/level/${lvl.id}`);
  };

  return (
    <div lang="tr" className="relative min-h-screen overflow-hidden bg-pitch-950 text-white">
      {/* Crystalline stadium ambient glows (widescreen TV & mobile friendly) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[30rem] w-[60rem] -translate-x-1/2 rounded-full bg-sky-500/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-96 h-96 w-96 rounded-full bg-neon/10 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {!isConfigured && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-brand-gold/40 bg-brand-gold/10 p-4 text-sm text-amber-200 backdrop-blur-xl">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-brand-gold" />
            <div>
              <p className="font-bold text-brand-gold">Supabase Bağlantısı Bekleniyor</p>
              <p className="mt-1 text-amber-100/90">
                Canlı bölümler, video yarışmaları ve gerçek zamanlı skorlar için .env.local dosyasına Supabase bilgilerinizi ekleyin.
              </p>
            </div>
          </div>
        )}

        {/* Crystalline Glassmorphic Widescreen Hero */}
        <section className="relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-[#0a1834]/90 via-[#0e2246]/80 to-[#060d1f]/95 p-7 shadow-2xl backdrop-blur-xl sm:p-12">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-neon/40 bg-neon/10 px-4 py-1.5 text-xs font-extrabold tracking-widest text-neon">
                <Sparkles className="h-3.5 w-3.5" />
                GOL VE BILGI — RESMİ FUTBOL QUIZ PLATFORMU
              </div>
              <h1 className="mt-4 font-display text-3xl font-black tracking-tight text-white sm:text-5xl lg:text-6xl">
                Futbol Bilgini Test Et, Zirveye Yüksel.
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base lg:text-lg">
                Aşamalı Genel Bölümlerde harita boyunca ilerle, yıldızları topla veya GOL VE BILGI YouTube videolarına özel yarışmalarda kendini kanıtla.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <a
                  href="#genel-bolumler"
                  className="inline-flex items-center gap-2 rounded-2xl bg-neon px-6 py-3.5 text-sm font-black text-pitch-950 shadow-neon transition hover:bg-neon-glow focus:outline-none focus:ring-4 focus:ring-neon/40"
                >
                  <PlayCircle className="h-5 w-5" />
                  Bölümlere Başla
                </a>
                <a
                  href="#video-yarismalari"
                  className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-6 py-3.5 text-sm font-extrabold text-white backdrop-blur transition hover:bg-white/15 focus:outline-none focus:ring-4 focus:ring-white/30"
                >
                  <Youtube className="h-5 w-5 text-brand-red" />
                  Video Yarışmaları
                </a>
                <Link
                  to="/destek"
                  className="inline-flex items-center gap-2 rounded-2xl border border-brand-gold/50 bg-gradient-to-r from-brand-red/25 to-brand-gold/20 px-6 py-3.5 text-sm font-extrabold text-brand-gold transition hover:brightness-110 focus:outline-none focus:ring-4 focus:ring-brand-gold/40"
                >
                  <Heart className="h-5 w-5 text-brand-red" />
                  Kanalımıza Destek Ol
                </Link>
              </div>

              <p className="mt-6 flex items-center gap-2 text-xs font-medium text-slate-400">
                <ShieldCheck className="h-4 w-4 text-neon" />
                Adil Rekabet: Tüm quiz ve yarışmalar ücretsiz ve eşit kurallarla herkese açıktır.
              </p>
            </div>

            <div className="hidden lg:col-span-4 lg:flex lg:justify-center">
              <img
                src="/assets/mascot_excited.png"
                alt="GOL VE BILGI Maskotu"
                className="h-56 w-56 object-contain drop-shadow-[0_18px_36px_rgba(22,224,107,0.22)]"
              />
            </div>
          </div>
        </section>

        {/* SECTION A: GENEL BÖLÜMLER (Adventure Map OR Level Grid controlled by Owner) */}
        <section id="genel-bolumler" className="mt-12 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-neon">
                <Layers className="h-4 w-4" />
                Aşamalı İlerleme Sistemi
              </span>
              <h2 className="mt-1 font-display text-2xl font-black text-white sm:text-3xl">
                Genel Bölümler
              </h2>
              <p className="mt-1 text-xs text-slate-400 sm:text-sm">
                Kategorini seç, bölümleri sırayla tamamla, yıldız kazan ve kilitli aşamaları aç.
              </p>
            </div>
            <span className="rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-bold text-sky-200 backdrop-blur">
              Görünüm: {mapData.map_display_mode === 'adventure' ? 'Macera Haritası' : 'Bölüm Tablosu'}
            </span>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('all')}
              className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
                selectedCategoryId === 'all'
                  ? 'bg-neon text-pitch-950 shadow-neon'
                  : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
              }`}
            >
              Tüm Kategoriler
            </button>
            {mapData.categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                className={`rounded-full px-4 py-2 text-xs font-extrabold transition ${
                  selectedCategoryId === cat.id
                    ? 'bg-neon text-pitch-950 shadow-neon'
                    : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                }`}
              >
                {cat.title_tr}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="rounded-3xl border border-white/10 bg-white/5 p-10 text-center text-sm text-slate-400 backdrop-blur">
              Bölümler yükleniyor...
            </div>
          ) : filteredLevels.length === 0 ? (
            <div className="rounded-3xl border border-white/10 bg-white/5 p-10 text-center text-sm text-slate-400 backdrop-blur">
              Henüz yayınlanmış genel bölüm bulunmuyor. Yönetici panelinden yeni bölümler yayınlandığında burada harita olarak görünecektir.
            </div>
          ) : mapData.map_display_mode === 'adventure' ? (
            /* MODEL 1: ADVENTURE MAP (Winding Crystalline Stage Path) */
            <div className="relative overflow-hidden rounded-3xl border border-sky-400/25 bg-gradient-to-b from-[#091833]/90 via-[#0d2247]/80 to-[#061124]/95 p-6 backdrop-blur-xl sm:p-10">
              <div className="mx-auto max-w-4xl space-y-6">
                {filteredLevels.map((lvl, idx) => {
                  const alignRight = idx % 2 === 1;
                  return (
                    <div
                      key={lvl.id}
                      className={`relative flex items-center ${
                        alignRight ? 'md:justify-end' : 'md:justify-start'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={!lvl.is_unlocked}
                        onClick={() => handleOpenLevel(lvl)}
                        className={`group relative flex w-full max-w-lg items-center gap-4 rounded-3xl border p-4 text-left transition duration-300 backdrop-blur-xl focus:outline-none focus:ring-4 focus:ring-neon/40 ${
                          lvl.is_completed
                            ? 'border-neon/50 bg-gradient-to-r from-neon/15 to-white/5 hover:-translate-y-0.5'
                            : lvl.is_unlocked
                              ? 'border-sky-300/45 bg-gradient-to-r from-sky-500/20 to-white/10 shadow-xl hover:-translate-y-0.5 hover:border-brand-gold/60'
                              : 'cursor-not-allowed border-white/10 bg-white/[0.03] opacity-65'
                        }`}
                      >
                        {/* Crystalline Stage Shield Node */}
                        <div
                          className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border-2 font-display shadow-lg ${
                            lvl.is_completed
                              ? 'border-neon bg-neon/20 text-neon'
                              : lvl.is_unlocked
                                ? 'border-brand-gold bg-brand-gold/20 text-brand-gold'
                                : 'border-white/20 bg-pitch-900 text-slate-400'
                          }`}
                        >
                          {lvl.is_unlocked ? (
                            <>
                              <span className="text-[10px] font-bold uppercase">BÖLÜM</span>
                              <span className="text-2xl font-black leading-none">{lvl.level_number}</span>
                            </>
                          ) : (
                            <Lock className="h-6 w-6" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="truncate font-display text-lg font-black text-white">
                              {lvl.title_tr}
                            </h3>
                            <span className="rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-sky-200">
                              {DIFFICULTY_TR[lvl.difficulty] || lvl.difficulty}
                            </span>
                          </div>
                          {lvl.description_tr && (
                            <p className="mt-1 line-clamp-1 text-xs text-slate-300">
                              {lvl.description_tr}
                            </p>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-bold">
                            <span className="inline-flex items-center gap-0.5 text-brand-gold">
                              {[1, 2, 3].map((n) => (
                                <Star
                                  key={n}
                                  className={`h-3.5 w-3.5 ${
                                    lvl.stars_earned >= n ? 'fill-brand-gold text-brand-gold' : 'text-slate-600'
                                  }`}
                                />
                              ))}
                            </span>
                            <span className="text-slate-300">{lvl.question_count} Soru</span>
                            {lvl.best_score > 0 && (
                              <span className="text-neon">En İyi: {lvl.best_score} Puan</span>
                            )}
                          </div>
                        </div>

                        <div className="shrink-0">
                          {lvl.is_completed ? (
                            <CheckCircle2 className="h-7 w-7 text-neon" />
                          ) : lvl.is_unlocked ? (
                            <span className="inline-flex items-center gap-1 rounded-xl bg-neon px-3.5 py-2 text-xs font-black text-pitch-950">
                              OYNA
                            </span>
                          ) : (
                            <span className="rounded-xl border border-white/15 bg-pitch-950 px-3 py-1.5 text-[11px] font-bold text-slate-400">
                              Kilitli
                            </span>
                          )}
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* MODEL 2: LEVEL GRID (Structured Crystalline Cards) */
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredLevels.map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  disabled={!lvl.is_unlocked}
                  onClick={() => handleOpenLevel(lvl)}
                  className={`flex flex-col justify-between rounded-3xl border p-5 text-left transition backdrop-blur-xl focus:outline-none focus:ring-4 focus:ring-neon/40 ${
                    lvl.is_completed
                      ? 'border-neon/50 bg-gradient-to-br from-neon/15 to-white/5 hover:-translate-y-1'
                      : lvl.is_unlocked
                        ? 'border-sky-300/35 bg-white/[0.06] hover:-translate-y-1 hover:border-brand-gold/50'
                        : 'cursor-not-allowed border-white/10 bg-white/[0.02] opacity-60'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="rounded-xl bg-brand-gold/20 px-3 py-1 font-display text-xs font-black text-brand-gold">
                        BÖLÜM {lvl.level_number}
                      </span>
                      <span className="text-[11px] font-bold text-sky-200">
                        {DIFFICULTY_TR[lvl.difficulty] || lvl.difficulty}
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-lg font-black text-white">
                      {lvl.title_tr}
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      {lvl.question_count} Soru • {lvl.time_limit_sec} sn
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-3">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3].map((n) => (
                        <Star
                          key={n}
                          className={`h-4 w-4 ${
                            lvl.stars_earned >= n ? 'fill-brand-gold text-brand-gold' : 'text-slate-600'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-xs font-black text-neon">
                      {!lvl.is_unlocked ? 'Kilitli' : lvl.is_completed ? `${lvl.best_score} Puan` : 'Başla →'}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* SECTION B: VIDEO YARIŞMALARI (Dedicated YouTube Video Campaigns — NO Embeds) */}
        <section id="video-yarismalari" className="mt-14 space-y-6 pb-8">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-brand-red">
              <Youtube className="h-4 w-4" />
              Özel YouTube Bölümleri
            </span>
            <h2 className="mt-1 font-display text-2xl font-black text-white sm:text-3xl">
              Video Yarışmaları
            </h2>
            <p className="mt-1 text-xs text-slate-400 sm:text-sm">
              Her YouTube videomuza özel sorular ve bağımsız puan tablosu. İlgili video bağlantısı isteğe bağlı olarak YouTube&apos;da açılır.
            </p>
          </div>

          {mapData.campaigns.length === 0 ? (
            <div className="rounded-3xl border border-white/10 bg-white/5 p-10 text-center text-sm text-slate-400 backdrop-blur">
              Henüz yayınlanmış video yarışması bulunmuyor.
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {mapData.campaigns.map((camp) => (
                <article
                  key={camp.id}
                  className="flex flex-col overflow-hidden rounded-3xl border border-white/15 bg-white/[0.06] backdrop-blur-xl transition hover:border-brand-gold/50"
                >
                  <div className="relative h-44 bg-gradient-to-br from-pitch-800 to-pitch-950">
                    {camp.thumbnail_url ? (
                      <img
                        src={camp.thumbnail_url}
                        alt={camp.title_tr}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        <Trophy className="h-12 w-12 text-brand-gold/70" />
                      </div>
                    )}
                    <span className="absolute left-3 top-3 rounded-full bg-pitch-950/85 px-3 py-1 text-[11px] font-black text-brand-gold">
                      {camp.campaign_code}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="font-display text-lg font-black text-white">{camp.title_tr}</h3>
                    {camp.description_tr && (
                      <p className="mt-1.5 line-clamp-2 text-xs text-slate-300">
                        {camp.description_tr}
                      </p>
                    )}
                    <div className="mt-3 flex items-center gap-3 text-xs font-bold text-slate-400">
                      <span>{camp.question_count} Soru</span>
                      <span>•</span>
                      <span>{DIFFICULTY_TR[camp.difficulty] || camp.difficulty}</span>
                      {camp.best_score > 0 && (
                        <>
                          <span>•</span>
                          <span className="text-neon">{camp.best_score} Puan</span>
                        </>
                      )}
                    </div>

                    <div className="mt-5 flex flex-wrap gap-2 pt-2">
                      <Link
                        to={`/play/campaign/${camp.slug.replace(/^\/play\//, '')}`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-neon px-4 py-2.5 text-xs font-black text-pitch-950 transition hover:bg-neon-glow"
                      >
                        <PlayCircle className="h-4 w-4" />
                        Yarışmaya Gir
                      </Link>
                      {camp.youtube_url && (
                        <a
                          href={camp.youtube_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-brand-red/50 bg-brand-red/15 px-3.5 py-2.5 text-xs font-bold text-rose-200 transition hover:bg-brand-red/25"
                          title="Videoyu YouTube'da Aç"
                        >
                          <Youtube className="h-4 w-4 text-brand-red" />
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
