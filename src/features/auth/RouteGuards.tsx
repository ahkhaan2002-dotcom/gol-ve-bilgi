import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { useI18n } from '@/i18n/I18nContext';

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-8 text-center text-slate-400">Loading...</div>;
  if (!user) return <Navigate to="/auth" replace />;
  return <>{children}</>;
}

export function RequireStaff({ children }: { children: React.ReactNode }) {
  const { user, isStaff, loading } = useAuth();
  const { t } = useI18n();
  if (loading) return <div className="p-8 text-center text-slate-400">Loading...</div>;
  if (!user) return <Navigate to="/auth" replace />;
  if (!isStaff) {
    return (
      <div className="mx-auto my-16 max-w-lg rounded-2xl border border-brand-red/40 bg-pitch-900 p-8 text-center">
        <h2 className="text-xl font-bold text-white">{t.studio.title}</h2>
        <p className="mt-3 text-sm text-slate-300">{t.studio.accessDenied}</p>
      </div>
    );
  }
  return <>{children}</>;
}
