export type Player = 'light' | 'dark';

export type CellValue = Player | null;

export type GameMode = 'pvai' | 'pvp' | 'aivai';

export type GameVariant = 'classic9' | 'lasker10' | 'morabaraba12';

export type Difficulty = 'novice' | 'club' | 'master';

export type Phase = 'placing' | 'moving' | 'flying' | 'capturing' | 'gameover';

export type WoodThemeId = 'maple-walnut' | 'walnut-maple' | 'birch-cherry';

export type Language = 'en' | 'de' | 'fr';

export type CameraPresetId = 'perspective' | 'topdown' | 'low' | 'side';

export type MoveActionType = 'place' | 'move' | 'fly' | 'capture';

export interface RuleConfig {
  variant: GameVariant;
  allowFlying: boolean;
  allowCaptureFromMillWhenAllInMill: boolean;
  enableThreefoldRepetition: boolean;
  enableFiftyMoveDraw: boolean;
}

export interface GameMove {
  type: MoveActionType;
  player: Player;
  from: number | null;
  to: number;
  formedMill?: boolean;
  millCount?: number;
  isDoubleMill?: boolean;
}

export interface MoveRecord {
  index: number;
  player: Player;
  notation: string;
  action: MoveActionType;
  from: number | null;
  to: number;
  captured: number | null;
  millLines: number[][];
  isDoubleMill: boolean;
}

export interface GameState {
  board: CellValue[]; // length 24
  turn: Player;
  unplaced: Record<Player, number>;
  capturedCount: Record<Player, number>; // opponent pieces removed by player
  onBoard: Record<Player, number>;
  pendingCapture: boolean;
  lastMillLines: number[][];
  lastMoveFrom: number | null;
  lastMoveTo: number | null;
  lastCapturedNode: number | null;
  halfMoveClock: number; // plies without mill/capture (for 50-move draw)
  positionCounts: Record<string, number>;
  winner: Player | null;
  drawReason: 'repetition' | 'fifty-move' | null;
  winReason: 'less-than-three' | 'no-moves' | null;
  rules: RuleConfig;
  moveHistory: MoveRecord[];
  activeMillCount: Record<Player, number>;
}

export type HintReasonKey =
  | 'only-capture'
  | 'capture'
  | 'double-mill'
  | 'mill'
  | 'block'
  | 'fly'
  | 'place'
  | 'move';

export interface HintSuggestion {
  move: GameMove;
  notation: string;
  reason: string;
  reasonKey: HintReasonKey;
  fromLabel?: string;
  toLabel?: string;
}

export interface GameStats {
  winsLight: number;
  winsDark: number;
  draws: number;
  aiWins: number;
  playerWins: number;
  currentStreak: number;
  bestStreak: number;
  millsFormed: number;
  doubleMills: number;
  gamesPlayed: number;
}

export interface SavedPreferences {
  mode: GameMode;
  humanSide: Player;
  difficulty: Difficulty;
  woodTheme: WoodThemeId;
  soundEnabled: boolean;
  showCoordinates: boolean;
  showValidTargets: boolean;
  language: Language;
  rules: RuleConfig;
}

export interface SavedGameData {
  version: 1;
  savedAt: number;
  gameState: GameState;
  undoStack: GameState[];
  redoStack: GameState[];
  mode: GameMode;
  humanSide: Player;
  difficulty: Difficulty;
  elapsedLightMs: number;
  elapsedDarkMs: number;
  snowWhiteMood: SnowWhiteMood;
  snowWhiteMessages: SnowWhiteMessage[];
}

export type AiEventKind = 'root' | 'mill' | 'capture' | 'cutoff' | 'best' | 'explore';
export type CalcViewMode = 'step' | 'all';

export interface AiCalcStepSummary {
  index: number;
  kind: AiEventKind;
  notation: string;
  score: number;
  depth: number;
  timeMs: number;
}

export interface AiCalcEvent {
  timeMs: number;
  depth: number;
  kind: AiEventKind;
  player: Player;
  from: number | null;
  to: number;
  parentTo: number | null;
  parentDepth: number;
  score: number;
  notation: string;
}

export interface AiTimelineBin {
  dominantKind: AiEventKind;
  density: number; // 0..1 normalized
}

export interface AiSearchTrace {
  id: number;
  moveNumber: number;
  player: Player;
  difficulty: Difficulty;
  totalMs: number;
  totalNodes: number;
  maxDepthReached: number;
  chosenNotation: string;
  chosenScore: number;
  events: AiCalcEvent[];
  timelineBins: AiTimelineBin[];
}

export interface AiTraceSummary {
  id: number;
  moveNumber: number;
  player: Player;
  difficulty: Difficulty;
  totalMs: number;
  totalNodes: number;
  maxDepthReached: number;
  chosenNotation: string;
  chosenScore: number;
  eventCount: number;
  timelineBins: AiTimelineBin[];
}

export type RankReasonKey =
  | 'win-now'
  | 'only-capture'
  | 'capture'
  | 'double-mill'
  | 'mill'
  | 'block-mill'
  | 'fork-threat'
  | 'hub'
  | 'trap'
  | 'mobility'
  | 'safe-move';

export interface MoveEvalBreakdown {
  material: number;
  closedMills: number;
  twoPiece: number;
  forkThreat: number;
  doubleMills: number;
  mobility: number;
  blocked: number;
  position: number;
  pendingCapture: number;
  total: number;
}

