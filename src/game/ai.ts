import { NODE_LABELS, OPPONENT } from './constants.ts';
import {
  applyMove,
  countActiveMills,
  getAdjacency,
  getAllMills,
  getCapturableNodes,
  getLegalMoves,
  getMillsFormedAt,
  isNodeInMill,
} from './rules.ts';
import { rainbowNormToHex } from './calcColors.ts';
import type {
  AiCalcEvent,
  AiEventKind,
  AiSearchTrace,
  AiTimelineBin,
  CellValue,
  Difficulty,
  GameMove,
  GameState,
  HintReasonKey,
  HintSuggestion,
  MoveEvalBreakdown,
  MoveRankSummary,
  Player,
  RankedMove,
  RankReasonKey,
} from './types.ts';

const INF = 1_000_000;

// Strategic positional bonuses: cross-intersections have higher connectivity
const INTERSECTION_WEIGHT = [
  1.1, 1.5, 1.1, 1.5, 1.1, 1.5, 1.1, 1.5, // outer
  1.3, 2.3, 1.3, 2.3, 1.3, 2.3, 1.3, 2.3, // middle (4-way hubs)
  1.1, 1.5, 1.1, 1.5, 1.1, 1.5, 1.1, 1.5, // inner
];

interface EvalBreakdown {
  score: number;
  terms: MoveEvalBreakdown;
}

const ZERO_TERMS: MoveEvalBreakdown = {
  material: 0,
  closedMills: 0,
  twoPiece: 0,
  forkThreat: 0,
  doubleMills: 0,
  mobility: 0,
  blocked: 0,
  position: 0,
  pendingCapture: 0,
  total: 0,
};

function countMillStructures(
  board: CellValue[],
  player: Player,
  state: GameState
): {
  closedMills: number;
  twoPieceConfigs: number;
  threePieceThreat: number;
  doubleMills: number;
  blockedPieces: number;
  mobility: number;
} {
  const opp = OPPONENT[player];
  const mills = getAllMills(state.rules);
  const adj = getAdjacency(state.rules);

  let closedMills = 0;
  let twoPieceConfigs = 0;
  const openThreatCounts = new Array<number>(24).fill(0);

  for (const [a, b, c] of mills) {
    let pCount = 0;
    let emptyIdx = -1;
    let oppCount = 0;

    if (board[a] === player) pCount++;
    else if (board[a] === opp) oppCount++;
    else emptyIdx = a;

    if (board[b] === player) pCount++;
    else if (board[b] === opp) oppCount++;
    else emptyIdx = b;

    if (board[c] === player) pCount++;
    else if (board[c] === opp) oppCount++;
    else emptyIdx = c;

    if (pCount === 3) {
      closedMills++;
    } else if (pCount === 2 && oppCount === 0 && emptyIdx !== -1) {
      twoPieceConfigs++;
      openThreatCounts[emptyIdx]++;
    }
  }

  let threePieceThreat = 0;
  for (let i = 0; i < 24; i++) {
    if (openThreatCounts[i] >= 2) threePieceThreat++;
  }

  // Double mill: a player piece that sits in a closed mill AND shares an open threat edge
  let doubleMills = 0;
  let blockedPieces = 0;
  let mobility = 0;
  const unplaced = state.unplaced[player];

  for (let i = 0; i < 24; i++) {
    if (board[i] !== player) continue;
    let localFree = 0;
    for (const n of adj[i]) {
      if (board[n] === null) localFree++;
    }
    mobility += localFree;
    if (unplaced === 0 && localFree === 0) blockedPieces++;

    // Open-shut mill potential (a piece that can leave a closed mill and immediately re-close)
    if (isNodeInMill(board, i, player, state.rules)) {
      for (const n of adj[i]) {
        if (board[n] === null && openThreatCounts[n] >= 1) {
          doubleMills++;
        }
      }
    }
  }

  return {
    closedMills,
    twoPieceConfigs,
    threePieceThreat,
    doubleMills,
    blockedPieces,
    mobility,
  };
}

