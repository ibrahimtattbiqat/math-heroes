'use client';

import { useEffect, useState } from 'react';
import { Lang } from '@/lib/types';

interface BalloonItem {
  id: number;
  left: number;
  size: number;
  color: string;
  accent: string;
  delay: number;
  duration: number;
  drift: number;
}

interface CelebrationOverlayProps {
  /** Incremented every time a celebration should fire */
  triggerKey: number;
  /** Optional encouraging phrase shown briefly */
  phrase?: string;
  /** Stronger burst (e.g. streak or finishing a round) */
  big?: boolean;
  lang: Lang;
}

const PALETTE = [
  { color: '#F43F5E', accent: '#FDA4AF' }, // coral
  { color: '#FBBF24', accent: '#FEF08A' }, // sunny
  { color: '#10B981', accent: '#6EE7B7' }, // mint
  { color: '#6366F1', accent: '#A5B4FC' }, // brand indigo
  { color: '#EC4899', accent: '#F9A8D4' }, // pink
  { color: '#0EA5E9', accent: '#7DD3FC' }, // sky
  { color: '#8B5CF6', accent: '#C4B5FD' }, // purple
  { color: '#FB923C', accent: '#FED7AA' }, // orange
];

const SPARKLES = ['⭐', '✨', '🎉', '🌟', '💫'];

export function CelebrationOverlay({
  triggerKey,
  phrase,
  big = false,
  lang,
}: CelebrationOverlayProps) {
  const [balloons, setBalloons] = useState<BalloonItem[]>([]);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (triggerKey <= 0) return;
    const count = big ? 16 : 9;
    const generated: BalloonItem[] = Array.from({ length: count }).map((_, i) => {
      const p = PALETTE[(i + Math.floor(Math.random() * PALETTE.length)) % PALETTE.length];
      // Distribute nicely across screen edges & center so it feels full
      const baseLeft = (i / count) * 86 + 4;
      const left = Math.min(92, Math.max(4, baseLeft + (Math.random() * 8 - 4)));
      return {
        id: triggerKey * 100 + i,
        left,
        size: big ? 46 + Math.random() * 22 : 40 + Math.random() * 18,
        color: p.color,
        accent: p.accent,
        delay: Math.random() * 0.35,
        duration: big ? 2.1 + Math.random() * 0.8 : 1.7 + Math.random() * 0.6,
        drift: Math.random() * 44 - 22,
      };
    });

    setBalloons(generated);
    setVisible(true);

    const timer = window.setTimeout(() => {
      setVisible(false);
    }, big ? 3000 : 2300);

    return () => window.clearTimeout(timer);
  }, [triggerKey, big]);

  if (!visible || balloons.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      {/* Floating Cheer Banner */}
      {phrase && (
        <div
          key={`p-${triggerKey}`}
          className="absolute top-16 left-1/2 -translate-x-1/2 animate-cheer-pop"
        >
          <div className="rounded-full bg-gradient-to-l from-sunny-400 via-sunny-300 to-mint-300 px-5 py-2 shadow-xl border-2 border-white text-slate-900 font-black text-base sm:text-lg whitespace-nowrap flex items-center gap-1.5">
            <span>{SPARKLES[triggerKey % SPARKLES.length]}</span>
            <span>{phrase}</span>
            <span>{SPARKLES[(triggerKey + 2) % SPARKLES.length]}</span>
          </div>
        </div>
      )}

      {/* Floating SVG Balloons */}
      {balloons.map((b) => (
        <div
          key={b.id}
          className="absolute -bottom-24 animate-balloon-rise will-change-transform"
          style={
            {
              left: `${b.left}%`,
              width: `${b.size}px`,
              animationDelay: `${b.delay}s`,
              animationDuration: `${b.duration}s`,
              '--balloon-drift': `${b.drift}px`,
            } as React.CSSProperties
          }
        >
          <svg viewBox="0 0 60 92" className="w-full h-auto drop-shadow-md">
            {/* String */}
            <path
              d="M30 62 Q25 72 32 80 T29 91"
              fill="none"
              stroke="rgba(100,116,139,0.55)"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            {/* Balloon Body */}
            <ellipse cx="30" cy="31" rx="23" ry="28" fill={b.color} />
            {/* Glossy Highlight */}
            <ellipse
              cx="21"
              cy="20"
              rx="6"
              ry="11"
              fill={b.accent}
              opacity="0.7"
              transform="rotate(-18 21 20)"
            />
            {/* Knot */}
            <polygon points="26,58 34,58 30,63" fill={b.color} />
          </svg>
        </div>
      ))}

      {/* Screen-reader friendly hidden cheer */}
      <span className="sr-only">
        {lang === 'ar' ? 'إجابة صحيحة!' : 'Correct answer!'}
      </span>
    </div>
  );
}
