import { BADGES } from './badges';
import {
  AgeGroupId,
  MistakeItem,
  Question,
  SessionRecord,
  SrsItem,
  TopicId,
  UserPreferences,
  UserProgress,
} from './types';

const DAY_MS = 24 * 60 * 60 * 1000;
const SRS_INTERVALS_MS: Record<1 | 2 | 3 | 4 | 5, number> = {
  1: 0,           // Immediately due for reinforcement
  2: 1 * DAY_MS,  // 1 day
  3: 3 * DAY_MS,  // 3 days
  4: 7 * DAY_MS,  // 7 days
  5: 21 * DAY_MS, // 21 days (mastered!)
};
const MAX_SRS_ITEMS = 80;

export function makeSrsKey(q: Question): string {
  return `${q.topic}:${q.display}:${q.answer}`;
}

export function getDueSrsItems(progress: UserProgress, now = Date.now()): SrsItem[] {
  const queue = Array.isArray(progress.srsQueue) ? progress.srsQueue : [];
  return queue
    .filter((item) => item && item.question && item.nextReviewAt <= now)
    .sort((a, b) => a.box - b.box || a.nextReviewAt - b.nextReviewAt);
}

export function getSpiralCandidateTopics(progress: UserProgress): Array<Exclude<TopicId, 'mixed'>> {
  const entries = Object.entries(progress.topicStats ?? {})
    .filter(([, st]) => st && st.attempted >= 2)
    .map(([tid, st]) => ({
      topic: tid as Exclude<TopicId, 'mixed'>,
      acc: (st?.correct ?? 0) / Math.max(1, st?.attempted ?? 1),
      attempted: st?.attempted ?? 0,
    }))
    // Prioritize weaker topics first, then previously practiced topics
    .sort((a, b) => a.acc - b.acc || b.attempted - a.attempted);
  return entries.map((e) => e.topic);
}

function updateSrsQueue(
  prevQueue: SrsItem[] | undefined,
  question: Question,
  isCorrect: boolean,
  now = Date.now()
): SrsItem[] {
  const queue = Array.isArray(prevQueue) ? [...prevQueue] : [];
  const key = makeSrsKey(question);
  const idx = queue.findIndex((it) => it.key === key);

  // Clean snapshot without transient review flags
  const cleanQuestion: Question = {
    ...question,
    isReview: undefined,
    reviewKind: undefined,
  };

  if (!isCorrect) {
    // Missed item enters / drops to Box 1 (due right away for reinforcement)
    const updated: SrsItem = {
      key,
      question: cleanQuestion,
      box: 1,
      nextReviewAt: now + SRS_INTERVALS_MS[1],
      lastSeenAt: now,
      lapses: idx >= 0 ? queue[idx].lapses + 1 : 1,
    };
    if (idx >= 0) queue[idx] = updated;
    else queue.unshift(updated);
  } else if (idx >= 0) {
    // Correct review promotes Leitner box 1 -> 2 -> 3 -> 4 -> 5
    const cur = queue[idx];
    const nextBox = Math.min(5, cur.box + 1) as 1 | 2 | 3 | 4 | 5;
    queue[idx] = {
      ...cur,
      question: cleanQuestion,
      box: nextBox,
      nextReviewAt: now + SRS_INTERVALS_MS[nextBox],
      lastSeenAt: now,
    };
  } else {
    // Already correct on first encounter — no need to bloat queue
    return queue;
  }

  return queue
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt || b.lastSeenAt - a.lastSeenAt)
    .slice(0, MAX_SRS_ITEMS);
}

const STORAGE_KEY = 'math_heroes_progress_v1';

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayKey(): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - 1);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  lang: 'en',
  digits: 'western',
  sound: true,
  childName: 'Ahmed Ibrahim',
  ageGroup: 'explorers',
  useCustomKeypad: true,
  activeAvatar: 'hero_star',
  langDefaultV2: true,
};

export const DEFAULT_PROGRESS: UserProgress = {
  xp: 0,
  stars: 0,
  coins: 0,
  streakDays: 0,
  lastActiveDate: null,
  todaySolved: 0,
  todayGoal: 15,
  totalSolved: 0,
  totalCorrect: 0,
  bestAnswerStreak: 0,
  bestSpeedScore: 0,
  dailyQuests: {
    date: getTodayKey(),
    correctTotal: 0,
    englishWords: 0,
    visualGames: 0,
    chestClaimed: false,
  },
  customVoices: [],
  topicStats: {},
  topicLevels: {},
  unlockedAvatars: ['hero_star'],
  mistakes: [],
  srsQueue: [],
  sessions: [],
  unlockedBadges: [],
  tracedCount: 0,
  pdfsExported: 0,
  preferences: DEFAULT_PREFERENCES,
};

