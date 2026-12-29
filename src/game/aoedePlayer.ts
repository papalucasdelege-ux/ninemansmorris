import { DWARF_REMARK_COUNT, DWARF_SITUATION_INDEX } from './story.ts';
import type { DwarfId, Language, SnowWhiteMessage } from './types.ts';

interface ClipPart {
  key: string;
  /** Gap in seconds after this clip before the next clip starts (negative = smooth overlap). */
  gapAfter: number;
}

const VALID_COORDS = new Set([
  'a1', 'd1', 'g1', 'b2', 'd2', 'f2', 'c3', 'd3', 'e3',
  'a4', 'b4', 'c4', 'e4', 'f4', 'g4', 'c5', 'd5', 'e5',
  'b6', 'd6', 'f6', 'a7', 'd7', 'g7',
]);

function extractCoord(notation?: string): string | null {
  if (!notation) return null;
  // Prefer destination coordinate (after -, ~, or ×) so Snow White announces where the piece lands/is taken
  const afterOp = notation.match(/[-–—~×x]\s*([a-g][1-7])\b/i);
  if (afterOp && VALID_COORDS.has(afterOp[1].toLowerCase())) {
    return afterOp[1].toLowerCase();
  }
  const anyMatch = notation.match(/\b([a-g][1-7])\b/i);
  if (anyMatch && VALID_COORDS.has(anyMatch[1].toLowerCase())) {
    return anyMatch[1].toLowerCase();
  }
  return null;
}

const BAKED_CLIP_COUNTS: Partial<Record<SnowWhiteMessage['key'], number>> = {
  mill: 8,
  doubleMill: 8,
  capture: 8,
  playerMill: 8,
  playerCapture: 8,
  grumpyAnger: 8,
  desperation: 8,
  flyingStart: 8,
  takingLead: 6,
  millBlocked: 6,
  nearlyTrapped: 6,
  giantSteps: 3,
  welcome: 6,
  thinking: 6,
  place: 6,
  move: 6,
  throw: 6,
  win: 6,
  lose: 6,
  draw: 6,
};

const TEXT_VARIANT_COUNTS: Partial<Record<SnowWhiteMessage['key'], number>> = {
  mill: 8,
  doubleMill: 8,
  capture: 8,
  playerMill: 8,
  playerCapture: 8,
  grumpyAnger: 8,
  desperation: 8,
  flyingStart: 8,
  takingLead: 6,
  millBlocked: 6,
  nearlyTrapped: 6,
  giantSteps: 3,
  welcome: 6,
  thinking: 6,
  place: 6,
  move: 6,
  throw: 6,
  win: 6,
  lose: 6,
  draw: 6,
};

/**
 * Builds the ordered list of locally baked Aoede MP3 clip keys for any
 * Snow White message. Every event across EN/DE/FR plays 100% offline.
 */
