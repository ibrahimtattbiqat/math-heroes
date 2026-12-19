'use client';

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  FileDown,
  Flame,
  Keyboard,
  Lightbulb,
  PenTool,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Star,
  XCircle,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { CelebrationOverlay } from '@/components/CelebrationOverlay';
import { ClockFace } from '@/components/ClockFace';
import { NumericKeypad } from '@/components/NumericKeypad';
import { ScratchpadDrawer } from '@/components/ScratchpadDrawer';
import { TopicIcon } from '@/components/TopicIcon';
import {
  getFirstName,
  pickCheerPhrase,
  playCelebrateSound,
  playCorrectSound,
  playTapSound,
  playWrongSound,
} from '@/lib/audio';
import { formatDigits } from '@/lib/digits';
import {
  checkAnswer,
  generateQuestion,
  generateSession,
  getLocalizedDisplay,
} from '@/lib/math-engine';
import { AGE_GROUPS, AGE_GROUP_LIST, TOPICS } from '@/lib/topics';
import { AgeGroupId, AnswerMode, DifficultyMode, Question, TopicId } from '@/lib/types';

type Phase = 'setup' | 'playing' | 'summary';

function VisualAid({ question, digits }: { question: Question; digits: 'western' | 'arabic' }) {
  if (!question.visual) return null;
  const { emoji, count, operator, secondCount, crossed, mode, hour, minute } = question.visual;

  if (mode === 'clock' && hour !== undefined && minute !== undefined) {
    return (
      <div className="mt-2 py-1 flex justify-center">
        <ClockFace hour={hour} minute={minute} digits={digits} size={118} />
      </div>
    );
  }

  if (mode === 'count') {
    return (
      <div className="mt-2 grid grid-cols-5 gap-1.5 justify-items-center max-w-[260px] mx-auto rounded-2xl bg-sunny-50/90 border border-sunny-200 p-2.5">
        {Array.from({ length: count }).map((_, i) => (
          <span key={`cnt-${i}`} className="text-2xl leading-none select-none">
            {emoji}
          </span>
        ))}
      </div>
    );
  }

  if (mode === 'tenframe') {
    return (
      <div className="mt-2 grid grid-cols-5 gap-1.5 max-w-[260px] mx-auto rounded-2xl bg-skyfun-50 border-2 border-skyfun-200 p-2">
        {Array.from({ length: 10 }).map((_, i) => {
          const filled = i < count;
          return (
            <div
              key={`tf-${i}`}
              className={`h-10 w-10 rounded-xl border-2 flex items-center justify-center text-xl leading-none ${
                filled
                  ? 'bg-sunny-100 border-sunny-300'
                  : 'bg-white border-dashed border-slate-300'
              }`}
            >
              {filled ? emoji : ''}
            </div>
          );
        })}
      </div>
    );
  }

  if (mode === 'pairs') {
    const pairCount = Math.floor(count / 2);
    const hasExtra = count % 2 === 1;
    return (
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-berry-50/80 border border-berry-100 p-2.5">
        {Array.from({ length: pairCount }).map((_, i) => (
          <div
            key={`pr-${i}`}
            className="inline-flex items-center gap-0.5 rounded-xl bg-white border border-berry-200 px-1.5 py-1 text-lg leading-none"
          >
            <span>{emoji}</span>
            <span>{emoji}</span>
          </div>
        ))}
        {hasExtra && (
          <div className="inline-flex items-center rounded-xl bg-coral-50 border-2 border-dashed border-coral-300 px-1.5 py-1 text-lg leading-none">
            <span>{emoji}</span>
          </div>
        )}
      </div>
    );
  }

  if (mode === 'compare' && secondCount) {
    return (
      <div className="mt-2 flex items-center justify-center gap-2 rounded-2xl bg-skyfun-50/70 border border-skyfun-100 p-2">
        <div className="flex flex-wrap justify-center gap-0.5 max-w-[125px] rounded-xl bg-white p-1.5 border border-slate-100">
          {Array.from({ length: count }).map((_, i) => (
            <span key={`cl-${i}`} className="text-lg leading-none">
              {emoji}
            </span>
          ))}
        </div>
        <span className="text-lg font-black text-brand-600">?</span>
        <div className="flex flex-wrap justify-center gap-0.5 max-w-[125px] rounded-xl bg-white p-1.5 border border-slate-100">
          {Array.from({ length: secondCount }).map((_, i) => (
            <span key={`cr-${i}`} className="text-lg leading-none">
              {emoji}
            </span>
          ))}
        </div>
      </div>
    );
  }

  if (operator === '+' && secondCount) {
    return (
      <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 rounded-2xl bg-sunny-50/80 border border-sunny-100 px-2.5 py-1.5">
        <div className="flex flex-wrap justify-center gap-0.5 max-w-[130px]">
          {Array.from({ length: count }).map((_, i) => (
            <span key={`a-${i}`} className="text-base sm:text-xl leading-none">
              {emoji}
            </span>
          ))}
        </div>
        <span className="text-base font-black text-brand-600 px-0.5">+</span>
        <div className="flex flex-wrap justify-center gap-0.5 max-w-[130px]">
          {Array.from({ length: secondCount }).map((_, i) => (
            <span key={`b-${i}`} className="text-base sm:text-xl leading-none">
              {emoji}
            </span>
          ))}
        </div>
      </div>
    );
  }

  if (operator === '-' && crossed) {
    return (
      <div className="mt-2 flex flex-wrap items-center justify-center gap-1 rounded-2xl bg-coral-50/70 border border-coral-100 px-2.5 py-1.5">
        {Array.from({ length: count }).map((_, i) => {
          const isCrossed = i >= count - crossed;
          return (
            <span
              key={`c-${i}`}
              className={`relative text-base sm:text-xl leading-none transition ${
                isCrossed ? 'opacity-35 grayscale' : ''
              }`}
            >
              {emoji}
              {isCrossed && (
                <span className="absolute inset-0 flex items-center justify-center text-coral-600 font-black text-lg">
                  ×
                </span>
              )}
            </span>
          );
        })}
      </div>
    );
  }

  return null;
}

