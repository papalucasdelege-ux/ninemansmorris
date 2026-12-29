import enThemeUrl from '../assets/snow_white_en_theme.mp3';
import deThemeUrl from '../assets/snow_white_de_theme.mp3';
import frThemeUrl from '../assets/snow_white_fr_theme.mp3';
import sparseForestIntroUrl from '../assets/sparse_forest_intro.mp3';
import type { Language } from './types.ts';

type VocalLanguage = 'en' | 'de' | 'fr';
type TrackId = VocalLanguage | 'intro';

interface TrackState {
  url: string;
  baseVolume: number;
  duckedVolume: number;
  audio: HTMLAudioElement | null;
  finished: boolean;
}

const FADE_STEP_MS = 40;
const FADE_STEP_DELTA = 0.045;
const INTRO_MAX_PLAY_SEC = 10.0;
const INTRO_FADE_OUT_SEC = 2.0;
const NEW_MATCH_DEBOUNCE_MS = 250;
const STORAGE_KEY_BG_MUSIC = 'morris_bg_music_enabled';
const STORAGE_KEY_SONGS = 'morris_songs_enabled';

export const SNOW_WHITE_WALTZ_URL = './assets/aistudio/Snow_White_Forest_Waltz_2f67d1d6.mp3';
export const SNOW_WHITE_WALTZ_DURATION_SEC = 245.94;
export const SNOW_WHITE_WALTZ_CHORUS_1_START_SEC = 65.4;
export const SNOW_WHITE_WALTZ_CHORUS_2_START_SEC = 171.9;
const WALTZ_BASE_VOLUME = 0.46;
const WALTZ_DUCKED_VOLUME = 0.18;
const WALTZ_FADE_TICK_MS = 32;

function readStoredBool(key: string, fallback: boolean): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // Ignore storage read errors in private/restricted browsers
  }
  return fallback;
}

function writeStoredBool(key: string, value: boolean): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(key, value ? 'true' : 'false');
  } catch {
    // Ignore storage write errors in private/restricted browsers
  }
}

/**
 * Lightweight baked music controller for the introductory sparse forest track,
 * the English, German, and French Snow White theme songs, and the Snow White
 * Forest Waltz used during Snow White's middle-of-the-board dance:
 * - On a new match, plays the 10-second forest intro at gentle volume (22%,
 *   ducked to 8% under Snow White's voice) with a 2-second fade-out.
 * - Each language song (EN / DE / FR) plays at most once per session when
 *   Songs is enabled (ducked smoothly while Snow White speaks) and never loops
 *   or replays once it has finished.
 * - During the middle-of-the-board dance, pauses the background track cleanly
 *   and plays the Forest Waltz with fade-in and fade-out (short lyric chorus
 *   during active matches, full song when no match is underway).
 */
class ThemeSongsController {
  private readonly tracks: Record<TrackId, TrackState> = {
    en: {
      url: enThemeUrl,
      baseVolume: 0.36,
      duckedVolume: 0.12,
      audio: null,
      finished: false,
    },
    de: {
      url: deThemeUrl,
      baseVolume: 0.36,
      duckedVolume: 0.12,
      audio: null,
      finished: false,
    },
    fr: {
      url: frThemeUrl,
      baseVolume: 0.36,
      duckedVolume: 0.12,
      audio: null,
      finished: false,
    },
    intro: {
      url: sparseForestIntroUrl,
      baseVolume: 0.22,
      duckedVolume: 0.08,
      audio: null,
      finished: false,
    },
  };

  private activeTrack: TrackId | null = null;
  private wantPlay = false;
  private ducked = false;
  private gestureAttached = false;
  private fadeTimer: number | null = null;
  private introMonitorTimer: number | null = null;
  private introFadingOut = false;
  private fullIntroPlayback = false;
  private playGen = 0;
  private targetVolume = 0.22;
  private lastNewMatchMs = 0;
  private lastLanguage: Language = 'en';
  private lastSoundEnabled = true;
  private bgMusicEnabled = readStoredBool(STORAGE_KEY_BG_MUSIC, true);
  private songsEnabled = readStoredBool(STORAGE_KEY_SONGS, true);