export function buildAoedeSequence(msg: SnowWhiteMessage, lang: Language): ClipPart[] {
  const bakedCount = BAKED_CLIP_COUNTS[msg.key] ?? 6;
  const textCount = TEXT_VARIANT_COUNTS[msg.key] ?? bakedCount;
  const rawIdx = msg.variantIndex ?? msg.id;
  const seq = ((rawIdx % textCount) + textCount) % textCount;
  if (seq >= bakedCount) {
    return [];
  }
  const dwarf: DwarfId = msg.dwarfId ?? 'doc';
  const dwarfKey = `dwarf_${dwarf}`;
  const coord = extractCoord(msg.notation);
  const coordKey = coord ? `coord_${coord}` : null;

  const parts: ClipPart[] = [];
  const push = (key: string, gapAfter = 0.008) => parts.push({ key, gapAfter });

  switch (msg.key) {
    case 'welcome':
      push(`welcome_${seq}`, 0);
      break;
    case 'thinking':
      if (seq === 0) {
        push(dwarfKey, 0.014);
        push('thinking_0_suf', 0);
      } else if (seq === 4) {
        push('thinking_4_pre', 0.012);
        push(dwarfKey, 0.014);
        push('thinking_4_suf', 0);
      } else {
        push(`thinking_${seq}`, 0);
      }
      break;
    case 'place':
      if (seq === 0) {
        push(dwarfKey, 0.012);
        push('place_0_mid', -0.012);
        if (coordKey) push(coordKey, 0);
      } else if (seq === 1) {
        push('place_1_pre', 0.012);
        push(dwarfKey, 0.012);
        push('place_1_mid', -0.012);
        if (coordKey) push(coordKey, 0);
      } else if (seq === 2) {
        push('place_2_pre', 0.012);
        push(dwarfKey, 0.012);
        push('place_2_mid', -0.012);
        if (coordKey) push(coordKey, 0);
      } else if (seq === 3) {
        if (lang === 'en') {
          push('place_3_pre', 0.012);
          push(dwarfKey, 0.012);
          push('place_3_mid', -0.012);
          if (coordKey) push(coordKey, 0);
        } else if (lang === 'de') {
          push('place_3_pre', 0.012);
          push(dwarfKey, 0.012);
          push('place_3_mid', -0.010);
          if (coordKey) push(coordKey, 0.010);
          push('place_3_suf', 0);
        } else {
          push('place_3_pre', -0.010);
          if (coordKey) push(coordKey, 0.010);
          push('place_3_mid', 0.012);
          push(dwarfKey, 0.014);
          push('place_3_suf', 0);
        }
      } else if (seq === 4) {
        if (lang === 'en') {
          push('place_4_pre', -0.010);
          if (coordKey) push(coordKey, 0.014);
          push('place_4_mid', 0.012);
          push(dwarfKey, 0);
        } else if (lang === 'de') {
          push('place_4_pre', 0.012);
          push(dwarfKey, 0.012);
          push('place_4_mid', -0.012);
          if (coordKey) push(coordKey, 0);
        } else {
          push('place_4_pre', -0.010);
          if (coordKey) push(coordKey, 0.012);
          push(dwarfKey, 0.014);
          push('place_4_suf', 0);
        }
      } else {
        if (lang === 'en') {
          push('place_5_pre', -0.010);
          if (coordKey) push(coordKey, 0.010);
          push('place_5_mid', 0.010);
          push(dwarfKey, 0.016);
          push('place_5_suf', 0);
        } else {
          push('place_5_pre', -0.010);
          if (coordKey) push(coordKey, 0.012);
          push(dwarfKey, 0.016);
          push('place_5_suf', 0);
        }
      }
      break;
    case 'move':
      if (seq === 0) {
        push(dwarfKey, 0.012);
        push('move_0_mid', -0.012);
        if (coordKey) push(coordKey, 0);
      } else if (seq === 1) {
        push('move_1_pre', 0.012);
        push(dwarfKey, 0.012);
        push('move_1_mid', -0.012);
        if (coordKey) push(coordKey, 0);
      } else if (seq === 2) {
        push('move_2_pre', 0.012);
        push(dwarfKey, 0.012);
        push('move_2_mid', -0.012);
        if (coordKey) push(coordKey, 0);
      } else if (seq === 3) {
        if (lang === 'fr') {
          push('move_3_pre', -0.010);
          if (coordKey) push(coordKey, 0.012);
          push(dwarfKey, 0.014);
          push('move_3_suf', 0);
        } else {
          push('move_3_pre', 0.012);
          push(dwarfKey, 0.012);
          push('move_3_mid', -0.012);
          if (coordKey) push(coordKey, 0);
        }
      } else if (seq === 4) {
        if (lang === 'en') {
          push('move_4_pre', 0.012);
          push(dwarfKey, 0.012);
          push('move_4_mid', -0.010);
          if (coordKey) push(coordKey, 0.010);
          push('move_4_suf', 0);
        } else {
          push('move_4_pre', -0.010);
          if (coordKey) push(coordKey, 0.012);
          push(dwarfKey, 0.014);
          push('move_4_suf', 0);
        }
      } else {
        push('move_5_pre', -0.010);
        if (coordKey) push(coordKey, 0.012);
        push(dwarfKey, 0.014);
        push('move_5_suf', 0);
      }
      break;
    case 'throw':
      if (seq === 0) {
        push('throw_0_pre', -0.012);
        if (coordKey) push(coordKey, 0.014);
        push(dwarfKey, 0);
      } else if (seq === 1) {
        push('throw_1_pre', -0.012);
        if (coordKey) push(coordKey, 0.014);
        push(dwarfKey, 0);
      } else if (seq === 2) {
        push('throw_2_pre', 0.012);
        push(dwarfKey, 0.012);
        push('throw_2_mid', -0.012);
        if (coordKey) push(coordKey, 0);
      } else if (seq === 3) {
        push('throw_3_pre', -0.012);
        if (coordKey) push(coordKey, 0.014);
        push(dwarfKey, 0);
      } else if (seq === 4) {
        if (lang === 'en') {
          push('throw_4_pre', -0.010);
          if (coordKey) push(coordKey, 0.014);
          push('throw_4_mid', 0.012);
          push(dwarfKey, 0);
        } else {
          push('throw_4_pre', -0.010);
          if (coordKey) push(coordKey, 0.012);
          push(dwarfKey, 0.016);
          push('throw_4_suf', 0);
        }
      } else {
        push('throw_5_pre', -0.010);
        if (coordKey) push(coordKey, 0.012);
        push(dwarfKey, 0.014);
        push('throw_5_suf', 0);
      }
      break;
    case 'mill':
      if (seq >= 3) {
        push(`mill_${seq}`, 0);
      } else if (seq === 0) {
        push('mill_0_pre', -0.012);
        if (coordKey) push(coordKey, 0.016);
        push('mill_0_mid', 0.012);
        push(dwarfKey, 0);
      } else if (seq === 1) {
        push('mill_1_pre', -0.012);
        if (coordKey) push(coordKey, 0.02);
        push('mill_1_mid', 0);
      } else {
        push('mill_2_pre', 0.012);
        push(dwarfKey, 0.012);
        push('mill_2_mid', -0.012);
        if (coordKey) push(coordKey, 0);
      }
      break;
    case 'doubleMill':
      if (seq >= 3) {
        push(`doubleMill_${seq}`, 0);
      } else if (seq === 0) {
        push('doubleMill_0_pre', -0.012);
        if (coordKey) push(coordKey, 0.02);
        push('doubleMill_0_mid', 0);
      } else if (seq === 1) {
        push('doubleMill_1_pre', 0.012);
        push(dwarfKey, 0.012);
        push('doubleMill_1_mid', -0.012);
        if (coordKey) push(coordKey, 0);
      } else {
        push('doubleMill_2_pre', -0.012);
        if (coordKey) push(coordKey, 0);
      }
      break;
    case 'capture':
      if (seq >= 3) {
        push(`capture_${seq}`, 0);
      } else if (seq === 0) {
        push(dwarfKey, 0.012);
        push('capture_0_mid', -0.012);
        if (coordKey) push(coordKey, 0);
      } else if (seq === 1) {
        push('capture_1_pre', 0.012);
        push(dwarfKey, 0.012);
        push('capture_1_mid', -0.010);
        if (coordKey) push(coordKey, 0.010);
        push('capture_1_suf', 0);
      } else {
        push('capture_2_pre', 0.012);
        push(dwarfKey, 0.012);
        push('capture_2_mid', -0.012);
        if (coordKey) push(coordKey, 0);
      }
      break;
    case 'playerMill':
      push(`playerMill_${seq}`, 0);
      break;
    case 'playerCapture':
      if (seq === 0) {
        push('playerCapture_0_pre', 0.012);
        push(dwarfKey, 0.012);
        push('playerCapture_0_suf', 0);
      } else {
        push(`playerCapture_${seq}`, 0);
      }
      break;
    case 'grumpyAnger':
      push(`grumpyAnger_${seq}`, 0);
      break;
    case 'desperation':
      push(`desperation_${seq}`, 0);
      break;
    case 'flyingStart':
      push(`flyingStart_${seq}`, 0);
      break;
    case 'takingLead':
      push(`takingLead_${seq}`, 0);
      break;
    case 'millBlocked':
      push(`millBlocked_${seq}`, 0);
      break;
    case 'nearlyTrapped':
      push(`nearlyTrapped_${seq}`, 0);
      break;
    case 'giantSteps':
      push(`giantSteps_${seq}`, 0);
      break;
    case 'win':
      push(`win_${seq}`, 0);
      break;
    case 'lose':
      push(`lose_${seq}`, 0);
      break;
    case 'draw':
      push(`draw_${seq}`, 0);
      break;
  }

  return parts;
}

