'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  FileDown,
  Flame,
  PenTool,
  Shuffle,
  Sparkles,
  Star,
  Target,
  Trophy,
  WifiOff,
  Zap,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { PwaInstallBanner } from '@/components/PwaInstallBanner';
import { TopicIcon } from '@/components/TopicIcon';
import { formatDigits } from '@/lib/digits';
import { getFirstName } from '@/lib/audio';
import { getLevelFromXp } from '@/lib/storage';
import { AGE_GROUPS, AGE_GROUP_LIST, TOPICS } from '@/lib/topics';

export default function HomePage() {
  const { lang, digits, ageGroup, progress, swReady, updatePreferences } = useApp();
  const levelInfo = getLevelFromXp(progress.xp);
  const currentGroup = AGE_GROUPS[ageGroup];
  const dailyPct = Math.min(100, Math.round((progress.todaySolved / progress.todayGoal) * 100));
  const Arrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  const firstName = getFirstName(progress.preferences.childName);
  return (
    <div className="space-y-5 sm:space-y-6">
      <PwaInstallBanner />

      {/* Joyful Mobile-First Hero Card */}
      <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-brand-600 via-brand-500 to-berry-500 p-5 sm:p-8 text-white shadow-card">
        {/* Decorative floating shapes */}
        <div className="pointer-events-none absolute -top-6 -end-6 h-28 w-28 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute bottom-2 start-6 text-4xl opacity-15 font-black select-none">
          + − × ÷
        </div>
        <div className="pointer-events-none absolute top-4 end-5 text-5xl sm:text-6xl opacity-20 select-none animate-float">
          🧮
        </div>

        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-xl space-y-2.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-sunny-300" />
              {lang === 'ar'
                ? firstName
                  ? `أهلاً يا بطل، ${firstName}! 🌟`
                  : 'مغامرة الرياضيات الممتعة (6–15 سنة)'
                : firstName
                ? `Welcome back, ${firstName}! 🌟`
                : 'Fun Math Adventure (Ages 6–15)'}
            </div>

            <h1 className="text-2xl sm:text-4xl font-black leading-tight">
              {lang === 'ar'
                ? firstName
                  ? `يلا نتعلم ونلعب يا ${firstName}!`
                  : 'تعلّم الحساب، الكتابة بالحروف، والأرقام بسهولة ومتعة!'
                : firstName
                ? `Let's learn & play, ${firstName}!`
                : 'Master Math, Number Words & Writing with Joy!'}
            </h1>

            <p className="text-sm sm:text-base text-white/90 leading-relaxed">
              {lang === 'ar'
                ? 'أسئلة لا تنتهي بتدرج ذكي، تتبع الأرقام باليد، تحديات عشوائية، وتصدير أوراق عمل PDF جاهزة للطباعة — ويعمل بدون إنترنت.'
                : 'Endless progressive questions, finger tracing, random challenges, and printable PDF worksheets — works offline.'}
            </p>

            {/* Primary Thumb-Friendly Actions */}
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                href={`/practice?age=${ageGroup}&topic=mixed&mode=progressive&count=0`}
                className="btn-sunny px-5 py-3 text-sm sm:text-base flex-1 sm:flex-none"
              >
                <Shuffle className="h-5 w-5" />
                <span>
                  {lang === 'ar'
                    ? firstName
                      ? `تحدي ${firstName} العشوائي 🎈`
                      : 'ابدأ تحدي عشوائي'
                    : firstName
                    ? `${firstName}'s Random Mix 🎈`
                    : 'Start Random Mix'}
                </span>
              </Link>

              <Link
                href="/worksheet"
                className="btn-chunky bg-white/15 hover:bg-white/25 text-white border border-white/30 border-b-4 border-b-white/20 px-4 py-3 text-sm sm:text-base flex-1 sm:flex-none backdrop-blur-sm"
              >
                <FileDown className="h-5 w-5" />
                <span>{lang === 'ar' ? 'تصدير PDF' : 'Export PDF'}</span>
              </Link>
            </div>
          </div>

          {/* Daily Goal & Level Mini Widget */}
          <div className="w-full sm:w-64 shrink-0 rounded-2xl bg-white/15 p-4 backdrop-blur-md border border-white/20">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="inline-flex items-center gap-1">
                <Target className="h-4 w-4 text-sunny-300" />
                {lang === 'ar' ? 'هدف اليوم' : 'Daily Goal'}
              </span>
              <span>
                {formatDigits(progress.todaySolved, digits)} /{' '}
                {formatDigits(progress.todayGoal, digits)}
              </span>
            </div>
            <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-sunny-300 transition-all duration-500"
                style={{ width: `${dailyPct}%` }}
              />
            </div>

            <div className="mt-3.5 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-white/15 py-2">
                <div className="text-base font-black">
                  {formatDigits(levelInfo.level, digits)}
                </div>
                <div className="text-[10px] font-bold text-white/80">
                  {lang === 'ar' ? 'المستوى' : 'Level'}
                </div>
              </div>
              <div className="rounded-xl bg-white/15 py-2">
                <div className="text-base font-black inline-flex items-center justify-center gap-0.5">
                  <Flame className="h-3.5 w-3.5 text-sunny-300" />
                  {formatDigits(progress.streakDays, digits)}
                </div>
                <div className="text-[10px] font-bold text-white/80">
                  {lang === 'ar' ? 'أيام' : 'Streak'}
                </div>
              </div>
              <div className="rounded-xl bg-white/15 py-2">
                <div className="text-base font-black inline-flex items-center justify-center gap-0.5">
                  <Star className="h-3.5 w-3.5 text-sunny-300" />
                  {formatDigits(progress.stars, digits)}
                </div>
                <div className="text-[10px] font-bold text-white/80">
                  {lang === 'ar' ? 'نجوم' : 'Stars'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Age Group Selector (6-8 / 9-11 / 12-15) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-lg sm:text-xl font-black text-slate-900">
            {lang === 'ar' ? 'اختر الفئة العمرية' : 'Choose Age Group'}
          </h2>
          {swReady && (
            <span className="inline-flex items-center gap-1 rounded-full bg-mint-50 border border-mint-200 px-2.5 py-0.5 text-[11px] font-bold text-mint-700">
              <WifiOff className="h-3 w-3" />
              {lang === 'ar' ? 'جاهز أوفلاين' : 'Offline Ready'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {AGE_GROUP_LIST.map((group) => {
            const selected = group.id === ageGroup;
            const firstName = getFirstName(progress.preferences.childName);
  return (
              <button
                key={group.id}
                type="button"
                onClick={() => updatePreferences({ ageGroup: group.id })}
                className={`text-start rounded-3xl p-4 transition-all active:scale-[0.98] border-2 ${
                  selected
                    ? `${group.softBg} ${group.border} shadow-md ring-2 ring-brand-500/20`
                    : 'bg-white border-slate-100 hover:border-slate-200 shadow-sm'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-3xl">{group.badge}</span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${
                      selected
                        ? `bg-gradient-to-l ${group.gradient} text-white`
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {group.ages[lang]}
                  </span>
                </div>
                <div className="mt-2.5 text-base font-black text-slate-900">
                  {group.label[lang]}
                </div>
                <p className="mt-1 text-xs font-semibold text-slate-500 leading-relaxed">
                  {group.description[lang]}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Topics Grid for Selected Age Group */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-lg sm:text-xl font-black text-slate-900">
            {lang === 'ar'
              ? `تمارين ${currentGroup.label.ar}`
              : `${currentGroup.label.en} Topics`}
          </h2>
          <Link
            href={`/practice?age=${ageGroup}&topic=mixed`}
            className="text-xs font-extrabold text-brand-600 hover:text-brand-700 inline-flex items-center gap-1"
          >
            {lang === 'ar' ? 'تخصيص الجلسة' : 'Customize'}
            <Arrow className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {currentGroup.topics.map((topicId) => {
            const topic = TOPICS[topicId];
            const stat = progress.topicStats[topicId];
            const accuracy =
              stat && stat.attempted > 0
                ? Math.round((stat.correct / stat.attempted) * 100)
                : null;
            const firstName = getFirstName(progress.preferences.childName);
  return (
              <Link
                key={topicId}
                href={`/practice?age=${ageGroup}&topic=${topicId}&autostart=1`}
                className="group relative flex flex-col justify-between rounded-3xl bg-white p-3.5 sm:p-4 border border-slate-100 border-b-4 border-b-slate-200/90 shadow-sm hover:-translate-y-0.5 hover:border-brand-200 transition-all active:translate-y-0.5 active:border-b-2"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${topic.color} text-white shadow-sm group-hover:scale-105 transition-transform`}
                    >
                      <TopicIcon name={topic.icon} className="h-5 w-5" />
                    </div>
                    {accuracy !== null && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                          accuracy >= 80
                            ? 'bg-mint-50 text-mint-700'
                            : 'bg-sunny-50 text-sunny-600'
                        }`}
                      >
                        {formatDigits(accuracy, digits)}%
                      </span>
                    )}
                  </div>
                  <h3 className="mt-3 text-sm sm:text-[15px] font-extrabold text-slate-900 leading-snug">
                    {topic.name[lang]}
                  </h3>
                  <p className="mt-1 text-[11px] sm:text-xs font-medium text-slate-500 line-clamp-2 leading-relaxed">
                    {topic.description[lang]}
                  </p>
                </div>
                <div className="mt-3 flex items-center gap-1 text-[11px] font-extrabold text-brand-600">
                  <span>{lang === 'ar' ? 'ابدأ الآن' : 'Start'}</span>
                  <Arrow className="h-3 w-3 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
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
              {lang === 'ar' ? 'سبورة كتابة وتتبع الأرقام' : 'Write & Trace Pad'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'ar'
                ? 'ارسم الأرقام بإصبعك (0–9 و ٠–٩) وتعلّم نطقها'
                : 'Practice tracing digits by finger with guides'}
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
                ? 'اختر عدد الأسئلة ونموذج الإجابة وحمّل PDF جاهز'
                : 'Build printable A4 worksheets with answer keys'}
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
              {lang === 'ar' ? 'إنجازاتي ومراجعة الأخطاء' : 'Badges & Mistakes'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {progress.mistakes.length > 0
                ? lang === 'ar'
                  ? `لديك ${formatDigits(progress.mistakes.length, digits)} أسئلة للمراجعة`
                  : `${progress.mistakes.length} mistakes ready to review`
                : lang === 'ar'
                ? 'شاهد الأوسمة والنجوم وتقدمك في كل مهارة'
                : 'Track badges, XP, and topic mastery'}
            </p>
          </div>
        </Link>
      </section>
    </div>
  );
}
