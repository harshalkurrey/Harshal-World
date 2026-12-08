import { useCallback, useEffect, useRef, useState } from 'react';
import { ACHIEVEMENTS_LIST, THEMES } from '../data/arcadeData';
import { SFX, setAudioConfig } from '../utils/audio';
import { spawnConfetti } from '../utils/emoji';
import {
  canClaimDailyReward,
  DEFAULT_BEST_SCORES,
  getRank,
  loadSavedState,
  persistState,
} from '../utils/storage';

export function useArcadeState() {
  const [state, setState] = useState(() => loadSavedState());
  const stateRef = useRef(state);
  const [notifications, setNotifications] = useState([]);
  const [achievementToasts, setAchievementToasts] = useState([]);

  // Track already-announced achievements outside setState updaters so React StrictMode never fires duplicates
  const announcedAchRef = useRef(
    new Set(Array.isArray(state.achievements) ? state.achievements : [])
  );
  const timersRef = useRef(new Set());

  const scheduleTimer = useCallback((fn, delay) => {
    const t = setTimeout(() => {
      timersRef.current.delete(t);
      fn();
    }, delay);
    timersRef.current.add(t);
    return t;
  }, []);

  useEffect(() => {
    const activeTimers = timersRef.current;
    return () => {
      for (const t of activeTimers) clearTimeout(t);
      activeTimers.clear();
    };
  }, []);

  // Sync audio & body theme class whenever state changes
  useEffect(() => {
    stateRef.current = state;
    setAudioConfig({ soundOn: state.soundOn, volume: state.volume });
    persistState(state);
  }, [state]);

  useEffect(() => {
    const theme = THEMES[state.theme] ? state.theme : 'default';
    document.body.classList.remove('theme-sea', 'theme-sunset', 'theme-pixel');
    if (theme !== 'default') {
      document.body.classList.add(`theme-${theme}`);
    }
  }, [state.theme]);

  const dismissNotification = useCallback(
    (id) => {
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, hiding: true } : n)));
      scheduleTimer(() => {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
      }, 320);
    },
    [scheduleTimer]
  );

  const dismissAchievementToast = useCallback(
    (id) => {
      setAchievementToasts((prev) => prev.map((t) => (t.id === id ? { ...t, hiding: true } : t)));
      scheduleTimer(() => {
        setAchievementToasts((prev) => prev.filter((t) => t.id !== id));
      }, 360);
    },
    [scheduleTimer]
  );

  const clearAllToasts = useCallback(() => {
    setNotifications([]);
    setAchievementToasts([]);
  }, []);

  const showToast = useCallback(
    (message, type = 'info') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setNotifications((prev) => {
        if (prev.some((n) => !n.hiding && n.message === message)) return prev;
        return [...prev.slice(-1), { id, message, type, hiding: false }];
      });
      scheduleTimer(() => dismissNotification(id), 3200);
    },
    [dismissNotification, scheduleTimer]
  );

  const showAchievementPopup = useCallback(
    (ach) => {
      SFX.levelUp();
      spawnConfetti();
      const id = `${ach.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setAchievementToasts((prev) => {
        if (prev.some((t) => t.achId === ach.id)) return prev;
        return [...prev.slice(-1), { id, achId: ach.id, ...ach, hiding: false }];
      });
      scheduleTimer(() => dismissAchievementToast(id), 3400);
    },
    [dismissAchievementToast, scheduleTimer]
  );

  // Safely announce newly unlocked achievements once outside React state updaters
  useEffect(() => {
    const unlocked = Array.isArray(state.achievements) ? state.achievements : [];
    for (const achId of unlocked) {
      if (!announcedAchRef.current.has(achId)) {
        announcedAchRef.current.add(achId);
        const ach = ACHIEVEMENTS_LIST.find((a) => a.id === achId);
        if (ach) showAchievementPopup(ach);
      }
    }
  }, [state.achievements, showAchievementPopup]);

  // Pure achievement evaluator safe for StrictMode double-calls
  const computeUnlockedAchievements = useCallback((draft) => {
    const unlocked = Array.isArray(draft.achievements) ? [...draft.achievements] : [];
    for (const ach of ACHIEVEMENTS_LIST) {
      if (unlocked.includes(ach.id)) continue;
      let hit = false;
      if (ach.id === 'arcade_rookie' && draft.gamesPlayed >= 10) hit = true;
      if (ach.id === 'combo_king' && draft.bestCombo >= 15) hit = true;
      if (ach.id === 'space_commander' && (draft.bestScores?.space || 0) >= 500) hit = true;
      if (ach.id === 'legendary_gamer' && getRank(draft.xp).name === 'LEGEND') hit = true;
      if (hit) unlocked.push(ach.id);
    }
    return unlocked;
  }, []);

  const updateNameAndAvatar = useCallback((name, avatar) => {
    setState((prev) => ({ ...prev, name, avatar }));
  }, []);

  const updatePlayerName = useCallback((name) => {
    setState((prev) => ({ ...prev, name }));
  }, []);

  const updateLevel = useCallback((level) => {
    setState((prev) => ({ ...prev, level }));
  }, []);

  const cycleTheme = useCallback(() => {
    setState((prev) => {
      const curr = THEMES[prev.theme] ? prev.theme : 'default';
      return { ...prev, theme: THEMES[curr].next };
    });
    SFX.click();
  }, []);

  const toggleSound = useCallback(() => {
    setState((prev) => ({ ...prev, soundOn: !prev.soundOn }));
  }, []);

  const updateVolume = useCallback((volume) => {
    setState((prev) => ({ ...prev, volume }));
  }, []);

  const updateEmojiAvatar = useCallback((emojiAvatar) => {
    setState((prev) => ({ ...prev, emojiAvatar }));
    SFX.click();
  }, []);

  const recordGameStarted = useCallback(() => {
    setState((prev) => {
      const next = { ...prev, gamesPlayed: prev.gamesPlayed + 1 };
      next.achievements = computeUnlockedAchievements(next);
      return next;
    });
  }, [computeUnlockedAchievements]);

  const recordBestCombo = useCallback(
    (comboCount) => {
      if (comboCount <= stateRef.current.bestCombo) return;
      setState((prev) => {
        if (comboCount <= prev.bestCombo) return prev;
        const next = { ...prev, bestCombo: comboCount };
        next.achievements = computeUnlockedAchievements(next);
        return next;
      });
    },
    [computeUnlockedAchievements]
  );

  const recordGameResult = useCallback(
    ({ game, score, xpGained, highScoreOverride }) => {
      const prevRank = getRank(stateRef.current.xp);
      let rankedUpTo = null;
      setState((prev) => {
        const prevBest = prev.bestScores?.[game] || 0;
        const bestVal =
          highScoreOverride !== undefined ? Math.max(prevBest, highScoreOverride) : Math.max(prevBest, score);
        const nextBestScores = { ...DEFAULT_BEST_SCORES, ...prev.bestScores, [game]: bestVal };
        const nextLeaderboard = [
          ...prev.leaderboard,
          { game, name: prev.name, score, date: Date.now() },
        ]
          .sort((a, b) => b.score - a.score)
          .slice(0, 20);
        const nextXp = prev.xp + xpGained;
        const nextRank = getRank(nextXp);
        if (nextRank.name !== prevRank.name) {
          rankedUpTo = nextRank.name;
        }
        const next = {
          ...prev,
          xp: nextXp,
          totalScore: prev.totalScore + score,
          bestScores: nextBestScores,
          leaderboard: nextLeaderboard,
        };
        next.achievements = computeUnlockedAchievements(next);
        return next;
      });
      return rankedUpTo;
    },
    [computeUnlockedAchievements]
  );

  const claimDailyReward = useCallback(() => {
    if (!canClaimDailyReward(stateRef.current.dailyChallenge)) {
      showToast('❌ Complete the task first!', 'error');
      return;
    }
    setState((prev) => ({
      ...prev,
      coins: prev.coins + 50,
      dailyChallenge: {
        lastCompleted: new Date().toDateString(),
        progress: 0,
        claimed: true,
      },
    }));
    showToast('🎉 Daily Reward Claimed! +50 Coins', 'success');
  }, [showToast]);

  const resetProgress = useCallback(() => {
    announcedAchRef.current.clear();
    clearAllToasts();
    setState((prev) => ({
      ...prev,
      xp: 0,
      gamesPlayed: 0,
      bestCombo: 0,
      totalScore: 0,
      bestScores: { ...DEFAULT_BEST_SCORES },
      leaderboard: [],
      achievements: [],
    }));
    SFX.hit();
    showToast('✅ All progress has been reset.', 'success');
  }, [clearAllToasts, showToast]);

  return {
    state,
    stateRef,
    notifications,
    achievementToasts,
    dismissNotification,
    dismissAchievementToast,
    clearAllToasts,
    showToast,
    updateNameAndAvatar,
    updatePlayerName,
    updateLevel,
    cycleTheme,
    toggleSound,
    updateVolume,
    updateEmojiAvatar,
    recordGameStarted,
    recordBestCombo,
    recordGameResult,
    claimDailyReward,
    resetProgress,
  };
}