/**
 * Trims MP3 encoder delay padding and dead internal word-by-word silence gaps
 * using frame RMS detection with click-free linear crossfades at cut points.
 */
function compactSilenceChannels(
  channels: Float32Array[],
  sampleRate: number,
  isFragment: boolean
): Float32Array[] {
  const len = channels[0]?.length ?? 0;
  if (len < Math.round(sampleRate * 0.08)) return channels;

  const frameSize = Math.max(64, Math.round(sampleRate * 0.01)); // 10ms frames
  const numFrames = Math.ceil(len / frameSize);
  const rmsThreshold = 0.011;
  const silent = new Uint8Array(numFrames);

  for (let f = 0; f < numFrames; f++) {
    const start = f * frameSize;
    const end = Math.min(len, start + frameSize);
    let maxEnergy = 0;
    for (let c = 0; c < channels.length; c++) {
      const data = channels[c];
      let sum = 0;
      for (let i = start; i < end; i++) {
        const s = data[i];
        sum += s * s;
      }
      const rms = Math.sqrt(sum / Math.max(1, end - start));
      if (rms > maxEnergy) maxEnergy = rms;
    }
    if (maxEnergy < rmsThreshold) silent[f] = 1;
  }

  let firstActive = 0;
  while (firstActive < numFrames && silent[firstActive]) firstActive++;
  if (firstActive >= numFrames) return channels;

  let lastActive = numFrames - 1;
  while (lastActive > firstActive && silent[lastActive]) lastActive--;

  const headPad = 1; // ~10ms
  const tailPad = 2; // ~20ms
  const trimStartFrame = Math.max(0, firstActive - headPad);
  const trimEndFrame = Math.min(numFrames - 1, lastActive + tailPad);

  const maxGapFrames = isFragment ? 8 : 12; // >80ms (fragments) or >120ms (full sentences)
  const keepGapFrames = isFragment ? 3 : 6; // keep 30ms or 60ms natural breath

  const keepRanges: Array<{ start: number; end: number }> = [];
  let segStart = trimStartFrame * frameSize;
  let f = trimStartFrame;
  while (f <= trimEndFrame) {
    if (silent[f]) {
      let runEnd = f;
      while (runEnd <= trimEndFrame && silent[runEnd]) runEnd++;
      const runLen = runEnd - f;
      if (runLen > maxGapFrames) {
        const keepFront = Math.floor(keepGapFrames / 2);
        const keepBack = keepGapFrames - keepFront;
        const cutStart = Math.min(len, (f + keepFront) * frameSize);
        const cutEnd = Math.min(len, (runEnd - keepBack) * frameSize);
        if (cutEnd > cutStart) {
          keepRanges.push({ start: segStart, end: cutStart });
          segStart = cutEnd;
        }
      }
      f = runEnd;
    } else {
      f++;
    }
  }
  keepRanges.push({ start: segStart, end: Math.min(len, (trimEndFrame + 1) * frameSize) });

  const xfade = Math.min(Math.round(sampleRate * 0.006), Math.floor(frameSize * 0.75));
  let totalOut = 0;
  for (let i = 0; i < keepRanges.length; i++) {
    const segLen = Math.max(0, keepRanges[i].end - keepRanges[i].start);
    totalOut += i === 0 ? segLen : Math.max(0, segLen - Math.min(xfade, segLen));
  }
  if (totalOut < Math.round(sampleRate * 0.05) || totalOut >= len - frameSize) {
    return channels;
  }

  return channels.map((src) => {
    const out = new Float32Array(totalOut);
    let writePos = 0;
    for (let i = 0; i < keepRanges.length; i++) {
      const { start, end } = keepRanges[i];
      const segLen = Math.max(0, end - start);
      if (segLen === 0) continue;
      if (i > 0 && xfade > 0 && writePos >= xfade && segLen > xfade) {
        const ov = xfade;
        for (let k = 0; k < ov; k++) {
          const w = k / ov;
          const idx = writePos - ov + k;
          out[idx] = out[idx] * (1 - w) + src[start + k] * w;
        }
        out.set(src.subarray(start + ov, end), writePos);
        writePos += segLen - ov;
      } else {
        out.set(src.subarray(start, end), writePos);
        writePos += segLen;
      }
    }
    return writePos < out.length ? out.subarray(0, writePos) : out;
  });
}