export function loadProgress(): UserProgress {
  if (typeof window === 'undefined') return DEFAULT_PROGRESS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    const today = getTodayKey();
    const yesterday = getYesterdayKey();

    let streakDays = parsed.streakDays ?? 0;
    let todaySolved = parsed.todaySolved ?? 0;
    if (parsed.lastActiveDate !== today) {
      todaySolved = 0;
      if (parsed.lastActiveDate && parsed.lastActiveDate !== yesterday) {
        streakDays = 0;
      }
    }

    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      streakDays,
      todaySolved,
      coins: parsed.coins ?? (parsed.stars ?? 0) * 10,
      bestSpeedScore: parsed.bestSpeedScore ?? 0,
      dailyQuests:
        parsed.dailyQuests && parsed.dailyQuests.date === today
          ? parsed.dailyQuests
          : {
              date: today,
              correctTotal: 0,
              englishWords: 0,
              visualGames: 0,
              chestClaimed: false,
            },
      customVoices: Array.isArray(parsed.customVoices) ? parsed.customVoices.slice(0, 3) : [],
      topicStats: parsed.topicStats ?? {},
      topicLevels: parsed.topicLevels ?? {},
      unlockedAvatars:
        Array.isArray(parsed.unlockedAvatars) && parsed.unlockedAvatars.length > 0
          ? parsed.unlockedAvatars
          : ['hero_star'],
      mistakes: Array.isArray(parsed.mistakes) ? parsed.mistakes.slice(0, 60) : [],
      srsQueue: Array.isArray(parsed.srsQueue) ? parsed.srsQueue.slice(0, MAX_SRS_ITEMS) : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions.slice(0, 40) : [],
      unlockedBadges: Array.isArray(parsed.unlockedBadges) ? parsed.unlockedBadges : [],
      preferences: {
        ...DEFAULT_PREFERENCES,
        ...(parsed.preferences ?? {}),
        // One-time switch to English default for existing visitors (future toggles stick!)
        lang: parsed.preferences?.langDefaultV2 ? (parsed.preferences.lang ?? 'en') : 'en',
        langDefaultV2: true,
        childName: parsed.preferences?.childName?.trim() || DEFAULT_PREFERENCES.childName,
      },
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgress(progress: UserProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors gracefully in private mode
  }
}

export function evaluateNewBadges(progress: UserProgress): string[] {
  const existing = new Set(progress.unlockedBadges);
  const newlyUnlocked: string[] = [];
  for (const badge of BADGES) {
    if (!existing.has(badge.id) && badge.condition(progress)) {
      newlyUnlocked.push(badge.id);
    }
  }
  return newlyUnlocked;
}

export function applyAnswerToProgress(
  prev: UserProgress,
  question: Question,
  isCorrect: boolean,
  userAnswer: string,
  currentStreak: number
): { next: UserProgress; newlyUnlocked: string[] } {
  const today = getTodayKey();
  const yesterday = getYesterdayKey();

  const isFirstToday = prev.lastActiveDate !== today;
  const streakDays = isFirstToday
    ? prev.lastActiveDate === yesterday
      ? prev.streakDays + 1
      : 1
    : Math.max(1, prev.streakDays);

  const prevTopic = prev.topicStats[question.topic] ?? {
    attempted: 0,
    correct: 0,
    bestStreak: 0,
    lastLevel: question.level,
  };

  const nextTopic = {
    attempted: prevTopic.attempted + 1,
    correct: prevTopic.correct + (isCorrect ? 1 : 0),
    bestStreak: Math.max(prevTopic.bestStreak, currentStreak),
    lastLevel: question.level,
  };

  let mistakes = [...prev.mistakes];
  if (!isCorrect) {
    const newMistake: MistakeItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      question,
      userAnswer,
      timestamp: Date.now(),
      resolved: false,
    };
    // Avoid duplicating exact same prompt text
    mistakes = [
      newMistake,
      ...mistakes.filter((m) => m.question.display !== question.display || m.question.topic !== question.topic),
    ].slice(0, 40);
  }

  const xpGain = isCorrect ? 8 + question.level * 2 : 2;
  const coinGain = isCorrect ? 4 + (currentStreak >= 3 ? 3 : 0) : 0;

  // Update Daily Quests progress!
  const curQuests =
    prev.dailyQuests?.date === today
      ? prev.dailyQuests
      : {
          date: today,
          correctTotal: 0,
          englishWords: 0,
          visualGames: 0,
          chestClaimed: false,
        };
  const isEnglishQ =
    question.topic === 'english_words' ||
    question.topic === 'words_to_number' ||
    question.topic === 'number_to_words';
  const isVisualQ =
    question.topic === 'count_objects' ||
    question.topic === 'subitizing' ||
    question.topic === 'number_bonds' ||
    question.topic === 'fact_families' ||
    question.topic === 'shapes' ||
    question.topic === 'money' ||
    question.topic === 'measurement' ||
    question.topic === 'clock_time' ||
    question.topic === 'odd_even';

  const nextQuests = isCorrect
    ? {
        ...curQuests,
        correctTotal: curQuests.correctTotal + 1,
        englishWords: curQuests.englishWords + (isEnglishQ ? 1 : 0),
        visualGames: curQuests.visualGames + (isVisualQ ? 1 : 0),
      }
    : curQuests;

  const nextBase: UserProgress = {
    ...prev,
    xp: prev.xp + xpGain,
    coins: prev.coins + coinGain,
    dailyQuests: nextQuests,
    streakDays,
    lastActiveDate: today,
    todaySolved: (isFirstToday ? 0 : prev.todaySolved) + 1,
    totalSolved: prev.totalSolved + 1,
    totalCorrect: prev.totalCorrect + (isCorrect ? 1 : 0),
    bestAnswerStreak: Math.max(prev.bestAnswerStreak, currentStreak),
    topicStats: {
      ...prev.topicStats,
      [question.topic]: nextTopic,
    },
    mistakes,
    srsQueue: updateSrsQueue(prev.srsQueue, question, isCorrect),
  };

  const newlyUnlocked = evaluateNewBadges(nextBase);
  return {
    next: {
      ...nextBase,
      unlockedBadges: [...nextBase.unlockedBadges, ...newlyUnlocked],
    },
    newlyUnlocked,
  };
}

