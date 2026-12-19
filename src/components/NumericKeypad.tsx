'use client';

import { Check, Delete } from 'lucide-react';
import { formatDigits } from '@/lib/digits';
import { playTapSound } from '@/lib/audio';
import { DigitStyle, InputKind, Lang } from '@/lib/types';

interface NumericKeypadProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  inputKind: InputKind;
  lang: Lang;
  digits: DigitStyle;
  sound: boolean;
  disabled?: boolean;
  allowNegative?: boolean;
  allowDecimal?: boolean;
}

export function NumericKeypad({
  value,
  onChange,
  onSubmit,
  inputKind,
  lang,
  digits,
  sound,
  disabled = false,
  allowNegative = false,
  allowDecimal = false,
}: NumericKeypadProps) {
  const isFraction = inputKind === 'fraction';

  const append = (ch: string) => {
    if (disabled) return;
    playTapSound(sound);
    if (ch === '-' && value.length > 0) return;
    if (ch === '.' && value.includes('.')) return;
    if (ch === '/' && (value.includes('/') || value.length === 0)) return;
    if (value.length >= 12) return;
    onChange(value + ch);
  };

  const backspace = () => {
    if (disabled) return;
    playTapSound(sound);
    onChange(value.slice(0, -1));
  };

  const clear = () => {
    if (disabled) return;
    playTapSound(sound);
    onChange('');
  };

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  // Extra bottom-left key based on question type
  const extraKey = isFraction ? '/' : allowDecimal ? '.' : allowNegative ? '-' : null;

  return (
    <div dir="ltr" className="w-full max-w-sm mx-auto space-y-2">
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            disabled={disabled}
            onClick={() => append(k)}
            className="keypad-btn"
          >
            {formatDigits(k, digits)}
          </button>
        ))}

        {/* Bottom row left */}
        {extraKey ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => append(extraKey)}
            className="keypad-btn bg-brand-50 border-brand-200 border-b-brand-300 text-brand-700"
          >
            {extraKey === '-' ? '−' : extraKey}
          </button>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={clear}
            className="keypad-btn text-sm font-extrabold text-slate-500 bg-slate-50"
          >
            C
          </button>
        )}

        {/* Zero */}
        <button
          type="button"
          disabled={disabled}
          onClick={() => append('0')}
          className="keypad-btn"
        >
          {formatDigits('0', digits)}
        </button>

        {/* Backspace */}
        <button
          type="button"
          disabled={disabled}
          onClick={backspace}
          aria-label={lang === 'ar' ? 'مسح' : 'Backspace'}
          className="keypad-btn bg-coral-50 border-coral-100 border-b-coral-200 text-coral-600"
        >
          <Delete className="h-5 w-5 sm:h-6 sm:w-6" />
        </button>
      </div>

      {/* Submit big thumb button */}
      <button
        type="button"
        disabled={disabled || !value.trim()}
        onClick={onSubmit}
        className="btn-mint w-full h-12 sm:h-13 text-base sm:text-lg"
      >
        <Check className="h-5 w-5 sm:h-6 sm:w-6 stroke-[3]" />
        <span>{lang === 'ar' ? 'تحقق من الإجابة' : 'Check Answer'}</span>
      </button>
    </div>
  );
}
