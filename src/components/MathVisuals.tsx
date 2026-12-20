'use client';

import { formatDigits } from '@/lib/digits';
import { BilingualText, DigitStyle, Lang, ShapeKind } from '@/lib/types';

/** Interactive-looking SVG Number Line with curved hopping arcs (frog hops + or -!) */
export function NumberLineVisual({
  start,
  delta,
  max = 20,
  digits,
}: {
  start: number;
  delta: number;
  max?: number;
  digits: DigitStyle;
}) {
  const safeMax = Math.max(10, Math.min(20, max));
  const minVal = 0;
  const padding = 20;
  const width = 320;
  const lineY = 58;
  const usable = width - padding * 2;
  const xFor = (n: number) => padding + ((n - minVal) / (safeMax - minVal)) * usable;

  const end = Math.max(minVal, Math.min(safeMax, start + delta));
  const steps = Math.abs(delta);
  const dir = delta >= 0 ? 1 : -1;
  const showAllLabels = safeMax <= 12;

  return (
    <div dir="ltr" className="mt-2 rounded-2xl bg-skyfun-50/70 border border-skyfun-100 px-2 py-1.5">
      <svg viewBox={`0 0 ${width} 82`} className="w-full h-auto max-h-[82px] select-none">
        {/* Main Axis */}
        <line
          x1={padding - 6}
          y1={lineY}
          x2={width - padding + 6}
          y2={lineY}
          stroke="#475569"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Ticks & Numbers */}
        {Array.from({ length: safeMax + 1 }).map((_, n) => {
          const x = xFor(n);
          const isKey = n === start || n === 0 || n === safeMax || n % 5 === 0;
          const showLabel = showAllLabels || isKey;
          return (
            <g key={n}>
              <line
                x1={x}
                y1={lineY - (isKey ? 6 : 3.5)}
                x2={x}
                y2={lineY + (isKey ? 6 : 3.5)}
                stroke={n === start ? '#4F46E5' : '#64748B'}
                strokeWidth={n === start ? 2.5 : 1.5}
              />
              {showLabel && (
                <text
                  x={x}
                  y={lineY + 18}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight={n === start ? '900' : '700'}
                  fill={n === start ? '#4F46E5' : '#475569'}
                >
                  {formatDigits(n, digits)}
                </text>
              )}
            </g>
          );
        })}

        {/* Hop Arcs */}
        {steps <= 8 &&
          Array.from({ length: steps }).map((_, i) => {
            const from = start + i * dir;
            const to = from + dir;
            if (to < minVal || to > safeMax) return null;
            const x1 = xFor(from);
            const x2 = xFor(to);
            const mx = (x1 + x2) / 2;
            const peakY = lineY - 22;
            return (
              <path
                key={i}
                d={`M ${x1} ${lineY - 4} Q ${mx} ${peakY} ${x2} ${lineY - 4}`}
                fill="none"
                stroke={delta >= 0 ? '#10B981' : '#F43F5E'}
                strokeWidth="2.2"
                strokeDasharray={i === steps - 1 ? undefined : '4 2'}
              />
            );
          })}

        {/* Start Marker (Frog / Rocket Dot) */}
        <circle cx={xFor(start)} cy={lineY} r="5.5" fill="#4F46E5" stroke="#fff" strokeWidth="1.5" />
        {/* Mystery landing circle */}
        <circle
          cx={xFor(end)}
          cy={lineY}
          r="7"
          fill="#FEF3C7"
          stroke={delta >= 0 ? '#10B981' : '#F43F5E'}
          strokeWidth="2.2"
          strokeDasharray="3 2"
        />
        <text
          x={xFor(end)}
          y={lineY + 3.5}
          textAnchor="middle"
          fontSize="10"
          fontWeight="900"
          fill={delta >= 0 ? '#047857' : '#E11D48'}
        >
          ?
        </text>
        {/* Little frog above start */}
        <text x={xFor(start)} y={lineY - 24} textAnchor="middle" fontSize="14">
          {delta >= 0 ? '🐸' : '🚀'}
        </text>
      </svg>
    </div>
  );
}

