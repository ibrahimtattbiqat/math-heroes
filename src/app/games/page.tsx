'use client';

import confetti from 'canvas-confetti';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Car,
  RotateCcw,
  Star,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { CelebrationOverlay } from '@/components/CelebrationOverlay';
import {
  BarModelVisual,
  MoneyVisual,
  NumberBondVisual,
  NumberLineVisual,
  ShapeVisual,
  SubitizingDotsVisual,
} from '@/components/MathVisuals';
import {
  getFirstName,
  pickCheerPhrase,
  playCelebrateSound,
  playCorrectSound,
  playTapSound,
  playWrongSound,
} from '@/lib/audio';
import { formatDigits } from '@/lib/digits';
import { generateQuestion, getLocalizedDisplay } from '@/lib/math-engine';
import { getAvatarById } from '@/lib/rewards';
import { Question, TopicId } from '@/lib/types';

type GameKind = 'menu' | 'racer' | 'bridge';
type PackId = 'mixed' | 'add_sub' | 'visual_sense' | 'shapes_money';

const PACKS: Array<{
  id: PackId;
  emoji: string;
  label: { ar: string; en: string };
  topics: TopicId[];
}> = [
  {
    id: 'mixed',
    emoji: '🎲',
    label: { ar: 'عشوائي ممتع', en: 'Fun Mix' },
    topics: ['addition', 'subtraction', 'subitizing', 'number_bonds', 'count_objects', 'shapes', 'money'],
  },
  {
    id: 'add_sub',
    emoji: '➕',
    label: { ar: 'جمع وطرح', en: 'Add & Sub' },
    topics: ['addition', 'subtraction', 'fact_families'],
  },
  {
    id: 'visual_sense',
    emoji: '👀',
    label: { ar: 'ذكاء الأرقام', en: 'Dots & Bonds' },
    topics: ['subitizing', 'number_bonds', 'count_objects'],
  },
  {
    id: 'shapes_money',
    emoji: '💰',
    label: { ar: 'أشكال وفلوس', en: 'Shapes & Money' },
    topics: ['shapes', 'money', 'measurement'],
  },
];

function makeChoiceQuestion(packId: PackId): { q: Question; gates: Array<{ value: string; label: string }> } {
  const pack = PACKS.find((p) => p.id === packId) || PACKS[0];
  for (let tries = 0; tries < 25; tries++) {
    const t = pack.topics[Math.floor(Math.random() * pack.topics.length)];
    const lvl = (Math.random() < 0.7 ? 1 : 2) as 1 | 2;
    const q = generateQuestion('explorers', t, lvl);
    if (q.choices && q.choices.length >= 3) {
      const right = q.choices.find((c) => c.value === q.answer);
      const wrongs = q.choices.filter((c) => c.value !== q.answer);
      if (right && wrongs.length >= 2) {
        const picked = [right, wrongs[0], wrongs[1]].sort(() => Math.random() - 0.5);
        return {
          q,
          gates: picked.map((c) => ({ value: c.value, label: c.label.en })),
        };
      }
    }
  }
  // Guaranteed fallback question
  const a = 2 + Math.floor(Math.random() * 5);
  const b = 1 + Math.floor(Math.random() * 5);
  const sum = a + b;
  const fallback: Question = {
    id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    topic: 'addition',
    ageGroup: 'explorers',
    level: 1,
    prompt: { ar: 'كم يساوي؟', en: 'What is the answer?' },
    display: `${a} + ${b} = ?`,
    displayLtr: true,
    inputKind: 'number',
    answer: String(sum),
    answerDisplay: { ar: String(sum), en: String(sum) },
    choices: [sum, sum + 1, Math.max(0, sum - 1)].map((v) => ({
      value: String(v),
      label: { ar: String(v), en: String(v) },
    })),
    hint: { ar: 'عد من الرقم الأكبر!', en: 'Count up from the bigger number!' },
    explanation: { ar: `${a} + ${b} = ${sum}`, en: `${a} + ${b} = ${sum}` },
  };
  const gates = (fallback.choices || [])
    .map((c) => ({ value: c.value, label: c.label.en }))
    .sort(() => Math.random() - 0.5);
  return { q: fallback, gates };
}

