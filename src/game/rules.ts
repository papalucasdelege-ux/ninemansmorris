import {
  ADJ_STANDARD,
  ADJ_WITH_DIAGONALS,
  ALL_MILLS_WITH_DIAGONALS,
  NODE_COUNT,
  NODE_LABELS,
  NODE_MILLS_STANDARD,
  NODE_MILLS_WITH_DIAGONALS,
  OPPONENT,
  STANDARD_MILLS,
  VARIANT_INFO,
} from './constants.ts';
import type {
  CellValue,
  GameMove,
  GameState,
  Phase,
  Player,
  RuleConfig,
} from './types.ts';

export function getAdjacency(rules: RuleConfig): ReadonlyArray<ReadonlyArray<number>> {
  return VARIANT_INFO[rules.variant].hasDiagonals ? ADJ_WITH_DIAGONALS : ADJ_STANDARD;
}

export function getAllMills(rules: RuleConfig): ReadonlyArray<[number, number, number]> {
  return VARIANT_INFO[rules.variant].hasDiagonals ? ALL_MILLS_WITH_DIAGONALS : STANDARD_MILLS;
}

export function getNodeMills(
  rules: RuleConfig
): ReadonlyArray<ReadonlyArray<ReadonlyArray<number>>> {
  return VARIANT_INFO[rules.variant].hasDiagonals
    ? NODE_MILLS_WITH_DIAGONALS
    : NODE_MILLS_STANDARD;
}

export function computePositionKey(
  board: CellValue[],
  turn: Player,
  unplacedLight: number,
  unplacedDark: number,
  pendingCapture: boolean
): string {
  let s = '';
  for (let i = 0; i < NODE_COUNT; i++) {
    const v = board[i];
    s += v === 'light' ? 'W' : v === 'dark' ? 'B' : '.';
  }
  return `${s}|${turn === 'light' ? 'W' : 'B'}|${unplacedLight}|${unplacedDark}|${
    pendingCapture ? 'C' : 'M'
  }`;
}

export function createInitialState(rules: RuleConfig): GameState {
  const pieces = VARIANT_INFO[rules.variant].pieces;
  const board: CellValue[] = Array(NODE_COUNT).fill(null);
  const startKey = computePositionKey(board, 'light', pieces, pieces, false);
  return {
    board,
    turn: 'light',
    unplaced: { light: pieces, dark: pieces },
    capturedCount: { light: 0, dark: 0 },
    onBoard: { light: 0, dark: 0 },
    pendingCapture: false,
    lastMillLines: [],
    lastMoveFrom: null,
    lastMoveTo: null,
    lastCapturedNode: null,
    halfMoveClock: 0,
    positionCounts: { [startKey]: 1 },
    winner: null,
    drawReason: null,
    winReason: null,
    rules: { ...rules },
    moveHistory: [],
    activeMillCount: { light: 0, dark: 0 },
  };
}

export function cloneGameState(state: GameState): GameState {
  return {
    ...state,
    board: [...state.board],
    unplaced: { ...state.unplaced },
    capturedCount: { ...state.capturedCount },
    onBoard: { ...state.onBoard },
    lastMillLines: state.lastMillLines.map((l) => [...l]),
    positionCounts: { ...state.positionCounts },
    rules: { ...state.rules },
    moveHistory: state.moveHistory.map((m) => ({
      ...m,
      millLines: m.millLines.map((l) => [...l]),
    })),
    activeMillCount: { ...state.activeMillCount },
  };
}

export function getPlayerPhase(state: GameState, player: Player): Phase {
  if (state.winner !== null || state.drawReason !== null) return 'gameover';
  if (state.turn === player && state.pendingCapture) return 'capturing';
  const unplaced = state.unplaced[player];
  const total = unplaced + state.onBoard[player];
  if (unplaced > 0) return 'placing';
  if (state.rules.allowFlying && total === 3) return 'flying';
  return 'moving';
}

export function getCurrentPhase(state: GameState): Phase {
  return getPlayerPhase(state, state.turn);
}

/**
 * Returns all mill triplets containing `node` that are completely occupied by `player`.
 */
export function getMillsFormedAt(
  board: CellValue[],
  node: number,
  player: Player,
  rules: RuleConfig
): number[][] {
  const candidates = getNodeMills(rules)[node];
  const formed: number[][] = [];
  for (const line of candidates) {
    if (board[line[0]] === player && board[line[1]] === player && board[line[2]] === player) {
      formed.push([line[0], line[1], line[2]]);
    }
  }
  return formed;
}

export function isNodeInMill(
  board: CellValue[],
  node: number,
  player: Player,
  rules: RuleConfig
): boolean {
  const candidates = getNodeMills(rules)[node];
  for (const line of candidates) {
    if (board[line[0]] === player && board[line[1]] === player && board[line[2]] === player) {
      return true;
    }
  }
  return false;
}

