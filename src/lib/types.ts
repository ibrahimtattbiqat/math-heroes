export type Lang = 'ar' | 'en';
export type DigitStyle = 'western' | 'arabic'; // 123 vs ١٢٣
export type AgeGroupId = 'explorers' | 'champions' | 'masters'; // 6-8, 9-11, 12-15
export type DifficultyMode = 'progressive' | 'adaptive' | 'fixed';
export type AnswerMode = 'mixed' | 'choice' | 'input';

export type TopicId =
  | 'mixed'
  | 'write_1_100'
  | 'english_words'
  | 'count_objects'
  | 'subitizing'
  | 'number_bonds'
  | 'fact_families'
  | 'addition'
  | 'subtraction'
  | 'number_to_words'
  | 'words_to_number'
  | 'write_digit'
  | 'shapes'
  | 'money'
  | 'measurement'
  | 'odd_even'
  | 'clock_time'
  | 'compare'
  | 'sequence'
  | 'place_value'
  | 'multiplication'
  | 'division'
  | 'fractions'
  | 'decimals'
  | 'integers'
  | 'order_of_ops'
  | 'percentages'
  | 'powers_roots'
  | 'algebra'
  | 'word_problems';

export interface BilingualText {
  ar: string;
  en: string;
}

export type ShapeKind =
  | 'circle'
  | 'triangle'
  | 'square'
  | 'rectangle'
  | 'pentagon'
  | 'hexagon'
  | 'diamond'
  | 'star';

export interface VisualGroup {
  emoji: string;
  count: number;
  operator?: '+' | '-';
  secondCount?: number;
  crossed?: number;
  mode?:
    | 'count'
    | 'tenframe'
    | 'pairs'
    | 'compare'
    | 'clock'
    | 'numberline'
    | 'shape'
    | 'money'
    | 'measure'
    | 'subitizing'
    | 'numberbond'
    | 'barmodel';
  hour?: number;
  minute?: number;
  secondEmoji?: string;
  // Number line jump fields
  nlStart?: number;
  nlDelta?: number; // + right, - left
  nlMax?: number;
  // Shape field
  shape?: ShapeKind;
  shapeColor?: string;
  // Money bills/coins (EGP values like 1, 5, 10, 20, 50, 100)
  bills?: number[];
  // Measurement bars (e.g. compare lengths/heights/weights)
  measureKind?: 'length' | 'height' | 'weight';
  measureItems?: Array<{ label: string; value: number; color: string; emoji?: string }>;
  // Subitizing dot pattern fields
  subPattern?: 'dice' | 'domino' | 'tenframe';
  subTarget?: number;
  // Number bond fields (null = '?')
  nbWhole?: number | null;
  nbPartA?: number | null;
  nbPartB?: number | null;
  // Singapore Math bar model fields (null = '?')
  bmTotal?: number | null;
  bmParts?: Array<{ value: number | null; label?: BilingualText; color?: string }>;
}

export type InputKind = 'number' | 'words' | 'symbol' | 'fraction' | 'choice' | 'spelling';

export interface Question {
  id: string;
  topic: Exclude<TopicId, 'mixed'>;
  ageGroup: AgeGroupId;
  level: 1 | 2 | 3 | 4 | 5;
  /** Game level number (1..50) when played inside a 50-level world */
  gameLevel?: number;
  /** True when injected as an SRS due review or interleaved spiral question */
  isReview?: boolean;
  reviewKind?: 'srs' | 'spiral';
  /** Optional text to speak out loud with Listen button (e.g. English number word) */
  speakText?: string;
  speakLang?: 'en' | 'ar';
  /** Letters bank for interactive spelling mode (e.g. S E V E N) */
  letterBank?: string[];
  prompt: BilingualText;
  /** Large focal math expression or number/word displayed prominently */
  display: string;
  /** Optional secondary display line */
  displaySub?: BilingualText;
  /** Force LTR direction on math expression even inside RTL Arabic */
  displayLtr?: boolean;
  /** Visual helper for younger learners (dots/emoji counting) */
  visual?: VisualGroup;
  /** Input kind used when answering freely */
  inputKind: InputKind;
  /** Canonical answer string (used for equality checking and display) */
  answer: string;
  /** Localized formatted answer for display in feedback/answer key */
  answerDisplay: BilingualText;
  /** Acceptable alternative answers for input validation (normalized) */
  acceptableAnswers?: string[];
  /** Multiple choice options (localized) */
  choices?: Array<{ value: string; label: BilingualText }>;
  /** Word bank tokens for kids tapping words instead of typing */
  wordBank?: {
    ar: string[];
    en: string[];
  };
  /** Hint shown before answering */
  hint: BilingualText;
  /** Step-by-step explanation shown after answering */
  explanation: BilingualText;
  /** Suggested printable writing box style for PDF export */
  worksheetSpace?: 'short' | 'line' | 'tall';
}

