import { DEFAULT_RULES, NODE_COUNT, VARIANT_INFO } from './constants.ts';
import type {
  CellValue,
  GameState,
  GameStats,
  MoveActionType,
  MoveRecord,
  Player,
  RuleConfig,
  SavedGameData,
  SavedPreferences,
  SnowWhiteMessage,
  SnowWhiteMood,
} from './types.ts';

const STATS_KEY = 'muhle_stats_v1';
const PREFS_KEY = 'muhle_prefs_v1';
const SAVED_GAME_KEY = 'muhle_saved_game_v1';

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

function safeNonNegNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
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
const VALID_ACTIONS: readonly MoveActionType[] = ['place', 'move', 'fly', 'capture'] as const;
const VALID_DRAW_REASONS = ['repetition', 'fifty-move'] as const;
const VALID_WIN_REASONS = ['less-than-three', 'no-moves'] as const;
const VALID_MOODS: readonly SnowWhiteMood[] = [
  'welcome',
  'thinking',
  'placing',
  'moving',
  'throwing',
  'mill',
  'capture',
  'surprised',
  'desperate',
  'win',
  'lose',
  'draw',
] as const;

function sanitizeRules(raw: unknown): RuleConfig {
  const obj = isPlainObject(raw) ? raw : {};
  return {
    variant: safeEnum(obj.variant, VALID_VARIANTS, DEFAULT_RULES.variant),
    allowFlying: safeBool(obj.allowFlying, DEFAULT_RULES.allowFlying),
    allowCaptureFromMillWhenAllInMill: safeBool(
      obj.allowCaptureFromMillWhenAllInMill,
      DEFAULT_RULES.allowCaptureFromMillWhenAllInMill
    ),
    enableThreefoldRepetition: safeBool(
      obj.enableThreefoldRepetition,
      DEFAULT_RULES.enableThreefoldRepetition
    ),
    enableFiftyMoveDraw: safeBool(obj.enableFiftyMoveDraw, DEFAULT_RULES.enableFiftyMoveDraw),
  };
}

function safeNodeIndex(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < NODE_COUNT
    ? value
    : null;
}

function sanitizeMoveRecord(raw: unknown, fallbackIdx: number): MoveRecord | null {
  if (!isPlainObject(raw)) return null;
  const player = safeEnum(raw.player, VALID_PLAYERS, 'light');
  const action = safeEnum(raw.action, VALID_ACTIONS, 'place');
  const to = safeNodeIndex(raw.to);
  if (to === null) return null;
  const millLines: number[][] = Array.isArray(raw.millLines)
    ? raw.millLines
        .filter((line): line is number[] =>
          Array.isArray(line) &&
          line.length === 3 &&
          line.every((n) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < NODE_COUNT)
        )
        .map((line) => [...line])
    : [];
  return {
    index: safeCount(raw.index, fallbackIdx),
    player,
    notation: typeof raw.notation === 'string' ? raw.notation.slice(0, 48) : '',
    action,
    from: safeNodeIndex(raw.from),
    to,
    captured: safeNodeIndex(raw.captured),
    millLines,
    isDoubleMill: safeBool(raw.isDoubleMill, false),
  };
}