  // Dedicated Snow White Forest Waltz state (synced to middle-of-board dance)
  private waltzEl: HTMLAudioElement | null = null;
  private waltzActive = false;
  private waltzStopping = false;
  private waltzFullSong = false;
  private waltzStartSec = 0;
  private waltzMaxDurationSec = SNOW_WHITE_WALTZ_DURATION_SEC;
  private waltzFadeInSec = 0.85;
  private waltzFadeOutSec = 1.2;
  private waltzStopFadeSec = 0.85;
  private waltzPlayGen = 0;
  private waltzMonitorTimer: number | null = null;
  private waltzStopWallMs = 0;
  private waltzStopStartVol = 0;
  private waltzGestureAttached = false;
  private pausedTrackForWaltz: TrackId | null = null;
  private pausedTrackTimeForWaltz = 0;
  private waltzChorusCursor = 0;

  public getBgMusicEnabled(): boolean {
    return this.bgMusicEnabled;
  }

  public getSongsEnabled(): boolean {
    return this.songsEnabled;
  }

  public setBgMusicEnabled(enabled: boolean): void {
    this.bgMusicEnabled = enabled;
    writeStoredBool(STORAGE_KEY_BG_MUSIC, enabled);
  }

  public setSongsEnabled(enabled: boolean): void {
    this.songsEnabled = enabled;
    writeStoredBool(STORAGE_KEY_SONGS, enabled);
  }

  /**
   * Returns current playback position (in seconds) of the baked forest intro
   * when actively playing, so 3D wind gusts and flying birds lock directly onto
   * the audio timeline. Returns null when paused, muted, or finished.
   */
  public getIntroPlaybackTime(): number | null {
    if (this.activeTrack !== 'intro') return null;
    const el = this.tracks.intro.audio;
    if (!el || el.paused || el.ended) return null;
    return Number.isFinite(el.currentTime) ? el.currentTime : null;
  }

  private resolveTargetTrack(language: Language): TrackId | null {
    if (!this.bgMusicEnabled) {
      return null;
    }
    if (!this.tracks.intro.finished) {
      return 'intro';
    }
    if (this.songsEnabled && !this.tracks[language].finished) {
      return language;
    }
    return null;
  }

  private getDesiredVolume(id: TrackId): number {
    const track = this.tracks[id];
    return this.ducked ? track.duckedVolume : track.baseVolume;
  }

