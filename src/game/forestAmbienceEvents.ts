/**
 * Deterministic timeline of wind gusts and flying songbird calls baked directly
 * into `src/assets/sparse_forest_intro.mp3` (duration ~164.52s).
 *
 * FairyTaleForestDirector reads this exact timeline alongside
 * `themeSongs.getIntroPlaybackTime()` so the trees visibly bend during each
 * audible wind gust and the bluebird (0), robin (1), and golden finch (2)
 * glide across the clearing in sync with their own bird calls.
 */

export const INTRO_LOOP_DURATION_SEC = 164.52;

export interface WindGustEvent {
  /** Seconds into the intro loop when the breeze starts rising */
  start: number;
  /** Seconds into the intro loop at peak gust intensity */
  peak: number;
  /** Seconds into the intro loop when the gust settles back to calm */
  end: number;
  /** Relative gust intensity (0..1) */
  strength: number;
}

export interface BirdFlightEvent {
  /** 0 = bluebird, 1 = red-breasted robin, 2 = golden finch */
  birdIdx: 0 | 1 | 2;
  /** Seconds into the intro loop when the bird enters frame */
  start: number;
  /** Total visible crossing duration in seconds */
  dur: number;
  /** True when swooping visibly over the board; false for high clearing arc */
  overBoard: boolean;
  /** Direction of flight across the clearing */
  fromLeft: boolean;
  /** Seconds after `start` when the primary bird call sounds */
  callOffset: number;
}

export const WIND_GUSTS: WindGustEvent[] = [
  { start: 1.5, peak: 5.5, end: 11.0, strength: 0.52 },
  { start: 16.0, peak: 21.5, end: 28.0, strength: 0.78 },
  { start: 33.5, peak: 38.0, end: 44.5, strength: 0.62 },
  { start: 49.0, peak: 55.0, end: 62.5, strength: 0.92 },
  { start: 67.5, peak: 72.0, end: 78.0, strength: 0.58 },
  { start: 84.0, peak: 90.0, end: 97.0, strength: 0.86 },
  { start: 102.5, peak: 107.0, end: 113.5, strength: 0.66 },
  { start: 119.0, peak: 125.0, end: 132.5, strength: 0.95 },
  { start: 137.5, peak: 142.5, end: 149.0, strength: 0.7 },
  { start: 152.5, peak: 157.5, end: 163.5, strength: 0.55 },
];

export const BIRD_FLIGHTS: BirdFlightEvent[] = [
  { birdIdx: 0, start: 2.2, dur: 6.2, overBoard: true, fromLeft: true, callOffset: 1.7 },
  { birdIdx: 1, start: 9.8, dur: 6.0, overBoard: false, fromLeft: false, callOffset: 1.9 },
  { birdIdx: 2, start: 17.5, dur: 5.8, overBoard: true, fromLeft: true, callOffset: 1.5 },
  { birdIdx: 0, start: 25.0, dur: 6.4, overBoard: false, fromLeft: false, callOffset: 2.0 },
  { birdIdx: 1, start: 32.8, dur: 5.9, overBoard: true, fromLeft: false, callOffset: 1.6 },
  { birdIdx: 2, start: 40.5, dur: 6.1, overBoard: false, fromLeft: true, callOffset: 1.8 },
  { birdIdx: 0, start: 48.6, dur: 6.3, overBoard: true, fromLeft: true, callOffset: 1.7 },
  { birdIdx: 2, start: 56.4, dur: 5.7, overBoard: true, fromLeft: false, callOffset: 1.4 },
  { birdIdx: 1, start: 64.0, dur: 6.2, overBoard: false, fromLeft: true, callOffset: 1.9 },
  { birdIdx: 0, start: 72.2, dur: 6.0, overBoard: true, fromLeft: false, callOffset: 1.6 },
  { birdIdx: 2, start: 80.0, dur: 5.8, overBoard: false, fromLeft: true, callOffset: 1.7 },
  { birdIdx: 1, start: 88.2, dur: 6.4, overBoard: true, fromLeft: true, callOffset: 1.8 },
  { birdIdx: 0, start: 96.5, dur: 6.1, overBoard: false, fromLeft: false, callOffset: 2.0 },
  { birdIdx: 2, start: 104.2, dur: 5.9, overBoard: true, fromLeft: false, callOffset: 1.5 },
  { birdIdx: 1, start: 112.0, dur: 6.2, overBoard: true, fromLeft: true, callOffset: 1.7 },
  { birdIdx: 0, start: 120.5, dur: 6.0, overBoard: false, fromLeft: true, callOffset: 1.8 },
  { birdIdx: 2, start: 128.4, dur: 5.8, overBoard: true, fromLeft: true, callOffset: 1.5 },
  { birdIdx: 1, start: 136.5, dur: 6.3, overBoard: false, fromLeft: false, callOffset: 1.9 },
  { birdIdx: 0, start: 145.0, dur: 6.1, overBoard: true, fromLeft: false, callOffset: 1.6 },
  { birdIdx: 2, start: 153.2, dur: 5.9, overBoard: true, fromLeft: true, callOffset: 1.5 },
  { birdIdx: 1, start: 158.0, dur: 5.6, overBoard: false, fromLeft: false, callOffset: 1.4 },
];

/**
 * Evaluates smooth wind gust strength (0..1) at a given second inside the loop.
 */
export function sampleWindGust(sec: number): number {
  let g = 0;
  for (let i = 0; i < WIND_GUSTS.length; i++) {
    const ev = WIND_GUSTS[i];
    if (sec < ev.start || sec > ev.end) continue;
    let env: number;
    if (sec <= ev.peak) {
      const u = (sec - ev.start) / Math.max(0.001, ev.peak - ev.start);
      env = Math.sin(u * Math.PI * 0.5);
      env *= env;
    } else {
      const u = (sec - ev.peak) / Math.max(0.001, ev.end - ev.peak);
      env = Math.cos(u * Math.PI * 0.5);
      env *= env;
    }
    const val = env * ev.strength;
    if (val > g) g = val;
  }
  return g;
}
