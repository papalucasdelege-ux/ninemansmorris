import React, { useEffect, useMemo } from 'react';
import { AlertTriangle, CheckCircle2, Play, X } from 'lucide-react';
import {
  DIAGONAL_EDGES,
  NODE_GRID_COORDS,
  NODE_LABELS,
  OPPONENT,
  STANDARD_EDGES,
  VARIANT_INFO,
} from '../game/constants.ts';
import { getAdjacency, getAllMills, getNodeMills } from '../game/rules.ts';
import type {
  CellValue,
  Language,
  MoveEvalBreakdown,
  RankedMove,
  RuleConfig,
} from '../game/types.ts';

export interface RankMovePopupProps {
  move: RankedMove;
  board: CellValue[];
  rules: RuleConfig;
  language: Language;
  anchor: { x: number; y: number } | null;
  canPlay: boolean;
  reasonLabel: string;
  factorLabels: Record<Exclude<keyof MoveEvalBreakdown, 'total'>, string>;
  pvLabel: string;
  deltaLabel: string;
  totalLabel: string;
  onPlay: () => void;
  onClose: () => void;
}

const FACTOR_KEYS: Array<Exclude<keyof MoveEvalBreakdown, 'total'>> = [
  'material',
  'closedMills',
  'twoPiece',
  'forkThreat',
  'doubleMills',
  'mobility',
  'blocked',
  'position',
  'pendingCapture',
];

function fmtSigned(v: number): string {
  const n = Math.round(v);
  if (n > 0) return `+${n}`;
  return String(n);
}

function fmtLine(line: number[]): string {
  return line.map((idx) => NODE_LABELS[idx]).join('–');
}

interface CopyPack {
  close: string;
  rankTitle: (rank: number, notation: string) => string;
  breakdownTitle: string;
  advantages: string;
  disadvantages: string;
  noneCon: string;
  nonePro: string;
  playBtn: string;
  legendMill: string;
  legendBlock: string;
  legendThreat: string;
  moveType: Record<'place' | 'move' | 'fly' | 'capture', string>;
  proBestMove: string;
  proCloseToBest: (delta: number) => string;
  proWinNow: string;
  proDoubleMill: (lines: string) => string;
  proMill: (line: string) => string;
  proCapture: (node: string) => string;
  proBlock: (line: string) => string;
  proFork: (count: number) => string;
  proThreat: (count: number) => string;
  proHub: (node: string, deg: number) => string;
  proMobility: (d: number) => string;
  proSafe: string;
  conGapLarge: (rank: number, delta: number) => string;
  conGapSmall: (rank: number, delta: number) => string;
  conOppMillNow: (line: string) => string;
  conMobilityDrop: (d: number) => string;
  conCorner: (node: string) => string;
  conLeavesPieceCapture: string;
  conBehindMaterial: (val: number) => string;
}