export function applySessionComplete(
  prev: UserProgress,
  info: {
    ageGroup: AgeGroupId;
    topic: TopicId;
    score: number;
    total: number;
    durationSec: number;
    gameLevel?: number;
  }
): {
  next: UserProgress;
  starsEarned: number;
  xpEarned: number;
  coinsEarned: number;
  unlockedNextLevel: boolean;
  newlyUnlocked: string[];
} {
  const ratio = info.total > 0 ? info.score / info.total : 0;
  const starsEarned = ratio >= 0.85 ? 3 : ratio >= 0.6 ? 2 : ratio >= 0.4 ? 1 : 0;
  const isTreasure = info.gameLevel ? info.gameLevel % 5 === 0 : false;
  const xpEarned = starsEarned * 15 + info.score * 6 + (isTreasure && starsEarned > 0 ? 30 : 0);
  const coinsEarned =
    starsEarned * 10 + (starsEarned === 3 ? 15 : 0) + (isTreasure && starsEarned > 0 ? 40 : 0);

  let topicLevels = { ...prev.topicLevels };
  let unlockedNextLevel = false;
  let newStarsDelta = starsEarned;

  if (info.gameLevel && info.gameLevel >= 1) {
    const cur = topicLevels[info.topic] ?? { highestUnlocked: 1, stars: {} };
    const prevBest = cur.stars[info.gameLevel] ?? 0;
    const best = Math.max(prevBest, starsEarned);
    newStarsDelta = Math.max(0, best - prevBest);
    const nextUnlocked =
      starsEarned >= 1
        ? Math.min(50, Math.max(cur.highestUnlocked, info.gameLevel + 1))
        : cur.highestUnlocked;
    unlockedNextLevel = nextUnlocked > cur.highestUnlocked;
    topicLevels = {
      ...topicLevels,
      [info.topic]: {
        highestUnlocked: nextUnlocked,
        stars: {
          ...cur.stars,
          ...(best > 0 ? { [info.gameLevel]: best } : {}),
        },
      },
    };
  }

  const record: SessionRecord = {
    id: `${Date.now()}`,
    date: new Date().toISOString(),
    ageGroup: info.ageGroup,
    topic: info.topic,
    score: info.score,
    total: info.total,
    starsEarned,
    xpEarned,
    durationSec: info.durationSec,
  };

  const nextBase: UserProgress = {
    ...prev,
    stars: prev.stars + (info.gameLevel ? newStarsDelta : starsEarned),
    coins: prev.coins + coinsEarned,
    xp: prev.xp + xpEarned,
    topicLevels,
    sessions: [record, ...prev.sessions].slice(0, 30),
  };

  const newlyUnlocked = evaluateNewBadges(nextBase);
  return {
    next: {
      ...nextBase,
      unlockedBadges: [...nextBase.unlockedBadges, ...newlyUnlocked],
    },
    starsEarned,
    xpEarned,
    coinsEarned,
    unlockedNextLevel,
    newlyUnlocked,
  };
}

export function getLevelFromXp(xp: number): {
  level: number;
  currentXp: number;
  nextLevelXp: number;
  percent: number;
} {
  let level = 1;
  let remaining = xp;
  let needed = 100;
  while (remaining >= needed) {
    remaining -= needed;
    level++;
    needed = 100 + (level - 1) * 40;
  }
  return {
    level,
    currentXp: remaining,
    nextLevelXp: needed,
    percent: Math.min(100, Math.round((remaining / needed) * 100)),
  };
}
