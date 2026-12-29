import type { GameVariant, Player, RuleConfig, WoodThemeId } from './types.ts';

export const NODE_COUNT = 24;

// 7x7 logical board coordinates (col 0..6 left-to-right, row 0..6 back-to-front)
export const NODE_GRID_COORDS: ReadonlyArray<[number, number]> = [
  // Outer ring (0..7)
  [0, 0], // 0: a7
  [3, 0], // 1: d7
  [6, 0], // 2: g7
  [6, 3], // 3: g4
  [6, 6], // 4: g1
  [3, 6], // 5: d1
  [0, 6], // 6: a1
  [0, 3], // 7: a4
  // Middle ring (8..15)
  [1, 1], // 8: b6
  [3, 1], // 9: d6
  [5, 1], // 10: f6
  [5, 3], // 11: f4
  [5, 5], // 12: f2
  [3, 5], // 13: d2
  [1, 5], // 14: b2
  [1, 3], // 15: b4
  // Inner ring (16..23)
  [2, 2], // 16: c5
  [3, 2], // 17: d5
  [4, 2], // 18: e5
  [4, 3], // 19: e4
  [4, 4], // 20: e3
  [3, 4], // 21: d3
  [2, 4], // 22: c3
  [2, 3], // 23: c4
];

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];

export const NODE_LABELS: ReadonlyArray<string> = NODE_GRID_COORDS.map(
  ([col, row]) => `${FILES[col]}${7 - row}`
);

// Board spacing in 3D world units
export const BOARD_GRID_STEP = 1.15;
export const PIECE_RADIUS = 0.388; // outer radius of carved wooden game pieces (diameter = 0.776)
export const GROUND_Y = -0.068; // woodland clearing meadow ground plane height
export const BOARD_SURFACE_Y = 0.36; // top face of inlaid wood playfield
export const BOARD_HALF_SIZE = 4.18; // wider bright wood margin around outer line (±3.45 -> 0.73 margin)
export const BOARD_OUTER_HALF_SIZE = 4.5; // thinner dark outer frame (~0.29 rail + subtle inlay gap)

export const NODE_WORLD_POS: ReadonlyArray<[number, number]> = NODE_GRID_COORDS.map(
  ([col, row]) => [(col - 3) * BOARD_GRID_STEP, (row - 3) * BOARD_GRID_STEP]
);

// Standard 9 Men's Morris & Lasker edges (32 edges)
export const STANDARD_EDGES: ReadonlyArray<[number, number]> = [
  // Outer square
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0],
  // Middle square
  [8, 9], [9, 10], [10, 11], [11, 12], [12, 13], [13, 14], [14, 15], [15, 8],
  // Inner square
  [16, 17], [17, 18], [18, 19], [19, 20], [20, 21], [21, 22], [22, 23], [23, 16],
  // Orthogonal mid-spokes
  [1, 9], [9, 17],
  [3, 11], [11, 19],
  [5, 13], [13, 21],
  [7, 15], [15, 23],
];

// Additional diagonal edges for Twelve Men's Morris / Morabaraba (+8 edges)
export const DIAGONAL_EDGES: ReadonlyArray<[number, number]> = [
  [0, 8], [8, 16],
  [2, 10], [10, 18],
  [4, 12], [12, 20],
  [6, 14], [14, 22],
];

// Standard 16 mill triplets
export const STANDARD_MILLS: ReadonlyArray<[number, number, number]> = [
  // Outer square
  [0, 1, 2], [2, 3, 4], [4, 5, 6], [6, 7, 0],
  // Middle square
  [8, 9, 10], [10, 11, 12], [12, 13, 14], [14, 15, 8],
  // Inner square
  [16, 17, 18], [18, 19, 20], [20, 21, 22], [22, 23, 16],
  // Cross spokes
  [1, 9, 17], [3, 11, 19], [5, 13, 21], [7, 15, 23],
];

// Additional 4 diagonal mill triplets for Morabaraba / 12 Men's Morris
export const DIAGONAL_MILLS: ReadonlyArray<[number, number, number]> = [
  [0, 8, 16],
  [2, 10, 18],
  [4, 12, 20],
  [6, 14, 22],
];