export function getAllActiveMillLines(board: CellValue[], rules: RuleConfig): number[][] {
  const mills = getAllMills(rules);
  const result: number[][] = [];
  for (const line of mills) {
    const p = board[line[0]];
    if (p !== null && board[line[1]] === p && board[line[2]] === p) {
      result.push([line[0], line[1], line[2]]);
    }
  }
  return result;
}

export function countActiveMills(board: CellValue[], player: Player, rules: RuleConfig): number {
  const mills = getAllMills(rules);
  let count = 0;
  for (const line of mills) {
    if (board[line[0]] === player && board[line[1]] === player && board[line[2]] === player) {
      count++;
    }
  }
  return count;
}

/**
 * Returns opponent nodes that can legally be captured by `capturingPlayer`.
 */
export function getCapturableNodes(
  board: CellValue[],
  capturingPlayer: Player,
  rules: RuleConfig
): number[] {
  const opp = OPPONENT[capturingPlayer];
  const allOpp: number[] = [];
  const nonMillOpp: number[] = [];
  for (let i = 0; i < NODE_COUNT; i++) {
    if (board[i] === opp) {
      allOpp.push(i);
      if (!isNodeInMill(board, i, opp, rules)) {
        nonMillOpp.push(i);
      }
    }
  }
  if (nonMillOpp.length > 0) return nonMillOpp;
  if (rules.allowCaptureFromMillWhenAllInMill) return allOpp;
  return [];
}

/**
 * Generates legal moves for the current player given the exact game state.
 */
export function getLegalMoves(state: GameState): GameMove[] {
  if (state.winner !== null || state.drawReason !== null) return [];

  const player = state.turn;
  const moves: GameMove[] = [];

  if (state.pendingCapture) {
    const targets = getCapturableNodes(state.board, player, state.rules);
    for (const t of targets) {
      moves.push({ type: 'capture', player, from: null, to: t });
    }
    return moves;
  }

  const unplaced = state.unplaced[player];
  const totalPieces = unplaced + state.onBoard[player];
  const canMoveDuringPlacing = VARIANT_INFO[state.rules.variant].canMoveDuringPlacing;
  const adj = getAdjacency(state.rules);

  // Placing moves
  if (unplaced > 0) {
    for (let i = 0; i < NODE_COUNT; i++) {
      if (state.board[i] === null) {
        moves.push({ type: 'place', player, from: null, to: i });
      }
    }
    // Lasker Morris allows sliding already-placed pieces even while holding unplaced men
    if (canMoveDuringPlacing && state.onBoard[player] > 0) {
      for (let from = 0; from < NODE_COUNT; from++) {
        if (state.board[from] !== player) continue;
        for (const to of adj[from]) {
          if (state.board[to] === null) {
            moves.push({ type: 'move', player, from, to });
          }
        }
      }
    }
    return moves;
  }

  // Flying moves (only when down to 3 total pieces and allowed)
  if (state.rules.allowFlying && totalPieces === 3) {
    for (let from = 0; from < NODE_COUNT; from++) {
      if (state.board[from] !== player) continue;
      for (let to = 0; to < NODE_COUNT; to++) {
        if (state.board[to] === null) {
          moves.push({ type: 'fly', player, from, to });
        }
      }
    }
    return moves;
  }

  // Standard adjacent slide moves
  for (let from = 0; from < NODE_COUNT; from++) {
    if (state.board[from] !== player) continue;
    for (const to of adj[from]) {
      if (state.board[to] === null) {
        moves.push({ type: 'move', player, from, to });
      }
    }
  }
  return moves;
}

export function getValidDestinationsFrom(state: GameState, from: number): number[] {
  if (state.winner !== null || state.drawReason !== null || state.pendingCapture) return [];
  if (state.board[from] !== state.turn) return [];

  const unplaced = state.unplaced[state.turn];
  const canMoveDuringPlacing = VARIANT_INFO[state.rules.variant].canMoveDuringPlacing;
  if (unplaced > 0 && !canMoveDuringPlacing) return [];

  const total = unplaced + state.onBoard[state.turn];
  if (state.rules.allowFlying && unplaced === 0 && total === 3) {
    const res: number[] = [];
    for (let i = 0; i < NODE_COUNT; i++) {
      if (state.board[i] === null) res.push(i);
    }
    return res;
  }

  const adj = getAdjacency(state.rules);
  const res: number[] = [];
  for (const to of adj[from]) {
    if (state.board[to] === null) res.push(to);
  }
  return res;
}

export function hasAnyLegalMove(
  board: CellValue[],
  player: Player,
  unplacedCount: number,
  onBoardCount: number,
  rules: RuleConfig
): boolean {
  if (unplacedCount > 0) {
    for (let i = 0; i < NODE_COUNT; i++) {
      if (board[i] === null) return true;
    }
    return false;
  }
  const total = unplacedCount + onBoardCount;
  if (total < 3) return false;
  if (rules.allowFlying && total === 3) {
    for (let i = 0; i < NODE_COUNT; i++) {
      if (board[i] === null) return true;
    }
    return false;
  }
  const adj = getAdjacency(rules);
  for (let from = 0; from < NODE_COUNT; from++) {
    if (board[from] !== player) continue;
    for (const to of adj[from]) {
      if (board[to] === null) return true;
    }
  }
  return false;
}

