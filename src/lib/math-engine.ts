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
import { AgeGroupId, BilingualText, DifficultyMode, DigitStyle, Lang, Question, TopicId } from './types';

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

const COUNT_EMOJIS = ['🍎', '⭐', '🎈', '🍓', '🐟', '🍪', '🌸', '🚗', '🦋', '🍬'];
const AR_NAMES = ['أحمد', 'سارة', 'يوسف', 'مريم', 'عمر', 'ليلى', 'آدم', 'نور', 'كريم', 'هنا'];
const EN_NAMES = ['Adam', 'Sara', 'Youssef', 'Mariam', 'Omar', 'Laila', 'Nour', 'Karim', 'Hana', 'Zaid'];

function makeNumberChoices(answer: number, spread = 4, allowNegative = false): Array<{ value: string; label: BilingualText }> {
  const values = new Set<number>([answer]);
  const offsets = shuffle([1, -1, 2, -2, 3, -3, 5, -5, 10, -10, spread, -spread]);
  for (const off of offsets) {
    if (values.size >= 4) break;
    const candidate = answer + off;
    if (!allowNegative && candidate < 0) continue;
    values.add(candidate);
  }
  let guard = 1;
  while (values.size < 4) {
    values.add(answer + guard);
    guard++;
  }
  return shuffle(Array.from(values)).map((v) => ({
    value: String(v),
    label: { ar: String(v), en: String(v) },
  }));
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
  const max = level === 1 ? 10 : level === 2 ? 20 : level === 3 ? 50 : level === 4 ? 100 : 200;
  const kind = pick(['next', 'before', 'between'] as const);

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
      1: [1, 5],
      2: [1, 10],
      3: [5, 20],
      4: [10, 45],
      5: [20, 80],
    };
    const [lo, hi] = ranges[level];
    a = randInt(lo, hi);
    b = randInt(lo, hi);
  } else {
    const ranges: Record<Level, [number, number]> = {
      1: [25, 99],
      2: [50, 250],
      3: [120, 650],
      4: [350, 1999],
      5: [1200, 8500],
    };
    const [lo, hi] = ranges[level];
    a = randInt(lo, hi);
    b = randInt(lo, hi);
  }

  const ans = a + b;
  const showVisual = ageGroup === 'explorers' && level <= 2 && a <= 10 && b <= 10;

  return {
    id: uid(),
    topic: 'addition',
    ageGroup,
    level,
    prompt: {
      ar: 'احسب ناتج الجمع:',
      en: 'Find the sum:',
    },
    display: `${a} + ${b} = ?`,
    displayLtr: true,
    visual: showVisual
      ? { emoji: pick(COUNT_EMOJIS), count: a, operator: '+', secondCount: b }
      : undefined,
    inputKind: 'number',
    answer: String(ans),
    answerDisplay: { ar: String(ans), en: String(ans) },
    choices: makeNumberChoices(ans, Math.max(2, Math.round(ans * 0.1))),
    hint: {
      ar: `ابدأ بالرقم الأكبر (${Math.max(a, b)}) وعدّ للأمام بمقدار ${Math.min(a, b)}.`,
      en: `Start at the bigger number (${Math.max(a, b)}) and count up ${Math.min(a, b)}.`,
    },
    explanation: {
      ar: `${a} + ${b} = ${ans} (بإضافة ${b} إلى ${a} نحصل على ${ans})`,
      en: `${a} + ${b} = ${ans} (adding ${b} to ${a} gives ${ans})`,
    },
    worksheetSpace: 'short',
  };
}

