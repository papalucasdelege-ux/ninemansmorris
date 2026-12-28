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
  showCoordinates: true,
  showValidTargets: true,
  language: 'en',
  rules: { ...DEFAULT_RULES },
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function safeCount(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1_000_000
    ? Math.floor(value)
    : fallback;
}

function safeBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function safeEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

const VALID_MODES = ['pvai', 'pvp', 'aivai'] as const;
const VALID_PLAYERS = ['light', 'dark'] as const;
const VALID_DIFFICULTIES = ['novice', 'club', 'master'] as const;
const VALID_THEMES = ['maple-walnut', 'walnut-maple', 'birch-cherry'] as const;
const VALID_LANGUAGES = ['en', 'de', 'fr'] as const;
const VALID_VARIANTS = ['classic9', 'lasker10', 'morabaraba12'] as const;

export function loadStats(): GameStats {
  try {
    const raw = window.localStorage.getItem(STATS_KEY);
    if (!raw) return { ...DEFAULT_STATS };
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return { ...DEFAULT_STATS };
    return {
      winsLight: safeCount(parsed.winsLight, DEFAULT_STATS.winsLight),
      winsDark: safeCount(parsed.winsDark, DEFAULT_STATS.winsDark),
      draws: safeCount(parsed.draws, DEFAULT_STATS.draws),
      aiWins: safeCount(parsed.aiWins, DEFAULT_STATS.aiWins),
      playerWins: safeCount(parsed.playerWins, DEFAULT_STATS.playerWins),
      currentStreak: safeCount(parsed.currentStreak, DEFAULT_STATS.currentStreak),
      bestStreak: safeCount(parsed.bestStreak, DEFAULT_STATS.bestStreak),
      millsFormed: safeCount(parsed.millsFormed, DEFAULT_STATS.millsFormed),
      doubleMills: safeCount(parsed.doubleMills, DEFAULT_STATS.doubleMills),
      gamesPlayed: safeCount(parsed.gamesPlayed, DEFAULT_STATS.gamesPlayed),
    };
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
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return { ...DEFAULT_PREFS, rules: { ...DEFAULT_RULES } };
    const rawRules = isPlainObject(parsed.rules) ? parsed.rules : {};
    return {
      mode: safeEnum(parsed.mode, VALID_MODES, DEFAULT_PREFS.mode),
      humanSide: safeEnum(parsed.humanSide, VALID_PLAYERS, DEFAULT_PREFS.humanSide),
      difficulty: safeEnum(parsed.difficulty, VALID_DIFFICULTIES, DEFAULT_PREFS.difficulty),
      woodTheme: safeEnum(parsed.woodTheme, VALID_THEMES, DEFAULT_PREFS.woodTheme),
      soundEnabled: safeBool(parsed.soundEnabled, DEFAULT_PREFS.soundEnabled),
      showCoordinates: safeBool(parsed.showCoordinates, DEFAULT_PREFS.showCoordinates),
      showValidTargets: safeBool(parsed.showValidTargets, DEFAULT_PREFS.showValidTargets),
      language: safeEnum(parsed.language, VALID_LANGUAGES, DEFAULT_PREFS.language),
      rules: {
        variant: safeEnum(rawRules.variant, VALID_VARIANTS, DEFAULT_RULES.variant),
        allowFlying: safeBool(rawRules.allowFlying, DEFAULT_RULES.allowFlying),
        allowCaptureFromMillWhenAllInMill: safeBool(
          rawRules.allowCaptureFromMillWhenAllInMill,
          DEFAULT_RULES.allowCaptureFromMillWhenAllInMill
        ),
        enableThreefoldRepetition: safeBool(
          rawRules.enableThreefoldRepetition,
          DEFAULT_RULES.enableThreefoldRepetition
        ),
        enableFiftyMoveDraw: safeBool(
          rawRules.enableFiftyMoveDraw,
          DEFAULT_RULES.enableFiftyMoveDraw
        ),
      },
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