function evaluateState(state: GameState, perspective: Player): EvalBreakdown {
  if (state.winner === perspective) {
    const total = 100_000 - state.moveHistory.length * 10;
    return { score: total, terms: { ...ZERO_TERMS, material: total, total } };
  }
  if (state.winner === OPPONENT[perspective]) {
    const total = -100_000 + state.moveHistory.length * 10;
    return { score: total, terms: { ...ZERO_TERMS, material: total, total } };
  }
  if (state.drawReason !== null) return { score: 0, terms: { ...ZERO_TERMS } };

  const opp = OPPONENT[perspective];
  const myTotal = state.unplaced[perspective] + state.onBoard[perspective];
  const oppTotal = state.unplaced[opp] + state.onBoard[opp];
  const isPlacing = state.unplaced[perspective] > 0 || state.unplaced[opp] > 0;
  const isEndgame = state.unplaced[perspective] === 0 && myTotal === 3 && state.rules.allowFlying;

  const myStats = countMillStructures(state.board, perspective, state);
  const oppStats = countMillStructures(state.board, opp, state);

  let posScore = 0;
  for (let i = 0; i < 24; i++) {
    if (state.board[i] === perspective) posScore += INTERSECTION_WEIGHT[i];
    else if (state.board[i] === opp) posScore -= INTERSECTION_WEIGHT[i];
  }

  // Material dominance is paramount
  const material = (myTotal - oppTotal) * 260;
  let closedMills = 0;
  let twoPiece = 0;
  let forkThreat = 0;
  let doubleMills = 0;
  let mobility = 0;
  let blocked = 0;
  let position = 0;

  if (isPlacing) {
    closedMills = (myStats.closedMills - oppStats.closedMills) * 75;
    twoPiece = (myStats.twoPieceConfigs - oppStats.twoPieceConfigs) * 42;
    forkThreat = (myStats.threePieceThreat - oppStats.threePieceThreat) * 95;
    mobility = (myStats.mobility - oppStats.mobility) * 4.5;
    position = posScore * 9;
  } else if (isEndgame) {
    twoPiece = (myStats.twoPieceConfigs - oppStats.twoPieceConfigs) * 58;
    forkThreat = (myStats.threePieceThreat - oppStats.threePieceThreat) * 140;
    closedMills = (myStats.closedMills - oppStats.closedMills) * 60;
    blocked = (oppStats.blockedPieces - myStats.blockedPieces) * 25;
  } else {
    closedMills = (myStats.closedMills - oppStats.closedMills) * 85;
    twoPiece = (myStats.twoPieceConfigs - oppStats.twoPieceConfigs) * 38;
    doubleMills = (myStats.doubleMills - oppStats.doubleMills) * 90;
    mobility = (myStats.mobility - oppStats.mobility) * 7.5;
    blocked = (oppStats.blockedPieces - myStats.blockedPieces) * 38;
    position = posScore * 5;
  }

  const pendingCapture = state.pendingCapture ? (state.turn === perspective ? 185 : -185) : 0;

  const score =
    material +
    closedMills +
    twoPiece +
    forkThreat +
    doubleMills +
    mobility +
    blocked +
    position +
    pendingCapture;

  return {
    score,
    terms: {
      material: Math.round(material),
      closedMills: Math.round(closedMills),
      twoPiece: Math.round(twoPiece),
      forkThreat: Math.round(forkThreat),
      doubleMills: Math.round(doubleMills),
      mobility: Math.round(mobility),
      blocked: Math.round(blocked),
      position: Math.round(position),
      pendingCapture: Math.round(pendingCapture),
      total: Math.round(score),
    },
  };
}

function scoreMoveOrdering(state: GameState, move: GameMove): number {
  let priority = 0;
  const player = move.player;
  const opp = OPPONENT[player];

  if (move.type === 'capture') {
    priority += 500;
    priority += INTERSECTION_WEIGHT[move.to] * 12;
    // Prefer removing a piece that completes a threat for opponent
    const adj = getAdjacency(state.rules);
    for (const n of adj[move.to]) {
      if (state.board[n] === opp) priority += 18;
    }
    return priority;
  }

  const simBoard = [...state.board];
  if (move.from !== null) simBoard[move.from] = null;
  simBoard[move.to] = player;

  // Immediate mill
  const formed = getMillsFormedAt(simBoard, move.to, player, state.rules);
  if (formed.length > 0) priority += 400 + formed.length * 100;

  // Blocking opponent mill
  const blockBoard = [...state.board];
  blockBoard[move.to] = opp;
  const blocked = getMillsFormedAt(blockBoard, move.to, opp, state.rules);
  if (blocked.length > 0) priority += 190 * blocked.length;

  priority += INTERSECTION_WEIGHT[move.to] * 10;
  return priority;
}