function finalizeTurnChecks(next: GameState): void {
  const active = next.turn;
  const totalActive = next.unplaced[active] + next.onBoard[active];

  if (next.unplaced[active] === 0 && totalActive < 3) {
    next.winner = OPPONENT[active];
    next.winReason = 'less-than-three';
    return;
  }

  if (!hasAnyLegalMove(next.board, active, next.unplaced[active], next.onBoard[active], next.rules)) {
    next.winner = OPPONENT[active];
    next.winReason = 'no-moves';
    return;
  }

  // Record repetition key only after a full turn (not mid-capture)
  const key = computePositionKey(
    next.board,
    next.turn,
    next.unplaced.light,
    next.unplaced.dark,
    next.pendingCapture
  );
  next.positionCounts[key] = (next.positionCounts[key] ?? 0) + 1;

  if (next.rules.enableThreefoldRepetition && next.positionCounts[key] >= 3) {
    next.drawReason = 'repetition';
    return;
  }

  // 50-move draw (100 half-moves or 50 full-moves? Standard Mühle: 50 half-moves without capture/mill)
  if (next.rules.enableFiftyMoveDraw && next.halfMoveClock >= 50) {
    next.drawReason = 'fifty-move';
  }
}

export function applyMove(state: GameState, move: GameMove): GameState {
  if (state.winner !== null || state.drawReason !== null) return state;
  const next = cloneGameState(state);
  const player = move.player;
  const opp = OPPONENT[player];

  if (move.type === 'capture') {
    if (!next.pendingCapture || next.board[move.to] !== opp) return state;
    next.board[move.to] = null;
    next.onBoard[opp] = Math.max(0, next.onBoard[opp] - 1);
    next.capturedCount[player] += 1;
    next.lastCapturedNode = move.to;
    next.pendingCapture = false;
    next.halfMoveClock = 0;

    // Append capture notation to previous move record
    if (next.moveHistory.length > 0) {
      const last = next.moveHistory[next.moveHistory.length - 1];
      last.captured = move.to;
      last.notation += `×${NODE_LABELS[move.to]}`;
    }

    next.activeMillCount = {
      light: countActiveMills(next.board, 'light', next.rules),
      dark: countActiveMills(next.board, 'dark', next.rules),
    };

    next.turn = opp;
    finalizeTurnChecks(next);
    return next;
  }

  // Place / Move / Fly
  if (move.type === 'place') {
    if (next.board[move.to] !== null || next.unplaced[player] <= 0) return state;
    next.board[move.to] = player;
    next.unplaced[player] -= 1;
    next.onBoard[player] += 1;
    next.lastMoveFrom = null;
    next.lastMoveTo = move.to;
    next.lastCapturedNode = null;
  } else {
    if (move.from === null || next.board[move.from] !== player || next.board[move.to] !== null) {
      return state;
    }
    next.board[move.from] = null;
    next.board[move.to] = player;
    next.lastMoveFrom = move.from;
    next.lastMoveTo = move.to;
    next.lastCapturedNode = null;
  }

  const formed = getMillsFormedAt(next.board, move.to, player, next.rules);
  const isMill = formed.length > 0;
  const isDouble = formed.length >= 2;
  next.lastMillLines = formed;

  next.activeMillCount = {
    light: countActiveMills(next.board, 'light', next.rules),
    dark: countActiveMills(next.board, 'dark', next.rules),
  };

  let notation =
    move.type === 'place'
      ? NODE_LABELS[move.to]
      : `${NODE_LABELS[move.from!]}${move.type === 'fly' ? '~' : '-'}${NODE_LABELS[move.to]}`;

  if (isDouble) {
    notation += '!!';
  } else if (isMill) {
    notation += '!';
  }

  next.moveHistory.push({
    index: next.moveHistory.length + 1,
    player,
    notation,
    action: move.type,
    from: move.from,
    to: move.to,
    captured: null,
    millLines: formed,
    isDoubleMill: isDouble,
  });

  if (isMill) {
    next.halfMoveClock = 0;
    const capturable = getCapturableNodes(next.board, player, next.rules);
    if (capturable.length > 0) {
      next.pendingCapture = true;
      // Same player must now pick a piece to capture; do not check end yet.
      return next;
    }
  } else if (move.type !== 'place') {
    next.halfMoveClock += 1;
  } else {
    // Placing resets stall counter
    next.halfMoveClock = 0;
  }

  next.turn = opp;
  finalizeTurnChecks(next);
  return next;
}

export function getMaxRepetitionCount(state: GameState): number {
  let max = 0;
  for (const v of Object.values(state.positionCounts)) {
    if (v > max) max = v;
  }
  return max;
}
