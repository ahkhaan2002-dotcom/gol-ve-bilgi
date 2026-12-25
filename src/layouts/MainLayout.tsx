import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Globe, Heart, Menu, ShieldCheck, Trophy, X } from 'lucide-react';
import { useI18n } from '@/i18n/I18nContext';
import { useAuth } from '@/features/auth/AuthContext';
import { getSiteLogoUrl, onSiteLogoUpdated } from '@/services/brandLogoService';

export function MainLayout() {
  const { locale, setLocale, t } = useI18n();
  const { user, profile, isStaff, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoUrl, setLogoUrl] = useState<string | null>(() => getSiteLogoUrl());
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    return onSiteLogoUpdated((nextUrl) => {
      setLogoUrl(nextUrl);
      setLogoFailed(false);
    });
  }, []);

  useEffect(() => {
    if (!logoUrl || logoFailed) return;
    let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = logoUrl;
  }, [logoUrl, logoFailed]);

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-3 py-2 rounded-lg text-sm font-semibold transition ${
      isActive ? 'bg-neon/15 text-neon' : 'text-slate-300 hover:bg-pitch-800 hover:text-white'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-pitch-950 text-slate-100">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-pitch-900/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            {logoUrl && !logoFailed ? (
              <img
                src={logoUrl}
                alt="GOL VE BILGI"
                onError={() => setLogoFailed(true)}
                className="h-9 w-9 rounded-xl object-contain bg-pitch-950/60 p-0.5 shadow-lg"
              />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-red to-rose-700 shadow-lg">
                <Trophy className="h-5 w-5 text-white" />
              </div>
            )}
            <div className="leading-tight">
              <span className="font-display text-lg font-extrabold tracking-tight text-white">
                GOL VE <span className="text-neon">BILGI</span>
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            <NavLink to="/" end className={navLinkClass}>{t.nav.home}</NavLink>
            <NavLink to="/destek" className={navLinkClass}>
              <span className="inline-flex items-center gap-1.5">
                <Heart className="h-4 w-4 text-brand-red" />
                {t.nav.vip}
              </span>
            </NavLink>
            {isStaff && (
              <NavLink to="/studio" className={navLinkClass}>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-neon" />
                  {t.nav.studio}
                </span>
              </NavLink>
            )}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <button
              type="button"
              onClick={() => setLocale(locale === 'tr' ? 'en' : 'tr')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-pitch-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-neon/50"
            >
              <Globe className="h-3.5 w-3.5 text-neon" />
              {locale.toUpperCase()}
            </button>

            {user ? (
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                  {profile?.display_name ?? user.email}
                </span>
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-pitch-800"
                >
                  {t.nav.logout}
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                className="rounded-lg bg-neon px-4 py-2 text-sm font-extrabold text-pitch-950 shadow-neon transition hover:bg-neon-glow"
              >
                {t.nav.login}
              </Link>
            )}
          </div>

          <button
            type="button"
            className="rounded-lg p-2 text-slate-200 md:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-white/10 bg-pitch-900 px-4 py-4 md:hidden">
            <div className="flex flex-col gap-2">
              <NavLink to="/" end className={navLinkClass} onClick={() => setMobileOpen(false)}>
                {t.nav.home}
              </NavLink>
              <NavLink to="/destek" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                <span className="inline-flex items-center gap-1.5">
                  <Heart className="h-4 w-4 text-brand-red" />
                  {t.nav.vip}
                </span>
              </NavLink>
              {isStaff && (
                <NavLink to="/studio" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                  {t.nav.studio}
                </NavLink>
              )}
              <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-3">
                <button
                  type="button"
                  onClick={() => setLocale(locale === 'tr' ? 'en' : 'tr')}
                  className="rounded-lg border border-white/10 bg-pitch-800 px-3 py-1.5 text-xs font-bold"
                >
                  {locale === 'tr' ? 'Switch to EN' : 'Türkçeye Geç'}
                </button>
                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      signOut();
                      setMobileOpen(false);
                    }}
                    className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-semibold"
                  >
                    {t.nav.logout}
                  </button>
                ) : (
                  <Link
                    to="/auth"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg bg-neon px-4 py-1.5 text-xs font-extrabold text-pitch-950"
                  >
                    {t.nav.login}
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-white/10 bg-pitch-900 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-400 sm:flex-row sm:px-6">
          <p className="font-semibold text-slate-300">
            © {new Date().getFullYear()} {t.brand.name} — {t.brand.tagline}
          </p>
          <div className="flex flex-wrap gap-4">
            <span>{t.footer.privacy}</span>
            <span>{t.footer.terms}</span>
            <span>{t.footer.cookies}</span>
            <span>{t.footer.contact}</span>
            <span>{t.footer.about}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