const MAX_TRACE_EVENTS = 1400;
const TIMELINE_BIN_COUNT = 72;

const KIND_PRIORITY: Record<AiEventKind, number> = {
  best: 5,
  capture: 4,
  mill: 3,
  cutoff: 2,
  root: 1,
  explore: 0,
};

function formatMoveShort(move: GameMove): string {
  const toLabel = NODE_LABELS[move.to];
  if (move.type === 'capture') return `×${toLabel}`;
  if (move.type === 'place') return toLabel;
  const fromLabel = move.from !== null ? NODE_LABELS[move.from] : '';
  return move.type === 'fly' ? `${fromLabel}~${toLabel}` : `${fromLabel}-${toLabel}`;
}

function buildTimelineBins(events: AiCalcEvent[], totalMs: number): AiTimelineBin[] {
  const safeTotal = Math.max(totalMs, 0.001);
  const counts = new Array<number>(TIMELINE_BIN_COUNT).fill(0);
  const dominant: AiEventKind[] = new Array<AiEventKind>(TIMELINE_BIN_COUNT).fill('explore');

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    const ratio = Math.min(0.9999, Math.max(0, ev.timeMs / safeTotal));
    const idx = Math.floor(ratio * TIMELINE_BIN_COUNT);
    counts[idx]++;
    if (counts[idx] === 1 || KIND_PRIORITY[ev.kind] > KIND_PRIORITY[dominant[idx]]) {
      dominant[idx] = ev.kind;
    }
  }

  let maxCount = 1;
  for (let i = 0; i < TIMELINE_BIN_COUNT; i++) {
    if (counts[i] > maxCount) maxCount = counts[i];
  }

  return counts.map((c, i) => ({
    dominantKind: dominant[i],
    density: c === 0 ? 0 : Math.min(1, c / maxCount),
  }));
}

interface SearchContext {
  nodes: number;
  deadline: number;
  aborted: boolean;
  startTime: number;
  traceEvents: AiCalcEvent[];
  exploreSampleCounter: number;
  maxDepthReached: number;
  recordTrace: boolean;
}

function pushTraceEvent(
  ctx: SearchContext,
  event: Omit<AiCalcEvent, 'timeMs'>,
  forceHighPriority: boolean
): void {
  if (!ctx.recordTrace) return;
  if (ctx.traceEvents.length >= MAX_TRACE_EVENTS) {
    if (!forceHighPriority) return;
    // Evict an older low-priority 'explore' event so important milestones stay visible
    const replaceIdx = ctx.traceEvents.findIndex((e) => e.kind === 'explore');
    if (replaceIdx === -1) return;
    ctx.traceEvents.splice(replaceIdx, 1);
  }
  ctx.traceEvents.push({
    ...event,
    timeMs: Math.max(0, performance.now() - ctx.startTime),
  });
}

