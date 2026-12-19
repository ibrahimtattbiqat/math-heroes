'use client';

import { formatDigits } from '@/lib/digits';
import { DigitStyle } from '@/lib/types';

interface ClockFaceProps {
  hour: number; // 1..12
  minute: number; // 0, 15, 30, 45
  digits: DigitStyle;
  size?: number;
}

export function ClockFace({ hour, minute, digits, size = 112 }: ClockFaceProps) {
  const cx = 60;
  const cy = 60;
  const r = 52;

  const hourAngle = ((hour % 12) + minute / 60) * 30 - 90;
  const minuteAngle = minute * 6 - 90;

  const hx = cx + Math.cos((hourAngle * Math.PI) / 180) * 26;
  const hy = cy + Math.sin((hourAngle * Math.PI) / 180) * 26;

  const mx = cx + Math.cos((minuteAngle * Math.PI) / 180) * 36;
  const my = cy + Math.sin((minuteAngle * Math.PI) / 180) * 36;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className="mx-auto drop-shadow-sm select-none"
      aria-label={`${hour}:${String(minute).padStart(2, '0')}`}
    >
      {/* Outer colorful rim */}
      <circle cx={cx} cy={cy} r={r + 4} fill="#4F46E5" />
      <circle cx={cx} cy={cy} r={r} fill="#FFFFFF" />

      {/* Minute ticks */}
      {Array.from({ length: 12 }).map((_, i) => {
        const num = i === 0 ? 12 : i;
        const angle = (i * 30 - 90) * (Math.PI / 180);
        const tx = cx + Math.cos(angle) * 40;
        const ty = cy + Math.sin(angle) * 40 + 3.5;
        return (
          <text
            key={num}
            x={tx}
            y={ty}
            textAnchor="middle"
            fontSize="10.5"
            fontWeight="800"
            fill={num % 3 === 0 ? '#4F46E5' : '#475569'}
          >
            {formatDigits(num, digits)}
          </text>
        );
      })}

      {/* Hour hand */}
      <line
        x1={cx}
        y1={cy}
        x2={hx}
        y2={hy}
        stroke="#1E293B"
        strokeWidth="5"
        strokeLinecap="round"
      />
      {/* Minute hand */}
      <line
        x1={cx}
        y1={cy}
        x2={mx}
        y2={my}
        stroke="#F43F5E"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {/* Center cap */}
      <circle cx={cx} cy={cy} r="4.5" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="1.5" />
    </svg>
  );
}