/**
 * Lightweight pitch-preserving WSOLA time-scaler (speed > 1.0 speeds up
 * speech smoothly while keeping Snow White's natural soprano pitch intact).
 */
function timeScalePitchPreserved(
  channels: Float32Array[],
  sampleRate: number,
  tempo: number
): Float32Array[] {
  const len = channels[0]?.length ?? 0;
  const winSize = Math.max(256, Math.round(sampleRate * 0.04) & ~1); // ~40ms even window
  if (tempo <= 1.02 || len < winSize * 3) return channels;

  const hopOut = winSize >> 1; // 50% overlap-add
  const hopIn = hopOut * tempo;
  const searchRadius = Math.max(16, Math.round(sampleRate * 0.011)); // ±11ms pitch lock

  const hann = new Float32Array(winSize);
  for (let i = 0; i < winSize; i++) {
    hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / winSize);
  }

  const monoRef = channels[0];
  const expectedOut = Math.max(winSize, Math.ceil((len - winSize) / tempo) + winSize);
  const outputs = channels.map(() => new Float32Array(expectedOut));
  const norm = new Float32Array(expectedOut);

  let inPos = 0;
  let outPos = 0;
  while (outPos + winSize <= expectedOut && inPos + winSize <= len) {
    let bestIn = Math.round(inPos);
    if (outPos > 0) {
      const targetStart = outPos;
      const minS = Math.max(0, bestIn - searchRadius);
      const maxS = Math.min(len - winSize, bestIn + searchRadius);
      const prevTailStart = targetStart;
      const corrLen = hopOut;
      let bestScore = -Infinity;
      let bestOffset = bestIn;
      const step = Math.max(1, Math.floor(sampleRate / 12000));
      for (let cand = minS; cand <= maxS; cand += step) {
        let dot = 0;
        let energy = 0;
        for (let k = 0; k < corrLen; k += step) {
          const a = outputs[0][prevTailStart + k];
          const b = monoRef[cand + k];
          dot += a * b;
          energy += b * b;
        }
        const score = dot / Math.sqrt(energy + 1e-6);
        if (score > bestScore) {
          bestScore = score;
          bestOffset = cand;
        }
      }
      bestIn = bestOffset;
    }

    for (let c = 0; c < channels.length; c++) {
      const src = channels[c];
      const dst = outputs[c];
      for (let i = 0; i < winSize; i++) {
        dst[outPos + i] += src[bestIn + i] * hann[i];
      }
    }
    for (let i = 0; i < winSize; i++) {
      norm[outPos + i] += hann[i];
    }

    outPos += hopOut;
    inPos += hopIn;
  }

  const finalLen = Math.min(expectedOut, outPos + hopOut);
  return outputs.map((dst) => {
    const out = dst.subarray(0, finalLen);
    for (let i = 0; i < finalLen; i++) {
      const n = norm[i];
      if (n > 0.05) out[i] /= n;
    }
    return out;
  });
}

