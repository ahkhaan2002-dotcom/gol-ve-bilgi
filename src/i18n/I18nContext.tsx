import React, { createContext, useContext, useEffect, useState } from 'react';
import type { LocaleCode } from '@/types/database';
import { tr, type TranslationSchema } from './translations/tr';
import { en } from './translations/en';

const DICTIONARIES: Record<LocaleCode, TranslationSchema> = { tr, en };
const STORAGE_KEY = 'gvb_locale';

interface I18nContextValue {
  locale: LocaleCode;
  setLocale: (next: LocaleCode) => void;
  t: TranslationSchema;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function getInitialLocale(): LocaleCode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'tr' || saved === 'en') return saved;
  } catch {
    // Storage unavailable
  }
  const envDefault = import.meta.env.VITE_DEFAULT_LOCALE;
  return envDefault === 'en' ? 'en' : 'tr';
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleCode>(getInitialLocale);

  const setLocale = (next: LocaleCode) => {
    setLocaleState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage failure
    }
    document.documentElement.lang = next;
  };

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <I18nContext.Provider value={{ locale, setLocale, t: DICTIONARIES[locale] }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
