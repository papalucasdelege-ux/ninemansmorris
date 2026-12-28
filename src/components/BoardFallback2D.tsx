import {
  DIAGONAL_EDGES,
  NODE_GRID_COORDS,
  NODE_LABELS,
  STANDARD_EDGES,
  VARIANT_INFO,
  WOOD_THEMES,
} from '../game/constants.ts';
import {
  AI_EVENT_HEX,
  AI_EVENT_OPACITY,
  AI_EVENT_PRIORITY,
} from '../game/calcColors.ts';
import { TRANSLATIONS } from '../game/i18n.ts';
import type { AiEventKind, HudSnapshot } from '../game/types.ts';

interface BoardFallback2DProps {
  snapshot: HudSnapshot;
  onNodeClick: (node: number) => void;
}

/**
 * Sparse two-wood SVG fallback over pure black void (shown only when WebGL is unavailable/lost).
 */
export function BoardFallback2D({ snapshot, onNodeClick }: BoardFallback2DProps) {
  const theme = WOOD_THEMES[snapshot.woodTheme];
  const hasDiagonals = VARIANT_INFO[snapshot.rules.variant].hasDiagonals;

  const isWalnutField = theme.boardField === 'walnut';
  const fieldColor = isWalnutField
    ? '#1e1e1d'
    : theme.boardField === 'birch'
    ? '#e2c57f'
    : '#d9b168';
  const frameColor =
    theme.boardFrame === 'maple'
      ? '#d9b168'
      : theme.boardFrame === 'cherry'
      ? '#6b2c20'
      : '#2b2b29';
  const lineColor = frameColor;

  const toSvg = (col: number, row: number): [number, number] => [80 + col * 73.3, 80 + row * 73.3];

  const renderEdgeGroove = ([a, b]: readonly [number, number], key: string) => {
    const [ax, ay] = toSvg(NODE_GRID_COORDS[a][0], NODE_GRID_COORDS[a][1]);
    const [bx, by] = toSvg(NODE_GRID_COORDS[b][0], NODE_GRID_COORDS[b][1]);
    return (
      <line
        key={key}
        x1={ax}
        y1={ay}
        x2={bx}
        y2={by}
        stroke="#120b07"
        strokeWidth={13}
        strokeLinecap="square"
      />
    );
  };

  const renderEdgeInlay = ([a, b]: readonly [number, number], key: string) => {
    const [ax, ay] = toSvg(NODE_GRID_COORDS[a][0], NODE_GRID_COORDS[a][1]);
    const [bx, by] = toSvg(NODE_GRID_COORDS[b][0], NODE_GRID_COORDS[b][1]);
    return (
      <line
        key={key}
        x1={ax}
        y1={ay}
        x2={bx}
        y2={by}
        stroke={lineColor}
        strokeWidth={9}
        strokeLinecap="square"
      />
    );
  };

  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black p-4 pb-28 pt-20">
      <div className="relative w-full max-w-[min(82vw,68vh)] aspect-square">
        <svg viewBox="0 0 600 600" className="w-full h-full">
          {/* Thin outer dark frame + crisp hairline seam + wide bright playfield margin */}
          <rect x="6" y="6" width="588" height="588" fill={frameColor} />
          <rect x="22" y="22" width="556" height="556" fill="#0d0906" />
          <rect x="25" y="25" width="550" height="550" fill={fieldColor} />

          {/* Slightly wider recessed dark shadow groove creates tiny side gaps against bright wood */}
          {STANDARD_EDGES.map((e, i) => renderEdgeGroove(e, `std-g-${i}`))}
          {hasDiagonals && DIAGONAL_EDGES.map((e, i) => renderEdgeGroove(e, `diag-g-${i}`))}

          {/* Solid continuous inlaid brown wood lines filling all intersections */}
          {STANDARD_EDGES.map((e, i) => renderEdgeInlay(e, `std-${i}`))}
          {hasDiagonals && DIAGONAL_EDGES.map((e, i) => renderEdgeInlay(e, `diag-${i}`))}

          {snapshot.activeMillLines.map((line, i) => {
            const [ax, ay] = toSvg(NODE_GRID_COORDS[line[0]][0], NODE_GRID_COORDS[line[0]][1]);
            const [cx, cy] = toSvg(NODE_GRID_COORDS[line[2]][0], NODE_GRID_COORDS[line[2]][1]);
            return (
              <line
                key={`mill-${i}`}
                x1={ax}
                y1={ay}
                x2={cx}
                y2={cy}
                stroke="#efc36e"
                strokeWidth={11}
                strokeLinecap="square"
                opacity={0.62}
              />
            );
          })}

          {NODE_GRID_COORDS.map(([col, row], idx) => {
            const [cx, cy] = toSvg(col, row);
            const cell = snapshot.board[idx];
            const isSelected = snapshot.selectedNode === idx;
            const isValid =
              snapshot.showValidTargets &&
              snapshot.selectedNode !== null &&
              snapshot.validTargets.includes(idx);
            const isCapturable = snapshot.capturableNodes.includes(idx);
            const isHint =
              snapshot.hint?.move.to === idx || snapshot.hint?.move.from === idx;

            return (
              <g key={idx} onClick={() => onNodeClick(idx)} style={{ cursor: 'pointer' }}>
                <rect x={cx - 28} y={cy - 28} width={56} height={56} fill="transparent" />

                {isSelected && (
                  <circle cx={cx} cy={cy} r={22} fill="#e6c785" opacity={0.42} />
                )}
                {isCapturable && (
                  <circle cx={cx} cy={cy} r={22} fill="#c9624c" opacity={0.55} />
                )}
                {isHint && (
                  <circle cx={cx} cy={cy} r={22} fill="#78c7d4" opacity={0.48} />
                )}
                {isValid && !cell && (
                  <circle cx={cx} cy={cy} r={22} fill="#88b88a" opacity={0.44} />
                )}
                {cell && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={22}
                    fill={
                      cell === 'light'
                        ? isWalnutField
                          ? frameColor
                          : fieldColor
                        : isWalnutField
                        ? fieldColor
                        : lineColor
                    }
                    stroke="#120b07"
                    strokeWidth={1.5}
                  />
                )}
                {snapshot.showCoordinates && (
                  <text
                    x={cx}
                    y={cy + 36}
                    textAnchor="middle"
                    fontSize={10}
                    fill={isWalnutField ? '#f4e3c4' : '#3b2617'}
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {NODE_LABELS[idx]}
                  </text>
                )}
              </g>
            );
          })}

          {/* Vivid multicolor AI calculation arc overlay (clean step-by-step or full ms web) */}
          {snapshot.showCalcLines &&
            (() => {
              const isStep = snapshot.calcViewMode === 'step' && snapshot.calcStepsForFallback;
              const sourceEvents = isStep
                ? snapshot.calcStepsForFallback!.slice(
                    Math.max(0, snapshot.calcStepIndex - 2),
                    snapshot.calcStepIndex + 1
                  )
                : snapshot.calcEventsForFallback
                ? snapshot.calcEventsForFallback.filter((ev) => ev.timeMs <= snapshot.calcCursorMs)
                : [];
              if (sourceEvents.length === 0) return null;

              const activeIdx = isStep ? sourceEvents.length - 1 : -1;
              const nodeBestKind = new Map<number, AiEventKind>();
              const kindSource = isStep ? [sourceEvents[activeIdx]] : sourceEvents;
              for (const ev of kindSource) {
                for (const n of [ev.to, ev.from, ev.parentTo]) {
                  if (n === null) continue;
                  const prev = nodeBestKind.get(n);
                  if (!prev || AI_EVENT_PRIORITY[ev.kind] > AI_EVENT_PRIORITY[prev]) {
                    nodeBestKind.set(n, ev.kind);
                  }
                }
              }
              return (
                <g pointerEvents="none">
                  {Array.from(nodeBestKind.entries()).map(([n, kind]) => {
                    const [nx, ny] = toSvg(NODE_GRID_COORDS[n][0], NODE_GRID_COORDS[n][1]);
                    return (
                      <circle
                        key={`calc-node-${n}`}
                        cx={nx}
                        cy={ny}
                        r={isStep ? 12 : 10}
                        fill="none"
                        stroke={AI_EVENT_HEX[kind]}
                        strokeWidth={isStep ? 2.6 : 2}
                        strokeOpacity={isStep ? 0.95 : 0.85}
                      />
                    );
                  })}
                  {sourceEvents.map((ev, i) => {
                    const [bx, by] = toSvg(NODE_GRID_COORDS[ev.to][0], NODE_GRID_COORDS[ev.to][1]);
                    const srcNode = ev.from !== null ? ev.from : ev.parentTo;
                    const [ax, ay] =
                      srcNode !== null
                        ? toSvg(NODE_GRID_COORDS[srcNode][0], NODE_GRID_COORDS[srcNode][1])
                        : [ev.player === 'light' ? 16 : 584, 300];
                    const mx = (ax + bx) / 2;
                    const my = (ay + by) / 2 - (18 + (isStep ? 12 : ev.depth * 10)) * (i % 2 === 0 ? 1 : 0.7);
                    const isActiveStep = isStep && i === activeIdx;
                    const isTrailStep = isStep && i < activeIdx;
                    return (
                      <path
                        key={`calc-${i}`}
                        d={`M ${ax} ${ay} Q ${mx} ${my} ${bx} ${by}`}
                        fill="none"
                        stroke={AI_EVENT_HEX[ev.kind]}
                        strokeWidth={isActiveStep ? 3.2 : ev.kind === 'best' ? 2.6 : 1.35}
                        strokeOpacity={
                          isActiveStep
                            ? 0.96
                            : isTrailStep
                            ? i === activeIdx - 1
                              ? 0.28
                              : 0.14
                            : AI_EVENT_OPACITY[ev.kind]
                        }
                      />
                    );
                  })}
                </g>
              );
            })()}
        </svg>
        {snapshot.webglError && (
          <p className="mt-2 text-center text-xs text-[#cbb89b]">
            {TRANSLATIONS[snapshot.language].fallbackNotice(snapshot.webglError)}
          </p>
        )}
      </div>
    </div>
  );
}
