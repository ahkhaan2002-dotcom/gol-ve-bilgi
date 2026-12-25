import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, Lock, Star, Trophy, XCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { verifyLevelUnlockedServer } from '@/services/gameMapService';
import { finishGameSession, startGameSession, submitGameAnswer } from '@/services/gameService';
import type { QuestionVisualConfig } from '@/features/studio/VisualQuestionDesigner';
import { CanvasStageRenderer } from '@/features/studio/CanvasQuestionEditor';

interface PlayableQuestionTr {
  id: string;
  question_type: string;
  prompt_tr: string;
  time_limit_sec: number;
  points: number;
  layout_config: Partial<QuestionVisualConfig>;
  options: Array<{ id: string; label_tr: string }>;
}

const THEME_BG: Record<string, string> = {
  crystal_navy: 'from-[#07142b]/95 via-[#0b1f42]/90 to-[#040c1a]/95 border-sky-400/35',
  stadium_gold: 'from-[#1a1506]/95 via-[#2a2008]/90 to-[#0b0904]/95 border-brand-gold/45',
  champions_violet: 'from-[#120b2e]/95 via-[#1f134f]/90 to-[#08051a]/95 border-violet-400/45',
  derby_red: 'from-[#24070d]/95 via-[#380b15]/90 to-[#0d0407]/95 border-brand-red/45',
};

