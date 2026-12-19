/**
 * Accurate Arabic (MSA) and English number-to-words converters
 * supporting integers from 0 up to 9,999,999, plus word bank builders
 * for kid-friendly tap-to-write exercises on mobile devices.
 */

const AR_ONES = [
  'صفر',
  'واحد',
  'اثنان',
  'ثلاثة',
  'أربعة',
  'خمسة',
  'ستة',
  'سبعة',
  'ثمانية',
  'تسعة',
];

const AR_TEENS = [
  'عشرة',
  'أحد عشر',
  'اثنا عشر',
  'ثلاثة عشر',
  'أربعة عشر',
  'خمسة عشر',
  'ستة عشر',
  'سبعة عشر',
  'ثمانية عشر',
  'تسعة عشر',
];

const AR_TENS = [
  '',
  'عشرة',
  'عشرون',
  'ثلاثون',
  'أربعون',
  'خمسون',
  'ستون',
  'سبعون',
  'ثمانون',
  'تسعون',
];

const AR_HUNDREDS = [
  '',
  'مائة',
  'مائتان',
  'ثلاثمائة',
  'أربعمائة',
  'خمسمائة',
  'ستمائة',
  'سبعمائة',
  'ثمانمائة',
  'تسعمائة',
];

function arUnder1000(n: number): string {
  if (n === 0) return '';
  if (n < 10) return AR_ONES[n];
  if (n < 20) return AR_TEENS[n - 10];

  if (n < 100) {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    if (ones === 0) return AR_TENS[tens];
    return `${AR_ONES[ones]} و${AR_TENS[tens]}`;
  }

  const hundreds = Math.floor(n / 100);
  const rem = n % 100;
  if (rem === 0) return AR_HUNDREDS[hundreds];
  return `${AR_HUNDREDS[hundreds]} و${arUnder1000(rem)}`;
}

export function numberToArabicWords(num: number): string {
  const n = Math.floor(Math.abs(num));
  if (n === 0) return 'صفر';
  const prefix = num < 0 ? 'سالب ' : '';

  const parts: string[] = [];

  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1_000);
  const rest = n % 1_000;

  if (millions > 0) {
    if (millions === 1) parts.push('مليون');
    else if (millions === 2) parts.push('مليونان');
    else if (millions === 10) parts.push('عشرة ملايين');
    else if (millions >= 3 && millions <= 9) parts.push(`${AR_ONES[millions]} ملايين`);
    else parts.push(`${arUnder1000(millions)} مليون`);
  }

  if (thousands > 0) {
    if (thousands === 1) parts.push('ألف');
    else if (thousands === 2) parts.push('ألفان');
    else if (thousands === 10) parts.push('عشرة آلاف');
    else if (thousands >= 3 && thousands <= 9) parts.push(`${AR_ONES[thousands]} آلاف`);
    else parts.push(`${arUnder1000(thousands)} ألف`);
  }

  if (rest > 0) {
    parts.push(arUnder1000(rest));
  }

  return prefix + parts.join(' و');
}

const EN_ONES = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
];

const EN_TEENS = [
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];

const EN_TENS = [
  '',
  'ten',
  'twenty',
  'thirty',
  'forty',
  'fifty',
  'sixty',
  'seventy',
  'eighty',
  'ninety',
];

function enUnder1000(n: number): string {
  if (n === 0) return '';
  if (n < 10) return EN_ONES[n];
  if (n < 20) return EN_TEENS[n - 10];
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return ones === 0 ? EN_TENS[tens] : `${EN_TENS[tens]}-${EN_ONES[ones]}`;
  }
  const hundreds = Math.floor(n / 100);
  const rem = n % 100;
  return rem === 0
    ? `${EN_ONES[hundreds]} hundred`
    : `${EN_ONES[hundreds]} hundred ${enUnder1000(rem)}`;
}

export function numberToEnglishWords(num: number): string {
  const n = Math.floor(Math.abs(num));
  if (n === 0) return 'zero';
  const prefix = num < 0 ? 'negative ' : '';

  const parts: string[] = [];
  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1_000);
  const rest = n % 1_000;

  if (millions > 0) parts.push(`${enUnder1000(millions)} million`);
  if (thousands > 0) parts.push(`${enUnder1000(thousands)} thousand`);
  if (rest > 0) parts.push(enUnder1000(rest));

  return prefix + parts.join(' ');
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Splits a correct Arabic number word phrase into tappable word tokens
 * plus plausible distractors so kids on mobile can assemble the answer easily.
 */
export function buildArabicWordBank(answer: string): string[] {
  const cleanTokens = answer.split(/\s+/).filter(Boolean);
  const distractorsPool = [
    ...AR_ONES.slice(1),
    'عشرة',
    'عشر',
    'عشرون',
    'ثلاثون',
    'أربعون',
    'خمسون',
    'ستون',
    'سبعون',
    'ثمانون',
    'تسعون',
    'مائة',
    'مائتان',
    'ثلاثمائة',
    'أربعمائة',
    'خمسمائة',
    'ألف',
    'ألفان',
    'آلاف',
    'مليون',
  ];

  // Keep tokens joined correctly if answer uses "و" prefix on compound terms
  const bankSet = new Set<string>(cleanTokens);
  const needed = Math.max(2, Math.min(4, 7 - cleanTokens.length));

  const candidates = shuffleArray(distractorsPool);
  let added = 0;
  for (const c of candidates) {
    if (added >= needed) break;
    // Try adding with/without و matching phrase context
    const stripped = cleanTokens.map((t) => t.replace(/^و/, ''));
    if (!bankSet.has(c) && !stripped.includes(c)) {
      const shouldPrefix = cleanTokens.some((t) => t.startsWith('و')) && Math.random() < 0.35 && !c.startsWith('و');
      const token = shouldPrefix ? `و${c}` : c;
      if (!bankSet.has(token)) {
        bankSet.add(token);
        added++;
      }
    }
  }

  return shuffleArray(Array.from(bankSet));
}

export function buildEnglishWordBank(answer: string): string[] {
  const cleanTokens = answer.replace(/-/g, ' ').split(/\s+/).filter(Boolean);
  const distractorsPool = [
    ...EN_ONES.slice(1),
    'ten',
    'eleven',
    'twelve',
    'thirteen',
    'fourteen',
    'fifteen',
    'twenty',
    'thirty',
    'forty',
    'fifty',
    'sixty',
    'seventy',
    'eighty',
    'ninety',
    'hundred',
    'thousand',
    'million',
  ];

  const bankSet = new Set<string>(cleanTokens);
  const needed = Math.max(2, Math.min(4, 7 - cleanTokens.length));
  const candidates = shuffleArray(distractorsPool);
  let added = 0;
  for (const c of candidates) {
    if (added >= needed) break;
    if (!bankSet.has(c)) {
      bankSet.add(c);
      added++;
    }
  }
  return shuffleArray(Array.from(bankSet));
}

export function getDigitSpelling(digit: number): { ar: string; en: string } {
  const d = Math.max(0, Math.min(9, Math.floor(digit)));
  return { ar: AR_ONES[d], en: EN_ONES[d] };
}
