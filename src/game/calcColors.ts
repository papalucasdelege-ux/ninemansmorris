import type { AiEventKind } from './types.ts';

/**
 * High-chroma, deeply separated hues so overlapping calculation layers stay
 * unmistakably multicolored on both the bright maple board and the black void.
 */
export const AI_EVENT_HEX: Record<AiEventKind, string> = {
  best: '#ffb703',    // Vivid amber gold — new best line / chosen move
  mill: '#00c8e8',    // Saturated cyan — mill-forming branch
  capture: '#ff2d46', // Vivid crimson — capture branch
  cutoff: '#a838ff',  // Rich electric violet — alpha-beta pruned cutoff
  root: '#00d46a',    // Crisp emerald green — root candidate move
  explore: '#1d7dff', // Strong royal cobalt — deeper exploratory branch
};

export const AI_EVENT_RGB: Record<AiEventKind, [number, number, number]> = {
  best: [1.0, 0.718, 0.012],
  mill: [0.0, 0.784, 0.91],
  capture: [1.0, 0.176, 0.275],
  cutoff: [0.659, 0.22, 1.0],
  root: [0.0, 0.831, 0.416],
  explore: [0.114, 0.49, 1.0],
};

export const AI_EVENT_INT: Record<AiEventKind, number> = {
  best: 0xffb703,
  mill: 0x00c8e8,
  capture: 0xff2d46,
  cutoff: 0xa838ff,
  root: 0x00d46a,
  explore: 0x1d7dff,
};

export const AI_EVENT_OPACITY: Record<AiEventKind, number> = {
  best: 0.96,
  mill: 0.82,
  capture: 0.88,
  cutoff: 0.66,
  root: 0.68,
  explore: 0.36,
};

export const AI_EVENT_PRIORITY: Record<AiEventKind, number> = {
  best: 6,
  capture: 5,
  mill: 4,
  cutoff: 3,
  root: 2,
  explore: 1,
};

export const AI_EVENT_ORDER: AiEventKind[] = [
  'best',
  'mill',
  'capture',
  'cutoff',
  'root',
  'explore',
];

/** CSS gradient representing normalized score ranking: Red (best, 1.0) -> Violet (worst, 0.0). */
export const RAINBOW_GRADIENT_CSS =
  'linear-gradient(to right, #ff2424 0%, #ff8c00 18%, #ffe100 34%, #28cf3e 52%, #00cfe8 68%, #266dff 84%, #8f1cff 100%)';

function hslToRgb(hDeg: number, s: number, l: number): [number, number, number] {
  const h = ((hDeg % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) {
    r = c;
    g = x;
  } else if (h < 120) {
    r = x;
    g = c;
  } else if (h < 180) {
    g = c;
    b = x;
  } else if (h < 240) {
    g = x;
    b = c;
  } else if (h < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  return [r + m, g + m, b + m];
}

/** Map normalized score (1 = best red 0deg, 0 = worst violet 275deg) to RGB [0..1]. */
export function rainbowNormToRgb(norm: number): [number, number, number] {
  const n = Math.max(0, Math.min(1, norm));
  const hue = (1 - n) * 275;
  return hslToRgb(hue, 0.94, 0.54);
}

/** Map normalized score (1 = best red 0deg, 0 = worst violet 275deg) to #rrggbb. */
export function rainbowNormToHex(norm: number): string {
  const [r, g, b] = rainbowNormToRgb(norm);
  const toHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v * 255)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

