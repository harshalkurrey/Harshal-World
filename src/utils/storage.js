import { LEVELS_XP } from '../data/arcadeData.js';

export const STORAGE_KEY = 'hw_state';

export const DEFAULT_BEST_SCORES = {
  space: 0,
  flappy: 0,
  asteroid: 0,
  whack: 0,
  dino: 0,
  zombie: 0,
  snake: 0,
  cricket: 0,
  racing: 0,
  subway: 0,
};

export const DEFAULT_DAILY_CHALLENGE = {
  lastCompleted: null,
  progress: 0,
  claimed: false,
};

export function createInitialState() {
  return {
    name: '',
    avatar: '',
    level: 'beginner',
    xp: 0,
    gamesPlayed: 0,
    bestCombo: 0,
    totalScore: 0,
    soundOn: true,
    volume: 0.5,
    bestScores: { ...DEFAULT_BEST_SCORES },
    leaderboard: [],
    emojiAvatar: '🎮',
    theme: 'default',
    coins: 0,
    achievements: [],
    dailyChallenge: { ...DEFAULT_DAILY_CHALLENGE },
  };
}

export function loadSavedState() {
  const base = createInitialState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        Object.assign(base, parsed);
        base.bestScores = { ...DEFAULT_BEST_SCORES, ...(parsed.bestScores || {}) };
        base.dailyChallenge = { ...DEFAULT_DAILY_CHALLENGE, ...(parsed.dailyChallenge || {}) };
        if (!Array.isArray(base.achievements)) base.achievements = [];
        if (!Array.isArray(base.leaderboard)) base.leaderboard = [];
        if (typeof base.coins !== 'number' || Number.isNaN(base.coins)) base.coins = 0;
      }
    }
  } catch {
    // Fallback cleanly if localStorage is unavailable or malformed
  }

  const today = new Date().toDateString();
  if (base.dailyChallenge && base.dailyChallenge.lastCompleted !== today) {
    base.dailyChallenge.progress = 0;
    base.dailyChallenge.claimed = false;
  }
  return base;
}

export function persistState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy mode failures
  }
}

export function getRank(xp) {
  return LEVELS_XP.find((l) => xp >= l.min && xp < l.max) || LEVELS_XP[0];
}

export function getRankClass(name) {
  return (
    {
      ROOKIE: 'rank-rookie',
      PLAYER: 'rank-player',
      PRO: 'rank-pro',
      LEGEND: 'rank-legend',
    }[name] || 'rank-rookie'
  );
}

export function canClaimDailyReward(dailyChallenge) {
  const today = new Date().toDateString();
  return dailyChallenge?.lastCompleted !== today && !dailyChallenge?.claimed;
}
