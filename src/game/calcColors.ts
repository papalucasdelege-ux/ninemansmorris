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
