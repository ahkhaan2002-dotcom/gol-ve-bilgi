import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { useI18n } from '@/i18n/I18nContext';

export function StudioPlaceholderPage() {
  const { roles } = useAuth();
  const { t } = useI18n();

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="rounded-3xl border border-neon/30 bg-pitch-900 p-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-neon/15 px-3 py-1 text-xs font-bold text-neon">
          <ShieldCheck className="h-4 w-4" />
          RBAC Verified: {roles.join(', ')}
        </div>
        <h1 className="mt-4 font-display text-3xl font-black text-white">{t.studio.title}</h1>
        <p className="mt-2 text-sm text-slate-300">{t.studio.subtitle}</p>
        <p className="mt-6 text-xs text-slate-400">
          Phase 1 RBAC route protection and database policies are active. Full Question Builder, Editorial Workflow, Campaign Manager, and VIP Management modules will be mounted here in Phase 5 &amp; Phase 7.
        </p>
      </div>
    </div>
  );
}