function getClipTempo(key: string, compactedDurSec: number): number {
  if (key.startsWith('dwarf_')) return 1.0;
  if (key.startsWith('coord_')) {
    return compactedDurSec > 0.78 ? 1.14 : 1.0;
  }
  const isFragment = key.endsWith('_pre') || key.endsWith('_mid') || key.endsWith('_suf');
  if (isFragment) {
    if (compactedDurSec > 2.1) return 1.26;
    if (compactedDurSec > 0.95) return 1.18;
    return 1.08;
  }
  // Full sentences
  if (compactedDurSec > 4.2) return 1.20;
  if (compactedDurSec > 2.5) return 1.15;
  return 1.08;
}

function processDecodedBuffer(
  ctx: AudioContext,
  raw: AudioBuffer,
  key: string
): AudioBuffer {
  const isFragment =
    key.startsWith('coord_') ||
    key.startsWith('dwarf_') ||
    key.endsWith('_pre') ||
    key.endsWith('_mid') ||
    key.endsWith('_suf');
  const channels: Float32Array[] = [];
  for (let c = 0; c < raw.numberOfChannels; c++) {
    channels.push(raw.getChannelData(c).slice());
  }

  const compacted = compactSilenceChannels(channels, raw.sampleRate, isFragment);
  const compactedDurSec = (compacted[0]?.length ?? 0) / raw.sampleRate;
  const tempo = getClipTempo(key, compactedDurSec);
  const stretched = timeScalePitchPreserved(compacted, raw.sampleRate, tempo);
  const outLen = stretched[0]?.length ?? 0;
  if (outLen === 0) return raw;

  const outBuf = ctx.createBuffer(stretched.length, outLen, raw.sampleRate);
  for (let c = 0; c < stretched.length; c++) {
    outBuf.copyToChannel(new Float32Array(stretched[c]), c);
  }
  return outBuf;
}