function MiniVisual({ q, digits, lang }: { q: Question; digits: 'western' | 'arabic'; lang: 'ar' | 'en' }) {
  if (!q.visual) return null;
  const v = q.visual;
  if (v.mode === 'subitizing') {
    return (
      <div className="flex justify-center py-0.5">
        <SubitizingDotsVisual count={v.count} secondCount={v.secondCount} pattern={v.subPattern} target={v.subTarget} />
      </div>
    );
  }
  if (v.mode === 'numberbond') {
    return (
      <div className="flex justify-center py-0.5">
        <NumberBondVisual
          whole={v.nbWhole ?? null}
          partA={v.nbPartA ?? null}
          partB={v.nbPartB ?? null}
          digits={digits}
        />
      </div>
    );
  }
  if (v.mode === 'barmodel' && v.bmParts) {
    return (
      <div className="w-full max-w-xs mx-auto py-0.5">
        <BarModelVisual total={v.bmTotal ?? null} parts={v.bmParts} digits={digits} lang={lang} />
      </div>
    );
  }
  if (v.mode === 'numberline' && typeof v.nlStart === 'number' && typeof v.nlDelta === 'number') {
    return (
      <div className="w-full max-w-sm mx-auto">
        <NumberLineVisual start={v.nlStart} delta={v.nlDelta} max={v.nlMax ?? 20} digits={digits} />
      </div>
    );
  }
  if (v.mode === 'shape' && v.shape) {
    return (
      <div className="flex justify-center">
        <ShapeVisual shape={v.shape} color={v.shapeColor} size={74} />
      </div>
    );
  }
  if (v.mode === 'money' && v.bills) {
    return (
      <div className="flex justify-center">
        <MoneyVisual bills={v.bills} digits={digits} lang={lang} />
      </div>
    );
  }
  if (v.mode === 'count' || v.mode === 'tenframe') {
    const items = Array.from({ length: Math.min(v.count, 12) });
    return (
      <div className="flex flex-wrap justify-center gap-1 max-w-[240px] mx-auto text-2xl leading-none">
        {items.map((_, i) => (
          <span key={i}>{v.emoji}</span>
        ))}
      </div>
    );
  }
  return null;
}