/** Crisp SVG Geometric Shape */
export function ShapeVisual({
  shape,
  color = '#6366F1',
  size = 96,
}: {
  shape: ShapeKind;
  color?: string;
  size?: number;
}) {
  return (
    <div className="mt-2 flex justify-center">
      <div className="rounded-2xl bg-slate-50 border border-slate-100 px-5 py-2">
        <svg width={size} height={size} viewBox="0 0 100 100" className="drop-shadow-sm">
          {shape === 'circle' && (
            <circle cx="50" cy="50" r="38" fill={color} stroke="#1E293B" strokeWidth="3" />
          )}
          {shape === 'square' && (
            <rect
              x="16"
              y="16"
              width="68"
              height="68"
              rx="6"
              fill={color}
              stroke="#1E293B"
              strokeWidth="3"
            />
          )}
          {shape === 'rectangle' && (
            <rect
              x="8"
              y="26"
              width="84"
              height="48"
              rx="6"
              fill={color}
              stroke="#1E293B"
              strokeWidth="3"
            />
          )}
          {shape === 'triangle' && (
            <polygon
              points="50,12 88,84 12,84"
              fill={color}
              stroke="#1E293B"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          )}
          {shape === 'pentagon' && (
            <polygon
              points="50,10 90,39 75,86 25,86 10,39"
              fill={color}
              stroke="#1E293B"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          )}
          {shape === 'hexagon' && (
            <polygon
              points="50,10 86,30 86,70 50,90 14,70 14,30"
              fill={color}
              stroke="#1E293B"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          )}
          {shape === 'diamond' && (
            <polygon
              points="50,8 88,50 50,92 12,50"
              fill={color}
              stroke="#1E293B"
              strokeWidth="3"
              strokeLinejoin="round"
            />
          )}
          {shape === 'star' && (
            <polygon
              points="50,8 62,36 92,39 69,59 76,89 50,73 24,89 31,59 8,39 38,36"
              fill={color}
              stroke="#1E293B"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          )}
        </svg>
      </div>
    </div>
  );
}

const BILL_STYLES: Record<number, { bg: string; border: string; text: string; coin?: boolean }> = {
  1: { bg: 'bg-sunny-200', border: 'border-sunny-500', text: 'text-amber-900', coin: true },
  5: { bg: 'bg-tealpop-100', border: 'border-tealpop-500', text: 'text-teal-900' },
  10: { bg: 'bg-coral-100', border: 'border-coral-400', text: 'text-rose-900' },
  20: { bg: 'bg-mint-100', border: 'border-mint-500', text: 'text-emerald-900' },
  50: { bg: 'bg-sunny-100', border: 'border-sunny-400', text: 'text-amber-900' },
  100: { bg: 'bg-skyfun-100', border: 'border-skyfun-500', text: 'text-sky-900' },
};

