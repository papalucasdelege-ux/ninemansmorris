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
 * Lightweight baked music controller for the introductory sparse forest track
 * and the English, German, and French Snow White theme songs:
 * - On a new match, plays the 10-second forest intro at gentle volume (22%,
 *   ducked to 8% under Snow White's voice) with a 2-second fade-out.
 * - Each language song (EN / DE / FR) plays at most once per session when
 *   Songs is enabled (ducked smoothly while Snow White speaks) and never loops
 *   or replays once it has finished.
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

  public onNewMatch(language: Language, soundEnabled: boolean): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastNewMatchMs < NEW_MATCH_DEBOUNCE_MS) {
      return;
    }
    this.lastNewMatchMs = now;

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
    if (this.activeTrack !== null && !this.introFadingOut) {
      const activeEl = this.tracks[this.activeTrack].audio;
      if (activeEl && !activeEl.paused) {
        this.fadeTo(this.getDesiredVolume(this.activeTrack));
      }
    }
  }

  public dispose(): void {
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
