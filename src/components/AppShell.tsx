'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Coins,
  FileDown,
  Flame,
  Home,
  PenTool,
  PlayCircle,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { formatDigits } from '@/lib/digits';
import { useApp } from './AppProvider';

function normalizePath(p: string) {
  return p.replace(/\/+$/, '') || '/';
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const current = normalizePath(pathname);
  const {
    lang,
    digits,
    sound,
    progress,
    isOnline,
    updatePreferences,
    activeBadgeToast,
    dismissBadgeToast,
    focusMode,
  } = useApp();

  const navItems = [
    { href: '/', icon: Home, label: { ar: 'الرئيسية', en: 'Home' } },
    { href: '/practice', icon: PlayCircle, label: { ar: 'تدريب', en: 'Practice' } },
    { href: '/trace', icon: PenTool, label: { ar: 'كتابة', en: 'Trace' } },
    { href: '/worksheet', icon: FileDown, label: { ar: 'PDF', en: 'PDF' } },
    { href: '/progress', icon: Trophy, label: { ar: 'إنجازاتي', en: 'Progress' } },
  ];

  const isActive = (href: string) => {
    const clean = normalizePath(href);
    if (clean === '/') return current === '/' || current === '';
    return current === clean || current.endsWith(clean);
  };

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Global Header (HIDDEN in Focus Mode so child focuses 100% on the question!) */}
      {!focusMode && (
      <header className="no-print sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-md pt-safe">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 pb-2.5 sm:px-5 sm:py-3">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-berry-500 text-white shadow-sm font-black text-lg">
              ∑
            </div>
            <div className="leading-tight">
              <div className="text-sm sm:text-base font-extrabold text-slate-900">
                {lang === 'ar' ? 'أبطال الرياضيات' : 'Math Heroes'}
              </div>
              <div className="hidden sm:block text-[11px] font-semibold text-slate-500">
                {lang === 'ar' ? 'من 6 إلى 15 سنة • بدون إنترنت' : 'Ages 6–15 • Offline Ready'}
              </div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1 rounded-2xl bg-slate-100/80 p-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-bold transition-all ${
                    active
                      ? 'bg-white text-brand-700 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label[lang]}</span>
                </Link>
              );
            })}
          </nav>

          {/* Compact Right Stats & Quick Toggles */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {!isOnline && (
              <span
                title={lang === 'ar' ? 'يعمل بدون إنترنت' : 'Offline Mode'}
                className="inline-flex items-center gap-1 rounded-full bg-sunny-100 px-2 py-1 text-[11px] font-extrabold text-sunny-600"
              >
                <WifiOff className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{lang === 'ar' ? 'أوفلاين' : 'Offline'}</span>
              </span>
            )}

            {/* Streak, Stars & Coins Pill */}
            <div className="flex items-center gap-1.5 sm:gap-2 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-extrabold">
              <span className="hidden sm:inline-flex items-center gap-0.5 text-coral-600">
                <Flame className="h-3.5 w-3.5 fill-coral-500 text-coral-500" />
                {formatDigits(progress.streakDays, digits)}
              </span>
              <span className="inline-flex items-center gap-0.5 text-sunny-600">
                <Star className="h-3.5 w-3.5 fill-sunny-400 text-sunny-500" />
                {formatDigits(progress.stars, digits)}
              </span>
              <span className="inline-flex items-center gap-0.5 text-amber-600">
                <Coins className="h-3.5 w-3.5 text-sunny-500" />
                {formatDigits(progress.coins, digits)}
              </span>
            </div>

            {/* Digit Style Toggle (123 / ١٢٣) */}
            <button
              type="button"
              onClick={() =>
                updatePreferences({ digits: digits === 'western' ? 'arabic' : 'western' })
              }
              title={lang === 'ar' ? 'تغيير شكل الأرقام' : 'Toggle digit style'}
              className="flex h-8 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-xs font-extrabold text-slate-700 hover:bg-slate-50 active:scale-95 transition"
            >
              {digits === 'western' ? '١٢٣' : '123'}
            </button>

            {/* Language Toggle */}
            <button
              type="button"
              onClick={() => updatePreferences({ lang: lang === 'ar' ? 'en' : 'ar' })}
              title={lang === 'ar' ? 'Switch to English' : 'التبديل للعربية'}
              className="flex h-8 px-2.5 items-center justify-center rounded-xl border border-brand-200 bg-brand-50 text-xs font-extrabold text-brand-700 hover:bg-brand-100 active:scale-95 transition"
            >
              {lang === 'ar' ? 'EN' : 'ع'}
            </button>

            {/* Sound Toggle */}
            <button
              type="button"
              onClick={() => updatePreferences({ sound: !sound })}
              aria-label={lang === 'ar' ? 'الصوت' : 'Sound'}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 active:scale-95 transition"
            >
              {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-slate-400" />}
            </button>
          </div>
        </div>
      </header>
      )}

      {/* Main Content */}
      <main
        className={`mx-auto w-full flex-1 ${
          focusMode
            ? 'max-w-xl px-2.5 sm:px-5 pt-safe pb-safe flex flex-col justify-start sm:justify-center'
            : 'max-w-5xl px-3 sm:px-5 pt-2.5 sm:pt-5 main-bottom-space md:pb-12'
        }`}
      >
        {children}
      </main>

      {/* Badge Unlocked Celebration Toast */}
      {activeBadgeToast && (
        <div className="no-print fixed top-16 left-1/2 z-50 w-[92%] max-w-sm -translate-x-1/2 animate-pop-in">
          <div className="flex items-center gap-3 rounded-3xl border-2 border-sunny-300 bg-white p-3.5 shadow-xl">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sunny-100 text-2xl animate-wiggle">
              {activeBadgeToast.emoji}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-extrabold uppercase tracking-wide text-sunny-600">
                {lang === 'ar' ? '🎉 وسام جديد!' : '🎉 New Badge!'}
              </div>
              <div className="text-sm font-extrabold text-slate-900">
                {activeBadgeToast.title[lang]}
              </div>
              <div className="text-xs text-slate-500">{activeBadgeToast.description[lang]}</div>
            </div>
            <button
              type="button"
              onClick={dismissBadgeToast}
              className="rounded-xl p-1 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* App-Like Mobile Bottom Navigation Bar (HIDDEN in Focus Mode!) */}
      {!focusMode && (
      <nav className="no-print fixed bottom-0 left-0 right-0 z-40 md:hidden border-t border-slate-200/80 bg-white/95 backdrop-blur-lg pb-safe">
        <div className="mx-auto grid max-w-md grid-cols-5 px-1 pt-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 transition-all active:scale-95 ${
                  active ? 'text-brand-600' : 'text-slate-500'
                }`}
              >
                <div
                  className={`flex h-8 w-12 items-center justify-center rounded-2xl transition-all ${
                    active ? 'bg-brand-100 text-brand-700' : ''
                  }`}
                >
                  <Icon className={`h-5 w-5 ${active ? 'stroke-[2.5]' : 'stroke-2'}`} />
                </div>
                <span className={`text-[11px] leading-none ${active ? 'font-extrabold' : 'font-semibold'}`}>
                  {item.label[lang]}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
      )}
    </div>
  );
}