export interface RankedMove {
  rank: number; // 1 = best
  move: GameMove;
  notation: string;
  score: number;
  deltaFromBest: number; // score - bestScore (<= 0)
  norm: number; // 0..1 normalized score (1 = red best, 0 = violet worst)
  colorHex: string;
  reasonKey: RankReasonKey;
  materialDelta: number;
  millsFormed: number;
  blockedOppMill: boolean;
  twoPieceThreats: number;
  hubWeight: number;
  mobilityDelta: number;
  pvLine: string[]; // predicted best line starting with this move
  breakdown: MoveEvalBreakdown; // exact leaf score term contributions
}

export interface MoveRankSummary {
  player: Player;
  isSnowWhiteTeam: boolean;
  difficulty: Difficulty;
  depthSearched: number;
  moveCount: number;
  minScore: number;
  maxScore: number;
  moves: RankedMove[]; // sorted best -> worst
}

export type DwarfId =
  | 'doc'
  | 'grumpy'
  | 'happy'
  | 'sleepy'
  | 'bashful'
  | 'sneezy'
  | 'dopey';

export type SnowWhiteMood =
  | 'welcome'
  | 'thinking'
  | 'placing'
  | 'moving'
  | 'throwing'
  | 'mill'
  | 'capture'
  | 'surprised'
  | 'desperate'
  | 'win'
  | 'lose'
  | 'draw';

export type DwarfSituation =
  | 'advantage'
  | 'action'
  | 'pressure'
  | 'giant'
  | 'woodland'
  | 'endgame';

export type SnowWhiteMessageKey =
  | 'welcome'
  | 'thinking'
  | 'place'
  | 'move'
  | 'throw'
  | 'mill'
  | 'doubleMill'
  | 'capture'
  | 'playerMill'
  | 'playerCapture'
  | 'grumpyAnger'
  | 'desperation'
  | 'flyingStart'
  | 'takingLead'
  | 'millBlocked'
  | 'nearlyTrapped'
  | 'giantSteps'
  | 'dwarfRemark'
  | 'win'
  | 'lose'
  | 'draw';

export interface SnowWhiteMessage {
  id: number;
  moveNumber: number;
  mood: SnowWhiteMood;
  key: SnowWhiteMessageKey;
  dwarfId?: DwarfId;
  notation?: string;
  /** Which color Snow White plays for this message ('dark' by default, 'light' when she opens as White). */
  snowWhiteSide?: Player;
  /** Per-event round-robin index so consecutive occurrences of the same event always alternate. */
  variantIndex?: number;
  /** Speaker identity ('snow-white' by default, or a DwarfId when a dwarf speaks). */
  speaker?: 'snow-white' | DwarfId;
  /** Match situation category for dwarf spoken lines. */
  dwarfSituation?: DwarfSituation;
  /** True when a dwarf is directly answering Snow White's piece-setting direction. */
  directionReply?: boolean;
}

export interface HudSnapshot {
  board: CellValue[];
  turn: Player;
  phase: Phase;
  turnPhaseLight: Phase;
  turnPhaseDark: Phase;
  unplacedLight: number;
  unplacedDark: number;
  onBoardLight: number;
  onBoardDark: number;
  capturedByLight: number;
  capturedByDark: number;
  pendingCapture: boolean;
  winner: Player | null;
  drawReason: 'repetition' | 'fifty-move' | null;
  winReason: 'less-than-three' | 'no-moves' | null;
  selectedNode: number | null;
  validTargets: number[];
  capturableNodes: number[];
  activeMillLines: number[][];
  lastMoveNotation: string | null;
  lastMoveIsDoubleMill: boolean;
  moveHistory: MoveRecord[];
  canUndo: boolean;
  canRedo: boolean;
  aiThinking: boolean;
  hint: HintSuggestion | null;
  mode: GameMode;
  humanSide: Player;
  difficulty: Difficulty;
  woodTheme: WoodThemeId;
  cameraPreset: CameraPresetId;
  soundEnabled: boolean;
  showCoordinates: boolean;
  showValidTargets: boolean;
  showCalcLines: boolean;
  showMoveRank: boolean;
  moveRankSummary: MoveRankSummary | null;
  showCharacters: boolean;
  showForest: boolean;
  showBoardAnimations: boolean;
  showNatureAnimations: boolean;
  snowWhiteMood: SnowWhiteMood;
  snowWhiteMessages: SnowWhiteMessage[];
  calcTraceCount: number;
  calcTraceIndex: number; // active trace index inside engine's trace list (-1 if none)
  calcTrace: AiTraceSummary | null;
  calcCursorMs: number;
  calcVisibleCount: number;
  calcPlaying: boolean;
  calcSpeed: number;
  calcViewMode: CalcViewMode;
  calcStepIndex: number;
  calcStepCount: number;
  calcStepKinds: AiEventKind[];
  calcActiveStep: AiCalcStepSummary | null;
  calcCurrentBestNotation: string | null;
  calcCurrentBestScore: number | null;
  calcEventsForFallback: AiCalcEvent[] | null;
  calcStepsForFallback: AiCalcEvent[] | null;
  language: Language;
  rules: RuleConfig;
  stats: GameStats;
  webglError: string | null;
  isMobileProfile: boolean;
  statusLine: string;
  halfMoveClock: number;
  positionRepeatMax: number;
  /** Elapsed playing time (ms) for Light/White — display chronometer only, never triggers a timeout. */
  elapsedLightMs: number;
  /** Elapsed playing time (ms) for Dark/Black — display chronometer only, never triggers a timeout. */
  elapsedDarkMs: number;
  hasSavedGame: boolean;
  savedGameAt: number | null;
}