function PracticeContent() {
  const searchParams = useSearchParams();
  const {
    hydrated,
    lang,
    digits,
    sound,
    ageGroup: savedAge,
    progress,
    updatePreferences,
    recordAnswer,
    recordSession,
    resolveMistake,
  } = useApp();

  const [phase, setPhase] = useState<Phase>('setup');
  const [selectedAge, setSelectedAge] = useState<AgeGroupId>(savedAge);
  const [selectedTopic, setSelectedTopic] = useState<TopicId>('mixed');
  const [difficultyMode, setDifficultyMode] = useState<DifficultyMode>('progressive');
  const [fixedLevel, setFixedLevel] = useState<1 | 2 | 3 | 4 | 5>(2);
  const [answerMode, setAnswerMode] = useState<AnswerMode>('mixed');
  const [questionCount, setQuestionCount] = useState<number>(20);
  const [isEndless, setIsEndless] = useState<boolean>(false);
  const recentKeysRef = useRef<string[]>([]);
  const [answeredCount, setAnsweredCount] = useState<number>(0);

  // Celebration overlay state (floating balloons + cheering text)
  const [cheerKey, setCheerKey] = useState(0);
  const [cheerPhrase, setCheerPhrase] = useState('');
  const [cheerBig, setCheerBig] = useState(false);

  // Active quiz state
  const [isReviewMode, setIsReviewMode] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [reviewMistakeIds, setReviewMistakeIds] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [currentAnswerMode, setCurrentAnswerMode] = useState<'choice' | 'input'>('choice');
  const [inputValue, setInputValue] = useState('');
  const [selectedWordTokens, setSelectedWordTokens] = useState<number[]>([]);
  const [useFreeTextWords, setUseFreeTextWords] = useState(false);
  const [useNativeKeyboard, setUseNativeKeyboard] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [scratchOpen, setScratchOpen] = useState(false);

  // Answer feedback state
  const [answered, setAnswered] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [wrongStreak, setWrongStreak] = useState(0);
  const [adaptiveLevel, setAdaptiveLevel] = useState<1 | 2 | 3 | 4 | 5>(2);
  const [startTime, setStartTime] = useState<number>(Date.now());
  const [summaryData, setSummaryData] = useState({
    starsEarned: 0,
    xpEarned: 0,
    durationSec: 0,
  });

  const autoStartedRef = useRef(false);
  const currentQuestion = questions[index];

  const pickAnswerStyle = useCallback(
    (q: Question, mode: AnswerMode): 'choice' | 'input' => {
      if (q.inputKind === 'symbol') return 'choice';
      if (mode === 'choice') return 'choice';
      if (mode === 'input') return 'input';
      // Mixed mode: natural variety leaning toward interactive input for math & words
      return Math.random() < 0.48 ? 'choice' : 'input';
    },
    []
  );

  const startSession = useCallback(
    (opts?: {
      age?: AgeGroupId;
      topic?: TopicId;
      mode?: DifficultyMode;
      count?: number;
      ansMode?: AnswerMode;
    }) => {
      const age = opts?.age ?? selectedAge;
      const topic = opts?.topic ?? selectedTopic;
      const mode = opts?.mode ?? difficultyMode;
      const count = opts?.count ?? questionCount;
      const aMode = opts?.ansMode ?? answerMode;
      const endless = count === 0;

      const list = generateSession({
        ageGroup: age,
        topic,
        count: endless ? 1 : count,
        difficultyMode: mode,
        fixedLevel,
      });

      recentKeysRef.current = list.map((q) => `${q.topic}:${q.display}`);
      setIsEndless(endless);
      setAnsweredCount(0);
      setIsReviewMode(false);
      setReviewMistakeIds([]);
      setQuestions(list);
      setIndex(0);
      setScore(0);
      setStreak(0);
      setWrongStreak(0);
      setAdaptiveLevel(mode === 'fixed' ? fixedLevel : 2);
      setInputValue('');
      setSelectedWordTokens([]);
      setUseFreeTextWords(false);
      setShowHint(false);
      setAnswered(false);
      setStartTime(Date.now());
      if (list[0]) setCurrentAnswerMode(pickAnswerStyle(list[0], aMode));
      setPhase('playing');
      updatePreferences({ ageGroup: age });
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [selectedAge, selectedTopic, difficultyMode, questionCount, answerMode, fixedLevel, pickAnswerStyle, updatePreferences]
  );

  const startMistakeReview = useCallback(() => {
    const items = progress.mistakes.slice(0, 15);
    if (items.length === 0) return;
    setIsEndless(false);
    setAnsweredCount(0);
    setIsReviewMode(true);
    setQuestions(items.map((m) => m.question));
    setReviewMistakeIds(items.map((m) => m.id));
    setIndex(0);
    setScore(0);
    setStreak(0);
    setWrongStreak(0);
    setInputValue('');
    setSelectedWordTokens([]);
    setShowHint(false);
    setAnswered(false);
    setStartTime(Date.now());
    setCurrentAnswerMode(pickAnswerStyle(items[0].question, 'mixed'));
    setPhase('playing');
  }, [progress.mistakes, pickAnswerStyle]);

  // Read URL params once hydrated
  useEffect(() => {
    if (!hydrated || autoStartedRef.current) return;
    const review = searchParams.get('review');
    if (review === 'mistakes' && progress.mistakes.length > 0) {
      autoStartedRef.current = true;
      startMistakeReview();
      return;
    }

    const ageParam = searchParams.get('age') as AgeGroupId | null;
    const topicParam = searchParams.get('topic') as TopicId | null;
    const modeParam = searchParams.get('mode') as DifficultyMode | null;
    const countParam = searchParams.get('count');
    const autostart = searchParams.get('autostart') === '1' || (ageParam && topicParam && modeParam);

    const effAge: AgeGroupId =
      ageParam && AGE_GROUPS[ageParam] ? ageParam : savedAge;
    const effTopic: TopicId =
      topicParam && TOPICS[topicParam] ? topicParam : 'mixed';
    const effMode: DifficultyMode =
      modeParam === 'progressive' || modeParam === 'adaptive' || modeParam === 'fixed'
        ? modeParam
        : 'progressive';
    const effCount = countParam
      ? Number(countParam) === 0
        ? 0
        : Math.min(100, Math.max(5, Number(countParam) || 20))
      : 20;

    setSelectedAge(effAge);
    setSelectedTopic(effTopic);
    setDifficultyMode(effMode);
    setQuestionCount(effCount);

    if (autostart) {
      autoStartedRef.current = true;
      startSession({ age: effAge, topic: effTopic, mode: effMode, count: effCount });
    }
  }, [hydrated, searchParams, savedAge, progress.mistakes.length, startSession, startMistakeReview]);

  // Keep selectedTopic valid if user switches age group
  const availableTopics = useMemo(() => AGE_GROUPS[selectedAge].topics, [selectedAge]);
  useEffect(() => {
    if (!availableTopics.includes(selectedTopic)) {
      setSelectedTopic('mixed');
    }
  }, [availableTopics, selectedTopic]);

  const firstName = getFirstName(progress.preferences.childName);

  const submitAnswer = (raw: string, wasChoice = false) => {
    if (answered || !currentQuestion) return;
    const correct = checkAnswer(currentQuestion, raw, lang, wasChoice);
    setAnswered(true);
    setIsCorrect(correct);
    setAnsweredCount((c) => c + 1);

    const nextStreak = correct ? streak + 1 : 0;
    const nextWrongStreak = correct ? 0 : wrongStreak + 1;
    setStreak(nextStreak);
    setWrongStreak(nextWrongStreak);
    if (correct) {
      setScore((s) => s + 1);
      const phrase = pickCheerPhrase(lang, progress.preferences.childName);
      setCheerPhrase(phrase);
      setCheerBig(nextStreak >= 3);
      setCheerKey((k) => k + 1);
      playCorrectSound(sound, nextStreak, lang, phrase);
      if (isReviewMode && reviewMistakeIds[index]) {
        resolveMistake(reviewMistakeIds[index]);
      }
      if (nextStreak >= 2) {
        confetti({
          particleCount: nextStreak >= 5 ? 70 : 40,
          spread: 65,
          origin: { y: 0.72 },
        });
      }
    } else {
      playWrongSound(sound);
    }

    // Adaptive level adjustment for next question
    if (difficultyMode === 'adaptive' && !isReviewMode) {
      if (correct && nextStreak >= 2 && adaptiveLevel < 5) {
        setAdaptiveLevel((lvl) => (Math.min(5, lvl + 1) as 1 | 2 | 3 | 4 | 5));
      } else if (!correct && nextWrongStreak >= 2 && adaptiveLevel > 1) {
        setAdaptiveLevel((lvl) => (Math.max(1, lvl - 1) as 1 | 2 | 3 | 4 | 5));
      }
    }

    recordAnswer(currentQuestion, correct, raw, nextStreak);
  };

  const finishSession = useCallback(() => {
    const totalDone = Math.max(1, isEndless ? answeredCount : questions.length);
    const durationSec = Math.max(1, Math.round((Date.now() - startTime) / 1000));
    const res = recordSession({
      ageGroup: selectedAge,
      topic: selectedTopic,
      score,
      total: totalDone,
      durationSec,
    });
    setSummaryData({
      starsEarned: res.starsEarned,
      xpEarned: res.xpEarned,
      durationSec,
    });
    setCheerPhrase(
      lang === 'ar'
        ? firstName
          ? `🎉 أحسنت يا ${firstName}!`
          : '🎉 أحسنت يا بطل!'
        : firstName
        ? `🎉 Awesome, ${firstName}!`
        : '🎉 Awesome Hero!'
    );
    setCheerBig(true);
    setCheerKey((k) => k + 1);
    setPhase('summary');
    playCelebrateSound(sound);
    confetti({
      particleCount: 100,
      spread: 85,
      origin: { y: 0.6 },
    });
  }, [isEndless, answeredCount, questions.length, startTime, recordSession, selectedAge, selectedTopic, score, sound, lang]);

  const handleNext = () => {
    playTapSound(sound);
    if (!isEndless && index + 1 >= questions.length) {
      finishSession();
      return;
    }

    let nextQ: Question;
    if (isEndless) {
      // Pick next progressive or adaptive level endlessly
      const nextLvl: 1 | 2 | 3 | 4 | 5 =
        difficultyMode === 'fixed'
          ? fixedLevel
          : difficultyMode === 'adaptive'
          ? adaptiveLevel
          : (Math.min(5, Math.floor((index + 1) / 5) % 5 + 1) as 1 | 2 | 3 | 4 | 5);
      // Avoid repeating the exact same topic back-to-back AND last 40 displays!
      const prevTopic = currentQuestion?.topic;
      let candidate = generateQuestion(selectedAge, selectedTopic, nextLvl);
      for (let attempt = 0; attempt < 20; attempt++) {
        const key = `${candidate.topic}:${candidate.display}`;
        const sameTopic = selectedTopic === 'mixed' && candidate.topic === prevTopic && attempt < 12;
        if (!sameTopic && !recentKeysRef.current.includes(key)) {
          recentKeysRef.current = [...recentKeysRef.current.slice(-39), key];
          break;
        }
        candidate = generateQuestion(selectedAge, selectedTopic, nextLvl);
      }
      nextQ = candidate;
      setQuestions((prev) => [...prev, nextQ]);
    } else {
      nextQ = questions[index + 1];
      if (difficultyMode === 'adaptive' && !isReviewMode && nextQ.level !== adaptiveLevel) {
        nextQ = generateQuestion(selectedAge, selectedTopic, adaptiveLevel);
        setQuestions((prev) => {
          const copy = [...prev];
          copy[index + 1] = nextQ;
          return copy;
        });
      }
    }

    setIndex((i) => i + 1);
    setAnswered(false);
    setIsCorrect(false);
    setInputValue('');
    setSelectedWordTokens([]);
    setShowHint(false);
    setCurrentAnswerMode(pickAnswerStyle(nextQ, answerMode));
  };

  // Word bank helpers for mobile tapping
  const activeWordBank = useMemo(() => {
    if (!currentQuestion?.wordBank) return [];
    return currentQuestion.wordBank[lang];
  }, [currentQuestion, lang]);

  const toggleWordChip = (chipIdx: number) => {
    if (answered) return;
    playTapSound(sound);
    setSelectedWordTokens((prev) => {
      const exists = prev.includes(chipIdx);
      const next = exists ? prev.filter((i) => i !== chipIdx) : [...prev, chipIdx];
      setInputValue(next.map((i) => activeWordBank[i]).join(' '));
      return next;
    });
  };

  const NextArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  // ======================== SETUP PHASE ========================
  if (phase === 'setup') {
    return (
      <div className="space-y-5 max-w-2xl mx-auto">
        <div className="text-center space-y-1">
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
            {lang === 'ar' ? 'إعداد جلسة التدريب' : 'Setup Your Practice'}
          </h1>
          <p className="text-sm text-slate-500 font-semibold">
            {lang === 'ar'
              ? 'اختر العمر والمهارة وتدرج الأسئلة ثم ابدأ!'
              : 'Pick age group, topic, and difficulty progression'}
          </p>
        </div>

        {/* Mistake Review Banner */}
        {progress.mistakes.length > 0 && (
          <button
            type="button"
            onClick={startMistakeReview}
            className="w-full flex items-center justify-between gap-3 rounded-3xl border-2 border-coral-200 bg-coral-50 p-4 text-start transition active:scale-[0.98]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-coral-500 text-white text-xl font-black">
                !
              </div>
              <div>
                <div className="text-sm font-black text-slate-900">
                  {lang === 'ar' ? 'مراجعة الأخطاء السابقة' : 'Review Past Mistakes'}
                </div>
                <div className="text-xs font-semibold text-coral-600">
                  {lang === 'ar'
                    ? `${formatDigits(progress.mistakes.length, digits)} أسئلة جاهزة لتتقنها الآن`
                    : `${progress.mistakes.length} questions waiting for mastery`}
                </div>
              </div>
            </div>
            <NextArrow className="h-5 w-5 text-coral-600 shrink-0" />
          </button>
        )}

        <div className="math-card p-4 sm:p-6 space-y-5">
          {/* Age Group */}
          <div>
            <label className="text-xs font-extrabold text-slate-500 uppercase">
              {lang === 'ar' ? 'الفئة العمرية' : 'Age Group'}
            </label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {AGE_GROUP_LIST.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedAge(g.id)}
                  className={`rounded-2xl border-2 p-2.5 text-center transition active:scale-95 ${
                    selectedAge === g.id
                      ? 'border-brand-500 bg-brand-50 text-brand-800'
                      : 'border-slate-100 bg-slate-50 text-slate-600'
                  }`}
                >
                  <div className="text-xl">{g.badge}</div>
                  <div className="text-xs font-extrabold mt-0.5">{g.ages[lang]}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Topic Selection */}
          <div>
            <label className="text-xs font-extrabold text-slate-500 uppercase">
              {lang === 'ar' ? 'نوع الأسئلة' : 'Topic'}
            </label>
            <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-2">
              {availableTopics.map((tid) => {
                const t = TOPICS[tid];
                const active = selectedTopic === tid;
                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => setSelectedTopic(tid)}
                    className={`flex items-center gap-2 rounded-2xl border-2 px-3 py-2.5 text-start transition active:scale-95 ${
                      active
                        ? 'border-brand-500 bg-brand-50 text-brand-800'
                        : 'border-slate-100 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <TopicIcon name={t.icon} className="h-4 w-4 shrink-0" />
                    <span className="text-xs font-extrabold leading-tight">{t.shortName[lang]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Difficulty Mode */}
          <div>
            <label className="text-xs font-extrabold text-slate-500 uppercase">
              {lang === 'ar' ? 'تدرج الصعوبة' : 'Difficulty Mode'}
            </label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'progressive', ar: 'متدرج 📈', en: 'Easy → Hard' },
                  { id: 'adaptive', ar: 'ذكي 🧠', en: 'Adaptive' },
                  { id: 'fixed', ar: 'مستوى ثابت', en: 'Fixed Level' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDifficultyMode(m.id)}
                  className={`rounded-2xl border-2 px-2 py-2.5 text-xs font-extrabold transition ${
                    difficultyMode === m.id
                      ? 'border-brand-500 bg-brand-50 text-brand-800'
                      : 'border-slate-100 bg-slate-50 text-slate-600'
                  }`}
                >
                  {lang === 'ar' ? m.ar : m.en}
                </button>
              ))}
            </div>

            {difficultyMode === 'fixed' && (
              <div className="mt-2.5 flex items-center justify-between gap-2 rounded-2xl bg-slate-50 p-2">
                {([1, 2, 3, 4, 5] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setFixedLevel(lvl)}
                    className={`flex-1 h-10 rounded-xl font-extrabold text-sm transition ${
                      fixedLevel === lvl
                        ? 'bg-brand-600 text-white shadow-sm'
                        : 'bg-white text-slate-600 border border-slate-200'
                    }`}
                  >
                    {formatDigits(lvl, digits)}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Answer Style */}
          <div>
            <label className="text-xs font-extrabold text-slate-500 uppercase">
              {lang === 'ar' ? 'طريقة الإجابة' : 'Answer Style'}
            </label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'mixed', ar: 'متنوع ✨', en: 'Mixed' },
                  { id: 'choice', ar: 'اختيارات', en: 'Choices' },
                  { id: 'input', ar: 'كتابة', en: 'Write / Type' },
                ] as const
              ).map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setAnswerMode(a.id)}
                  className={`rounded-2xl border-2 px-2 py-2.5 text-xs font-extrabold transition ${
                    answerMode === a.id
                      ? 'border-brand-500 bg-brand-50 text-brand-800'
                      : 'border-slate-100 bg-slate-50 text-slate-600'
                  }`}
                >
                  {lang === 'ar' ? a.ar : a.en}
                </button>
              ))}
            </div>
          </div>

          {/* Question Count */}
          <div>
            <label className="text-xs font-extrabold text-slate-500 uppercase">
              {lang === 'ar' ? 'عدد الأسئلة' : 'Number of Questions'}
            </label>
            <div className="mt-2 grid grid-cols-3 sm:grid-cols-6 gap-2">
              {[
                { val: 10, label: formatDigits(10, digits) },
                { val: 20, label: formatDigits(20, digits) },
                { val: 30, label: formatDigits(30, digits) },
                { val: 50, label: formatDigits(50, digits) },
                { val: 100, label: formatDigits(100, digits) },
                { val: 0, label: lang === 'ar' ? '∞ مفتوح' : '∞ Endless' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setQuestionCount(opt.val)}
                  className={`h-11 rounded-2xl border-2 text-xs sm:text-sm font-extrabold transition ${
                    questionCount === opt.val
                      ? 'border-brand-500 bg-brand-600 text-white'
                      : 'border-slate-100 bg-slate-50 text-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => startSession()}
            className="btn-primary w-full h-14 text-lg"
          >
            <Play className="h-5 w-5 fill-white" />
            <span>{lang === 'ar' ? 'ابدأ التحدي الآن!' : 'Start Practice!'}</span>
          </button>
        </div>
      </div>
    );
  }

  // ======================== SUMMARY PHASE ========================
  if (phase === 'summary') {
    const totalDone = Math.max(1, isEndless ? answeredCount : questions.length);
    const accuracy = totalDone > 0 ? Math.round((score / totalDone) * 100) : 0;
    const headline =
      accuracy >= 90
        ? lang === 'ar'
          ? firstName
            ? `عبقري رائع يا ${firstName}! أداء مذهل!`
            : 'عبقري رائع! أداء مذهل!'
          : firstName
          ? `Brilliant, ${firstName}! Amazing Job!`
          : 'Brilliant! Amazing Job!'
        : accuracy >= 70
        ? lang === 'ar'
          ? firstName
            ? `أحسنت يا بطل ${firstName}! تقدم ممتاز!`
            : 'أحسنت يا بطل! تقدم ممتاز!'
          : firstName
          ? `Great Work, ${firstName}!`
          : 'Great Work, Champion!'
        : lang === 'ar'
        ? firstName
          ? `محاولة جميلة يا ${firstName}! بالتدريب ستصبح أسرع!`
          : 'محاولة جميلة! بالتدريب ستصبح أسرع!'
        : firstName
        ? `Nice Try, ${firstName}! Keep Going!`
        : 'Nice Try! Practice Makes Perfect!';

    return (
      <div className="max-w-lg mx-auto">
        <CelebrationOverlay
          triggerKey={cheerKey}
          phrase={cheerPhrase}
          big={cheerBig}
          lang={lang}
        />
        <div className="math-card p-6 sm:p-8 text-center space-y-5 animate-pop-in">
          <div className="flex justify-center gap-2 text-4xl sm:text-5xl">
            {[1, 2, 3].map((s) => (
              <span
                key={s}
                className={
                  s <= summaryData.starsEarned
                    ? 'animate-wiggle inline-block drop-shadow-sm'
                    : 'opacity-25 grayscale'
                }
              >
                ⭐
              </span>
            ))}
          </div>

          <div>
            <h1 className="text-2xl font-black text-slate-900">{headline}</h1>
            <p className="text-sm font-semibold text-slate-500 mt-1">
              {isReviewMode
                ? lang === 'ar'
                  ? 'أنهيت مراجعة الأخطاء بنجاح!'
                  : 'You completed your mistake review!'
                : TOPICS[selectedTopic].name[lang]}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl bg-mint-50 border border-mint-100 p-3">
              <div className="text-2xl font-black text-mint-700">
                {formatDigits(score, digits)}/{formatDigits(totalDone, digits)}
              </div>
              <div className="text-[11px] font-bold text-mint-600">
                {lang === 'ar' ? 'الإجابات الصحيحة' : 'Score'}
              </div>
            </div>
            <div className="rounded-2xl bg-brand-50 border border-brand-100 p-3">
              <div className="text-2xl font-black text-brand-700">
                {formatDigits(accuracy, digits)}%
              </div>
              <div className="text-[11px] font-bold text-brand-600">
                {lang === 'ar' ? 'الدقة' : 'Accuracy'}
              </div>
            </div>
            <div className="rounded-2xl bg-sunny-50 border border-sunny-100 p-3">
              <div className="text-2xl font-black text-sunny-600">
                +{formatDigits(summaryData.xpEarned, digits)}
              </div>
              <div className="text-[11px] font-bold text-sunny-600">XP</div>
            </div>
          </div>

          <div className="text-xs font-bold text-slate-400">
            {lang === 'ar'
              ? `الوقت المستغرق: ${formatDigits(summaryData.durationSec, digits)} ثانية`
              : `Time taken: ${summaryData.durationSec}s`}
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => startSession()}
              className="btn-primary w-full h-13 py-3.5 text-base"
            >
              <Shuffle className="h-5 w-5" />
              <span>{lang === 'ar' ? 'أسئلة جديدة عشوائية' : 'Play Again (New Mix)'}</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href={`/worksheet?age=${selectedAge}&topic=${selectedTopic}&count=${Math.min(50, Math.max(12, questionCount || 20))}`}
                className="btn-soft py-3 text-xs sm:text-sm"
              >
                <FileDown className="h-4 w-4 text-tealpop-600" />
                <span>{lang === 'ar' ? 'تصدير PDF' : 'Export PDF'}</span>
              </Link>
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="btn-soft py-3 text-xs sm:text-sm"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{lang === 'ar' ? 'تغيير الإعدادات' : 'Change Setup'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ======================== PLAYING PHASE ========================
  if (!currentQuestion) return null;
  const pct = isEndless
    ? Math.min(100, ((index % 10) + (answered ? 1 : 0)) * 10)
    : Math.round(((index + (answered ? 1 : 0)) / questions.length) * 100);
  const topicMeta = TOPICS[currentQuestion.topic];
  const displayMain = getLocalizedDisplay(currentQuestion, lang, digits);
  const allowNeg =
    currentQuestion.topic === 'integers' ||
    currentQuestion.topic === 'order_of_ops' ||
    currentQuestion.topic === 'algebra';
  const allowDec = currentQuestion.topic === 'decimals';

  return (
    <div className="max-w-lg mx-auto flex flex-col gap-2 sm:gap-3">
      {/* Floating Balloons & Cheer Banner on Correct Answer */}
      <CelebrationOverlay
        triggerKey={cheerKey}
        phrase={cheerPhrase}
        big={cheerBig}
        lang={lang}
      />

      {/* Compact Top Quiz Progress Bar */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setPhase('setup')}
          aria-label={lang === 'ar' ? 'رجوع' : 'Back'}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-600 shadow-sm active:scale-95"
        >
          {lang === 'ar' ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
        </button>

        <div className="flex-1">
          <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200/80">
            <div
              className="h-full rounded-full bg-gradient-to-l from-mint-400 to-brand-500 transition-all duration-300"
              style={{ width: `${Math.max(5, pct)}%` }}
            />
          </div>
        </div>

        <div className="shrink-0 rounded-xl bg-white border border-slate-200 px-2.5 py-1 text-xs font-extrabold text-slate-700 shadow-sm">
          {isEndless
            ? `${formatDigits(index + 1, digits)} / ∞`
            : `${formatDigits(index + 1, digits)}/${formatDigits(questions.length, digits)}`}
        </div>

        {isEndless && (
          <button
            type="button"
            onClick={finishSession}
            className="shrink-0 rounded-xl bg-sunny-100 border border-sunny-300 px-2.5 py-1 text-xs font-extrabold text-sunny-700 active:scale-95"
          >
            {lang === 'ar' ? 'إنهاء' : 'Done'}
          </button>
        )}
      </div>

      {/* Compact Main Question Card */}
      <div className="math-card p-3 sm:p-5">
        {/* Topic + Level + Streak Row */}
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${topicMeta.softBg} ${topicMeta.textColor}`}
          >
            <TopicIcon name={topicMeta.icon} className="h-3 w-3" />
            <span>{topicMeta.shortName[lang]}</span>
          </div>

          <div className="flex items-center gap-1.5">
            {streak >= 2 && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-coral-50 px-2 py-0.5 text-[11px] font-extrabold text-coral-600 animate-pop-in">
                <Flame className="h-3 w-3 fill-coral-500" />
                {formatDigits(streak, digits)}
              </span>
            )}
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-extrabold text-slate-600">
              {lang === 'ar'
                ? `م${formatDigits(currentQuestion.level, digits)}`
                : `Lv${currentQuestion.level}`}
            </span>
          </div>
        </div>

        {/* Prompt Text */}
        <p className="text-center text-xs sm:text-sm font-bold text-slate-600 leading-snug">
          {currentQuestion.prompt[lang]}
        </p>

        {/* Big Focal Question Expression (hidden for pure clock/count visual questions so there's zero clutter!) */}
        {currentQuestion.visual?.mode !== 'clock' &&
          currentQuestion.visual?.mode !== 'count' && (
            <div
              dir={currentQuestion.displayLtr ? 'ltr' : lang === 'ar' ? 'rtl' : 'ltr'}
              className={`mt-2 rounded-2xl bg-slate-50 border border-slate-100 px-2.5 py-3 sm:py-4 text-center font-black text-slate-900 select-text ${
                currentQuestion.topic === 'words_to_number'
                  ? 'text-xl sm:text-3xl leading-snug'
                  : 'text-2xl sm:text-4xl tracking-wide'
              }`}
            >
              {displayMain}
            </div>
          )}

        {currentQuestion.displaySub && currentQuestion.displaySub[lang] && (
          <p className="mt-1 text-center text-[11px] font-bold text-slate-500">
            {currentQuestion.displaySub[lang]}
          </p>
        )}

        {/* Compact Visual Emoji Helper & Clock Face for young kids */}
        <VisualAid question={currentQuestion} digits={digits} />

        {/* Compact Toolbar: Hint, Scratchpad & Keyboard Toggle */}
        <div className="mt-2 flex items-center justify-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => {
              playTapSound(sound);
              setShowHint((h) => !h);
            }}
            className="inline-flex items-center gap-1 rounded-full bg-sunny-50 border border-sunny-200 px-2.5 py-1 text-[11px] font-extrabold text-sunny-700 active:scale-95"
          >
            <Lightbulb className="h-3 w-3" />
            {lang === 'ar' ? 'تلميح' : 'Hint'}
          </button>

          <button
            type="button"
            onClick={() => setScratchOpen(true)}
            className="inline-flex items-center gap-1 rounded-full bg-brand-50 border border-brand-200 px-2.5 py-1 text-[11px] font-extrabold text-brand-700 active:scale-95"
          >
            <PenTool className="h-3 w-3" />
            {lang === 'ar' ? 'مسودة' : 'Draw'}
          </button>

          {currentQuestion.inputKind !== 'symbol' &&
            currentQuestion.inputKind !== 'words' &&
            currentAnswerMode === 'input' &&
            !answered && (
              <button
                type="button"
                onClick={() => setUseNativeKeyboard((v) => !v)}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2.5 py-1 text-[11px] font-extrabold text-slate-600 active:scale-95"
              >
                <Keyboard className="h-3 w-3" />
                {useNativeKeyboard
                  ? lang === 'ar'
                    ? 'الأرقام'
                    : 'Pad'
                  : lang === 'ar'
                  ? 'كيبورد'
                  : 'Keys'}
              </button>
            )}
        </div>

        {/* Compact Inline Hint */}
        {showHint && (
          <div className="mt-2 rounded-xl bg-sunny-50 border border-sunny-200 px-2.5 py-1.5 text-[11px] sm:text-xs font-bold text-slate-700 text-center animate-pop-in">
            💡 {currentQuestion.hint[lang]}
          </div>
        )}
      </div>

      {/* Answer Interaction Area (Replaced cleanly by feedback once answered → zero scroll!) */}
      {!answered ? (
        <div className="space-y-2">
          {/* MULTIPLE CHOICE */}
          {currentAnswerMode === 'choice' && currentQuestion.choices && (
            <div
              className={`grid gap-2 ${
                currentQuestion.topic === 'number_to_words'
                  ? 'grid-cols-1'
                  : currentQuestion.inputKind === 'symbol'
                  ? 'grid-cols-1 sm:grid-cols-3'
                  : 'grid-cols-2'
              }`}
            >
              {currentQuestion.choices.map((ch) => (
                <button
                  key={ch.value}
                  type="button"
                  onClick={() => {
                    setInputValue(ch.value);
                    submitAnswer(ch.value, true);
                  }}
                  className={`min-h-[52px] rounded-2xl px-3 py-2.5 text-center font-black border-2 border-b-4 bg-white border-slate-200 border-b-slate-300 text-slate-800 hover:border-brand-300 hover:bg-brand-50/40 transition-all active:translate-y-0.5 active:border-b-2 ${
                    currentQuestion.topic === 'number_to_words'
                      ? 'text-sm sm:text-base'
                      : 'text-lg sm:text-2xl'
                  }`}
                >
                  {currentQuestion.topic === 'number_to_words'
                    ? ch.label[lang]
                    : currentQuestion.inputKind === 'symbol'
                    ? ch.label[lang]
                    : formatDigits(ch.label[lang], digits)}
                </button>
              ))}
            </div>
          )}

          {/* WORD WRITING (Compact Mobile Word-Builder Chips + Free Type Toggle) */}
          {currentAnswerMode === 'input' && currentQuestion.inputKind === 'words' && (
            <div className="math-card p-3 space-y-2.5">
              <div className="min-h-[46px] rounded-2xl border-2 border-brand-200 bg-brand-50/50 px-3 py-2 text-center text-base font-black text-brand-800 flex items-center justify-center">
                {useFreeTextWords ? (
                  <input
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && inputValue.trim()) submitAnswer(inputValue, false);
                    }}
                    placeholder={lang === 'ar' ? 'اكتب الرقم بالحروف...' : 'Type number words...'}
                    className="w-full bg-transparent text-center text-base font-black outline-none placeholder:text-brand-300"
                  />
                ) : inputValue ? (
                  <span>{inputValue}</span>
                ) : (
                  <span className="text-xs font-bold text-slate-400">
                    {lang === 'ar'
                      ? 'اضغط على الكلمات بالترتيب 👇'
                      : 'Tap the words in order 👇'}
                  </span>
                )}
              </div>

              {!useFreeTextWords && (
                <div className="flex flex-wrap justify-center gap-1.5">
                  {activeWordBank.map((token, idx) => {
                    const chosen = selectedWordTokens.includes(idx);
                    return (
                      <button
                        key={`${token}-${idx}`}
                        type="button"
                        onClick={() => toggleWordChip(idx)}
                        className={`rounded-xl border-2 border-b-4 px-3 py-2 text-xs sm:text-sm font-extrabold transition active:translate-y-0.5 active:border-b-2 ${
                          chosen
                            ? 'bg-brand-600 border-brand-800 text-white'
                            : 'bg-white border-slate-200 text-slate-800'
                        }`}
                      >
                        {token}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setUseFreeTextWords((v) => !v);
                    setSelectedWordTokens([]);
                    setInputValue('');
                  }}
                  className="text-[11px] font-extrabold text-brand-600 hover:underline inline-flex items-center gap-1"
                >
                  <Keyboard className="h-3 w-3" />
                  {useFreeTextWords
                    ? lang === 'ar'
                      ? 'أزرار الكلمات'
                      : 'Word buttons'
                    : lang === 'ar'
                    ? 'اكتب بنفسي'
                    : 'Type myself'}
                </button>

                {!useFreeTextWords && inputValue && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedWordTokens([]);
                      setInputValue('');
                    }}
                    className="text-[11px] font-extrabold text-coral-600"
                  >
                    {lang === 'ar' ? 'مسح' : 'Clear'}
                  </button>
                )}
              </div>

              <button
                type="button"
                disabled={!inputValue.trim()}
                onClick={() => submitAnswer(inputValue, false)}
                className="btn-mint w-full h-12 text-base"
              >
                <Check className="h-5 w-5 stroke-[3]" />
                <span>{lang === 'ar' ? 'تحقق من الإجابة' : 'Check Answer'}</span>
              </button>
            </div>
          )}

          {/* NUMERIC / FRACTION / DECIMAL INPUT */}
          {currentAnswerMode === 'input' &&
            currentQuestion.inputKind !== 'words' &&
            currentQuestion.inputKind !== 'symbol' && (
              <div className="space-y-2">
                <div className="rounded-2xl border-2 border-brand-300 bg-white px-3 py-2 text-center shadow-sm">
                  {useNativeKeyboard ? (
                    <input
                      dir="ltr"
                      type="text"
                      inputMode={currentQuestion.inputKind === 'fraction' ? 'text' : 'decimal'}
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && inputValue.trim()) submitAnswer(inputValue, false);
                      }}
                      placeholder={
                        currentQuestion.inputKind === 'fraction'
                          ? lang === 'ar'
                            ? 'مثال: 3/4'
                            : 'e.g. 3/4'
                          : lang === 'ar'
                          ? 'اكتب إجابتك...'
                          : 'Enter answer...'
                      }
                      className="w-full text-center text-2xl font-black text-brand-700 outline-none bg-transparent placeholder:text-slate-300"
                    />
                  ) : (
                    <div
                      dir="ltr"
                      className="min-h-[34px] text-2xl sm:text-3xl font-black text-brand-700 tracking-wider flex items-center justify-center"
                    >
                      {inputValue ? (
                        formatDigits(inputValue, digits)
                      ) : (
                        <span className="text-sm font-bold text-slate-300">
                          {currentQuestion.inputKind === 'fraction'
                            ? lang === 'ar'
                              ? 'مثال: 3/4'
                              : 'e.g. 3/4'
                            : lang === 'ar'
                            ? 'اكتب الإجابة بالأرقام 👇'
                            : 'Tap numbers below 👇'}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {useNativeKeyboard ? (
                  <button
                    type="button"
                    disabled={!inputValue.trim()}
                    onClick={() => submitAnswer(inputValue, false)}
                    className="btn-mint w-full h-12 text-base"
                  >
                    <Check className="h-5 w-5 stroke-[3]" />
                    <span>{lang === 'ar' ? 'تحقق من الإجابة' : 'Check Answer'}</span>
                  </button>
                ) : (
                  <NumericKeypad
                    value={inputValue}
                    onChange={setInputValue}
                    onSubmit={() => submitAnswer(inputValue, false)}
                    inputKind={currentQuestion.inputKind}
                    lang={lang}
                    digits={digits}
                    sound={sound}
                    allowNegative={allowNeg}
                    allowDecimal={allowDec}
                  />
                )}
              </div>
            )}
        </div>
      ) : (
        /* COMPACT CELEBRATION FEEDBACK & NEXT BUTTON (replaces keypad → ZERO scroll!) */
        <div
          className={`rounded-3xl border-2 p-4 space-y-3 animate-pop-in shadow-sm ${
            isCorrect
              ? 'bg-mint-50 border-mint-300'
              : 'bg-coral-50 border-coral-300'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {isCorrect ? (
              <CheckCircle2 className="h-9 w-9 shrink-0 text-mint-600 animate-wiggle" />
            ) : (
              <XCircle className="h-9 w-9 shrink-0 text-coral-600" />
            )}
            <div className="min-w-0 flex-1">
              <div
                className={`text-lg font-black ${
                  isCorrect ? 'text-mint-700' : 'text-coral-600'
                }`}
              >
                {isCorrect
                  ? cheerPhrase || (lang === 'ar' ? 'أحسنت يا بطل! 🎈' : 'Awesome! 🎈')
                  : lang === 'ar'
                  ? 'إجابة قريبة! تعلّم الحل:'
                  : 'Nice try! Correct answer:'}
              </div>

              {!isCorrect && (
                <div className="mt-1 text-sm font-black text-slate-900">
                  <span className="inline-block rounded-lg bg-white px-2.5 py-0.5 text-brand-700 border border-slate-200">
                    {currentQuestion.topic === 'number_to_words'
                      ? currentQuestion.answerDisplay[lang]
                      : formatDigits(currentQuestion.answerDisplay[lang], digits)}
                  </span>
                </div>
              )}

              <p className="mt-1 text-xs sm:text-sm font-bold text-slate-700 leading-relaxed">
                {formatDigits(currentQuestion.explanation[lang], digits)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleNext}
            className={`w-full h-14 text-base sm:text-lg ${
              isCorrect ? 'btn-mint' : 'btn-primary'
            }`}
          >
            <span>
              {!isEndless && index + 1 >= questions.length
                ? lang === 'ar'
                  ? 'شاهد النتيجة والنجوم!'
                  : 'See My Score!'
                : lang === 'ar'
                ? 'السؤال التالي'
                : 'Next Question'}
            </span>
            {!isEndless && index + 1 >= questions.length ? (
              <Sparkles className="h-5 w-5" />
            ) : (
              <NextArrow className="h-5 w-5" />
            )}
          </button>
        </div>
      )}

      {/* Hand Scratchpad Drawer */}
      <ScratchpadDrawer
        open={scratchOpen}
        onClose={() => setScratchOpen(false)}
        lang={lang}
        promptHint={displayMain}
      />
    </div>
  );
}

export default function PracticePage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-lg mx-auto py-16 text-center font-bold text-slate-500">
          جارٍ التحميل...
        </div>
      }
    >
      <PracticeContent />
    </Suspense>
  );
}
