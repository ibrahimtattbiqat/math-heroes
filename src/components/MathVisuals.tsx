'use client';

import { formatDigits } from '@/lib/digits';
import { DigitStyle, Lang, ShapeKind } from '@/lib/types';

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
