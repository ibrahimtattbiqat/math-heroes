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

export default function HomePage() {
  const { lang, digits, progress, swReady } = useApp();
  const levelInfo = getLevelFromXp(progress.xp);
  const firstName = getFirstName(progress.preferences.childName);
  const avatar = getAvatarById(progress.preferences.activeAvatar);
  const dailyPct = Math.min(100, Math.round((progress.todaySolved / progress.todayGoal) * 100));
  const Arrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  // Quick-resume defaults to the world Ahmed most recently played or write_1_100
  const lastTopic = progress.sessions[0]?.topic ?? 'write_1_100';
  const resumeLevel = progress.topicLevels[lastTopic]?.highestUnlocked ?? 1;
  const resumeTopic = TOPICS[lastTopic] ? lastTopic : 'write_1_100';

  const totalCompletedLevels = Object.values(progress.topicLevels).reduce(
    (sum, entry) => sum + (entry ? Object.keys(entry.stars).length : 0),
    0
  );

  return (
    <div className="space-y-5 sm:space-y-6">
      <PwaInstallBanner />

      {/* Joyful Game Hero Card (NO Age Group clutter!) */}
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-brand-600 via-brand-500 to-berry-500 p-5 sm:p-7 text-white shadow-card">
        <div className="pointer-events-none absolute -top-6 -end-6 h-28 w-28 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute bottom-2 start-6 text-4xl opacity-15 font-black select-none">
          1 2 3 ★
        </div>

        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl space-y-2.5">
            <div className="flex items-center gap-3">
              <Link
                href="/progress"
                title={lang === 'ar' ? 'تغيير الشخصية والمكافآت' : 'Change Avatar'}
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-3xl border-2 border-white/30 backdrop-blur-sm shadow-sm active:scale-95 transition"
              >
                {avatar.emoji}
              </Link>
              <div>
                <div className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold">
                  {getTierForLevel(levelInfo.level).emoji}{' '}
                  {lang === 'ar'
                    ? `المستوى ${formatDigits(levelInfo.level, digits)}`
                    : `Hero Lv ${levelInfo.level}`}
                </div>
                <h1 className="text-xl sm:text-3xl font-black leading-tight mt-0.5">
                  {lang === 'ar'
                    ? firstName
                      ? `يلا نلعب يا بطل ${firstName}!`
                      : 'يلا نلعب ونتعلم الرياضيات!'
                    : firstName
                    ? `Let's play, ${firstName}!`
                    : "Let's Play & Master Math!"}
                </h1>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-white/90 leading-relaxed">
              {lang === 'ar'
                ? 'اختر أي عالم وابدأ اللعب من المستوى 1 حتى المستوى 50! اجمع النجوم والعملات الذهبية وافتح الشخصيات!'
                : 'Pick any world and beat 50 progressive game levels! Collect stars, coins & unlock hero avatars!'}
            </p>

            {/* Primary Thumb-Friendly Actions */}
            <div className="flex flex-wrap gap-2 pt-0.5">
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
                className="btn-chunky bg-white/15 hover:bg-white/25 text-white border border-white/30 border-b-4 border-b-white/20 px-4 py-3 text-sm flex-1 sm:flex-none backdrop-blur-sm"
              >
                <Shuffle className="h-4 w-4" />
                <span>{lang === 'ar' ? 'تحدي عشوائي' : 'Random Mix'}</span>
              </Link>
            </div>
          </div>

          {/* Compact Game HUD Stats Widget */}
          <div className="w-full sm:w-64 shrink-0 rounded-2xl bg-white/15 p-3.5 backdrop-blur-md border border-white/20">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="inline-flex items-center gap-1">
                <Target className="h-3.5 w-3.5 text-sunny-300" />
                {lang === 'ar' ? 'هدف اليوم' : 'Daily Goal'}
              </span>
              <span>
                {formatDigits(progress.todaySolved, digits)} /{' '}
                {formatDigits(progress.todayGoal, digits)}
              </span>
            </div>
            <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-sunny-300 transition-all duration-500"
                style={{ width: `${dailyPct}%` }}
              />
            </div>

            <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-xl bg-white/15 py-1.5">
                <div className="text-sm sm:text-base font-black inline-flex items-center justify-center gap-0.5">
                  <Star className="h-3.5 w-3.5 text-sunny-300 fill-sunny-300" />
                  {formatDigits(progress.stars, digits)}
                </div>
                <div className="text-[10px] font-bold text-white/80">
                  {lang === 'ar' ? 'نجوم' : 'Stars'}
                </div>
              </div>
              <div className="rounded-xl bg-white/15 py-1.5">
                <div className="text-sm sm:text-base font-black inline-flex items-center justify-center gap-0.5">
                  <Coins className="h-3.5 w-3.5 text-sunny-300" />
                  {formatDigits(progress.coins, digits)}
                </div>
                <div className="text-[10px] font-bold text-white/80">
                  {lang === 'ar' ? 'عملات' : 'Coins'}
                </div>
              </div>
              <div className="rounded-xl bg-white/15 py-1.5">
                <div className="text-sm sm:text-base font-black inline-flex items-center justify-center gap-0.5">
                  <Flame className="h-3.5 w-3.5 text-sunny-300 fill-sunny-300" />
                  {formatDigits(progress.streakDays, digits)}
                </div>
                <div className="text-[10px] font-bold text-white/80">
                  {lang === 'ar' ? 'أيام' : 'Streak'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Game Worlds Grid (Every Topic Has 50 Levels!) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">
              {lang === 'ar' ? 'عوالم الألعاب (50 مستوى لكل عالم)' : 'Game Worlds (50 Levels Each)'}
            </h2>
            <p className="text-[11px] sm:text-xs font-semibold text-slate-500">
              {lang === 'ar'
                ? `أنهيت ${formatDigits(totalCompletedLevels, digits)} مستوى • اضغط أي عالم لفتح الخريطة!`
                : `${totalCompletedLevels} levels cleared • Tap any world to open its map!`}
            </p>
          </div>
          {swReady && (
            <span className="inline-flex items-center gap-1 rounded-full bg-mint-50 border border-mint-200 px-2.5 py-0.5 text-[10px] font-bold text-mint-700 shrink-0">
              <WifiOff className="h-3 w-3" />
              {lang === 'ar' ? 'أوفلاين' : 'Offline'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {GAME_WORLD_IDS.map((topicId) => {
            const topic = TOPICS[topicId];
            const lp = progress.topicLevels[topicId];
            const cleared = lp ? Object.keys(lp.stars).length : 0;
            const worldStars = lp
              ? Object.values(lp.stars).reduce((a, b) => a + b, 0)
              : 0;
            const pct = Math.min(100, Math.round((cleared / TOTAL_GAME_LEVELS) * 100));
            const isFeatured =
              topicId === 'write_1_100' || topicId === 'english_words' || topicId === 'mixed';

            return (
              <Link
                key={topicId}
                href={`/levels?topic=${topicId}`}
                className={`group relative flex flex-col justify-between rounded-3xl bg-white p-3.5 sm:p-4 border-2 border-b-4 shadow-sm hover:-translate-y-0.5 transition-all active:translate-y-0.5 active:border-b-2 ${
                  isFeatured
                    ? 'border-brand-200 border-b-brand-300 ring-1 ring-brand-100'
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
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-sunny-50 border border-sunny-200 px-2 py-0.5 text-[10px] font-extrabold text-sunny-700">
                      <Star className="h-3 w-3 fill-sunny-400 text-sunny-500" />
                      {formatDigits(worldStars, digits)}
                    </span>
                  </div>

                  <h3 className="mt-2.5 text-sm sm:text-[15px] font-extrabold text-slate-900 leading-snug">
                    {topic.name[lang]}
                  </h3>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-500 line-clamp-2 leading-relaxed">
                    {topic.description[lang]}
                  </p>
                </div>

                {/* Progress Bar toward 50 Levels */}
                <div className="mt-3 space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-extrabold text-slate-500">
                    <span>
                      {formatDigits(cleared, digits)} / {formatDigits(TOTAL_GAME_LEVELS, digits)}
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
          })}
        </div>
      </section>

      {/* Extra Features Quick Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Link
          href="/trace"
          className="math-card p-4 flex items-center gap-3.5 hover:border-coral-200 transition active:scale-[0.98]"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-coral-400 to-coral-600 text-white shadow-sm">
            <PenTool className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-slate-900">
              {lang === 'ar' ? 'سبورة كتابة وتتبع الأرقام والحروف' : 'Write & Trace Pad'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'ar'
                ? 'ارسم الأرقام 1–100 والكلمات الإنجليزية بإصبعك!'
                : 'Trace digits & English words with your finger'}
            </p>
          </div>
        </Link>

        <Link
          href="/worksheet"
          className="math-card p-4 flex items-center gap-3.5 hover:border-tealpop-200 transition active:scale-[0.98]"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-tealpop-500 to-skyfun-500 text-white shadow-sm">
            <FileDown className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-slate-900">
              {lang === 'ar' ? 'تصدير أوراق عمل PDF' : 'PDF Worksheets'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'ar'
                ? 'اطبع ورقة تمارين لأي مستوى مع نموذج الإجابة'
                : 'Print A4 worksheets for any level with answer key'}
            </p>
          </div>
        </Link>

        <Link
          href="/progress"
          className="math-card p-4 flex items-center gap-3.5 hover:border-sunny-300 transition active:scale-[0.98]"
        >
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sunny-400 to-sunny-600 text-slate-900 shadow-sm">
            {progress.mistakes.length > 0 ? (
              <Zap className="h-6 w-6" />
            ) : (
              <Trophy className="h-6 w-6" />
            )}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-slate-900">
              {lang === 'ar' ? 'متجر المكافآت وإنجازاتي' : 'Rewards Shop & Badges'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'ar'
                ? `معك ${formatDigits(progress.coins, digits)} عملة ذهبية لشراء الشخصيات!`
                : `You have ${progress.coins} coins to unlock hero avatars!`}
            </p>
          </div>
        </Link>
      </section>
    </div>
  );
}