export default function GamesPage() {
  const { lang, digits, sound, progress, setFocusMode, recordAnswer } = useApp();
  const [game, setGame] = useState<GameKind>('menu');
  const [pack, setPack] = useState<PackId>('mixed');
  const [current, setCurrent] = useState<{ q: Question; gates: Array<{ value: string; label: string }> } | null>(null);
  const [lane, setLane] = useState<0 | 1 | 2>(1);
  const [status, setStatus] = useState<'idle' | 'zoom' | 'bump' | 'done'>('idle');
  const [wrongVal, setWrongVal] = useState('');
  const [planks, setPlanks] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [cheerPhrase, setCheerPhrase] = useState('');
  const [truckCrossed, setTruckCrossed] = useState(false);
  const wakeRef = useRef<{ release: () => Promise<void> } | null>(null);

  const firstName = getFirstName(progress.preferences.childName, lang);
  const avatar = getAvatarById(progress.preferences.activeAvatar);
  const customVoiceUrls = useMemo(
    () => (progress.customVoices ?? []).map((v) => v.dataUrl),
    [progress.customVoices]
  );

  // Focus mode while actively playing either mini-game
  useEffect(() => {
    const active = game !== 'menu';
    setFocusMode(active);
    return () => setFocusMode(false);
  }, [game, setFocusMode]);

  // Keep phone screen awake during gameplay
  useEffect(() => {
    if (game === 'menu') return;
    let alive = true;
    const lockScreen = async () => {
      try {
        const nav = navigator as unknown as {
          wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> };
        };
        if (nav.wakeLock) {
          const l = await nav.wakeLock.request('screen');
          if (!alive) l.release().catch(() => {});
          else wakeRef.current = l;
        }
      } catch {
        // ignore unsupported
      }
    };
    lockScreen();
    return () => {
      alive = false;
      if (wakeRef.current) {
        wakeRef.current.release().catch(() => {});
        wakeRef.current = null;
      }
    };
  }, [game]);

  const nextRound = useCallback((p: PackId) => {
    setCurrent(makeChoiceQuestion(p));
    setStatus('idle');
    setWrongVal('');
  }, []);

  const startGame = (kind: 'racer' | 'bridge') => {
    playTapSound(sound);
    setGame(kind);
    setScore(0);
    setStreak(0);
    setPlanks(0);
    setLane(1);
    setTruckCrossed(false);
    nextRound(pack);
  };

  const handlePick = (idx: 0 | 1 | 2, value: string) => {
    if (!current || status !== 'idle') return;
    setLane(idx);
    const isRight = value === current.q.answer;

    if (isRight) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setScore((s) => s + 1);
      setStatus('zoom');
      const phrase = pickCheerPhrase(lang, firstName);
      setCheerPhrase(phrase);
      setCelebrateKey((k) => k + 1);
      playCorrectSound(sound, nextStreak, lang, phrase, customVoiceUrls);
      recordAnswer(current.q, true, value, nextStreak);

      if (game === 'bridge') {
        const nextPlanks = Math.min(5, planks + 1);
        setPlanks(nextPlanks);
        if (nextPlanks >= 5) {
          window.setTimeout(() => {
            setTruckCrossed(true);
            setStatus('done');
            playCelebrateSound(
              sound,
              lang,
              lang === 'ar' ? `مبروك يا ${firstName}! الجسر اكتمل!` : `Yay ${firstName}! Bridge complete!`
            );
            confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
          }, 550);
          return;
        }
      }

      window.setTimeout(() => {
        nextRound(pack);
      }, 950);
    } else {
      setStreak(0);
      setWrongVal(value);
      setStatus('bump');
      playWrongSound(sound);
      recordAnswer(current.q, false, value, 0);
    }
  };

  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;
  const lanePositions = ['16.6%', '50%', '83.3%'];

  if (game === 'menu') {
    return (
      <div className="w-full max-w-2xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 active:scale-95"
          >
            <BackIcon className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900">
              {lang === 'ar' ? 'ألعاب ذكية وخفيفة 🎮' : 'Fun Learning Games 🎮'}
            </h1>
            <p className="text-xs font-bold text-slate-500">
              {lang === 'ar'
                ? 'فكّر بهدوء وحل عشان العربية تتحرك والجسر يكمل!'
                : 'Solve calmly to steer the car & build the bridge!'}
            </p>
          </div>
        </div>

        {/* Topic Pack Chips */}
        <div className="flex flex-wrap gap-2">
          {PACKS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                playTapSound(sound);
                setPack(p.id);
              }}
              className={`rounded-full px-3.5 py-2 text-xs font-extrabold border-2 transition active:scale-[0.96] ${
                pack === p.id
                  ? 'bg-brand-600 border-brand-700 text-white shadow-sm'
                  : 'bg-white border-slate-200 text-slate-700'
              }`}
            >
              {p.emoji} {p.label[lang]}
            </button>
          ))}
        </div>

        {/* 2 Learning-First Games */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <button
            type="button"
            onClick={() => startGame('racer')}
            className="text-start rounded-[28px] bg-gradient-to-br from-skyfun-500 to-brand-600 p-5 text-white shadow-card border-b-4 border-brand-800 active:scale-[0.97] transition-transform space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-5xl">🚗</span>
              <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-black">
                {lang === 'ar' ? '3 بوابات' : '3 Gates'}
              </span>
            </div>
            <div>
              <h2 className="text-xl font-black">
                {lang === 'ar' ? 'سباق البوابات' : 'Gate Racer'}
              </h2>
              <p className="text-xs font-semibold text-white/90 mt-1">
                {lang === 'ar'
                  ? 'اختر البوابة الصح عشان عربية أحمد تنطلق بالتوربو!'
                  : 'Tap the right answer gate so Ahmed’s car zooms through!'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => startGame('bridge')}
            className="text-start rounded-[28px] bg-gradient-to-br from-amber-500 to-orange-500 p-5 text-white shadow-card border-b-4 border-amber-700 active:scale-[0.97] transition-transform space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-5xl">🌉</span>
              <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-black">
                {lang === 'ar' ? '5 ألواح للكنز' : '5 Planks'}
              </span>
            </div>
            <div>
              <h2 className="text-xl font-black">
                {lang === 'ar' ? 'باني الجسور' : 'Bridge Builder'}
              </h2>
              <p className="text-xs font-semibold text-white/90 mt-1">
                {lang === 'ar'
                  ? 'كل إجابة صح تبني لوح في الجسر عشان الشاحنة تعدّي للكنز!'
                  : 'Each right answer adds a plank until the truck reaches the treasure!'}
              </p>
            </div>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-2.5 pb-2">
      <CelebrationOverlay triggerKey={celebrateKey} phrase={cheerPhrase} big={status === 'done'} lang={lang} />

      {/* Minimal Focus Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            playTapSound(sound);
            setGame('menu');
          }}
          className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 active:scale-95"
          aria-label="Back"
        >
          <BackIcon className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 rounded-full bg-white border border-slate-200 px-3.5 py-1.5 text-xs font-black text-slate-800 shadow-sm">
          <span>{game === 'racer' ? '🚗' : '🌉'}</span>
          <span>
            {game === 'racer'
              ? lang === 'ar'
                ? 'سباق البوابات'
                : 'Gate Racer'
              : `${formatDigits(planks, digits)}/5`}
          </span>
        </div>
        <div className="inline-flex items-center gap-1 rounded-full bg-sunny-50 border border-sunny-300 px-3 py-1.5 text-xs font-black text-amber-700">
          <Star className="h-3.5 w-3.5 fill-sunny-400 text-sunny-500" />
          {formatDigits(score, digits)}
        </div>
      </div>

      {/* Bridge Complete Celebration */}
      {status === 'done' && game === 'bridge' ? (
        <div className="math-card p-6 text-center space-y-4">
          <div className="text-6xl animate-wiggle">🏆</div>
          <h2 className="text-2xl font-black text-slate-900">
            {lang === 'ar' ? `برافو يا ${firstName}! الجسر اكتمل!` : `Yay, ${firstName}! Bridge Complete!`}
          </h2>
          <p className="text-sm font-bold text-slate-500">
            {lang === 'ar' ? 'الشاحنة وصلت لصندوق الكنز بسلامة!' : 'The truck crossed safely to the treasure chest!'}
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <button type="button" onClick={() => startGame('bridge')} className="btn-sunny flex-1 py-3.5 text-base">
              <RotateCcw className="h-4 w-4" />
              {lang === 'ar' ? 'جسر جديد!' : 'New Bridge!'}
            </button>
            <button type="button" onClick={() => setGame('menu')} className="btn-soft flex-1 py-3.5 text-base">
              {lang === 'ar' ? 'كل الألعاب' : 'All Games'}
            </button>
          </div>
        </div>
      ) : (
        current && (
          <>
            {/* Question Box (Calm & Clear) */}
            <div className="math-card p-3.5 sm:p-4 text-center space-y-2">
              <div className="flex items-center justify-center gap-2 text-xs font-bold text-slate-500">
                <span className="text-xl">{avatar.emoji}</span>
                <span>{current.q.prompt[lang]}</span>
              </div>

              <MiniVisual q={current.q} digits={digits} lang={lang} />

              {current.q.visual?.mode !== 'subitizing' &&
                current.q.visual?.mode !== 'shape' &&
                current.q.visual?.mode !== 'money' &&
                current.q.visual?.mode !== 'count' && (
                  <div dir="ltr" className="text-2xl sm:text-3xl font-black text-slate-900 leading-snug">
                    {getLocalizedDisplay(current.q, lang, digits)}
                  </div>
                )}

              {status === 'bump' && (
                <div className="rounded-2xl bg-coral-50 border border-coral-200 px-3 py-2 text-xs font-bold text-coral-700 flex flex-wrap items-center justify-center gap-2">
                  <span>
                    {lang === 'ar'
                      ? `معلش يا ${firstName}! الإجابة الصح: ${current.q.answerDisplay.ar}`
                      : `Good try, ${firstName}! Right answer: ${current.q.answerDisplay.en}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound(sound);
                      setStatus('idle');
                      setWrongVal('');
                    }}
                    className="rounded-xl bg-sunny-400 px-3 py-1 text-slate-900 font-black active:scale-95"
                  >
                    {lang === 'ar' ? 'حاول تاني' : 'Try Again'}
                  </button>
                </div>
              )}
            </div>

            {/* Game Stage: GATE RACER */}
            {game === 'racer' && (
              <div className="relative overflow-hidden rounded-[28px] bg-slate-800 border-4 border-slate-700 shadow-card select-none">
                {/* Grass borders */}
                <div className="absolute inset-y-0 left-0 w-3 bg-emerald-500" />
                <div className="absolute inset-y-0 right-0 w-3 bg-emerald-500" />

                {/* Lane divider lines */}
                <div className="absolute inset-y-0 left-1/3 w-0.5 border-l-2 border-dashed border-white/35" />
                <div className="absolute inset-y-0 left-2/3 w-0.5 border-l-2 border-dashed border-white/35" />

                {/* 3 Answer Gates */}
                <div dir="ltr" className="relative z-10 grid grid-cols-3 gap-2 px-4 pt-4 pb-2">
                  {current.gates.map((gate, i) => {
                    const isRight = gate.value === current.q.answer;
                    const isWrong = status === 'bump' && wrongVal === gate.value;
                    let cls =
                      'bg-gradient-to-b from-amber-300 to-sunny-400 border-amber-600 text-slate-900 shadow-md';
                    if (status === 'zoom' && isRight) {
                      cls = 'bg-gradient-to-b from-mint-400 to-mint-500 border-mint-700 text-white scale-105';
                    } else if (status === 'bump' && isRight) {
                      cls = 'bg-gradient-to-b from-mint-400 to-mint-500 border-mint-700 text-white ring-4 ring-mint-200';
                    } else if (isWrong) {
                      cls = 'bg-coral-400 border-coral-600 text-white opacity-85';
                    }

                    return (
                      <button
                        key={`${gate.value}-${i}`}
                        type="button"
                        disabled={status !== 'idle'}
                        onClick={() => handlePick(i as 0 | 1 | 2, gate.value)}
                        className={`h-20 rounded-2xl border-b-4 font-black text-xl sm:text-2xl flex items-center justify-center transition-transform duration-100 active:scale-[0.94] disabled:cursor-default ${cls}`}
                      >
                        {formatDigits(gate.label, digits)}
                      </button>
                    );
                  })}
                </div>

                {/* Road Track with Animated Car */}
                <div dir="ltr" className="relative h-36 sm:h-40 w-full">
                  <div
                    className={`absolute flex flex-col items-center transition-all duration-500 ease-out ${
                      status === 'zoom' ? 'bottom-[74%] scale-110' : status === 'bump' ? 'bottom-5 animate-shake' : 'bottom-5'
                    }`}
                    style={{
                      left: lanePositions[lane],
                      transform: 'translateX(-50%)',
                    }}
                  >
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-b from-coral-400 to-coral-600 border-2 border-white text-white shadow-xl">
                      <Car className="h-8 w-8" />
                    </div>
                    {status === 'zoom' && <span className="text-xl -mt-1">🔥</span>}
                  </div>
                </div>
              </div>
            )}

            {/* Game Stage: BRIDGE BUILDER */}
            {game === 'bridge' && (
              <div className="space-y-3">
                {/* River & Bridge Scene */}
                <div
                  dir="ltr"
                  className="relative overflow-hidden rounded-[28px] bg-gradient-to-b from-sky-200 via-sky-100 to-blue-400 border-4 border-sky-300 h-36 sm:h-40 shadow-card"
                >
                  {/* Sun & clouds */}
                  <span className="absolute top-2.5 right-4 text-3xl">☀️</span>
                  <span className="absolute top-3 left-10 text-2xl opacity-80">☁️</span>

                  {/* Left bank */}
                  <div className="absolute left-0 bottom-0 h-16 w-[16%] bg-emerald-500 rounded-tr-2xl border-t-4 border-emerald-400" />
                  {/* Right bank + Treasure */}
                  <div className="absolute right-0 bottom-0 h-16 w-[16%] bg-emerald-500 rounded-tl-2xl border-t-4 border-emerald-400 flex items-start justify-center">
                    <span className="text-2xl -mt-7">🎁</span>
                  </div>

                  {/* River water */}
                  <div className="absolute bottom-0 left-[15%] right-[15%] h-10 bg-gradient-to-b from-sky-400 to-blue-600 flex items-center justify-around text-white/40 text-xs font-bold">
                    <span>∿</span>
                    <span>∿</span>
                    <span>∿</span>
                    <span>∿</span>
                  </div>

                  {/* 5 Bridge Planks */}
                  <div className="absolute bottom-12 left-[16%] right-[16%] grid grid-cols-5 gap-1 h-4 px-0.5">
                    {[0, 1, 2, 3, 4].map((pIdx) => (
                      <div
                        key={pIdx}
                        className={`rounded-md transition-all duration-300 ${
                          pIdx < planks
                            ? 'bg-amber-600 border-b-4 border-amber-800 shadow-sm translate-y-0 opacity-100'
                            : 'border-2 border-dashed border-white/60 bg-white/15'
                        }`}
                      />
                    ))}
                  </div>

                  {/* Truck */}
                  <div
                    className="absolute bottom-16 text-3xl sm:text-4xl transition-all duration-700 ease-out"
                    style={{
                      left: truckCrossed ? '82%' : `${Math.min(72, 4 + planks * 13)}%`,
                    }}
                  >
                    🚚
                  </div>
                </div>

                {/* Answer Plank Buttons */}
                <div dir="ltr" className="grid grid-cols-3 gap-2.5">
                  {current.gates.map((gate, i) => {
                    const isRight = gate.value === current.q.answer;
                    const isWrong = status === 'bump' && wrongVal === gate.value;
                    let cls =
                      'bg-gradient-to-b from-amber-300 to-amber-400 border-amber-600 text-slate-900 shadow-sm';
                    if ((status === 'zoom' || status === 'bump') && isRight) {
                      cls = 'bg-mint-500 border-mint-700 text-white';
                    } else if (isWrong) {
                      cls = 'bg-coral-400 border-coral-600 text-white opacity-85';
                    }

                    return (
                      <button
                        key={`${gate.value}-${i}`}
                        type="button"
                        disabled={status !== 'idle'}
                        onClick={() => handlePick(i as 0 | 1 | 2, gate.value)}
                        className={`h-16 sm:h-20 rounded-2xl border-b-4 font-black text-xl sm:text-2xl flex items-center justify-center transition-transform duration-75 active:scale-[0.95] disabled:cursor-default ${cls}`}
                      >
                        {formatDigits(gate.label, digits)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )
      )}
    </div>
  );
}