class AoedeLocalPlayer {
  private ctx: AudioContext | null = null;
  private bufferCache = new Map<string, AudioBuffer>();
  private loadingCache = new Map<string, Promise<AudioBuffer | null>>();
  private activeSources: AudioBufferSourceNode[] = [];
  private endTimer: number | null = null;
  private playGen = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Browser will resume on next user gesture
      });
    }
    return this.ctx;
  }

  private async loadClip(lang: Language, key: string): Promise<AudioBuffer | null> {
    const clipLang: Language = key.startsWith('dwarf_') ? 'en' : lang;
    const id = `${clipLang}/${key}`;
    const cached = this.bufferCache.get(id);
    if (cached) return cached;

    const inflight = this.loadingCache.get(id);
    if (inflight) return inflight;

    const promise = (async () => {
      try {
        const res = await fetch(`./audio/snow-white/${clipLang}/${key}.mp3`);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const ctx = this.ensureContext();
        if (!ctx) return null;
        const decoded = await ctx.decodeAudioData(arr);
        const processed = processDecodedBuffer(ctx, decoded, key);
        this.bufferCache.set(id, processed);
        return processed;
      } catch {
        return null;
      } finally {
        this.loadingCache.delete(id);
      }
    })();

    this.loadingCache.set(id, promise);
    return promise;
  }

  private async loadDwarfClip(
    lang: Language,
    dwarf: DwarfId,
    variantIdx: number
  ): Promise<AudioBuffer | null> {
    const idx = ((variantIdx % DWARF_REMARK_COUNT) + DWARF_REMARK_COUNT) % DWARF_REMARK_COUNT;
    const id = `dwarf:${lang}/${dwarf}_${idx}`;
    const cached = this.bufferCache.get(id);
    if (cached) return cached;

    const inflight = this.loadingCache.get(id);
    if (inflight) return inflight;

    const promise = (async () => {
      try {
        const res = await fetch(`./audio/dwarfs/${lang}/${dwarf}_${idx}.mp3`);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const ctx = this.ensureContext();
        if (!ctx) return null;
        // Preserve each dwarf's authentic baked Voice Design rhythm, yawns, sneezes & laughs untouched
        const decoded = await ctx.decodeAudioData(arr);
        this.bufferCache.set(id, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.loadingCache.delete(id);
      }
    })();

    this.loadingCache.set(id, promise);
    return promise;
  }

  /** Preload and decode a dwarf voice clip ahead of time so direction replies start on cue. */
  public preloadDwarfMessage(msg: SnowWhiteMessage, lang: Language): void {
    if (msg.key !== 'dwarfRemark') return;
    const dwarf: DwarfId =
      msg.speaker && msg.speaker !== 'snow-white' ? msg.speaker : msg.dwarfId ?? 'doc';
    const sitIdx =
      msg.dwarfSituation !== undefined
        ? DWARF_SITUATION_INDEX[msg.dwarfSituation]
        : (msg.variantIndex ?? msg.id);
    void this.loadDwarfClip(lang, dwarf, sitIdx);
  }

  public stop(): void {
    this.playGen++;
    if (this.endTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.endTimer);
      this.endTimer = null;
    }
    for (const src of this.activeSources) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // Already stopped
      }
    }
    this.activeSources.length = 0;
  }

  /**
   * Plays a Snow White message 100% locally from baked Aoede MP3 files with
   * silence compaction, natural pitch-preserving pacing, smooth micro-overlaps,
   * and sample-accurate completion notification.
   */
  public async playMessage(
    msg: SnowWhiteMessage,
    lang: Language,
    callbacks?: { onStart?: (durationMs: number) => void; onEnd?: () => void }
  ): Promise<boolean> {
    // Dedicated offline playback for all 126 character-voiced dwarf remarks
    if (msg.key === 'dwarfRemark') {
      const dwarf: DwarfId =
        msg.speaker && msg.speaker !== 'snow-white' ? msg.speaker : msg.dwarfId ?? 'doc';
      const sitIdx =
        msg.dwarfSituation !== undefined
          ? DWARF_SITUATION_INDEX[msg.dwarfSituation]
          : (msg.variantIndex ?? msg.id);

      this.stop();
      const gen = this.playGen;
      const ctx = this.ensureContext();
      if (!ctx) return false;

      const buffer = await this.loadDwarfClip(lang, dwarf, sitIdx);
      if (gen !== this.playGen) return true;
      if (!buffer) return false;

      if (ctx.state === 'suspended') {
        try {
          await Promise.race([
            ctx.resume(),
            new Promise<void>((resolve) => window.setTimeout(resolve, 180)),
          ]);
        } catch {
          // Browser may wait for user gesture
        }
        if (gen !== this.playGen) return true;
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(1.0, ctx.currentTime + 0.015);
      gain.connect(ctx.destination);

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(gain);

      let finished = false;
      const finishOnce = () => {
        if (finished || gen !== this.playGen) return;
        finished = true;
        if (this.endTimer !== null) {
          window.clearTimeout(this.endTimer);
          this.endTimer = null;
        }
        this.activeSources.length = 0;
        callbacks?.onEnd?.();
      };

      src.onended = finishOnce;
      src.start(ctx.currentTime + 0.02);
      this.activeSources.push(src);

      const totalMs = Math.max(400, Math.ceil((buffer.duration + 0.08) * 1000));
      callbacks?.onStart?.(totalMs);
      this.endTimer = window.setTimeout(finishOnce, totalMs + 1500);
      return true;
    }

    const sequence = buildAoedeSequence(msg, lang);
    if (sequence.length === 0) return false;

    this.stop();
    const gen = this.playGen;
    const ctx = this.ensureContext();
    if (!ctx) return false;

    const loaded = await Promise.all(
      sequence.map(async (part) => ({
        part,
        buffer: await this.loadClip(lang, part.key),
      }))
    );

    if (gen !== this.playGen) return true;
    const valid = loaded.filter(
      (entry): entry is { part: ClipPart; buffer: AudioBuffer } => entry.buffer !== null
    );
    if (valid.length === 0) return false;

    // Wait briefly if the browser is still unlocking audio after a user gesture.
    if (ctx.state === 'suspended') {
      try {
        await Promise.race([
          ctx.resume(),
          new Promise<void>((resolve) => window.setTimeout(resolve, 180)),
        ]);
      } catch {
        // Autoplay may still be blocked until the first click/tap
      }
      if (gen !== this.playGen) return true;
    }

    const masterGain = ctx.createGain();
    masterGain.gain.value = 1.0;
    masterGain.connect(ctx.destination);

    let finished = false;
    const finishOnce = () => {
      if (finished || gen !== this.playGen) return;
      finished = true;
      if (this.endTimer !== null) {
        window.clearTimeout(this.endTimer);
        this.endTimer = null;
      }
      this.activeSources.length = 0;
      callbacks?.onEnd?.();
    };

    let cursor = ctx.currentTime + 0.025;
    const startTime = cursor;
    let lastSource: AudioBufferSourceNode | null = null;

    for (let i = 0; i < valid.length; i++) {
      const { part, buffer } = valid[i];
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const partGain = ctx.createGain();
      const dur = buffer.duration;
      const fadeIn = Math.min(0.01, dur * 0.2);
      const fadeOut = Math.min(0.014, dur * 0.2);
      if (i > 0) {
        partGain.gain.setValueAtTime(0.001, cursor);
        partGain.gain.linearRampToValueAtTime(1.0, cursor + fadeIn);
      } else {
        partGain.gain.setValueAtTime(1.0, cursor);
      }
      if (i < valid.length - 1 && dur > fadeOut + fadeIn) {
        partGain.gain.setValueAtTime(1.0, cursor + dur - fadeOut);
        partGain.gain.linearRampToValueAtTime(0.001, cursor + dur);
      }

      src.connect(partGain);
      partGain.connect(masterGain);
      src.start(cursor);
      this.activeSources.push(src);
      lastSource = src;

      const isLast = i === valid.length - 1;
      const stepDelta = isLast ? dur : Math.max(dur * 0.72, dur + part.gapAfter);
      cursor += stepDelta;
    }

    const totalMs = Math.max(250, Math.ceil((cursor - startTime + 0.06) * 1000));
    if (lastSource) {
      lastSource.onended = finishOnce;
    }
    callbacks?.onStart?.(totalMs);
    // Keep a generous backup timer in case Web Audio onended is throttled in a background tab.
    this.endTimer = window.setTimeout(finishOnce, totalMs + 1500);

    return true;
  }
}

export const aoedePlayer = new AoedeLocalPlayer();