function negamax(
  state: GameState,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
  ctx: SearchContext,
  parentTo: number | null,
  parentDepth: number
): number {
  ctx.nodes++;
  if (ply > ctx.maxDepthReached) ctx.maxDepthReached = ply;
  if ((ctx.nodes & 511) === 0 && performance.now() > ctx.deadline) {
    ctx.aborted = true;
    return 0;
  }

  if (state.winner !== null || state.drawReason !== null || depth <= 0) {
    return evaluateState(state, state.turn).score;
  }

  const moves = getLegalMoves(state);
  if (moves.length === 0) {
    return -100_000;
  }

  // Order moves for sharp alpha-beta cutoffs
  moves.sort((a, b) => scoreMoveOrdering(state, b) - scoreMoveOrdering(state, a));

  // Trim huge branching factors slightly during deep flying/early placing
  const maxWidth = moves.length > 22 && depth >= 3 ? 16 : moves.length;

  let best = -INF;
  for (let i = 0; i < maxWidth; i++) {
    const m = moves[i];
    const child = applyMove(state, m);

    const sameTurn = child.turn === state.turn;
    const isMillOrCap = m.type === 'capture' || child.pendingCapture;

    let val: number;
    if (sameTurn) {
      // Pending capture: same player moves again, preserve alpha/beta polarity
      val = negamax(child, depth, ply + 1, alpha, beta, ctx, m.to, ply);
    } else {
      val = -negamax(child, depth - 1, ply + 1, -beta, -alpha, ctx, m.to, ply);
    }

    if (ctx.aborted) return 0;

    if (val > best) best = val;
    if (val > alpha) alpha = val;

    if (ctx.recordTrace) {
      const isCutoff = alpha >= beta;
      if (isCutoff) {
        pushTraceEvent(
          ctx,
          {
            depth: ply,
            kind: 'cutoff',
            player: m.player,
            from: m.from,
            to: m.to,
            parentTo,
            parentDepth,
            score: val,
            notation: formatMoveShort(m),
          },
          true
        );
      } else if (isMillOrCap && ply <= 3) {
        pushTraceEvent(
          ctx,
          {
            depth: ply,
            kind: m.type === 'capture' ? 'capture' : 'mill',
            player: m.player,
            from: m.from,
            to: m.to,
            parentTo,
            parentDepth,
            score: val,
            notation: formatMoveShort(m),
          },
          true
        );
      } else if (ply <= 2) {
        ctx.exploreSampleCounter++;
        // Sample branches cleanly so the full time axis stays dense and readable
        const stride = ctx.nodes > 4000 ? 18 : ctx.nodes > 1200 ? 8 : ctx.nodes > 350 ? 3 : 1;
        if (ctx.exploreSampleCounter % stride === 0) {
          pushTraceEvent(
            ctx,
            {
              depth: ply,
              kind: 'explore',
              player: m.player,
              from: m.from,
              to: m.to,
              parentTo,
              parentDepth,
              score: val,
              notation: formatMoveShort(m),
            },
            false
          );
        }
      }
    }

    if (alpha >= beta) break;
  }

  return best;
}

let nextTraceId = 1;

