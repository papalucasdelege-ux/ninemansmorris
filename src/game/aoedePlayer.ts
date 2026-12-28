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

const EVENT_VARIANT_COUNTS: Partial<Record<SnowWhiteMessage['key'], number>> = {
  mill: 8,
  doubleMill: 8,
  capture: 8,
  playerMill: 8,
  playerCapture: 8,
  grumpyAnger: 8,
  desperation: 8,
  flyingStart: 8,
  takingLead: 4,
  millBlocked: 4,
  nearlyTrapped: 4,
};

/**
 * Builds the ordered list of locally baked Aoede MP3 clip keys for any
 * Snow White message. No artificial stitched fillers are inserted, and
 * natural micro-overlaps keep multi-part lines sounding fluid and connected.
 */
export function buildAoedeSequence(msg: SnowWhiteMessage, _lang: Language): ClipPart[] {
  const count = EVENT_VARIANT_COUNTS[msg.key] ?? 3;
  const seq = (((msg.variantIndex ?? msg.id) % count) + count) % count;
  const dwarf: DwarfId = msg.dwarfId ?? 'doc';
  const dwarfKey = `dwarf_${dwarf}`;
  const coord = extractCoord(msg.notation);
  const coordKey = coord ? `coord_${coord}` : null;

  const parts: ClipPart[] = [];
  const push = (key: string, gapAfter = 0.035) => parts.push({ key, gapAfter });

  switch (msg.key) {
    case 'welcome':
      push(`welcome_${seq}`, 0);
      break;
    case 'thinking':
      if (seq === 0) {
        push(dwarfKey, 0.04);
        push('thinking_0_suf', 0);
      } else {
        push(`thinking_${seq}`, 0);
      }
      break;
    case 'place':
      if (seq === 0) {
        push(dwarfKey, 0.04);
        push('place_0_mid', 0.035);
        if (coordKey) push(coordKey, 0);
      } else if (seq === 1) {
        push('place_1_pre', 0.03);
        push(dwarfKey, 0.04);
        push('place_1_mid', 0.035);
        if (coordKey) push(coordKey, 0);
      } else {
        push('place_2_pre', 0.03);
        push(dwarfKey, 0.04);
        push('place_2_mid', 0.035);
        if (coordKey) push(coordKey, 0);
      }
      break;
    case 'move':
      if (seq === 0) {
        push(dwarfKey, 0.04);
        push('move_0_mid', 0.035);
        if (coordKey) push(coordKey, 0);
      } else if (seq === 1) {
        push('move_1_pre', 0.03);
        push(dwarfKey, 0.04);
        push('move_1_mid', 0.035);
        if (coordKey) push(coordKey, 0);
      } else {
        push('move_2_pre', 0.03);
        push(dwarfKey, 0.04);
        push('move_2_mid', 0.035);
        if (coordKey) push(coordKey, 0);
      }
      break;
    case 'throw':
      if (seq === 0) {
        push('throw_0_pre', 0.035);
        if (coordKey) push(coordKey, 0.04);
        push(dwarfKey, 0);
      } else if (seq === 1) {
        push('throw_1_pre', 0.035);
        if (coordKey) push(coordKey, 0.04);
        push(dwarfKey, 0);
      } else {
        push('throw_2_pre', 0.03);
        push(dwarfKey, 0.04);
        push('throw_2_mid', 0.035);
        if (coordKey) push(coordKey, 0);
      }
      break;
    case 'mill':
      if (seq >= 3) {
        push(`mill_${seq}`, 0);
      } else if (seq === 0) {
        push('mill_0_pre', 0.035);
        if (coordKey) push(coordKey, 0.04);
        push('mill_0_mid', 0.035);
        push(dwarfKey, 0);
      } else if (seq === 1) {
        push('mill_1_pre', 0.035);
        if (coordKey) push(coordKey, 0.045);
        push('mill_1_mid', 0);
      } else {
        push('mill_2_pre', 0.035);
        push(dwarfKey, 0.035);
        push('mill_2_mid', 0.035);
        if (coordKey) push(coordKey, 0);
      }
      break;
    case 'doubleMill':
      if (seq >= 3) {
        push(`doubleMill_${seq}`, 0);
      } else if (seq === 0) {
        push('doubleMill_0_pre', 0.035);
        if (coordKey) push(coordKey, 0.045);
        push('doubleMill_0_mid', 0);
      } else if (seq === 1) {
        push('doubleMill_1_pre', 0.03);
        push(dwarfKey, 0.04);
        push('doubleMill_1_mid', 0.035);
        if (coordKey) push(coordKey, 0);
      } else {
        push('doubleMill_2_pre', 0.035);
        if (coordKey) push(coordKey, 0);
      }
      break;
    case 'capture':
      if (seq >= 3) {
        push(`capture_${seq}`, 0);
      } else if (seq === 0) {
        push(dwarfKey, 0.04);
        push('capture_0_mid', 0.035);
        if (coordKey) push(coordKey, 0);
      } else if (seq === 1) {
        push('capture_1_pre', 0.03);
        push(dwarfKey, 0.04);
        push('capture_1_mid', 0.035);
        if (coordKey) push(coordKey, 0.03);
        push('capture_1_suf', 0);
      } else {
        push('capture_2_pre', 0.035);
        push(dwarfKey, 0.04);
        push('capture_2_mid', 0.035);
        if (coordKey) push(coordKey, 0);
      }
      break;
    case 'playerMill':
      push(`playerMill_${seq}`, 0);
      break;
    case 'playerCapture':
      if (seq === 0) {
        push('playerCapture_0_pre', 0.035);
        push(dwarfKey, 0.04);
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

  public stop(): void {
    this.playGen++;
    if (this.endTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.endTimer);
      this.endTimer = null;
    }
    for (const src of this.activeSources) {
      try {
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
   * smooth micro-crossfades between dynamic fragments so speech stays fluid.
   */
  public async playMessage(
    msg: SnowWhiteMessage,
    lang: Language,
    callbacks?: { onStart?: () => void; onEnd?: () => void }
  ): Promise<boolean> {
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

    const masterGain = ctx.createGain();
    masterGain.gain.value = 1.0;
    masterGain.connect(ctx.destination);

    let cursor = ctx.currentTime + 0.03;
    const startTime = cursor;

    for (let i = 0; i < valid.length; i++) {
      const { part, buffer } = valid[i];
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      // Subtle per-fragment micro-fade eliminates hard edges during crossfade overlaps
      const partGain = ctx.createGain();
      const dur = buffer.duration;
      const fadeIn = Math.min(0.014, dur * 0.25);
      const fadeOut = Math.min(0.022, dur * 0.25);
      partGain.gain.setValueAtTime(i === 0 ? 1.0 : 0.001, cursor);
      if (i > 0) {
        partGain.gain.linearRampToValueAtTime(1.0, cursor + fadeIn);
      }
      if (i < valid.length - 1 && dur > fadeOut + fadeIn) {
        partGain.gain.setValueAtTime(1.0, cursor + dur - fadeOut);
        partGain.gain.linearRampToValueAtTime(0.001, cursor + dur);
      }

      src.connect(partGain);
      partGain.connect(masterGain);
      src.start(cursor);
      this.activeSources.push(src);

      const isLast = i === valid.length - 1;
      const nextStep = dur + (isLast ? 0 : Math.max(0.02, part.gapAfter));
      cursor += nextStep;
    }

    const totalMs = Math.max(200, (cursor - startTime + 0.08) * 1000);
    callbacks?.onStart?.();
    this.endTimer = window.setTimeout(() => {
      if (gen !== this.playGen) return;
      this.activeSources.length = 0;
      this.endTimer = null;
      callbacks?.onEnd?.();
    }, totalMs);

    return true;
  }
}

export const aoedePlayer = new AoedeLocalPlayer();
