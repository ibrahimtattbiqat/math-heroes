'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Coins,
  FileDown,
  Flame,
  PenTool,
  Play,
  Shuffle,
  Star,
  Target,
  Trophy,
  WifiOff,
  Zap,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { PwaInstallBanner } from '@/components/PwaInstallBanner';
import { TopicIcon } from '@/components/TopicIcon';
import { getFirstName } from '@/lib/audio';
import { formatDigits } from '@/lib/digits';
import { TOTAL_GAME_LEVELS, getAvatarById, getTierForLevel } from '@/lib/rewards';
import { getLevelFromXp } from '@/lib/storage';
import { GAME_WORLD_IDS, TOPICS } from '@/lib/topics';
import { TopicId } from '@/lib/types';

const STARTER_WORLDS: TopicId[] = [
  'write_1_100',
  'english_words',
  'count_objects',
  'addition',
  'subtraction',
  'number_to_words',
];

function WorldCard({
  topicId,
  lang,
  digits,
  cleared,
  worldStars,
  featured = false,
}: {
  topicId: TopicId;
  lang: 'ar' | 'en';
  digits: 'western' | 'arabic';
  cleared: number;
  worldStars: number;
  featured?: boolean;
}) {
  const topic = TOPICS[topicId];
  const pct = Math.min(100, Math.round((cleared / TOTAL_GAME_LEVELS) * 100));
  const Arrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <Link
      href={`/levels?topic=${topicId}`}
      className={`group flex flex-col justify-between rounded-3xl bg-white p-3.5 sm:p-4 border-2 border-b-4 shadow-sm hover:-translate-y-0.5 transition-transform duration-75 active:scale-[0.97] select-none ${
        featured
          ? 'border-brand-200 border-b-brand-300'
          : 'border-slate-100 border-b-slate-200/90 hover:border-brand-200'
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <div
            className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${topic.color} text-white shadow-sm group-hover:scale-105 transition-transform`}
          >
            <TopicIcon name={topic.icon} className="h-5 w-5" />
          </div>
          {worldStars > 0 && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-sunny-50 border border-sunny-200 px-2 py-0.5 text-[10px] font-extrabold text-sunny-700">
              <Star className="h-3 w-3 fill-sunny-400 text-sunny-500" />
              {formatDigits(worldStars, digits)}
            </span>
          )}
        </div>

        <h3 className="mt-2.5 text-sm sm:text-[15px] font-extrabold text-slate-900 leading-snug">
          {topic.name[lang]}
        </h3>
        {featured && (
          <p className="mt-0.5 text-[11px] font-medium text-slate-500 line-clamp-2 leading-relaxed">
            {topic.description[lang]}
          </p>
        )}
      </div>

      <div className="mt-3 space-y-1">
        <div className="flex items-center justify-between text-[10px] font-extrabold text-slate-500">
          <span>
            {formatDigits(cleared, digits)}/{formatDigits(TOTAL_GAME_LEVELS, digits)}
          </span>
          <span className="text-brand-600 inline-flex items-center gap-0.5">
            {lang === 'ar' ? 'العب' : 'Play'}
            <Arrow className="h-3 w-3" />
          </span>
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
  const { lang, digits, progress, swReady } = useApp();
  const levelInfo = getLevelFromXp(progress.xp);
  const firstName = getFirstName(progress.preferences.childName);
  const avatar = getAvatarById(progress.preferences.activeAvatar);
  const dailyPct = Math.min(100, Math.round((progress.todaySolved / progress.todayGoal) * 100));

  const lastTopic = progress.sessions[0]?.topic ?? 'write_1_100';
  const resumeTopic = TOPICS[lastTopic] ? lastTopic : 'write_1_100';
  const resumeLevel = progress.topicLevels[resumeTopic]?.highestUnlocked ?? 1;

  const moreWorlds = GAME_WORLD_IDS.filter((id) => !STARTER_WORLDS.includes(id));

  const getStats = (topicId: TopicId) => {
    const lp = progress.topicLevels[topicId];
    return {
      cleared: lp ? Object.keys(lp.stars).length : 0,
      worldStars: lp ? Object.values(lp.stars).reduce((a, b) => a + b, 0) : 0,
    };
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <PwaInstallBanner />

      {/* Clean, Joyful Hero Banner */}
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-brand-600 via-brand-500 to-berry-500 p-5 sm:p-6 text-white shadow-card">
        <div className="pointer-events-none absolute -top-6 -end-6 h-24 w-24 rounded-full bg-white/10" />

        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-3 max-w-lg">
            <div className="flex items-center gap-3">
              <Link
                href="/progress"
                title={lang === 'ar' ? 'تغيير الشخصية والمكافآت' : 'Rewards & Avatar'}
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-3xl border-2 border-white/30 backdrop-blur-sm active:scale-95 transition"
              >
                {avatar.emoji}
              </Link>
              <div>
                <div className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold">
                  {getTierForLevel(levelInfo.level).emoji}{' '}
                  {lang === 'ar'
                    ? `مستوى البطل ${formatDigits(levelInfo.level, digits)}`
                    : `Hero Lv ${levelInfo.level}`}
                </div>
                <h1 className="text-xl sm:text-3xl font-black leading-tight mt-0.5">
                  {lang === 'ar'
                    ? firstName
                      ? `أهلاً يا بطل ${firstName}!`
                      : 'يلا نلعب رياضيات!'
                    : firstName
                    ? `Let's play, ${firstName}!`
                    : "Let's Play Math!"}
                </h1>
              </div>
            </div>

            <div className="flex gap-2.5">
              <Link
                href={`/practice?topic=${resumeTopic}&level=${resumeLevel}&autostart=1`}
                className="btn-sunny px-5 py-3 text-sm sm:text-base flex-1 sm:flex-none"
              >
                <Play className="h-4 w-4 fill-slate-900" />
                <span>
                  {lang === 'ar'
                    ? `أكمل مستوى ${formatDigits(resumeLevel, digits)}`
                    : `Play Level ${resumeLevel}`}
                </span>
              </Link>

              <Link
                href="/levels?topic=mixed"
                className="btn-chunky bg-white/15 hover:bg-white/25 text-white border border-white/30 border-b-4 border-b-white/20 px-4 py-3 text-sm flex-1 sm:flex-none"
              >
                <Shuffle className="h-4 w-4" />
                <span>{lang === 'ar' ? 'تحدي عشوائي' : 'Random'}</span>
              </Link>
            </div>
          </div>

          {/* Compact Stats Widget */}
          <div className="w-full sm:w-60 shrink-0 rounded-2xl bg-white/15 p-3 backdrop-blur-md border border-white/20">
            <div className="flex items-center justify-between text-[11px] font-extrabold">
              <span className="inline-flex items-center gap-1">
                <Target className="h-3.5 w-3.5 text-sunny-300" />
                {lang === 'ar' ? 'هدف اليوم' : 'Today'}
              </span>
              <span>
                {formatDigits(progress.todaySolved, digits)}/{formatDigits(progress.todayGoal, digits)}
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-sunny-300 transition-all duration-500"
                style={{ width: `${dailyPct}%` }}
              />
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-xl bg-white/15 py-1.5">
                <div className="text-sm font-black inline-flex items-center gap-0.5">
                  <Star className="h-3 w-3 text-sunny-300 fill-sunny-300" />
                  {formatDigits(progress.stars, digits)}
                </div>
                <div className="text-[10px] font-bold text-white/80">
                  {lang === 'ar' ? 'نجوم' : 'Stars'}
                </div>
              </div>
              <div className="rounded-xl bg-white/15 py-1.5">
                <div className="text-sm font-black inline-flex items-center gap-0.5">
                  <Coins className="h-3 w-3 text-sunny-300" />
                  {formatDigits(progress.coins, digits)}
                </div>
                <div className="text-[10px] font-bold text-white/80">
                  {lang === 'ar' ? 'عملات' : 'Coins'}
                </div>
              </div>
              <div className="rounded-xl bg-white/15 py-1.5">
                <div className="text-sm font-black inline-flex items-center gap-0.5">
                  <Flame className="h-3 w-3 text-sunny-300 fill-sunny-300" />
                  {formatDigits(progress.streakDays, digits)}
                </div>
                <div className="text-[10px] font-bold text-white/80">
                  {lang === 'ar' ? 'أيام' : 'Days'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 1: Start Here (Top 6 Essentials — Crystal Clear!) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-lg font-black text-slate-900">
            {lang === 'ar' ? '⭐ ابدأ من هنا (50 مستوى لكل عالم)' : '⭐ Start Here (50 Levels Each)'}
          </h2>
          {swReady && (
            <span className="inline-flex items-center gap-1 rounded-full bg-mint-50 border border-mint-200 px-2 py-0.5 text-[10px] font-bold text-mint-700">
              <WifiOff className="h-3 w-3" />
              {lang === 'ar' ? 'أوفلاين' : 'Offline'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {STARTER_WORLDS.map((tid) => {
            const s = getStats(tid);
            return (
              <WorldCard
                key={tid}
                topicId={tid}
                lang={lang}
                digits={digits}
                cleared={s.cleared}
                worldStars={s.worldStars}
                featured
              />
            );
          })}
        </div>
      </section>

      {/* Section 2: More Worlds & Mastery Challenges */}
      <section className="space-y-2.5">
        <h2 className="text-base sm:text-lg font-black text-slate-900 px-1">
          {lang === 'ar' ? '🚀 عوالم وتحديات أكثر' : '🚀 More Worlds & Challenges'}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {moreWorlds.map((tid) => {
            const s = getStats(tid);
            return (
              <WorldCard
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
      </section>

      {/* Quick Tools Row */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <Link
          href="/trace"
          className="math-card p-3.5 flex items-center gap-3 hover:border-coral-200 transition active:scale-[0.98]"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-coral-400 to-coral-600 text-white shadow-sm">
            <PenTool className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-slate-900">
              {lang === 'ar' ? 'سبورة الكتابة 1–100' : 'Trace Pad 1–100'}
            </h3>
            <p className="text-[11px] text-slate-500">
              {lang === 'ar' ? 'اكتب الأرقام والحروف بإصبعك مع النطق' : 'Trace digits & words with audio'}
            </p>
          </div>
        </Link>

        <Link
          href="/worksheet"
          className="math-card p-3.5 flex items-center gap-3 hover:border-tealpop-200 transition active:scale-[0.98]"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-tealpop-500 to-skyfun-500 text-white shadow-sm">
            <FileDown className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-slate-900">
              {lang === 'ar' ? 'أوراق عمل PDF' : 'PDF Worksheets'}
            </h3>
            <p className="text-[11px] text-slate-500">
              {lang === 'ar' ? 'تصدير وطباعة تمارين مع نموذج الإجابة' : 'Printable A4 sheets + answer key'}
            </p>
          </div>
        </Link>

        <Link
          href="/progress"
          className="math-card p-3.5 flex items-center gap-3 hover:border-sunny-300 transition active:scale-[0.98]"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sunny-400 to-sunny-600 text-slate-900 shadow-sm">
            {progress.mistakes.length > 0 ? (
              <Zap className="h-5 w-5" />
            ) : (
              <Trophy className="h-5 w-5" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-slate-900">
              {lang === 'ar' ? 'المكافآت والشخصيات' : 'Rewards & Badges'}
            </h3>
            <p className="text-[11px] text-slate-500">
              {lang === 'ar'
                ? `${formatDigits(progress.coins, digits)} عملة لشراء الشخصيات!`
                : `${progress.coins} coins to spend!`}
            </p>
          </div>
        </Link>
      </section>
    </div>
  );
}
