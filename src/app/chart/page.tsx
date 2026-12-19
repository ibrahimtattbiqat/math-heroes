'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Eye, HelpCircle, Volume2 } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { CelebrationOverlay } from '@/components/CelebrationOverlay';
import {
  getFirstName,
  pickCheerPhrase,
  playCorrectSound,
  playTapSound,
  playWrongSound,
  speakPronunciation,
} from '@/lib/audio';
import { formatDigits } from '@/lib/digits';
import { numberToArabicWords, numberToEnglishWords } from '@/lib/number-words';

type ChartMode = 'explore' | 'mystery';

export default function ChartPage() {
  const { lang, digits, sound, progress } = useApp();
  const [mode, setMode] = useState<ChartMode>('explore');
  const [selected, setSelected] = useState<number>(1);
  const [highlightStep, setHighlightStep] = useState<number>(0); // 0=none, 2/5/10 skip highlight!
  const [mysteryNum, setMysteryNum] = useState<number>(() => Math.floor(Math.random() * 100) + 1);
  const [mysteryFeedback, setMysteryFeedback] = useState<'none' | 'right' | 'wrong'>('none');
  const [cheerKey, setCheerKey] = useState(0);
  const [cheerPhrase, setCheerPhrase] = useState('');

  const customUrls = (progress.customVoices ?? []).map((v) => v.dataUrl);
  const firstName = getFirstName(progress.preferences.childName, lang);

  const pickNextMystery = () => {
    setMysteryNum(Math.floor(Math.random() * 100) + 1);
    setMysteryFeedback('none');
  };

  const handleCellTap = (n: number) => {
    if (mode === 'explore') {
      playTapSound(sound);
      setSelected(n);
      speakPronunciation(numberToEnglishWords(n), 'en');
      return;
    }

    if (n === mysteryNum) {
      setMysteryFeedback('right');
      const phrase = pickCheerPhrase(lang, progress.preferences.childName);
      setCheerPhrase(phrase);
      setCheerKey((k) => k + 1);
      playCorrectSound(sound, 2, lang, phrase, customUrls);
      window.setTimeout(pickNextMystery, 1200);
    } else {
      setMysteryFeedback('wrong');
      playWrongSound(sound);
    }
  };

  const enWord = numberToEnglishWords(selected);
  const arWord = numberToArabicWords(selected);

  return (
    <div className="w-full max-w-2xl mx-auto space-y-3.5">
      <CelebrationOverlay triggerKey={cheerKey} phrase={cheerPhrase} lang={lang} />

      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            aria-label={lang === 'ar' ? 'رجوع' : 'Back'}
            className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white border border-slate-200 text-slate-700 shadow-sm active:scale-95"
          >
            {lang === 'ar' ? <ArrowRight className="h-5 w-5" /> : <ArrowLeft className="h-5 w-5" />}
          </Link>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-slate-900">
              {lang === 'ar' ? 'لوحة الـ 100 التفاعلية' : 'Interactive 100-Chart'}
            </h1>
            <p className="text-[11px] font-semibold text-slate-500">
              {lang === 'ar'
                ? 'اضغط أي رقم لسماعه وقراءته بالعربي والإنجليزي!'
                : 'Tap any number to hear it & see its spelling!'}
            </p>
          </div>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white p-1.5 border border-slate-100 shadow-sm">
        <button
          type="button"
          onClick={() => {
            setMode('explore');
            setMysteryFeedback('none');
          }}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs sm:text-sm font-extrabold transition ${
            mode === 'explore' ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600'
          }`}
        >
          <Eye className="h-4 w-4" />
          {lang === 'ar' ? 'استكشف 1–100' : 'Explore 1–100'}
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('mystery');
            pickNextMystery();
          }}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs sm:text-sm font-extrabold transition ${
            mode === 'mystery' ? 'bg-coral-500 text-white shadow-sm' : 'text-slate-600'
          }`}
        >
          <HelpCircle className="h-4 w-4" />
          {lang === 'ar' ? 'الرقم المستخبي!' : 'Mystery Number!'}
        </button>
      </div>

      {/* Explore Card / Mystery Clue Banner */}
      {mode === 'explore' ? (
        <div className="math-card p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-berry-500 text-white text-2xl font-black shadow-sm">
              {formatDigits(selected, digits)}
            </div>
            <div className="min-w-0">
              <div className="text-base sm:text-lg font-black text-slate-900 truncate" dir="ltr">
                {enWord}
              </div>
              <div className="text-xs sm:text-sm font-bold text-slate-500 truncate">{arWord}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => speakPronunciation(enWord, 'en')}
            className="btn-primary h-11 px-4 text-xs shrink-0"
          >
            <Volume2 className="h-4 w-4" />
            <span>{lang === 'ar' ? 'انطق' : 'Hear'}</span>
          </button>
        </div>
      ) : (
        <div
          className={`rounded-3xl border-2 p-3.5 text-center transition ${
            mysteryFeedback === 'right'
              ? 'bg-mint-50 border-mint-300'
              : mysteryFeedback === 'wrong'
              ? 'bg-coral-50 border-coral-300'
              : 'bg-sunny-50 border-sunny-300'
          }`}
        >
          <p className="text-sm sm:text-base font-black text-slate-900">
            {mysteryFeedback === 'right'
              ? lang === 'ar'
                ? `🎉 برافو يا ${firstName}! لقيته!`
                : `🎉 Found it, ${firstName}!`
              : mysteryFeedback === 'wrong'
              ? lang === 'ar'
                ? 'جرّب تاني! عدّ الصفوف والأعمدة 👇'
                : 'Try again! Count the rows & columns 👇'
              : lang === 'ar'
              ? `أين الرقم المستخبي «؟» يا ${firstName}؟ اضغط عليه!`
              : `Where is the hidden number "?", ${firstName}? Tap it!`}
          </p>
          <div className="mt-1 text-xs font-bold text-slate-600">
            {lang === 'ar'
              ? `تلميح: بين ${mysteryNum - 1} و ${mysteryNum + 1}`
              : `Hint: between ${mysteryNum - 1} and ${mysteryNum + 1}`}
          </div>
        </div>
      )}

      {/* Skip-count highlight chips (only in explore mode) */}
      {mode === 'explore' && (
        <div className="flex items-center justify-center gap-1.5 flex-wrap">
          {[
            { step: 0, label: lang === 'ar' ? 'الكل' : 'All' },
            { step: 2, label: lang === 'ar' ? 'العد بـ 2' : 'Skip ×2' },
            { step: 5, label: lang === 'ar' ? 'العد بـ 5' : 'Skip ×5' },
            { step: 10, label: lang === 'ar' ? 'العد بـ 10' : 'Skip ×10' },
          ].map((opt) => (
            <button
              key={opt.step}
              type="button"
              onClick={() => setHighlightStep(opt.step)}
              className={`rounded-full px-3 py-1 text-xs font-extrabold border-2 transition ${
                highlightStep === opt.step
                  ? 'bg-sunny-400 border-sunny-500 text-slate-900'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {/* Full Crisp 10x10 Grid */}
      <div dir="ltr" className="math-card p-2 sm:p-3">
        <div className="grid grid-cols-10 gap-1">
          {Array.from({ length: 100 }, (_, i) => i + 1).map((n) => {
            const isHidden = mode === 'mystery' && n === mysteryNum && mysteryFeedback !== 'right';
            const isSelected = mode === 'explore' && n === selected;
            const isHighlight =
              mode === 'explore' && highlightStep > 0 && n % highlightStep === 0;
            const isRevealed = mode === 'mystery' && n === mysteryNum && mysteryFeedback === 'right';

            return (
              <button
                key={n}
                type="button"
                onClick={() => handleCellTap(n)}
                className={`aspect-square rounded-lg text-[11px] sm:text-sm font-black transition-transform duration-75 active:scale-90 flex items-center justify-center border ${
                  isSelected
                    ? 'bg-brand-600 border-brand-800 text-white shadow-sm'
                    : isRevealed
                    ? 'bg-mint-500 border-mint-600 text-white animate-pop-in'
                    : isHidden
                    ? 'bg-sunny-300 border-sunny-500 text-slate-900 animate-pulse'
                    : isHighlight
                    ? 'bg-skyfun-100 border-skyfun-300 text-skyfun-800'
                    : 'bg-slate-50 border-slate-100 text-slate-700 hover:bg-brand-50'
                }`}
              >
                {isHidden ? '?' : formatDigits(n, digits)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
