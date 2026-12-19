'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Award,
  CheckCircle2,
  Coins,
  Flame,
  Play,
  RotateCcw,
  Star,
  Trash2,
  User,
  Zap,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { TopicIcon } from '@/components/TopicIcon';
import { playCelebrateSound, playTapSound } from '@/lib/audio';
import { BADGES } from '@/lib/badges';
import { formatDigits } from '@/lib/digits';
import { getLocalizedDisplay } from '@/lib/math-engine';
import { HERO_AVATARS, getAvatarById } from '@/lib/rewards';
import { getLevelFromXp } from '@/lib/storage';
import { TOPICS } from '@/lib/topics';
import { TopicId } from '@/lib/types';

export default function ProgressPage() {
  const {
    lang,
    digits,
    sound,
    progress,
    updatePreferences,
    unlockAvatar,
    selectAvatar,
    resolveMistake,
    clearMistakes,
    resetAllProgress,
  } = useApp();
  const activeAvatar = getAvatarById(progress.preferences.activeAvatar);

  const [confirmReset, setConfirmReset] = useState(false);
  const levelInfo = getLevelFromXp(progress.xp);
  const overallAcc =
    progress.totalSolved > 0
      ? Math.round((progress.totalCorrect / progress.totalSolved) * 100)
      : 0;

  const topicEntries = Object.entries(progress.topicStats)
    .filter(([, st]) => st && st.attempted > 0)
    .sort((a, b) => (b[1]?.attempted ?? 0) - (a[1]?.attempted ?? 0));

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
            {lang === 'ar' ? 'إنجازاتي وتقدمي' : 'My Progress & Badges'}
          </h1>
          <p className="text-xs sm:text-sm font-semibold text-slate-500">
            {lang === 'ar'
              ? 'كل بياناتك محفوظة على جهازك وتعمل بدون إنترنت'
              : 'All progress is saved offline right on this device'}
          </p>
        </div>

        {/* Child Name Quick Edit */}
        <div className="flex items-center gap-2 rounded-2xl bg-white border border-slate-200 px-3 py-2 shadow-sm">
          <User className="h-4 w-4 text-brand-500 shrink-0" />
          <input
            type="text"
            value={progress.preferences.childName}
            onChange={(e) => updatePreferences({ childName: e.target.value })}
            placeholder={lang === 'ar' ? 'اسم الطفل (اختياري)' : 'Child name (optional)'}
            className="w-36 sm:w-44 bg-transparent text-sm font-bold text-slate-800 outline-none placeholder:text-slate-400"
          />
        </div>
      </div>

      {/* Level Banner */}
      <section className="rounded-[28px] bg-gradient-to-br from-brand-600 to-berry-600 p-5 text-white shadow-card">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-4xl font-black backdrop-blur-sm border border-white/20">
              {activeAvatar.emoji}
            </div>
            <div>
              <div className="text-xs font-bold text-white/80">
                {lang === 'ar' ? 'المستوى الحالي' : 'Current Level'}
              </div>
              <div className="text-xl font-black">
                {progress.preferences.childName
                  ? progress.preferences.childName
                  : lang === 'ar'
                  ? 'بطل الرياضيات'
                  : 'Math Hero'}
              </div>
              <div className="text-xs font-semibold text-white/85 mt-0.5">
                {formatDigits(levelInfo.currentXp, digits)} /{' '}
                {formatDigits(levelInfo.nextLevelXp, digits)} XP
              </div>
            </div>
          </div>
          <div className="text-4xl">🏆</div>
        </div>

        <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-white/25">
          <div
            className="h-full rounded-full bg-sunny-300 transition-all duration-500"
            style={{ width: `${levelInfo.percent}%` }}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div className="rounded-2xl bg-white/15 p-2.5">
            <div className="text-lg font-black inline-flex items-center gap-1 justify-center">
              <Star className="h-4 w-4 text-sunny-300 fill-sunny-300" />
              {formatDigits(progress.stars, digits)}
            </div>
            <div className="text-[11px] font-bold text-white/80">
              {lang === 'ar' ? 'النجوم' : 'Stars'}
            </div>
          </div>
          <div className="rounded-2xl bg-white/15 p-2.5">
            <div className="text-lg font-black inline-flex items-center gap-1 justify-center">
              <Coins className="h-4 w-4 text-sunny-300" />
              {formatDigits(progress.coins, digits)}
            </div>
            <div className="text-[11px] font-bold text-white/80">
              {lang === 'ar' ? 'العملات' : 'Coins'}
            </div>
          </div>
          <div className="rounded-2xl bg-white/15 p-2.5">
            <div className="text-lg font-black inline-flex items-center gap-1 justify-center">
              <Flame className="h-4 w-4 text-sunny-300 fill-sunny-300" />
              {formatDigits(progress.streakDays, digits)}
            </div>
            <div className="text-[11px] font-bold text-white/80">
              {lang === 'ar' ? 'أيام متتالية' : 'Day Streak'}
            </div>
          </div>
          <div className="rounded-2xl bg-white/15 p-2.5">
            <div className="text-lg font-black">{formatDigits(overallAcc, digits)}%</div>
            <div className="text-[11px] font-bold text-white/80">
              {lang === 'ar' ? 'نسبة الدقة' : 'Accuracy'}
            </div>
          </div>
        </div>
      </section>

      {/* Hero Avatars & Rewards Shop */}
      <section className="math-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-black text-slate-900">
              {lang === 'ar' ? '🎁 متجر الشخصيات والمكافآت' : '🎁 Hero Avatar Rewards Shop'}
            </h2>
            <p className="text-[11px] font-semibold text-slate-500">
              {lang === 'ar'
                ? 'استخدم العملات الذهبية لفتح شخصيتك المفضلة!'
                : 'Spend golden coins to unlock your favorite hero!'}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-sunny-100 border border-sunny-300 px-3 py-1 text-xs font-black text-amber-700">
            <Coins className="h-3.5 w-3.5 text-sunny-600" />
            {formatDigits(progress.coins, digits)}
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
          {HERO_AVATARS.map((av) => {
            const unlocked = progress.unlockedAvatars.includes(av.id);
            const active = progress.preferences.activeAvatar === av.id;
            const affordable = progress.coins >= av.cost;
            return (
              <button
                key={av.id}
                type="button"
                onClick={() => {
                  if (unlocked) {
                    playTapSound(sound);
                    selectAvatar(av.id);
                  } else if (affordable) {
                    const ok = unlockAvatar(av.id, av.cost);
                    if (ok) playCelebrateSound(sound);
                  }
                }}
                disabled={!unlocked && !affordable}
                className={`rounded-2xl border-2 border-b-4 p-2.5 text-center transition active:scale-95 disabled:opacity-55 ${
                  active
                    ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-200'
                    : unlocked
                    ? 'border-mint-200 bg-mint-50/40'
                    : affordable
                    ? 'border-sunny-300 bg-sunny-50'
                    : 'border-slate-100 bg-slate-50'
                }`}
              >
                <div className="text-3xl leading-none">{av.emoji}</div>
                <div className="mt-1.5 text-[10px] font-black text-slate-800 truncate">
                  {av.name[lang]}
                </div>
                <div className="mt-1 text-[10px] font-extrabold">
                  {active ? (
                    <span className="text-brand-700">{lang === 'ar' ? '✓ مُفعّلة' : '✓ Equipped'}</span>
                  ) : unlocked ? (
                    <span className="text-mint-700">{lang === 'ar' ? 'اختيار' : 'Equip'}</span>
                  ) : (
                    <span className="text-amber-600 inline-flex items-center gap-0.5">
                      🪙 {formatDigits(av.cost, digits)}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Mistake Review Bank */}
      <section className="math-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-coral-50 text-coral-600">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">
                {lang === 'ar' ? 'بنك مراجعة الأخطاء' : 'Mistake Review Bank'}
              </h2>
              <p className="text-[11px] font-semibold text-slate-500">
                {lang === 'ar'
                  ? 'أعد حل الأسئلة التي أخطأت فيها لتتقنها'
                  : 'Re-try missed questions until you master them'}
              </p>
            </div>
          </div>

          {progress.mistakes.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Link
                href="/practice?review=mistakes"
                className="btn-primary px-3.5 py-2 text-xs"
              >
                <Play className="h-3.5 w-3.5 fill-white" />
                {lang === 'ar' ? 'راجع الآن' : 'Review'}
              </Link>
              <button
                type="button"
                onClick={clearMistakes}
                title={lang === 'ar' ? 'مسح الكل' : 'Clear all'}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-400 hover:text-coral-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {progress.mistakes.length === 0 ? (
          <div className="rounded-2xl bg-mint-50/70 border border-mint-100 p-4 text-center text-sm font-bold text-mint-700">
            <CheckCircle2 className="h-6 w-6 mx-auto mb-1 text-mint-600" />
            {lang === 'ar'
              ? 'ممتاز! لا توجد أخطاء محفوظة للمراجعة الآن.'
              : 'Awesome! No saved mistakes right now.'}
          </div>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {progress.mistakes.slice(0, 12).map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 border border-slate-100 px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold text-slate-500">
                    {TOPICS[m.question.topic].shortName[lang]}
                  </div>
                  <div
                    dir={m.question.displayLtr ? 'ltr' : lang === 'ar' ? 'rtl' : 'ltr'}
                    className="text-sm font-black text-slate-900 truncate"
                  >
                    {getLocalizedDisplay(m.question, lang, digits)}
                  </div>
                  <div className="text-[11px] font-bold text-mint-700 mt-0.5">
                    ✓{' '}
                    {m.question.topic === 'number_to_words'
                      ? m.question.answerDisplay[lang]
                      : formatDigits(m.question.answerDisplay[lang], digits)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => resolveMistake(m.id)}
                  className="shrink-0 rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-[11px] font-extrabold text-slate-600 hover:bg-mint-50 hover:text-mint-700"
                >
                  {lang === 'ar' ? 'أتقنته' : 'Got it'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Badges / Achievements */}
      <section className="math-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-sunny-500" />
          <h2 className="text-base font-black text-slate-900">
            {lang === 'ar' ? 'الأوسمة والجوائز' : 'Badges & Stickers'} (
            {formatDigits(progress.unlockedBadges.length, digits)}/
            {formatDigits(BADGES.length, digits)})
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {BADGES.map((badge) => {
            const unlocked = progress.unlockedBadges.includes(badge.id);
            return (
              <div
                key={badge.id}
                className={`rounded-2xl border-2 p-3 text-center transition ${
                  unlocked
                    ? 'border-sunny-300 bg-sunny-50/70'
                    : 'border-slate-100 bg-slate-50/60 opacity-55 grayscale'
                }`}
              >
                <div className="text-3xl">{badge.emoji}</div>
                <div className="mt-1.5 text-xs font-black text-slate-900">
                  {badge.title[lang]}
                </div>
                <div className="mt-0.5 text-[10px] font-semibold text-slate-500 leading-snug">
                  {badge.description[lang]}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Topic Mastery Bars */}
      <section className="math-card p-4 sm:p-5 space-y-3">
        <h2 className="text-base font-black text-slate-900">
          {lang === 'ar' ? 'إتقان المهارات' : 'Topic Mastery'}
        </h2>
        {topicEntries.length === 0 ? (
          <p className="text-sm font-semibold text-slate-500 py-4 text-center">
            {lang === 'ar'
              ? 'ابدأ أول جلسة تدريب لتظهر إحصائياتك هنا!'
              : 'Complete a practice session to see your stats here!'}
          </p>
        ) : (
          <div className="space-y-3">
            {topicEntries.map(([tid, st]) => {
              if (!st) return null;
              const topic = TOPICS[tid as TopicId];
              if (!topic) return null;
              const pct = Math.round((st.correct / st.attempted) * 100);
              return (
                <div key={tid} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-extrabold">
                    <span className="inline-flex items-center gap-1.5 text-slate-800">
                      <TopicIcon name={topic.icon} className="h-4 w-4 text-brand-600" />
                      {topic.name[lang]}
                    </span>
                    <span className="text-slate-500">
                      {formatDigits(st.correct, digits)}/{formatDigits(st.attempted, digits)} (
                      {formatDigits(pct, digits)}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full bg-gradient-to-l ${topic.color} transition-all duration-500`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Reset Option */}
      <div className="flex justify-center pt-2">
        {confirmReset ? (
          <div className="flex items-center gap-2 rounded-2xl bg-coral-50 border border-coral-200 px-4 py-2.5">
            <span className="text-xs font-bold text-coral-700">
              {lang === 'ar' ? 'تأكيد مسح كل التقدم؟' : 'Reset all saved progress?'}
            </span>
            <button
              type="button"
              onClick={() => {
                resetAllProgress();
                setConfirmReset(false);
              }}
              className="rounded-xl bg-coral-600 px-3 py-1.5 text-xs font-extrabold text-white"
            >
              {lang === 'ar' ? 'نعم' : 'Yes'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-extrabold text-slate-600"
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-coral-600 transition"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {lang === 'ar' ? 'إعادة ضبط التقدم' : 'Reset Progress'}
          </button>
        )}
      </div>
    </div>
  );
}
