import { DEFAULT_RULES } from './constants.ts';
import type { GameStats, SavedPreferences } from './types.ts';

const STATS_KEY = 'muhle_stats_v1';
const PREFS_KEY = 'muhle_prefs_v1';

export const DEFAULT_STATS: GameStats = {
  winsLight: 0,
  winsDark: 0,
  draws: 0,
  aiWins: 0,
  playerWins: 0,
  currentStreak: 0,
  bestStreak: 0,
  millsFormed: 0,
  doubleMills: 0,
  gamesPlayed: 0,
};

export const DEFAULT_PREFS: SavedPreferences = {
  mode: 'pvai',
  humanSide: 'light',
  difficulty: 'club',
  woodTheme: 'maple-walnut',
  soundEnabled: true,
  showCoordinates: false,
  showValidTargets: true,
  language: 'en',
  rules: { ...DEFAULT_RULES },
};

export function loadStats(): GameStats {
  try {
    const raw = window.localStorage.getItem(STATS_KEY);
    if (!raw) return { ...DEFAULT_STATS };
    const parsed = JSON.parse(raw) as Partial<GameStats>;
    return { ...DEFAULT_STATS, ...parsed };
  } catch {
    return { ...DEFAULT_STATS };
  }
}

export function saveStats(stats: GameStats): void {
  try {
    window.localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPreferences(): SavedPreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS, rules: { ...DEFAULT_RULES } };
    const parsed = JSON.parse(raw) as Partial<SavedPreferences>;
    return {
      ...DEFAULT_PREFS,
      ...parsed,
      rules: { ...DEFAULT_RULES, ...(parsed.rules ?? {}) },
    };
  } catch {
    return { ...DEFAULT_PREFS, rules: { ...DEFAULT_RULES } };
  }
}

export function savePreferences(prefs: SavedPreferences): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}