const COPY: Record<Language, CopyPack> = {
  en: {
    close: 'Close',
    rankTitle: (r, n) => `Rank #${r} ${n}`,
    breakdownTitle: 'Score breakdown',
    advantages: 'Advantages',
    disadvantages: 'Disadvantages / Risks',
    noneCon: 'No major tactical drawback found — a very clean move.',
    nonePro: 'Mainly holds the position without creating an immediate threat.',
    playBtn: 'Play this move',
    legendMill: 'Mill',
    legendBlock: 'Blocks rival',
    legendThreat: '2-piece threat',
    moveType: { place: 'Place', move: 'Move', fly: 'Fly', capture: 'Capture' },
    proBestMove: 'Strongest legal move found at this search depth.',
    proCloseToBest: (d) => `Nearly equal to #1 (${fmtSigned(d)} pts).`,
    proWinNow: 'Forces a decisive winning advantage immediately.',
    proDoubleMill: (lines) => `Closes a double mill (${lines}) for massive control.`,
    proMill: (line) => `Closes a mill (${line}) and earns a capture.`,
    proCapture: (node) => `Removes an opponent piece from ${node}.`,
    proBlock: (line) => `Blocks the opponent’s mill threat on ${line}.`,
    proFork: (n) => `Sets up ${n} open two-piece mill threats at once (fork).`,
    proThreat: (n) => `Creates ${n} open two-piece mill threat${n > 1 ? 's' : ''}.`,
    proHub: (node, deg) => `Controls a key ${deg}-way junction (${node}) with high flexibility.`,
    proMobility: (d) => `Improves your movement options (+${d} legal steps).`,
    proSafe: 'Keeps a solid, balanced structure without giving ground.',
    conGapLarge: (r, d) => `Significantly weaker than #1 (rank #${r}, ${fmtSigned(d)} points).`,
    conGapSmall: (r, d) => `Slightly behind the top choice (rank #${r}, ${fmtSigned(d)} points).`,
    conOppMillNow: (line) => `Leaves an immediate opponent mill threat open on ${line}.`,
    conMobilityDrop: (d) => `Reduces piece mobility (${d} fewer legal steps).`,
    conCorner: (node) => `Places on a 2-way corner (${node}), giving fewer future paths than a hub.`,
    conLeavesPieceCapture: 'Opponent may gain a capture chance on their reply.',
    conBehindMaterial: (v) => `Material score remains negative (${fmtSigned(v)}).`,
  },
  de: {
    close: 'Schließen',
    rankTitle: (r, n) => `Rang #${r} ${n}`,
    breakdownTitle: 'Punkte-Aufschlüsselung',
    advantages: 'Vorteile',
    disadvantages: 'Nachteile / Risiken',
    noneCon: 'Kein größerer taktischer Nachteil — ein sehr sauberer Zug.',
    nonePro: 'Hält die Stellung ruhig, ohne sofort zu drohen.',
    playBtn: 'Zug spielen',
    legendMill: 'Mühle',
    legendBlock: 'Blockiert Gegner',
    legendThreat: '2er-Drohung',
    moveType: { place: 'Setzen', move: 'Ziehen', fly: 'Springen', capture: 'Schlagen' },
    proBestMove: 'Stärkster legaler Zug in dieser Rechentiefe.',
    proCloseToBest: (d) => `Fast gleichwertig mit #1 (${fmtSigned(d)} Pkt.).`,
    proWinNow: 'Erzwingt sofort einen entscheidenden Siegvorteil.',
    proDoubleMill: (lines) => `Schließt eine Doppelmühle (${lines}) für enorme Kontrolle.`,
    proMill: (line) => `Schließt eine Mühle (${line}) und erlaubt einen Schlag.`,
    proCapture: (node) => `Entfernt einen gegnerischen Stein auf ${node}.`,
    proBlock: (line) => `Blockiert die gegnerische Mühledrohung auf ${line}.`,
    proFork: (n) => `Baut gleichzeitig ${n} offene 2er-Drohungen auf (Zwickmühle/Gabel).`,
    proThreat: (n) => `Erzeugt ${n} offene 2er-Mühledrohung${n > 1 ? 'en' : ''}.`,
    proHub: (node, deg) => `Besetzt einen wichtigen ${deg}-Wege-Knoten (${node}) mit viel Flexibilität.`,
    proMobility: (d) => `Erhöht deine Beweglichkeit (+${d} Zugmöglichkeiten).`,
    proSafe: 'Bewahrt eine stabile, ausgewogene Stellung.',
    conGapLarge: (r, d) => `Deutlich schwächer als #1 (Rang #${r}, ${fmtSigned(d)} Punkte).`,
    conGapSmall: (r, d) => `Leicht hinter dem besten Zug (Rang #${r}, ${fmtSigned(d)} Punkte).`,
    conOppMillNow: (line) => `Lässt eine sofortige gegnerische Mühledrohung auf ${line} offen.`,
    conMobilityDrop: (d) => `Verringert die Beweglichkeit (${d} Zugmöglichkeiten).`,
    conCorner: (node) => `Liegt in einer 2-Wege-Ecke (${node}) mit weniger Optionen als ein Kreuzungspunkt.`,
    conLeavesPieceCapture: 'Der Gegner könnte im Gegenzug eine Schlagchance erhalten.',
    conBehindMaterial: (v) => `Materialwertung bleibt im Rückstand (${fmtSigned(v)}).`,
  },
  fr: {
    close: 'Fermer',
    rankTitle: (r, n) => `Rang n°${r} ${n}`,
    breakdownTitle: 'Détail du score',
    advantages: 'Avantages',
    disadvantages: 'Inconvénients / Risques',
    noneCon: 'Aucun défaut tactique majeur — un coup très propre.',
    nonePro: 'Maintient principalement la position sans menace immédiate.',
    playBtn: 'Jouer ce coup',
    legendMill: 'Moulin',
    legendBlock: 'Bloque l’adversaire',
    legendThreat: 'Menace à 2',
    moveType: { place: 'Poser', move: 'Déplacer', fly: 'Sauter', capture: 'Prendre' },
    proBestMove: 'Coup légal le plus fort trouvé à cette profondeur.',
    proCloseToBest: (d) => `Presque égal au n°1 (${fmtSigned(d)} pts).`,
    proWinNow: 'Force un avantage gagnant décisif immédiatement.',
    proDoubleMill: (lines) => `Ferme un double moulin (${lines}) pour un contrôle massif.`,
    proMill: (line) => `Ferme un moulin (${line}) et donne droit à une prise.`,
    proCapture: (node) => `Retire un pion adverse en ${node}.`,
    proBlock: (line) => `Bloque la menace de moulin adverse sur ${line}.`,
    proFork: (n) => `Crée ${n} menaces de moulin simultanées (fourchette).`,
    proThreat: (n) => `Crée ${n} menace${n > 1 ? 's' : ''} de moulin à deux pions.`,
    proHub: (node, deg) => `Contrôle un carrefour clé à ${deg} voies (${node}), très flexible.`,
    proMobility: (d) => `Améliore votre mobilité (+${d} coups légaux).`,
    proSafe: 'Maintient une structure équilibrée sans concéder de terrain.',
    conGapLarge: (r, d) => `Nettement moins fort que le n°1 (rang n°${r}, ${fmtSigned(d)} points).`,
    conGapSmall: (r, d) => `Légèrement derrière le meilleur choix (rang n°${r}, ${fmtSigned(d)} points).`,
    conOppMillNow: (line) => `Laisse une menace de moulin adverse ouverte sur ${line}.`,
    conMobilityDrop: (d) => `Réduit la mobilité (${d} options de mouvement).`,
    conCorner: (node) => `Occupe un coin à 2 voies (${node}), moins flexible qu’un carrefour.`,
    conLeavesPieceCapture: 'L’adversaire peut obtenir une prise sur sa réponse.',
    conBehindMaterial: (v) => `Le solde matériel reste négatif (${fmtSigned(v)}).`,
  },
};