function buildAdjacency(edges: ReadonlyArray<[number, number]>): number[][] {
  const adj: number[][] = Array.from({ length: NODE_COUNT }, () => []);
  for (const [a, b] of edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  return adj;
}

export const ADJ_STANDARD: ReadonlyArray<ReadonlyArray<number>> = buildAdjacency(STANDARD_EDGES);
export const ADJ_WITH_DIAGONALS: ReadonlyArray<ReadonlyArray<number>> = buildAdjacency([
  ...STANDARD_EDGES,
  ...DIAGONAL_EDGES,
]);

export const ALL_MILLS_WITH_DIAGONALS: ReadonlyArray<[number, number, number]> = [
  ...STANDARD_MILLS,
  ...DIAGONAL_MILLS,
];

function buildNodeMills(mills: ReadonlyArray<[number, number, number]>): number[][][] {
  const map: number[][][] = Array.from({ length: NODE_COUNT }, () => []);
  for (const mill of mills) {
    for (const node of mill) {
      map[node].push([mill[0], mill[1], mill[2]]);
    }
  }
  return map;
}

export const NODE_MILLS_STANDARD: ReadonlyArray<ReadonlyArray<ReadonlyArray<number>>> =
  buildNodeMills(STANDARD_MILLS);
export const NODE_MILLS_WITH_DIAGONALS: ReadonlyArray<ReadonlyArray<ReadonlyArray<number>>> =
  buildNodeMills(ALL_MILLS_WITH_DIAGONALS);

export const VARIANT_INFO: Record<
  GameVariant,
  {
    name: string;
    germanName: string;
    pieces: number;
    hasDiagonals: boolean;
    canMoveDuringPlacing: boolean;
    description: string;
  }
> = {
  classic9: {
    name: "Nine Men's Morris",
    germanName: 'Mühle',
    pieces: 9,
    hasDiagonals: false,
    canMoveDuringPlacing: false,
    description: 'Traditional 9-piece game across three concentric squares.',
  },
  lasker10: {
    name: 'Lasker Morris',
    germanName: 'Lasker-Mühle',
    pieces: 10,
    hasDiagonals: false,
    canMoveDuringPlacing: true,
    description: '10 pieces each; players may either place or slide from the very first turn.',
  },
  morabaraba12: {
    name: "Twelve Men's Morris",
    germanName: 'Große Mühle',
    pieces: 12,
    hasDiagonals: true,
    canMoveDuringPlacing: false,
    description: '12 pieces each with corner diagonals creating 20 possible mills.',
  },
};

export const DEFAULT_RULES: RuleConfig = {
  variant: 'classic9',
  allowFlying: true,
  allowCaptureFromMillWhenAllInMill: true,
  enableThreefoldRepetition: true,
  enableFiftyMoveDraw: true,
};

export interface WoodThemePalette {
  id: WoodThemeId;
  label: string;
  boardField: 'maple' | 'walnut' | 'birch';
  boardFrame: 'walnut' | 'maple' | 'cherry';
  inlayLineHex: number;
  inlayStringHex: number;
  lightPieceHex: number;
  lightPieceAccentHex: number;
  darkPieceHex: number;
  darkPieceAccentHex: number;
  brassHex: number;
  socketWellHex: number;
  feltHex: number;
  swatchLight: string;
  swatchDark: string;
}

export const WOOD_THEMES: Record<WoodThemeId, WoodThemePalette> = {
  'maple-walnut': {
    id: 'maple-walnut',
    label: 'Maple & Wengé',
    boardField: 'maple',
    boardFrame: 'walnut',
    inlayLineHex: 0x1d1815,
    inlayStringHex: 0xe6cda2,
    lightPieceHex: 0xe8cfa2,
    lightPieceAccentHex: 0xc29e68,
    darkPieceHex: 0x191512,
    darkPieceAccentHex: 0x2d2621,
    brassHex: 0xd0a456,
    socketWellHex: 0x0f0c0a,
    feltHex: 0x26382b,
    swatchLight: '#d9b168',
    swatchDark: '#221c19',
  },
  'walnut-maple': {
    id: 'walnut-maple',
    label: 'Wengé & Maple',
    boardField: 'walnut',
    boardFrame: 'maple',
    inlayLineHex: 0xecd4ab,
    inlayStringHex: 0x251f1c,
    lightPieceHex: 0xf1dfc0,
    lightPieceAccentHex: 0xcfb07b,
    darkPieceHex: 0x14100e,
    darkPieceAccentHex: 0x28211d,
    brassHex: 0xd9b166,
    socketWellHex: 0x0d0a08,
    feltHex: 0x3a241c,
    swatchLight: '#221c19',
    swatchDark: '#d9b168',
  },
  'birch-cherry': {
    id: 'birch-cherry',
    label: 'Birch & Cherry',
    boardField: 'birch',
    boardFrame: 'cherry',
    inlayLineHex: 0x4f1f18,
    inlayStringHex: 0xf0e1c6,
    lightPieceHex: 0xf3e8d2,
    lightPieceAccentHex: 0xd6c09d,
    darkPieceHex: 0x592219,
    darkPieceAccentHex: 0x7b3527,
    brassHex: 0xcfa45b,
    socketWellHex: 0x361611,
    feltHex: 0x25323d,
    swatchLight: '#e2c57f',
    swatchDark: '#742e23',
  },
};

export const OPPONENT: Record<Player, Player> = {
  light: 'dark',
  dark: 'light',
};

export function getPlayerLabel(player: Player): string {
  return player === 'light' ? 'White' : 'Black';
}

export function getPlayerShortLabel(player: Player): string {
  return player === 'light' ? 'White' : 'Black';
}