function genSubtraction(ageGroup: AgeGroupId, level: Level): Question {
  let a = 5;
  let b = 2;
  if (ageGroup === 'explorers') {
    const ranges: Record<Level, [number, number]> = {
      1: [2, 8],
      2: [5, 15],
      3: [10, 30],
      4: [20, 70],
      5: [35, 99],
    };
    const [lo, hi] = ranges[level];
    a = randInt(lo, hi);
    b = randInt(1, Math.min(a, Math.max(2, Math.floor(hi * 0.7))));
  } else {
    const ranges: Record<Level, [number, number]> = {
      1: [40, 120],
      2: [100, 400],
      3: [250, 999],
      4: [800, 3500],
      5: [2000, 9500],
    };
    const [lo, hi] = ranges[level];
    a = randInt(lo, hi);
    b = randInt(Math.floor(lo * 0.4), a - 1);
  }

  const ans = a - b;
  const showVisual = ageGroup === 'explorers' && level <= 2 && a <= 12 && b <= 10;

  return {
    id: uid(),
    topic: 'subtraction',
    ageGroup,
    level,
    prompt: {
      ar: 'احسب ناتج الطرح:',
      en: 'Find the difference:',
    },
    display: `${a} − ${b} = ?`,
    displayLtr: true,
    visual: showVisual
      ? { emoji: pick(COUNT_EMOJIS), count: a, operator: '-', crossed: b }
      : undefined,
    inputKind: 'number',
    answer: String(ans),
    answerDisplay: { ar: String(ans), en: String(ans) },
    choices: makeNumberChoices(ans, Math.max(2, Math.round(a * 0.08))),
    hint: {
      ar: `ابدأ من ${a} وارجع للخلف ${b} خطوات، أو اسأل: كم نضيف لـ ${b} لنصل إلى ${a}؟`,
      en: `Count back ${b} from ${a}, or ask: ${b} + ? = ${a}.`,
    },
    explanation: {
      ar: `${a} − ${b} = ${ans} (التحقق: ${ans} + ${b} = ${a})`,
      en: `${a} − ${b} = ${ans} (Check: ${ans} + ${b} = ${a})`,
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
    choices: makeNumberChoices(ans, Math.max(a, b)),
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
    choices: makeNumberChoices(quotient, 2),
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

function genCompare(ageGroup: AgeGroupId, level: Level): Question {
  let leftText = '';
  let rightText = '';
  let leftVal = 0;
  let rightVal = 0;

  if (ageGroup === 'explorers') {
    const max = level === 1 ? 10 : level === 2 ? 25 : level === 3 ? 50 : level === 4 ? 100 : 150;
    leftVal = randInt(0, max);
    if (Math.random() < 0.2) rightVal = leftVal;
    else rightVal = randInt(0, max);
    leftText = String(leftVal);
    rightText = String(rightVal);
  } else {
    const useExpr = level >= 2;
    if (useExpr) {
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
  const isGeometric = ageGroup === 'masters' && level >= 3 && Math.random() < 0.45;
  let seq: number[] = [];
  let stepDescAr = '';
  let stepDescEn = '';

  if (isGeometric) {
    const start = randInt(1, 5);
    const ratio = pick([2, 3]);
    seq = [0, 1, 2, 3, 4].map((i) => start * Math.pow(ratio, i));
    stepDescAr = `كل رقم = الرقم السابق × ${ratio}`;
    stepDescEn = `Each term multiplies the previous by ${ratio}`;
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
  const mode = level <= 2 ? pick(['add', 'sub']) : pick(['add', 'sub', 'mul']);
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
  const mode = level <= 2 ? pick(['add', 'sub']) : pick(['add', 'sub', 'mul']);
  const max = 8 + level * 4;
  let a = randInt(-max, max);
  let b = randInt(-max, max);
  if (a === 0) a = -3;
  if (b === 0) b = -5;
  // Ensure at least one negative
  if (a > 0 && b > 0) a = -a;

  const fmt = (n: number) => (n < 0 ? `(${n})` : `${n}`);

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
    if (Math.random() < 0.5) {
      ans = a + b * c;
      expr = `${a} + ${b} × ${c}`;
      stepAr = `نضرب أولاً: ${b} × ${c} = ${b * c}، ثم نجمع: ${a} + ${b * c} = ${ans}`;
      stepEn = `Multiply first: ${b} × ${c} = ${b * c}, then add: ${a} + ${b * c} = ${ans}`;
    } else {
      ans = (a + b) * c;
      expr = `(${a} + ${b}) × ${c}`;
      stepAr = `نحسب ما داخل القوس أولاً: ${a} + ${b} = ${a + b}، ثم نضرب: ${a + b} × ${c} = ${ans}`;
      stepEn = `Parentheses first: ${a} + ${b} = ${a + b}, then multiply: ${a + b} × ${c} = ${ans}`;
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
  const ans = (p * base) / 100;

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
  const kind = level <= 2 ? pick(['square', 'sqrt']) : pick(['square', 'cube', 'sqrt']);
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
  const x = randInt(2, 12 + level * 2);
  if (level <= 2) {
    const b = randInt(3, 18);
    const isAdd = Math.random() < 0.5;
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

  if (ageGroup === 'champions') {
    const kind = pick(['buy', 'share', 'books'] as const);
    if (kind === 'buy') {
      const price = randInt(5, 15 + level * 4);
      const qty = randInt(3, 9);
      const ans = price * qty;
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
        inputKind: 'number',
        answer: String(ans),
        answerDisplay: { ar: `${ans}`, en: `${ans}` },
        choices: makeNumberChoices(ans, price),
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
        inputKind: 'number',
        answer: String(each),
        answerDisplay: { ar: String(each), en: String(each) },
        choices: makeNumberChoices(each, 2),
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
      inputKind: 'number',
      answer: String(ans),
      answerDisplay: { ar: String(ans), en: String(ans) },
      choices: makeNumberChoices(ans, 5),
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
  const kind = pick(['discount', 'speed', 'perimeter'] as const);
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

export function generateQuestion(
  ageGroup: AgeGroupId,
  topic: TopicId,
  level: Level = 2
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

  for (let i = 0; i < count; i++) {
    let level: Level = fixedLevel;
    if (difficultyMode === 'progressive') {
      const progress = count > 1 ? i / (count - 1) : 0;
      level = (Math.min(5, Math.max(1, Math.floor(progress * 5) + 1)) as Level);
    } else if (difficultyMode === 'adaptive') {
      level = i < 2 ? 1 : 2;
    }

    // Try up to 6 times to avoid duplicate displays in one session
    let q: Question | null = null;
    for (let attempt = 0; attempt < 6; attempt++) {
      const chosenTopic = pool.length === 1 ? pool[0] : pick(pool);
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
