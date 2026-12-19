import { BilingualText } from './types';

export const TOTAL_GAME_LEVELS = 50;

export interface LevelTier {
  id: string;
  from: number;
  to: number;
  emoji: string;
  title: BilingualText;
  gradient: string;
}

export const LEVEL_TIERS: LevelTier[] = [
  {
    id: 'starter',
    from: 1,
    to: 10,
    emoji: '🌱',
    title: { ar: 'بداية سحرية', en: 'Magic Start' },
    gradient: 'from-mint-400 to-tealpop-500',
  },
  {
    id: 'explorer',
    from: 11,
    to: 20,
    emoji: '⭐',
    title: { ar: 'مستكشف ذكي', en: 'Smart Explorer' },
    gradient: 'from-sunny-400 to-sunny-600',
  },
  {
    id: 'champion',
    from: 21,
    to: 30,
    emoji: '🚀',
    title: { ar: 'بطل الحساب', en: 'Math Champion' },
    gradient: 'from-skyfun-500 to-brand-500',
  },
  {
    id: 'challenger',
    from: 31,
    to: 40,
    emoji: '🔥',
    title: { ar: 'متحدي خارق', en: 'Super Challenger' },
    gradient: 'from-coral-400 to-berry-500',
  },
  {
    id: 'legend',
    from: 41,
    to: 50,
    emoji: '👑',
    title: { ar: 'أستاذ أسطوري', en: 'Legendary Master' },
    gradient: 'from-brand-600 to-berry-600',
  },
];

export function getTierForLevel(level: number): LevelTier {
  return (
    LEVEL_TIERS.find((t) => level >= t.from && level <= t.to) ?? LEVEL_TIERS[0]
  );
}

/** Maps a 1..50 game level smoothly onto our internal 1..5 difficulty tier */
export function mapGameLevelToDifficulty(gameLevel: number): 1 | 2 | 3 | 4 | 5 {
  const clamped = Math.max(1, Math.min(TOTAL_GAME_LEVELS, Math.floor(gameLevel)));
  if (clamped <= 10) return 1;
  if (clamped <= 20) return 2;
  if (clamped <= 30) return 3;
  if (clamped <= 40) return 4;
  return 5;
}

export function isTreasureLevel(level: number): boolean {
  return level > 0 && level % 5 === 0;
}

/** Number of bite-sized questions per game level (snappy & fun!) */
export function getQuestionsPerGameLevel(level: number): number {
  if (level <= 10) return 5;
  if (level <= 25) return 6;
  if (level <= 40) return 7;
  return 8;
}

export interface HeroAvatar {
  id: string;
  emoji: string;
  name: BilingualText;
  cost: number;
}

export const HERO_AVATARS: HeroAvatar[] = [
  { id: 'hero_star', emoji: '🌟', name: { ar: 'النجم المضيء', en: 'Bright Star' }, cost: 0 },
  { id: 'hero_lion', emoji: '🦁', name: { ar: 'الأسد الشجاع', en: 'Brave Lion' }, cost: 40 },
  { id: 'hero_dino', emoji: '🦖', name: { ar: 'الديناصور الذكي', en: 'Smart Dino' }, cost: 60 },
  { id: 'hero_rocket', emoji: '🚀', name: { ar: 'رائد الفضاء', en: 'Space Pilot' }, cost: 80 },
  { id: 'hero_soccer', emoji: '⚽', name: { ar: 'نجم الكرة', en: 'Goal Star' }, cost: 100 },
  { id: 'hero_robot', emoji: '🤖', name: { ar: 'الروبوت العبقري', en: 'Genius Bot' }, cost: 130 },
  { id: 'hero_car', emoji: '🏎️', name: { ar: 'بطل السباق', en: 'Turbo Racer' }, cost: 160 },
  { id: 'hero_dolphin', emoji: '🐬', name: { ar: 'الدولفين السريع', en: 'Swift Dolphin' }, cost: 190 },
  { id: 'hero_eagle', emoji: '🦅', name: { ar: 'الصقر البطل', en: 'Hero Eagle' }, cost: 220 },
  { id: 'hero_super', emoji: '🦸', name: { ar: 'البطل الخارق', en: 'Super Hero' }, cost: 260 },
  { id: 'hero_crown', emoji: '👑', name: { ar: 'ملك الرياضيات', en: 'Math King' }, cost: 350 },
  { id: 'hero_trophy', emoji: '🏆', name: { ar: 'الكأس الأسطوري', en: 'Legend Cup' }, cost: 500 },
];

export function getAvatarById(id?: string): HeroAvatar {
  return HERO_AVATARS.find((a) => a.id === id) ?? HERO_AVATARS[0];
}
