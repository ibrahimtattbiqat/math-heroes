import {
  formatDigits,
  normalizeArabicText,
  normalizeEnglishText,
  normalizeNumericAnswer,
} from './digits';
import {
  buildArabicWordBank,
  buildEnglishWordBank,
  numberToArabicWords,
  numberToEnglishWords,
} from './number-words';
import { AGE_GROUPS } from './topics';
import { getQuestionsPerGameLevel, mapGameLevelToDifficulty } from './rewards';
import { AgeGroupId, BilingualText, DifficultyMode, DigitStyle, Lang, Question, ShapeKind, TopicId } from './types';

type Level = 1 | 2 | 3 | 4 | 5;

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function uid(): string {
  return `q_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

const COUNT_EMOJIS = [
  '🍎', '⭐', '🎈', '🍓', '🐟', '🍪', '🌸', '🚗', '🦋', '🍬',
  '🦕', '🚀', '⚽', '🧁', '🐢', '🍊', '🐼', '🎁', '🌈', '🐝',
];
const EMOJI_LABELS: Record<string, { ar: string; en: string }> = {
  '🍎': { ar: 'تفاح', en: 'apples' },
  '⭐': { ar: 'نجوم', en: 'stars' },
  '🎈': { ar: 'بالونات', en: 'balloons' },
  '🍓': { ar: 'فراولة', en: 'strawberries' },
  '🐟': { ar: 'أسماك', en: 'fish' },
  '🍪': { ar: 'بسكويت', en: 'cookies' },
  '🌸': { ar: 'زهور', en: 'flowers' },
  '🚗': { ar: 'سيارات', en: 'cars' },
  '🦋': { ar: 'فراشات', en: 'butterflies' },
  '🍬': { ar: 'حلوى', en: 'candies' },
  '🦕': { ar: 'ديناصورات', en: 'dinosaurs' },
  '🚀': { ar: 'صواريخ', en: 'rockets' },
  '⚽': { ar: 'كرات', en: 'soccer balls' },
  '🧁': { ar: 'كب كيك', en: 'cupcakes' },
  '🐢': { ar: 'سلاحف', en: 'turtles' },
  '🍊': { ar: 'برتقال', en: 'oranges' },
  '🐼': { ar: 'باندا', en: 'pandas' },
  '🎁': { ar: 'هدايا', en: 'gifts' },
  '🌈': { ar: 'أقواس قزح', en: 'rainbows' },
  '🐝': { ar: 'نحل', en: 'bees' },
};
const PATTERN_PAIRS: string[][] = [
  ['🔴', '🔵'],
  ['⭐', '🌙'],
  ['🍎', '🍌'],
  ['🚗', '🚀'],
  ['🐱', '🐶'],
  ['🌸', '🍀'],
  ['⚽', '🏀'],
  ['🟡', '🟢', '🟣'],
  ['🔺', '🟦', '🟡'],
];
const AR_NAMES = ['أحمد', 'سارة', 'يوسف', 'مريم', 'عمر', 'ليلى', 'آدم', 'نور', 'كريم', 'هنا'];
const EN_NAMES = ['Adam', 'Sara', 'Youssef', 'Mariam', 'Omar', 'Laila', 'Nour', 'Karim', 'Hana', 'Zaid'];

function swapTensOnes(n: number): number | null {
  const abs = Math.abs(Math.round(n));
  if (abs < 12 || abs > 99) return null;
  const tens = Math.floor(abs / 10);
  const ones = abs % 10;
  if (tens === ones || ones === 0) return null;
  const swapped = ones * 10 + tens;
  return n < 0 ? -swapped : swapped;
}

/**
 * Generates diagnostic plausible-error choices (±1 off-by-one, wrong operation,
 * regrouping ±10, tens/ones swap) instead of purely random distractors.
 */
function makeDiagnosticNumberChoices(
  answer: number,
  diagnostics: Array<number | null | undefined> = [],
  spread = 4,
  allowNegative = false
): Array<{ value: string; label: BilingualText }> {
  const values = new Set<number>([answer]);
  const addCandidate = (c: number | null | undefined) => {
    if (c === null || c === undefined || !Number.isFinite(c)) return;
    const rounded = Math.round(c);
    if (!allowNegative && rounded < 0) return;
    if (values.size < 4 && rounded !== answer) values.add(rounded);
  };

  // Prioritize explicit diagnostic errors first (e.g. wrong op, missing regroup, near-miss)
  for (const d of shuffle(diagnostics.filter((x): x is number => x !== null && x !== undefined))) {
    addCandidate(d);
  }
  // Always consider tens/ones swap for 2-digit numbers when appropriate
  if (values.size < 4) addCandidate(swapTensOnes(answer));
  // Common kid error: off-by-one ±1
  for (const off of shuffle([1, -1])) addCandidate(answer + off);
  // Regrouping slip ±10 or small spread offsets
  for (const off of shuffle([2, -2, 10, -10, spread, -spread, 3, -3, 5, -5])) {
    addCandidate(answer + off);
  }
  let guard = 1;
  while (values.size < 4) {
    addCandidate(answer + guard);
    guard++;
  }
  return shuffle(Array.from(values)).map((v) => ({
    value: String(v),
    label: { ar: String(v), en: String(v) },
  }));
}

function makeNumberChoices(answer: number, spread = 4, allowNegative = false): Array<{ value: string; label: BilingualText }> {
  return makeDiagnosticNumberChoices(answer, [], spread, allowNegative);
}

function makeDecimalChoices(answer: number): Array<{ value: string; label: BilingualText }> {
  const fixed = Number(answer.toFixed(2));
  const values = new Set<string>([String(fixed)]);
  const offsets = shuffle([0.1, -0.1, 0.2, -0.2, 0.5, -0.5, 1, -1, 0.05, -0.05]);
  for (const off of offsets) {
    if (values.size >= 4) break;
    const c = Number((fixed + off).toFixed(2));
    if (c < 0) continue;
    values.add(String(c));
  }
  return shuffle(Array.from(values)).map((v) => ({
    value: v,
    label: { ar: v, en: v },
  }));
}

function makeFractionChoices(num: number, den: number): Array<{ value: string; label: BilingualText }> {
  const g = gcd(num, den);
  const sn = num / g;
  const sd = den / g;
  const canonical = sd === 1 ? `${sn}` : `${sn}/${sd}`;
  const set = new Set<string>([canonical]);

  const candidates = shuffle([
    [sn + 1, sd],
    [Math.max(1, sn - 1), sd],
    [sn, sd + 1],
    [sn + 1, sd + 1],
    [sn + 2, sd],
    [Math.max(1, sn - 1), Math.max(2, sd - 1)],
  ]);

  for (const [cn, cd] of candidates) {
    if (set.size >= 4) break;
    const cg = gcd(cn, cd);
    const fn = cn / cg;
    const fd = cd / cg;
    const s = fd === 1 ? `${fn}` : `${fn}/${fd}`;
    if (fn > 0 && !set.has(s)) set.add(s);
  }

  return shuffle(Array.from(set)).map((v) => ({
    value: v,
    label: { ar: v, en: v },
  }));
}

function makeWordChoices(num: number, maxRange: number): Array<{ value: string; label: BilingualText }> {
  const correctAr = numberToArabicWords(num);
  const correctEn = numberToEnglishWords(num);
  const nums = new Set<number>([num]);
  const deltas = shuffle([1, -1, 2, -2, 10, -10, 11, 9, 100, -100, 3, -3]);

  for (const d of deltas) {
    if (nums.size >= 4) break;
    const candidate = num + d;
    if (candidate >= 0 && candidate <= maxRange && !nums.has(candidate)) {
      nums.add(candidate);
    }
  }
  while (nums.size < 4) {
    nums.add(randInt(Math.max(0, num - 15), Math.min(maxRange, num + 15)));
  }

  return shuffle(Array.from(nums)).map((n) => {
    const ar = numberToArabicWords(n);
    const en = numberToEnglishWords(n);
    return {
      value: String(n),
      label: { ar, en },
    };
  });
}

function getNumberRangeForWords(ageGroup: AgeGroupId, level: Level): number {
  if (ageGroup === 'explorers') {
    const map: Record<Level, number> = { 1: 10, 2: 20, 3: 50, 4: 100, 5: 200 };
    return map[level];
  }
  if (ageGroup === 'champions') {
    const map: Record<Level, number> = { 1: 200, 2: 999, 3: 2500, 4: 15000, 5: 99999 };
    return map[level];
  }
  const map: Record<Level, number> = { 1: 5000, 2: 50000, 3: 250000, 4: 999999, 5: 2500000 };
  return map[level];
}

function genNumberToWords(ageGroup: AgeGroupId, level: Level): Question {
  const max = getNumberRangeForWords(ageGroup, level);
  const min = level === 1 && ageGroup === 'explorers' ? 1 : Math.floor(max * 0.08);
  const num = randInt(min, max);
  const ar = numberToArabicWords(num);
  const en = numberToEnglishWords(num);

  return {
    id: uid(),
    topic: 'number_to_words',
    ageGroup,
    level,
    speakText: en,
    speakLang: 'en',
    prompt: {
      ar: 'اكتب هذا الرقم بالحروف:',
      en: 'Write this number in words:',
    },
    display: String(num),
    displayLtr: true,
    inputKind: 'words',
    answer: String(num),
    answerDisplay: { ar, en },
    acceptableAnswers: [ar, en],
    choices: makeWordChoices(num, max),
    wordBank: {
      ar: buildArabicWordBank(ar),
      en: buildEnglishWordBank(en),
    },
    hint: {
      ar:
        num < 20
          ? 'تذكّر نطق الأرقام من 1 إلى 19 بالترتيب.'
          : num < 100
          ? 'في العربية نقرأ الآحاد أولاً ثم "و" ثم العشرات.'
          : 'قسّم الرقم إلى مئات أو آلاف ثم اقرأ الباقي خطوة بخطوة.',
      en:
        num < 20
          ? 'Say the single word for numbers from 1 to 19.'
          : num < 100
          ? 'Read the tens place first, then the ones place.'
          : 'Break the number into hundreds/thousands, then read the rest.',
    },
    explanation: {
      ar: `الرقم ${num} يُكتب بالحروف: "${ar}"`,
      en: `The number ${num} is written in words as: "${en}"`,
    },
    worksheetSpace: 'line',
  };
}

function genWordsToNumber(ageGroup: AgeGroupId, level: Level): Question {
  const max = getNumberRangeForWords(ageGroup, level);
  const min = level === 1 && ageGroup === 'explorers' ? 1 : Math.floor(max * 0.08);
  const num = randInt(min, max);
  const ar = numberToArabicWords(num);
  const en = numberToEnglishWords(num);

  return {
    id: uid(),
    topic: 'words_to_number',
    ageGroup,
    level,
    speakText: en,
    speakLang: 'en',
    prompt: {
      ar: 'اقرأ الكلمات واكتب الرقم الصحيح:',
      en: 'Read the words and write the number:',
    },
    display: ar,
    displaySub: { ar: '', en },
    inputKind: 'number',
    answer: String(num),
    answerDisplay: { ar: String(num), en: String(num) },
    choices: makeNumberChoices(num, max > 100 ? 10 : 3),
    hint: {
      ar: 'فكّك الكلمة إلى خانات (آحاد، عشرات، مئات، آلاف) ثم اجمعها معاً.',
      en: 'Split the words into place values (ones, tens, hundreds, thousands) and combine them.',
    },
    explanation: {
      ar: `"${ar}" بالأرقام يساوي ${num}`,
      en: `"${en}" written in digits is ${num}`,
    },
    worksheetSpace: 'short',
  };
}

function genWriteDigit(ageGroup: AgeGroupId, level: Level): Question {
  const max = level === 1 ? 15 : level === 2 ? 30 : level === 3 ? 80 : level === 4 ? 150 : 500;
  const kind = pick(['next', 'before', 'between', 'skip2', 'skip5', 'skip10'] as const);

  if (kind === 'next') {
    const n = randInt(0, max - 1);
    return {
      id: uid(),
      topic: 'write_digit',
      ageGroup,
      level,
      prompt: {
        ar: 'اكتب الرقم التالي مباشرة:',
        en: 'Write the number that comes right after:',
      },
      display: `${n} ,  ?`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(n + 1),
      answerDisplay: { ar: String(n + 1), en: String(n + 1) },
      choices: makeNumberChoices(n + 1, 2),
      hint: {
        ar: `أضف 1 إلى الرقم ${n}.`,
        en: `Add 1 to ${n}.`,
      },
      explanation: {
        ar: `الرقم التالي بعد ${n} هو ${n + 1} (${n} + 1 = ${n + 1})`,
        en: `The number right after ${n} is ${n + 1} (${n} + 1 = ${n + 1})`,
      },
      worksheetSpace: 'short',
    };
  }

  if (kind === 'before') {
    const n = randInt(1, max);
    return {
      id: uid(),
      topic: 'write_digit',
      ageGroup,
      level,
      prompt: {
        ar: 'اكتب الرقم السابق مباشرة:',
        en: 'Write the number that comes right before:',
      },
      display: `?  , ${n}`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(n - 1),
      answerDisplay: { ar: String(n - 1), en: String(n - 1) },
      choices: makeNumberChoices(n - 1, 2),
      hint: {
        ar: `اطرح 1 من الرقم ${n}.`,
        en: `Subtract 1 from ${n}.`,
      },
      explanation: {
        ar: `الرقم السابق للرقم ${n} هو ${n - 1} (${n} - 1 = ${n - 1})`,
        en: `The number right before ${n} is ${n - 1} (${n} - 1 = ${n - 1})`,
      },
      worksheetSpace: 'short',
    };
  }

  if (kind === 'skip2' || kind === 'skip5' || kind === 'skip10') {
    const step = kind === 'skip2' ? 2 : kind === 'skip5' ? 5 : 10;
    const start = step * randInt(1, Math.max(2, Math.floor(max / (step * 2))));
    const ans = start + step;
    return {
      id: uid(),
      topic: 'write_digit',
      ageGroup,
      level,
      prompt: {
        ar: `عدّ بالقفز (+${step}) واكتب الرقم الناقص:`,
        en: `Skip-count by ${step} and fill in the blank:`,
      },
      display: `${start} ,  ?  , ${start + step * 2}`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, step),
      hint: {
        ar: `أضف ${step} إلى ${start}.`,
        en: `Add ${step} to ${start}.`,
      },
      explanation: {
        ar: `${start} + ${step} = ${ans}، ثم ${ans} + ${step} = ${start + step * 2}`,
        en: `${start} + ${step} = ${ans}, then ${ans} + ${step} = ${start + step * 2}`,
      },
      worksheetSpace: 'short',
    };
  }

  const n = randInt(0, max - 2);
  return {
    id: uid(),
    topic: 'write_digit',
    ageGroup,
    level,
    prompt: {
      ar: 'ما الرقم الموجود بين الرقمين؟',
      en: 'What number goes in between?',
    },
    display: `${n} ,  ?  , ${n + 2}`,
    displayLtr: true,
    inputKind: 'number',
    answer: String(n + 1),
    answerDisplay: { ar: String(n + 1), en: String(n + 1) },
    choices: makeNumberChoices(n + 1, 2),
    hint: {
      ar: `عدّ تصاعدياً من ${n} إلى ${n + 2}.`,
      en: `Count up from ${n} to ${n + 2}.`,
    },
    explanation: {
      ar: `الترتيب الصحيح هو: ${n} ، ${n + 1} ، ${n + 2}`,
      en: `In order: ${n}, ${n + 1}, ${n + 2}`,
    },
    worksheetSpace: 'short',
  };
}

function genAddition(ageGroup: AgeGroupId, level: Level): Question {
  let a = 1;
  let b = 1;
  if (ageGroup === 'explorers') {
    const ranges: Record<Level, [number, number]> = {
      1: [1, 6],
      2: [1, 12],
      3: [5, 25],
      4: [10, 55],
      5: [20, 95],
    };
    const [lo, hi] = ranges[level];
    a = randInt(lo, hi);
    b = randInt(lo, hi);
  } else {
    const ranges: Record<Level, [number, number]> = {
      1: [25, 120],
      2: [60, 350],
      3: [150, 850],
      4: [400, 2999],
      5: [1200, 9500],
    };
    const [lo, hi] = ranges[level];
    a = randInt(lo, hi);
    b = randInt(lo, hi);
  }

  const sum = a + b;
  const variant =
    level >= 3
      ? pick(['normal', 'normal', 'missing', 'triple', 'make100', 'balance'] as const)
      : level === 2
      ? pick(['normal', 'normal', 'missing', 'make10', 'double'] as const)
      : pick(['normal', 'normal', 'double'] as const);

  if (variant === 'make10') {
    const first = randInt(1, 9);
    const ans = 10 - first;
    return {
      id: uid(),
      topic: 'addition',
      ageGroup,
      level,
      prompt: { ar: 'صديق العشرة: كم نضيف لنصل إلى 10؟', en: 'Make 10! What number completes ten?' },
      display: `${first} + ? = 10`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, 2),
      hint: { ar: `عدّ من ${first} حتى تصل إلى 10.`, en: `Count up from ${first} to 10.` },
      explanation: { ar: `${first} + ${ans} = 10`, en: `${first} + ${ans} = 10` },
      worksheetSpace: 'short',
    };
  }

  if (variant === 'make100') {
    const first = randInt(1, 9) * 10 + (level >= 4 ? randInt(1, 9) : 0);
    const ans = 100 - first;
    return {
      id: uid(),
      topic: 'addition',
      ageGroup,
      level,
      prompt: { ar: 'صديق المائة: كم نضيف لنصل إلى 100؟', en: 'Make 100! Fill in the blank:' },
      display: `${first} + ? = 100`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, 10),
      hint: { ar: `احسب 100 − ${first}.`, en: `Compute 100 − ${first}.` },
      explanation: { ar: `${first} + ${ans} = 100`, en: `${first} + ${ans} = 100` },
      worksheetSpace: 'short',
    };
  }

  if (variant === 'double') {
    const n = randInt(2, ageGroup === 'explorers' ? 12 : 35);
    const isNear = Math.random() < 0.5;
    const second = isNear ? n + 1 : n;
    const ans = n + second;
    return {
      id: uid(),
      topic: 'addition',
      ageGroup,
      level,
      prompt: {
        ar: isNear ? 'حيلة الضعف + 1! احسب بسرعة:' : 'ضعف العدد! احسب بسرعة:',
        en: isNear ? 'Near-doubles trick! Solve fast:' : 'Doubles! Add fast:',
      },
      display: `${n} + ${second} = ?`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, 2),
      hint: {
        ar: isNear ? `ضعف ${n} هو ${n * 2}، ثم أضف 1!` : `ضعف ${n} يعني ${n} مرتين.`,
        en: isNear ? `Double ${n} is ${n * 2}, then add 1!` : `Double ${n} means two groups of ${n}.`,
      },
      explanation: {
        ar: isNear ? `${n} + ${n} = ${n * 2}، ثم + 1 = ${ans}` : `${n} + ${n} = ${ans}`,
        en: isNear ? `${n} + ${n} = ${n * 2}, plus 1 = ${ans}` : `${n} + ${n} = ${ans}`,
      },
      worksheetSpace: 'short',
    };
  }

  if (variant === 'balance') {
    const x1 = randInt(3, 18);
    const x2 = randInt(3, 18);
    const total = x1 + x2;
    const y1 = randInt(1, Math.max(2, total - 2));
    const ans = total - y1;
    return {
      id: uid(),
      topic: 'addition',
      ageGroup,
      level,
      prompt: { ar: 'وازن المعادلة! ما الرقم الناقص؟', en: 'Balance the scale! Find the missing number:' },
      display: `${x1} + ${x2} = ${y1} + ?`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, 3),
      hint: {
        ar: `احسب الطرف الأيسر أولاً (${total}) ثم اطرح ${y1}.`,
        en: `Find the left side (${total}), then subtract ${y1}.`,
      },
      explanation: {
        ar: `${x1} + ${x2} = ${total}، إذن ? = ${total} − ${y1} = ${ans}`,
        en: `${x1} + ${x2} = ${total}, so ? = ${total} − ${y1} = ${ans}`,
      },
      worksheetSpace: 'short',
    };
  }

  if (variant === 'triple') {
    const c =
      ageGroup === 'explorers'
        ? randInt(1, Math.max(4, Math.floor(Math.min(a, b) * 0.8)))
        : randInt(10, 99);
    const total = a + b + c;
    return {
      id: uid(),
      topic: 'addition',
      ageGroup,
      level,
      prompt: { ar: 'اجمع الأرقام الثلاثة معاً:', en: 'Add all three numbers:' },
      display: `${a} + ${b} + ${c} = ?`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(total),
      answerDisplay: { ar: String(total), en: String(total) },
      choices: makeNumberChoices(total, Math.max(2, Math.round(total * 0.08))),
      hint: {
        ar: `اجمع أول رقمين (${a} + ${b} = ${sum}) ثم أضف ${c}.`,
        en: `Add the first two (${a} + ${b} = ${sum}), then add ${c}.`,
      },
      explanation: {
        ar: `${a} + ${b} = ${sum}، ثم ${sum} + ${c} = ${total}`,
        en: `${a} + ${b} = ${sum}, then ${sum} + ${c} = ${total}`,
      },
      worksheetSpace: 'short',
    };
  }

  if (variant === 'missing') {
    const missingFirst = Math.random() < 0.5;
    const ans = missingFirst ? a : b;
    return {
      id: uid(),
      topic: 'addition',
      ageGroup,
      level,
      prompt: { ar: 'أوجد الرقم الناقص:', en: 'Find the missing number:' },
      display: missingFirst ? `? + ${b} = ${sum}` : `${a} + ? = ${sum}`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, Math.max(2, Math.round(ans * 0.1))),
      hint: {
        ar: `اطرح ${missingFirst ? b : a} من ${sum} لتعرف الرقم الناقص.`,
        en: `Subtract ${missingFirst ? b : a} from ${sum}.`,
      },
      explanation: {
        ar: `${sum} − ${missingFirst ? b : a} = ${ans} (التحقق: ${a} + ${b} = ${sum})`,
        en: `${sum} − ${missingFirst ? b : a} = ${ans} (Check: ${a} + ${b} = ${sum})`,
      },
      worksheetSpace: 'short',
    };
  }

  const showVisual = ageGroup === 'explorers' && level <= 2 && a <= 9 && b <= 9;
  const isMakeTenBridge = a >= 2 && a <= 9 && b >= 2 && b <= 9 && a + b > 10;
  const big = Math.max(a, b);
  const small = Math.min(a, b);
  const toTen = 10 - big;
  const remAfterTen = small - toTen;

  const visualRoll = Math.random();
  const useNumberBond = ageGroup === 'explorers' && level <= 3 && sum <= 20 && visualRoll < 0.30;
  const useNumberLine =
    !useNumberBond && ageGroup === 'explorers' && level <= 3 && sum <= 20 && b <= 8 && visualRoll < 0.65;

  const wrongOpDiag = a !== b ? Math.abs(a - b) : null;
  const regroupSlip = sum >= 10 ? sum - 10 : null;
  const bridgeHintAr = isMakeTenBridge
    ? `طريقة تكوين العشرة: ${big} + ${toTen} = 10، ثم 10 + ${remAfterTen} = ؟`
    : `ابدأ بالرقم الأكبر (${big}) وعدّ للأمام بمقدار ${small}.`;
  const bridgeHintEn = isMakeTenBridge
    ? `Make-10 trick: ${big} + ${toTen} = 10, then 10 + ${remAfterTen} = ?`
    : `Start at the bigger number (${big}) and count up ${small}.`;
  const bridgeExplainAr = isMakeTenBridge
    ? `تكوين العشرة: ${big} + ${toTen} = 10، ثم 10 + ${remAfterTen} = ${sum} (إذن ${a} + ${b} = ${sum})`
    : `${a} + ${b} = ${sum} (بإضافة ${b} إلى ${a} نحصل على ${sum})`;
  const bridgeExplainEn = isMakeTenBridge
    ? `Make 10: ${big} + ${toTen} = 10, then 10 + ${remAfterTen} = ${sum} (${a} + ${b} = ${sum})`
    : `${a} + ${b} = ${sum} (adding ${b} to ${a} gives ${sum})`;

  return {
    id: uid(),
    topic: 'addition',
    ageGroup,
    level,
    prompt: useNumberBond
      ? {
          ar: 'أكمل رابط العدد (الكل = الجزء + الجزء):',
          en: 'Complete the Number Bond (whole = part + part):',
        }
      : useNumberLine
      ? {
          ar: 'ساعد الضفدع يقفز على خط الأعداد:',
          en: 'Jump forward on the number line:',
        }
      : isMakeTenBridge
      ? {
          ar: 'احسب باستخدام حيلة تكوين العشرة:',
          en: 'Add using the Make-10 bridge:',
        }
      : {
          ar: 'احسب ناتج الجمع:',
          en: 'Find the sum:',
        },
    display: `${a} + ${b} = ?`,
    displayLtr: true,
    visual: useNumberBond
      ? { emoji: '🟢', count: sum, mode: 'numberbond', nbWhole: null, nbPartA: a, nbPartB: b }
      : useNumberLine
      ? { emoji: '🐸', count: a, mode: 'numberline', nlStart: a, nlDelta: b, nlMax: sum <= 12 ? 12 : 20 }
      : showVisual
      ? { emoji: pick(COUNT_EMOJIS), count: a, operator: '+', secondCount: b }
      : undefined,
    inputKind: 'number',
    answer: String(sum),
    answerDisplay: { ar: String(sum), en: String(sum) },
    choices: makeDiagnosticNumberChoices(
      sum,
      [sum + 1, sum - 1, wrongOpDiag, regroupSlip, swapTensOnes(sum)],
      Math.max(2, Math.round(sum * 0.1))
    ),
    hint: {
      ar: bridgeHintAr,
      en: bridgeHintEn,
    },
    explanation: {
      ar: bridgeExplainAr,
      en: bridgeExplainEn,
    },
    worksheetSpace: 'short',
  };
}

function genSubtraction(ageGroup: AgeGroupId, level: Level): Question {
  let a = 5;
  let b = 2;
  if (ageGroup === 'explorers') {
    const ranges: Record<Level, [number, number]> = {
      1: [2, 9],
      2: [5, 18],
      3: [12, 38],
      4: [25, 80],
      5: [40, 120],
    };
    const [lo, hi] = ranges[level];
    a = randInt(lo, hi);
    b = randInt(1, Math.min(a, Math.max(2, Math.floor(hi * 0.75))));
  } else {
    const ranges: Record<Level, [number, number]> = {
      1: [40, 150],
      2: [120, 490],
      3: [300, 1200],
      4: [900, 4500],
      5: [2500, 9999],
    };
    const [lo, hi] = ranges[level];
    a = randInt(lo, hi);
    b = randInt(Math.floor(lo * 0.35), a - 1);
  }

  const diff = a - b;
  const variant = level >= 2 ? pick(['normal', 'normal', 'normal', 'missing'] as const) : 'normal';

  if (variant === 'missing') {
    const missingFirst = Math.random() < 0.45;
    const ans = missingFirst ? a : b;
    return {
      id: uid(),
      topic: 'subtraction',
      ageGroup,
      level,
      prompt: { ar: 'أوجد الرقم الناقص:', en: 'Find the missing number:' },
      display: missingFirst ? `? − ${b} = ${diff}` : `${a} − ? = ${diff}`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, Math.max(2, Math.round(a * 0.08))),
      hint: {
        ar: missingFirst ? `اجمع ${diff} + ${b}.` : `اطرح ${a} − ${diff}.`,
        en: missingFirst ? `Add ${diff} + ${b}.` : `Subtract ${a} − ${diff}.`,
      },
      explanation: {
        ar: missingFirst
          ? `${diff} + ${b} = ${a}`
          : `${a} − ${diff} = ${b} (التحقق: ${a} − ${b} = ${diff})`,
        en: missingFirst
          ? `${diff} + ${b} = ${a}`
          : `${a} − ${diff} = ${b} (Check: ${a} − ${b} = ${diff})`,
      },
      worksheetSpace: 'short',
    };
  }

  const showVisual = ageGroup === 'explorers' && level <= 2 && a <= 10 && b <= 9;
  const subVisualRoll = Math.random();
  const useNumberBond = ageGroup === 'explorers' && level <= 3 && a <= 20 && subVisualRoll < 0.30;
  const useNumberLine =
    !useNumberBond && ageGroup === 'explorers' && level <= 3 && a <= 20 && b <= 8 && subVisualRoll < 0.65;

  return {
    id: uid(),
    topic: 'subtraction',
    ageGroup,
    level,
    prompt: useNumberBond
      ? {
          ar: 'أوجد الجزء الناقص في رابط العدد:',
          en: 'Find the missing part in the Number Bond:',
        }
      : useNumberLine
      ? {
          ar: 'اقفز للخلف على خط الأعداد:',
          en: 'Jump back on the number line:',
        }
      : {
          ar: 'احسب ناتج الطرح:',
          en: 'Find the difference:',
        },
    display: `${a} − ${b} = ?`,
    displayLtr: true,
    visual: useNumberBond
      ? { emoji: '🟢', count: a, mode: 'numberbond', nbWhole: a, nbPartA: b, nbPartB: null }
      : useNumberLine
      ? { emoji: '🚀', count: a, mode: 'numberline', nlStart: a, nlDelta: -b, nlMax: a <= 12 ? 12 : 20 }
      : showVisual
      ? { emoji: pick(COUNT_EMOJIS), count: a, operator: '-', crossed: b }
      : undefined,
    inputKind: 'number',
    answer: String(diff),
    answerDisplay: { ar: String(diff), en: String(diff) },
    choices: makeDiagnosticNumberChoices(
      diff,
      [diff + 1, diff - 1, a + b, swapTensOnes(diff)],
      Math.max(2, Math.round(a * 0.08))
    ),
    hint: {
      ar: `ابدأ من ${a} وارجع للخلف ${b} خطوات، أو اسأل: كم نضيف لـ ${b} لنصل إلى ${a}؟`,
      en: `Count back ${b} from ${a}, or ask: ${b} + ? = ${a}.`,
    },
    explanation: {
      ar: `${a} − ${b} = ${diff} (التحقق: ${diff} + ${b} = ${a})`,
      en: `${a} − ${b} = ${diff} (Check: ${diff} + ${b} = ${a})`,
    },
    worksheetSpace: 'short',
  };
}

function genMultiplication(ageGroup: AgeGroupId, level: Level): Question {
  let a = 2;
  let b = 2;
  if (level === 1) {
    a = randInt(2, 5);
    b = randInt(1, 10);
  } else if (level === 2) {
    a = randInt(2, 9);
    b = randInt(2, 9);
  } else if (level === 3) {
    a = randInt(4, 12);
    b = randInt(3, 12);
  } else if (level === 4) {
    a = randInt(11, 25);
    b = randInt(3, 9);
  } else {
    a = randInt(12, 35);
    b = randInt(11, 19);
  }
  const ans = a * b;
  const missingFactor = level >= 2 && Math.random() < 0.25;
  if (missingFactor) {
    const hideFirst = Math.random() < 0.5;
    const target = hideFirst ? a : b;
    return {
      id: uid(),
      topic: 'multiplication',
      ageGroup,
      level,
      prompt: { ar: 'أوجد الرقم الناقص في عملية الضرب:', en: 'Find the missing factor:' },
      display: hideFirst ? `? × ${b} = ${ans}` : `${a} × ? = ${ans}`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(target),
      answerDisplay: { ar: String(target), en: String(target) },
      choices: makeNumberChoices(target, 2),
      hint: {
        ar: `اقسم ${ans} على ${hideFirst ? b : a}.`,
        en: `Divide ${ans} by ${hideFirst ? b : a}.`,
      },
      explanation: {
        ar: `${ans} ÷ ${hideFirst ? b : a} = ${target} (لأن ${a} × ${b} = ${ans})`,
        en: `${ans} ÷ ${hideFirst ? b : a} = ${target} (${a} × ${b} = ${ans})`,
      },
      worksheetSpace: 'short',
    };
  }

  return {
    id: uid(),
    topic: 'multiplication',
    ageGroup,
    level,
    prompt: {
      ar: 'احسب ناتج الضرب:',
      en: 'Multiply:',
    },
    display: `${a} × ${b} = ?`,
    displayLtr: true,
    inputKind: 'number',
    answer: String(ans),
    answerDisplay: { ar: String(ans), en: String(ans) },
    choices: makeDiagnosticNumberChoices(
      ans,
      [ans + a, ans - a, ans + b, ans - b, a + b],
      Math.max(a, b)
    ),
    hint: {
      ar: `الضرب يعني جمع ${a} مع نفسه ${b} مرات.`,
      en: `Multiplying means adding ${a} to itself ${b} times.`,
    },
    explanation: {
      ar: `${a} × ${b} = ${ans}`,
      en: `${a} × ${b} = ${ans}`,
    },
    worksheetSpace: 'short',
  };
}

function genDivision(ageGroup: AgeGroupId, level: Level): Question {
  const maxDiv = level === 1 ? 5 : level === 2 ? 9 : level === 3 ? 12 : level === 4 ? 15 : 20;
  const maxQ = level === 1 ? 8 : level === 2 ? 10 : level === 3 ? 12 : level === 4 ? 20 : 35;
  const divisor = randInt(2, maxDiv);
  const quotient = randInt(2, maxQ);
  const dividend = divisor * quotient;
  const missingDiv = level >= 2 && Math.random() < 0.25;
  if (missingDiv) {
    const hideDividend = Math.random() < 0.5;
    const target = hideDividend ? dividend : divisor;
    return {
      id: uid(),
      topic: 'division',
      ageGroup,
      level,
      prompt: { ar: 'أوجد الرقم الناقص في عملية القسمة:', en: 'Find the missing number:' },
      display: hideDividend ? `? ÷ ${divisor} = ${quotient}` : `${dividend} ÷ ? = ${quotient}`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(target),
      answerDisplay: { ar: String(target), en: String(target) },
      choices: makeNumberChoices(target, hideDividend ? divisor : 2),
      hint: {
        ar: hideDividend ? `اضرب ${quotient} × ${divisor}.` : `اسأل: كم × ${quotient} = ${dividend}؟`,
        en: hideDividend ? `Multiply ${quotient} × ${divisor}.` : `Ask: ? × ${quotient} = ${dividend}`,
      },
      explanation: {
        ar: hideDividend
          ? `${quotient} × ${divisor} = ${dividend}`
          : `${dividend} ÷ ${quotient} = ${divisor}`,
        en: hideDividend
          ? `${quotient} × ${divisor} = ${dividend}`
          : `${dividend} ÷ ${quotient} = ${divisor}`,
      },
      worksheetSpace: 'short',
    };
  }

  return {
    id: uid(),
    topic: 'division',
    ageGroup,
    level,
    prompt: {
      ar: 'احسب ناتج القسمة:',
      en: 'Divide:',
    },
    display: `${dividend} ÷ ${divisor} = ?`,
    displayLtr: true,
    inputKind: 'number',
    answer: String(quotient),
    answerDisplay: { ar: String(quotient), en: String(quotient) },
    choices: makeDiagnosticNumberChoices(
      quotient,
      [quotient + 1, quotient - 1, dividend - divisor, divisor],
      2
    ),
    hint: {
      ar: `اسأل نفسك: ${divisor} × كم = ${dividend}؟`,
      en: `Think backwards: ${divisor} × ? = ${dividend}`,
    },
    explanation: {
      ar: `${dividend} ÷ ${divisor} = ${quotient} لأن ${quotient} × ${divisor} = ${dividend}`,
      en: `${dividend} ÷ ${divisor} = ${quotient} because ${quotient} × ${divisor} = ${dividend}`,
    },
    worksheetSpace: 'short',
  };
}

function genCountObjects(ageGroup: AgeGroupId, level: Level): Question {
  const useTenFrame = level >= 2 && Math.random() < 0.35;
  const emoji = pick(COUNT_EMOJIS);
  const label = EMOJI_LABELS[emoji] ?? { ar: 'أشكال', en: 'items' };

  if (useTenFrame) {
    const filled = randInt(1, 9);
    const missing = 10 - filled;
    return {
      id: uid(),
      topic: 'count_objects',
      ageGroup,
      level,
      prompt: {
        ar: 'إطار العشرة: كم دائرة نحتاج لنملأ الـ 10 كاملة؟',
        en: 'Ten-Frame: How many more to make 10?',
      },
      display: `${filled} + ? = 10`,
      displayLtr: true,
      visual: { emoji, count: filled, mode: 'tenframe' },
      inputKind: 'number',
      answer: String(missing),
      answerDisplay: { ar: String(missing), en: String(missing) },
      choices: makeNumberChoices(missing, 2),
      hint: {
        ar: 'عدّ المربعات الفارغة البيضاء فقط.',
        en: 'Count only the empty white boxes.',
      },
      explanation: {
        ar: `يوجد ${filled} ممتلئ و ${missing} فارغ، إذن ${filled} + ${missing} = 10`,
        en: `There are ${filled} filled and ${missing} empty: ${filled} + ${missing} = 10`,
      },
      worksheetSpace: 'short',
    };
  }

  const maxCount = level === 1 ? 8 : level === 2 ? 12 : level === 3 ? 16 : 20;
  const minCount = level === 1 ? 2 : 4;
  const count = randInt(minCount, maxCount);

  return {
    id: uid(),
    topic: 'count_objects',
    ageGroup,
    level,
    prompt: {
      ar: `عدّ الـ ${label.ar} بدقة واكتب العدد:`,
      en: `Count the ${label.en} carefully:`,
    },
    display: `?`,
    displayLtr: true,
    visual: { emoji, count, mode: 'count' },
    inputKind: 'number',
    answer: String(count),
    answerDisplay: { ar: String(count), en: String(count) },
    choices: makeNumberChoices(count, 2),
    hint: {
      ar: 'عدّها واحداً تلو الآخر من اليمين إلى اليسار بدون استعجال.',
      en: 'Point and count one by one from left to right.',
    },
    explanation: {
      ar: `العدد الصحيح للـ ${label.ar} هو ${count}.`,
      en: `There are ${count} ${label.en} in total.`,
    },
    worksheetSpace: 'short',
  };
}

function genOddEven(ageGroup: AgeGroupId, level: Level): Question {
  const showPairs = level <= 3;
  const num = showPairs ? randInt(2, level === 1 ? 10 : 14) : randInt(11, 99);
  const isEven = num % 2 === 0;
  const emoji = pick(COUNT_EMOJIS);

  return {
    id: uid(),
    topic: 'odd_even',
    ageGroup,
    level,
    prompt: {
      ar: `هل العدد التالي فردي أم زوجي؟`,
      en: `Is this number Odd or Even?`,
    },
    display: String(num),
    displayLtr: true,
    visual: showPairs ? { emoji, count: num, mode: 'pairs' } : undefined,
    inputKind: 'symbol',
    answer: isEven ? 'even' : 'odd',
    answerDisplay: {
      ar: isEven ? 'زوجي' : 'فردي',
      en: isEven ? 'Even' : 'Odd',
    },
    choices: [
      { value: 'even', label: { ar: 'زوجي (أزواج كاملة)', en: 'Even (all paired)' } },
      { value: 'odd', label: { ar: 'فردي (يبقى واحد)', en: 'Odd (one left alone)' } },
    ],
    hint: {
      ar: showPairs
        ? 'انظر للصور: لو كل شكل معه صديق فهو زوجي، لو بقي واحد وحيد فهو فردي!'
        : 'انظر لرقم الآحاد: (0، 2، 4، 6، 8) = زوجي، (1، 3، 5، 7، 9) = فردي.',
      en: showPairs
        ? 'If every item has a buddy, it is Even. If one is left alone, it is Odd!'
        : 'Check the last digit: 0,2,4,6,8 = Even; 1,3,5,7,9 = Odd.',
    },
    explanation: {
      ar: isEven
        ? `العدد ${num} زوجي لأنه يُقسّم إلى أزواج متساوية بدون باقٍ.`
        : `العدد ${num} فردي لأنه عند تقسيمه إلى أزواج يبقى 1 وحيداً.`,
      en: isEven
        ? `${num} is Even because it makes equal pairs with none left over.`
        : `${num} is Odd because 1 is left over after pairing.`,
    },
    worksheetSpace: 'short',
  };
}

function genClockTime(ageGroup: AgeGroupId, level: Level): Question {
  const hour = randInt(1, 12);
  const minuteOptions =
    level <= 2 ? [0] : level === 3 ? [0, 30] : [0, 15, 30, 45];
  const minute = pick(minuteOptions);
  const fmtTime = (h: number, m: number) => `${h}:${String(m).padStart(2, '0')}`;
  const correct = fmtTime(hour, minute);

  const labelAr = (h: number, m: number) => {
    if (m === 0) return `${h}:00 (تماماً)`;
    if (m === 30) return `${h}:30 (ونصف)`;
    if (m === 15) return `${h}:15 (وربع)`;
    return `${h}:45 (إلا ربع)`;
  };

  const choicesSet = new Set<string>([correct]);
  const deltas = shuffle([
    [1, 0],
    [-1, 0],
    [2, 0],
    [0, 30],
    [0, 15],
    [0, -15],
    [3, 0],
  ]);
  for (const [dh, dm] of deltas) {
    if (choicesSet.size >= 4) break;
    const nh = ((hour - 1 + dh + 12) % 12) + 1;
    let nm = (minute + dm + 60) % 60;
    if (level <= 2) nm = 0;
    else if (level === 3 && nm !== 0 && nm !== 30) nm = 30;
    choicesSet.add(fmtTime(nh, nm));
  }

  return {
    id: uid(),
    topic: 'clock_time',
    ageGroup,
    level,
    prompt: {
      ar: 'كم تشير الساعة الآن؟',
      en: 'What time does the clock show?',
    },
    display: '?? : ??',
    displayLtr: true,
    visual: { emoji: '🕐', count: hour, mode: 'clock', hour, minute },
    inputKind: 'symbol',
    answer: correct,
    answerDisplay: { ar: labelAr(hour, minute), en: correct },
    choices: shuffle(Array.from(choicesSet)).map((val) => {
      const [hStr, mStr] = val.split(':');
      const h = Number(hStr);
      const m = Number(mStr);
      return {
        value: val,
        label: { ar: labelAr(h, m), en: val },
      };
    }),
    hint: {
      ar: 'العقرب القصير يشير للساعات، والعقرب الطويل الأحمر يشير للدقائق (عند 12 = تماماً، عند 6 = ونصف).',
      en: 'The short hand points to the hour; the long red hand points to minutes (12 = :00, 6 = :30).',
    },
    explanation: {
      ar: `العقرب القصير عند ${hour} والطويل عند ${
        minute === 0 ? '12' : minute === 30 ? '6' : minute === 15 ? '3' : '9'
      } ← الساعة ${labelAr(hour, minute)}.`,
      en: `The hour hand is on ${hour} and the minute hand shows :${String(minute).padStart(2, '0')} → ${correct}.`,
    },
    worksheetSpace: 'short',
  };
}

function genCompare(ageGroup: AgeGroupId, level: Level): Question {
  let leftText = '';
  let rightText = '';
  let leftVal = 0;
  let rightVal = 0;

  if (ageGroup === 'explorers' && level === 1 && Math.random() < 0.5) {
    const e = pick(COUNT_EMOJIS);
    leftVal = randInt(1, 7);
    rightVal = Math.random() < 0.2 ? leftVal : randInt(1, 7);
    const sym = leftVal > rightVal ? '>' : leftVal < rightVal ? '<' : '=';
    return {
      id: uid(),
      topic: 'compare',
      ageGroup,
      level,
      prompt: { ar: 'أي مجموعة أكبر؟ اختر العلامة:', en: 'Compare the two groups:' },
      display: `${leftVal}  ?  ${rightVal}`,
      displayLtr: true,
      visual: { emoji: e, count: leftVal, secondCount: rightVal, mode: 'compare' },
      inputKind: 'symbol',
      answer: sym,
      answerDisplay: { ar: sym, en: sym },
      choices: [
        { value: '<', label: { ar: '< (أصغر من)', en: '< (less than)' } },
        { value: '=', label: { ar: '= (يساوي)', en: '= (equal to)' } },
        { value: '>', label: { ar: '> (أكبر من)', en: '> (greater than)' } },
      ],
      hint: { ar: 'عدّ كل مجموعة وفم التمساح يتجه نحو المجموعة الأكبر!', en: 'Count both groups—the open mouth faces the bigger one!' },
      explanation: { ar: `${leftVal} ${sym} ${rightVal}`, en: `${leftVal} ${sym} ${rightVal}` },
      worksheetSpace: 'short',
    };
  }

  if (ageGroup === 'explorers') {
    if (level >= 3 && Math.random() < 0.45) {
      const a = randInt(2, 12 + level * 3);
      const b = randInt(2, 10 + level * 2);
      const isSub = Math.random() < 0.4 && a > b;
      leftVal = isSub ? a - b : a + b;
      rightVal = Math.random() < 0.2 ? leftVal : randInt(Math.max(1, leftVal - 6), leftVal + 6);
      leftText = isSub ? `${a} − ${b}` : `${a} + ${b}`;
      rightText = String(rightVal);
    } else {
      const max = level === 1 ? 10 : level === 2 ? 25 : level === 3 ? 60 : level === 4 ? 120 : 250;
      leftVal = randInt(0, max);
      if (Math.random() < 0.2) rightVal = leftVal;
      else rightVal = randInt(0, max);
      leftText = String(leftVal);
      rightText = String(rightVal);
    }
  } else {
    const mode = level >= 3 ? pick(['expr', 'fractions', 'negatives'] as const) : level >= 2 ? 'expr' : 'plain';
    if (mode === 'fractions') {
      const d1 = pick([2, 3, 4, 5, 6, 8]);
      const d2 = pick([2, 3, 4, 5, 6, 8]);
      const n1 = randInt(1, d1 - 1);
      const n2 = randInt(1, d2 - 1);
      leftVal = n1 / d1;
      rightVal = n2 / d2;
      leftText = `${n1}/${d1}`;
      rightText = `${n2}/${d2}`;
    } else if (mode === 'negatives' && ageGroup === 'masters') {
      leftVal = -randInt(1, 25);
      rightVal = Math.random() < 0.15 ? leftVal : -randInt(1, 25);
      leftText = String(leftVal);
      rightText = String(rightVal);
    } else if (mode === 'expr') {
      const a = randInt(2, 10 + level * 2);
      const b = randInt(2, 9);
      const c = randInt(2, 10 + level * 2);
      const d = randInt(2, 9);
      leftVal = a * b;
      rightVal = level >= 3 ? c * d : randInt(leftVal - 8, leftVal + 8);
      leftText = `${a} × ${b}`;
      rightText = level >= 3 ? `${c} × ${d}` : String(rightVal);
    } else {
      leftVal = randInt(10, 500);
      rightVal = Math.random() < 0.2 ? leftVal : randInt(10, 500);
      leftText = String(leftVal);
      rightText = String(rightVal);
    }
  }

  const symbol = leftVal > rightVal ? '>' : leftVal < rightVal ? '<' : '=';

  return {
    id: uid(),
    topic: 'compare',
    ageGroup,
    level,
    prompt: {
      ar: 'اختر العلامة الصحيحة بين الطرفين:',
      en: 'Choose the correct sign:',
    },
    display: `${leftText}   ?   ${rightText}`,
    displayLtr: true,
    inputKind: 'symbol',
    answer: symbol,
    answerDisplay: { ar: symbol, en: symbol },
    choices: [
      { value: '<', label: { ar: '< (أصغر من)', en: '< (less than)' } },
      { value: '=', label: { ar: '= (يساوي)', en: '= (equal to)' } },
      { value: '>', label: { ar: '> (أكبر من)', en: '> (greater than)' } },
    ],
    hint: {
      ar: 'تذكّر: فم التمساح (< أو >) يتجه دائماً نحو الرقم الأكبر!',
      en: 'Remember: the open mouth always faces the bigger number!',
    },
    explanation: {
      ar: `${leftText} (${leftVal}) ${symbol} ${rightText} (${rightVal})`,
      en: `${leftText} (${leftVal}) ${symbol} ${rightText} (${rightVal})`,
    },
    worksheetSpace: 'short',
  };
}

function genSequence(ageGroup: AgeGroupId, level: Level): Question {
  // Fun colorful emoji pattern for age 6-7 learners!
  if (ageGroup === 'explorers' && level <= 3 && Math.random() < 0.42) {
    const pat = pick(PATTERN_PAIRS);
    const len = pat.length === 2 ? 4 : 6;
    const seq = Array.from({ length: len }).map((_, i) => pat[i % pat.length]);
    const ans = pat[len % pat.length];
    return {
      id: uid(),
      topic: 'sequence',
      ageGroup,
      level,
      prompt: { ar: 'أكمل النمط: ما الشكل التالي؟', en: 'Complete the pattern! What comes next?' },
      display: `${seq.join('  ')}  ?`,
      displayLtr: true,
      inputKind: 'symbol',
      answer: ans,
      answerDisplay: { ar: ans, en: ans },
      choices: shuffle(Array.from(new Set([...pat, pick(COUNT_EMOJIS)]))).slice(0, 4).map((em) => ({
        value: em,
        label: { ar: em, en: em },
      })),
      hint: { ar: 'لاحظ ترتيب الأشكال التي تتكرر بالترتيب.', en: 'Look at the group of shapes that repeats.' },
      explanation: {
        ar: `النمط يتكرر (${pat.join(' ')}) لذلك الشكل التالي هو ${ans}`,
        en: `The pattern repeats (${pat.join(' ')}), so the next shape is ${ans}`,
      },
      worksheetSpace: 'short',
    };
  }

  const mode =
    ageGroup === 'masters' && level >= 3
      ? pick(['arith', 'geo', 'squares', 'growing'] as const)
      : ageGroup === 'champions' && level >= 3
      ? pick(['arith', 'arith', 'growing', 'squares'] as const)
      : 'arith';
  let seq: number[] = [];
  let stepDescAr = '';
  let stepDescEn = '';

  if (mode === 'geo') {
    const start = randInt(1, 5);
    const ratio = pick([2, 3]);
    seq = [0, 1, 2, 3, 4].map((i) => start * Math.pow(ratio, i));
    stepDescAr = `كل رقم = الرقم السابق × ${ratio}`;
    stepDescEn = `Each term multiplies the previous by ${ratio}`;
  } else if (mode === 'squares') {
    const offset = randInt(1, 5);
    seq = [0, 1, 2, 3, 4].map((i) => (offset + i) * (offset + i));
    stepDescAr = 'متتالية مربعات الأعداد (n²)';
    stepDescEn = 'Sequence of square numbers (n²)';
  } else if (mode === 'growing') {
    const start = randInt(1, 6);
    const vals = [start];
    for (let i = 1; i < 5; i++) vals.push(vals[i - 1] + i + 1);
    seq = vals;
    stepDescAr = 'الفروق تزيد بمقدار +1 كل مرة (+2، +3، +4، +5)';
    stepDescEn = 'Differences grow by +1 each step (+2, +3, +4, +5)';
  } else {
    const stepChoices =
      ageGroup === 'explorers'
        ? level === 1
          ? [1, 2]
          : level <= 3
          ? [2, 3, 5]
          : [2, 3, 4, 5, 10]
        : ageGroup === 'champions'
        ? [3, 4, 5, 6, 7, 10, -2, -5]
        : [4, 6, 7, 9, 12, -3, -6, -8];

    const step = pick(stepChoices);
    const start = step < 0 ? randInt(30, 80) : randInt(1, ageGroup === 'explorers' ? 15 : 40);
    seq = [0, 1, 2, 3, 4].map((i) => start + step * i);
    stepDescAr = step > 0 ? `كل رقم يزيد بمقدار ${step}` : `كل رقم ينقص بمقدار ${Math.abs(step)}`;
    stepDescEn = step > 0 ? `Each term adds ${step}` : `Each term subtracts ${Math.abs(step)}`;
  }

  const missingIdx = ageGroup === 'explorers' && level <= 2 ? 4 : randInt(2, 4);
  const ans = seq[missingIdx];
  const displayArr = seq.map((n, i) => (i === missingIdx ? '?' : String(n)));

  return {
    id: uid(),
    topic: 'sequence',
    ageGroup,
    level,
    prompt: {
      ar: 'اكتشف النمط وأكمل الرقم الناقص:',
      en: 'Find the pattern and missing number:',
    },
    display: displayArr.join(' , '),
    displayLtr: true,
    inputKind: 'number',
    answer: String(ans),
    answerDisplay: { ar: String(ans), en: String(ans) },
    choices: makeNumberChoices(ans, Math.max(2, Math.abs(seq[1] - seq[0]))),
    hint: {
      ar: 'انظر إلى الفرق بين رقمين متجاورين لاكتشاف القاعدة.',
      en: 'Check the jump between two neighboring numbers to find the rule.',
    },
    explanation: {
      ar: `${stepDescAr}. إذن الرقم الناقص هو ${ans}.`,
      en: `${stepDescEn}. So the missing number is ${ans}.`,
    },
    worksheetSpace: 'short',
  };
}

function genPlaceValue(ageGroup: AgeGroupId, level: Level): Question {
  const max =
    ageGroup === 'explorers'
      ? level <= 2
        ? 99
        : 999
      : level <= 2
      ? 999
      : 9999;
  const min = max >= 1000 ? 1000 : max >= 100 ? 100 : 12;
  const num = randInt(min, max);
  const digits = String(num).split('').map(Number);

  const places =
    digits.length === 2
      ? [
          { nameAr: 'الآحاد', nameEn: 'ones', idx: 1, mult: 1 },
          { nameAr: 'العشرات', nameEn: 'tens', idx: 0, mult: 10 },
        ]
      : digits.length === 3
      ? [
          { nameAr: 'الآحاد', nameEn: 'ones', idx: 2, mult: 1 },
          { nameAr: 'العشرات', nameEn: 'tens', idx: 1, mult: 10 },
          { nameAr: 'المئات', nameEn: 'hundreds', idx: 0, mult: 100 },
        ]
      : [
          { nameAr: 'العشرات', nameEn: 'tens', idx: 2, mult: 10 },
          { nameAr: 'المئات', nameEn: 'hundreds', idx: 1, mult: 100 },
          { nameAr: 'الآلاف', nameEn: 'thousands', idx: 0, mult: 1000 },
        ];

  const chosen = pick(places);
  const digitVal = digits[chosen.idx];
  const askExpanded = level >= 2 && Math.random() < 0.25 && num < 1000;
  if (askExpanded) {
    const parts = digits
      .map((d, idx) => d * Math.pow(10, digits.length - 1 - idx))
      .filter((v) => v > 0);
    return {
      id: uid(),
      topic: 'place_value',
      ageGroup,
      level,
      prompt: {
        ar: 'اجمع الصيغة التحليلية واكتب العدد:',
        en: 'Combine the expanded form into a number:',
      },
      display: parts.join(' + ') + ' = ?',
      displayLtr: true,
      inputKind: 'number',
      answer: String(num),
      answerDisplay: { ar: String(num), en: String(num) },
      choices: makeNumberChoices(num, 10),
      hint: { ar: 'اجمع المئات ثم العشرات ثم الآحاد.', en: 'Add hundreds, tens, then ones.' },
      explanation: {
        ar: `${parts.join(' + ')} = ${num}`,
        en: `${parts.join(' + ')} = ${num}`,
      },
      worksheetSpace: 'short',
    };
  }
  const askValue = ageGroup === 'champions' && level >= 2 && Math.random() < 0.55;

  const ans = askValue ? digitVal * chosen.mult : digitVal;

  return {
    id: uid(),
    topic: 'place_value',
    ageGroup,
    level,
    prompt: askValue
      ? {
          ar: `ما هي القيمة المكانية للرقم (${digitVal}) في العدد التالي؟`,
          en: `What is the value of the digit (${digitVal}) in this number?`,
        }
      : {
          ar: `ما هو الرقم الموجود في خانة ${chosen.nameAr}؟`,
          en: `Which digit is in the ${chosen.nameEn} place?`,
        },
    display: String(num),
    displayLtr: true,
    inputKind: 'number',
    answer: String(ans),
    answerDisplay: { ar: String(ans), en: String(ans) },
    choices: askValue
      ? shuffle(
          Array.from(new Set([ans, digitVal, digitVal * 10, digitVal * 100, digitVal * 1000])).slice(
            0,
            4
          )
        ).map((v) => ({ value: String(v), label: { ar: String(v), en: String(v) } }))
      : makeNumberChoices(ans, 2),
    hint: {
      ar: `اقرأ الخانات من اليمين إلى اليسار: آحاد، عشرات، مئات، آلاف.`,
      en: `Read places from right to left: ones, tens, hundreds, thousands.`,
    },
    explanation: {
      ar: askValue
        ? `الرقم ${digitVal} في خانة ${chosen.nameAr}، إذن قيمته = ${digitVal} × ${chosen.mult} = ${ans}`
        : `في العدد ${num}، الرقم الموجود في خانة ${chosen.nameAr} هو ${digitVal}`,
      en: askValue
        ? `The digit ${digitVal} is in the ${chosen.nameEn} place, so its value is ${digitVal} × ${chosen.mult} = ${ans}`
        : `In ${num}, the digit in the ${chosen.nameEn} place is ${digitVal}`,
    },
    worksheetSpace: 'short',
  };
}

function genFractions(ageGroup: AgeGroupId, level: Level): Question {
  const sameDen = ageGroup === 'champions' && level <= 3;

  if (sameDen) {
    const den = pick([4, 5, 6, 8, 10]);
    const isAdd = Math.random() < 0.65;
    let a = randInt(1, den - 2);
    let b = randInt(1, den - a);
    if (!isAdd) {
      a = randInt(2, den - 1);
      b = randInt(1, a - 1);
    }
    const resNum = isAdd ? a + b : a - b;
    const g = gcd(resNum, den);
    const sn = resNum / g;
    const sd = den / g;
    const canonical = sd === 1 ? `${sn}` : `${sn}/${sd}`;
    const op = isAdd ? '+' : '−';

    return {
      id: uid(),
      topic: 'fractions',
      ageGroup,
      level,
      prompt: {
        ar: 'احسب ناتج الكسر (في أبسط صورة):',
        en: 'Solve the fraction (in simplest form):',
      },
      display: `${a}/${den}  ${op}  ${b}/${den}  =  ?`,
      displayLtr: true,
      inputKind: 'fraction',
      answer: canonical,
      answerDisplay: { ar: canonical, en: canonical },
      choices: makeFractionChoices(resNum, den),
      hint: {
        ar: `المقامات متساوية (${den})، لذلك نجمع أو نطرح البسط فقط ثم نبسط إن أمكن.`,
        en: `Denominators match (${den}), so combine the numerators and simplify if possible.`,
      },
      explanation: {
        ar: `${a}/${den} ${op} ${b}/${den} = ${resNum}/${den}${
          g > 1 ? ` = ${canonical} بعد التبسيط` : ''
        }`,
        en: `${a}/${den} ${op} ${b}/${den} = ${resNum}/${den}${
          g > 1 ? ` = ${canonical} simplified` : ''
        }`,
      },
      worksheetSpace: 'short',
    };
  }

  // Fraction of a whole number (super practical!)
  if (Math.random() < 0.25) {
    const den = pick([2, 3, 4, 5, 6, 8, 10]);
    const num = randInt(1, den - 1);
    const whole = den * randInt(2, 8 + level);
    const ans = (num * whole) / den;
    return {
      id: uid(),
      topic: 'fractions',
      ageGroup,
      level,
      prompt: {
        ar: `احسب قيمة الكسر من العدد:`,
        en: `Find the fraction of the number:`,
      },
      display: `${num}/${den}  ×  ${whole}  =  ?`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, Math.max(2, Math.round(ans * 0.2))),
      hint: {
        ar: `اقسم ${whole} على ${den} أولاً، ثم اضرب الناتج في ${num}.`,
        en: `Divide ${whole} by ${den} first, then multiply by ${num}.`,
      },
      explanation: {
        ar: `(${whole} ÷ ${den}) × ${num} = ${whole / den} × ${num} = ${ans}`,
        en: `(${whole} ÷ ${den}) × ${num} = ${whole / den} × ${num} = ${ans}`,
      },
      worksheetSpace: 'short',
    };
  }

  // Different denominators (higher level)
  const d1 = pick([2, 3, 4, 5]);
  const d2 = pick([3, 4, 6, 8, 10].filter((x) => x !== d1));
  const n1 = randInt(1, d1 - 1);
  const n2 = randInt(1, d2 - 1);
  const common = (d1 * d2) / gcd(d1, d2);
  const numSum = n1 * (common / d1) + n2 * (common / d2);
  const g = gcd(numSum, common);
  const sn = numSum / g;
  const sd = common / g;
  const canonical = sd === 1 ? `${sn}` : `${sn}/${sd}`;

  return {
    id: uid(),
    topic: 'fractions',
    ageGroup,
    level,
    prompt: {
      ar: 'وحّد المقامات واحسب في أبسط صورة:',
      en: 'Find a common denominator and add (simplest form):',
    },
    display: `${n1}/${d1}  +  ${n2}/${d2}  =  ?`,
    displayLtr: true,
    inputKind: 'fraction',
    answer: canonical,
    answerDisplay: { ar: canonical, en: canonical },
    choices: makeFractionChoices(numSum, common),
    hint: {
      ar: `أصغر مقام مشترك للعددين ${d1} و ${d2} هو ${common}.`,
      en: `The least common denominator of ${d1} and ${d2} is ${common}.`,
    },
    explanation: {
      ar: `${n1 * (common / d1)}/${common} + ${n2 * (common / d2)}/${common} = ${numSum}/${common} = ${canonical}`,
      en: `${n1 * (common / d1)}/${common} + ${n2 * (common / d2)}/${common} = ${numSum}/${common} = ${canonical}`,
    },
    worksheetSpace: 'line',
  };
}

function genDecimals(ageGroup: AgeGroupId, level: Level): Question {
  const mode = level <= 2 ? pick(['add', 'sub', 'mul10']) : pick(['add', 'sub', 'mul', 'mul10', 'div10']);
  if (mode === 'mul10') {
    const a = Number((randInt(12, 350) / (level <= 2 ? 10 : 100)).toFixed(level <= 2 ? 1 : 2));
    const factor = pick(level <= 2 ? [10, 100] : [10, 100, 1000]);
    const ans = Number((a * factor).toFixed(4));
    return {
      id: uid(),
      topic: 'decimals',
      ageGroup,
      level,
      prompt: { ar: 'احسب ناتج الضرب العشري:', en: 'Multiply by power of ten:' },
      display: `${a} × ${factor} = ?`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeDecimalChoices(ans),
      hint: {
        ar: 'حرّك الفاصلة العشرية لليمين بعدد الأصفار.',
        en: 'Shift the decimal point right by the number of zeros.',
      },
      explanation: { ar: `${a} × ${factor} = ${ans}`, en: `${a} × ${factor} = ${ans}` },
      worksheetSpace: 'short',
    };
  }
  if (mode === 'div10') {
    const base = randInt(15, 650);
    const factor = pick([10, 100]);
    const ans = Number((base / factor).toFixed(3));
    return {
      id: uid(),
      topic: 'decimals',
      ageGroup,
      level,
      prompt: { ar: 'اقسم على قوى العشرة:', en: 'Divide by power of ten:' },
      display: `${base} ÷ ${factor} = ?`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeDecimalChoices(ans),
      hint: {
        ar: 'حرّك الفاصلة العشرية لليسار بعدد الأصفار.',
        en: 'Shift the decimal point left by the number of zeros.',
      },
      explanation: { ar: `${base} ÷ ${factor} = ${ans}`, en: `${base} ÷ ${factor} = ${ans}` },
      worksheetSpace: 'short',
    };
  }
  if (mode === 'add') {
    const a = Number((randInt(10, 99) / 10).toFixed(1));
    const b = Number((randInt(5, 85) / 10).toFixed(1));
    const ans = Number((a + b).toFixed(2));
    return {
      id: uid(),
      topic: 'decimals',
      ageGroup,
      level,
      prompt: {
        ar: 'احسب ناتج جمع الأعداد العشرية:',
        en: 'Add the decimals:',
      },
      display: `${a} + ${b} = ?`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeDecimalChoices(ans),
      hint: {
        ar: 'ضع الفاصلة العشرية تحت الفاصلة العشرية ثم اجمع.',
        en: 'Line up the decimal points, then add.',
      },
      explanation: {
        ar: `${a} + ${b} = ${ans}`,
        en: `${a} + ${b} = ${ans}`,
      },
      worksheetSpace: 'short',
    };
  }
  if (mode === 'sub') {
    const a = Number((randInt(30, 150) / 10).toFixed(1));
    const b = Number((randInt(5, Math.floor(a * 10) - 5) / 10).toFixed(1));
    const ans = Number((a - b).toFixed(2));
    return {
      id: uid(),
      topic: 'decimals',
      ageGroup,
      level,
      prompt: {
        ar: 'احسب ناتج طرح الأعداد العشرية:',
        en: 'Subtract the decimals:',
      },
      display: `${a} − ${b} = ?`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeDecimalChoices(ans),
      hint: {
        ar: 'ضع الفاصلة العشرية تحت الفاصلة العشرية ثم اطرح.',
        en: 'Align the decimal points vertically and subtract.',
      },
      explanation: {
        ar: `${a} − ${b} = ${ans}`,
        en: `${a} − ${b} = ${ans}`,
      },
      worksheetSpace: 'short',
    };
  }

  const a = Number((randInt(11, 45) / 10).toFixed(1));
  const b = pick([2, 3, 4, 5, 0.5, 1.5]);
  const ans = Number((a * b).toFixed(2));
  return {
    id: uid(),
    topic: 'decimals',
    ageGroup,
    level,
    prompt: {
      ar: 'احسب ناتج ضرب الأعداد العشرية:',
      en: 'Multiply the decimals:',
    },
    display: `${a} × ${b} = ?`,
    displayLtr: true,
    inputKind: 'number',
    answer: String(ans),
    answerDisplay: { ar: String(ans), en: String(ans) },
    choices: makeDecimalChoices(ans),
    hint: {
      ar: 'اضرب الأرقام بدون فاصلة، ثم ضع الفاصلة بعد مجموع الخانات العشرية.',
      en: 'Multiply ignoring decimals, then place the decimal point back.',
    },
    explanation: {
      ar: `${a} × ${b} = ${ans}`,
      en: `${a} × ${b} = ${ans}`,
    },
    worksheetSpace: 'short',
  };
}

function genIntegers(ageGroup: AgeGroupId, level: Level): Question {
  const mode = level <= 2 ? pick(['add', 'sub']) : pick(['add', 'sub', 'mul', 'div']);
  const max = 8 + level * 5;
  let a = randInt(-max, max);
  let b = randInt(-max, max);
  if (a === 0) a = -3;
  if (b === 0) b = -5;
  // Ensure at least one negative
  if (a > 0 && b > 0) a = -a;

  const fmt = (n: number) => (n < 0 ? `(${n})` : `${n}`);

  if (mode === 'div') {
    const divisor = (Math.random() < 0.5 ? -1 : 1) * randInt(2, 9);
    const quotient = (Math.random() < 0.5 ? -1 : 1) * randInt(2, 10 + level);
    const dividend = divisor * quotient;
    if (dividend > 0 && divisor > 0) {
      return {
        id: uid(),
        topic: 'integers',
        ageGroup,
        level,
        prompt: { ar: 'اقسم الأعداد الصحيحة:', en: 'Divide the integers:' },
        display: `${fmt(-dividend)} ÷ ${fmt(divisor)} = ?`,
        displayLtr: true,
        inputKind: 'number',
        answer: String(-quotient),
        answerDisplay: { ar: String(-quotient), en: String(-quotient) },
        choices: makeNumberChoices(-quotient, 3, true),
        hint: { ar: 'سالب ÷ موجب = سالب، وسالب ÷ سالب = موجب.', en: 'Different signs = negative; same signs = positive.' },
        explanation: { ar: `${fmt(-dividend)} ÷ ${fmt(divisor)} = ${-quotient}`, en: `${fmt(-dividend)} ÷ ${fmt(divisor)} = ${-quotient}` },
        worksheetSpace: 'short',
      };
    }
    return {
      id: uid(),
      topic: 'integers',
      ageGroup,
      level,
      prompt: { ar: 'اقسم الأعداد الصحيحة:', en: 'Divide the integers:' },
      display: `${fmt(dividend)} ÷ ${fmt(divisor)} = ?`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(quotient),
      answerDisplay: { ar: String(quotient), en: String(quotient) },
      choices: makeNumberChoices(quotient, 3, true),
      hint: { ar: 'سالب ÷ موجب = سالب، وسالب ÷ سالب = موجب.', en: 'Different signs = negative; same signs = positive.' },
      explanation: { ar: `${fmt(dividend)} ÷ ${fmt(divisor)} = ${quotient}`, en: `${fmt(dividend)} ÷ ${fmt(divisor)} = ${quotient}` },
      worksheetSpace: 'short',
    };
  }

  if (mode === 'add') {
    const ans = a + b;
    return {
      id: uid(),
      topic: 'integers',
      ageGroup,
      level,
      prompt: {
        ar: 'احسب قيمة العملية على الأعداد الصحيحة:',
        en: 'Evaluate the integer expression:',
      },
      display: `${fmt(a)} + ${fmt(b)} = ?`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, 3, true),
      hint: {
        ar: 'تخيّل خط الأعداد: الموجب يتحرك لليمين والسالب يتحرك لليسار.',
        en: 'Picture a number line: positive moves right, negative moves left.',
      },
      explanation: {
        ar: `${fmt(a)} + ${fmt(b)} = ${ans}`,
        en: `${fmt(a)} + ${fmt(b)} = ${ans}`,
      },
      worksheetSpace: 'short',
    };
  }
  if (mode === 'sub') {
    const ans = a - b;
    return {
      id: uid(),
      topic: 'integers',
      ageGroup,
      level,
      prompt: {
        ar: 'احسب ناتج طرح الأعداد الصحيحة:',
        en: 'Subtract the integers:',
      },
      display: `${fmt(a)} − ${fmt(b)} = ?`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, 3, true),
      hint: {
        ar: 'طرح عدد سالب يعادل جمع نفس العدد بالموجب!',
        en: 'Subtracting a negative is the same as adding a positive!',
      },
      explanation: {
        ar: `${fmt(a)} − ${fmt(b)} = ${a} ${-b >= 0 ? `+ ${-b}` : `− ${Math.abs(-b)}`} = ${ans}`,
        en: `${fmt(a)} − ${fmt(b)} = ${a} ${-b >= 0 ? `+ ${-b}` : `− ${Math.abs(-b)}`} = ${ans}`,
      },
      worksheetSpace: 'short',
    };
  }

  a = randInt(-9, 9) || -4;
  b = randInt(-9, 9) || -3;
  if (a > 0 && b > 0) a = -a;
  const ans = a * b;
  return {
    id: uid(),
    topic: 'integers',
    ageGroup,
    level,
    prompt: {
      ar: 'احسب ناتج ضرب الأعداد الصحيحة:',
      en: 'Multiply the integers:',
    },
    display: `${fmt(a)} × ${fmt(b)} = ?`,
    displayLtr: true,
    inputKind: 'number',
    answer: String(ans),
    answerDisplay: { ar: String(ans), en: String(ans) },
    choices: makeNumberChoices(ans, 4, true),
    hint: {
      ar: 'سالب × سالب = موجب، وموجب × سالب = سالب.',
      en: 'Negative × negative = positive; positive × negative = negative.',
    },
    explanation: {
      ar: `${fmt(a)} × ${fmt(b)} = ${ans}`,
      en: `${fmt(a)} × ${fmt(b)} = ${ans}`,
    },
    worksheetSpace: 'short',
  };
}

function genOrderOfOps(ageGroup: AgeGroupId, level: Level): Question {
  let expr = '';
  let ans = 0;
  let stepAr = '';
  let stepEn = '';

  if (level <= 2) {
    const a = randInt(2, 12);
    const b = randInt(2, 9);
    const c = randInt(2, 8);
    const pattern = pick(['addMul', 'parenMul', 'subMul', 'divAdd'] as const);
    if (pattern === 'addMul') {
      ans = a + b * c;
      expr = `${a} + ${b} × ${c}`;
      stepAr = `نضرب أولاً: ${b} × ${c} = ${b * c}، ثم نجمع: ${a} + ${b * c} = ${ans}`;
      stepEn = `Multiply first: ${b} × ${c} = ${b * c}, then add: ${a} + ${b * c} = ${ans}`;
    } else if (pattern === 'parenMul') {
      ans = (a + b) * c;
      expr = `(${a} + ${b}) × ${c}`;
      stepAr = `نحسب ما داخل القوس أولاً: ${a} + ${b} = ${a + b}، ثم نضرب: ${a + b} × ${c} = ${ans}`;
      stepEn = `Parentheses first: ${a} + ${b} = ${a + b}, then multiply: ${a + b} × ${c} = ${ans}`;
    } else if (pattern === 'subMul') {
      const big = b * c + randInt(2, 15);
      ans = big - b * c;
      expr = `${big} − ${b} × ${c}`;
      stepAr = `نضرب أولاً: ${b} × ${c} = ${b * c}، ثم نطرح: ${big} − ${b * c} = ${ans}`;
      stepEn = `Multiply first: ${b} × ${c} = ${b * c}, then subtract: ${big} − ${b * c} = ${ans}`;
    } else {
      const q = randInt(2, 9);
      const d = randInt(2, 8);
      ans = q + c;
      expr = `${q * d} ÷ ${d} + ${c}`;
      stepAr = `نقسم أولاً: ${q * d} ÷ ${d} = ${q}، ثم نجمع: ${q} + ${c} = ${ans}`;
      stepEn = `Divide first: ${q * d} ÷ ${d} = ${q}, then add: ${q} + ${c} = ${ans}`;
    }
  } else {
    const a = randInt(2, 6);
    const b = randInt(2, 8);
    const c = randInt(2, 6);
    const d = randInt(1, 9);
    if (Math.random() < 0.5) {
      ans = a * a + b * c - d;
      expr = `${a}² + ${b} × ${c} − ${d}`;
      stepAr = `الأسس: ${a}² = ${a * a}، الضرب: ${b} × ${c} = ${b * c}، ثم ${a * a} + ${b * c} − ${d} = ${ans}`;
      stepEn = `Power: ${a}² = ${a * a}, multiply: ${b} × ${c} = ${b * c}, then ${a * a} + ${b * c} − ${d} = ${ans}`;
    } else {
      ans = (b + c) * a - d;
      expr = `(${b} + ${c}) × ${a} − ${d}`;
      stepAr = `الأقواس: ${b} + ${c} = ${b + c}، الضرب: ${b + c} × ${a} = ${(b + c) * a}، ثم الطرح = ${ans}`;
      stepEn = `Parentheses: ${b} + ${c} = ${b + c}, multiply = ${(b + c) * a}, subtract ${d} = ${ans}`;
    }
  }

  return {
    id: uid(),
    topic: 'order_of_ops',
    ageGroup,
    level,
    prompt: {
      ar: 'احسب القيمة مع احترام ترتيب العمليات:',
      en: 'Evaluate using order of operations:',
    },
    display: `${expr} = ?`,
    displayLtr: true,
    inputKind: 'number',
    answer: String(ans),
    answerDisplay: { ar: String(ans), en: String(ans) },
    choices: makeNumberChoices(ans, 4, true),
    hint: {
      ar: 'الترتيب: الأقواس ← الأسس ← الضرب والقسمة ← الجمع والطرح.',
      en: 'Order: Parentheses → Exponents → Multiply/Divide → Add/Subtract.',
    },
    explanation: { ar: stepAr, en: stepEn },
    worksheetSpace: 'line',
  };
}

function genPercentages(ageGroup: AgeGroupId, level: Level): Question {
  const percents = level <= 2 ? [10, 20, 25, 50] : [5, 10, 15, 20, 25, 30, 40, 50, 75];
  const p = pick(percents);
  // Choose base so result is a clean integer
  const multiplier = p % 25 === 0 ? 4 : p % 10 === 0 ? 10 : 20;
  const base = multiplier * randInt(2, 12 + level * 2);
  const part = (p * base) / 100;

  if (level >= 3 && Math.random() < 0.3) {
    const inc = Math.random() < 0.5;
    const ans = inc ? base + part : base - part;
    return {
      id: uid(),
      topic: 'percentages',
      ageGroup,
      level,
      prompt: {
        ar: inc ? `زد العدد ${base} بنسبة ${p}%:` : `أنقص العدد ${base} بنسبة ${p}%:`,
        en: inc ? `Increase ${base} by ${p}%:` : `Decrease ${base} by ${p}%:`,
      },
      display: `${base} ${inc ? '+' : '−'} ${p}% = ?`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, Math.max(5, Math.round(part * 0.4))),
      hint: {
        ar: `احسب ${p}% من ${base} (= ${part}) ثم ${inc ? 'أضفه إلى' : 'اطرحه من'} ${base}.`,
        en: `Find ${p}% of ${base} (= ${part}), then ${inc ? 'add to' : 'subtract from'} ${base}.`,
      },
      explanation: {
        ar: `${p}% من ${base} = ${part}، إذن ${base} ${inc ? '+' : '−'} ${part} = ${ans}`,
        en: `${p}% of ${base} = ${part}, so ${base} ${inc ? '+' : '−'} ${part} = ${ans}`,
      },
      worksheetSpace: 'short',
    };
  }

  const ans = part;

  return {
    id: uid(),
    topic: 'percentages',
    ageGroup,
    level,
    prompt: {
      ar: `احسب النسبة المئوية التالية:`,
      en: `Calculate the percentage:`,
    },
    display: `${p}%  ×  ${base} = ?`,
    displaySub: { ar: `كم يساوي ${p}% من ${base}؟`, en: `What is ${p}% of ${base}?` },
    displayLtr: true,
    inputKind: 'number',
    answer: String(ans),
    answerDisplay: { ar: String(ans), en: String(ans) },
    choices: makeNumberChoices(ans, Math.max(2, Math.round(ans * 0.2))),
    hint: {
      ar: `النسبة ${p}% تعني (${p} ÷ 100)، ثم اضرب الناتج في ${base}.`,
      en: `${p}% means ${p} ÷ 100, then multiply by ${base}.`,
    },
    explanation: {
      ar: `(${p} ÷ 100) × ${base} = ${ans}`,
      en: `(${p} ÷ 100) × ${base} = ${ans}`,
    },
    worksheetSpace: 'short',
  };
}

function genPowersRoots(ageGroup: AgeGroupId, level: Level): Question {
  const kind =
    level <= 2
      ? pick(['square', 'sqrt'])
      : pick(['square', 'cube', 'sqrt', 'cbrt', 'combo'] as const);
  if (kind === 'cbrt') {
    const r = randInt(2, 5);
    const val = r * r * r;
    return {
      id: uid(),
      topic: 'powers_roots',
      ageGroup,
      level,
      prompt: { ar: 'أوجد الجذر التكعيبي:', en: 'Find the cube root:' },
      display: `∛${val} = ?`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(r),
      answerDisplay: { ar: String(r), en: String(r) },
      choices: makeNumberChoices(r, 2),
      hint: { ar: `أي عدد × نفسه × نفسه = ${val}؟`, en: `Which number cubed equals ${val}?` },
      explanation: { ar: `∛${val} = ${r} لأن ${r}³ = ${val}`, en: `∛${val} = ${r} because ${r}³ = ${val}` },
      worksheetSpace: 'short',
    };
  }
  if (kind === 'combo') {
    const a = randInt(2, 7);
    const b = randInt(2, 6);
    const ans = a * a + b * b;
    return {
      id: uid(),
      topic: 'powers_roots',
      ageGroup,
      level,
      prompt: { ar: 'احسب مجموع المربعين:', en: 'Evaluate the sum of squares:' },
      display: `${a}² + ${b}² = ?`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, 4),
      hint: { ar: `احسب ${a}² و ${b}² ثم اجمعهما.`, en: `Compute ${a}² and ${b}², then add.` },
      explanation: {
        ar: `${a * a} + ${b * b} = ${ans}`,
        en: `${a * a} + ${b * b} = ${ans}`,
      },
      worksheetSpace: 'short',
    };
  }
  if (kind === 'square') {
    const n = randInt(2, 10 + level * 2);
    const ans = n * n;
    return {
      id: uid(),
      topic: 'powers_roots',
      ageGroup,
      level,
      prompt: { ar: 'احسب قيمة الأس:', en: 'Evaluate the power:' },
      display: `${n}² = ?`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, Math.max(3, n)),
      hint: { ar: `${n}² تعني ${n} × ${n}.`, en: `${n}² means ${n} × ${n}.` },
      explanation: { ar: `${n} × ${n} = ${ans}`, en: `${n} × ${n} = ${ans}` },
      worksheetSpace: 'short',
    };
  }
  if (kind === 'cube') {
    const n = randInt(2, 6);
    const ans = n * n * n;
    return {
      id: uid(),
      topic: 'powers_roots',
      ageGroup,
      level,
      prompt: { ar: 'احسب قيمة المكعب:', en: 'Evaluate the cube:' },
      display: `${n}³ = ?`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, n * 2),
      hint: { ar: `${n}³ تعني ${n} × ${n} × ${n}.`, en: `${n}³ means ${n} × ${n} × ${n}.` },
      explanation: { ar: `${n} × ${n} × ${n} = ${ans}`, en: `${n} × ${n} × ${n} = ${ans}` },
      worksheetSpace: 'short',
    };
  }

  const root = randInt(2, 10 + level * 2);
  const sq = root * root;
  return {
    id: uid(),
    topic: 'powers_roots',
    ageGroup,
    level,
    prompt: { ar: 'أوجد الجذر التربيعي:', en: 'Find the square root:' },
    display: `√${sq} = ?`,
    displayLtr: true,
    inputKind: 'number',
    answer: String(root),
    answerDisplay: { ar: String(root), en: String(root) },
    choices: makeNumberChoices(root, 2),
    hint: {
      ar: `ما العدد الذي إذا ضُرب في نفسه يساوي ${sq}؟`,
      en: `Which number multiplied by itself equals ${sq}?`,
    },
    explanation: {
      ar: `√${sq} = ${root} لأن ${root} × ${root} = ${sq}`,
      en: `√${sq} = ${root} because ${root} × ${root} = ${sq}`,
    },
    worksheetSpace: 'short',
  };
}

function genAlgebra(ageGroup: AgeGroupId, level: Level): Question {
  const x = randInt(2, 14 + level * 2);
  if (level <= 2) {
    const kind = pick(['add', 'sub', 'mul', 'div'] as const);
    if (kind === 'mul') {
      const a = randInt(2, 9);
      const c = a * x;
      return {
        id: uid(),
        topic: 'algebra',
        ageGroup,
        level,
        prompt: { ar: 'أوجد قيمة x:', en: 'Solve for x:' },
        display: `${a}x = ${c}`,
        displayLtr: true,
        inputKind: 'number',
        answer: String(x),
        answerDisplay: { ar: String(x), en: String(x) },
        choices: makeNumberChoices(x, 2),
        hint: { ar: `اقسم الطرفين على ${a}.`, en: `Divide both sides by ${a}.` },
        explanation: { ar: `x = ${c} ÷ ${a} = ${x}`, en: `x = ${c} ÷ ${a} = ${x}` },
        worksheetSpace: 'line',
      };
    }
    if (kind === 'div') {
      const a = randInt(2, 8);
      const b = randInt(2, 12);
      const ans = a * b;
      return {
        id: uid(),
        topic: 'algebra',
        ageGroup,
        level,
        prompt: { ar: 'أوجد قيمة x:', en: 'Solve for x:' },
        display: `x ÷ ${a} = ${b}`,
        displayLtr: true,
        inputKind: 'number',
        answer: String(ans),
        answerDisplay: { ar: String(ans), en: String(ans) },
        choices: makeNumberChoices(ans, a),
        hint: { ar: `اضرب الطرفين في ${a}.`, en: `Multiply both sides by ${a}.` },
        explanation: { ar: `x = ${b} × ${a} = ${ans}`, en: `x = ${b} × ${a} = ${ans}` },
        worksheetSpace: 'line',
      };
    }
    const b = randInt(3, 22);
    const isAdd = kind === 'add';
    const c = isAdd ? x + b : x - b;
    const op = isAdd ? '+' : '−';
    return {
      id: uid(),
      topic: 'algebra',
      ageGroup,
      level,
      prompt: { ar: 'أوجد قيمة x:', en: 'Solve for x:' },
      display: `x ${op} ${b} = ${c}`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(x),
      answerDisplay: { ar: String(x), en: String(x) },
      choices: makeNumberChoices(x, 2),
      hint: {
        ar: isAdd
          ? `اطرح ${b} من الطرفين لإيجاد x.`
          : `أضف ${b} إلى الطرفين لإيجاد x.`,
        en: isAdd
          ? `Subtract ${b} from both sides to isolate x.`
          : `Add ${b} to both sides to isolate x.`,
      },
      explanation: {
        ar: `x = ${c} ${isAdd ? '−' : '+'} ${b} = ${x}`,
        en: `x = ${c} ${isAdd ? '−' : '+'} ${b} = ${x}`,
      },
      worksheetSpace: 'line',
    };
  }

  const a = randInt(2, 7);
  const b = randInt(1, 15);
  if (level >= 4 && Math.random() < 0.35) {
    const c = a * (x + b);
    return {
      id: uid(),
      topic: 'algebra',
      ageGroup,
      level,
      prompt: { ar: 'حل المعادلة وأوجد قيمة x:', en: 'Solve the equation for x:' },
      display: `${a}(x + ${b}) = ${c}`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(x),
      answerDisplay: { ar: String(x), en: String(x) },
      choices: makeNumberChoices(x, 2),
      hint: {
        ar: `اقسم الطرفين على ${a} أولاً، ثم اطرح ${b}.`,
        en: `Divide both sides by ${a} first, then subtract ${b}.`,
      },
      explanation: {
        ar: `x + ${b} = ${c} ÷ ${a} = ${x + b} ← إذن x = ${x + b} − ${b} = ${x}`,
        en: `x + ${b} = ${c} ÷ ${a} = ${x + b} → so x = ${x + b} − ${b} = ${x}`,
      },
      worksheetSpace: 'line',
    };
  }
  const isAdd = Math.random() < 0.6;
  const c = isAdd ? a * x + b : a * x - b;
  const op = isAdd ? '+' : '−';
  return {
    id: uid(),
    topic: 'algebra',
    ageGroup,
    level,
    prompt: { ar: 'حل المعادلة وأوجد قيمة x:', en: 'Solve the equation for x:' },
    display: `${a}x ${op} ${b} = ${c}`,
    displayLtr: true,
    inputKind: 'number',
    answer: String(x),
    answerDisplay: { ar: String(x), en: String(x) },
    choices: makeNumberChoices(x, 2),
    hint: {
      ar: `انقل ${b} إلى الطرف الآخر بعكس الإشارة، ثم اقسم على ${a}.`,
      en: `Move ${b} to the other side (opposite sign), then divide by ${a}.`,
    },
    explanation: {
      ar: `${a}x = ${c} ${isAdd ? '−' : '+'} ${b} = ${a * x} ← إذن x = ${a * x} ÷ ${a} = ${x}`,
      en: `${a}x = ${c} ${isAdd ? '−' : '+'} ${b} = ${a * x} → so x = ${a * x} ÷ ${a} = ${x}`,
    },
    worksheetSpace: 'line',
  };
}

function genWordProblems(ageGroup: AgeGroupId, level: Level): Question {
  const arName = pick(AR_NAMES);
  const enName = pick(EN_NAMES);

  // Explorers 1-step visual Bar Model stories
  if (ageGroup === 'explorers') {
    const isAdd = Math.random() < 0.55;
    const a = randInt(2, level <= 2 ? 8 : 15);
    const b = randInt(2, level <= 2 ? 7 : 12);
    if (isAdd) {
      const total = a + b;
      return {
        id: uid(),
        topic: 'word_problems',
        ageGroup,
        level,
        prompt: {
          ar: `مع ${arName} ${a} نجمة، وأعطاه صديقه ${b} نجمة أخرى. كم نجمة معه الآن؟`,
          en: `${enName} has ${a} stars and gets ${b} more. How many stars in total?`,
        },
        display: `${a} + ${b} = ?`,
        displayLtr: true,
        visual: {
          emoji: '⭐',
          count: total,
          mode: 'barmodel',
          bmTotal: null,
          bmParts: [
            { value: a, label: { ar: 'كان معه', en: 'Had' }, color: '#6366F1' },
            { value: b, label: { ar: 'أُضيف', en: 'Got' }, color: '#10B981' },
          ],
        },
        inputKind: 'number',
        answer: String(total),
        answerDisplay: { ar: String(total), en: String(total) },
        choices: makeDiagnosticNumberChoices(total, [Math.abs(a - b), total + 1, total - 1], 2),
        hint: {
          ar: `الشريط الكامل في الأعلى يساوي مجموع الجزأين (${a} + ${b}).`,
          en: `The whole bar on top equals both parts combined (${a} + ${b}).`,
        },
        explanation: {
          ar: `${a} + ${b} = ${total}`,
          en: `${a} + ${b} = ${total}`,
        },
        worksheetSpace: 'line',
      };
    }
    const whole = a + b;
    return {
      id: uid(),
      topic: 'word_problems',
      ageGroup,
      level,
      prompt: {
        ar: `كان في السلة ${whole} تفاحة، أكل ${arName} ${a} تفاحات. كم تفاحة بقيت؟`,
        en: `There were ${whole} apples in a basket. ${enName} ate ${a}. How many are left?`,
      },
      display: `${whole} − ${a} = ?`,
      displayLtr: true,
      visual: {
        emoji: '🍎',
        count: whole,
        mode: 'barmodel',
        bmTotal: whole,
        bmParts: [
          { value: a, label: { ar: 'أُكلت', en: 'Ate' }, color: '#F43F5E' },
          { value: null, label: { ar: 'الباقي', en: 'Left' }, color: '#10B981' },
        ],
      },
      inputKind: 'number',
      answer: String(b),
      answerDisplay: { ar: String(b), en: String(b) },
      choices: makeDiagnosticNumberChoices(b, [whole + a, b + 1, b - 1], 2),
      hint: {
        ar: `انظر للشريط: الكل (${whole}) ناقص الجزء (${a}) يساوي الجزء المفقود.`,
        en: `Look at the bar: Whole (${whole}) minus part (${a}) equals the missing part.`,
      },
      explanation: {
        ar: `${whole} − ${a} = ${b}`,
        en: `${whole} − ${a} = ${b}`,
      },
      worksheetSpace: 'line',
    };
  }

  if (ageGroup === 'champions') {
    const kind = pick(['buy', 'share', 'books', 'change', 'boxes', 'reading'] as const);
    if (kind === 'change') {
      const paid = pick([50, 100, 200]);
      const item1 = randInt(12, Math.floor(paid * 0.4));
      const item2 = randInt(8, Math.floor(paid * 0.35));
      const ans = paid - (item1 + item2);
      return {
        id: uid(),
        topic: 'word_problems',
        ageGroup,
        level,
        prompt: {
          ar: `دفع ${arName} ${paid} جنيهاً لشراء لعبة بـ ${item1} وقلم بـ ${item2}. كم الباقي؟`,
          en: `${enName} paid ${paid} for a toy (${item1}) and a pen (${item2}). How much change is left?`,
        },
        display: `${paid} − (${item1} + ${item2})`,
        displayLtr: true,
        visual:
          level <= 3
            ? {
                emoji: '💰',
                count: paid,
                mode: 'barmodel',
                bmTotal: paid,
                bmParts: [
                  { value: item1, label: { ar: 'لعبة', en: 'Toy' }, color: '#6366F1' },
                  { value: item2, label: { ar: 'قلم', en: 'Pen' }, color: '#F59E0B' },
                  { value: null, label: { ar: 'الباقي', en: 'Left' }, color: '#10B981' },
                ],
              }
            : undefined,
        inputKind: 'number',
        answer: String(ans),
        answerDisplay: { ar: String(ans), en: String(ans) },
        choices: makeDiagnosticNumberChoices(
          ans,
          [paid - item1, paid - item2, item1 + item2, ans + 10],
          5
        ),
        hint: { ar: `اجمع سعر المشتريات أولاً ثم اطرح من ${paid}.`, en: `Add the two prices first, then subtract from ${paid}.` },
        explanation: {
          ar: `${item1} + ${item2} = ${item1 + item2}، ثم ${paid} − ${item1 + item2} = ${ans}`,
          en: `${item1} + ${item2} = ${item1 + item2}, then ${paid} − ${item1 + item2} = ${ans}`,
        },
        worksheetSpace: 'line',
      };
    }
    if (kind === 'boxes') {
      const boxes = randInt(4, 12);
      const perBox = randInt(6, 12);
      const extra = randInt(2, 9);
      const ans = boxes * perBox + extra;
      return {
        id: uid(),
        topic: 'word_problems',
        ageGroup,
        level,
        prompt: {
          ar: `لدى ${arName} ${boxes} علب، في كل علبة ${perBox} أقلام ومعه ${extra} أقلام إضافية. كم المجموع؟`,
          en: `${enName} has ${boxes} boxes with ${perBox} pencils each, plus ${extra} extra. How many in total?`,
        },
        display: `${boxes} × ${perBox} + ${extra}`,
        displayLtr: true,
        visual:
          level <= 3
            ? {
                emoji: '✏️',
                count: ans,
                mode: 'barmodel',
                bmTotal: null,
                bmParts: [
                  { value: boxes * perBox, label: { ar: `${boxes}×${perBox}`, en: `${boxes}×${perBox}` }, color: '#6366F1' },
                  { value: extra, label: { ar: 'إضافي', en: 'Extra' }, color: '#10B981' },
                ],
              }
            : undefined,
        inputKind: 'number',
        answer: String(ans),
        answerDisplay: { ar: String(ans), en: String(ans) },
        choices: makeDiagnosticNumberChoices(
          ans,
          [boxes * perBox, boxes + perBox + extra, ans + perBox, ans - extra],
          perBox
        ),
        hint: { ar: `اضرب ${boxes} × ${perBox} ثم أضف ${extra}.`, en: `Multiply ${boxes} × ${perBox}, then add ${extra}.` },
        explanation: {
          ar: `${boxes} × ${perBox} = ${boxes * perBox}، ثم + ${extra} = ${ans}`,
          en: `${boxes} × ${perBox} = ${boxes * perBox}, plus ${extra} = ${ans}`,
        },
        worksheetSpace: 'line',
      };
    }
    if (kind === 'reading') {
      const pagesPerDay = randInt(8, 22);
      const days = randInt(4, 9);
      const ans = pagesPerDay * days;
      return {
        id: uid(),
        topic: 'word_problems',
        ageGroup,
        level,
        prompt: {
          ar: `تقرأ ${arName} ${pagesPerDay} صفحة يومياً لمدة ${days} أيام. كم صفحة قرأت؟`,
          en: `${enName} reads ${pagesPerDay} pages every day for ${days} days. How many pages total?`,
        },
        display: `${pagesPerDay} × ${days}`,
        displayLtr: true,
        inputKind: 'number',
        answer: String(ans),
        answerDisplay: { ar: String(ans), en: String(ans) },
        choices: makeDiagnosticNumberChoices(
          ans,
          [pagesPerDay + days, ans - pagesPerDay, ans + pagesPerDay],
          pagesPerDay
        ),
        hint: { ar: 'اضرب عدد الصفحات اليومية في عدد الأيام.', en: 'Multiply pages per day by the number of days.' },
        explanation: {
          ar: `${pagesPerDay} × ${days} = ${ans} صفحة`,
          en: `${pagesPerDay} × ${days} = ${ans} pages`,
        },
        worksheetSpace: 'line',
      };
    }
    if (kind === 'buy') {
      const price = randInt(5, 15 + level * 4);
      const qty = randInt(3, 9);
      const ans = price * qty;
      const showBar = level <= 3 && qty <= 4;
      return {
        id: uid(),
        topic: 'word_problems',
        ageGroup,
        level,
        prompt: {
          ar: `اشترى ${arName} ${qty} دفاتر، سعر الدفتر الواحد ${price} جنيهات. كم دفع؟`,
          en: `${enName} bought ${qty} notebooks at ${price} each. What is the total cost?`,
        },
        display: `${qty} × ${price}`,
        displayLtr: true,
        visual: showBar
          ? {
              emoji: '📓',
              count: ans,
              mode: 'barmodel',
              bmTotal: null,
              bmParts: Array.from({ length: qty }).map(() => ({
                value: price,
                color: '#6366F1',
              })),
            }
          : undefined,
        inputKind: 'number',
        answer: String(ans),
        answerDisplay: { ar: `${ans}`, en: `${ans}` },
        choices: makeDiagnosticNumberChoices(
          ans,
          [price + qty, ans + price, ans - price],
          price
        ),
        hint: {
          ar: 'اضرب عدد الدفاتر في سعر الدفتر الواحد.',
          en: 'Multiply the number of notebooks by the price of one.',
        },
        explanation: {
          ar: `${qty} × ${price} = ${ans} جنيهاً`,
          en: `${qty} × ${price} = ${ans}`,
        },
        worksheetSpace: 'line',
      };
    }
    if (kind === 'share') {
      const kids = randInt(3, 8);
      const each = randInt(4, 12);
      const total = kids * each;
      const showBar = level <= 3 && kids <= 4;
      return {
        id: uid(),
        topic: 'word_problems',
        ageGroup,
        level,
        prompt: {
          ar: `وزّعت ${arName} ${total} قطعة حلوى بالتساوي على ${kids} أصدقاء. كم قطعة لكل صديق؟`,
          en: `${enName} shared ${total} candies equally among ${kids} friends. How many does each get?`,
        },
        display: `${total} ÷ ${kids}`,
        displayLtr: true,
        visual: showBar
          ? {
              emoji: '🍬',
              count: total,
              mode: 'barmodel',
              bmTotal: total,
              bmParts: Array.from({ length: kids }).map(() => ({
                value: null,
              })),
            }
          : undefined,
        inputKind: 'number',
        answer: String(each),
        answerDisplay: { ar: String(each), en: String(each) },
        choices: makeDiagnosticNumberChoices(each, [each + 1, each - 1, total - kids], 2),
        hint: {
          ar: 'التوزيع بالتساوي يعني عملية قسمة.',
          en: 'Sharing equally means dividing.',
        },
        explanation: {
          ar: `${total} ÷ ${kids} = ${each} قطعة لكل صديق`,
          en: `${total} ÷ ${kids} = ${each} candies per friend`,
        },
        worksheetSpace: 'line',
      };
    }
    const start = randInt(18, 85);
    const bought = randInt(10, 40);
    const gave = randInt(5, Math.min(25, start));
    const ans = start + bought - gave;
    return {
      id: uid(),
      topic: 'word_problems',
      ageGroup,
      level,
      prompt: {
        ar: `كان مع ${arName} ${start} كتاباً، اشترى ${bought} كتاباً وأهدى صديقه ${gave}. كم كتاباً معه الآن؟`,
        en: `${enName} had ${start} books, bought ${bought} more, and gave away ${gave}. How many are left?`,
      },
      display: `${start} + ${bought} − ${gave}`,
      displayLtr: true,
      visual:
        level <= 3
          ? {
              emoji: '📚',
              count: start + bought,
              mode: 'barmodel',
              bmTotal: start + bought,
              bmParts: [
                { value: gave, label: { ar: 'أهدى', en: 'Gave' }, color: '#F43F5E' },
                { value: null, label: { ar: 'الباقي', en: 'Left' }, color: '#10B981' },
              ],
            }
          : undefined,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeDiagnosticNumberChoices(ans, [start + bought, start - gave, start + bought + gave], 5),
      hint: {
        ar: 'اجمع الكتب الجديدة أولاً ثم اطرح الكتب التي أهداها.',
        en: 'Add the new books first, then subtract the ones given away.',
      },
      explanation: {
        ar: `${start} + ${bought} = ${start + bought}، ثم ${start + bought} − ${gave} = ${ans}`,
        en: `${start} + ${bought} = ${start + bought}, then ${start + bought} − ${gave} = ${ans}`,
      },
      worksheetSpace: 'line',
    };
  }

  // Masters word problems
  const kind = pick(['discount', 'speed', 'perimeter', 'area', 'average'] as const);
  if (kind === 'area') {
    const l = randInt(7, 22);
    const w = randInt(4, 15);
    const ans = l * w;
    return {
      id: uid(),
      topic: 'word_problems',
      ageGroup,
      level,
      prompt: {
        ar: `غرفة مستطيلة طولها ${l} م وعرضها ${w} م. ما مساحتها بالمتر المربع؟`,
        en: `A rectangular room is ${l} m long and ${w} m wide. What is its area (m²)?`,
      },
      display: `${l} × ${w}`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, l),
      hint: { ar: 'المساحة = الطول × العرض.', en: 'Area = length × width.' },
      explanation: { ar: `${l} × ${w} = ${ans} م²`, en: `${l} × ${w} = ${ans} m²` },
      worksheetSpace: 'line',
    };
  }
  if (kind === 'average') {
    const base = randInt(8, 20);
    const d = randInt(2, 6);
    const n1 = base - d;
    const n2 = base;
    const n3 = base + d;
    return {
      id: uid(),
      topic: 'word_problems',
      ageGroup,
      level,
      prompt: {
        ar: `ما هو المتوسط الحسابي للأعداد: ${n1} ، ${n2} ، ${n3}؟`,
        en: `What is the mean (average) of ${n1}, ${n2}, and ${n3}?`,
      },
      display: `(${n1} + ${n2} + ${n3}) ÷ 3`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(base),
      answerDisplay: { ar: String(base), en: String(base) },
      choices: makeNumberChoices(base, 2),
      hint: { ar: 'اجمع الأعداد الثلاثة ثم اقسم الناتج على 3.', en: 'Add all three numbers, then divide by 3.' },
      explanation: {
        ar: `(${n1} + ${n2} + ${n3}) ÷ 3 = ${n1 + n2 + n3} ÷ 3 = ${base}`,
        en: `(${n1} + ${n2} + ${n3}) ÷ 3 = ${n1 + n2 + n3} ÷ 3 = ${base}`,
      },
      worksheetSpace: 'line',
    };
  }
  if (kind === 'discount') {
    const disc = pick([10, 20, 25, 50]);
    const price = 20 * randInt(4, 15);
    const ans = price - (price * disc) / 100;
    return {
      id: uid(),
      topic: 'word_problems',
      ageGroup,
      level,
      prompt: {
        ar: `سعر قميص ${price} جنيهاً وعليه خصم ${disc}%. ما سعره بعد الخصم؟`,
        en: `A jacket costs ${price} with a ${disc}% discount. What is the final price?`,
      },
      display: `${price} − ${disc}%`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, 15),
      hint: {
        ar: `احسب قيمة الخصم (${disc}% من ${price}) ثم اطرحه من السعر الأصلي.`,
        en: `Find the discount (${disc}% of ${price}), then subtract from ${price}.`,
      },
      explanation: {
        ar: `الخصم = ${(price * disc) / 100}، إذن السعر بعد الخصم = ${price} − ${(price * disc) / 100} = ${ans}`,
        en: `Discount = ${(price * disc) / 100}, so final price = ${price} − ${(price * disc) / 100} = ${ans}`,
      },
      worksheetSpace: 'line',
    };
  }
  if (kind === 'speed') {
    const speed = pick([40, 50, 60, 70, 80]);
    const hours = randInt(2, 5);
    const ans = speed * hours;
    return {
      id: uid(),
      topic: 'word_problems',
      ageGroup,
      level,
      prompt: {
        ar: `تسير سيارة بسرعة ${speed} كم/ساعة لمدة ${hours} ساعات. ما المسافة المقطوعة بالكيلومتر؟`,
        en: `A car travels at ${speed} km/h for ${hours} hours. What distance (km) does it cover?`,
      },
      display: `${speed} × ${hours}`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, speed / 2),
      hint: { ar: 'المسافة = السرعة × الزمن.', en: 'Distance = Speed × Time.' },
      explanation: {
        ar: `${speed} × ${hours} = ${ans} كم`,
        en: `${speed} × ${hours} = ${ans} km`,
      },
      worksheetSpace: 'line',
    };
  }
  const len = randInt(6, 18);
  const wid = randInt(3, 12);
  const ans = 2 * (len + wid);
  return {
    id: uid(),
    topic: 'word_problems',
    ageGroup,
    level,
    prompt: {
      ar: `حديقة مستطيلة طولها ${len} م وعرضها ${wid} م. ما محيطها بالمتر؟`,
      en: `A rectangular garden is ${len} m long and ${wid} m wide. What is its perimeter?`,
    },
    display: `2 × (${len} + ${wid})`,
    displayLtr: true,
    inputKind: 'number',
    answer: String(ans),
    answerDisplay: { ar: String(ans), en: String(ans) },
    choices: makeNumberChoices(ans, 4),
    hint: {
      ar: 'محيط المستطيل = 2 × (الطول + العرض).',
      en: 'Perimeter of a rectangle = 2 × (length + width).',
    },
    explanation: {
      ar: `2 × (${len} + ${wid}) = 2 × ${len + wid} = ${ans} م`,
      en: `2 × (${len} + ${wid}) = 2 × ${len + wid} = ${ans} m`,
    },
    worksheetSpace: 'line',
  };
}

function getRange100(gameLevel: number): [number, number] {
  if (gameLevel <= 5) return [1, 10];
  if (gameLevel <= 10) return [1, 20];
  if (gameLevel <= 18) return [5, 35];
  if (gameLevel <= 26) return [10, 55];
  if (gameLevel <= 36) return [20, 80];
  return [1, 100];
}

function genWrite1To100(ageGroup: AgeGroupId, level: Level, gameLevel?: number): Question {
  const gl = gameLevel ?? level * 8;
  const [lo, hi] = getRange100(gl);
  const mode = pick(
    gl <= 10
      ? (['hear_write', 'next', 'between', 'before'] as const)
      : (['hear_write', 'next', 'before', 'between', 'row100', 'skip', 'words_to_digit'] as const)
  );

  if (mode === 'hear_write') {
    const n = randInt(lo, hi);
    const ar = numberToArabicWords(n);
    const en = numberToEnglishWords(n);
    return {
      id: uid(),
      topic: 'write_1_100',
      ageGroup,
      level,
      gameLevel: gl,
      speakText: en,
      speakLang: 'en',
      prompt: {
        ar: 'اقرأ أو اسمع الرقم ثم اكتبه بالأرقام:',
        en: 'Read or listen, then write the number:',
      },
      display: ar,
      displaySub: { ar: `🔊 ${en}`, en: `🔊 ${en}` },
      inputKind: 'number',
      answer: String(n),
      answerDisplay: { ar: String(n), en: String(n) },
      choices: makeNumberChoices(n, Math.max(2, Math.min(10, Math.round(hi * 0.1)))),
      hint: {
        ar: `اضغط زر السماعة 🔊 لتسمع الرقم بالإنجليزية: "${en}"`,
        en: `Tap Listen 🔊 to hear "${en}"`,
      },
      explanation: {
        ar: `${ar} (${en}) = ${n}`,
        en: `${en} = ${n}`,
      },
      worksheetSpace: 'short',
    };
  }

  if (mode === 'row100') {
    const start = randInt(Math.max(1, lo), Math.min(95, Math.max(lo + 1, hi - 4)));
    const hideIdx = randInt(1, 3);
    const row = [0, 1, 2, 3, 4].map((i) => start + i);
    const ans = row[hideIdx];
    return {
      id: uid(),
      topic: 'write_1_100',
      ageGroup,
      level,
      gameLevel: gl,
      speakText: numberToEnglishWords(ans),
      speakLang: 'en',
      prompt: {
        ar: 'اكتب الرقم الناقص في لوحة الـ 100:',
        en: 'Write the missing number on the 100-chart:',
      },
      display: row.map((v, i) => (i === hideIdx ? '?' : String(v))).join(' , '),
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, 2),
      hint: { ar: `الرقم بعد ${row[hideIdx - 1]} وقبل ${row[hideIdx + 1]}.`, en: `Between ${row[hideIdx - 1]} and ${row[hideIdx + 1]}.` },
      explanation: { ar: `${row.join(' ، ')}`, en: `${row.join(', ')}` },
      worksheetSpace: 'short',
    };
  }

  if (mode === 'skip') {
    const step = pick([2, 5, 10]);
    const start = step * randInt(1, Math.max(2, Math.floor((hi - step * 2) / step)));
    const ans = start + step;
    return {
      id: uid(),
      topic: 'write_1_100',
      ageGroup,
      level,
      gameLevel: gl,
      prompt: { ar: `عدّ بالقفز (+${step}) واكتب الرقم:`, en: `Skip-count by ${step} and write:` },
      display: `${start} , ? , ${start + step * 2}`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, step),
      hint: { ar: `أضف ${step} إلى ${start}.`, en: `Add ${step} to ${start}.` },
      explanation: { ar: `${start} + ${step} = ${ans}`, en: `${start} + ${step} = ${ans}` },
      worksheetSpace: 'short',
    };
  }

  if (mode === 'words_to_digit') {
    const n = randInt(lo, hi);
    const en = numberToEnglishWords(n);
    return {
      id: uid(),
      topic: 'write_1_100',
      ageGroup,
      level,
      gameLevel: gl,
      speakText: en,
      speakLang: 'en',
      prompt: { ar: 'اكتب الرقم التالي بالأرقام:', en: 'Write this number in digits:' },
      display: en,
      displayLtr: true,
      inputKind: 'number',
      answer: String(n),
      answerDisplay: { ar: String(n), en: String(n) },
      choices: makeNumberChoices(n, 5),
      hint: { ar: `بالعربية يعني: ${numberToArabicWords(n)}`, en: `Read carefully: ${en}` },
      explanation: { ar: `${en} = ${n}`, en: `${en} = ${n}` },
      worksheetSpace: 'short',
    };
  }

  if (mode === 'next') {
    const n = randInt(lo, Math.max(lo, hi - 1));
    const ans = n + 1;
    return {
      id: uid(),
      topic: 'write_1_100',
      ageGroup,
      level,
      gameLevel: gl,
      prompt: { ar: 'اكتب الرقم التالي مباشرة:', en: 'Write the next number:' },
      display: `${n} , ?`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, 2),
      hint: { ar: `${n} + 1 = ؟`, en: `${n} + 1 = ?` },
      explanation: { ar: `بعد ${n} يأتي ${ans} (${numberToEnglishWords(ans)})`, en: `After ${n} comes ${ans}` },
      worksheetSpace: 'short',
    };
  }

  if (mode === 'before') {
    const n = randInt(Math.max(2, lo), hi);
    const ans = n - 1;
    return {
      id: uid(),
      topic: 'write_1_100',
      ageGroup,
      level,
      gameLevel: gl,
      prompt: { ar: 'اكتب الرقم السابق مباشرة:', en: 'Write the number before:' },
      display: `? , ${n}`,
      displayLtr: true,
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, 2),
      hint: { ar: `${n} − 1 = ؟`, en: `${n} − 1 = ?` },
      explanation: { ar: `قبل ${n} يأتي ${ans} (${numberToEnglishWords(ans)})`, en: `Before ${n} comes ${ans}` },
      worksheetSpace: 'short',
    };
  }

  const n = randInt(lo, Math.max(lo, hi - 2));
  const ans = n + 1;
  return {
    id: uid(),
    topic: 'write_1_100',
    ageGroup,
    level,
    gameLevel: gl,
    prompt: { ar: 'اكتب الرقم الموجود بين الرقمين:', en: 'Write the number in between:' },
    display: `${n} , ? , ${n + 2}`,
    displayLtr: true,
    inputKind: 'number',
    answer: String(ans),
    answerDisplay: { ar: String(ans), en: String(ans) },
    choices: makeNumberChoices(ans, 2),
    hint: { ar: `عدّ من ${n} إلى ${n + 2}.`, en: `Count from ${n} to ${n + 2}.` },
    explanation: { ar: `${n} ، ${ans} ، ${n + 2}`, en: `${n}, ${ans}, ${n + 2}` },
    worksheetSpace: 'short',
  };
}

function getEnglishWordRange(gameLevel: number): [number, number] {
  if (gameLevel <= 5) return [1, 5];
  if (gameLevel <= 10) return [1, 10];
  if (gameLevel <= 18) return [11, 20];
  if (gameLevel <= 26) return [20, 39];
  if (gameLevel <= 36) return [40, 69];
  if (gameLevel <= 45) return [70, 99];
  return [1, 100];
}

function genEnglishWords(ageGroup: AgeGroupId, level: Level, gameLevel?: number): Question {
  const gl = gameLevel ?? level * 8;
  const [lo, hi] = getEnglishWordRange(gl);
  const num =
    gl === 50 && Math.random() < 0.25
      ? 100
      : randInt(lo, hi);
  const en = numberToEnglishWords(num);
  const ar = numberToArabicWords(num);
  const lettersOnly = en.replace(/[^a-z]/gi, '').toUpperCase();
  const canSpell =
    lettersOnly.length >= 3 &&
    lettersOnly.length <= 9 &&
    !en.includes(' ') &&
    !en.includes('-');

  const modes: Array<'spell' | 'word_build' | 'read_en' | 'listen_num'> = canSpell
    ? ['spell', 'spell', 'read_en', 'listen_num']
    : ['word_build', 'read_en', 'listen_num'];
  const mode = pick(modes);

  if (mode === 'spell') {
    const cleanChars = lettersOnly.split('');
    // Add 1-2 extra distractor letters for gentle challenge (except very first levels)
    const extraPool = shuffle('AEIOURSTNLMDG'.split('')).filter((c) => !cleanChars.includes(c));
    const extras = gl <= 10 ? 1 : 2;
    const bank = shuffle([...cleanChars, ...extraPool.slice(0, extras)]);
    return {
      id: uid(),
      topic: 'english_words',
      ageGroup,
      level,
      gameLevel: gl,
      speakText: en,
      speakLang: 'en',
      letterBank: bank,
      prompt: {
        ar: 'اكتب الرقم بالحروف الإنجليزية (اضغط الحروف بالترتيب!):',
        en: 'Spell this number in English letters:',
      },
      display: String(num),
      displaySub: { ar: `${ar} • اضغط 🔊 للنطق`, en: `Tap 🔊 to hear it` },
      displayLtr: true,
      inputKind: 'spelling',
      answer: en,
      answerDisplay: { ar: en, en },
      acceptableAnswers: [en, lettersOnly],
      hint: {
        ar: `تبدأ الكلمة بحرف "${lettersOnly[0]}" وتتكوّن من ${lettersOnly.length} حروف.`,
        en: `Starts with "${lettersOnly[0]}" (${lettersOnly.length} letters).`,
      },
      explanation: {
        ar: `${num} بالإنجليزية تُكتب: ${en} (${ar})`,
        en: `${num} is spelled "${en}"`,
      },
      worksheetSpace: 'line',
    };
  }

  if (mode === 'word_build') {
    return {
      id: uid(),
      topic: 'english_words',
      ageGroup,
      level,
      gameLevel: gl,
      speakText: en,
      speakLang: 'en',
      prompt: {
        ar: 'اكتب الرقم التالي بالحروف الإنجليزية:',
        en: 'Write this number in English words:',
      },
      display: String(num),
      displaySub: { ar: `${ar} • اضغط 🔊 للنطق`, en: `Tap 🔊 to hear it` },
      displayLtr: true,
      inputKind: 'words',
      answer: String(num),
      answerDisplay: { ar: en, en },
      acceptableAnswers: [en, en.replace(/-/g, ' '), ar],
      choices: makeWordChoices(num, Math.max(20, hi)).map((c) => ({
        value: c.value,
        label: { ar: c.label.en, en: c.label.en },
      })),
      wordBank: {
        ar: buildEnglishWordBank(en),
        en: buildEnglishWordBank(en),
      },
      hint: {
        ar: `اضغط 🔊 لتسمع النطق: "${en}"`,
        en: `Read tens then ones: "${en.split(/[\s-]/)[0]}..."`,
      },
      explanation: {
        ar: `${num} بالإنجليزية = ${en}`,
        en: `${num} = ${en}`,
      },
      worksheetSpace: 'line',
    };
  }

  if (mode === 'listen_num') {
    return {
      id: uid(),
      topic: 'english_words',
      ageGroup,
      level,
      gameLevel: gl,
      speakText: en,
      speakLang: 'en',
      prompt: {
        ar: 'اسمع الكلمة الإنجليزية 🔊 واكتب الرقم:',
        en: 'Read the English word and write the number:',
      },
      display: en,
      displaySub: { ar: `اضغط 🔊 لسماع النطق`, en: `Tap 🔊 to listen` },
      displayLtr: true,
      inputKind: 'number',
      answer: String(num),
      answerDisplay: { ar: String(num), en: String(num) },
      choices: makeNumberChoices(num, Math.max(2, Math.min(10, Math.round(hi * 0.1)))),
      hint: {
        ar: `بالعربية تعني: ${ar}`,
        en: `Think of the digits for "${en}"`,
      },
      explanation: {
        ar: `${en} = ${num} (${ar})`,
        en: `${en} = ${num}`,
      },
      worksheetSpace: 'short',
    };
  }

  return {
    id: uid(),
    topic: 'english_words',
    ageGroup,
    level,
    gameLevel: gl,
    speakText: en,
    speakLang: 'en',
    prompt: {
      ar: 'اقرأ الكلمة الإنجليزية واكتب الرقم الصحيح:',
      en: 'Read the word and enter the digits:',
    },
    display: en,
    displaySub: { ar: `اضغط 🔊 لتسمعها`, en: `Tap 🔊 to hear it` },
    displayLtr: true,
    inputKind: 'number',
    answer: String(num),
    answerDisplay: { ar: String(num), en: String(num) },
    choices: makeNumberChoices(num, Math.max(2, Math.min(10, Math.round(hi * 0.1)))),
    hint: {
      ar: `تذكّر: ${en} يعني ${ar}.`,
      en: `Match each word part to its digit.`,
    },
    explanation: {
      ar: `"${en}" بالأرقام هو ${num}`,
      en: `"${en}" in digits is ${num}`,
    },
    worksheetSpace: 'short',
  };
}

const SHAPES_META: Array<{
  shape: ShapeKind;
  ar: string;
  en: string;
  sides: number;
  corners: number;
  color: string;
}> = [
  { shape: 'circle', ar: 'دائرة', en: 'Circle', sides: 0, corners: 0, color: '#38BDF8' },
  { shape: 'triangle', ar: 'مثلث', en: 'Triangle', sides: 3, corners: 3, color: '#FB7185' },
  { shape: 'square', ar: 'مربع', en: 'Square', sides: 4, corners: 4, color: '#34D399' },
  { shape: 'rectangle', ar: 'مستطيل', en: 'Rectangle', sides: 4, corners: 4, color: '#FBBF24' },
  { shape: 'pentagon', ar: 'خماسي', en: 'Pentagon', sides: 5, corners: 5, color: '#A78BFA' },
  { shape: 'hexagon', ar: 'سداسي', en: 'Hexagon', sides: 6, corners: 6, color: '#2DD4BF' },
  { shape: 'diamond', ar: 'معيّن', en: 'Diamond', sides: 4, corners: 4, color: '#FB923C' },
  { shape: 'star', ar: 'نجمة', en: 'Star', sides: 10, corners: 5, color: '#FACC15' },
];

function genShapes(ageGroup: AgeGroupId, level: Level): Question {
  const pool =
    level <= 1
      ? SHAPES_META.slice(0, 4)
      : level === 2
      ? SHAPES_META.slice(0, 6)
      : SHAPES_META;
  const chosen = pick(pool);
  const askSides = level >= 2 && chosen.shape !== 'star' && Math.random() < 0.45;

  if (askSides) {
    const askCorners = Math.random() < 0.4 && chosen.corners > 0;
    const targetVal = askCorners ? chosen.corners : chosen.sides;
    return {
      id: uid(),
      topic: 'shapes',
      ageGroup,
      level,
      speakText: chosen.en,
      speakLang: 'en',
      prompt: askCorners
        ? {
            ar: `كم عدد الزوايا (الأركان) في هذا الشكل (${chosen.ar})؟`,
            en: `How many corners does a ${chosen.en} have?`,
          }
        : {
            ar: `كم عدد الأضلاع في هذا الشكل (${chosen.ar})؟`,
            en: `How many sides does a ${chosen.en} have?`,
          },
      display: '?',
      visual: { emoji: '🔺', count: targetVal, mode: 'shape', shape: chosen.shape, shapeColor: chosen.color },
      inputKind: 'number',
      answer: String(targetVal),
      answerDisplay: { ar: String(targetVal), en: String(targetVal) },
      choices: makeNumberChoices(targetVal, 2, false),
      hint: {
        ar: chosen.sides === 0 ? 'الدائرة مستديرة وليس لها أضلاع مستقيمة!' : 'عدّ الخطوط المستقيمة حول الشكل.',
        en: chosen.sides === 0 ? 'A circle is round with no straight sides!' : 'Count each straight edge around the shape.',
      },
      explanation: {
        ar: `${chosen.ar} (${chosen.en}) له ${targetVal} ${askCorners ? 'زوايا' : 'أضلاع'}.`,
        en: `A ${chosen.en} has ${targetVal} ${askCorners ? 'corners' : 'sides'}.`,
      },
    };
  }

  const distractors = shuffle(SHAPES_META.filter((s) => s.shape !== chosen.shape)).slice(0, 3);
  const options = shuffle([chosen, ...distractors]);

  return {
    id: uid(),
    topic: 'shapes',
    ageGroup,
    level,
    speakText: chosen.en,
    speakLang: 'en',
    prompt: {
      ar: 'ما اسم هذا الشكل الهندسي؟',
      en: 'What shape is this?',
    },
    display: '?',
    visual: { emoji: '🔷', count: 1, mode: 'shape', shape: chosen.shape, shapeColor: chosen.color },
    inputKind: 'symbol',
    answer: chosen.shape,
    answerDisplay: { ar: `${chosen.ar} (${chosen.en})`, en: chosen.en },
    choices: options.map((o) => ({
      value: o.shape,
      label: { ar: o.ar, en: o.en },
    })),
    hint: {
      ar: chosen.sides === 0 ? 'إنه شكل مستدير يشبه الكرة!' : `عدّ الأضلاع: له ${chosen.sides} أضلاع.`,
      en: chosen.sides === 0 ? 'It is round like a ball!' : `Count the edges: it has ${chosen.sides} sides.`,
    },
    explanation: {
      ar: `هذا الشكل هو ${chosen.ar} (${chosen.en})!`,
      en: `This shape is a ${chosen.en}!`,
    },
  };
}

function genMoney(ageGroup: AgeGroupId, level: Level): Question {
  const mode = level >= 2 && Math.random() < 0.35 ? 'change' : 'sum';

  if (mode === 'change') {
    const bills = level <= 2 ? [10] : level === 3 ? [20] : [50, 20];
    const paid = bills.reduce((a, b) => a + b, 0);
    const items = [
      { ar: 'آيس كريم', en: 'ice cream', emoji: '🍦' },
      { ar: 'لعبة صغيرة', en: 'toy car', emoji: '🚗' },
      { ar: 'قصة جميلة', en: 'story book', emoji: '📘' },
      { ar: 'علبة عصير', en: 'juice box', emoji: '🧃' },
      { ar: 'بالونة', en: 'balloon', emoji: '🎈' },
      { ar: 'كرة', en: 'ball', emoji: '⚽' },
    ];
    const item = pick(items);
    const price = randInt(2, Math.max(4, paid - 2));
    const change = paid - price;
    return {
      id: uid(),
      topic: 'money',
      ageGroup,
      level,
      prompt: {
        ar: `معك ${paid} جنيه واشتريت ${item.ar} ${item.emoji} بسعر ${price} جنيه. كم الباقي؟`,
        en: `You have ${paid} EGP and buy a ${item.en} ${item.emoji} for ${price} EGP. What is the change?`,
      },
      display: `${paid} − ${price} = ?`,
      displayLtr: true,
      visual: { emoji: item.emoji, count: paid, mode: 'money', bills },
      inputKind: 'number',
      answer: String(change),
      answerDisplay: { ar: `${change} جنيه`, en: `${change} EGP` },
      choices: makeNumberChoices(change, Math.max(2, Math.round(paid * 0.15))),
      hint: { ar: `اطرح سعر ${item.ar} من ${paid}.`, en: `Subtract ${price} from ${paid}.` },
      explanation: { ar: `${paid} − ${price} = ${change} جنيه`, en: `${paid} − ${price} = ${change} EGP` },
    };
  }

  const billPool =
    level === 1
      ? [1, 1, 5]
      : level === 2
      ? [1, 5, 10]
      : level === 3
      ? [5, 10, 20]
      : [5, 10, 20, 50];
  const countBills = level === 1 ? randInt(2, 3) : randInt(2, 4);
  const bills = Array.from({ length: countBills }).map(() => pick(billPool)).sort((a, b) => b - a);
  const total = bills.reduce((a, b) => a + b, 0);

  return {
    id: uid(),
    topic: 'money',
    ageGroup,
    level,
    prompt: {
      ar: 'احسب مجموع النقود بالجنيه:',
      en: 'Count the total money (EGP):',
    },
    display: '? EGP',
    displayLtr: true,
    visual: { emoji: '💰', count: total, mode: 'money', bills },
    inputKind: 'number',
    answer: String(total),
    answerDisplay: { ar: `${total} جنيه`, en: `${total} EGP` },
    choices: makeNumberChoices(total, Math.max(2, Math.round(total * 0.15))),
    hint: {
      ar: 'ابدأ بأكبر ورقة ثم اجمع باقي النقود عليها.',
      en: 'Start with the biggest bill and add the rest.',
    },
    explanation: {
      ar: `${bills.join(' + ')} = ${total} جنيه`,
      en: `${bills.join(' + ')} = ${total} EGP`,
    },
  };
}

function genMeasurement(ageGroup: AgeGroupId, level: Level): Question {
  const kind = pick(['length', 'height', 'weight'] as const);
  const colors = ['#6366F1', '#10B981', '#F59E0B', '#F43F5E'];
  const labels = ['A', 'B', 'C'];
  const askMax = Math.random() < 0.55;

  // Pick 3 distinct values cleanly
  const pool = shuffle([25, 42, 60, 78, 95, 110]);
  const vals = pool.slice(0, level <= 1 ? 2 : 3);
  const itemEmoji = kind === 'length' ? '📏' : kind === 'height' ? '🦒' : '⚖️';
  const items = vals.map((v, i) => ({
    label: labels[i],
    value: v,
    color: colors[i],
    emoji: itemEmoji,
  }));

  const targetItem = items.reduce((best, cur) =>
    askMax ? (cur.value > best.value ? cur : best) : cur.value < best.value ? cur : best
  );

  const promptAr =
    kind === 'length'
      ? askMax
        ? 'أي شريط هو الأطول؟'
        : 'أي شريط هو الأقصر؟'
      : kind === 'height'
      ? askMax
        ? 'أي برج هو الأعلى؟'
        : 'أي برج هو الأقصر؟'
      : askMax
      ? 'أي صندوق هو الأثقل؟'
      : 'أي صندوق هو الأخف؟';

  const promptEn =
    kind === 'length'
      ? askMax
        ? 'Which strip is the LONGEST?'
        : 'Which strip is the SHORTEST?'
      : kind === 'height'
      ? askMax
        ? 'Which tower is the TALLEST?'
        : 'Which tower is the SHORTEST?'
      : askMax
      ? 'Which box is the HEAVIEST?'
      : 'Which box is the LIGHTEST?';

  return {
    id: uid(),
    topic: 'measurement',
    ageGroup,
    level,
    prompt: { ar: promptAr, en: promptEn },
    display: '?',
    visual: { emoji: itemEmoji, count: items.length, mode: 'measure', measureKind: kind, measureItems: items },
    inputKind: 'symbol',
    answer: targetItem.label,
    answerDisplay: { ar: targetItem.label, en: targetItem.label },
    choices: items.map((it) => ({
      value: it.label,
      label: { ar: it.label, en: it.label },
    })),
    hint: {
      ar: askMax ? 'انظر إلى أطول/أكبر شريط في الصورة.' : 'انظر إلى أقصر/أصغر شريط في الصورة.',
      en: askMax ? 'Look for the longest bar!' : 'Look for the shortest bar!',
    },
    explanation: {
      ar: `الإجابة الصحيحة هي (${targetItem.label})!`,
      en: `The correct answer is ${targetItem.label}!`,
    },
  };
}

function genSubitizing(ageGroup: AgeGroupId, level: Level, gameLevel?: number): Question {
  const gl = gameLevel ?? level * 8;
  // Modes evolve smoothly: dice (1..6) -> domino sums (2..10) -> ten-frame instant & make-5/10 pairs
  const mode =
    level === 1
      ? pick(['dice', 'dice', 'make5'] as const)
      : level === 2
      ? pick(['dice', 'domino', 'tenframe', 'make5'] as const)
      : pick(['domino', 'tenframe', 'make10', 'make10'] as const);

  if (mode === 'make5') {
    const filled = randInt(1, 4);
    const missing = 5 - filled;
    return {
      id: uid(),
      topic: 'subitizing',
      ageGroup,
      level,
      gameLevel: gl,
      prompt: {
        ar: 'كم نقطة نحتاج لنكمل الرقم 5 بسرعة؟',
        en: 'Quick Eyes: How many more dots to make 5?',
      },
      display: `${filled} + ? = 5`,
      displayLtr: true,
      visual: {
        emoji: '🔵',
        count: filled,
        mode: 'subitizing',
        subPattern: 'tenframe',
        subTarget: 5,
      },
      inputKind: 'number',
      answer: String(missing),
      answerDisplay: { ar: String(missing), en: String(missing) },
      choices: makeDiagnosticNumberChoices(missing, [filled, 5, missing + 1, missing - 1], 2),
      hint: {
        ar: 'انظر للدوائر المنقطة الفارغة فقط دون عدّ الدوائر الزرقاء.',
        en: 'Spot only the empty dashed circles — no need to count the blue dots!',
      },
      explanation: {
        ar: `لدينا ${filled} نقاط وتوجد ${missing} خانات فارغة: ${filled} + ${missing} = 5`,
        en: `${filled} dots + ${missing} empty spaces = 5`,
      },
      worksheetSpace: 'short',
    };
  }

  if (mode === 'make10') {
    const filled = randInt(1, 9);
    const missing = 10 - filled;
    return {
      id: uid(),
      topic: 'subitizing',
      ageGroup,
      level,
      gameLevel: gl,
      prompt: {
        ar: 'كم نقطة نحتاج لنملأ إطار الـ 10؟',
        en: 'Quick Eyes: How many more dots to make 10?',
      },
      display: `${filled} + ? = 10`,
      displayLtr: true,
      visual: {
        emoji: '🔵',
        count: filled,
        mode: 'subitizing',
        subPattern: 'tenframe',
        subTarget: 10,
      },
      inputKind: 'number',
      answer: String(missing),
      answerDisplay: { ar: String(missing), en: String(missing) },
      choices: makeDiagnosticNumberChoices(missing, [filled, missing + 1, missing - 1, 10 - missing], 2),
      hint: {
        ar: 'الصف العلوي 5 والسفلي 5. انظر كم خانة فارغة لتكمل الـ 10.',
        en: 'Top row is 5, bottom row is 5. Spot the empty dashed spots!',
      },
      explanation: {
        ar: `${filled} + ${missing} = 10`,
        en: `${filled} + ${missing} = 10`,
      },
      worksheetSpace: 'short',
    };
  }

  if (mode === 'tenframe') {
    const a = randInt(1, 5);
    const b = randInt(1, 5);
    const total = a + b;
    return {
      id: uid(),
      topic: 'subitizing',
      ageGroup,
      level,
      gameLevel: gl,
      prompt: {
        ar: 'اعرف عدد النقاط الكلي بسرعة (زرقاء + حمراء):',
        en: 'How many dots in total? (Spot the groups!)',
      },
      display: '?',
      displayLtr: true,
      visual: {
        emoji: '🔵',
        count: a,
        secondCount: b,
        mode: 'subitizing',
        subPattern: 'tenframe',
        subTarget: 10,
      },
      inputKind: 'number',
      answer: String(total),
      answerDisplay: { ar: String(total), en: String(total) },
      choices: makeDiagnosticNumberChoices(total, [total + 1, total - 1, Math.abs(a - b)], 2),
      hint: {
        ar: `اجمع المجموعتين بسرعة: ${a} زرقاء و ${b} حمراء.`,
        en: `Chunk the two colors: ${a} blue and ${b} red.`,
      },
      explanation: {
        ar: `${a} + ${b} = ${total} نقاط`,
        en: `${a} + ${b} = ${total} dots`,
      },
      worksheetSpace: 'short',
    };
  }

  if (mode === 'domino') {
    const left = randInt(1, 5);
    const right = randInt(1, Math.min(5, 10 - left));
    const total = left + right;
    return {
      id: uid(),
      topic: 'subitizing',
      ageGroup,
      level,
      gameLevel: gl,
      prompt: {
        ar: 'كم نقطة على قطعة الدومينو كاملة؟',
        en: 'Quick Eyes: How many dots on this domino?',
      },
      display: '?',
      displayLtr: true,
      visual: {
        emoji: '🎲',
        count: left,
        secondCount: right,
        mode: 'subitizing',
        subPattern: 'domino',
      },
      inputKind: 'number',
      answer: String(total),
      answerDisplay: { ar: String(total), en: String(total) },
      choices: makeDiagnosticNumberChoices(total, [total + 1, total - 1, Math.max(left, right)], 2),
      hint: {
        ar: `اقرأ الجانب الأيسر (${left}) ثم أضف الأيمن (${right}).`,
        en: `See the left side (${left}) and add the right side (${right}).`,
      },
      explanation: {
        ar: `${left} + ${right} = ${total} نقاط`,
        en: `${left} + ${right} = ${total} dots`,
      },
      worksheetSpace: 'short',
    };
  }

  const count = randInt(1, 6);
  return {
    id: uid(),
    topic: 'subitizing',
    ageGroup,
    level,
    gameLevel: gl,
    prompt: {
      ar: 'عيون الصقر: كم نقطة ترى على النرد فوراً؟',
      en: 'Quick Eyes: How many dots on the die?',
    },
    display: '?',
    displayLtr: true,
    visual: {
      emoji: '🎲',
      count,
      mode: 'subitizing',
      subPattern: 'dice',
    },
    inputKind: 'number',
    answer: String(count),
    answerDisplay: { ar: String(count), en: String(count) },
    choices: makeDiagnosticNumberChoices(count, [count + 1, count - 1], 2),
    hint: {
      ar: 'تعرّف على شكل النقاط كصورة واحدة دون عدّها بالواحد.',
      en: 'Recognize the dot pattern as one picture instead of counting 1-by-1.',
    },
    explanation: {
      ar: `هذا نمط الرقم ${count} على النرد.`,
      en: `That dot pattern is ${count}.`,
    },
    worksheetSpace: 'short',
  };
}

function genNumberBonds(ageGroup: AgeGroupId, level: Level, gameLevel?: number): Question {
  const gl = gameLevel ?? level * 8;
  let whole = 10;
  if (level === 1) {
    whole = randInt(4, 10);
  } else if (level === 2) {
    whole = randInt(6, 15);
  } else if (level === 3) {
    whole = randInt(10, 20);
  } else if (level === 4) {
    whole = randInt(20, 50);
  } else {
    whole = randInt(30, 100);
  }

  const partA = randInt(1, Math.max(2, whole - 1));
  const partB = whole - partA;
  const missingSlot = pick(['whole', 'partA', 'partB'] as const);

  const ans = missingSlot === 'whole' ? whole : missingSlot === 'partA' ? partA : partB;
  const knownPart = missingSlot === 'partA' ? partB : partA;

  const diagWrongOp =
    missingSlot === 'whole' ? Math.abs(partA - partB) : whole + knownPart;

  return {
    id: uid(),
    topic: 'number_bonds',
    ageGroup,
    level,
    gameLevel: gl,
    prompt:
      missingSlot === 'whole'
        ? {
            ar: 'ما هو الكل في رابط العدد؟ (اجمع الجزأين)',
            en: 'Find the missing WHOLE in the number bond:',
          }
        : {
            ar: 'ما هو الجزء الناقص في رابط العدد؟',
            en: 'Find the missing PART in the number bond:',
          },
    display: '?',
    displayLtr: true,
    visual: {
      emoji: '🟢',
      count: whole,
      mode: 'numberbond',
      nbWhole: missingSlot === 'whole' ? null : whole,
      nbPartA: missingSlot === 'partA' ? null : partA,
      nbPartB: missingSlot === 'partB' ? null : partB,
    },
    inputKind: 'number',
    answer: String(ans),
    answerDisplay: { ar: String(ans), en: String(ans) },
    choices: makeDiagnosticNumberChoices(
      ans,
      [diagWrongOp, ans + 1, ans - 1, swapTensOnes(ans)],
      Math.max(2, Math.round(whole * 0.12))
    ),
    hint:
      missingSlot === 'whole'
        ? {
            ar: `الكل = الجزء الأول + الجزء الثاني (${partA} + ${partB}).`,
            en: `Whole = Part + Part (${partA} + ${partB}).`,
          }
        : {
            ar: `الجزء الناقص = الكل − الجزء المعروف (${whole} − ${knownPart}).`,
            en: `Missing Part = Whole − Known Part (${whole} − ${knownPart}).`,
          },
    explanation: {
      ar: `رابط العدد: ${partA} + ${partB} = ${whole}  (و ${whole} − ${knownPart} = ${ans})`,
      en: `Number bond: ${partA} + ${partB} = ${whole}  (and ${whole} − ${knownPart} = ${ans})`,
    },
    worksheetSpace: 'short',
  };
}

function genFactFamilies(ageGroup: AgeGroupId, level: Level, gameLevel?: number): Question {
  const gl = gameLevel ?? level * 8;
  const maxPart = level === 1 ? 6 : level === 2 ? 9 : level === 3 ? 12 : level === 4 ? 20 : 35;
  const a = randInt(2, maxPart);
  let b = randInt(2, maxPart);
  if (b === a) b = a + 1;
  const c = a + b;

  const validFacts = [
    `${a} + ${b} = ${c}`,
    `${b} + ${a} = ${c}`,
    `${c} − ${a} = ${b}`,
    `${c} − ${b} = ${a}`,
  ];

  // Alternate between "spot the odd fact out" and "complete the missing fact number"
  const mode = pick(['odd_one_out', 'complete_fact'] as const);

  if (mode === 'odd_one_out') {
    const threeValid = shuffle(validFacts).slice(0, 3);
    const badOptions = [
      `${a} + ${c} = ${b}`,
      `${c} − ${a} = ${a}`,
      `${a} − ${b} = ${c}`,
      `${a} + ${b} = ${c + 1}`,
      `${c} − ${b} = ${a + 1}`,
    ].filter((s) => !validFacts.includes(s));
    const oddFact = pick(badOptions);
    const choices = shuffle([...threeValid, oddFact]).map((f) => ({
      value: f,
      label: { ar: f, en: f },
    }));

    return {
      id: uid(),
      topic: 'fact_families',
      ageGroup,
      level,
      gameLevel: gl,
      prompt: {
        ar: `أي جملة لا تنتمي لعائلة الأعداد (${a} ، ${b} ، ${c})؟`,
        en: `Which sentence does NOT belong to the fact family (${a}, ${b}, ${c})?`,
      },
      display: '?',
      displayLtr: true,
      visual: {
        emoji: '🔺',
        count: c,
        mode: 'numberbond',
        nbWhole: c,
        nbPartA: a,
        nbPartB: b,
      },
      inputKind: 'symbol',
      answer: oddFact,
      answerDisplay: { ar: oddFact, en: oddFact },
      choices,
      hint: {
        ar: `في العائلة الصحيحة: ${a} + ${b} = ${c}، والطرح يبدأ دائماً بالعدد الأكبر (${c}).`,
        en: `Valid family facts use ${a} + ${b} = ${c}, and subtraction always starts with ${c}.`,
      },
      explanation: {
        ar: `الجملة الخاطئة هي (${oddFact}). العائلة الصحيحة: ${validFacts.join(' | ')}`,
        en: `The odd fact out is (${oddFact}). Family: ${validFacts.join(' | ')}`,
      },
      worksheetSpace: 'short',
    };
  }

  // Complete a missing member from one of the 4 family sentences!
  const sentType = pick([0, 1, 2, 3] as const);
  let eq = '';
  let ans = 0;
  let diag = 0;
  if (sentType === 0) {
    eq = `${a} + ? = ${c}`;
    ans = b;
    diag = a + c;
  } else if (sentType === 1) {
    eq = `${b} + ${a} = ?`;
    ans = c;
    diag = Math.abs(b - a);
  } else if (sentType === 2) {
    eq = `${c} − ${a} = ?`;
    ans = b;
    diag = c + a;
  } else {
    eq = `${c} − ? = ${a}`;
    ans = b;
    diag = c + a;
  }

  return {
    id: uid(),
    topic: 'fact_families',
    ageGroup,
    level,
    gameLevel: gl,
    prompt: {
      ar: `استخدم عائلة الأعداد (${a} ، ${b} ، ${c}) لإكمال الجملة:`,
      en: `Use the fact family (${a}, ${b}, ${c}) to complete the sentence:`,
    },
    display: eq,
    displayLtr: true,
    visual: {
      emoji: '🔺',
      count: c,
      mode: 'numberbond',
      nbWhole: sentType === 1 ? null : c,
      nbPartA: a,
      nbPartB: sentType === 1 ? b : null,
    },
    inputKind: 'number',
    answer: String(ans),
    answerDisplay: { ar: String(ans), en: String(ans) },
    choices: makeDiagnosticNumberChoices(ans, [diag, ans + 1, ans - 1, a === ans ? b : a], 2),
    hint: {
      ar: `تذكّر أن ${a} و ${b} هما الجزآن، و ${c} هو الكل في الأعلى.`,
      en: `Remember: ${a} and ${b} are the parts, and ${c} is the whole on top.`,
    },
    explanation: {
      ar: `من نفس العائلة: ${a}+${b}=${c}، ${b}+${a}=${c}، ${c}−${a}=${b}، ${c}−${b}=${a}`,
      en: `Same family: ${a}+${b}=${c}, ${b}+${a}=${c}, ${c}−${a}=${b}, ${c}−${b}=${a}`,
    },
    worksheetSpace: 'short',
  };
}

export function generateQuestion(
  ageGroup: AgeGroupId,
  topic: TopicId,
  level: Level = 2,
  gameLevel?: number
): Question {
  let target: Exclude<TopicId, 'mixed'>;
  if (topic === 'mixed') {
    const pool = AGE_GROUPS[ageGroup].topics.filter(
      (t): t is Exclude<TopicId, 'mixed'> => t !== 'mixed'
    );
    target = pick(pool);
  } else {
    target = topic;
  }

  switch (target) {
    case 'write_1_100':
      return genWrite1To100(ageGroup, level, gameLevel);
    case 'english_words':
      return genEnglishWords(ageGroup, level, gameLevel);
    case 'count_objects':
      return genCountObjects(ageGroup, level);
    case 'subitizing':
      return genSubitizing(ageGroup, level, gameLevel);
    case 'number_bonds':
      return genNumberBonds(ageGroup, level, gameLevel);
    case 'fact_families':
      return genFactFamilies(ageGroup, level, gameLevel);
    case 'odd_even':
      return genOddEven(ageGroup, level);
    case 'clock_time':
      return genClockTime(ageGroup, level);
    case 'shapes':
      return genShapes(ageGroup, level);
    case 'money':
      return genMoney(ageGroup, level);
    case 'measurement':
      return genMeasurement(ageGroup, level);
    case 'number_to_words':
      return genNumberToWords(ageGroup, level);
    case 'words_to_number':
      return genWordsToNumber(ageGroup, level);
    case 'write_digit':
      return genWriteDigit(ageGroup, level);
    case 'addition':
      return genAddition(ageGroup, level);
    case 'subtraction':
      return genSubtraction(ageGroup, level);
    case 'multiplication':
      return genMultiplication(ageGroup, level);
    case 'division':
      return genDivision(ageGroup, level);
    case 'compare':
      return genCompare(ageGroup, level);
    case 'sequence':
      return genSequence(ageGroup, level);
    case 'place_value':
      return genPlaceValue(ageGroup, level);
    case 'fractions':
      return genFractions(ageGroup, level);
    case 'decimals':
      return genDecimals(ageGroup, level);
    case 'integers':
      return genIntegers(ageGroup, level);
    case 'order_of_ops':
      return genOrderOfOps(ageGroup, level);
    case 'percentages':
      return genPercentages(ageGroup, level);
    case 'powers_roots':
      return genPowersRoots(ageGroup, level);
    case 'algebra':
      return genAlgebra(ageGroup, level);
    case 'word_problems':
      return genWordProblems(ageGroup, level);
    default:
      return genAddition(ageGroup, level);
  }
}

/** Maps any topic + gameLevel (1..50) to a balanced internal ageGroup for smooth progression */
function inferAgeGroupForTopic(topic: TopicId, gameLevel: number): AgeGroupId {
  if (
    topic === 'count_objects' ||
    topic === 'subitizing' ||
    topic === 'odd_even' ||
    topic === 'clock_time' ||
    topic === 'shapes' ||
    topic === 'money' ||
    topic === 'measurement' ||
    topic === 'write_digit' ||
    topic === 'write_1_100' ||
    topic === 'english_words'
  ) {
    return 'explorers';
  }
  if (topic === 'number_bonds' || topic === 'fact_families') {
    return gameLevel <= 35 ? 'explorers' : 'champions';
  }
  if (topic === 'multiplication' || topic === 'division' || topic === 'fractions' || topic === 'word_problems') {
    return gameLevel <= 30 ? 'champions' : 'masters';
  }
  if (
    topic === 'decimals' ||
    topic === 'integers' ||
    topic === 'order_of_ops' ||
    topic === 'percentages' ||
    topic === 'powers_roots' ||
    topic === 'algebra'
  ) {
    return 'masters';
  }
  // Universal topics (addition, subtraction, number_to_words, words_to_number, compare, sequence, place_value, mixed)
  if (gameLevel <= 25) return 'explorers';
  if (gameLevel <= 40) return 'champions';
  return 'masters';
}

/** Generate a bite-sized 50-level game stage session for ANY topic! */
export function generateGameLevelSession(
  topic: TopicId,
  gameLevel: number,
  options?: {
    dueSrs?: Question[];
    spiralTopics?: Array<Exclude<TopicId, 'mixed'>>;
  }
): Question[] {
  const gl = Math.max(1, Math.min(50, Math.floor(gameLevel)));
  const diffLevel = mapGameLevelToDifficulty(gl);
  const ageGroup = inferAgeGroupForTopic(topic, gl);
  const count = getQuestionsPerGameLevel(gl);
  const results: Question[] = [];
  const seen = new Set<string>();

  const mixedPool: Array<Exclude<TopicId, 'mixed'>> =
    gl <= 15
      ? ['write_1_100', 'english_words', 'count_objects', 'subitizing', 'number_bonds', 'fact_families', 'addition', 'subtraction', 'shapes', 'money', 'measurement', 'compare', 'odd_even', 'clock_time', 'sequence']
      : gl <= 30
      ? ['write_1_100', 'english_words', 'number_bonds', 'fact_families', 'number_to_words', 'words_to_number', 'addition', 'subtraction', 'shapes', 'money', 'multiplication', 'division', 'compare', 'place_value', 'sequence', 'word_problems']
      : ['english_words', 'number_to_words', 'money', 'multiplication', 'division', 'fractions', 'decimals', 'integers', 'order_of_ops', 'percentages', 'powers_roots', 'algebra', 'word_problems'];

  let cycle = shuffle([...mixedPool]);
  let lastTopic: string | null = null;

  // Smart SRS / Interleaving slot inside levels >= 4 (keeps level focus intact!)
  const shouldInjectReview = topic !== 'mixed' && gl >= 4 && count >= 5;
  const reviewSlotIndex = shouldInjectReview ? Math.max(2, count - 2) : -1;
  let reviewQuestion: Question | null = null;

  if (shouldInjectReview) {
    const duePool = options?.dueSrs ?? [];
    const pickDue = duePool.find((dq) => dq.topic !== topic) ?? duePool[0];
    if (pickDue) {
      reviewQuestion = {
        ...pickDue,
        id: uid(),
        gameLevel: gl,
        isReview: true,
        reviewKind: 'srs',
      };
    } else if (options?.spiralTopics && options.spiralTopics.length > 0) {
      const candidates = options.spiralTopics.filter((t) => t !== topic);
      if (candidates.length > 0) {
        const spiralTopic = pick(candidates);
        const spiralDiff = Math.max(1, diffLevel - 1) as Level;
        const sq = generateQuestion(
          inferAgeGroupForTopic(spiralTopic, Math.max(1, gl - 5)),
          spiralTopic,
          spiralDiff,
          Math.max(1, gl - 5)
        );
        reviewQuestion = {
          ...sq,
          gameLevel: gl,
          isReview: true,
          reviewKind: 'spiral',
        };
      }
    }
  }

  for (let i = 0; i < count; i++) {
    if (i === reviewSlotIndex && reviewQuestion) {
      const rKey = `${reviewQuestion.topic}:${reviewQuestion.display}`;
      seen.add(rKey);
      results.push(reviewQuestion);
      continue;
    }

    let chosen: Exclude<TopicId, 'mixed'>;
    if (topic === 'mixed') {
      if (cycle.length === 0) {
        cycle = shuffle([...mixedPool]);
        if (cycle.length > 1 && cycle[0] === lastTopic) {
          [cycle[0], cycle[1]] = [cycle[1], cycle[0]];
        }
      }
      chosen = cycle.shift()!;
      lastTopic = chosen;
    } else {
      chosen = topic;
    }

    let q: Question | null = null;
    for (let attempt = 0; attempt < 16; attempt++) {
      const candidate = generateQuestion(
        topic === 'mixed' ? inferAgeGroupForTopic(chosen, gl) : ageGroup,
        chosen,
        diffLevel,
        gl
      );
      candidate.gameLevel = gl;
      const key = `${candidate.topic}:${candidate.display}`;
      if (!seen.has(key)) {
        seen.add(key);
        q = candidate;
        break;
      }
      q = candidate;
    }
    if (q) results.push(q);
  }
  return results;
}

export function generateSession(options: {
  ageGroup: AgeGroupId;
  topic: TopicId;
  count: number;
  difficultyMode: DifficultyMode;
  fixedLevel?: Level;
  /** Optional custom list of topics for worksheet builder */
  selectedTopics?: Array<Exclude<TopicId, 'mixed'>>;
}): Question[] {
  const { ageGroup, topic, count, difficultyMode, fixedLevel = 2, selectedTopics } = options;
  const results: Question[] = [];
  const seenDisplays = new Set<string>();

  const pool =
    selectedTopics && selectedTopics.length > 0
      ? selectedTopics
      : topic === 'mixed'
      ? AGE_GROUPS[ageGroup].topics.filter((t): t is Exclude<TopicId, 'mixed'> => t !== 'mixed')
      : [topic as Exclude<TopicId, 'mixed'>];

  // Generate smart balanced session with anti-repeat topic rotation!
  const shuffledCycle = (): Array<Exclude<TopicId, 'mixed'>> => shuffle([...pool]);
  let cycleQueue = shuffledCycle();
  let lastTopic: string | null = null;

  for (let i = 0; i < count; i++) {
    let level: Level = fixedLevel;
    if (difficultyMode === 'progressive') {
      const progress = count > 1 ? i / (count - 1) : 0;
      level = (Math.min(5, Math.max(1, Math.floor(progress * 5) + 1)) as Level);
    } else if (difficultyMode === 'adaptive') {
      level = i < 2 ? 1 : 2;
    }

    if (cycleQueue.length === 0) {
      cycleQueue = shuffledCycle();
      // Prevent repeating the exact same topic across cycle boundary
      if (cycleQueue.length > 1 && cycleQueue[0] === lastTopic) {
        [cycleQueue[0], cycleQueue[1]] = [cycleQueue[1], cycleQueue[0]];
      }
    }
    const chosenTopic = cycleQueue.shift()!;
    lastTopic = chosenTopic;

    // Try up to 16 times to avoid duplicate displays even in 100-question sessions
    let q: Question | null = null;
    for (let attempt = 0; attempt < 16; attempt++) {
      const candidate = generateQuestion(ageGroup, chosenTopic, level);
      const key = `${candidate.topic}:${candidate.display}`;
      if (!seenDisplays.has(key)) {
        seenDisplays.add(key);
        q = candidate;
        break;
      }
      q = candidate;
    }
    if (q) results.push(q);
  }

  return results;
}

/** Formats question display cleanly for selected language and digit style */
export function getLocalizedDisplay(q: Question, lang: Lang, digitStyle: DigitStyle): string {
  if (q.topic === 'words_to_number') {
    return lang === 'ar' ? q.display : q.displaySub?.en || q.display;
  }
  return formatDigits(q.display, digitStyle);
}

/**
 * Checks whether a child's submitted answer matches the expected answer.
 * Forgiving on Arabic spelling variants (ة/ه, أ/ا, spaces) and Eastern digits (٠-٩).
 */
export function checkAnswer(
  question: Question,
  rawAnswer: string,
  lang: Lang,
  wasMultipleChoice = false
): boolean {
  const input = rawAnswer.trim();
  if (!input) return false;

  if (wasMultipleChoice) {
    return input === question.answer;
  }

  if (question.inputKind === 'spelling') {
    const clean = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
    const inp = clean(input);
    const target = clean(question.answer);
    return inp.length > 0 && inp === target;
  }

  if (question.inputKind === 'words') {
    const arTarget = question.acceptableAnswers?.[0] ?? question.answerDisplay.ar;
    const enTarget = question.acceptableAnswers?.[1] ?? question.answerDisplay.en;
    const normArInput = normalizeArabicText(input);
    const normArTarget = normalizeArabicText(arTarget);
    const normEnInput = normalizeEnglishText(input);
    const normEnTarget = normalizeEnglishText(enTarget);
    // Allow matching either language OR even typing the number right if confused? No, keep it teaching words!
    return (
      (normArInput.length > 0 && normArInput === normArTarget) ||
      (normEnInput.length > 0 && normEnInput === normEnTarget)
    );
  }

  if (question.inputKind === 'fraction') {
    const normInput = normalizeNumericAnswer(input);
    const normTarget = normalizeNumericAnswer(question.answer);
    if (normInput === normTarget) return true;
    // Also accept equivalent unsimplified fraction! e.g. 2/4 == 1/2
    if (normInput.includes('/') && normTarget.includes('/')) {
      const [inN, inD] = normInput.split('/').map(Number);
      const [taN, taD] = normTarget.split('/').map(Number);
      if (inD && taD && !isNaN(inN) && !isNaN(taN)) {
        return inN * taD === taN * inD;
      }
    }
    return false;
  }

  if (question.inputKind === 'symbol') {
    return input === question.answer;
  }

  // Numeric comparison
  const normInput = normalizeNumericAnswer(input);
  const normTarget = normalizeNumericAnswer(question.answer);
  if (normInput === normTarget) return true;
  const nIn = Number(normInput);
  const nTarget = Number(normTarget);
  if (!isNaN(nIn) && !isNaN(nTarget) && Math.abs(nIn - nTarget) < 1e-6) {
    return true;
  }

  // Fallback for Arabic/English word input on words_to_number if kid wrote words by accident
  void lang;
  return false;
}