export interface TopicMeta {
  id: TopicId;
  name: BilingualText;
  shortName: BilingualText;
  description: BilingualText;
  icon: string; // lucide icon name key
  color: string; // tailwind bg/accent token class
  softBg: string;
  border: string;
  textColor: string;
  ageGroups: AgeGroupId[];
}

export interface AgeGroupMeta {
  id: AgeGroupId;
  label: BilingualText;
  ages: BilingualText;
  badge: string;
  description: BilingualText;
  gradient: string;
  accent: string;
  softBg: string;
  border: string;
  topics: TopicId[];
}

export interface TopicStats {
  attempted: number;
  correct: number;
  bestStreak: number;
  lastLevel: number;
}

export interface MistakeItem {
  id: string;
  question: Question;
  userAnswer: string;
  timestamp: number;
  resolved: boolean;
}

export interface SrsItem {
  key: string;
  question: Question;
  box: 1 | 2 | 3 | 4 | 5;
  nextReviewAt: number;
  lastSeenAt: number;
  lapses: number;
}

export interface SessionRecord {
  id: string;
  date: string; // ISO
  ageGroup: AgeGroupId;
  topic: TopicId;
  score: number;
  total: number;
  starsEarned: number;
  xpEarned: number;
  durationSec: number;
}

export interface BadgeDef {
  id: string;
  emoji: string;
  title: BilingualText;
  description: BilingualText;
  condition: (progress: UserProgress) => boolean;
}

export interface TopicLevelProgress {
  highestUnlocked: number; // 1..50
  stars: Record<number, number>; // levelNum -> best stars 1..3
}

export interface UserPreferences {
  lang: Lang;
  digits: DigitStyle;
  sound: boolean;
  childName: string;
  ageGroup: AgeGroupId;
  useCustomKeypad: boolean;
  activeAvatar: string;
  langDefaultV2?: boolean;
}

export interface DailyQuestState {
  date: string; // YYYY-MM-DD
  correctTotal: number;
  englishWords: number;
  visualGames: number;
  chestClaimed: boolean;
}

export interface CustomVoiceClip {
  id: string;
  label: string;
  dataUrl: string; // compact base64 audio
  createdAt: number;
}

export interface UserProgress {
  xp: number;
  stars: number;
  coins: number;
  streakDays: number;
  lastActiveDate: string | null; // YYYY-MM-DD
  todaySolved: number;
  todayGoal: number;
  totalSolved: number;
  totalCorrect: number;
  bestAnswerStreak: number;
  bestSpeedScore: number;
  dailyQuests: DailyQuestState;
  customVoices: CustomVoiceClip[];
  topicStats: Partial<Record<TopicId, TopicStats>>;
  topicLevels: Partial<Record<TopicId, TopicLevelProgress>>;
  unlockedAvatars: string[];
  mistakes: MistakeItem[];
  srsQueue?: SrsItem[];
  sessions: SessionRecord[];
  unlockedBadges: string[];
  tracedCount: number;
  pdfsExported: number;
  preferences: UserPreferences;
}
