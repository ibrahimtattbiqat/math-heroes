'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  CheckCircle2,
  Coins,
  Download,
  Flame,
  Mic,
  Play,
  RotateCcw,
  Square,
  Star,
  Trash2,
  Upload,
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
import { TopicId, UserProgress } from '@/lib/types';

export default function ProgressPage() {
  const {
    lang,
    digits,
    sound,
    progress,
    updatePreferences,
    unlockAvatar,
    selectAvatar,
    addCustomVoice,
    deleteCustomVoice,
    importProgressData,
    resolveMistake,
    clearMistakes,
    resetAllProgress,
  } = useApp();

  const activeAvatar = getAvatarById(progress.preferences.activeAvatar);
  const [confirmReset, setConfirmReset] = useState(false);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const levelInfo = getLevelFromXp(progress.xp);
  const overallAcc =
    progress.totalSolved > 0
      ? Math.round((progress.totalCorrect / progress.totalSolved) * 100)
      : 0;

  const topicEntries = Object.entries(progress.topicStats)
    .filter(([, st]) => st && st.attempted > 0)
    .sort((a, b) => (b[1]?.attempted ?? 0) - (a[1]?.attempted ?? 0));

  const rankedByAcc = topicEntries
    .filter(([, st]) => st && st.attempted >= 3)
    .map(([tid, st]) => ({
      topicId: tid as TopicId,
      acc: Math.round(((st?.correct ?? 0) / Math.max(1, st?.attempted ?? 1)) * 100),
      attempted: st?.attempted ?? 0,
    }))
    .sort((a, b) => b.acc - a.acc);

  const strongest = rankedByAcc.slice(0, 3);
  const needsPractice = rankedByAcc.length > 0 ? rankedByAcc[rankedByAcc.length - 1] : null;

  // Parent Voice Recording (max 3 short clips ~3.5s each stored locally!)
  const startRecording = async () => {
    setRecError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setRecError(
        lang === 'ar'
          ? 'المتصفح لا يدعم تسجيل الصوت هنا.'
          : 'Audio recording is not supported on this browser.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size > 180_000) {
          setRecError(
            lang === 'ar'
              ? 'التسجيل طويل جداً، سجّل جملة قصيرة (2-3 ثوانٍ).'
              : 'Clip is too long — please record 2–3 seconds.'
          );
          return;
        }
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = String(reader.result || '');
          if (dataUrl.startsWith('data:audio')) {
            addCustomVoice({
              id: `v_${Date.now()}`,
              label:
                lang === 'ar'
                  ? `تشجيع ${(progress.customVoices?.length ?? 0) + 1}`
                  : `Cheer ${(progress.customVoices?.length ?? 0) + 1}`,
              dataUrl,
              createdAt: Date.now(),
            });
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecRef.current = recorder;
      recorder.start();
      setRecording(true);
      // Auto-stop after 3.5s so clips stay snappy & fit cleanly in localStorage
      window.setTimeout(() => {
        if (mediaRecRef.current?.state === 'recording') {
          mediaRecRef.current.stop();
          setRecording(false);
        }
      }, 3500);
    } catch {
      setRecError(
        lang === 'ar'
          ? 'يرجى السماح بصلاحية الميكروفون لتسجيل صوت التشجيع.'
          : 'Please allow microphone access to record a cheer.'
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecRef.current?.state === 'recording') {
      mediaRecRef.current.stop();
    }
    setRecording(false);
  };

  const exportBackup = () => {
    try {
      const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `math-heroes-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      setBackupMsg(lang === 'ar' ? 'تم حفظ النسخة الاحتياطية!' : 'Backup file downloaded!');
    } catch {
      setBackupMsg(lang === 'ar' ? 'تعذر التصدير.' : 'Export failed.');
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '')) as Partial<UserProgress>;
        if (typeof parsed !== 'object' || parsed === null) throw new Error('Invalid JSON');
        importProgressData(parsed);
        setBackupMsg(
          lang === 'ar' ? 'تم استرجاع كل المستويات والنجوم بنجاح! 🎉' : 'Progress restored successfully! 🎉'
        );
      } catch {
        setBackupMsg(
          lang === 'ar' ? 'ملف النسخة الاحتياطية غير صالح.' : 'Invalid backup JSON file.'
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-4 sm:space-y-5 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">
            {lang === 'ar' ? 'إنجازاتي والمكافآت' : 'Progress & Rewards'}
          </h1>
          <p className="text-xs font-semibold text-slate-500">
            {lang === 'ar'
              ? 'كل بياناتك محفوظة بأمان على الجهاز وتعمل أوفلاين'
              : 'All progress is saved offline on this device'}
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl bg-white border border-slate-200 px-3 py-2 shadow-sm">
          <User className="h-4 w-4 text-brand-500 shrink-0" />
          <input
            type="text"
            value={progress.preferences.childName}
            onChange={(e) => updatePreferences({ childName: e.target.value })}
            placeholder={lang === 'ar' ? 'اسم الطفل' : 'Child name'}
            className="w-40 bg-transparent text-sm font-bold text-slate-800 outline-none placeholder:text-slate-400"
          />
        </div>
      </div>

      {/* Level Banner */}
      <section className="rounded-[28px] bg-gradient-to-br from-brand-600 to-berry-600 p-5 text-white shadow-card">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-4xl backdrop-blur-sm border border-white/20">
              {activeAvatar.emoji}
            </div>
            <div>
              <div className="text-xs font-bold text-white/80">
                {lang === 'ar' ? `المستوى ${formatDigits(levelInfo.level, digits)}` : `Level ${levelInfo.level}`}
              </div>
              <div className="text-xl font-black">{progress.preferences.childName || 'Ahmed'}</div>
              <div className="text-xs font-semibold text-white/85 mt-0.5">
                {formatDigits(levelInfo.currentXp, digits)} / {formatDigits(levelInfo.nextLevelXp, digits)} XP
              </div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs font-bold text-white/80">
              {lang === 'ar' ? 'أفضل تحدي 60ث' : '60s Best'}
            </div>
            <div className="text-2xl font-black text-sunny-300">
              {formatDigits(progress.bestSpeedScore ?? 0, digits)}
            </div>
          </div>
        </div>

        <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-white/25">
          <div
            className="h-full rounded-full bg-sunny-300 transition-all duration-500"
            style={{ width: `${levelInfo.percent}%` }}
          />
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2 text-center">
          <div className="rounded-2xl bg-white/15 p-2">
            <div className="text-base sm:text-lg font-black inline-flex items-center gap-0.5 justify-center">
              <Star className="h-3.5 w-3.5 text-sunny-300 fill-sunny-300" />
              {formatDigits(progress.stars, digits)}
            </div>
            <div className="text-[10px] font-bold text-white/80">{lang === 'ar' ? 'نجوم' : 'Stars'}</div>
          </div>
          <div className="rounded-2xl bg-white/15 p-2">
            <div className="text-base sm:text-lg font-black inline-flex items-center gap-0.5 justify-center">
              <Coins className="h-3.5 w-3.5 text-sunny-300" />
              {formatDigits(progress.coins, digits)}
            </div>
            <div className="text-[10px] font-bold text-white/80">{lang === 'ar' ? 'عملات' : 'Coins'}</div>
          </div>
          <div className="rounded-2xl bg-white/15 p-2">
            <div className="text-base sm:text-lg font-black inline-flex items-center gap-0.5 justify-center">
              <Flame className="h-3.5 w-3.5 text-sunny-300 fill-sunny-300" />
              {formatDigits(progress.streakDays, digits)}
            </div>
            <div className="text-[10px] font-bold text-white/80">{lang === 'ar' ? 'أيام' : 'Streak'}</div>
          </div>
          <div className="rounded-2xl bg-white/15 p-2">
            <div className="text-base sm:text-lg font-black">{formatDigits(overallAcc, digits)}%</div>
            <div className="text-[10px] font-bold text-white/80">{lang === 'ar' ? 'الدقة' : 'Acc'}</div>
          </div>
        </div>
      </section>

      {/* Hero Avatars Rewards Shop */}
      <section className="math-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-black text-slate-900">
            {lang === 'ar' ? '🎁 متجر الشخصيات والمكافآت' : '🎁 Hero Avatar Shop'}
          </h2>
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
                    <span className="text-brand-700">{lang === 'ar' ? '✓ مُفعّلة' : '✓ Active'}</span>
                  ) : unlocked ? (
                    <span className="text-mint-700">{lang === 'ar' ? 'اختيار' : 'Equip'}</span>
                  ) : (
                    <span className="text-amber-600">🪙 {formatDigits(av.cost, digits)}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Parent Custom Voice Recorder (Baba / Mama voice!) */}
      <section className="math-card p-4 sm:p-5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-slate-900">
              {lang === 'ar' ? '🎙️ سجّل صوت تشجيع (بابا أو ماما)' : '🎙️ Record Parent Cheer Voice'}
            </h2>
            <p className="text-[11px] font-semibold text-slate-500">
              {lang === 'ar'
                ? 'سجّل حتى 3 جمل قصيرة ("برافو يا أحمد!") تشتغل تلقائياً مع كل إجابة صح.'
                : 'Record up to 3 short cheers played automatically on right answers!'}
            </p>
          </div>
          {!recording ? (
            <button
              type="button"
              disabled={(progress.customVoices?.length ?? 0) >= 3}
              onClick={startRecording}
              className="btn-primary px-3.5 py-2 text-xs shrink-0"
            >
              <Mic className="h-4 w-4" />
              {lang === 'ar' ? 'تسجيل' : 'Record'}
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="btn-chunky bg-coral-500 text-white border-b-4 border-coral-600 px-3.5 py-2 text-xs shrink-0 animate-pulse"
            >
              <Square className="h-3.5 w-3.5 fill-white" />
              {lang === 'ar' ? 'إيقاف' : 'Stop'}
            </button>
          )}
        </div>

        {recError && <p className="text-xs font-bold text-coral-600">{recError}</p>}

        {(progress.customVoices?.length ?? 0) > 0 && (
          <div className="space-y-2">
            {(progress.customVoices ?? []).map((clip) => (
              <div
                key={clip.id}
                className="flex items-center justify-between gap-2 rounded-2xl bg-brand-50/60 border border-brand-100 px-3 py-2"
              >
                <span className="text-xs font-extrabold text-brand-800">{clip.label}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const audio = new Audio(clip.dataUrl);
                      audio.play().catch(() => {});
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-white border border-brand-200 text-brand-600"
                    title={lang === 'ar' ? 'تشغيل' : 'Play'}
                  >
                    <Play className="h-3.5 w-3.5 fill-brand-600" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCustomVoice(clip.id)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-white border border-slate-200 text-coral-600"
                    title={lang === 'ar' ? 'حذف' : 'Delete'}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Parent Mini Report */}
      {rankedByAcc.length > 0 && (
        <section className="math-card p-4 sm:p-5 space-y-3">
          <h2 className="text-base font-black text-slate-900">
            {lang === 'ar' ? '📊 تقرير ولي الأمر السريع' : '📊 Parent Quick Report'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl bg-mint-50 border border-mint-100 p-3 space-y-1.5">
              <div className="text-xs font-black text-mint-700">
                {lang === 'ar' ? '⭐ أقوى المهارات' : '⭐ Strongest Skills'}
              </div>
              {strongest.map((item) => (
                <div key={item.topicId} className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>{TOPICS[item.topicId]?.shortName[lang] ?? item.topicId}</span>
                  <span className="text-mint-700">{formatDigits(item.acc, digits)}%</span>
                </div>
              ))}
            </div>
            {needsPractice && (
              <div className="rounded-2xl bg-sunny-50 border border-sunny-200 p-3 flex flex-col justify-between">
                <div>
                  <div className="text-xs font-black text-amber-700">
                    {lang === 'ar' ? '🎯 مهارة تحتاج تدريب أكثر' : '🎯 Focus Next'}
                  </div>
                  <div className="mt-1 text-sm font-black text-slate-900">
                    {TOPICS[needsPractice.topicId]?.name[lang]}
                  </div>
                  <div className="text-xs font-bold text-slate-500">
                    {formatDigits(needsPractice.acc, digits)}% ({formatDigits(needsPractice.attempted, digits)}{' '}
                    {lang === 'ar' ? 'محاولة' : 'tries'})
                  </div>
                </div>
                <Link
                  href={`/levels?topic=${needsPractice.topicId}`}
                  className="mt-2 btn-sunny py-2 text-xs"
                >
                  {lang === 'ar' ? 'تدرّب عليها الآن' : 'Practice Now'}
                </Link>
              </div>
            )}
          </div>
        </section>
      )}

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
            </div>
          </div>

          {progress.mistakes.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Link href="/practice?review=mistakes" className="btn-primary px-3.5 py-2 text-xs">
                <Play className="h-3.5 w-3.5 fill-white" />
                {lang === 'ar' ? 'راجع الآن' : 'Review'}
              </Link>
              <button
                type="button"
                onClick={clearMistakes}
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
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {progress.mistakes.slice(0, 12).map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 border border-slate-100 px-3.5 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold text-slate-500">
                    {TOPICS[m.question.topic]?.shortName[lang]}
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
                  className="shrink-0 rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-[11px] font-extrabold text-slate-600"
                >
                  {lang === 'ar' ? 'أتقنته' : 'Got it'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Badges */}
      <section className="math-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-sunny-500" />
          <h2 className="text-base font-black text-slate-900">
            {lang === 'ar' ? 'الأوسمة والجوائز' : 'Badges'} (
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

      {/* Topic Mastery */}
      {topicEntries.length > 0 && (
        <section className="math-card p-4 sm:p-5 space-y-3">
          <h2 className="text-base font-black text-slate-900">
            {lang === 'ar' ? 'إتقان المهارات' : 'Topic Mastery'}
          </h2>
          <div className="space-y-3">
            {topicEntries.slice(0, 10).map(([tid, st]) => {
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
        </section>
      )}

      {/* Backup & Restore Progress */}
      <section className="math-card p-4 sm:p-5 space-y-3">
        <h2 className="text-base font-black text-slate-900">
          {lang === 'ar' ? '💾 نسخة احتياطية للتقدم' : '💾 Backup & Restore'}
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          <button type="button" onClick={exportBackup} className="btn-soft py-2.5 text-xs">
            <Download className="h-4 w-4 text-brand-600" />
            {lang === 'ar' ? 'حفظ نسخة (JSON)' : 'Download Backup'}
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-soft py-2.5 text-xs"
          >
            <Upload className="h-4 w-4 text-mint-600" />
            {lang === 'ar' ? 'استرجاع نسخة' : 'Restore Backup'}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
        {backupMsg && (
          <p className="text-xs font-extrabold text-mint-700 text-center">{backupMsg}</p>
        )}
      </section>

      {/* Reset Option */}
      <div className="flex justify-center pt-1">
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
