'use client';

import { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { CheckCircle2, ChevronLeft, ChevronRight, Eraser, Trash2, Volume2 } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { playCorrectSound, playTapSound, speakPronunciation } from '@/lib/audio';
import { formatDigits } from '@/lib/digits';
import { numberToArabicWords, numberToEnglishWords } from '@/lib/number-words';

type TraceMode = 'digits' | 'en_words' | 'ar_words' | 'symbols';

const TRACE_DIGITS = Array.from({ length: 100 }, (_, i) => String(i + 1));
const TRACE_SYMBOLS = ['+', '−', '×', '÷', '=', '<', '>'];
const TRACE_WORDS_NUMS = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
  11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
  30, 40, 50, 60, 70, 80, 90, 100,
];
const BRUSH_COLORS = ['#4F46E5', '#E11D48', '#059669', '#D97706', '#0EA5E9', '#1E293B'];

export default function TracePage() {
  const { lang, digits, sound, progress, incrementTraced } = useApp();
  const [mode, setMode] = useState<TraceMode>('digits');
  const [itemIndex, setItemIndex] = useState(1);
  const [brushColor, setBrushColor] = useState('#4F46E5');
  const [brushSize, setBrushSize] = useState(12);
  const [eraser, setEraser] = useState(false);
  const [hasInk, setHasInk] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastRef = useRef<{ x: number; y: number } | null>(null);

  const items =
    mode === 'digits'
      ? TRACE_DIGITS.map((d) => ({
          display: formatDigits(d, digits),
          speak: numberToEnglishWords(Number(d)),
          labelAr: `${formatDigits(d, digits)} = ${numberToArabicWords(Number(d))} (${numberToEnglishWords(Number(d))})`,
          labelEn: `${d} = ${numberToEnglishWords(Number(d))}`,
        }))
      : mode === 'en_words'
      ? TRACE_WORDS_NUMS.map((n) => ({
          display: numberToEnglishWords(n),
          speak: numberToEnglishWords(n),
          labelAr: `${formatDigits(n, digits)} = ${numberToEnglishWords(n)} (${numberToArabicWords(n)})`,
          labelEn: `${n} = ${numberToEnglishWords(n)}`,
        }))
      : mode === 'ar_words'
      ? TRACE_WORDS_NUMS.map((n) => ({
          display: numberToArabicWords(n),
          speak: numberToEnglishWords(n),
          labelAr: `${formatDigits(n, digits)} = ${numberToArabicWords(n)}`,
          labelEn: `${n} = ${numberToArabicWords(n)}`,
        }))
      : TRACE_SYMBOLS.map((s) => ({
          display: s,
          speak: '',
          labelAr:
            s === '+'
              ? 'علامة الجمع (زائد)'
              : s === '−'
              ? 'علامة الطرح (ناقص)'
              : s === '×'
              ? 'علامة الضرب (في)'
              : s === '÷'
              ? 'علامة القسمة (على)'
              : s === '='
              ? 'علامة يساوي'
              : s === '<'
              ? 'أصغر من'
              : 'أكبر من',
          labelEn:
            s === '+'
              ? 'Plus (Add)'
              : s === '−'
              ? 'Minus (Subtract)'
              : s === '×'
              ? 'Times (Multiply)'
              : s === '÷'
              ? 'Divide'
              : s === '='
              ? 'Equals'
              : s === '<'
              ? 'Less than'
              : 'Greater than',
        }));

  const safeIdx = Math.min(itemIndex, items.length - 1);
  const current = items[safeIdx];

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(dpr, dpr);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
      }
      setHasInk(false);
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [mode, digits]);

  useEffect(() => {
    clearCanvas();
  }, [safeIdx, mode]);

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pos = getPos(e);
    lastRef.current = pos;
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.beginPath();
      ctx.globalCompositeOperation = eraser ? 'destination-out' : 'source-over';
      ctx.fillStyle = brushColor;
      ctx.arc(pos.x, pos.y, (eraser ? 28 : brushSize) / 2, 0, Math.PI * 2);
      ctx.fill();
      setHasInk(true);
    }
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || !lastRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e);
    ctx.beginPath();
    ctx.globalCompositeOperation = eraser ? 'destination-out' : 'source-over';
    ctx.strokeStyle = brushColor;
    ctx.lineWidth = eraser ? 28 : brushSize;
    ctx.moveTo(lastRef.current.x, lastRef.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    lastRef.current = pos;
  };

  const handleUp = () => {
    drawingRef.current = false;
    lastRef.current = null;
  };

  const markDone = () => {
    incrementTraced();
    playCorrectSound(sound);
    confetti({ particleCount: 40, spread: 55, origin: { y: 0.7 } });
    setItemIndex((i) => (i + 1) % items.length);
  };

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div className="text-center">
        <h1 className="text-2xl font-black text-slate-900">
          {lang === 'ar' ? 'سبورة كتابة وتتبع الأرقام والحروف' : 'Write & Trace Pad'}
        </h1>
        <p className="text-xs sm:text-sm font-semibold text-slate-500 mt-1">
          {lang === 'ar'
            ? `ارسم بإصبعك فوق الشكل الرمادي • أتقنت ${formatDigits(progress.tracedCount, digits)} تدريب`
            : `Trace over the guide with your finger • ${progress.tracedCount} practiced`}
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-white p-1.5 shadow-sm border border-slate-100">
        {(
          [
            { id: 'digits', ar: '1–100', en: '1–100' },
            { id: 'en_words', ar: 'English', en: 'English' },
            { id: 'ar_words', ar: 'عربي', en: 'Arabic' },
            { id: 'symbols', ar: '+ − ×', en: '+ − ×' },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              playTapSound(sound);
              setMode(m.id);
              setItemIndex(0);
            }}
            className={`rounded-xl py-2.5 text-xs sm:text-sm font-extrabold transition ${
              mode === m.id
                ? 'bg-brand-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {m[lang]}
          </button>
        ))}
      </div>

      {/* Horizontal Item Selector Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {items.map((item, idx) => (
          <button
            key={`${mode}-${idx}`}
            type="button"
            onClick={() => {
              playTapSound(sound);
              setItemIndex(idx);
            }}
            className={`shrink-0 rounded-2xl border-2 px-3.5 py-2 text-sm font-black transition ${
              safeIdx === idx
                ? 'border-coral-400 bg-coral-50 text-coral-600'
                : 'border-slate-100 bg-white text-slate-600'
            }`}
          >
            {item.display}
          </button>
        ))}
      </div>

      {/* Main Tracing Canvas Card */}
      <div className="math-card p-3 sm:p-4 space-y-3">
        <div className="flex items-center justify-between px-1">
          <button
            type="button"
            onClick={() => setItemIndex((i) => (i - 1 + items.length) % items.length)}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 active:scale-95"
          >
            {lang === 'ar' ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
          </button>

          <div className="text-center flex flex-col items-center gap-1">
            <div className="text-sm sm:text-base font-black text-brand-700">
              {lang === 'ar' ? current.labelAr : current.labelEn}
            </div>
            {current.speak && (
              <button
                type="button"
                onClick={() => speakPronunciation(current.speak, 'en')}
                className="inline-flex items-center gap-1 rounded-full bg-coral-50 border border-coral-200 px-3 py-0.5 text-[11px] font-extrabold text-coral-600 active:scale-95"
              >
                <Volume2 className="h-3 w-3" />
                {lang === 'ar' ? 'اسمع النطق' : 'Listen'}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setItemIndex((i) => (i + 1) % items.length)}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 active:scale-95"
          >
            {lang === 'ar' ? <ChevronLeft className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
          </button>
        </div>

        {/* Drawing Pad with Ruled Notebook Lines + Ghost Guide */}
        <div className="relative h-72 sm:h-80 w-full overflow-hidden rounded-3xl border-2 border-dashed border-brand-200 bg-slate-50/40 select-none">
          {/* Notebook Guide Lines */}
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-evenly py-6">
            <div className="border-t border-skyfun-200/70" />
            <div className="border-t border-dashed border-coral-300/60" />
            <div className="border-t border-skyfun-200/70" />
          </div>

          {/* Ghost Tracing Guide */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-4">
            <span
              className={`font-black text-slate-300/75 text-center leading-none ${
                mode === 'en_words' || mode === 'ar_words'
                  ? 'text-5xl sm:text-6xl'
                  : 'text-[120px] sm:text-[155px]'
              }`}
              style={{
                WebkitTextStroke:
                  mode === 'en_words' || mode === 'ar_words'
                    ? '2px rgba(99,102,241,0.22)'
                    : '3px rgba(99,102,241,0.22)',
              }}
            >
              {current.display}
            </span>
          </div>

          <canvas
            ref={canvasRef}
            onPointerDown={handleDown}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            onPointerCancel={handleUp}
            className="relative z-10 h-full w-full cursor-crosshair"
            style={{ touchAction: 'none' }}
          />
        </div>

        {/* Colors + Brush Tools */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5">
            {BRUSH_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setBrushColor(c);
                  setEraser(false);
                }}
                className={`h-8 w-8 rounded-full border-2 transition ${
                  !eraser && brushColor === c ? 'scale-110 border-slate-900 ring-2 ring-slate-200' : 'border-white shadow'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {[8, 14, 22].map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => {
                  setBrushSize(size);
                  setEraser(false);
                }}
                className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                  !eraser && brushSize === size
                    ? 'border-brand-400 bg-brand-50'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <span
                  className="rounded-full bg-slate-700"
                  style={{ width: size / 1.4, height: size / 1.4 }}
                />
              </button>
            ))}

            <button
              type="button"
              onClick={() => setEraser(!eraser)}
              className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                eraser ? 'border-brand-400 bg-brand-100 text-brand-700' : 'border-slate-200 bg-white text-slate-600'
              }`}
              title={lang === 'ar' ? 'ممحاة' : 'Eraser'}
            >
              <Eraser className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={clearCanvas}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-coral-600"
              title={lang === 'ar' ? 'مسح' : 'Clear'}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Done Button */}
        <button
          type="button"
          disabled={!hasInk}
          onClick={markDone}
          className="btn-mint w-full h-13 py-3.5 text-base"
        >
          <CheckCircle2 className="h-5 w-5" />
          <span>{lang === 'ar' ? 'أحسنت! التالي ⭐' : 'Great! Next ⭐'}</span>
        </button>
      </div>
    </div>
  );
}