/** Egyptian Pound Bills & Coins Visual */
export function MoneyVisual({
  bills,
  digits,
  lang,
}: {
  bills: number[];
  digits: DigitStyle;
  lang: Lang;
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-mint-50/70 border border-mint-100 p-2.5">
      {bills.map((v, i) => {
        const s = BILL_STYLES[v] ?? BILL_STYLES[10];
        if (s.coin) {
          return (
            <div
              key={`${v}-${i}`}
              className={`h-11 w-11 rounded-full border-2 ${s.bg} ${s.border} ${s.text} flex flex-col items-center justify-center font-black shadow-sm`}
            >
              <span className="text-sm leading-none">{formatDigits(v, digits)}</span>
              <span className="text-[8px] font-bold leading-none mt-0.5">
                {lang === 'ar' ? 'ج' : 'LE'}
              </span>
            </div>
          );
        }
        return (
          <div
            key={`${v}-${i}`}
            className={`min-w-[66px] h-11 px-2.5 rounded-xl border-2 ${s.bg} ${s.border} ${s.text} flex items-center justify-center gap-1 font-black shadow-sm`}
          >
            <span className="text-base">{formatDigits(v, digits)}</span>
            <span className="text-[10px] font-bold">{lang === 'ar' ? 'ج' : 'EGP'}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Measurement Comparison Bars (Longest / Shortest / Tallest / Heaviest) */
export function MeasureVisual({
  items,
}: {
  items: Array<{ label: string; value: number; color: string; emoji?: string }>;
}) {
  const maxVal = Math.max(...items.map((x) => x.value), 1);
  return (
    <div className="mt-2 space-y-1.5 rounded-2xl bg-sunny-50/70 border border-sunny-100 p-2.5">
      {items.map((it) => {
        const pct = Math.max(18, Math.round((it.value / maxVal) * 100));
        return (
          <div key={it.label} className="flex items-center gap-2">
            <span className="w-7 text-center text-sm font-black text-slate-700 shrink-0">
              {it.label}
            </span>
            <div className="flex-1 h-6 bg-white rounded-full overflow-hidden border border-slate-100 p-0.5">
              <div
                className="h-full rounded-full flex items-center justify-end px-2 transition-all"
                style={{ width: `${pct}%`, backgroundColor: it.color }}
              >
                {it.emoji && <span className="text-xs leading-none">{it.emoji}</span>}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Standard die pip positions in a 0..100 box */
const DICE_PIPS: Record<number, Array<[number, number]>> = {
  0: [],
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};

function DieTile({
  count,
  color = '#4F46E5',
  size = 86,
  dashedEmpty = false,
}: {
  count: number;
  color?: string;
  size?: number;
  dashedEmpty?: boolean;
}) {
  const safe = Math.max(0, Math.min(6, count));
  const pips = DICE_PIPS[safe] ?? [];
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className="drop-shadow-sm shrink-0">
      <rect
        x="6"
        y="6"
        width="88"
        height="88"
        rx="20"
        fill={dashedEmpty ? '#F8FAFC' : '#FFFFFF'}
        stroke={dashedEmpty ? '#94A3B8' : '#334155'}
        strokeWidth="3.5"
        strokeDasharray={dashedEmpty ? '7 5' : undefined}
      />
      {pips.map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="9.5" fill={color} />
      ))}
    </svg>
  );
}

/**
 * SubitizingDotsVisual: classic dice, domino pairs, or ten-frame-style dot patterns (1..10)
 * for instant quantity recognition without counting one-by-one.
 */
export function SubitizingDotsVisual({
  count,
  secondCount,
  pattern = 'dice',
  target,
}: {
  count: number;
  secondCount?: number;
  pattern?: 'dice' | 'domino' | 'tenframe';
  target?: number;
}) {
  if (pattern === 'tenframe') {
    const slots = target === 5 ? 5 : 10;
    const cols = 5;
    const safeFilled = Math.max(0, Math.min(slots, count));
    const safeSecond = secondCount !== undefined ? Math.max(0, Math.min(slots - safeFilled, secondCount)) : 0;
    const w = 260;
    const h = slots === 5 ? 58 : 108;
    const cell = 44;
    const gap = 6;
    const offsetX = (w - (cols * cell + (cols - 1) * gap)) / 2;
    const offsetY = 6;

    return (
      <div dir="ltr" className="mt-2 flex justify-center">
        <div className="rounded-2xl bg-skyfun-50/80 border-2 border-skyfun-200 px-3 py-2">
          <svg viewBox={`0 0 ${w} ${h}`} className="w-[240px] max-w-full h-auto select-none">
            {Array.from({ length: slots }).map((_, i) => {
              const col = i % cols;
              const row = Math.floor(i / cols);
              const x = offsetX + col * (cell + gap);
              const y = offsetY + row * (cell + gap);
              const isFirst = i < safeFilled;
              const isSecond = !isFirst && i < safeFilled + safeSecond;
              return (
                <g key={i}>
                  <rect
                    x={x}
                    y={y}
                    width={cell}
                    height={cell}
                    rx="10"
                    fill="#FFFFFF"
                    stroke={isFirst || isSecond ? '#64748B' : '#CBD5E1'}
                    strokeWidth="2"
                    strokeDasharray={isFirst || isSecond ? undefined : '4 3'}
                  />
                  {isFirst && (
                    <circle cx={x + cell / 2} cy={y + cell / 2} r="13" fill="#4F46E5" />
                  )}
                  {isSecond && (
                    <circle cx={x + cell / 2} cy={y + cell / 2} r="13" fill="#F43F5E" />
                  )}
                  {!isFirst && !isSecond && target && (
                    <circle
                      cx={x + cell / 2}
                      cy={y + cell / 2}
                      r="11"
                      fill="none"
                      stroke="#F59E0B"
                      strokeWidth="2"
                      strokeDasharray="3 3"
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    );
  }

  if (pattern === 'domino' || secondCount !== undefined || count > 6) {
    const left =
      secondCount !== undefined
        ? Math.max(0, Math.min(6, count))
        : count <= 6
        ? count
        : Math.min(6, Math.ceil(count / 2));
    const right =
      secondCount !== undefined
        ? Math.max(0, Math.min(6, secondCount))
        : count <= 6
        ? 0
        : Math.max(0, Math.min(6, count - left));

    return (
      <div dir="ltr" className="mt-2 flex justify-center">
        <div className="inline-flex items-center gap-1 rounded-3xl bg-white border-[3px] border-slate-700 p-2 shadow-sm">
          <svg width="176" height="86" viewBox="0 0 180 90" className="select-none">
            <line x1="90" y1="8" x2="90" y2="82" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
            {(DICE_PIPS[left] ?? []).map(([cx, cy], idx) => (
              <circle key={`l-${idx}`} cx={cx * 0.8 + 5} cy={cy * 0.82 + 4} r="8" fill="#4F46E5" />
            ))}
            {(DICE_PIPS[right] ?? []).map(([cx, cy], idx) => (
              <circle key={`r-${idx}`} cx={cx * 0.8 + 95} cy={cy * 0.82 + 4} r="8" fill="#E11D48" />
            ))}
          </svg>
        </div>
      </div>
    );
  }

  return (
    <div dir="ltr" className="mt-2 flex justify-center">
      <div className="rounded-3xl bg-indigo-50/70 border border-indigo-100 p-3">
        <DieTile count={count} color="#4F46E5" size={96} />
      </div>
    </div>
  );
}

/**
 * NumberBondVisual: Singapore Math Whole ↔ Part + Part circle diagram with SVG lines.
 * Pass `null` for whichever slot is the mystery `?`.
 */
export function NumberBondVisual({
  whole,
  partA,
  partB,
  digits,
}: {
  whole: number | null;
  partA: number | null;
  partB: number | null;
  digits: DigitStyle;
}) {
  const renderNode = (
    cx: number,
    cy: number,
    r: number,
    val: number | null,
    isWhole: boolean
  ) => {
    const isUnknown = val === null;
    const fill = isUnknown ? '#FEF3C7' : isWhole ? '#EEF2FF' : '#ECFDF5';
    const stroke = isUnknown ? '#D97706' : isWhole ? '#4F46E5' : '#059669';
    const textFill = isUnknown ? '#B45309' : isWhole ? '#312E81' : '#065F46';
    const text = isUnknown ? '?' : formatDigits(String(val), digits);
    const fontSize = text.length >= 4 ? 14 : text.length === 3 ? 17 : 21;

    return (
      <g>
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill={fill}
          stroke={stroke}
          strokeWidth="3.5"
          strokeDasharray={isUnknown ? '6 4' : undefined}
        />
        <text
          x={cx}
          y={cy + fontSize * 0.34}
          textAnchor="middle"
          fontSize={fontSize}
          fontWeight="900"
          fill={textFill}
        >
          {text}
        </text>
      </g>
    );
  };

  return (
    <div dir="ltr" className="mt-2 flex justify-center">
      <div className="rounded-2xl bg-slate-50/90 border border-slate-100 px-3 py-1.5">
        <svg viewBox="0 0 240 132" className="w-[228px] max-w-full h-auto select-none">
          {/* Connector lines */}
          <line x1="120" y1="42" x2="62" y2="96" stroke="#94A3B8" strokeWidth="4" strokeLinecap="round" />
          <line x1="120" y1="42" x2="178" y2="96" stroke="#94A3B8" strokeWidth="4" strokeLinecap="round" />
          {renderNode(120, 34, 28, whole, true)}
          {renderNode(62, 98, 26, partA, false)}
          {renderNode(178, 98, 26, partB, false)}
        </svg>
      </div>
    </div>
  );
}

/**
 * BarModelVisual: Singapore Math proportional part-whole bar model
 * for addition, subtraction, and word problems.
 */
export function BarModelVisual({
  total,
  parts,
  digits,
  lang,
}: {
  total: number | null;
  parts: Array<{ value: number | null; label?: BilingualText; color?: string }>;
  digits: DigitStyle;
  lang: Lang;
}) {
  const defaultColors = ['#6366F1', '#10B981', '#F59E0B', '#F43F5E'];
  const knownSum = parts.reduce((acc, p) => acc + (p.value && p.value > 0 ? p.value : 0), 0);
  const effectiveTotal =
    total && total > 0 ? Math.max(total, knownSum) : Math.max(knownSum, 1);

  // Give unknown parts a balanced visual slice while keeping known parts proportional
  const unknownCount = parts.filter((p) => p.value === null).length;
  const remaining = Math.max(0, effectiveTotal - knownSum);
  const fallbackUnknown = unknownCount > 0 ? Math.max(remaining / unknownCount, effectiveTotal * 0.25) : 0;

  const rawWeights = parts.map((p) =>
    p.value !== null && p.value > 0 ? p.value : fallbackUnknown || 1
  );
  const weightSum = rawWeights.reduce((a, b) => a + b, 0) || 1;
  const pcts = rawWeights.map((w) => Math.max(18, (w / weightSum) * 100));
  const pctSum = pcts.reduce((a, b) => a + b, 0) || 100;
  const normalizedPcts = pcts.map((p) => (p / pctSum) * 100);

  const totalText = total === null ? '?' : formatDigits(String(total), digits);

  return (
    <div dir="ltr" className="mt-2 rounded-2xl bg-slate-50/90 border border-slate-200/80 p-2.5 sm:p-3 space-y-1.5">
      {/* Top Whole Bar Bracket */}
      <div className="flex flex-col items-center">
        <div
          className={`inline-flex items-center justify-center rounded-lg px-2.5 py-0.5 text-xs sm:text-sm font-black border-2 ${
            total === null
              ? 'bg-amber-100 border-amber-500 border-dashed text-amber-800'
              : 'bg-indigo-50 border-indigo-400 text-indigo-900'
          }`}
        >
          {totalText}
        </div>
        <div className="w-full h-2 border-x-2 border-t-2 border-slate-400 rounded-t-md mt-1" />
      </div>

      {/* Proportional Parts Row */}
      <div className="flex w-full h-11 sm:h-12 gap-1">
        {parts.map((p, idx) => {
          const isUnknown = p.value === null;
          const bg = isUnknown ? '#FEF3C7' : p.color ?? defaultColors[idx % defaultColors.length];
          const textColor = isUnknown ? 'text-amber-800' : 'text-white';
          const borderClass = isUnknown
            ? 'border-2 border-dashed border-amber-500'
            : 'border border-black/10';
          const labelTxt = p.label ? p.label[lang] : '';

          return (
            <div
              key={idx}
              style={{ width: `${normalizedPcts[idx]}%`, backgroundColor: bg }}
              className={`h-full rounded-xl ${borderClass} ${textColor} flex flex-col items-center justify-center px-1 shadow-sm overflow-hidden`}
            >
              <span className="text-sm sm:text-base font-black leading-none">
                {isUnknown ? '?' : formatDigits(String(p.value), digits)}
              </span>
              {labelTxt && (
                <span className="text-[9px] sm:text-[10px] font-bold leading-none mt-0.5 opacity-95 truncate max-w-full">
                  {labelTxt}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