function sanitizeGameState(raw: unknown): GameState | null {
  if (!isPlainObject(raw)) return null;
  if (!Array.isArray(raw.board) || raw.board.length !== NODE_COUNT) return null;

  const board: CellValue[] = [];
  let countLight = 0;
  let countDark = 0;
  for (let i = 0; i < NODE_COUNT; i++) {
    const cell = raw.board[i];
    if (cell === 'light') {
      board.push('light');
      countLight++;
    } else if (cell === 'dark') {
      board.push('dark');
      countDark++;
    } else if (cell === null) {
      board.push(null);
    } else {
      return null;
    }
  }

  const rules = sanitizeRules(raw.rules);
  const maxPieces = VARIANT_INFO[rules.variant].pieces;
  const rawUnplaced = isPlainObject(raw.unplaced) ? raw.unplaced : {};
  const rawCaptured = isPlainObject(raw.capturedCount) ? raw.capturedCount : {};
  const rawActiveMills = isPlainObject(raw.activeMillCount) ? raw.activeMillCount : {};

  const unplacedLight = Math.min(maxPieces, safeCount(rawUnplaced.light, 0));
  const unplacedDark = Math.min(maxPieces, safeCount(rawUnplaced.dark, 0));
  // Ensure piece counts stay valid for the variant
  if (countLight + unplacedLight > maxPieces || countDark + unplacedDark > maxPieces) {
    return null;
  }

  const capturedByLight = Math.min(maxPieces, safeCount(rawCaptured.light, maxPieces - countDark - unplacedDark));
  const capturedByDark = Math.min(maxPieces, safeCount(rawCaptured.dark, maxPieces - countLight - unplacedLight));

  const lastMillLines: number[][] = Array.isArray(raw.lastMillLines)
    ? raw.lastMillLines
        .filter((line): line is number[] =>
          Array.isArray(line) &&
          line.length === 3 &&
          line.every((n) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < NODE_COUNT)
        )
        .map((line) => [...line])
    : [];

  const positionCounts: Record<string, number> = {};
  if (isPlainObject(raw.positionCounts)) {
    for (const [k, v] of Object.entries(raw.positionCounts)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 1) {
        positionCounts[k] = Math.floor(v);
      }
    }
  }

  const moveHistory: MoveRecord[] = Array.isArray(raw.moveHistory)
    ? raw.moveHistory
        .map((rec, i) => sanitizeMoveRecord(rec, i + 1))
        .filter((rec): rec is MoveRecord => rec !== null)
    : [];

  const winner: Player | null =
    raw.winner === 'light' || raw.winner === 'dark' ? raw.winner : null;
  const drawReason =
    raw.drawReason === 'repetition' || raw.drawReason === 'fifty-move'
      ? safeEnum(raw.drawReason, VALID_DRAW_REASONS, 'repetition')
      : null;
  const winReason =
    raw.winReason === 'less-than-three' || raw.winReason === 'no-moves'
      ? safeEnum(raw.winReason, VALID_WIN_REASONS, 'less-than-three')
      : null;

  return {
    board,
    turn: safeEnum(raw.turn, VALID_PLAYERS, 'light'),
    unplaced: { light: unplacedLight, dark: unplacedDark },
    capturedCount: { light: capturedByLight, dark: capturedByDark },
    onBoard: { light: countLight, dark: countDark },
    pendingCapture: safeBool(raw.pendingCapture, false),
    lastMillLines,
    lastMoveFrom: safeNodeIndex(raw.lastMoveFrom),
    lastMoveTo: safeNodeIndex(raw.lastMoveTo),
    lastCapturedNode: safeNodeIndex(raw.lastCapturedNode),
    halfMoveClock: safeCount(raw.halfMoveClock, 0),
    positionCounts,
    winner,
    drawReason,
    winReason,
    rules,
    moveHistory,
    activeMillCount: {
      light: safeCount(rawActiveMills.light, 0),
      dark: safeCount(rawActiveMills.dark, 0),
    },
  };
}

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
    return {
      mode: safeEnum(parsed.mode, VALID_MODES, DEFAULT_PREFS.mode),
      humanSide: safeEnum(parsed.humanSide, VALID_PLAYERS, DEFAULT_PREFS.humanSide),
      difficulty: safeEnum(parsed.difficulty, VALID_DIFFICULTIES, DEFAULT_PREFS.difficulty),
      woodTheme: safeEnum(parsed.woodTheme, VALID_THEMES, DEFAULT_PREFS.woodTheme),
      soundEnabled: safeBool(parsed.soundEnabled, DEFAULT_PREFS.soundEnabled),
      showCoordinates: safeBool(parsed.showCoordinates, DEFAULT_PREFS.showCoordinates),
      showValidTargets: safeBool(parsed.showValidTargets, DEFAULT_PREFS.showValidTargets),
      language: safeEnum(parsed.language, VALID_LANGUAGES, DEFAULT_PREFS.language),
      rules: sanitizeRules(parsed.rules),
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

export function saveGameToStorage(data: SavedGameData): boolean {
  try {
    // Keep undo/redo history bounded so localStorage stays compact and fast
    const trimmed: SavedGameData = {
      ...data,
      undoStack: data.undoStack.slice(-80),
      redoStack: data.redoStack.slice(-40),
      snowWhiteMessages: data.snowWhiteMessages.slice(-36),
    };
    window.localStorage.setItem(SAVED_GAME_KEY, JSON.stringify(trimmed));
    return true;
  } catch {
    // Retry without undo/redo history if storage quota is tight
    try {
      const minimal: SavedGameData = {
        ...data,
        undoStack: [],
        redoStack: [],
        snowWhiteMessages: data.snowWhiteMessages.slice(-12),
      };
      window.localStorage.setItem(SAVED_GAME_KEY, JSON.stringify(minimal));
      return true;
    } catch {
      return false;
    }
  }
}

export function loadGameFromStorage(): SavedGameData | null {
  try {
    const raw = window.localStorage.getItem(SAVED_GAME_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return null;
    const gameState = sanitizeGameState(parsed.gameState);
    if (!gameState) return null;

    const undoStack: GameState[] = Array.isArray(parsed.undoStack)
      ? parsed.undoStack
          .map((item) => sanitizeGameState(item))
          .filter((item): item is GameState => item !== null)
      : [];
    const redoStack: GameState[] = Array.isArray(parsed.redoStack)
      ? parsed.redoStack
          .map((item) => sanitizeGameState(item))
          .filter((item): item is GameState => item !== null)
      : [];

    const snowWhiteMessages: SnowWhiteMessage[] = Array.isArray(parsed.snowWhiteMessages)
      ? parsed.snowWhiteMessages
          .filter((m): m is SnowWhiteMessage => isPlainObject(m) && typeof m.id === 'number' && typeof m.key === 'string')
          .slice(-36)
      : [];

    return {
      version: 1,
      savedAt: safeNonNegNumber(parsed.savedAt, Date.now()),
      gameState,
      undoStack,
      redoStack,
      mode: safeEnum(parsed.mode, VALID_MODES, DEFAULT_PREFS.mode),
      humanSide: safeEnum(parsed.humanSide, VALID_PLAYERS, DEFAULT_PREFS.humanSide),
      difficulty: safeEnum(parsed.difficulty, VALID_DIFFICULTIES, DEFAULT_PREFS.difficulty),
      elapsedLightMs: safeNonNegNumber(parsed.elapsedLightMs, 0),
      elapsedDarkMs: safeNonNegNumber(parsed.elapsedDarkMs, 0),
      snowWhiteMood: safeEnum(parsed.snowWhiteMood, VALID_MOODS, 'welcome'),
      snowWhiteMessages,
    };
  } catch {
    return null;
  }
}

export function getSavedGameTimestamp(): number | null {
  const loaded = loadGameFromStorage();
  return loaded ? loaded.savedAt : null;
}