  private stopIntroMonitor(): void {
    if (this.introMonitorTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.introMonitorTimer);
      this.introMonitorTimer = null;
    }
  }

  private startIntroMonitor(): void {
    if (this.fullIntroPlayback) {
      this.stopIntroMonitor();
      return;
    }
    if (this.introMonitorTimer !== null || typeof window === 'undefined') return;
    this.introMonitorTimer = window.setInterval(() => {
      const intro = this.tracks.intro;
      const el = intro.audio;
      if (
        this.fullIntroPlayback ||
        this.activeTrack !== 'intro' ||
        !el ||
        el.paused ||
        el.ended ||
        intro.finished
      ) {
        this.stopIntroMonitor();
        return;
      }
      const t = el.currentTime;
      if (t >= INTRO_MAX_PLAY_SEC + INTRO_FADE_OUT_SEC) {
        this.finishIntroPlayback();
      } else if (t >= INTRO_MAX_PLAY_SEC) {
        this.introFadingOut = true;
        const fadeU = Math.min(1, (t - INTRO_MAX_PLAY_SEC) / INTRO_FADE_OUT_SEC);
        const baseVol = this.getDesiredVolume('intro');
        el.volume = Math.max(0, baseVol * (1 - fadeU));
      }
    }, 50);
  }

  private finishIntroPlayback(): void {
    const intro = this.tracks.intro;
    intro.finished = true;
    this.introFadingOut = false;
    this.fullIntroPlayback = false;
    this.playGen++;
    this.stopIntroMonitor();
    this.clearFade();
    this.pauseTrack('intro', true);
    if (this.activeTrack === 'intro') {
      this.wantPlay = false;
      this.activeTrack = null;
      this.detachGestureListeners();
      if (this.bgMusicEnabled && this.songsEnabled && this.lastSoundEnabled) {
        this.sync(this.lastLanguage, this.lastSoundEnabled);
      }
    }
  }

  private ensureAudio(id: TrackId): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    const track = this.tracks[id];
    if (!track.audio) {
      const el = new Audio(track.url);
      el.loop = false;
      el.preload = 'none';
      el.volume = this.getDesiredVolume(id);
      const enforceSingleTrack = () => {
        if (
          this.activeTrack !== id ||
          !this.wantPlay ||
          !this.lastSoundEnabled ||
          track.finished
        ) {
          try {
            el.volume = 0;
            el.pause();
          } catch {
            // Ignore pause errors on detached media elements
          }
          return;
        }
        this.pauseOtherTracks(id);
      };
      el.addEventListener('play', enforceSingleTrack);
      el.addEventListener('playing', enforceSingleTrack);
      el.addEventListener('ended', () => {
        track.finished = true;
        if (this.activeTrack === id) {
          this.playGen++;
          this.wantPlay = false;
          this.activeTrack = null;
          this.introFadingOut = false;
          if (id === 'intro') this.fullIntroPlayback = false;
          this.stopIntroMonitor();
          this.detachGestureListeners();
          this.clearFade();
          if (id === 'intro' && this.bgMusicEnabled && this.songsEnabled && this.lastSoundEnabled) {
            this.sync(this.lastLanguage, this.lastSoundEnabled);
          }
        }
      });
      el.addEventListener('error', () => {
        if (this.activeTrack === id) {
          this.playGen++;
          this.wantPlay = false;
          this.stopIntroMonitor();
          this.detachGestureListeners();
        }
      });
      track.audio = el;
    }
    return track.audio;
  }

  private clearFade(): void {
    if (this.fadeTimer !== null) {
      window.clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private pauseTrack(id: TrackId, resetTime = false): void {
    const el = this.tracks[id].audio;
    if (el) {
      try {
        // Always pause unconditionally even if an async play() promise is still pending.
        el.volume = 0;
        el.pause();
        if (resetTime) {
          el.currentTime = 0;
        }
      } catch {
        // Ignore pause/seek errors on detached media elements
      }
    }
    if (id === 'intro') {
      this.stopIntroMonitor();
    }
  }

  private pauseOtherTracks(keepId: TrackId | null): void {
    (Object.keys(this.tracks) as TrackId[]).forEach((id) => {
      if (id !== keepId) {
        this.pauseTrack(id, keepId !== null);
      }
    });
  }

  private getActiveAudio(): HTMLAudioElement | null {
    if (!this.activeTrack) return null;
    return this.tracks[this.activeTrack].audio;
  }

  private fadeTo(nextTarget: number): void {
    this.targetVolume = nextTarget;
    const el = this.getActiveAudio();
    if (!el || typeof window === 'undefined') return;
    this.clearFade();
    this.fadeTimer = window.setInterval(() => {
      const active = this.getActiveAudio();
      if (!active || active.paused || this.introFadingOut) {
        this.clearFade();
        return;
      }
      const diff = this.targetVolume - active.volume;
      if (Math.abs(diff) <= FADE_STEP_DELTA) {
        active.volume = this.targetVolume;
        this.clearFade();
      } else {
        active.volume = Math.max(
          0,
          Math.min(1, active.volume + Math.sign(diff) * FADE_STEP_DELTA)
        );
      }
    }, FADE_STEP_MS);
  }

  private readonly handleFirstGesture = (): void => {
    this.detachGestureListeners();
    if (
      this.wantPlay &&
      this.activeTrack !== null &&
      !this.tracks[this.activeTrack].finished
    ) {
      this.tryPlay(this.activeTrack);
    }
  };

  private attachGestureListeners(): void {
    if (this.gestureAttached || typeof window === 'undefined') return;
    this.gestureAttached = true;
    window.addEventListener('pointerdown', this.handleFirstGesture, { passive: true });
    window.addEventListener('keydown', this.handleFirstGesture, { passive: true });
  }

  private detachGestureListeners(): void {
    if (!this.gestureAttached || typeof window === 'undefined') return;
    this.gestureAttached = false;
    window.removeEventListener('pointerdown', this.handleFirstGesture);
    window.removeEventListener('keydown', this.handleFirstGesture);
  }

  private tryPlay(id: TrackId): void {
    const track = this.tracks[id];
    if (track.finished || !this.wantPlay || this.activeTrack !== id) return;
    const el = this.ensureAudio(id);
    if (!el) return;

    this.pauseOtherTracks(id);
    const gen = ++this.playGen;
    const desiredVol = this.getDesiredVolume(id);
    el.volume = desiredVol;
    this.targetVolume = desiredVol;

    let playResult: Promise<void> | undefined;
    try {
      playResult = el.play();
    } catch {
      this.attachGestureListeners();
      return;
    }

    if (id === 'intro') {
      this.startIntroMonitor();
    }

    if (playResult && typeof playResult.then === 'function') {
      playResult
        .then(() => {
          if (
            gen !== this.playGen ||
            this.activeTrack !== id ||
            !this.wantPlay ||
            !this.lastSoundEnabled ||
            track.finished
          ) {
            this.pauseTrack(id);
            return;
          }
          this.pauseOtherTracks(id);
        })
        .catch(() => {
          if (gen !== this.playGen) return;
          if (id === 'intro') this.stopIntroMonitor();
          if (this.wantPlay && this.activeTrack === id && !track.finished) {
            this.attachGestureListeners();
          }
        });
    }
  }

  private getDesiredWaltzVolume(): number {
    return this.ducked ? WALTZ_DUCKED_VOLUME : WALTZ_BASE_VOLUME;
  }

  private clearWaltzTimers(): void {
    if (this.waltzMonitorTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.waltzMonitorTimer);
      this.waltzMonitorTimer = null;
    }
  }

  private readonly handleWaltzFirstGesture = (): void => {
    this.detachWaltzGestureListeners();
    if (this.waltzActive && !this.waltzStopping && this.lastSoundEnabled) {
      this.tryPlayWaltz();
    }
  };

  private attachWaltzGestureListeners(): void {
    if (this.waltzGestureAttached || typeof window === 'undefined') return;
    this.waltzGestureAttached = true;
    window.addEventListener('pointerdown', this.handleWaltzFirstGesture, { passive: true });
    window.addEventListener('keydown', this.handleWaltzFirstGesture, { passive: true });
  }

  private detachWaltzGestureListeners(): void {
    if (!this.waltzGestureAttached || typeof window === 'undefined') return;
    this.waltzGestureAttached = false;
    window.removeEventListener('pointerdown', this.handleWaltzFirstGesture);
    window.removeEventListener('keydown', this.handleWaltzFirstGesture);
  }

  private ensureWaltzAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.waltzEl) {
      const el = new Audio(SNOW_WHITE_WALTZ_URL);
      el.loop = false;
      el.preload = 'metadata';
      el.volume = 0;
      el.addEventListener('ended', () => {
        if (this.waltzActive) {
          this.finishDanceWaltz(true);
        }
      });
      el.addEventListener('error', () => {
        if (this.waltzActive) {
          this.finishDanceWaltz(true);
        }
      });
      this.waltzEl = el;
    }
    return this.waltzEl;
  }

  private pauseActiveBgTrackForWaltz(): void {
    if (this.pausedTrackForWaltz !== null) return;
    const id = this.activeTrack;
    if (id !== null) {
      const el = this.tracks[id].audio;
      if (el && !el.paused && !el.ended && !this.tracks[id].finished) {
        this.pausedTrackForWaltz = id;
        this.pausedTrackTimeForWaltz = Number.isFinite(el.currentTime) ? el.currentTime : 0;
        this.clearFade();
        this.stopIntroMonitor();
        this.playGen++;
        try {
          el.volume = 0;
          el.pause();
        } catch {
          // ignore
        }
      }
    }
  }

  private resumeBgTrackAfterWaltz(): void {
    const resumeId = this.pausedTrackForWaltz;
    const resumeTime = this.pausedTrackTimeForWaltz;
    this.pausedTrackForWaltz = null;
    this.pausedTrackTimeForWaltz = 0;

    if (!resumeId || !this.bgMusicEnabled || !this.lastSoundEnabled) return;
    if (this.tracks[resumeId].finished) return;
    const el = this.tracks[resumeId].audio;
    if (!el) return;
    this.activeTrack = resumeId;
    this.wantPlay = true;
    try {
      if (Number.isFinite(resumeTime) && resumeTime > 0 && resumeTime < (el.duration || Infinity)) {
        el.currentTime = resumeTime;
      }
      el.volume = this.getDesiredVolume(resumeId);
      const gen = ++this.playGen;
      const p = el.play();
      if (resumeId === 'intro') this.startIntroMonitor();
      if (p && typeof p.then === 'function') {
        p.catch(() => {
          if (gen === this.playGen && this.wantPlay && this.activeTrack === resumeId) {
            this.attachGestureListeners();
          }
        });
      }
    } catch {
      // ignore resume errors
    }
  }

  private tryPlayWaltz(): void {
    if (!this.waltzActive || this.waltzStopping || !this.lastSoundEnabled) return;
    const el = this.ensureWaltzAudio();
    if (!el) return;

    const gen = ++this.waltzPlayGen;
    const startSec = this.waltzStartSec;

    const seekAndPlay = () => {
      if (gen !== this.waltzPlayGen || !this.waltzActive || this.waltzStopping || !this.lastSoundEnabled) {
        return;
      }
      try {
        if (Math.abs(el.currentTime - startSec) > 0.25) {
          el.currentTime = startSec;
        }
      } catch {
        // Ignore seek errors before metadata is ready
      }
      el.volume = 0;
      let playPromise: Promise<void> | undefined;
      try {
        playPromise = el.play();
      } catch {
        this.attachWaltzGestureListeners();
        return;
      }
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (gen !== this.waltzPlayGen || !this.waltzActive || !this.lastSoundEnabled) {
              try {
                el.volume = 0;
                el.pause();
              } catch {
                // ignore
              }
              return;
            }
            this.startWaltzEnvelopeMonitor();
          })
          .catch(() => {
            if (gen !== this.waltzPlayGen) return;
            if (this.waltzActive && !this.waltzStopping && this.lastSoundEnabled) {
              this.attachWaltzGestureListeners();
            }
          });
      } else {
        this.startWaltzEnvelopeMonitor();
      }
    };

    if (startSec > 0 && el.readyState < 1) {
      const onLoaded = () => {
        el.removeEventListener('loadedmetadata', onLoaded);
        seekAndPlay();
      };
      el.addEventListener('loadedmetadata', onLoaded, { once: true });
      try {
        el.load();
      } catch {
        seekAndPlay();
      }
    } else {
      seekAndPlay();
    }
  }

  private startWaltzEnvelopeMonitor(): void {
    if (this.waltzMonitorTimer !== null || typeof window === 'undefined') return;
    this.waltzMonitorTimer = window.setInterval(() => {
      const el = this.waltzEl;
      if (!this.waltzActive || !el) {
        this.clearWaltzTimers();
        return;
      }
      const targetVol = this.getDesiredWaltzVolume();

      if (this.waltzStopping) {
        const elapsedStop = (performance.now() - this.waltzStopWallMs) / 1000;
        const fadeU = Math.min(1, elapsedStop / Math.max(0.08, this.waltzStopFadeSec));
        const rem = 1 - fadeU;
        el.volume = Math.max(0, this.waltzStopStartVol * rem * rem);
        if (fadeU >= 1 || el.volume < 0.004) {
          this.finishDanceWaltz(true);
        }
        return;
      }

      if (el.paused || el.ended) return;

      const cur = Number.isFinite(el.currentTime) ? el.currentTime : this.waltzStartSec;
      const elapsedInClip = Math.max(0, cur - this.waltzStartSec);
      const totalDur = this.waltzFullSong
        ? Math.min(this.waltzMaxDurationSec, Number.isFinite(el.duration) && el.duration > 10 ? el.duration : SNOW_WHITE_WALTZ_DURATION_SEC)
        : this.waltzMaxDurationSec;

      if (elapsedInClip >= totalDur) {
        this.finishDanceWaltz(true);
        return;
      }

      const fadeInGain = this.waltzFadeInSec > 0 ? Math.min(1, elapsedInClip / this.waltzFadeInSec) : 1;
      const remaining = Math.max(0, totalDur - elapsedInClip);
      const fadeOutGain =
        this.waltzFadeOutSec > 0 ? Math.min(1, remaining / this.waltzFadeOutSec) : 1;
      const env = Math.max(0, Math.min(1, Math.min(fadeInGain, fadeOutGain)));
      // Smoothstep envelope for gentle musical fade-in/out
      const smoothEnv = env * env * (3 - 2 * env);
      const desired = Math.max(0, Math.min(1, targetVol * smoothEnv));
      el.volume = el.volume + (desired - el.volume) * 0.35;
    }, WALTZ_FADE_TICK_MS);
  }

  private finishDanceWaltz(resumeBg: boolean): void {
    this.waltzActive = false;
    this.waltzStopping = false;
    this.waltzPlayGen++;
    this.clearWaltzTimers();
    this.detachWaltzGestureListeners();
    if (this.waltzEl) {
      try {
        this.waltzEl.volume = 0;
        this.waltzEl.pause();
      } catch {
        // ignore
      }
    }
    if (resumeBg) {
      this.resumeBgTrackAfterWaltz();
    } else {
      this.pausedTrackForWaltz = null;
      this.pausedTrackTimeForWaltz = 0;
    }
  }

  /**
   * Starts the Snow White Forest Waltz for her middle-of-the-board dance.
   * - fullSong = true (no match underway): plays the entire ~4:06 piece from 0:00.
   * - fullSong = false (match active): plays a lyric-rich chorus slice strictly
   *   capped at durationSec (default 10s) with gentle fade-in and fade-out.
   * Returns the starting song timestamp (in seconds) for choreography sync.
   */
  public startDanceWaltz(opts: {
    fullSong: boolean;
    durationSec?: number;
    startTimeSec?: number;
    fadeInSec?: number;
    fadeOutSec?: number;
  }): number {
    this.clearWaltzTimers();
    this.detachWaltzGestureListeners();

    const startSec = opts.fullSong
      ? 0
      : opts.startTimeSec !== undefined
        ? opts.startTimeSec
        : this.waltzChorusCursor++ % 2 === 0
          ? SNOW_WHITE_WALTZ_CHORUS_1_START_SEC
          : SNOW_WHITE_WALTZ_CHORUS_2_START_SEC;

    this.waltzFullSong = opts.fullSong;
    this.waltzStartSec = startSec;
    this.waltzMaxDurationSec = opts.fullSong
      ? SNOW_WHITE_WALTZ_DURATION_SEC
      : Math.max(2.0, opts.durationSec ?? 10.0);
    this.waltzFadeInSec = opts.fadeInSec ?? (opts.fullSong ? 1.0 : 0.8);
    this.waltzFadeOutSec = opts.fadeOutSec ?? (opts.fullSong ? 1.6 : 1.05);
    this.waltzActive = true;
    this.waltzStopping = false;

    this.pauseActiveBgTrackForWaltz();
    if (this.lastSoundEnabled) {
      this.tryPlayWaltz();
    }
    return startSec;
  }

  public stopDanceWaltz(fadeOutSec = 0.75): void {
    if (!this.waltzActive) return;
    if (!this.lastSoundEnabled || !this.waltzEl || this.waltzEl.paused) {
      this.finishDanceWaltz(true);
      return;
    }
    if (this.waltzStopping) return;
    this.waltzStopping = true;
    this.waltzStopFadeSec = Math.max(0.08, fadeOutSec);
    this.waltzStopWallMs = performance.now();
    this.waltzStopStartVol = Math.max(0, Math.min(1, this.waltzEl.volume));
    this.startWaltzEnvelopeMonitor();
  }

  /**
   * Returns current playback timestamp (seconds) inside Snow_White_Forest_Waltz_2f67d1d6.mp3
   * when actively playing, or null when paused/muted/not running.
   */
  public getDanceWaltzTime(): number | null {
    if (!this.waltzActive || !this.waltzEl || this.waltzEl.paused || this.waltzEl.ended) {
      return null;
    }
    return Number.isFinite(this.waltzEl.currentTime) ? this.waltzEl.currentTime : null;
  }

  public isDanceWaltzActive(): boolean {
    return this.waltzActive && !this.waltzStopping;
  }

  public onNewMatch(language: Language, soundEnabled: boolean): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastNewMatchMs < NEW_MATCH_DEBOUNCE_MS) {
      return;
    }
    this.lastNewMatchMs = now;

    // Starting a new match interrupts any full-song idle waltz cleanly
    if (this.waltzActive) {
      this.finishDanceWaltz(false);
    }

    // Replay the 10-second faded intro on every new match; each language song plays strictly once.
    const intro = this.tracks.intro;
    intro.finished = false;
    this.introFadingOut = false;
    this.fullIntroPlayback = false;
    this.playGen++;
    this.detachGestureListeners();
    this.stopIntroMonitor();
    this.clearFade();
    this.pauseOtherTracks('intro');
    if (intro.audio) {
      try {
        intro.audio.currentTime = 0;
        intro.audio.volume = this.getDesiredVolume('intro');
      } catch {
        // Ignore seek errors before metadata has loaded
      }
    }

    this.sync(language, soundEnabled);
  }

  /**
   * Immediately start the current language's Snow White theme song when the
   * player explicitly presses the Songs button ON — strictly once per song.
   */
  public triggerSongNow(language: Language, soundEnabled: boolean): void {
    if (this.waltzActive) {
      this.finishDanceWaltz(false);
    }
    this.songsEnabled = true;
    writeStoredBool(STORAGE_KEY_SONGS, true);
    this.bgMusicEnabled = true;
    writeStoredBool(STORAGE_KEY_BG_MUSIC, true);

    const intro = this.tracks.intro;
    intro.finished = true;
    this.introFadingOut = false;
    this.fullIntroPlayback = false;
    this.playGen++;
    this.detachGestureListeners();
    this.stopIntroMonitor();
    this.pauseTrack('intro', true);

    // Never replay a language song that has already played through once
    if (this.tracks[language].finished) {
      this.sync(language, soundEnabled);
      return;
    }

    this.sync(language, soundEnabled);
  }

  /**
   * Immediately start (or restart) the background forest intro music when the
   * player clicks the dedicated Play Music button in the lower dock.
   */
  public playMusicNow(language: Language, soundEnabled: boolean): void {
    if (this.waltzActive) {
      this.finishDanceWaltz(false);
    }
    this.bgMusicEnabled = true;
    writeStoredBool(STORAGE_KEY_BG_MUSIC, true);
    this.fullIntroPlayback = true;

    const intro = this.tracks.intro;
    intro.finished = false;
    this.introFadingOut = false;
    this.playGen++;
    this.detachGestureListeners();
    this.stopIntroMonitor();
    this.clearFade();
    this.pauseOtherTracks('intro');
    if (intro.audio) {
      try {
        intro.audio.currentTime = 0;
        intro.audio.volume = this.getDesiredVolume('intro');
      } catch {
        // Ignore seek errors before metadata loads
      }
    }

    this.sync(language, soundEnabled);
  }

  public sync(language: Language, soundEnabled: boolean): void {
    this.lastLanguage = language;
    this.lastSoundEnabled = soundEnabled;

    // While Snow White's Forest Waltz dance is playing, avoid restarting bg/theme tracks underneath it
    if (this.waltzActive) {
      if (!soundEnabled && this.waltzEl && !this.waltzEl.paused) {
        try {
          this.waltzEl.volume = 0;
          this.waltzEl.pause();
        } catch {
          // ignore
        }
      } else if (soundEnabled && !this.waltzStopping && this.waltzEl && this.waltzEl.paused) {
        this.tryPlayWaltz();
      }
      return;
    }

    const nextTrack = this.resolveTargetTrack(language);
    this.activeTrack = nextTrack;
    this.clearFade();
    this.pauseOtherTracks(nextTrack);

    const shouldPlay =
      nextTrack !== null && soundEnabled && !this.tracks[nextTrack].finished;
    this.wantPlay = shouldPlay;

    if (!shouldPlay || nextTrack === null) {
      this.playGen++;
      this.detachGestureListeners();
      this.stopIntroMonitor();
      if (nextTrack !== null) {
        this.pauseTrack(nextTrack);
      }
      return;
    }

    const activeEl = this.tracks[nextTrack].audio;
    if (!activeEl || activeEl.paused) {
      this.tryPlay(nextTrack);
    } else {
      if (nextTrack === 'intro') {
        this.startIntroMonitor();
      }
      if (!this.introFadingOut) {
        const desiredVol = this.getDesiredVolume(nextTrack);
        activeEl.volume = desiredVol;
        this.targetVolume = desiredVol;
      }
    }
  }

  public setDucked(ducked: boolean): void {
    if (this.ducked === ducked) return;
    this.ducked = ducked;
    if (this.waltzActive) return;
    if (this.activeTrack !== null && !this.introFadingOut) {
      const activeEl = this.tracks[this.activeTrack].audio;
      if (activeEl && !activeEl.paused) {
        this.fadeTo(this.getDesiredVolume(this.activeTrack));
      }
    }
  }

  public dispose(): void {
    this.finishDanceWaltz(false);
    this.playGen++;
    this.wantPlay = false;
    this.activeTrack = null;
    this.introFadingOut = false;
    this.fullIntroPlayback = false;
    this.stopIntroMonitor();
    this.detachGestureListeners();
    this.clearFade();
    this.pauseOtherTracks(null);
  }
}

const THEME_SONGS_GLOBAL_KEY = '__morrisThemeSongsController__';
const globalScope = globalThis as typeof globalThis & {
  [THEME_SONGS_GLOBAL_KEY]?: ThemeSongsController;
};
if (globalScope[THEME_SONGS_GLOBAL_KEY]) {
  globalScope[THEME_SONGS_GLOBAL_KEY].dispose();
}
export const themeSongs = new ThemeSongsController();
globalScope[THEME_SONGS_GLOBAL_KEY] = themeSongs;
