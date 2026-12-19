import { BadgeDef } from './types';

export const BADGES: BadgeDef[] = [
  {
    id: 'first_step',
    emoji: '🌱',
    title: { ar: 'أول خطوة', en: 'First Step' },
    description: { ar: 'حل 5 أسئلة بنجاح', en: 'Solve 5 questions' },
    condition: (p) => p.totalCorrect >= 5,
  },
  {
    id: 'fast_learner',
    emoji: '⚡',
    title: { ar: 'متعلم سريع', en: 'Quick Learner' },
    description: { ar: 'حقق 5 إجابات متتالية صحيحة', en: 'Get 5 answers right in a row' },
    condition: (p) => p.bestAnswerStreak >= 5,
  },
  {
    id: 'star_hunter',
    emoji: '⭐',
    title: { ar: 'صائد النجوم', en: 'Star Hunter' },
    description: { ar: 'اجمع 20 نجمة ذهبية', en: 'Earn 20 golden stars' },
    condition: (p) => p.stars >= 20,
  },
  {
    id: 'word_wizard',
    emoji: '✍️',
    title: { ar: 'ساحر الحروف', en: 'Word Wizard' },
    description: {
      ar: 'أجب 10 أسئلة كتابة أرقام بالحروف أو العكس',
      en: 'Master 10 number-word questions',
    },
    condition: (p) =>
      ((p.topicStats.number_to_words?.correct ?? 0) +
        (p.topicStats.words_to_number?.correct ?? 0)) >= 10,
  },
  {
    id: 'math_explorer',
    emoji: '🧮',
    title: { ar: 'بطل الحساب', en: 'Arithmetic Hero' },
    description: { ar: 'حل 50 سؤالاً صحيحاً', en: 'Solve 50 questions correctly' },
    condition: (p) => p.totalCorrect >= 50,
  },
  {
    id: 'streak_3',
    emoji: '🔥',
    title: { ar: 'مواظب 3 أيام', en: '3-Day Streak' },
    description: { ar: 'تدرّب 3 أيام متتالية', en: 'Practice 3 days in a row' },
    condition: (p) => p.streakDays >= 3,
  },
  {
    id: 'tracer',
    emoji: '🎨',
    title: { ar: 'فنان الأرقام', en: 'Digit Artist' },
    description: { ar: 'تدرّب على تتبع 5 أرقام باليد', en: 'Trace 5 digits on the pad' },
    condition: (p) => p.tracedCount >= 5,
  },
  {
    id: 'pdf_pro',
    emoji: '📄',
    title: { ar: 'منظم ممتاز', en: 'Worksheet Pro' },
    description: { ar: 'صدّر ورقة عمل PDF', en: 'Export your first PDF worksheet' },
    condition: (p) => p.pdfsExported >= 1,
  },
  {
    id: 'century',
    emoji: '👑',
    title: { ar: 'نادي المئة', en: 'Century Club' },
    description: { ar: 'حل 100 سؤال صحيح', en: 'Reach 100 correct answers' },
    condition: (p) => p.totalCorrect >= 100,
  },
  {
    id: 'unstoppable',
    emoji: '🚀',
    title: { ar: 'لا يُقهر', en: 'Unstoppable' },
    description: { ar: '12 إجابة متتالية صحيحة', en: '12 correct answers in a row' },
    condition: (p) => p.bestAnswerStreak >= 12,
  },
];
