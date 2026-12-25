import React, { useEffect, useState } from 'react';
import { Check, Crown, ShieldCheck } from 'lucide-react';
import { useI18n } from '@/i18n/I18nContext';
import { useAuth } from '@/features/auth/AuthContext';
import { fetchActiveVipPlans } from '@/services/vipService';
import type { VipPlan } from '@/types/database';

export function VipPage() {
  const { locale, t } = useI18n();
  const { isVip, activeSubscription, isConfigured } = useAuth();
  const [plans, setPlans] = useState<VipPlan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isConfigured) {
      setLoading(false);
      return;
    }
    fetchActiveVipPlans()
      .then(setPlans)
      .catch(() => setPlans([]))
      .finally(() => setLoading(false));
  }, [isConfigured]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="rounded-3xl border border-brand-gold/30 bg-gradient-to-br from-pitch-900 via-pitch-800 to-pitch-950 p-8 sm:p-12">
        <div className="inline-flex items-center gap-2 rounded-full bg-brand-gold/15 px-3.5 py-1 text-xs font-extrabold text-brand-gold ring-1 ring-brand-gold/40">
          <Crown className="h-4 w-4" />
          {isVip ? t.vip.activeBadge : t.vip.vipTier}
        </div>
        <h1 className="mt-4 font-display text-3xl font-black text-white sm:text-5xl">{t.vip.title}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">{t.vip.subtitle}</p>
        {isVip && activeSubscription && (
          <p className="mt-4 text-xs font-bold text-brand-gold">
            Active until: {new Date(activeSubscription.expires_at).toLocaleDateString()}
          </p>
        )}
        <p className="mt-5 flex items-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="h-4 w-4 text-neon" />
          {t.vip.fairPlayGuarantee}
        </p>
      </div>

      <section className="mt-10 grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-pitch-900 p-6">
          <h2 className="font-display text-xl font-bold text-white">{t.vip.freeTier}</h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
            <li className="flex items-center gap-2"><Check className="h-4 w-4 text-neon" /> Public Levels & Free Video Challenges</li>
            <li className="flex items-center gap-2"><Check className="h-4 w-4 text-neon" /> XP, Achievements & Official Leaderboards</li>
            <li className="flex items-center gap-2"><Check className="h-4 w-4 text-neon" /> Personal Game History & Standard Daily Rewards</li>
          </ul>
        </div>
        <div className="rounded-2xl border border-brand-gold/40 bg-pitch-900 p-6 shadow-gold">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold text-brand-gold">
            <Crown className="h-5 w-5" /> {t.vip.vipTier}
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-200">
            <li className="flex items-center gap-2"><Check className="h-4 w-4 text-brand-gold" /> Exclusive VIP Levels, Premium Challenges & Tournaments</li>
            <li className="flex items-center gap-2"><Check className="h-4 w-4 text-brand-gold" /> VIP Profile Badge, Custom Themes & Advanced Analytics</li>
            <li className="flex items-center gap-2"><Check className="h-4 w-4 text-brand-gold" /> Ad-Free Experience & Exclusive VIP Achievements</li>
          </ul>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="font-display text-2xl font-bold text-white">{t.vip.plansTitle}</h2>
        {loading ? (
          <p className="mt-4 text-sm text-slate-400">Loading plans...</p>
        ) : plans.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-white/10 bg-pitch-900 p-6 text-sm text-slate-400">
            {t.vip.noPlansYet}
          </div>
        ) : (
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className={`rounded-2xl border p-6 ${
                  plan.is_featured ? 'border-brand-gold bg-pitch-800 shadow-gold' : 'border-white/10 bg-pitch-900'
                }`}
              >
                <h3 className="font-display text-lg font-extrabold text-white">
                  {locale === 'tr' ? plan.name_tr : plan.name_en}
                </h3>
                <p className="mt-2 text-xs text-slate-400">
                  {locale === 'tr' ? plan.description_tr : plan.description_en}
                </p>
                <p className="mt-5 text-xl font-black text-brand-gold">
                  {plan.price_amount > 0 ? `${plan.price_amount.toLocaleString()} ${plan.currency}` : t.vip.priceNotSet}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