function analyzeMoveSchematic(board: CellValue[], rm: RankedMove, rules: RuleConfig) {
  const player = rm.move.player;
  const opp = OPPONENT[player];
  const simBoard = [...board];

  if (rm.move.type === 'capture') {
    simBoard[rm.move.to] = null;
  } else {
    if (rm.move.from !== null) simBoard[rm.move.from] = null;
    simBoard[rm.move.to] = player;
  }

  const nodeMills = getNodeMills(rules);
  const allMills = getAllMills(rules);
  const adj = getAdjacency(rules);

  const formedMills: number[][] = [];
  const blockedMills: number[][] = [];
  const createdThreats: number[][] = [];

  if (rm.move.type !== 'capture') {
    for (const line of nodeMills[rm.move.to]) {
      const a = simBoard[line[0]];
      const b = simBoard[line[1]];
      const c = simBoard[line[2]];
      if (a === player && b === player && c === player) {
        formedMills.push([line[0], line[1], line[2]]);
      } else {
        // Did this node previously complete an opponent 2-piece threat?
        let oppCountBefore = 0;
        let emptyBefore = 0;
        for (const n of line) {
          if (board[n] === opp) oppCountBefore++;
          else if (board[n] === null) emptyBefore++;
        }
        if (oppCountBefore === 2 && emptyBefore === 1) {
          blockedMills.push([line[0], line[1], line[2]]);
        }
        // Did this move create a fresh open 2-piece threat for player?
        const myCount = (a === player ? 1 : 0) + (b === player ? 1 : 0) + (c === player ? 1 : 0);
        const empCount = (a === null ? 1 : 0) + (b === null ? 1 : 0) + (c === null ? 1 : 0);
        if (myCount === 2 && empCount === 1) {
          createdThreats.push([line[0], line[1], line[2]]);
        }
      }
    }
  }

  // Remaining open 2-piece threats for the opponent after this move
  const oppOpenThreats: number[][] = [];
  for (const line of allMills) {
    let oppCount = 0;
    let empCount = 0;
    for (const n of line) {
      if (simBoard[n] === opp) oppCount++;
      else if (simBoard[n] === null) empCount++;
    }
    if (oppCount === 2 && empCount === 1) {
      oppOpenThreats.push([line[0], line[1], line[2]]);
    }
  }

  const degree = adj[rm.move.to]?.length ?? 2;
  return {
    formedMills,
    blockedMills,
    createdThreats,
    oppOpenThreats,
    degree,
  };
}