export function PlayQuizPage() {
  const { levelId, slug } = useParams<{ levelId?: string; slug?: string }>();
  const [loading, setLoading] = useState(true);
  const [lockedReason, setLockedReason] = useState<string | null>(null);
  const [titleTr, setTitleTr] = useState('GOL VE BILGI Quiz');
  const [questions, setQuestions] = useState<PlayableQuestionTr[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [idx, setIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(20);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [feedback, setFeedback] = useState<{ correct: boolean; message: string; points: number } | null>(null);
  const [totalScore, setTotalScore] = useState(0);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    let active = true;
    async function init() {
      if (!supabase) {
        setLockedReason('Supabase bağlantısı yapılandırılmadı.');
        setLoading(false);
        return;
      }
      try {
        if (levelId) {
          const check = await verifyLevelUnlockedServer(levelId);
          if (!check.unlocked) {
            if (active) {
              setLockedReason('Bu bölüm kilitli. Önce bir önceki bölümü tamamlamalısın.');
              setLoading(false);
            }
            return;
          }
          const { data: lt } = await supabase
            .from('level_translations')
            .select('title')
            .eq('level_id', levelId)
            .eq('locale', 'tr')
            .maybeSingle();
          if (lt?.title && active) setTitleTr(lt.title);

          const { data: lq } = await supabase
            .from('level_questions')
            .select('question_id, sort_order, override_points, override_time_limit_sec')
            .eq('level_id', levelId)
            .order('sort_order', { ascending: true });

          const qIds = (lq ?? []).map((r: any) => r.question_id);
          await loadQuestionsTr(qIds, active);
          const sess = await startGameSession({ mode: 'public_level', targetId: levelId, attemptType: 'official', locale: 'tr' });
          if (active && sess?.id) setSessionId(sess.id);
        } else if (slug) {
          const { data: camp } = await supabase
            .from('campaigns')
            .select('id, campaign_code')
            .or(`slug.eq./play/${slug},slug.eq.${slug},campaign_code.eq.${slug}`)
            .eq('status', 'published')
            .maybeSingle();
          if (!camp) {
            if (active) setLockedReason('Bu video yarışması bulunamadı veya henüz yayınlanmadı.');
            setLoading(false);
            return;
          }
          const { data: ct } = await supabase
            .from('campaign_translations')
            .select('title')
            .eq('campaign_id', camp.id)
            .eq('locale', 'tr')
            .maybeSingle();
          if (ct?.title && active) setTitleTr(ct.title);

          const { data: cq } = await supabase
            .from('campaign_questions')
            .select('question_id, sort_order')
            .eq('campaign_id', camp.id)
            .order('sort_order', { ascending: true });

          const qIds = (cq ?? []).map((r: any) => r.question_id);
          await loadQuestionsTr(qIds, active);
          const sess = await startGameSession({ mode: 'video_campaign', targetId: camp.id, attemptType: 'official', locale: 'tr' });
          if (active && sess?.id) setSessionId(sess.id);
        }
      } catch (e: any) {
        if (active) setLockedReason(e?.message || 'Oyun başlatılamadı.');
      } finally {
        if (active) setLoading(false);
      }
    }

    async function loadQuestionsTr(qIds: string[], isActive: boolean) {
      if (!supabase || qIds.length === 0) return;
      // Strictly Turkish public fields ONLY — NEVER queries question_internal_notes
      const { data: qs } = await supabase
        .from('questions')
        .select('id, question_type, time_limit_sec, base_points, layout_config')
        .in('id', qIds);
      const { data: trs } = await supabase
        .from('question_translations')
        .select('question_id, prompt')
        .in('question_id', qIds)
        .eq('locale', 'tr');
      const { data: opts } = await supabase
        .from('answer_options')
        .select('id, question_id, sort_order')
        .in('question_id', qIds)
        .order('sort_order', { ascending: true });
      const optIds = (opts ?? []).map((o: any) => o.id);
      const { data: optTrs } = optIds.length
        ? await supabase
            .from('answer_option_translations')
            .select('option_id, label')
            .in('option_id', optIds)
            .eq('locale', 'tr')
        : { data: [] };

      const trMap = new Map((trs ?? []).map((t: any) => [t.question_id, t.prompt]));
      const optTrMap = new Map((optTrs ?? []).map((o: any) => [o.option_id, o.label]));

      const assembled: PlayableQuestionTr[] = qIds
        .map((id) => {
          const q = (qs ?? []).find((x: any) => x.id === id);
          if (!q) return null;
          const qOpts = (opts ?? [])
            .filter((o: any) => o.question_id === id)
            .map((o: any) => ({ id: o.id, label_tr: optTrMap.get(o.id) || '' }));
          return {
            id: q.id,
            question_type: q.question_type,
            prompt_tr: trMap.get(q.id) || '',
            time_limit_sec: q.time_limit_sec || 20,
            points: q.base_points || 100,
            layout_config: (q.layout_config || {}) as Partial<QuestionVisualConfig>,
            options: qOpts,
          };
        })
        .filter(Boolean) as PlayableQuestionTr[];

      if (isActive) {
        setQuestions(assembled);
        if (assembled[0]) setTimeLeft(assembled[0].time_limit_sec);
      }
    }

    init();
    return () => {
      active = false;
    };
  }, [levelId, slug]);

  const currentQ = questions[idx];

  useEffect(() => {
    if (!currentQ || feedback || finished) return;
    if (timeLeft <= 0) {
      handleAnswer(null, '');
      return;
    }
    const t = setTimeout(() => setTimeLeft((v) => v - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, currentQ, feedback, finished]);

  const handleAnswer = async (optionId: string | null, textVal?: string) => {
    if (!currentQ || feedback) return;
    const responseMs = Math.max(0, (currentQ.time_limit_sec - timeLeft) * 1000);
    let isCorrect = false;
    let pts = 0;

    if (sessionId) {
      try {
        const res = await submitGameAnswer({
          sessionId,
          questionId: currentQ.id,
          selectedOptionId: optionId ?? null,
          submittedText: textVal ?? null,
        });
        isCorrect = Boolean(res?.is_correct);
        pts = Number(res?.points_awarded || 0);
      } catch {
        isCorrect = false;
      }
    }

    setTotalScore((prev) => prev + pts);
    setFeedback({
      correct: isCorrect,
      points: pts,
      message: isCorrect
        ? currentQ.layout_config.correctMessageTr || 'Harika! Doğru cevap ⚽'
        : currentQ.layout_config.wrongMessageTr || 'Yanlış cevap!',
    });
  };

  const handleNext = async () => {
    setFeedback(null);
    setTypedAnswer('');
    if (idx + 1 < questions.length) {
      const next = questions[idx + 1];
      setIdx(idx + 1);
      setTimeLeft(next.time_limit_sec);
    } else {
      if (sessionId) {
        await finishGameSession(sessionId).catch(() => {});
      }
      setFinished(true);
    }
  };

  if (loading) {
    return (
      <div lang="tr" className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-slate-300">
        Quiz hazırlanıyor...
      </div>
    );
  }

  if (lockedReason) {
    return (
      <div lang="tr" className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-white/15 bg-white/[0.05] p-8 backdrop-blur-xl">
          <Lock className="mx-auto h-12 w-12 text-brand-gold" />
          <h1 className="mt-4 font-display text-2xl font-black text-white">Bölüm Kilitli</h1>
          <p className="mt-2 text-sm text-slate-300">{lockedReason}</p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-neon px-5 py-3 text-sm font-black text-pitch-950"
          >
            <ArrowLeft className="h-4 w-4" />
            Ana Sayfaya Dön
          </Link>
        </div>
      </div>
    );
  }

  if (finished) {
    return (
      <div lang="tr" className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-3xl border border-brand-gold/40 bg-gradient-to-br from-[#0a1834] to-[#050b18] p-8 shadow-2xl backdrop-blur-xl">
          <Trophy className="mx-auto h-14 w-14 text-brand-gold" />
          <h1 className="mt-4 font-display text-3xl font-black text-white">Bölüm Tamamlandı!</h1>
          <p className="mt-2 text-sm text-slate-300">{titleTr}</p>
          <div className="mt-5 inline-flex items-center gap-2 rounded-2xl border border-neon/40 bg-neon/15 px-6 py-3 font-display text-2xl font-black text-neon">
            <Star className="h-6 w-6 fill-brand-gold text-brand-gold" />
            {totalScore} Puan
          </div>
          <div className="mt-7">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl bg-neon px-6 py-3 text-sm font-black text-pitch-950"
            >
              Haritaya Dön
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!currentQ) {
    return (
      <div lang="tr" className="mx-auto max-w-xl px-4 py-16 text-center text-sm text-slate-300">
        Bu bölümde henüz soru bulunmuyor.
      </div>
    );
  }

  const themeCls = THEME_BG[currentQ.layout_config.themePreset || 'crystal_navy'] || THEME_BG.crystal_navy;
  const optGrid =
    currentQ.layout_config.optionStyle === 'stack_1' ? 'grid-cols-1' : 'sm:grid-cols-2';

  return (
    <div lang="tr" className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-5 flex items-center justify-between">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Haritaya Dön
        </Link>
        <span className="font-display text-sm font-black text-white">{titleTr}</span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-gold/40 bg-brand-gold/15 px-3.5 py-1 text-xs font-black text-brand-gold">
          <Clock className="h-3.5 w-3.5" /> {timeLeft} sn
        </span>
      </div>

      <div
        className={`rounded-3xl border bg-gradient-to-br p-6 shadow-2xl backdrop-blur-xl sm:p-10 ${themeCls}`}
      >
        <div className="mb-4 flex items-center justify-between text-xs font-bold text-slate-300">
          <span>
            Soru {idx + 1} / {questions.length}
          </span>
          <span className="text-neon">Puan: {totalScore}</span>
        </div>

        {currentQ.layout_config.canvasEnabled && (currentQ.layout_config.canvasElements?.length ?? 0) > 0 && (
          <div className="mb-5">
            <CanvasStageRenderer
              elements={currentQ.layout_config.canvasElements ?? []}
              background={currentQ.layout_config.canvasBackground || 'navy_stadium'}
              backgroundImageUrl={currentQ.layout_config.backgroundUrl || ''}
            />
          </div>
        )}

        <h2 className="font-display text-xl font-black text-white sm:text-2xl">
          {currentQ.prompt_tr}
        </h2>

        {currentQ.options.length > 0 ? (
          <div className={`mt-6 grid gap-3 ${optGrid}`}>
            {currentQ.options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={Boolean(feedback)}
                onClick={() => handleAnswer(opt.id)}
                className="rounded-2xl border border-white/20 bg-white/10 px-5 py-4 text-left text-sm font-bold text-white backdrop-blur transition hover:border-neon hover:bg-neon/15 focus:outline-none focus:ring-4 focus:ring-neon/40 disabled:opacity-70"
              >
                {opt.label_tr}
              </button>
            ))}
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAnswer(null, typedAnswer);
            }}
            className="mt-6 flex gap-2"
          >
            <input
              type="text"
              value={typedAnswer}
              onChange={(e) => setTypedAnswer(e.target.value)}
              placeholder="Cevabını yaz..."
              className="flex-1 rounded-xl border border-white/20 bg-pitch-950/80 px-4 py-3 text-sm text-white"
            />
            <button
              type="submit"
              disabled={Boolean(feedback)}
              className="rounded-xl bg-neon px-5 py-3 text-sm font-black text-pitch-950"
            >
              Gönder
            </button>
          </form>
        )}

        {feedback && (
          <div
            className={`mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${
              feedback.correct
                ? 'border-neon/50 bg-neon/15 text-neon'
                : 'border-brand-red/50 bg-brand-red/15 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2 text-sm font-black">
              {feedback.correct ? <CheckCircle2 className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
              <span>{feedback.message}</span>
            </div>
            <button
              type="button"
              onClick={handleNext}
              className="rounded-xl bg-white px-4 py-2 text-xs font-black text-pitch-950"
            >
              {idx + 1 < questions.length ? 'Sonraki Soru →' : 'Sonucu Gör'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