export function chooseBestMoveWithTrace(
  state: GameState,
  difficulty: Difficulty,
  recordTrace = true
): { move: GameMove | null; trace: AiSearchTrace | null } {
  const start = performance.now();
  const moves = getLegalMoves(state);
  if (moves.length === 0) return { move: null, trace: null };

  const finalizeTrace = (
    chosen: GameMove,
    chosenScore: number,
    events: AiCalcEvent[],
    totalNodes: number,
    maxDepthReached: number
  ): AiSearchTrace | null => {
    if (!recordTrace) return null;
    const totalMs = Math.max(0.1, Number((performance.now() - start).toFixed(2)));
    const sortedEvents = events.sort((a, b) => a.timeMs - b.timeMs);
    return {
      id: nextTraceId++,
      moveNumber: state.moveHistory.length + 1,
      player: state.turn,
      difficulty,
      totalMs,
      totalNodes: Math.max(1, totalNodes),
      maxDepthReached,
      chosenNotation: formatMoveShort(chosen),
      chosenScore: Math.round(chosenScore),
      events: sortedEvents,
      timelineBins: buildTimelineBins(sortedEvents, totalMs),
    };
  };

  if (moves.length === 1) {
    const only = moves[0];
    const events: AiCalcEvent[] = [
      {
        timeMs: 0,
        depth: 0,
        kind: 'best',
        player: only.player,
        from: only.from,
        to: only.to,
        parentTo: null,
        parentDepth: 0,
        score: 0,
        notation: formatMoveShort(only),
      },
    ];
    return { move: only, trace: finalizeTrace(only, 0, events, 1, 1) };
  }

  if (difficulty === 'novice') {
    const events: AiCalcEvent[] = [];
    const scored = moves.map((m) => {
      const s = scoreMoveOrdering(state, m) + (Math.random() * 140 - 70);
      if (recordTrace) {
        const simChild = applyMove(state, m);
        const kind: AiEventKind =
          m.type === 'capture'
            ? 'capture'
            : simChild.pendingCapture
            ? 'mill'
            : 'root';
        events.push({
          timeMs: Math.max(0, performance.now() - start),
          depth: 0,
          kind,
          player: m.player,
          from: m.from,
          to: m.to,
          parentTo: null,
          parentDepth: 0,
          score: s,
          notation: formatMoveShort(m),
        });
      }
      return { move: m, score: s };
    });
    scored.sort((a, b) => b.score - a.score);
    const pool = scored.slice(0, Math.min(3, scored.length));
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (recordTrace) {
      events.push({
        timeMs: Math.max(0.05, performance.now() - start),
        depth: 0,
        kind: 'best',
        player: pick.move.player,
        from: pick.move.from,
        to: pick.move.to,
        parentTo: null,
        parentDepth: 0,
        score: pick.score,
        notation: formatMoveShort(pick.move),
      });
    }
    return { move: pick.move, trace: finalizeTrace(pick.move, pick.score, events, moves.length, 1) };
  }

  const maxDepth = difficulty === 'club' ? 3 : 5;
  const timeBudgetMs = difficulty === 'club' ? 180 : 420;

  const ctx: SearchContext = {
    nodes: 0,
    deadline: start + timeBudgetMs,
    aborted: false,
    startTime: start,
    traceEvents: [],
    exploreSampleCounter: 0,
    maxDepthReached: 1,
    recordTrace,
  };

  moves.sort((a, b) => scoreMoveOrdering(state, b) - scoreMoveOrdering(state, a));

  let bestMove = moves[0];
  let bestScore = -INF;
  let completedDepth = 1;

  // Iterative deepening for responsive anytime accuracy
  for (let d = 1; d <= maxDepth; d++) {
    let iterBestMove = bestMove;
    let iterBestScore = -INF;
    let alpha = -INF;
    const beta = INF;

    for (const m of moves) {
      const child = applyMove(state, m);
      let val: number;
      if (child.turn === state.turn) {
        val = negamax(child, d, 1, alpha, beta, ctx, m.to, 0);
      } else {
        val = -negamax(child, d - 1, 1, -beta, -alpha, ctx, m.to, 0);
      }

      if (ctx.aborted) break;

      // Tiny tie-breaking jitter so AI games feel lively and varied
      val += (Math.random() - 0.5) * 2.5;

      const isNewBest = val > iterBestScore;
      const rootKind: AiEventKind = isNewBest
        ? 'best'
        : m.type === 'capture'
        ? 'capture'
        : child.pendingCapture
        ? 'mill'
        : 'root';

      pushTraceEvent(
        ctx,
        {
          depth: 0,
          kind: rootKind,
          player: m.player,
          from: m.from,
          to: m.to,
          parentTo: null,
          parentDepth: 0,
          score: val,
          notation: formatMoveShort(m),
        },
        true
      );

      if (isNewBest) {
        iterBestScore = val;
        iterBestMove = m;
      }
      if (val > alpha) alpha = val;
    }

    if (ctx.aborted) break;

    bestMove = iterBestMove;
    bestScore = iterBestScore;
    completedDepth = d;

    // Move best move to front for next iteration
    const idx = moves.indexOf(bestMove);
    if (idx > 0) {
      moves.splice(idx, 1);
      moves.unshift(bestMove);
    }

    if (Math.abs(bestScore) > 90_000) break;
  }

  return {
    move: bestMove,
    trace: finalizeTrace(
      bestMove,
      bestScore,
      ctx.traceEvents,
      ctx.nodes,
      Math.max(completedDepth, ctx.maxDepthReached)
    ),
  };
}

export function chooseBestMove(state: GameState, difficulty: Difficulty): GameMove | null {
  return chooseBestMoveWithTrace(state, difficulty, false).move;
}

