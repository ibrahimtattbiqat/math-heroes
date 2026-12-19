'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  ChevronUp,
  Coins,
  Flame,
  Play,
  Shuffle,
  Star,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { PwaInstallBanner } from '@/components/PwaInstallBanner';
import { TopicIcon } from '@/components/TopicIcon';
import { getFirstName } from '@/lib/audio';
import { formatDigits } from '@/lib/digits';
import { TOTAL_GAME_LEVELS, getAvatarById } from '@/lib/rewards';
import { GAME_WORLD_IDS, TOPICS } from '@/lib/topics';
import { TopicId } from '@/lib/types';

const MAIN_WORLDS: TopicId[] = [
  'write_1_100',
  'english_words',
  'count_objects',
  'addition',
  'subtraction',
  'number_to_words',
];

function SimpleWorldCard({
  topicId,
  lang,
  digits,
  cleared,
  worldStars,
}: {
  topicId: TopicId;
  lang: 'ar' | 'en';
  digits: 'western' | 'arabic';
  cleared: number;
  worldStars: number;
}) {
  const topic = TOPICS[topicId];
  const pct = Math.min(100, Math.round((cleared / TOTAL_GAME_LEVELS) * 100));

  return (
    <Link
      href={`/levels?topic=${topicId}`}
      className="flex flex-col justify-between rounded-3xl bg-white p-4 border-2 border-b-4 border-slate-100 border-b-slate-200/90 shadow-sm active:scale-[0.97] transition-transform duration-75 select-none"
    >
      <div className="flex items-center justify-between gap-2">
        <div
          className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${topic.color} text-white shadow-sm`}
        >
          <TopicIcon name={topic.icon} className="h-6 w-6" />
        </div>
        {worldStars > 0 && (
          <span className="inline-flex items-center gap-0.5 rounded-full bg-sunny-50 px-2 py-0.5 text-[11px] font-extrabold text-sunny-700">
            <Star className="h-3 w-3 fill-sunny-400 text-sunny-500" />
            {formatDigits(worldStars, digits)}
          </span>
        )}
      </div>

      <h3 className="mt-3 text-sm sm:text-base font-black text-slate-900 leading-snug">
        {topic.shortName[lang] === '1–100'
          ? lang === 'ar'
            ? 'الأرقام 1–100'
            : 'Numbers 1–100'
          : topic.shortName[lang] === 'EN Words'
          ? lang === 'ar'
            ? 'بالإنجليزية 1–100'
            : 'English Words'
          : topic.name[lang]}
      </h3>

      <div className="mt-2.5 space-y-1">
        <div className="flex items-center justify-between text-[10px] font-extrabold text-slate-400">
          <span>
            {formatDigits(cleared, digits)}/{formatDigits(TOTAL_GAME_LEVELS, digits)}
          </span>
          <span className="text-brand-600">{lang === 'ar' ? 'العب ←' : 'Play →'}</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full bg-gradient-to-l ${topic.color} transition-all duration-500`}
            style={{ width: `${Math.max(cleared > 0 ? 6 : 0, pct)}%` }}
          />
        </div>
      </div>
    </Link>
  );
}

export default function HomePage() {
  const { lang, digits, progress } = useApp();
  const [showMore, setShowMore] = useState(false);

  const firstName = getFirstName(progress.preferences.childName, lang);
  const avatar = getAvatarById(progress.preferences.activeAvatar);

  const lastTopic = progress.sessions[0]?.topic ?? 'write_1_100';
  const resumeTopic = TOPICS[lastTopic] ? lastTopic : 'write_1_100';
  const resumeLevel = progress.topicLevels[resumeTopic]?.highestUnlocked ?? 1;

  const moreWorlds = GAME_WORLD_IDS.filter((id) => !MAIN_WORLDS.includes(id));

  const getStats = (topicId: TopicId) => {
    const lp = progress.topicLevels[topicId];
    return {
      cleared: lp ? Object.keys(lp.stars).length : 0,
      worldStars: lp ? Object.values(lp.stars).reduce((a, b) => a + b, 0) : 0,
    };
  };

  return (
    <div className="w-full max-w-2xl mx-auto space-y-4">
      <PwaInstallBanner />

      {/* Simple, Calm & Joyful Hero */}
      <section className="rounded-[28px] bg-gradient-to-br from-brand-600 via-brand-500 to-berry-500 p-4 sm:p-6 text-white shadow-card space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/progress"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-3xl border-2 border-white/30 active:scale-95 transition-transform"
            >
              {avatar.emoji}
            </Link>
            <div>
              <h1 className="text-xl sm:text-2xl font-black leading-tight">
                {lang === 'ar'
                  ? firstName
                    ? `أهلاً يا ${firstName}!`
                    : 'أهلاً يا بطل!'
                  : firstName
                  ? `Hi, ${firstName}!`
                  : 'Hi, Hero!'}
              </h1>
              <div className="mt-1 flex items-center gap-3 text-xs font-extrabold text-white/90">
                <span className="inline-flex items-center gap-1">
                  <Star className="h-3.5 w-3.5 fill-sunny-300 text-sunny-300" />
                  {formatDigits(progress.stars, digits)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Coins className="h-3.5 w-3.5 text-sunny-300" />
                  {formatDigits(progress.coins, digits)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Flame className="h-3.5 w-3.5 fill-sunny-300 text-sunny-300" />
                  {formatDigits(progress.streakDays, digits)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <Link
            href={`/practice?topic=${resumeTopic}&level=${resumeLevel}&autostart=1`}
            className="btn-sunny h-13 py-3 text-sm sm:text-base"
          >
            <Play className="h-4 w-4 fill-slate-900" />
            <span>
              {lang === 'ar'
                ? `العب مستوى ${formatDigits(resumeLevel, digits)}`
                : `Level ${resumeLevel}`}
            </span>
          </Link>

          <Link
            href="/levels?topic=mixed"
            className="btn-chunky bg-white/15 hover:bg-white/25 text-white border border-white/30 border-b-4 border-b-white/20 h-13 py-3 text-sm sm:text-base"
          >
            <Shuffle className="h-4 w-4" />
            <span>{lang === 'ar' ? 'تحدي عشوائي' : 'Random Mix'}</span>
          </Link>
        </div>
      </section>

      {/* Main 6 Worlds — Big, Clear & Zero Clutter */}
      <section className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {MAIN_WORLDS.map((tid) => {
          const s = getStats(tid);
          return (
            <SimpleWorldCard
              key={tid}
              topicId={tid}
              lang={lang}
              digits={digits}
              cleared={s.cleared}
              worldStars={s.worldStars}
            />
          );
        })}
      </section>

      {/* Expandable More Worlds */}
      <section className="space-y-3">
        <button
          type="button"
          onClick={() => setShowMore((v) => !v)}
          className="btn-soft w-full h-12 text-sm text-slate-700"
        >
          <span>
            {lang === 'ar'
              ? showMore
                ? 'إخفاء العوالم الإضافية'
                : `عوالم أكثر (${formatDigits(moreWorlds.length, digits)})`
              : showMore
              ? 'Hide more worlds'
              : `More worlds (${moreWorlds.length})`}
          </span>
          {showMore ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {showMore && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 animate-pop-in">
            {moreWorlds.map((tid) => {
              const s = getStats(tid);
              return (
                <SimpleWorldCard
                  key={tid}
                  topicId={tid}
                  lang={lang}
                  digits={digits}
                  cleared={s.cleared}
                  worldStars={s.worldStars}
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
