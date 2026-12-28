import dwarfCoughUrl from '../assets/dwarf_cough.wav';

/**
 * Zero-dependency Web Audio synthesizer for authentic wooden board game foley.
 */
class WoodAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private coughBuffer: AudioBuffer | null = null;
  private coughLoading = false;

  public setEnabled(on: boolean): void {
    this.enabled = on;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public unlock(): void {
    this.ensureContext();
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return null;
        this.ctx = new AudioCtor();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.coughBuffer && !this.coughLoading) {
        this.loadCoughBuffer(this.ctx);
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private loadCoughBuffer(ctx: AudioContext): void {
    if (this.coughLoading || this.coughBuffer) return;
    this.coughLoading = true;
    fetch(dwarfCoughUrl)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('cough fetch failed'))))
      .then((buf) => ctx.decodeAudioData(buf))
      .then((decoded) => {
        this.coughBuffer = decoded;
      })
      .catch(() => {
        // Fallback procedural formant cough handles playback automatically
      })
      .finally(() => {
        this.coughLoading = false;
      });
  }

  private playFilteredNoise(
    ctx: AudioContext,
    duration: number,
    freqStart: number,
    freqEnd: number,
    q: number,
    gainPeak: number
  ): void {
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freqStart, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(freqEnd, ctx.currentTime + duration);
    filter.Q.value = q;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(gainPeak, ctx.currentTime + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
    noise.stop(ctx.currentTime + duration + 0.01);
  }

  public playPlace(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Resonant hardwood body knock
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240 + Math.random() * 28, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.075);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.26, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);

    // Crisp rim transient
    this.playFilteredNoise(ctx, 0.055, 1650, 750, 3.2, 0.22);
  }

  public playMove(isFly = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (isFly) {
      this.playFilteredNoise(ctx, 0.11, 600, 1400, 2.0, 0.06);
      window.setTimeout(() => this.playPlace(), 110);
    } else {
      this.playFilteredNoise(ctx, 0.09, 520, 380, 1.8, 0.08);
      window.setTimeout(() => this.playPlace(), 85);
    }
  }

  public playSelect(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(680, now + 0.045);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.07, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playCapture(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Firm low knock + secondary tray clatter
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.11);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);

    this.playFilteredNoise(ctx, 0.065, 1100, 460, 2.5, 0.24);

    // Tiny rattle as piece lands in side tray
    window.setTimeout(() => {
      const ctx2 = this.ensureContext();
      if (!ctx2) return;
      this.playFilteredNoise(ctx2, 0.04, 1500, 800, 3.0, 0.1);
    }, 150);
  }

  public playMill(isDouble = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = isDouble ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];

    notes.forEach((freq, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);

      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  public playVictory(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [392.0, 493.88, 587.33, 783.99];
    chord.forEach((freq, i) => {
      const t = now + i * 0.095;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.1, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  }

  public playUndo(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.075);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /**
   * Authentic dwarf double cough: plays baked real-voiced sample scaled to each
   * dwarf's pitch, with a realistic formant-filtered plosive fallback while decoding.
   */
  public playDwarfCough(pitchScale = 1.0): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const rate = Math.max(0.72, Math.min(1.32, pitchScale));

    if (this.coughBuffer) {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.coughBuffer;
      src.playbackRate.value = rate;

      // Subtle warm chest resonance + gentle high-air presence
      const chest = ctx.createBiquadFilter();
      chest.type = 'lowshelf';
      chest.frequency.value = 260;
      chest.gain.value = 3.5;

      const air = ctx.createBiquadFilter();
      air.type = 'peaking';
      air.frequency.value = 1850;
      air.Q.value = 1.1;
      air.gain.value = 2.0;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0306, now);

      src.connect(chest);
      chest.connect(air);
      air.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
      return;
    }

    // Physical fallback: explosive glottal pop + jittered throat flutter + 3 vocal-tract formants
    const triggerBurst = (delayMs: number, dur: number, vol: number, pitchMul: number) => {
      window.setTimeout(() => {
        if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
        const c = this.ctx;
        const now = c.currentTime;
        const sr = c.sampleRate;
        const len = Math.floor(sr * dur);
        const buffer = c.createBuffer(1, len, sr);
        const data = buffer.getChannelData(0);

        const baseF0 = 118 * rate * pitchMul;
        let phase = 0;
        let lpPrev = 0;
        for (let i = 0; i < len; i++) {
          const u = i / len;
          // Sharp 4ms glottal release transient + expulsive decay + trailing breath
          const attack = Math.min(1, u / 0.032);
          const env = attack * (Math.exp(-u * 5.2) * 0.82 + Math.exp(-u * 2.1) * 0.18);
          // Irregular jittered glottal pulse modulation (raspy throat rattle)
          const jitter = 1 + (Math.random() - 0.5) * 0.24 - u * 0.28;
          phase += (baseF0 * jitter) / sr;
          if (phase >= 1) phase -= 1;
          const glottal = phase < 0.28 ? 1.0 : 0.36;
          // Pinkish turbulent airflow noise
          const white = Math.random() * 2 - 1;
          lpPrev = lpPrev * 0.52 + white * 0.48;
          const burstPop = u < 0.08 ? (1 - u / 0.08) * 1.15 : 0;
          const sample = (white * 0.62 + lpPrev * 0.38) * (glottal * 0.72 + 0.28) + white * burstPop * 0.4;
          data[i] = Math.max(-1, Math.min(1, sample * env * 1.35));
        }

        const src = c.createBufferSource();
        src.buffer = buffer;

        const out = c.createGain();
        out.gain.setValueAtTime(vol, now);
        out.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.015);
        out.connect(c.destination);

        // Three parallel vocal-tract formants (F1 chest/throat, F2 harsh bark, F3 air rasp)
        const formants: Array<[number, number, number]> = [
          [460 * rate, 1.8, 0.72],
          [1280 * rate, 2.2, 0.65],
          [2580 * rate, 1.9, 0.42],
        ];
        for (const [freq, q, g] of formants) {
          const bp = c.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(freq * 1.12, now);
          bp.frequency.exponentialRampToValueAtTime(freq * 0.78, now + dur);
          bp.Q.value = q;
          const fg = c.createGain();
          fg.gain.value = g;
          src.connect(bp);
          bp.connect(fg);
          fg.connect(out);
        }

        src.start(now);
        src.stop(now + dur + 0.02);
      }, delayMs);
    };

    triggerBurst(0, 0.19, 0.0189, 1.0);
    triggerBurst(310, 0.21, 0.0207, 0.94);
  }

  /**
   * Tactile straw-bristle-on-wood sweeping swoosh synchronized with broom strokes.
   */
  public playBroomSwipe(intensity = 1.0, reverse = false): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const dur = 0.135;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const u = i / bufferSize;
      const env = Math.pow(Math.sin(u * Math.PI), 0.85);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    // Main woody bristle sweep
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'bandpass';
    bodyFilter.Q.value = 1.55;
    bodyFilter.frequency.setValueAtTime(reverse ? 1480 : 820, now);
    bodyFilter.frequency.exponentialRampToValueAtTime(reverse ? 740 : 1650, now + dur);

    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(0.145 * intensity, now + 0.025);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    noise.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    bodyGain.connect(ctx.destination);

    // Subtle crisp twig/straw rasp overtone
    const raspFilter = ctx.createBiquadFilter();
    raspFilter.type = 'bandpass';
    raspFilter.Q.value = 2.4;
    raspFilter.frequency.setValueAtTime(reverse ? 2550 : 1900, now);
    raspFilter.frequency.exponentialRampToValueAtTime(reverse ? 1750 : 2850, now + dur);

    const raspGain = ctx.createGain();
    raspGain.gain.setValueAtTime(0.0001, now);
    raspGain.gain.linearRampToValueAtTime(0.068 * intensity, now + 0.022);
    raspGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    noise.connect(raspFilter);
    raspFilter.connect(raspGain);
    raspGain.connect(ctx.destination);

    noise.start(now);
    noise.stop(now + dur + 0.01);
  }

  /**
   * Playful hollow woody thump + dry hay-bristle burst when Sneezy bonks a neighbor with his broom.
   */
  public playBroomBonk(): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Comic hollow woody head-bonk thud
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(74, now + 0.11);

    const thudGain = ctx.createGain();
    thudGain.gain.setValueAtTime(0.0001, now);
    thudGain.gain.linearRampToValueAtTime(0.24, now + 0.01);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(thudGain);
    thudGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);

    // Quick dry straw burst on impact
    const dur = 0.18;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const u = i / bufferSize;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - u, 1.5);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(1550, now);
    filter.frequency.exponentialRampToValueAtTime(620, now + dur);

    const burstGain = ctx.createGain();
    burstGain.gain.setValueAtTime(0.0001, now);
    burstGain.gain.linearRampToValueAtTime(0.2, now + 0.012);
    burstGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    noise.connect(filter);
    filter.connect(burstGain);
    burstGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + dur + 0.01);
  }

  /**
   * Heavy forged pickaxe striking a wooden board: deep timber thud, sharp crack snap, and faint steel ring.
   */
  public playPickaxeStrike(): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Deep hollow wooden board thud
    const thud = ctx.createOscillator();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(155, now);
    thud.frequency.exponentialRampToValueAtTime(48, now + 0.17);

    const thudGain = ctx.createGain();
    thudGain.gain.setValueAtTime(0.0001, now);
    thudGain.gain.linearRampToValueAtTime(0.3, now + 0.008);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);

    thud.connect(thudGain);
    thudGain.connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.22);

    // Crisp splintering wood crack noise
    const dur = 0.14;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const u = i / bufferSize;
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - u, 1.8);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(1950, now);
    filter.frequency.exponentialRampToValueAtTime(680, now + dur);

    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.0001, now);
    crackGain.gain.linearRampToValueAtTime(0.25, now + 0.006);
    crackGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    noise.connect(filter);
    filter.connect(crackGain);
    crackGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + dur + 0.01);

    // Subtle metallic pickaxe ring overtone
    const ring = ctx.createOscillator();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(1640, now);
    ring.frequency.exponentialRampToValueAtTime(1420, now + 0.2);

    const ringGain = ctx.createGain();
    ringGain.gain.setValueAtTime(0.0001, now);
    ringGain.gain.linearRampToValueAtTime(0.055, now + 0.005);
    ringGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    ring.connect(ringGain);
    ringGain.connect(ctx.destination);
    ring.start(now);
    ring.stop(now + 0.23);
  }

  /**
   * Massive storybook giant footstep: seismic sub-bass thump, earthy soil/dust
   * crunch, and an optional hollow board knock when stomping on the gameboard.
   * Supports proximity `intensity` (0.06 = distant rumble .. 1.0 = full stomp)
   * and optional stereo `pan` (-1 left .. +1 right).
   */
  public playGiantFootstep(onBoard = true, intensity = 1.0, pan = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const level = Math.max(0.06, Math.min(1.0, intensity));
    const isDirect = onBoard && level >= 0.85;
    // Perceptual curve: distant steps sound quieter and heavily muffled
    const volScale = Math.pow(level, 1.35);

    // Optional stereo bus for approaching/departing directionality
    let dest: AudioNode = ctx.destination;
    let panner: StereoPannerNode | null = null;
    if (typeof ctx.createStereoPanner === 'function' && Math.abs(pan) > 0.01) {
      panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.9, Math.min(0.9, pan)), now);
      panner.connect(ctx.destination);
      dest = panner;
    }

    // Distant rumble low-pass filter so faraway footsteps lose sharp high frequencies
    const masterLp = ctx.createBiquadFilter();
    masterLp.type = 'lowpass';
    masterLp.frequency.setValueAtTime(125 + level * 520, now);
    masterLp.Q.setValueAtTime(0.7, now);
    masterLp.connect(dest);

    // 1. Deep seismic sub-bass thump
    const boom = ctx.createOscillator();
    boom.type = 'sine';
    const startHz = isDirect ? 115 : 64 + level * 38;
    const endHz = 26 + level * 4;
    const dur = 0.28 + level * 0.14;
    boom.frequency.setValueAtTime(startHz, now);
    boom.frequency.exponentialRampToValueAtTime(endHz, now + dur);

    const boomGain = ctx.createGain();
    boomGain.gain.setValueAtTime(0.0001, now);
    boomGain.gain.linearRampToValueAtTime(0.48 * volScale, now + 0.016 + (1 - level) * 0.025);
    boomGain.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.08);

    boom.connect(boomGain);
    boomGain.connect(masterLp);
    boom.start(now);
    boom.stop(now + dur + 0.1);

    // 2. Heavy earthy crunch / dust burst (attenuates faster with distance)
    const crunchVol = 0.34 * Math.pow(level, 1.65);
    if (crunchVol > 0.015) {
      this.playFilteredNoise(
        ctx,
        0.26 + level * 0.1,
        140 + level * (isDirect ? 280 : 180),
        70 + level * 25,
        0.85,
        crunchVol
      );
    }

    // 3. Hollow timber board groan when landing directly on the gameboard
    if (isDirect) {
      const knock = ctx.createOscillator();
      knock.type = 'triangle';
      knock.frequency.setValueAtTime(168, now);
      knock.frequency.exponentialRampToValueAtTime(64, now + 0.14);

      const knockGain = ctx.createGain();
      knockGain.gain.setValueAtTime(0.0001, now);
      knockGain.gain.linearRampToValueAtTime(0.24 * volScale, now + 0.008);
      knockGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);

      knock.connect(knockGain);
      knockGain.connect(dest);
      knock.start(now);
      knock.stop(now + 0.19);
    }

    // Cleanly disconnect stereo panner after voice completes
    if (panner) {
      const cleanupMs = Math.ceil((dur + 0.25) * 1000);
      window.setTimeout(() => {
        try {
          masterLp.disconnect();
          panner?.disconnect();
        } catch {
          // ignore already-disconnected nodes
        }
      }, cleanupMs);
    }
  }

  /**
   * Gentle woodland bunny touchdown: soft muffled paw-pat on mossy grass, or a
   * tiny crisp wooden tap when landing on the gameboard.
   */
  public playBunnyHop(onBoard = false, isFast = false): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const pitchVar = 0.9 + Math.random() * 0.22;
    const intensity = isFast ? 1.15 : 1.0;

    // 1. Tiny soft paw-pat thump
    const pat = ctx.createOscillator();
    pat.type = onBoard ? 'triangle' : 'sine';
    const startFreq = (onBoard ? 245 : 155) * pitchVar;
    const endFreq = (onBoard ? 112 : 70) * pitchVar;
    pat.frequency.setValueAtTime(startFreq, now);
    pat.frequency.exponentialRampToValueAtTime(endFreq, now + (onBoard ? 0.055 : 0.068));

    const patGain = ctx.createGain();
    patGain.gain.setValueAtTime(0.0001, now);
    patGain.gain.linearRampToValueAtTime((onBoard ? 0.075 : 0.055) * intensity, now + 0.006);
    patGain.gain.exponentialRampToValueAtTime(0.0001, now + (onBoard ? 0.07 : 0.085));

    pat.connect(patGain);
    patGain.connect(ctx.destination);
    pat.start(now);
    pat.stop(now + 0.095);

    // 2. Whisper-soft grass or wood brush
    this.playFilteredNoise(
      ctx,
      onBoard ? 0.048 : 0.072,
      (onBoard ? 1450 : 680) * pitchVar,
      (onBoard ? 580 : 300) * pitchVar,
      onBoard ? 1.4 : 0.9,
      (onBoard ? 0.042 : 0.036) * intensity
    );
  }

  /** Soft fluttering rustle when a dwarf picks up or tosses away a fallen leaf. */
  public playLeafRustle(): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const pitchVar = 0.88 + Math.random() * 0.24;
    this.playFilteredNoise(ctx, 0.14, 2400 * pitchVar, 1050 * pitchVar, 1.35, 0.052);
  }

  /** Light two-note woodland robin chirp when a bird swoops down for a worm. */
  public playBirdSwoopChirp(): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const notes: Array<[number, number, number, number]> = [
      [0, 2650, 3420, 0.085],
      [0.11, 3150, 2720, 0.095],
    ];
    for (const [offset, f0, f1, dur] of notes) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, now + offset);
      osc.frequency.exponentialRampToValueAtTime(f1, now + offset + dur);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(0.045, now + offset + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.01);
    }
  }

  /** Authentic warm two-note woodland cuckoo call (descending major third). */
  public playCuckooCall(): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const detune = 0.985 + Math.random() * 0.03;

    // Classic European cuckoo: high "Coo" (~784 Hz G5) -> lower "coo" (~622 Hz Eb5 / ~659 Hz E5)
    const syllables: Array<[number, number, number]> = [
      [0.0, 770 * detune, 0.165],
      [0.23, 622 * detune, 0.255],
    ];

    for (const [offset, freq, dur] of syllables) {
      const start = now + offset;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 1.03, start);
      osc.frequency.exponentialRampToValueAtTime(freq, start + 0.032);
      osc.frequency.setValueAtTime(freq, start + dur * 0.8);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.985, start + dur);

      // Gentle woody flute second harmonic
      const overtone = ctx.createOscillator();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, start);

      const overGain = ctx.createGain();
      overGain.gain.value = 0.11;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(0.115, start + 0.022);
      env.gain.setValueAtTime(0.1, start + dur * 0.55);
      env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      osc.connect(env);
      overtone.connect(overGain);
      overGain.connect(env);
      env.connect(ctx.destination);

      osc.start(start);
      overtone.start(start);
      osc.stop(start + dur + 0.015);
      overtone.stop(start + dur + 0.015);
    }
  }

  /** Distinct dry hollow oak woodpecker knock / rapid drumming tap, stereo-panned toward the left trunk. */
  public playWoodpeckerPeck(intensity = 1.0, isDrum = false, pan = -0.62): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const varFreq = 0.94 + Math.random() * 0.12;

    const out: AudioNode = ctx.createStereoPanner
      ? (() => {
          const p = ctx.createStereoPanner();
          p.pan.value = Math.max(-1, Math.min(1, pan));
          p.connect(ctx.destination);
          return p;
        })()
      : ctx.destination;

    const vol = Math.min(0.42, (isDrum ? 0.28 : 0.34) * intensity);

    // 1. Primary hollow resonant oak-trunk cavity knock (cuts clearly over music & wind!)
    const bodyOsc = ctx.createOscillator();
    bodyOsc.type = 'triangle';
    const baseHz = (isDrum ? 520 : 440) * varFreq;
    bodyOsc.frequency.setValueAtTime(baseHz * 1.65, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(baseHz * 0.68, now + 0.032);

    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.0001, now);
    bodyGain.gain.linearRampToValueAtTime(vol, now + 0.002);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(out);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.056);

    // 2. Crisp upper wooden-block harmonic ring (~1060 Hz) defining the unmistakable "tok!"
    const knockOsc = ctx.createOscillator();
    knockOsc.type = 'sine';
    const knockHz = (isDrum ? 1120 : 980) * varFreq;
    knockOsc.frequency.setValueAtTime(knockHz * 1.28, now);
    knockOsc.frequency.exponentialRampToValueAtTime(knockHz * 0.85, now + 0.024);

    const knockGain = ctx.createGain();
    knockGain.gain.setValueAtTime(0.0001, now);
    knockGain.gain.linearRampToValueAtTime(vol * 0.62, now + 0.0015);
    knockGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.034);

    knockOsc.connect(knockGain);
    knockGain.connect(out);
    knockOsc.start(now);
    knockOsc.stop(now + 0.038);

    // 3. Sharp dry beak-on-bark transient snap
    const bufLen = Math.max(128, Math.floor(ctx.sampleRate * 0.022));
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.24));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime((isDrum ? 2150 : 1850) * varFreq, now);
    bp.Q.setValueAtTime(2.6, now);

    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(vol * 1.15, now);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);

    noise.connect(bp);
    bp.connect(clickGain);
    clickGain.connect(out);
    noise.start(now);
    noise.stop(now + 0.026);
  }

  /**
   * Seven distinct stereo-panned pairs of clapping hands across the dwarf arc
   * plus one cheerful celebratory finger-whistle (from Happy) when the player wins.
   */
  public playDwarfsApplauseAndWhistle(): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // Reusable short white-noise buffer for crisp palm-cup clap transients
    const clapBufLen = Math.floor(ctx.sampleRate * 0.1);
    const clapBuf = ctx.createBuffer(1, clapBufLen, ctx.sampleRate);
    const data = clapBuf.getChannelData(0);
    for (let i = 0; i < clapBufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const triggerClap = (
      t: number,
      pan: number,
      cupFreq: number,
      crackFreq: number,
      q: number,
      vol: number
    ) => {
      // Output destination (stereo-panned when supported)
      const out: AudioNode =
        typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : ctx.createGain();
      if ('pan' in out) {
        (out as StereoPannerNode).pan.setValueAtTime(pan, t);
      }
      out.connect(ctx.destination);

      // Layer 1: warm cupped-palm body resonance
      const bodySrc = ctx.createBufferSource();
      bodySrc.buffer = clapBuf;
      const bodyFilter = ctx.createBiquadFilter();
      bodyFilter.type = 'bandpass';
      bodyFilter.frequency.setValueAtTime(cupFreq, t);
      bodyFilter.Q.setValueAtTime(q, t);
      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0.0001, t);
      bodyGain.gain.linearRampToValueAtTime(vol, t + 0.003);
      bodyGain.gain.exponentialRampToValueAtTime(vol * 0.24, t + 0.018);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      bodySrc.connect(bodyFilter);
      bodyFilter.connect(bodyGain);
      bodyGain.connect(out);
      bodySrc.start(t);
      bodySrc.stop(t + 0.085);

      // Layer 2: crisp palm-skin slap crack
      const snapSrc = ctx.createBufferSource();
      snapSrc.buffer = clapBuf;
      const snapFilter = ctx.createBiquadFilter();
      snapFilter.type = 'highpass';
      snapFilter.frequency.setValueAtTime(crackFreq, t);
      const snapGain = ctx.createGain();
      snapGain.gain.setValueAtTime(0.0001, t);
      snapGain.gain.linearRampToValueAtTime(vol * 0.34, t + 0.0015);
      snapGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);
      snapSrc.connect(snapFilter);
      snapFilter.connect(snapGain);
      snapGain.connect(out);
      snapSrc.start(t);
      snapSrc.stop(t + 0.03);
    };

    // 7 distinct dwarf clap voices spread left-to-right matching DWARF_HOMES order:
    // doc, grumpy, happy, bashful, sleepy, sneezy, dopey
    const dwarfs: ReadonlyArray<{
      pan: number;
      startOff: number;
      period: number;
      cupFreq: number;
      crackFreq: number;
      q: number;
      vol: number;
      endTime: number;
    }> = [
      { pan: -0.78, startOff: 0.04, period: 0.28, cupFreq: 960, crackFreq: 2300, q: 2.0, vol: 0.145, endTime: 5.9 },
      { pan: -0.54, startOff: 0.16, period: 0.32, cupFreq: 780, crackFreq: 2050, q: 1.7, vol: 0.155, endTime: 5.5 },
      { pan: -0.34, startOff: 0.08, period: 0.23, cupFreq: 1240, crackFreq: 2800, q: 2.2, vol: 0.145, endTime: 6.2 }, // Happy (whistles too!)
      { pan: -0.14, startOff: 0.22, period: 0.27, cupFreq: 1420, crackFreq: 3100, q: 2.4, vol: 0.125, endTime: 5.8 },
      { pan: 0.18, startOff: 0.11, period: 0.34, cupFreq: 860, crackFreq: 2200, q: 1.8, vol: 0.135, endTime: 5.3 },
      { pan: 0.44, startOff: 0.02, period: 0.22, cupFreq: 1580, crackFreq: 3450, q: 2.6, vol: 0.135, endTime: 6.1 },
      { pan: 0.72, startOff: 0.19, period: 0.25, cupFreq: 1120, crackFreq: 2650, q: 2.1, vol: 0.15, endTime: 6.4 },
    ];

    for (const d of dwarfs) {
      let t = d.startOff;
      while (t < d.endTime) {
        // Skip Happy's claps while he stops to whistle
        const isHappyWhistling =
          d.pan === -0.34 && ((t >= 1.0 && t <= 2.0) || (t >= 3.7 && t <= 4.7));
        if (!isHappyWhistling) {
          const fadeIn = Math.min(1, t / 0.42);
          const fadeOut = t > d.endTime - 1.1 ? Math.max(0.2, (d.endTime - t) / 1.1) : 1;
          const jitter = (Math.random() - 0.5) * 0.028;
          const pitchVar = 0.92 + Math.random() * 0.16;
          const vol = d.vol * (0.76 + Math.random() * 0.34) * (0.45 + 0.55 * fadeIn) * fadeOut;
          triggerClap(
            now + Math.max(0.01, t + jitter),
            d.pan,
            d.cupFreq * pitchVar,
            d.crackFreq * pitchVar,
            d.q,
            vol
          );
        }
        t += d.period * (0.9 + Math.random() * 0.2);
      }
    }

    // One joyful cheering wolf-whistle (two lively phrases from Happy at pan -0.34)
    const playWhistlePhrase = (offset: number, fStart: number, fPeak1: number, fDip: number, fPeak2: number, fEnd: number) => {
      const start = now + offset;
      const panner: AudioNode =
        typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : ctx.createGain();
      if ('pan' in panner) {
        (panner as StereoPannerNode).pan.setValueAtTime(-0.34, start);
      }
      panner.connect(ctx.destination);

      // Pure whistling sine + delicate vibrato
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(fStart, start);
      osc.frequency.exponentialRampToValueAtTime(fPeak1, start + 0.17);
      osc.frequency.setValueAtTime(fPeak1, start + 0.19);
      osc.frequency.exponentialRampToValueAtTime(fDip, start + 0.28);
      osc.frequency.exponentialRampToValueAtTime(fPeak2, start + 0.54);
      osc.frequency.exponentialRampToValueAtTime(fEnd, start + 0.84);

      const vib = ctx.createOscillator();
      vib.type = 'sine';
      vib.frequency.setValueAtTime(5.9, start);
      const vibGain = ctx.createGain();
      vibGain.gain.setValueAtTime(28, start);
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(0.088, start + 0.035);
      env.gain.setValueAtTime(0.072, start + 0.16);
      env.gain.linearRampToValueAtTime(0.006, start + 0.23);
      env.gain.linearRampToValueAtTime(0.095, start + 0.34);
      env.gain.setValueAtTime(0.082, start + 0.62);
      env.gain.exponentialRampToValueAtTime(0.0001, start + 0.88);

      // Breathy air-stream layer following the whistle pitch
      const airLen = Math.floor(ctx.sampleRate * 0.92);
      const airBuf = ctx.createBuffer(1, airLen, ctx.sampleRate);
      const airData = airBuf.getChannelData(0);
      for (let i = 0; i < airLen; i++) airData[i] = Math.random() * 2 - 1;
      const airSrc = ctx.createBufferSource();
      airSrc.buffer = airBuf;
      const airFilter = ctx.createBiquadFilter();
      airFilter.type = 'bandpass';
      airFilter.Q.setValueAtTime(6.0, start);
      airFilter.frequency.setValueAtTime(fStart, start);
      airFilter.frequency.exponentialRampToValueAtTime(fPeak1, start + 0.17);
      airFilter.frequency.exponentialRampToValueAtTime(fDip, start + 0.28);
      airFilter.frequency.exponentialRampToValueAtTime(fPeak2, start + 0.54);
      airFilter.frequency.exponentialRampToValueAtTime(fEnd, start + 0.84);
      const airGain = ctx.createGain();
      airGain.gain.setValueAtTime(0.0001, start);
      airGain.gain.linearRampToValueAtTime(0.032, start + 0.04);
      airGain.gain.setValueAtTime(0.025, start + 0.62);
      airGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.88);

      osc.connect(env);
      env.connect(panner);
      airSrc.connect(airFilter);
      airFilter.connect(airGain);
      airGain.connect(panner);

      osc.start(start);
      vib.start(start);
      airSrc.start(start);
      osc.stop(start + 0.92);
      vib.stop(start + 0.92);
      airSrc.stop(start + 0.92);
    };

    playWhistlePhrase(1.08, 1220, 2120, 1460, 2520, 1840);
    playWhistlePhrase(3.78, 1340, 2280, 1520, 2660, 2020);
  }

  private dancePartyMasterGain: GainNode | null = null;
  private dancePartyStopTimer: number | null = null;

  public stopCenterDanceParty(): void {
    const ctx = this.ctx;
    const gain = this.dancePartyMasterGain;
    this.dancePartyMasterGain = null;
    if (this.dancePartyStopTimer !== null) {
      window.clearTimeout(this.dancePartyStopTimer);
      this.dancePartyStopTimer = null;
    }
    if (!gain || !ctx) return;
    try {
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      window.setTimeout(() => {
        try {
          gain.disconnect();
        } catch {
          // already disconnected
        }
      }, 320);
    } catch {
      // ignore closed context
    }
  }

  /**
   * 10-second rhythmic clapping from all 7 stereo-panned dwarfs plus joyful
   * whistling bursts from Happy, Sneezy, and Dopey while Snow White dances
   * in the middle of the board.
   */
  public playCenterDanceParty(durationSec = 10.0): void {
    this.stopCenterDanceParty();
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    const master = ctx.createGain();
    master.gain.setValueAtTime(1.0, now);
    master.gain.setValueAtTime(1.0, now + Math.max(0.5, durationSec - 0.6));
    master.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.08);
    master.connect(ctx.destination);
    this.dancePartyMasterGain = master;
    this.dancePartyStopTimer = window.setTimeout(() => {
      if (this.dancePartyMasterGain === master) {
        this.dancePartyMasterGain = null;
        this.dancePartyStopTimer = null;
        try {
          master.disconnect();
        } catch {
          // already disconnected
        }
      }
    }, Math.ceil((durationSec + 0.35) * 1000));

    const clapBufLen = Math.floor(ctx.sampleRate * 0.1);
    const clapBuf = ctx.createBuffer(1, clapBufLen, ctx.sampleRate);
    const data = clapBuf.getChannelData(0);
    for (let i = 0; i < clapBufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const triggerClap = (
      t: number,
      pan: number,
      cupFreq: number,
      crackFreq: number,
      q: number,
      vol: number
    ) => {
      const out: AudioNode =
        typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : ctx.createGain();
      if ('pan' in out) {
        (out as StereoPannerNode).pan.setValueAtTime(pan, t);
      }
      out.connect(master);

      const bodySrc = ctx.createBufferSource();
      bodySrc.buffer = clapBuf;
      const bodyFilter = ctx.createBiquadFilter();
      bodyFilter.type = 'bandpass';
      bodyFilter.frequency.setValueAtTime(cupFreq, t);
      bodyFilter.Q.setValueAtTime(q, t);
      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0.0001, t);
      bodyGain.gain.linearRampToValueAtTime(vol, t + 0.003);
      bodyGain.gain.exponentialRampToValueAtTime(vol * 0.24, t + 0.018);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
      bodySrc.connect(bodyFilter);
      bodyFilter.connect(bodyGain);
      bodyGain.connect(out);
      bodySrc.start(t);
      bodySrc.stop(t + 0.085);

      const snapSrc = ctx.createBufferSource();
      snapSrc.buffer = clapBuf;
      const snapFilter = ctx.createBiquadFilter();
      snapFilter.type = 'highpass';
      snapFilter.frequency.setValueAtTime(crackFreq, t);
      const snapGain = ctx.createGain();
      snapGain.gain.setValueAtTime(0.0001, t);
      snapGain.gain.linearRampToValueAtTime(vol * 0.34, t + 0.0015);
      snapGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);
      snapSrc.connect(snapFilter);
      snapFilter.connect(snapGain);
      snapGain.connect(out);
      snapSrc.start(t);
      snapSrc.stop(t + 0.03);
    };

    const dwarfs: ReadonlyArray<{
      pan: number;
      startOff: number;
      period: number;
      cupFreq: number;
      crackFreq: number;
      q: number;
      vol: number;
      isWhistler?: 'happy' | 'sneezy' | 'dopey';
    }> = [
      { pan: -0.78, startOff: 0.04, period: 0.30, cupFreq: 960, crackFreq: 2300, q: 2.0, vol: 0.125 },
      { pan: -0.54, startOff: 0.16, period: 0.34, cupFreq: 780, crackFreq: 2050, q: 1.7, vol: 0.132 },
      { pan: -0.34, startOff: 0.08, period: 0.27, cupFreq: 1240, crackFreq: 2800, q: 2.2, vol: 0.128, isWhistler: 'happy' },
      { pan: -0.14, startOff: 0.20, period: 0.29, cupFreq: 1420, crackFreq: 3100, q: 2.4, vol: 0.112 },
      { pan: 0.18, startOff: 0.11, period: 0.33, cupFreq: 860, crackFreq: 2200, q: 1.8, vol: 0.118 },
      { pan: 0.44, startOff: 0.03, period: 0.26, cupFreq: 1580, crackFreq: 3450, q: 2.6, vol: 0.12, isWhistler: 'sneezy' },
      { pan: 0.72, startOff: 0.17, period: 0.28, cupFreq: 1120, crackFreq: 2650, q: 2.1, vol: 0.13, isWhistler: 'dopey' },
    ];

    const clapEnd = Math.max(2.0, durationSec - 0.35);
    for (const d of dwarfs) {
      let t = d.startOff;
      while (t < clapEnd) {
        const isWhistling =
          (d.isWhistler === 'happy' && ((t >= 1.0 && t <= 2.05) || (t >= 6.3 && t <= 7.35))) ||
          (d.isWhistler === 'sneezy' && t >= 3.4 && t <= 4.45) ||
          (d.isWhistler === 'dopey' && t >= 7.7 && t <= 8.75);
        if (!isWhistling) {
          const fadeIn = Math.min(1, t / 0.55);
          const fadeOut = t > clapEnd - 1.2 ? Math.max(0.22, (clapEnd - t) / 1.2) : 1;
          const jitter = (Math.random() - 0.5) * 0.025;
          const pitchVar = 0.92 + Math.random() * 0.16;
          const vol = d.vol * (0.78 + Math.random() * 0.32) * (0.45 + 0.55 * fadeIn) * fadeOut;
          triggerClap(
            now + Math.max(0.01, t + jitter),
            d.pan,
            d.cupFreq * pitchVar,
            d.crackFreq * pitchVar,
            d.q,
            vol
          );
        }
        t += d.period * (0.9 + Math.random() * 0.18);
      }
    }

    const playWhistle = (
      offset: number,
      pan: number,
      fStart: number,
      fPeak1: number,
      fDip: number,
      fPeak2: number,
      fEnd: number
    ) => {
      const start = now + offset;
      const panner: AudioNode =
        typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : ctx.createGain();
      if ('pan' in panner) {
        (panner as StereoPannerNode).pan.setValueAtTime(pan, start);
      }
      panner.connect(master);

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(fStart, start);
      osc.frequency.exponentialRampToValueAtTime(fPeak1, start + 0.17);
      osc.frequency.setValueAtTime(fPeak1, start + 0.19);
      osc.frequency.exponentialRampToValueAtTime(fDip, start + 0.28);
      osc.frequency.exponentialRampToValueAtTime(fPeak2, start + 0.54);
      osc.frequency.exponentialRampToValueAtTime(fEnd, start + 0.84);

      const vib = ctx.createOscillator();
      vib.type = 'sine';
      vib.frequency.setValueAtTime(5.9, start);
      const vibGain = ctx.createGain();
      vibGain.gain.setValueAtTime(28, start);
      vib.connect(vibGain);
      vibGain.connect(osc.frequency);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(0.08, start + 0.035);
      env.gain.setValueAtTime(0.068, start + 0.16);
      env.gain.linearRampToValueAtTime(0.006, start + 0.23);
      env.gain.linearRampToValueAtTime(0.088, start + 0.34);
      env.gain.setValueAtTime(0.075, start + 0.62);
      env.gain.exponentialRampToValueAtTime(0.0001, start + 0.88);

      const airLen = Math.floor(ctx.sampleRate * 0.92);
      const airBuf = ctx.createBuffer(1, airLen, ctx.sampleRate);
      const airData = airBuf.getChannelData(0);
      for (let i = 0; i < airLen; i++) airData[i] = Math.random() * 2 - 1;
      const airSrc = ctx.createBufferSource();
      airSrc.buffer = airBuf;
      const airFilter = ctx.createBiquadFilter();
      airFilter.type = 'bandpass';
      airFilter.Q.setValueAtTime(6.0, start);
      airFilter.frequency.setValueAtTime(fStart, start);
      airFilter.frequency.exponentialRampToValueAtTime(fPeak1, start + 0.17);
      airFilter.frequency.exponentialRampToValueAtTime(fDip, start + 0.28);
      airFilter.frequency.exponentialRampToValueAtTime(fPeak2, start + 0.54);
      airFilter.frequency.exponentialRampToValueAtTime(fEnd, start + 0.84);
      const airGain = ctx.createGain();
      airGain.gain.setValueAtTime(0.0001, start);
      airGain.gain.linearRampToValueAtTime(0.028, start + 0.04);
      airGain.gain.setValueAtTime(0.022, start + 0.62);
      airGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.88);

      osc.connect(env);
      env.connect(panner);
      airSrc.connect(airFilter);
      airFilter.connect(airGain);
      airGain.connect(panner);

      osc.start(start);
      vib.start(start);
      airSrc.start(start);
      osc.stop(start + 0.92);
      vib.stop(start + 0.92);
      airSrc.stop(start + 0.92);
    };

    // Cheerful whistling phrases across the 10-second party
    playWhistle(1.08, -0.34, 1220, 2120, 1460, 2520, 1840); // Happy
    playWhistle(3.48, 0.44, 1380, 2240, 1540, 2600, 1940);  // Sneezy
    playWhistle(6.38, -0.34, 1300, 2200, 1500, 2640, 1980); // Happy
    playWhistle(7.78, 0.72, 1180, 2060, 1420, 2480, 1880);  // Dopey
  }
}

export const woodAudio = new WoodAudioEngine();