export function computeHint(state: GameState): { hint: HintSuggestion | null; trace: AiSearchTrace | null } {
  const { move, trace } = chooseBestMoveWithTrace(state, 'club', true);
  if (!move) return { hint: null, trace: null };

  let notation = '';
  let reason = '';
  let reasonKey: HintReasonKey = 'move';
  const toLabel = NODE_LABELS[move.to];
  const fromLabel = move.from !== null ? NODE_LABELS[move.from] : undefined;

  if (move.type === 'capture') {
    notation = `×${toLabel}`;
    const capturable = getCapturableNodes(state.board, move.player, state.rules);
    if (capturable.length === 1) {
      reasonKey = 'only-capture';
      reason = `Only legal piece to remove at ${toLabel}.`;
    } else {
      reasonKey = 'capture';
      reason = `Remove the piece at ${toLabel} to disrupt their alignment.`;
    }
  } else {
    notation = move.type === 'place' ? toLabel : `${fromLabel}-${toLabel}`;

    const simBoard = [...state.board];
    if (move.from !== null) simBoard[move.from] = null;
    simBoard[move.to] = move.player;

    const formed = getMillsFormedAt(simBoard, move.to, move.player, state.rules);
    const blockBoard = [...state.board];
    blockBoard[move.to] = OPPONENT[move.player];
    const blocked = getMillsFormedAt(blockBoard, move.to, OPPONENT[move.player], state.rules);

    const activeBefore = countActiveMills(state.board, move.player, state.rules);
    const activeAfter = countActiveMills(simBoard, move.player, state.rules);

    if (formed.length >= 2) {
      reasonKey = 'double-mill';
      reason = `Forms a double mill at ${toLabel}.`;
    } else if (formed.length === 1 || activeAfter > activeBefore) {
      reasonKey = 'mill';
      reason = `Completes a mill at ${toLabel} to earn a capture.`;
    } else if (blocked.length > 0) {
      reasonKey = 'block';
      reason = `Blocks your opponent's immediate mill threat at ${toLabel}.`;
    } else if (move.type === 'fly') {
      reasonKey = 'fly';
      reason = `Fly from ${fromLabel} to ${toLabel} to create counterplay.`;
    } else if (move.type === 'place') {
      reasonKey = 'place';
      reason = `Strong central intersection at ${toLabel} for future mills.`;
    } else {
      reasonKey = 'move';
      reason = `Improves mobility and mill pressure via ${notation}.`;
    }
  }

  return {
    hint: { move, notation, reason, reasonKey, fromLabel, toLabel },
    trace,
  };
}

function classifyRankReason(
  state: GameState,
  move: GameMove,
  child: GameState,
  allMovesCount: number
): {
  reasonKey: RankReasonKey;
  materialDelta: number;
  millsFormed: number;
  blockedOppMill: boolean;
  twoPieceThreats: number;
  hubWeight: number;
  mobilityDelta: number;
} {
  const player = move.player;
  const opp = OPPONENT[player];

  const myBefore = state.unplaced[player] + state.onBoard[player];
  const oppBefore = state.unplaced[opp] + state.onBoard[opp];
  const myAfter = child.unplaced[player] + child.onBoard[player];
  const oppAfter = child.unplaced[opp] + child.onBoard[opp];
  const materialDelta = (myAfter - oppAfter) - (myBefore - oppBefore);

  const beforeStats = countMillStructures(state.board, player, state);
  const afterStats = countMillStructures(child.board, player, state);
  const oppBeforeStats = countMillStructures(state.board, opp, state);
  const oppAfterStats = countMillStructures(child.board, opp, state);

  const millsFormed =
    move.type === 'capture'
      ? 0
      : getMillsFormedAt(child.board, move.to, player, state.rules).length;

  let blockedOppMill = false;
  if (move.type !== 'capture') {
    const testBoard = [...state.board];
    testBoard[move.to] = opp;
    blockedOppMill = getMillsFormedAt(testBoard, move.to, opp, state.rules).length > 0;
  }

  const twoPieceThreats = Math.max(0, afterStats.threePieceThreat - beforeStats.threePieceThreat);
  const hubWeight = INTERSECTION_WEIGHT[move.to];
  const mobilityDelta = afterStats.mobility - beforeStats.mobility;

  let reasonKey: RankReasonKey = 'safe-move';
  if (child.winner === player) {
    reasonKey = 'win-now';
  } else if (move.type === 'capture') {
    reasonKey = allMovesCount === 1 ? 'only-capture' : 'capture';
  } else if (millsFormed >= 2) {
    reasonKey = 'double-mill';
  } else if (millsFormed === 1 || child.pendingCapture) {
    reasonKey = 'mill';
  } else if (blockedOppMill) {
    reasonKey = 'block-mill';
  } else if (afterStats.threePieceThreat > beforeStats.threePieceThreat || afterStats.doubleMills > beforeStats.doubleMills) {
    reasonKey = 'fork-threat';
  } else if (oppAfterStats.blockedPieces > oppBeforeStats.blockedPieces) {
    reasonKey = 'trap';
  } else if (hubWeight >= 2.0) {
    reasonKey = 'hub';
  } else if (mobilityDelta > 0) {
    reasonKey = 'mobility';
  }

  return {
    reasonKey,
    materialDelta,
    millsFormed,
    blockedOppMill,
    twoPieceThreats,
    hubWeight,
    mobilityDelta,
  };
}

