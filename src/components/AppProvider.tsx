'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { BADGES } from '@/lib/badges';
import {
  DEFAULT_PROGRESS,
  applyAnswerToProgress,
  applySessionComplete,
  loadProgress,
  saveProgress,
} from '@/lib/storage';
import {
  AgeGroupId,
  BadgeDef,
  CustomVoiceClip,
  DigitStyle,
  Lang,
  Question,
  TopicId,
  UserPreferences,
  UserProgress,
} from '@/lib/types';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface AppContextValue {
  hydrated: boolean;
  progress: UserProgress;
  lang: Lang;
  digits: DigitStyle;
  sound: boolean;
  ageGroup: AgeGroupId;
  isOnline: boolean;
  swReady: boolean;
  canInstall: boolean;
  isStandalone: boolean;
  isIos: boolean;
  installApp: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  recordAnswer: (question: Question, isCorrect: boolean, userAnswer: string, streak: number) => void;
  recordSession: (info: {
    ageGroup: AgeGroupId;
    topic: TopicId;
    score: number;
    total: number;
    durationSec: number;
    gameLevel?: number;
  }) => {
    starsEarned: number;
    xpEarned: number;
    coinsEarned: number;
    unlockedNextLevel: boolean;
    newlyUnlocked: string[];
  };
  unlockAvatar: (avatarId: string, cost: number) => boolean;
  selectAvatar: (avatarId: string) => void;
  unlockAllLevelsUpTo: (topic: TopicId, level: number) => void;
  relockLevels: (topic: TopicId) => void;
  claimDailyChest: () => boolean;
  recordSpeedScore: (score: number) => boolean;
  addCustomVoice: (clip: CustomVoiceClip) => void;
  deleteCustomVoice: (clipId: string) => void;
  importProgressData: (data: Partial<UserProgress>) => void;
  resolveMistake: (mistakeId: string) => void;
  clearMistakes: () => void;
  incrementTraced: () => void;
  incrementPdfExport: () => void;
  resetAllProgress: () => void;
  activeBadgeToast: BadgeDef | null;
  dismissBadgeToast: () => void;
  focusMode: boolean;
  setFocusMode: (enabled: boolean) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [progress, setProgress] = useState<UserProgress>(DEFAULT_PROGRESS);
  const [isOnline, setIsOnline] = useState(true);
  const [swReady, setSwReady] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [activeBadgeToast, setActiveBadgeToast] = useState<BadgeDef | null>(null);
  const [focusMode, setFocusMode] = useState(false);

  const showUnlocked = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    const badge = BADGES.find((b) => b.id === ids[0]);
    if (badge) {
      setActiveBadgeToast(badge);
    }
  }, []);

  useEffect(() => {
    const loaded = loadProgress();
    setProgress(loaded);
    setHydrated(true);

    // Online / offline status
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Standalone / iOS detection
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);
    const ua = window.navigator.userAgent || '';
    setIsIos(/iPad|iPhone|iPod/.test(ua) && !('MSStream' in window));

    // PWA install prompt
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    const handleInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('appinstalled', handleInstalled);

    // Register Service Worker (respects GitHub Pages basePath!)
    if ('serviceWorker' in navigator) {
      const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
      const swUrl = `${basePath}/sw.js`;
      navigator.serviceWorker
        .register(swUrl, { scope: `${basePath}/` })
        .then((reg) => {
          if (reg.active) setSwReady(true);
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'activated') {
                setSwReady(true);
              }
            });
          });
        })
        .catch(() => {
          // Dev mode without sw.js is fine
        });
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  // Sync HTML dir/lang attribute and font family cleanly whenever language changes
  useEffect(() => {
    if (!hydrated) return;
    const lang = progress.preferences.lang;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.body.classList.toggle('font-arabic', lang === 'ar');
    document.body.classList.toggle('font-latin', lang === 'en');
  }, [hydrated, progress.preferences.lang]);

  // Auto-hide badge toast
  useEffect(() => {
    if (!activeBadgeToast) return;
    const t = window.setTimeout(() => setActiveBadgeToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [activeBadgeToast]);

  const updateProgress = useCallback((updater: (prev: UserProgress) => UserProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      saveProgress(next);
      return next;
    });
  }, []);

  const updatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      updateProgress((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, ...patch },
      }));
    },
    [updateProgress]
  );

  const recordAnswer = useCallback(
    (question: Question, isCorrect: boolean, userAnswer: string, streak: number) => {
      let unlocked: string[] = [];
      setProgress((prev) => {
        const res = applyAnswerToProgress(prev, question, isCorrect, userAnswer, streak);
        unlocked = res.newlyUnlocked;
        saveProgress(res.next);
        return res.next;
      });
      if (unlocked.length > 0) showUnlocked(unlocked);
    },
    [showUnlocked]
  );

  const recordSession = useCallback(
    (info: {
      ageGroup: AgeGroupId;
      topic: TopicId;
      score: number;
      total: number;
      durationSec: number;
      gameLevel?: number;
    }) => {
      let result = {
        starsEarned: 0,
        xpEarned: 0,
        coinsEarned: 0,
        unlockedNextLevel: false,
        newlyUnlocked: [] as string[],
      };
      setProgress((prev) => {
        const res = applySessionComplete(prev, info);
        result = {
          starsEarned: res.starsEarned,
          xpEarned: res.xpEarned,
          coinsEarned: res.coinsEarned,
          unlockedNextLevel: res.unlockedNextLevel,
          newlyUnlocked: res.newlyUnlocked,
        };
        saveProgress(res.next);
        return res.next;
      });
      if (result.newlyUnlocked.length > 0) {
        showUnlocked(result.newlyUnlocked);
      }
      return result;
    },
    [showUnlocked]
  );

  const unlockAvatar = useCallback((avatarId: string, cost: number): boolean => {
    let bought = false;
    setProgress((prev) => {
      if (prev.unlockedAvatars.includes(avatarId)) {
        bought = true;
        const next = {
          ...prev,
          preferences: { ...prev.preferences, activeAvatar: avatarId },
        };
        saveProgress(next);
        return next;
      }
      if (prev.coins < cost) return prev;
      bought = true;
      const next = {
        ...prev,
        coins: prev.coins - cost,
        unlockedAvatars: [...prev.unlockedAvatars, avatarId],
        preferences: { ...prev.preferences, activeAvatar: avatarId },
      };
      saveProgress(next);
      return next;
    });
    return bought;
  }, []);

  const selectAvatar = useCallback(
    (avatarId: string) => {
      updatePreferences({ activeAvatar: avatarId });
    },
    [updatePreferences]
  );

  const unlockAllLevelsUpTo = useCallback(
    (topic: TopicId, level: number) => {
      updateProgress((prev) => {
        const cur = prev.topicLevels[topic] ?? { highestUnlocked: 1, stars: {} };
        return {
          ...prev,
          topicLevels: {
            ...prev.topicLevels,
            [topic]: {
              ...cur,
              highestUnlocked: Math.max(cur.highestUnlocked, Math.min(50, level)),
            },
          },
        };
      });
    },
    [updateProgress]
  );

  const relockLevels = useCallback(
    (topic: TopicId) => {
      updateProgress((prev) => {
        const cur = prev.topicLevels[topic] ?? { highestUnlocked: 1, stars: {} };
        const clearedLevels = Object.entries(cur.stars)
          .filter(([, s]) => (s ?? 0) > 0)
          .map(([k]) => Number(k))
          .filter((n) => Number.isFinite(n));
        const maxCleared = clearedLevels.length > 0 ? Math.max(...clearedLevels) : 0;
        const naturalUnlocked = Math.min(50, Math.max(1, maxCleared + 1));
        return {
          ...prev,
          topicLevels: {
            ...prev.topicLevels,
            [topic]: {
              ...cur,
              highestUnlocked: naturalUnlocked,
            },
          },
        };
      });
    },
    [updateProgress]
  );

  const resolveMistake = useCallback(
    (mistakeId: string) => {
      updateProgress((prev) => ({
        ...prev,
        mistakes: prev.mistakes.filter((m) => m.id !== mistakeId),
      }));
    },
    [updateProgress]
  );

  const clearMistakes = useCallback(() => {
    updateProgress((prev) => ({ ...prev, mistakes: [] }));
  }, [updateProgress]);

  const incrementTraced = useCallback(() => {
    let unlocked: string[] = [];
    setProgress((prev) => {
      const next = { ...prev, tracedCount: prev.tracedCount + 1 };
      const hasTracer = prev.unlockedBadges.includes('tracer');
      if (!hasTracer && next.tracedCount >= 5) {
        next.unlockedBadges = [...prev.unlockedBadges, 'tracer'];
        unlocked = ['tracer'];
      }
      saveProgress(next);
      return next;
    });
    if (unlocked.length > 0) showUnlocked(unlocked);
  }, [showUnlocked]);

  const incrementPdfExport = useCallback(() => {
    let unlocked: string[] = [];
    setProgress((prev) => {
      const next = { ...prev, pdfsExported: prev.pdfsExported + 1 };
      const hasPdf = prev.unlockedBadges.includes('pdf_pro');
      if (!hasPdf && next.pdfsExported >= 1) {
        next.unlockedBadges = [...prev.unlockedBadges, 'pdf_pro'];
        unlocked = ['pdf_pro'];
      }
      saveProgress(next);
      return next;
    });
    if (unlocked.length > 0) showUnlocked(unlocked);
  }, [showUnlocked]);

  const claimDailyChest = useCallback((): boolean => {
    let claimed = false;
    setProgress((prev) => {
      const q = prev.dailyQuests;
      if (!q || q.chestClaimed) return prev;
      if (q.correctTotal < 8 || q.englishWords < 2 || q.visualGames < 2) return prev;
      claimed = true;
      const next: UserProgress = {
        ...prev,
        coins: prev.coins + 60,
        xp: prev.xp + 50,
        dailyQuests: { ...q, chestClaimed: true },
      };
      saveProgress(next);
      return next;
    });
    return claimed;
  }, []);

  const recordSpeedScore = useCallback((scoreVal: number): boolean => {
    let isNewRecord = false;
    setProgress((prev) => {
      if (scoreVal > (prev.bestSpeedScore ?? 0)) {
        isNewRecord = true;
        const next: UserProgress = { ...prev, bestSpeedScore: scoreVal };
        saveProgress(next);
        return next;
      }
      return prev;
    });
    return isNewRecord;
  }, []);

  const addCustomVoice = useCallback(
    (clip: CustomVoiceClip) => {
      updateProgress((prev) => ({
        ...prev,
        customVoices: [clip, ...(prev.customVoices ?? [])].slice(0, 3),
      }));
    },
    [updateProgress]
  );

  const deleteCustomVoice = useCallback(
    (clipId: string) => {
      updateProgress((prev) => ({
        ...prev,
        customVoices: (prev.customVoices ?? []).filter((v) => v.id !== clipId),
      }));
    },
    [updateProgress]
  );

  const importProgressData = useCallback(
    (data: Partial<UserProgress>) => {
      setProgress((prev) => {
        const merged: UserProgress = {
          ...DEFAULT_PROGRESS,
          ...prev,
          ...data,
          preferences: {
            ...DEFAULT_PROGRESS.preferences,
            ...prev.preferences,
            ...(data.preferences ?? {}),
          },
          topicStats: data.topicStats ?? prev.topicStats,
          topicLevels: data.topicLevels ?? prev.topicLevels,
          unlockedAvatars: Array.isArray(data.unlockedAvatars)
            ? data.unlockedAvatars
            : prev.unlockedAvatars,
          unlockedBadges: Array.isArray(data.unlockedBadges)
            ? data.unlockedBadges
            : prev.unlockedBadges,
          srsQueue: Array.isArray(data.srsQueue)
            ? data.srsQueue
            : prev.srsQueue ?? [],
          customVoices: Array.isArray(data.customVoices)
            ? data.customVoices
            : prev.customVoices,
        };
        saveProgress(merged);
        return merged;
      });
    },
    []
  );

  const resetAllProgress = useCallback(() => {
    setProgress((prev) => {
      const fresh: UserProgress = {
        ...DEFAULT_PROGRESS,
        preferences: prev.preferences,
      };
      saveProgress(fresh);
      return fresh;
    });
  }, []);

  const installApp = useCallback(async () => {
    if (!deferredPrompt) return 'unavailable';
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    return choice.outcome;
  }, [deferredPrompt]);

  const value: AppContextValue = {
    hydrated,
    progress,
    lang: progress.preferences.lang,
    digits: progress.preferences.digits,
    sound: progress.preferences.sound,
    ageGroup: progress.preferences.ageGroup,
    isOnline,
    swReady,
    canInstall: !!deferredPrompt && !isStandalone,
    isStandalone,
    isIos,
    installApp,
    updatePreferences,
    recordAnswer,
    recordSession,
    unlockAvatar,
    selectAvatar,
    unlockAllLevelsUpTo,
    relockLevels,
    claimDailyChest,
    recordSpeedScore,
    addCustomVoice,
    deleteCustomVoice,
    importProgressData,
    resolveMistake,
    clearMistakes,
    incrementTraced,
    incrementPdfExport,
    resetAllProgress,
    activeBadgeToast,
    dismissBadgeToast: () => setActiveBadgeToast(null),
    focusMode,
    setFocusMode,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