export const RankMovePopup: React.FC<RankMovePopupProps> = ({
  move,
  board,
  rules,
  language,
  anchor,
  canPlay,
  reasonLabel,
  factorLabels,
  pvLabel,
  deltaLabel,
  totalLabel,
  onPlay,
  onClose,
}) => {
  const c = COPY[language] ?? COPY.en;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const analysis = useMemo(
    () => analyzeMoveSchematic(board, move, rules),
    [board, move, rules]
  );

  const { pros, cons } = useMemo(() => {
    const p: string[] = [];
    const k: string[] = [];

    if (move.reasonKey === 'win-now') {
      p.push(c.proWinNow);
    } else if (move.rank === 1) {
      p.push(c.proBestMove);
    } else if (move.deltaFromBest >= -25) {
      p.push(c.proCloseToBest(move.deltaFromBest));
    }

    if (analysis.formedMills.length >= 2) {
      p.push(c.proDoubleMill(analysis.formedMills.map(fmtLine).join(', ')));
    } else if (analysis.formedMills.length === 1) {
      p.push(c.proMill(fmtLine(analysis.formedMills[0])));
    }

    if (move.move.type === 'capture') {
      p.push(c.proCapture(NODE_LABELS[move.move.to]));
    }

    if (analysis.blockedMills.length > 0) {
      p.push(c.proBlock(fmtLine(analysis.blockedMills[0])));
    }

    if (analysis.createdThreats.length >= 2) {
      p.push(c.proFork(analysis.createdThreats.length));
    } else if (analysis.createdThreats.length === 1) {
      p.push(c.proThreat(1));
    }

    if (move.move.type !== 'capture' && analysis.degree >= 4) {
      p.push(c.proHub(NODE_LABELS[move.move.to], analysis.degree));
    }

    if (move.mobilityDelta > 0) {
      p.push(c.proMobility(move.mobilityDelta));
    }

    if (p.length === 0) {
      p.push(move.reasonKey === 'safe-move' ? c.proSafe : c.nonePro);
    }

    // Disadvantages / risks
    if (move.rank > 1) {
      if (move.deltaFromBest <= -80) {
        k.push(c.conGapLarge(move.rank, move.deltaFromBest));
      } else if (move.deltaFromBest < -25) {
        k.push(c.conGapSmall(move.rank, move.deltaFromBest));
      }
    }

    if (analysis.oppOpenThreats.length > 0 && move.move.type !== 'capture') {
      k.push(c.conOppMillNow(fmtLine(analysis.oppOpenThreats[0])));
    }

    if (move.mobilityDelta < 0) {
      k.push(c.conMobilityDrop(move.mobilityDelta));
    }

    if (move.move.type !== 'capture' && analysis.degree <= 2) {
      k.push(c.conCorner(NODE_LABELS[move.move.to]));
    }

    if (move.breakdown.material < -40) {
      k.push(c.conBehindMaterial(move.breakdown.material));
    } else if (move.breakdown.pendingCapture < 0) {
      k.push(c.conLeavesPieceCapture);
    }

    if (k.length === 0) {
      k.push(c.noneCon);
    }

    return { pros: p.slice(0, 4), cons: k.slice(0, 3) };
  }, [analysis, c, move]);

  // SVG schematic coordinate helper (148×148 canvas with 14px padding)
  const svgSize = 152;
  const pad = 16;
  const step = (svgSize - pad * 2) / 6;
  const pt = (idx: number) => {
    const [col, row] = NODE_GRID_COORDS[idx];
    return { x: pad + col * step, y: pad + row * step };
  };

  const hasDiag = VARIANT_INFO[rules.variant].hasDiagonals;
  const edges = hasDiag ? [...STANDARD_EDGES, ...DIAGONAL_EDGES] : STANDARD_EDGES;

  const popupStyle = useMemo<React.CSSProperties>(() => {
    if (typeof window === 'undefined' || !anchor) {
      return {
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -50%)',
      };
    }
    const w = Math.min(480, window.innerWidth - 24);
    const h = 340;
    let left = anchor.x + 18;
    let top = anchor.y - 120;
    if (left + w > window.innerWidth - 12) {
      left = anchor.x - w - 18;
    }
    if (left < 12) left = Math.max(12, (window.innerWidth - w) / 2);
    if (top + h > window.innerHeight - 16) top = window.innerHeight - h - 16;
    if (top < 62) top = 62;
    return { left, top, width: w };
  }, [anchor]);

  const arrowFrom = move.move.from !== null ? pt(move.move.from) : null;
  const arrowTo = pt(move.move.to);

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/25 sm:block sm:bg-transparent"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label={c.rankTitle(move.rank, move.notation)}
        style={typeof window !== 'undefined' && window.innerWidth >= 640 ? popupStyle : undefined}
        onClick={(e) => e.stopPropagation()}
        className="w-[calc(100vw-24px)] max-w-[490px] rounded-xl border border-[#dab986]/45 bg-[#140e09]/80 p-3 text-[#f5ebda] shadow-2xl [text-shadow:0_1px_2px_rgba(0,0,0,0.85)] sm:fixed"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b border-[#dab986]/20 pb-2">
          <div className="flex items-center gap-2">
            <span
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/30 font-mono-tabular text-[11px] font-bold text-white shadow"
              style={{ backgroundColor: move.colorHex }}
            >
              {move.rank}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono-tabular text-sm font-bold text-[#fff5df]">
                  {move.notation}
                </span>
                <span className="rounded bg-[#dab986]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#e8cf9d]">
                  {c.moveType[move.move.type]}
                </span>
                <span className="font-mono-tabular text-xs font-semibold text-[#ffe8ba]">
                  {fmtSigned(move.score)}
                </span>
                {move.rank > 1 && (
                  <span className="font-mono-tabular text-[10px] text-[#f0a58f]">
                    ({fmtSigned(move.deltaFromBest)} {deltaLabel})
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#dbc7a6]">{reasonLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={c.close}
            className="cursor-pointer rounded-md p-1 text-[#cbb593] transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body: Schematic + Advantages / Disadvantages */}
        <div className="mt-2.5 flex flex-col gap-3 sm:flex-row">
          {/* Mini SVG Board Schematic */}
          <div className="shrink-0 self-center sm:self-start">
            <div className="rounded-lg border border-[#dab986]/30 bg-[#1f160f]/75 p-1.5 shadow-inner">
              <svg
                width={svgSize}
                height={svgSize}
                viewBox={`0 0 ${svgSize} ${svgSize}`}
                className="block"
              >
                <defs>
                  <marker
                    id="rank-move-arrow"
                    markerWidth="6"
                    markerHeight="6"
                    refX="5"
                    refY="3"
                    orient="auto"
                  >
                    <path d="M0,0 L6,3 L0,6 Z" fill={move.colorHex} />
                  </marker>
                </defs>

                {/* Board frame lines */}
                {edges.map(([a, b]) => {
                  const p1 = pt(a);
                  const p2 = pt(b);
                  return (
                    <line
                      key={`${a}-${b}`}
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke="#7a6144"
                      strokeWidth={1.3}
                      strokeLinecap="round"
                    />
                  );
                })}

                {/* Highlight: created open 2-piece threat */}
                {analysis.createdThreats.map((line, i) => {
                  const p1 = pt(line[0]);
                  const p2 = pt(line[2]);
                  return (
                    <line
                      key={`thr-${i}`}
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke="#f6b756"
                      strokeWidth={3.2}
                      strokeDasharray="4 3"
                      strokeLinecap="round"
                      opacity={0.78}
                    />
                  );
                })}

                {/* Highlight: blocked opponent mill threat */}
                {analysis.blockedMills.map((line, i) => {
                  const p1 = pt(line[0]);
                  const p2 = pt(line[2]);
                  return (
                    <line
                      key={`blk-${i}`}
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke="#5ec8e5"
                      strokeWidth={4}
                      strokeLinecap="round"
                      opacity={0.8}
                    />
                  );
                })}

                {/* Highlight: formed mill */}
                {analysis.formedMills.map((line, i) => {
                  const p1 = pt(line[0]);
                  const p2 = pt(line[2]);
                  return (
                    <line
                      key={`mill-${i}`}
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke="#ffd166"
                      strokeWidth={5.2}
                      strokeLinecap="round"
                      opacity={0.92}
                    />
                  );
                })}

                {/* Move arrow (slide or fly) */}
                {arrowFrom && (
                  <line
                    x1={arrowFrom.x}
                    y1={arrowFrom.y}
                    x2={arrowTo.x}
                    y2={arrowTo.y}
                    stroke={move.colorHex}
                    strokeWidth={2.4}
                    strokeDasharray={move.move.type === 'fly' ? '4 2.5' : undefined}
                    markerEnd="url(#rank-move-arrow)"
                    opacity={0.95}
                  />
                )}

                {/* Existing pieces + sockets */}
                {NODE_GRID_COORDS.map((_, idx) => {
                  const p = pt(idx);
                  const val = board[idx];
                  const isTarget = idx === move.move.to;
                  const isFrom = idx === move.move.from;
                  return (
                    <g key={idx}>
                      {val === null ? (
                        <circle cx={p.x} cy={p.y} r={2.2} fill="#8c7252" />
                      ) : (
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={isFrom ? 5 : 6.1}
                          fill={val === 'light' ? '#efe0bd' : '#241a13'}
                          stroke={val === 'light' ? '#9e8155' : '#b89f78'}
                          strokeWidth={1.3}
                          opacity={isFrom ? 0.5 : 1}
                        />
                      )}
                      {isTarget && move.move.type === 'capture' && (
                        <>
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r={8.2}
                            fill="none"
                            stroke={move.colorHex}
                            strokeWidth={2.2}
                          />
                          <path
                            d={`M${p.x - 4},${p.y - 4} L${p.x + 4},${p.y + 4} M${p.x + 4},${p.y - 4} L${p.x - 4},${p.y + 4}`}
                            stroke="#ff5c5c"
                            strokeWidth={2}
                            strokeLinecap="round"
                          />
                        </>
                      )}
                      {isTarget && move.move.type !== 'capture' && (
                        <>
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r={7.8}
                            fill={move.colorHex}
                            stroke="#fff6e3"
                            strokeWidth={1.6}
                          />
                          <text
                            x={p.x}
                            y={p.y + 3}
                            textAnchor="middle"
                            fontSize="8.5"
                            fontWeight="700"
                            fill="#ffffff"
                            style={{ fontFamily: 'ui-monospace, monospace' }}
                          >
                            {move.rank}
                          </text>
                        </>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
            {/* Compact legend */}
            <div className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[9px] text-[#c7b28f]">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-1.5 w-3 rounded bg-[#ffd166]" />
                {c.legendMill}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-1.5 w-3 rounded bg-[#5ec8e5]" />
                {c.legendBlock}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block h-0 w-3 border-t-2 border-dashed border-[#f6b756]" />
                {c.legendThreat}
              </span>
            </div>
          </div>

          {/* Advantages & Disadvantages lists */}
          <div className="min-w-0 flex-1 space-y-2 text-[11px] leading-snug">
            <div>
              <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[#8ce09e]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{c.advantages}</span>
              </div>
              <ul className="space-y-1">
                {pros.map((line, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-[#e9f2e6]">
                    <span className="mt-[5px] inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#6fd988]" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <div className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[#f2a288]">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>{c.disadvantages}</span>
              </div>
              <ul className="space-y-1">
                {cons.map((line, i) => (
                  <li key={i} className="flex items-start gap-1.5 text-[#f2ded5]">
                    <span className="mt-[5px] inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#e68a6b]" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Predicted continuation */}
        {move.pvLine.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1 border-t border-[#dab986]/15 pt-1.5 text-[10px]">
            <span className="font-semibold text-[#d9c49e]">{pvLabel}:</span>
            <span className="font-mono-tabular text-[#89dce9]">
              {move.pvLine.join(' → ')}
            </span>
          </div>
        )}

        {/* Factor breakdown */}
        <div className="mt-1.5 rounded bg-[#0d0906]/45 px-2 py-1.5">
          <div className="mb-1 text-[9.5px] font-semibold uppercase tracking-wide text-[#dac6a5]">
            {c.breakdownTitle}
          </div>
          <div className="grid grid-cols-3 gap-x-2.5 gap-y-0.5 font-mono-tabular text-[9.5px]">
          {FACTOR_KEYS.map((key) => {
            const val = move.breakdown[key];
            const cls =
              val > 0 ? 'text-[#8ce8a3]' : val < 0 ? 'text-[#f59d87]' : 'text-[#a3937d]';
            return (
              <div key={key} className="flex items-center justify-between gap-1">
                <span className="truncate font-sans text-[#d6c2a0]">{factorLabels[key]}</span>
                <span className={cls}>{fmtSigned(val)}</span>
              </div>
            );
          })}
          <div className="col-span-3 mt-0.5 flex items-center justify-between border-t border-[#dab986]/15 pt-0.5">
            <span className="font-sans font-semibold text-[#f3e5cc]">{totalLabel}</span>
            <span
              className={`font-semibold ${
                move.breakdown.total > 0
                  ? 'text-[#86e39d]'
                  : move.breakdown.total < 0
                  ? 'text-[#f2957e]'
                  : 'text-[#f3e5cc]'
              }`}
            >
              {fmtSigned(move.breakdown.total)}
            </span>
          </div>
          </div>
        </div>

        {/* Play move CTA (when legal on human's turn) */}
        {canPlay && (
          <div className="mt-2.5 flex justify-end">
            <button
              type="button"
              onClick={() => {
                onPlay();
                onClose();
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#f5d08a]/65 bg-gradient-to-b from-[#d8a754] to-[#a9792d] px-3 py-1.5 text-xs font-semibold text-[#1a1109] shadow transition-all hover:brightness-110"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>{c.playBtn}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