/**
 * Evaluates EVERY legal root move with a full alpha-beta window (-INF, +INF)
 * at a consistent depth so normalized Red->Violet colors accurately reflect
 * true strength gaps between all candidates for the active player.
 */
export function evaluateRootMoveRankings(
  state: GameState,
  difficulty: Difficulty,
  isSnowWhiteTeam: boolean
): MoveRankSummary | null {
  if (state.winner !== null || state.drawReason !== null) return null;
  const moves = getLegalMoves(state);
  if (moves.length === 0) return null;

  const negamaxPv = (
    node: GameState,
    depth: number,
    alpha: number,
    beta: number,
    rootPerspective: Player,
    ctx: SearchContext
  ): { score: number; pv: string[]; terms: MoveEvalBreakdown } => {
    ctx.nodes++;
    if ((ctx.nodes & 511) === 0 && performance.now() > ctx.deadline) {
      ctx.aborted = true;
      return { score: 0, pv: [], terms: { ...ZERO_TERMS } };
    }
    if (node.winner !== null || node.drawReason !== null || depth <= 0) {
      const ev = evaluateState(node, rootPerspective);
      const sign = node.turn === rootPerspective ? 1 : -1;
      return { score: ev.score * sign, pv: [], terms: ev.terms };
    }
    const legal = getLegalMoves(node);
    if (legal.length === 0) {
      const sign = node.turn === rootPerspective ? -1 : 1;
      const total = sign * 100_000;
      return { score: -100_000, pv: [], terms: { ...ZERO_TERMS, material: total, total } };
    }
    legal.sort((a, b) => scoreMoveOrdering(node, b) - scoreMoveOrdering(node, a));
    const maxWidth = legal.length > 22 && depth >= 3 ? 16 : legal.length;

    let bestScore = -INF;
    let bestPv: string[] = [];
    let bestTerms: MoveEvalBreakdown = { ...ZERO_TERMS };

    for (let i = 0; i < maxWidth; i++) {
      const m = legal[i];
      const child = applyMove(node, m);
      const sameTurn = child.turn === node.turn;
      const res = sameTurn
        ? negamaxPv(child, depth, alpha, beta, rootPerspective, ctx)
        : negamaxPv(child, depth - 1, -beta, -alpha, rootPerspective, ctx);
      if (ctx.aborted) return { score: 0, pv: [], terms: { ...ZERO_TERMS } };

      const val = sameTurn ? res.score : -res.score;
      if (val > bestScore) {
        bestScore = val;
        bestPv = [formatMoveShort(m), ...res.pv];
        bestTerms = res.terms;
      }
      if (val > alpha) alpha = val;
      if (alpha >= beta) break;
    }
    return { score: bestScore, pv: bestPv, terms: bestTerms };
  };

  interface EvalResultItem {
    score: number;
    pv: string[];
    terms: MoveEvalBreakdown;
  }

  const evalAtDepth = (targetDepth: number, budgetMs: number): { results: EvalResultItem[]; completed: boolean } => {
    const start = performance.now();
    const ctx: SearchContext = {
      nodes: 0,
      deadline: start + budgetMs,
      aborted: false,
      startTime: start,
      traceEvents: [],
      exploreSampleCounter: 0,
      maxDepthReached: targetDepth,
      recordTrace: false,
    };

    const results: EvalResultItem[] = [];
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const child = applyMove(state, m);
      const rootNotation = formatMoveShort(m);
      if (targetDepth <= 1 && child.turn !== state.turn) {
        const ev = evaluateState(child, state.turn);
        results.push({ score: ev.score, pv: [rootNotation], terms: ev.terms });
      } else if (child.turn === state.turn) {
        // Pending capture: keep depth so mill + capture are valued together
        const res = negamaxPv(child, Math.max(1, targetDepth), -INF, INF, state.turn, ctx);
        if (ctx.aborted) return { results: [], completed: false };
        results.push({ score: res.score, pv: [rootNotation, ...res.pv], terms: res.terms });
      } else {
        const res = negamaxPv(child, targetDepth - 1, -INF, INF, state.turn, ctx);
        if (ctx.aborted) return { results: [], completed: false };
        results.push({ score: -res.score, pv: [rootNotation, ...res.pv], terms: res.terms });
      }
    }
    return { results, completed: true };
  };

  let depthSearched = 1;
  let results: EvalResultItem[] = [];

  const fallbackEval = (): EvalResultItem[] =>
    moves.map((m) => {
      const ev = evaluateState(applyMove(state, m), state.turn);
      return { score: ev.score, pv: [formatMoveShort(m)], terms: ev.terms };
    });

  if (difficulty === 'novice') {
    const r = evalAtDepth(1, 80);
    results = r.completed ? r.results : fallbackEval();
    depthSearched = 1;
  } else if (difficulty === 'master' && moves.length <= 14) {
    const r3 = evalAtDepth(3, 260);
    if (r3.completed) {
      results = r3.results;
      depthSearched = 3;
    } else {
      const r2 = evalAtDepth(2, 180);
      results = r2.completed ? r2.results : fallbackEval();
      depthSearched = r2.completed ? 2 : 1;
    }
  } else {
    const r2 = evalAtDepth(2, 180);
    if (r2.completed) {
      results = r2.results;
      depthSearched = 2;
    } else {
      const r1 = evalAtDepth(1, 100);
      results = r1.completed ? r1.results : fallbackEval();
      depthSearched = r1.completed ? 1 : 1;
    }
  }

  let minScore = Infinity;
  let maxScore = -Infinity;
  for (const r of results) {
    if (r.score < minScore) minScore = r.score;
    if (r.score > maxScore) maxScore = r.score;
  }
  if (!Number.isFinite(minScore)) minScore = 0;
  if (!Number.isFinite(maxScore)) maxScore = 0;

  const span = maxScore - minScore;

  const entries: RankedMove[] = moves.map((move, i) => {
    const child = applyMove(state, move);
    const res = results[i] ?? { score: 0, pv: [formatMoveShort(move)], terms: { ...ZERO_TERMS } };
    const norm = span < 0.5 ? 1 : (res.score - minScore) / span;
    const reason = classifyRankReason(state, move, child, moves.length);
    return {
      rank: 0,
      move,
      notation: formatMoveShort(move),
      score: Math.round(res.score),
      deltaFromBest: Math.round(res.score - maxScore),
      norm,
      colorHex: rainbowNormToHex(norm),
      pvLine: res.pv,
      breakdown: res.terms,
      ...reason,
    };
  });

  entries.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.hubWeight - a.hubWeight;
  });
  entries.forEach((entry, idx) => {
    entry.rank = idx + 1;
  });

  return {
    player: state.turn,
    isSnowWhiteTeam,
    difficulty,
    depthSearched,
    moveCount: entries.length,
    minScore: Math.round(minScore),
    maxScore: Math.round(maxScore),
    moves: entries,
  };
}

