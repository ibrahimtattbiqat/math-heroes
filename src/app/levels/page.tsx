'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Gift,
  Lock,
  Play,
  Star,
  Unlock,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { TopicIcon } from '@/components/TopicIcon';
import { formatDigits } from '@/lib/digits';
import { LEVEL_TIERS, TOTAL_GAME_LEVELS, isTreasureLevel } from '@/lib/rewards';
import { TOPICS } from '@/lib/topics';
import { TopicId } from '@/lib/types';

function LevelsContent() {
  const searchParams = useSearchParams();
  const rawTopic = (searchParams.get('topic') || 'write_1_100') as TopicId;
  const topicId: TopicId = TOPICS[rawTopic] ? rawTopic : 'write_1_100';
  const topic = TOPICS[topicId];

  const { lang, digits, progress, unlockAllLevelsUpTo, relockLevels } = useApp();
  const [showParentUnlock, setShowParentUnlock] = useState(false);

  const lp = progress.topicLevels[topicId] ?? { highestUnlocked: 1, stars: {} };
  const totalStars = Object.values(lp.stars).reduce((a, b) => a + b, 0);
  const clearedCount = Object.keys(lp.stars).length;
  const maxClearedLevel = Object.entries(lp.stars)
    .filter(([, s]) => (s ?? 0) > 0)
    .map(([k]) => Number(k))
    .reduce((m, n) => (n > m ? n : m), 0);
  const naturalUnlocked = Math.min(TOTAL_GAME_LEVELS, Math.max(1, maxClearedLevel + 1));
  const isManuallyUnlocked = lp.highestUnlocked > naturalUnlocked;

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      {/* Header Banner */}
      <div className={`relative overflow-hidden rounded-[28px] bg-gradient-to-br ${topic.color} p-4 sm:p-6 text-white shadow-card`}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              aria-label={lang === 'ar' ? 'رجوع' : 'Back'}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm text-white active:scale-95"
            >
              {lang === 'ar' ? <ArrowRight className="h-5 w-5" /> : <ArrowLeft className="h-5 w-5" />}
            </Link>
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-white/90">
                <TopicIcon name={topic.icon} className="h-3.5 w-3.5" />
                <span>{lang === 'ar' ? 'خريطة الـ 50 مستوى' : '50-Level Game Map'}</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black leading-tight mt-0.5">
                {topic.name[lang]}
              </h1>
            </div>
          </div>

          <div className="shrink-0 rounded-2xl bg-white/20 px-3 py-1.5 text-center backdrop-blur-sm">
            <div className="text-sm font-black inline-flex items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-sunny-300 text-sunny-300" />
              {formatDigits(totalStars, digits)}/{formatDigits(TOTAL_GAME_LEVELS * 3, digits)}
            </div>
            <div className="text-[10px] font-bold text-white/85">
              {formatDigits(clearedCount, digits)}/{formatDigits(TOTAL_GAME_LEVELS, digits)}
            </div>
          </div>
        </div>

        {/* Play current level quick button */}
        <div className="mt-4 flex items-center gap-2">
          <Link
            href={`/practice?topic=${topicId}&level=${lp.highestUnlocked}&autostart=1`}
            className="btn-sunny px-5 py-2.5 text-sm flex-1 sm:flex-none"
          >
            <Play className="h-4 w-4 fill-slate-900" />
            <span>
              {lang === 'ar'
                ? `العب المستوى ${formatDigits(lp.highestUnlocked, digits)}`
                : `Play Level ${lp.highestUnlocked}`}
            </span>
          </Link>
          <Link
            href={`/practice?topic=${topicId}`}
            className="btn-chunky bg-white/15 hover:bg-white/25 border border-white/30 text-white px-4 py-2.5 text-xs sm:text-sm"
          >
            {lang === 'ar' ? 'تدريب حر' : 'Free Play'}
          </Link>
        </div>
      </div>

      {/* 5 Tiers x 10 Levels = 50 Game Levels! */}
      <div className="space-y-4">
        {LEVEL_TIERS.map((tier) => {
          const levels = Array.from(
            { length: tier.to - tier.from + 1 },
            (_, i) => tier.from + i
          );
          return (
            <section key={tier.id} className="math-card p-3.5 sm:p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xl">{tier.emoji}</span>
                  <div>
                    <h2 className="text-sm sm:text-base font-black text-slate-900">
                      {tier.title[lang]}
                    </h2>
                    <p className="text-[11px] font-bold text-slate-400">
                      {lang === 'ar'
                        ? `المستويات ${formatDigits(tier.from, digits)} – ${formatDigits(tier.to, digits)}`
                        : `Levels ${tier.from} – ${tier.to}`}
                    </p>
                  </div>
                </div>
                <div className={`h-2 w-16 rounded-full bg-gradient-to-l ${tier.gradient} opacity-80`} />
              </div>

              <div className="grid grid-cols-5 gap-2">
                {levels.map((lvl) => {
                  const unlocked = lvl <= lp.highestUnlocked;
                  const earnedStars = lp.stars[lvl] ?? 0;
                  const isCurrent = lvl === lp.highestUnlocked;
                  const treasure = isTreasureLevel(lvl);

                  const tileContent = (
                    <div
                      className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-b-4 py-2.5 px-1 transition-all ${
                        !unlocked
                          ? 'bg-slate-100 border-slate-200 text-slate-400 opacity-75'
                          : earnedStars === 3
                          ? 'bg-sunny-50 border-sunny-400 border-b-sunny-500 text-slate-900 shadow-sm'
                          : earnedStars > 0
                          ? 'bg-mint-50 border-mint-300 border-b-mint-500 text-slate-900'
                          : isCurrent
                          ? `bg-gradient-to-br ${tier.gradient} border-white border-b-brand-700 text-white shadow-md ring-2 ring-brand-300`
                          : 'bg-white border-slate-200 border-b-slate-300 text-slate-800'
                      }`}
                    >
                      {treasure && (
                        <Gift
                          className={`absolute -top-2 -end-1 h-4 w-4 ${
                            unlocked ? 'text-coral-500 fill-sunny-300' : 'text-slate-400'
                          }`}
                        />
                      )}

                      {!unlocked ? (
                        <Lock className="h-4 w-4 mb-0.5" />
                      ) : (
                        <span className="text-base sm:text-lg font-black leading-none">
                          {formatDigits(lvl, digits)}
                        </span>
                      )}

                      {/* Mini stars row */}
                      <div className="mt-1 flex items-center gap-0.5 h-3">
                        {unlocked &&
                          [1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`h-2.5 w-2.5 ${
                                s <= earnedStars
                                  ? 'fill-sunny-400 text-sunny-500'
                                  : isCurrent
                                  ? 'text-white/50'
                                  : 'text-slate-200'
                              }`}
                            />
                          ))}
                      </div>
                    </div>
                  );

                  if (!unlocked) {
                    return <div key={lvl}>{tileContent}</div>;
                  }

                  return (
                    <Link
                      key={lvl}
                      href={`/practice?topic=${topicId}&level=${lvl}&autostart=1`}
                      className="block active:scale-95 transition-transform"
                    >
                      {tileContent}
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      {/* Parent helper to unlock OR re-lock all 50 levels (preserves earned stars!) */}
      <div className="flex justify-center pt-1 pb-2">
        {showParentUnlock ? (
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-brand-50 border border-brand-200 px-3 py-2 text-xs font-bold">
            <span className="text-brand-800">
              {isManuallyUnlocked
                ? lang === 'ar'
                  ? 'إعادة قفل المستويات غير المكتملة؟ (النجوم محفوظة)'
                  : 'Re-lock unplayed levels? (Stars stay safe)'
                : lang === 'ar'
                ? 'فتح كل الـ 50 مستوى لهذا العالم؟'
                : 'Unlock all 50 levels?'}
            </span>
            <button
              type="button"
              onClick={() => {
                if (isManuallyUnlocked) {
                  relockLevels(topicId);
                } else {
                  unlockAllLevelsUpTo(topicId, TOTAL_GAME_LEVELS);
                }
                setShowParentUnlock(false);
              }}
              className={`rounded-xl px-3 py-1 text-white font-extrabold ${
                isManuallyUnlocked ? 'bg-slate-700' : 'bg-brand-600'
              }`}
            >
              {lang === 'ar' ? 'نعم' : 'Yes'}
            </button>
            <button
              type="button"
              onClick={() => setShowParentUnlock(false)}
              className="rounded-xl bg-white border border-slate-200 px-2.5 py-1 text-slate-600 font-extrabold"
            >
              {lang === 'ar' ? 'إلغاء' : 'No'}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowParentUnlock(true)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-brand-600 transition"
          >
            {isManuallyUnlocked ? (
              <>
                <Lock className="h-3.5 w-3.5" />
                {lang === 'ar'
                  ? 'إعادة قفل المستويات غير المكتملة (لولي الأمر)'
                  : 'Re-lock unplayed levels (Parent)'}
              </>
            ) : (
              <>
                <Unlock className="h-3.5 w-3.5" />
                {lang === 'ar' ? 'فتح كل المستويات (لولي الأمر)' : 'Unlock all levels (Parent)'}
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

export default function LevelsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-16 text-center font-bold text-slate-500">Loading...</div>
      }
    >
      <LevelsContent />
    </Suspense>
  );
}
