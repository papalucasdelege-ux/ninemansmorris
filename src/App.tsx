import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crown,
  Disc3,
  Gauge,
  Leaf,
  Lightbulb,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  ScrollText,
  SlidersHorizontal,
  Sparkles,
  Trees,
  Trophy,
  Undo2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BoardFallback2D } from './components/BoardFallback2D.tsx';
import { SideDrawer, type DrawerTab } from './components/SideDrawer.tsx';
import {
  SnowWhiteMessagesModal,
  SnowWhitePortrait,
} from './components/SnowWhiteAvatar.tsx';
import { AI_EVENT_HEX, AI_EVENT_ORDER } from './game/calcColors.ts';
import { woodAudio } from './game/audio.ts';
import { themeSongs } from './game/themeSongs.ts';
import { princessVoice } from './game/princessVoice.ts';
import { aoedePlayer } from './game/aoedePlayer.ts';
import { MorrisEngine } from './game/engine.ts';
import { TRANSLATIONS, getPlayerName, type Translations } from './game/i18n.ts';
import {
  DWARF_NAMES,
  DWARF_PROFILES,
  formatSnowWhiteMessage,
  SNOW_WHITE_NAME,
  SNOW_WHITE_UI,
} from './game/story.ts';
import type {
  DwarfId,
  HintSuggestion,
  HudSnapshot,
  Language,
  SnowWhiteMessage,
} from './game/types.ts';

const LANGUAGES: Language[] = ['en', 'de', 'fr'];
const CALC_SPEED_MIN = 0.05;
const CALC_SPEED_MAX = 2.0;

function speedToSlider(speed: number): number {
  const clamped = Math.max(CALC_SPEED_MIN, Math.min(CALC_SPEED_MAX, speed));
  return Math.log(clamped / CALC_SPEED_MIN) / Math.log(CALC_SPEED_MAX / CALC_SPEED_MIN);
}

function sliderToSpeed(u: number): number {
  const clamped = Math.max(0, Math.min(1, u));
  return CALC_SPEED_MIN * Math.pow(CALC_SPEED_MAX / CALC_SPEED_MIN, clamped);
}

function formatCalcSpeed(speed: number): string {
  return speed < 1 ? `${speed.toFixed(2)}×` : `${speed.toFixed(1)}×`;
}

function formatHintReason(hint: HintSuggestion, t: Translations): string {
  const from = hint.fromLabel ?? '';
  const to = hint.toLabel ?? '';
  switch (hint.reasonKey) {
    case 'only-capture':
      return t.hintOnlyCapture(to);
    case 'capture':
      return t.hintCapture(to);
    case 'double-mill':
      return t.hintDoubleMill(to);
    case 'mill':
      return t.hintMill(to);
    case 'block':
      return t.hintBlock(to);
    case 'fly':
      return t.hintFly(from, to);
    case 'place':
      return t.hintPlace(to);
    case 'move':
    default:
      return t.hintMove(hint.notation);
  }
}

/**
 * Thin HUD-only React shell.
 * All Three.js objects, WebGLRenderer, raycasting, animations, and 100ms simulation ticker
 * live strictly inside the imperative MorrisEngine instance held in a non-reactive ref.
 */
export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MorrisEngine | null>(null);

  const [snapshot, setSnapshot] = useState<HudSnapshot | null>(null);
  const [dockOpen, setDockOpen] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('settings');
  const [storyModalOpen, setStoryModalOpen] = useState(false);
  const [swTalking, setSwTalking] = useState(false);
  const [swVoiceEnabled, setSwVoiceEnabled] = useState(true);
  const [bgMusicEnabled, setBgMusicEnabled] = useState(() => themeSongs.getBgMusicEnabled());
  const [songsEnabled, setSongsEnabled] = useState(() => themeSongs.getSongsEnabled());
  const [dwarfHover, setDwarfHover] = useState<{ id: DwarfId; x: number; y: number } | null>(null);
  const [mouseMenuVisible, setMouseMenuVisible] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [downloadPromptOpen, setDownloadPromptOpen] = useState(false);
  const [downloadCode, setDownloadCode] = useState('');
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadBusy, setDownloadBusy] = useState(false);
  const lastVersionTapRef = useRef(0);
  const mouseIdleTimerRef = useRef<number | null>(null);
  const swTalkTimerRef = useRef<number | null>(null);
  const speechQueueRef = useRef<SnowWhiteMessage[]>([]);
  const speechBusyRef = useRef(false);
  const lastEnqueuedMsgIdRef = useRef(0);
  const activeSpeechTokenRef = useRef(0);
  const speechGapTimerRef = useRef<number | null>(null);
  const [activeSpokenMsg, setActiveSpokenMsg] = useState<SnowWhiteMessage | null>(null);
  const prevStoryModalOpenRef = useRef(false);

  // Mount imperative Three.js engine exactly once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new MorrisEngine(container, (nextSnap) => {
      setSnapshot(nextSnap);
    });
    engine.setOnDwarfHover((info) => {
      setDwarfHover(info);
    });
    engineRef.current = engine;

    const unlockAudio = () => {
      woodAudio.unlock();
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
    window.addEventListener('keydown', unlockAudio, { once: true, passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Sync document title and HTML lang attribute with active language
  const activeLang: Language = snapshot?.language ?? 'en';
  const t = TRANSLATIONS[activeLang];
  useEffect(() => {
    document.title = t.title;
    document.documentElement.lang = activeLang;
  }, [activeLang, t.title]);

  const swMessages = snapshot?.snowWhiteMessages;
  const latestSwMsg =
    swMessages && swMessages.length > 0 ? swMessages[swMessages.length - 1] : null;
  const currentDisplayedMsg = activeSpokenMsg ?? latestSwMsg;
  const latestSwText = currentDisplayedMsg ? formatSnowWhiteMessage(currentDisplayedMsg, activeLang) : '';
  const latestSwTextRef = useRef('');
  latestSwTextRef.current = latestSwText;
  const latestSwMsgRef = useRef<SnowWhiteMessage | null>(null);
  latestSwMsgRef.current = latestSwMsg;
  const activeLangRef = useRef<Language>(activeLang);
  activeLangRef.current = activeLang;
  const swVoiceEnabledRef = useRef(swVoiceEnabled);
  swVoiceEnabledRef.current = swVoiceEnabled;
  const soundOn = snapshot?.soundEnabled ?? true;
  const soundOnRef = useRef(soundOn);
  soundOnRef.current = soundOn;

  const drainSpeechQueueRef = useRef<() => void>(() => {});

  const speakSnowWhiteLine = useCallback(
    (
      text: string,
      lang: Language,
      forceVoice = false,
      msgOverride?: SnowWhiteMessage | null,
      onComplete?: () => void
    ) => {
      const clean = text.trim();
      if (!clean) {
        onComplete?.();
        return;
      }

      if (swTalkTimerRef.current !== null) {
        window.clearTimeout(swTalkTimerRef.current);
        swTalkTimerRef.current = null;
      }

      const token = ++activeSpeechTokenRef.current;
      let completed = false;
      const completeOnce = () => {
        if (completed || token !== activeSpeechTokenRef.current) return;
        completed = true;
        if (swTalkTimerRef.current !== null) {
          window.clearTimeout(swTalkTimerRef.current);
          swTalkTimerRef.current = null;
        }
        setSwTalking(false);
        onComplete?.();
      };

      const shouldSpeak = forceVoice || (swVoiceEnabledRef.current && soundOnRef.current);
      if (!shouldSpeak) {
        const silentMs = Math.min(2400, Math.max(900, clean.length * 25));
        setSwTalking(true);
        swTalkTimerRef.current = window.setTimeout(completeOnce, silentMs);
        return;
      }

      const loadingSafetyMs = 20000;
      setSwTalking(true);
      swTalkTimerRef.current = window.setTimeout(completeOnce, loadingSafetyMs);

      const targetMsg = msgOverride ?? latestSwMsgRef.current;
      const onStart = (durationMs?: number) => {
        if (token !== activeSpeechTokenRef.current || completed) return;
        setSwTalking(true);
        const safeMs =
          typeof durationMs === 'number' && Number.isFinite(durationMs)
            ? Math.max(2000, durationMs + 3000)
            : 18000;
        if (swTalkTimerRef.current !== null) {
          window.clearTimeout(swTalkTimerRef.current);
        }
        swTalkTimerRef.current = window.setTimeout(completeOnce, safeMs);
        if (targetMsg) {
          engineRef.current?.notifySnowWhiteSpeechStarted(targetMsg.id, durationMs);
        }
      };
      const onEnd = completeOnce;

      if (targetMsg) {
        princessVoice.stop();
        void aoedePlayer
          .playMessage(targetMsg, lang, { onStart, onEnd })
          .then((played) => {
            if (token !== activeSpeechTokenRef.current || completed) return;
            if (!played && princessVoice.isSupported()) {
              princessVoice.speak(clean, lang, { onStart: () => onStart(undefined), onEnd });
            } else if (!played) {
              completeOnce();
            }
          });
      } else if (princessVoice.isSupported()) {
        aoedePlayer.stop();
        princessVoice.speak(clean, lang, { onStart: () => onStart(undefined), onEnd });
      } else {
        completeOnce();
      }
    },
    []
  );

  drainSpeechQueueRef.current = () => {
    if (speechBusyRef.current) return;
    const nextMsg = speechQueueRef.current.shift();
    if (!nextMsg) {
      setActiveSpokenMsg(null);
      return;
    }
    speechBusyRef.current = true;
    setActiveSpokenMsg(nextMsg);
    const lang = activeLangRef.current;
    const text = formatSnowWhiteMessage(nextMsg, lang);
    speakSnowWhiteLine(text, lang, false, nextMsg, () => {
      engineRef.current?.notifySnowWhiteSpeechCompleted(nextMsg.id);
      if (speechGapTimerRef.current !== null) {
        window.clearTimeout(speechGapTimerRef.current);
      }
      speechGapTimerRef.current = window.setTimeout(() => {
        speechGapTimerRef.current = null;
        speechBusyRef.current = false;
        drainSpeechQueueRef.current();
      }, 180);
    });
  };

  // Strict FIFO sequential queue: play every new Snow White sentence one after another, never simultaneously
  useEffect(() => {
    if (!swMessages || swMessages.length === 0) return;
    const highestId = swMessages[swMessages.length - 1].id;
    // Detect match reset (e.g. New Game cleared message history)
    if (highestId < lastEnqueuedMsgIdRef.current) {
      activeSpeechTokenRef.current++;
      if (speechGapTimerRef.current !== null) {
        window.clearTimeout(speechGapTimerRef.current);
        speechGapTimerRef.current = null;
      }
      if (swTalkTimerRef.current !== null) {
        window.clearTimeout(swTalkTimerRef.current);
        swTalkTimerRef.current = null;
      }
      aoedePlayer.stop();
      princessVoice.stop();
      speechQueueRef.current = [];
      speechBusyRef.current = false;
      lastEnqueuedMsgIdRef.current = 0;
    }
    let added = false;
    for (let i = 0; i < swMessages.length; i++) {
      const m = swMessages[i];
      if (m.id > lastEnqueuedMsgIdRef.current) {
        speechQueueRef.current.push(m);
        lastEnqueuedMsgIdRef.current = m.id;
        added = true;
      }
    }
    if (added) {
      drainSpeechQueueRef.current();
    }
  }, [swMessages]);

  // Also animate & speak her current line when her messages modal transitions open (only if idle)
  useEffect(() => {
    const opened = storyModalOpen && !prevStoryModalOpenRef.current;
    prevStoryModalOpenRef.current = storyModalOpen;
    if (!opened || !latestSwMsgRef.current || speechBusyRef.current) return;
    const msg = latestSwMsgRef.current;
    speechBusyRef.current = true;
    setActiveSpokenMsg(msg);
    speakSnowWhiteLine(formatSnowWhiteMessage(msg, activeLang), activeLang, false, msg, () => {
      speechBusyRef.current = false;
      drainSpeechQueueRef.current();
    });
  }, [storyModalOpen, activeLang, speakSnowWhiteLine]);

  useEffect(() => {
    const voiceActive = swVoiceEnabled && soundOn;
    engineRef.current?.setSnowWhiteVoiceActive(voiceActive);
    if (!voiceActive) {
      activeSpeechTokenRef.current++;
      if (speechGapTimerRef.current !== null) {
        window.clearTimeout(speechGapTimerRef.current);
        speechGapTimerRef.current = null;
      }
      aoedePlayer.stop();
      princessVoice.stop();
      while (speechQueueRef.current.length > 0) {
        const queued = speechQueueRef.current.shift();
        if (queued) engineRef.current?.notifySnowWhiteSpeechCompleted(queued.id);
      }
      speechBusyRef.current = false;
      setSwTalking(false);
    }
  }, [swVoiceEnabled, soundOn]);

  // Play the 40% intro loop independently of language at match start, then one-shot EN/DE/FR song
  const hasSnapshot = snapshot !== null;
  const snapshotLang = snapshot?.language ?? null;
  useEffect(() => {
    if (!hasSnapshot || snapshotLang === null) return;
    themeSongs.sync(snapshotLang, soundOn);
  }, [hasSnapshot, snapshotLang, soundOn, bgMusicEnabled, songsEnabled]);

  // Gently duck the active theme song while Snow White is speaking
  useEffect(() => {
    themeSongs.setDucked(swTalking && swVoiceEnabled && soundOn);
  }, [swTalking, swVoiceEnabled, soundOn]);

  // Smoothly blend in slightly transparent board coordinates mentioned while Snow White speaks
  const latestSwNotation = currentDisplayedMsg?.notation ?? '';
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (!swTalking) {
      engine.setSpokenCoordinates([]);
      return;
    }
    const source = `${latestSwNotation} ${latestSwText}`;
    const matches = source.match(/(?<![a-z0-9])([a-g][1-7])(?![a-z0-9])/gi) ?? [];
    const unique = Array.from(new Set(matches.map((m) => m.toLowerCase())));
    engine.setSpokenCoordinates(unique);
    return () => {
      engineRef.current?.setSpokenCoordinates([]);
    };
  }, [swTalking, latestSwNotation, latestSwText]);

  useEffect(() => {
    return () => {
      activeSpeechTokenRef.current++;
      aoedePlayer.stop();
      princessVoice.stop();
      themeSongs.dispose();
      if (swTalkTimerRef.current !== null) {
        window.clearTimeout(swTalkTimerRef.current);
      }
      if (speechGapTimerRef.current !== null) {
        window.clearTimeout(speechGapTimerRef.current);
      }
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      const engine = engineRef.current;
      if (!engine) return;
      const key = e.key.toLowerCase();

      if (key === 'escape') {
        setDrawerOpen(false);
      } else if (key === 'u') {
        engine.undo();
      } else if (key === 'y') {
        engine.redo();
      } else if (key === 'h') {
        engine.requestHint();
      } else if (key === 'c') {
        engine.cycleCameraPreset();
      } else if (key === 'd') {
        setDockOpen((prev) => !prev);
      } else if (key === 'm') {
        if (snapshot) {
          const nextSound = !snapshot.soundEnabled;
          engine.setSoundEnabled(nextSound);
          themeSongs.sync(snapshot.language, nextSound);
        }
      } else if (key === 'r' && !e.metaKey && !e.ctrlKey) {
        engine.newGame();
        if (snapshot) {
          themeSongs.onNewMatch(snapshot.language, snapshot.soundEnabled);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [snapshot]);

  // Show transparent mouse controls guide on the right edge while the mouse moves, retract when idle
  useEffect(() => {
    const showAndScheduleHide = (ev?: Event) => {
      if (ev && 'pointerType' in ev && (ev as PointerEvent).pointerType === 'touch') return;
      setMouseMenuVisible(true);
      if (mouseIdleTimerRef.current !== null) {
        window.clearTimeout(mouseIdleTimerRef.current);
      }
      mouseIdleTimerRef.current = window.setTimeout(() => {
        setMouseMenuVisible(false);
        mouseIdleTimerRef.current = null;
      }, 2400);
    };

    window.addEventListener('pointermove', showAndScheduleHide, { passive: true });
    window.addEventListener('wheel', showAndScheduleHide, { passive: true });
    return () => {
      window.removeEventListener('pointermove', showAndScheduleHide);
      window.removeEventListener('wheel', showAndScheduleHide);
      if (mouseIdleTimerRef.current !== null) {
        window.clearTimeout(mouseIdleTimerRef.current);
        mouseIdleTimerRef.current = null;
      }
    };
  }, []);

  // Track browser fullscreen state so the lower-left button swaps cleanly between Full Screen & Reduce
  useEffect(() => {
    const syncFullscreen = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(document.fullscreenElement || doc.webkitFullscreenElement));
    };
    syncFullscreen();
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    if (document.fullscreenElement || doc.webkitFullscreenElement) {
      const exit = document.exitFullscreen?.() ?? doc.webkitExitFullscreen?.();
      if (exit && typeof (exit as Promise<void>).catch === 'function') {
        (exit as Promise<void>).catch(() => {});
      }
    } else {
      const enter = root.requestFullscreen?.() ?? root.webkitRequestFullscreen?.();
      if (enter && typeof (enter as Promise<void>).catch === 'function') {
        (enter as Promise<void>).catch(() => {});
      }
    }
  }, []);

  const openDrawer = (tab: DrawerTab) => {
    if (drawerOpen && drawerTab === tab) {
      setDrawerOpen(false);
    } else {
      setDrawerTab(tab);
      setDrawerOpen(true);
    }
  };

  const lightActive = snapshot?.turn === 'light' && snapshot.winner === null && snapshot.drawReason === null;
  const darkActive = snapshot?.turn === 'dark' && snapshot.winner === null && snapshot.drawReason === null;

  return (
    <div className="relative h-full w-full overflow-hidden bg-black">
      {/* Dedicated WebGL container with explicit absolute sizing so mobile never collapses to 0x0 */}
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full"
        style={{ width: '100%', height: '100%' }}
      />

      {/* Graceful 2D wooden SVG fallback only when WebGL fails or loses context */}
      {snapshot?.webglError && (
        <BoardFallback2D
          snapshot={snapshot}
          onNodeClick={(idx) => engineRef.current?.handleNodeClick(idx)}
        />
      )}

      {/* Minimal Top HUD Strip (unboxed editorial typography, unobstructed board center) */}
      {snapshot && (
        <header className="pointer-events-none fixed left-0 right-0 top-0 z-20 flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-4 pt-3.5 sm:px-6 sm:pt-5 xl:flex-nowrap">
          {/* Top-Left: 3D Emblem, Wordmark & Fairy-Tale Subtitle */}
          <div className="pointer-events-auto flex min-w-0 flex-col gap-0.5">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <img
                src="./favicon-192x192.png"
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="h-[58px] w-[58px] shrink-0 rounded-lg border border-[#e3c284]/35 shadow-md sm:h-[76px] sm:w-[76px] sm:rounded-xl"
              />
              <div className="flex min-w-0 flex-col">
                <h1 className="font-display whitespace-nowrap text-xl font-semibold leading-tight tracking-wide text-[#f6ead3] sm:text-3xl">
                  {t.title}
                </h1>
                <p className="font-display truncate text-xs italic leading-snug tracking-wide text-[#d9b879] sm:text-sm">
                  {t.storySubtitle}
                </p>
                <p
                  onDoubleClick={() => {
                    setDownloadCode('');
                    setDownloadError(null);
                    setDownloadPromptOpen(true);
                  }}
                  onPointerUp={(e) => {
                    if (e.pointerType !== 'touch') return;
                    const nowMs = Date.now();
                    if (nowMs - lastVersionTapRef.current < 420) {
                      lastVersionTapRef.current = 0;
                      setDownloadCode('');
                      setDownloadError(null);
                      setDownloadPromptOpen(true);
                    } else {
                      lastVersionTapRef.current = nowMs;
                    }
                  }}
                  className="font-display cursor-default select-none truncate text-xs italic leading-snug tracking-wide text-[#d9b879] sm:text-sm"
                >
                  v1.1.0 · copyright by Jan Rom 2026
                </p>
              </div>
            </div>
          </div>

          {/* Top-Center: Game Information Line centered along the upper edge */}
          <div className="pointer-events-auto order-3 flex w-full flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 text-center text-xs text-[#cbb593] xl:order-none xl:absolute xl:left-1/2 xl:top-5 xl:w-auto xl:-translate-x-1/2 xl:flex-nowrap xl:whitespace-nowrap">
            <span>{t.subtitle[snapshot.rules.variant]}</span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-mono-tabular whitespace-nowrap ${
                lightActive ? 'font-semibold text-[#f7d794]' : ''
              }`}
            >
              {t.white} {snapshot.onBoardLight + snapshot.unplacedLight} ({t.handShort(snapshot.unplacedLight)})
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-mono-tabular whitespace-nowrap ${
                darkActive ? 'font-semibold text-[#f7d794]' : ''
              }`}
            >
              {t.black} · {SNOW_WHITE_NAME[activeLang]} {snapshot.onBoardDark + snapshot.unplacedDark} ({t.handShort(snapshot.unplacedDark)})
            </span>
          </div>

          {/* Top-Right: Language Switcher, Compact Drawer Triggers & Snow White Avatar */}
          <div className="pointer-events-auto flex shrink-0 items-center gap-2">
            <div
              className="hud-surface-soft flex items-center gap-0.5 rounded-lg p-1"
              role="group"
              aria-label="Language"
            >
              {LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => {
                    engineRef.current?.setLanguage(lang);
                    themeSongs.sync(lang, soundOn);
                  }}
                  className={`h-8 whitespace-nowrap rounded-md px-2 text-[11px] font-semibold uppercase tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-[#d9b166] sm:h-9 ${
                    activeLang === lang
                      ? 'bg-[#d9b166] text-[#1d140e]'
                      : 'text-[#d6c2a2] hover:bg-white/10 hover:text-[#fff5e4]'
                  }`}
                  aria-pressed={activeLang === lang}
                >
                  {lang.toUpperCase()}
                </button>
              ))}
            </div>

            <nav
              className="hud-surface-soft flex items-center gap-1 rounded-lg p-1"
              aria-label={t.titleSetup}
            >
              <IconBtn
                label={t.navNotation}
                onClick={() => openDrawer('history')}
                active={drawerOpen && drawerTab === 'history'}
              >
                <ScrollText className="h-4 w-4" />
              </IconBtn>
              <IconBtn
                label={t.navRules}
                onClick={() => openDrawer('rules')}
                active={drawerOpen && drawerTab === 'rules'}
              >
                <BookOpen className="h-4 w-4" />
              </IconBtn>
              <IconBtn
                label={t.navStats}
                onClick={() => openDrawer('stats')}
                active={drawerOpen && drawerTab === 'stats'}
              >
                <Trophy className="h-4 w-4" />
              </IconBtn>
              <IconBtn
                label={t.navSetup}
                onClick={() => openDrawer('settings')}
                active={drawerOpen && drawerTab === 'settings'}
              >
                <SlidersHorizontal className="h-4 w-4" />
              </IconBtn>
            </nav>

            {/* Snow White Portrait Avatar (Upper-Right Frame) */}
            <button
              type="button"
              onClick={() => setStoryModalOpen((prev) => !prev)}
              title={SNOW_WHITE_UI[activeLang].openMessages}
              aria-label={SNOW_WHITE_UI[activeLang].openMessages}
              aria-expanded={storyModalOpen}
              className={`relative h-[68px] w-[68px] shrink-0 overflow-hidden rounded-full bg-black transition-all duration-300 hover:scale-105 focus-visible:outline-2 focus-visible:outline-[#d9b166] sm:h-[82px] sm:w-[82px] ${
                swTalking
                  ? 'ring-2 ring-[#ffd873]/85 shadow-[0_0_28px_rgba(255,212,102,0.52)]'
                  : storyModalOpen
                    ? 'ring-1 ring-[#ffd56a]/70 shadow-[0_4px_16px_rgba(0,0,0,0.5)]'
                    : 'ring-1 ring-[#d9b166]/40 shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
              }`}
            >
              <SnowWhitePortrait mood={snapshot.snowWhiteMood} talking={swTalking} />
            </button>
          </div>
        </header>
      )}

      {/* Live Speech Bubble beneath Snow White's portrait while talking */}
      {snapshot &&
        swTalking &&
        !storyModalOpen &&
        !drawerOpen &&
        latestSwMsg && (
          <button
            type="button"
            onClick={() => {
              if (latestSwText) speakSnowWhiteLine(latestSwText, activeLang, true);
            }}
            title={activeLang === 'de' ? 'Anhören' : activeLang === 'fr' ? 'Écouter' : 'Listen'}
            aria-label={`${SNOW_WHITE_NAME[activeLang]}: ${latestSwText}`}
            className="hud-surface fixed right-3 top-[92px] z-30 max-w-[min(86vw,290px)] rounded-xl border border-[#ffd873]/55 px-3.5 py-2.5 text-left text-xs leading-relaxed text-[#f7ebd4] shadow-[0_10px_30px_rgba(0,0,0,0.55)] transition-transform hover:scale-[1.02] sm:right-6 sm:top-[108px]"
          >
            <span
              aria-hidden="true"
              className="absolute -top-1.5 right-6 h-3 w-3 rotate-45 border-l border-t border-[#ffd873]/55 bg-[#120e0b]/95 sm:right-7"
            />
            <span className="block font-display text-[13px] font-semibold text-[#ffd873]">
              {SNOW_WHITE_NAME[activeLang]}
            </span>
            <span className="mt-0.5 block">“{latestSwText}”</span>
          </button>
        )}

      {/* Snow White's Upper-Right Messages Modal */}
      {snapshot && (
        <SnowWhiteMessagesModal
          open={storyModalOpen && !drawerOpen}
          language={activeLang}
          mood={snapshot.snowWhiteMood}
          talking={swTalking}
          voiceEnabled={swVoiceEnabled && soundOn}
          snowWhiteSide={
            snapshot.mode === 'pvai' && snapshot.humanSide === 'dark' ? 'light' : 'dark'
          }
          messages={snapshot.snowWhiteMessages}
          showCharacters={snapshot.showCharacters}
          onToggleCharacters={() =>
            engineRef.current?.setShowCharacters(!snapshot.showCharacters)
          }
          onToggleVoice={() => {
            setSwVoiceEnabled((prev) => {
              const next = !prev;
              if (!next) {
                aoedePlayer.stop();
                princessVoice.stop();
              }
              return next;
            });
          }}
          onSpeakLatest={() => {
            if (latestSwText) speakSnowWhiteLine(latestSwText, activeLang, true);
          }}
          onClose={() => setStoryModalOpen(false)}
        />
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      {snapshot && (
        <div
          className={`fixed bottom-0 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center transition-transform duration-300 ease-out ${
            snapshot.showCalcLines ? 'w-[min(96vw,780px)]' : 'w-fit max-w-[96vw]'
          } ${
            dockOpen ? 'translate-y-0 pb-1.5 sm:pb-2.5' : 'translate-y-[calc(100%-24px)] pb-0'
          }`}
        >
          {/* Collapse / Expand toggle tab */}
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            className="hud-surface-soft flex items-center gap-1 rounded-t-md border-b-0 px-2.5 py-0.5 text-[10px] font-medium leading-tight text-[#d4bfa0] transition-colors hover:text-[#fff3dd] focus-visible:outline-2 focus-visible:outline-[#d9b166]"
            aria-expanded={dockOpen}
            aria-label={dockOpen ? t.hideControls : t.showControls}
          >
            {dockOpen ? (
              <>
                <ChevronDown className="h-3 w-3" />
                <span>{t.hideControls}</span>
              </>
            ) : (
              <>
                <ChevronUp className="h-3 w-3" />
                <span>{t.showControls}</span>
              </>
            )}
          </button>

          {/* Main dock panel */}
          <div className="hud-surface w-full rounded-lg px-2.5 py-1.5 sm:px-3 sm:py-1.5">
            {/* Status & optional hint line */}
            <div className="flex flex-nowrap items-center justify-between gap-3 border-b border-[#dab986]/15 pb-1">
              <div className="flex min-w-0 items-center gap-1.5 text-[11px] sm:text-xs">
                <span
                  aria-hidden="true"
                  className="inline-block h-2 w-2 shrink-0 rounded-full border border-[#d9b166]/60"
                  style={{
                    backgroundColor:
                      snapshot.winner !== null
                        ? snapshot.winner === 'light'
                          ? '#ebd4aa'
                          : '#2e1d14'
                        : snapshot.turn === 'light'
                        ? '#ebd4aa'
                        : '#2e1d14',
                  }}
                />
                <span
                  className={`truncate ${
                    snapshot.pendingCapture
                      ? 'font-semibold text-[#f59c7f]'
                      : snapshot.winner !== null
                      ? 'font-semibold text-[#f7d794]'
                      : 'text-[#f2e6d0]'
                  }`}
                >
                  {snapshot.statusLine}
                </span>
              </div>

              {snapshot.lastMoveNotation && (
                <span className="font-mono-tabular shrink-0 whitespace-nowrap text-[10px] text-[#baa485]">
                  {t.lastMove}: {snapshot.lastMoveNotation}
                </span>
              )}
            </div>

            {snapshot.hint && (
              <p className="pt-1 text-[11px] leading-snug text-[#89dce9]">
                {t.suggestionPrefix(snapshot.hint.notation)} {formatHintReason(snapshot.hint, t)}
              </p>
            )}

            {/* Simplified Step-by-Step AI Calculation Bar (with optional All lines view) */}
            {snapshot.showCalcLines && snapshot.calcTrace && (
              <div className="mt-1.5 border-t border-[#dab986]/15 pt-1.5">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] text-[#cbb593]">
                  <div className="flex items-center gap-1.5">
                    {snapshot.calcTraceCount > 1 && (
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            engineRef.current?.selectCalcTrace(snapshot.calcTraceIndex - 1)
                          }
                          disabled={snapshot.calcTraceIndex <= 0}
                          title={t.calcPrev}
                          aria-label={t.calcPrev}
                          className="flex h-5 w-5 items-center justify-center rounded text-[#d6c2a2] transition-colors hover:bg-white/10 disabled:opacity-30"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            engineRef.current?.selectCalcTrace(snapshot.calcTraceIndex + 1)
                          }
                          disabled={snapshot.calcTraceIndex >= snapshot.calcTraceCount - 1}
                          title={t.calcNext}
                          aria-label={t.calcNext}
                          className="flex h-5 w-5 items-center justify-center rounded text-[#d6c2a2] transition-colors hover:bg-white/10 disabled:opacity-30"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                    <span className="font-medium text-[#efe0c4]">
                      {t.calcMoveLabel(
                        snapshot.calcTrace.moveNumber,
                        getPlayerName(snapshot.calcTrace.player, activeLang)
                      )}
                    </span>
                    {snapshot.calcViewMode === 'step' && snapshot.calcStepCount > 0 ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular text-[#ffd56a]">
                          {t.calcStepLabel(snapshot.calcStepIndex + 1, snapshot.calcStepCount)}
                        </span>
                      </>
                    ) : (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {t.calcNodes(snapshot.calcTrace.totalNodes)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {t.calcDepth(snapshot.calcTrace.maxDepthReached)}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {snapshot.calcCurrentBestNotation && (
                      <span className="font-mono-tabular text-[#ffd56a]">
                        {t.calcBestSoFar}: {snapshot.calcCurrentBestNotation}
                      </span>
                    )}
                    <div className="flex overflow-hidden rounded-md border border-[#dab986]/25 bg-black/40 text-[10px]">
                      <button
                        type="button"
                        onClick={() => engineRef.current?.setCalcViewMode('step')}
                        className={`px-2 py-0.5 transition-colors ${
                          snapshot.calcViewMode === 'step'
                            ? 'bg-[#d9b166]/25 font-medium text-[#ffd873]'
                            : 'text-[#bfa988] hover:bg-white/5 hover:text-[#f2e6d0]'
                        }`}
                      >
                        {t.calcModeStep}
                      </button>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.setCalcViewMode('all')}
                        className={`border-l border-[#dab986]/20 px-2 py-0.5 transition-colors ${
                          snapshot.calcViewMode === 'all'
                            ? 'bg-[#d9b166]/25 font-medium text-[#ffd873]'
                            : 'text-[#bfa988] hover:bg-white/5 hover:text-[#f2e6d0]'
                        }`}
                      >
                        {t.calcModeAll}
                      </button>
                    </div>
                  </div>
                </div>

                {snapshot.calcViewMode === 'step' && snapshot.calcStepCount > 0 ? (
                  <div className="mt-1 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.stepCalc(-1)}
                      disabled={snapshot.calcStepIndex <= 0}
                      title={t.calcPrevStep}
                      aria-label={t.calcPrevStep}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-[#dab986]/25 bg-black/40 text-[#efe0c4] transition-colors hover:bg-white/10 disabled:opacity-30"
                    >
                      <ChevronLeft className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.toggleCalcReplay()}
                      title={snapshot.calcPlaying ? t.calcPause : t.calcReplay}
                      aria-label={snapshot.calcPlaying ? t.calcPause : t.calcReplay}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-[#dab986]/25 bg-black/40 text-[#ffd56a] transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#d9b166]"
                    >
                      {snapshot.calcPlaying ? (
                        <Pause className="h-3 w-3" />
                      ) : (
                        <Play className="h-3 w-3 translate-x-[0.5px]" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.stepCalc(1)}
                      disabled={snapshot.calcStepIndex >= snapshot.calcStepCount - 1}
                      title={t.calcNextStep}
                      aria-label={t.calcNextStep}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-[#dab986]/25 bg-black/40 text-[#efe0c4] transition-colors hover:bg-white/10 disabled:opacity-30"
                    >
                      <ChevronRight className="h-3 w-3" />
                    </button>

                    {/* Clickable sequential step track */}
                    <div className="flex h-6 flex-1 items-center gap-1 rounded border border-[#dab986]/25 bg-black/45 px-1.5">
                      {snapshot.calcStepKinds.map((kind, idx) => {
                        const isCurrent = idx === snapshot.calcStepIndex;
                        const isPast = idx < snapshot.calcStepIndex;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => engineRef.current?.setCalcStepIndex(idx)}
                            title={`${t.calcStepLabel(idx + 1, snapshot.calcStepCount)} · ${t.calcLegend[kind]}`}
                            aria-label={`${t.calcStepLabel(idx + 1, snapshot.calcStepCount)} · ${t.calcLegend[kind]}`}
                            className="flex h-5 flex-1 items-center"
                          >
                            <span
                              className="block w-full rounded-sm transition-all duration-150"
                              style={{
                                height: isCurrent ? '12px' : isPast ? '6px' : '4px',
                                backgroundColor: AI_EVENT_HEX[kind],
                                opacity: isCurrent ? 1 : isPast ? 0.6 : 0.2,
                                boxShadow: isCurrent ? `0 0 8px ${AI_EVENT_HEX[kind]}` : 'none',
                              }}
                            />
                          </button>
                        );
                      })}
                    </div>

                    {snapshot.calcActiveStep && (
                      <div className="hidden items-center gap-1.5 whitespace-nowrap text-[11px] sm:flex">
                        <span
                          aria-hidden="true"
                          className="inline-block h-2 w-2 rounded-full"
                          style={{ backgroundColor: AI_EVENT_HEX[snapshot.calcActiveStep.kind] }}
                        />
                        <span className="text-[#e7d6b9]">
                          {t.calcLegend[snapshot.calcActiveStep.kind]}
                        </span>
                        <span className="font-mono-tabular font-medium text-[#fff4de]">
                          {snapshot.calcActiveStep.notation}
                        </span>
                        <span className="font-mono-tabular text-[#b9a384]">
                          ({snapshot.calcActiveStep.score >= 0 ? '+' : ''}
                          {snapshot.calcActiveStep.score})
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Full Millisecond Histogram Scrubber (All lines mode) */
                  <div className="mt-1 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.toggleCalcReplay()}
                      title={snapshot.calcPlaying ? t.calcPause : t.calcReplay}
                      aria-label={snapshot.calcPlaying ? t.calcPause : t.calcReplay}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-[#dab986]/25 bg-black/40 text-[#ffd56a] transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[#d9b166]"
                    >
                      {snapshot.calcPlaying ? (
                        <Pause className="h-3 w-3" />
                      ) : (
                        <Play className="h-3 w-3 translate-x-[0.5px]" />
                      )}
                    </button>

                    {(() => {
                      const totalMs = Math.max(0.1, snapshot.calcTrace.totalMs);
                      const cursorPct = Math.max(0, Math.min(100, (snapshot.calcCursorMs / totalMs) * 100));
                      return (
                        <div className="relative h-6 flex-1 select-none">
                          <div className="pointer-events-none absolute inset-0 overflow-hidden rounded border border-[#dab986]/25 bg-black/55">
                            <div
                              className="absolute inset-0 flex items-end gap-[1px] px-0.5 py-[1px]"
                              aria-hidden="true"
                            >
                              {snapshot.calcTrace.timelineBins.map((bin, idx) => {
                                const binMs =
                                  ((idx + 0.5) / snapshot.calcTrace!.timelineBins.length) *
                                  snapshot.calcTrace!.totalMs;
                                const active = binMs <= snapshot.calcCursorMs;
                                return (
                                  <span
                                    key={idx}
                                    className="flex-1 rounded-t-[1px]"
                                    style={{
                                      height: `${Math.max(12, Math.round(bin.density * 100))}%`,
                                      backgroundColor: AI_EVENT_HEX[bin.dominantKind],
                                      opacity: bin.density === 0 ? 0.05 : active ? 0.84 : 0.18,
                                    }}
                                  />
                                );
                              })}
                            </div>
                          </div>

                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -top-1.5 bottom-0 z-10 w-0 -translate-x-1/2"
                            style={{ left: `${cursorPct}%` }}
                          >
                            <span className="absolute left-1/2 top-0 h-2.5 w-3.5 -translate-x-1/2 rounded-sm border border-[#2a1d11] bg-gradient-to-b from-[#ffe7a6] to-[#c9963f] shadow-[0_1px_5px_rgba(0,0,0,0.75),0_0_8px_rgba(255,213,106,0.6)]" />
                            <span className="absolute bottom-0 left-1/2 top-2 w-[2px] -translate-x-1/2 rounded-full bg-[#ffd56a] shadow-[0_0_8px_rgba(255,213,106,0.9)]" />
                          </div>

                          <input
                            type="range"
                            min={0}
                            max={totalMs}
                            step={Math.max(0.01, totalMs / 1000)}
                            value={snapshot.calcCursorMs}
                            onChange={(e) =>
                              engineRef.current?.setCalcCursorMs(Number(e.target.value))
                            }
                            aria-label={t.calcToggle}
                            className="calc-range absolute inset-0 z-20 h-full w-full"
                          />
                        </div>
                      );
                    })()}

                    <span className="font-mono-tabular hidden whitespace-nowrap text-[10px] text-[#b9a384] sm:inline">
                      {t.calcLinesShown(snapshot.calcVisibleCount, snapshot.calcTrace.eventCount)}
                    </span>
                  </div>
                )}

                {/* Minimal unboxed color legend + slow-motion replay speed handle */}
                <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[10px] text-[#bba585]">
                  {snapshot.calcViewMode === 'step' && snapshot.calcActiveStep ? (
                    <div className="flex items-center gap-2 sm:hidden">
                      <span
                        aria-hidden="true"
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: AI_EVENT_HEX[snapshot.calcActiveStep.kind] }}
                      />
                      <span className="text-[#e7d6b9]">
                        {t.calcLegend[snapshot.calcActiveStep.kind]}
                      </span>
                      <span className="font-mono-tabular font-medium text-[#fff4de]">
                        {snapshot.calcActiveStep.notation}
                      </span>
                    </div>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    {(snapshot.calcViewMode === 'step'
                      ? (['root', 'mill', 'capture', 'best'] as const)
                      : AI_EVENT_ORDER
                    ).map((kind) => (
                      <span key={kind} className="flex items-center gap-1 whitespace-nowrap">
                        <span
                          aria-hidden="true"
                          className="inline-block h-[2px] w-2.5 rounded-full"
                          style={{ backgroundColor: AI_EVENT_HEX[kind] }}
                        />
                        <span>{t.calcLegend[kind]}</span>
                      </span>
                    ))}
                  </div>

                  {(() => {
                    const sliderVal = speedToSlider(snapshot.calcSpeed);
                    const fillPct = Math.max(0, Math.min(100, sliderVal * 100));
                    return (
                      <label
                        className="flex shrink-0 items-center gap-1.5"
                        title={t.calcSpeedTitle}
                      >
                        <Gauge className="h-3 w-3 shrink-0 text-[#d9b166]" aria-hidden="true" />
                        <span className="whitespace-nowrap text-[#cbb593]">
                          {t.calcSpeedLabel}
                        </span>
                        <span className="relative flex h-4 w-20 items-center sm:w-24">
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 h-1 rounded-full bg-[#dab986]/20"
                          />
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute left-0 h-1 rounded-full bg-[#d9b166]"
                            style={{ width: `${fillPct}%` }}
                          />
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.01}
                            value={sliderVal}
                            onChange={(e) =>
                              engineRef.current?.setCalcSpeed(sliderToSpeed(Number(e.target.value)))
                            }
                            aria-label={t.calcSpeedTitle}
                            className="calc-speed-range relative z-10 h-4 w-full"
                          />
                        </span>
                        <span className="font-mono-tabular w-9 text-right text-[#f2e6d0]">
                          {formatCalcSpeed(snapshot.calcSpeed)}
                        </span>
                      </label>
                    );
                  })()}
                </div>
              </div>
            )}

            {/* Action buttons row */}
            <div className="mt-1.5 flex flex-nowrap items-center justify-between gap-1.5">
              <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-0.5">
                <DockButton
                  label={t.undo}
                  onClick={() => engineRef.current?.undo()}
                  disabled={!snapshot.canUndo}
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </DockButton>
                <DockButton
                  label={t.redo}
                  onClick={() => engineRef.current?.redo()}
                  disabled={!snapshot.canRedo}
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </DockButton>
                <DockButton
                  label={t.hint}
                  onClick={() => engineRef.current?.requestHint()}
                  disabled={snapshot.winner !== null || snapshot.drawReason !== null || snapshot.aiThinking}
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                </DockButton>
                <DockButton
                  label={t.view}
                  onClick={() => engineRef.current?.cycleCameraPreset()}
                >
                  <Camera className="h-3.5 w-3.5" />
                </DockButton>
                <DockButton
                  label={t.calcToggle}
                  onClick={() =>
                    engineRef.current?.setShowCalcLines(!snapshot.showCalcLines)
                  }
                  active={snapshot.showCalcLines}
                >
                  <Activity className="h-3.5 w-3.5" />
                </DockButton>
                <span
                  aria-hidden="true"
                  className="mx-0.5 hidden h-4 w-px shrink-0 bg-[#dab986]/20 sm:inline-block"
                />
                <DockButton
                  label={t.dwarfsLabel}
                  title={t.dwarfsTitle}
                  onClick={() =>
                    engineRef.current?.setShowCharacters(!snapshot.showCharacters)
                  }
                  active={snapshot.showCharacters}
                >
                  <Users className="h-3.5 w-3.5" />
                </DockButton>
                <DockButton
                  label={t.forestLabel}
                  title={t.forestTitle}
                  onClick={() =>
                    engineRef.current?.setShowForest(!snapshot.showForest)
                  }
                  active={snapshot.showForest}
                >
                  <Trees className="h-3.5 w-3.5" />
                </DockButton>
                <DockButton
                  label={t.boardAnimLabel}
                  title={t.boardAnimTitle}
                  onClick={() =>
                    engineRef.current?.setShowBoardAnimations(!snapshot.showBoardAnimations)
                  }
                  active={snapshot.showBoardAnimations}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                </DockButton>
                <DockButton
                  label={t.natureAnimLabel}
                  title={t.natureAnimTitle}
                  onClick={() =>
                    engineRef.current?.setShowNatureAnimations(!snapshot.showNatureAnimations)
                  }
                  active={snapshot.showNatureAnimations}
                >
                  <Leaf className="h-3.5 w-3.5" />
                </DockButton>
                <DockButton
                  label={t.playMusicLabel}
                  title={t.playMusicTitle}
                  onClick={() => {
                    engineRef.current?.setSoundEnabled(true);
                    setBgMusicEnabled(true);
                    themeSongs.playMusicNow(activeLang, true);
                  }}
                >
                  <Play className="h-3.5 w-3.5" />
                </DockButton>
                <DockButton
                  label={t.musicLabel}
                  title={t.musicTitle}
                  onClick={() => {
                    const next = !bgMusicEnabled;
                    setBgMusicEnabled(next);
                    themeSongs.setBgMusicEnabled(next);
                    themeSongs.sync(activeLang, soundOn);
                  }}
                  active={bgMusicEnabled && soundOn}
                >
                  <Music className="h-3.5 w-3.5" />
                </DockButton>
                <DockButton
                  label={t.songsLabel}
                  title={t.songsTitle}
                  onClick={() => {
                    const next = !songsEnabled;
                    setSongsEnabled(next);
                    if (next) {
                      setBgMusicEnabled(true);
                      themeSongs.triggerSongNow(activeLang, soundOn);
                    } else {
                      themeSongs.setSongsEnabled(false);
                      themeSongs.sync(activeLang, soundOn);
                    }
                  }}
                  active={songsEnabled && soundOn}
                >
                  <Disc3 className="h-3.5 w-3.5" />
                </DockButton>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <IconBtn
                  size="sm"
                  label={snapshot.soundEnabled ? t.mute : t.unmute}
                  onClick={() => {
                    const nextSound = !snapshot.soundEnabled;
                    engineRef.current?.setSoundEnabled(nextSound);
                    themeSongs.sync(activeLang, nextSound);
                  }}
                >
                  {snapshot.soundEnabled ? (
                    <Volume2 className="h-3.5 w-3.5" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5" />
                  )}
                </IconBtn>
                <button
                  type="button"
                  title={t.letSnowWhiteStartTitle}
                  onClick={() => {
                    engineRef.current?.startWithSnowWhiteFirst();
                    themeSongs.onNewMatch(activeLang, soundOn);
                  }}
                  className="flex h-7 items-center gap-1 whitespace-nowrap rounded-md border border-[#d9b166]/45 bg-[#20160f]/75 px-2 text-[10.5px] font-medium text-[#f2dfb7] transition-colors hover:bg-[#d9b166]/20 focus-visible:outline-2 focus-visible:outline-[#fff2d6]"
                >
                  <Crown className="h-3 w-3 text-[#e8c67f]" />
                  <span>{t.letSnowWhiteStart}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.newGame();
                    themeSongs.onNewMatch(activeLang, soundOn);
                  }}
                  className="flex h-7 items-center gap-1 whitespace-nowrap rounded-md bg-[#d9b166] px-2.5 text-[10.5px] font-semibold text-[#1d140d] transition-colors hover:bg-[#e5c27b] focus-visible:outline-2 focus-visible:outline-[#fff2d6]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>{snapshot.winner !== null || snapshot.drawReason !== null ? t.playAgain : t.newGame}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Side Drawer for Setup, Notation, Rules, Record */}
      {snapshot && (
        <SideDrawer
          open={drawerOpen}
          tab={drawerTab}
          snapshot={snapshot}
          onClose={() => setDrawerOpen(false)}
          onTabChange={setDrawerTab}
          onModeChange={(m) => engineRef.current?.setMode(m)}
          onHumanSideChange={(s) => engineRef.current?.setHumanSide(s)}
          onDifficultyChange={(d) => engineRef.current?.setDifficulty(d)}
          onVariantChange={(v) => engineRef.current?.setVariant(v)}
          onUpdateRules={(r) => engineRef.current?.updateRules(r)}
          onToggleCoords={(show) => engineRef.current?.setShowCoordinates(show)}
          onToggleValidTargets={(show) => engineRef.current?.setShowValidTargets(show)}
          onToggleNatureAnimations={(show) =>
            engineRef.current?.setShowNatureAnimations(show)
          }
          onResetStats={() => engineRef.current?.resetStats()}
        />
      )}

      {/* Auto-retracting compact transparent mouse controls guide on the right edge */}
      {snapshot && !drawerOpen && (
        <aside
          aria-hidden={!mouseMenuVisible}
          className={`pointer-events-none fixed bottom-12 right-2 z-20 hidden w-fit max-w-[138px] rounded-md border border-[#e3c284]/20 bg-[#140e0a]/30 px-1.5 py-1 text-[#f7ebd6] shadow-md transition-all duration-300 sm:block lg:right-3 lg:max-w-[228px] lg:rounded-lg lg:px-2 lg:py-1 ${
            mouseMenuVisible
              ? 'translate-x-0 opacity-95'
              : 'translate-x-[calc(100%+16px)] opacity-0'
          }`}
        >
          <div className="mb-0.5 flex items-center gap-1 border-b border-[#e3c284]/15 pb-0.5">
            <svg
              width="10"
              height="13"
              viewBox="0 0 20 26"
              fill="none"
              aria-hidden="true"
              className="shrink-0 text-[#f1cb80] lg:h-[14px] lg:w-[11px]"
            >
              <rect x="2" y="1.5" width="16" height="23" rx="8" stroke="currentColor" strokeWidth="1.8" />
              <line x1="10" y1="1.5" x2="10" y2="11" stroke="currentColor" strokeWidth="1.4" />
              <line x1="2" y1="11" x2="18" y2="11" stroke="currentColor" strokeWidth="1.3" strokeOpacity="0.6" />
              <rect x="8.5" y="4.5" width="3" height="4.8" rx="1.5" fill="currentColor" />
            </svg>
            <span className="truncate text-[8px] font-semibold tracking-wide text-[#f6d796] lg:text-[9px]">
              {t.mouseMenuTitle}
            </span>
          </div>
          <ul className="space-y-0.5 text-[7.5px] leading-tight lg:text-[8.5px]">
            <li className="truncate">
              <span className="font-semibold text-[#ffe4ab]">{t.mouseLeftClick}</span>
              <span className="hidden text-[#e7d6ba]/80 lg:inline"> · {t.mouseLeftClickDesc}</span>
            </li>
            <li className="truncate">
              <span className="font-semibold text-[#ffe4ab]">{t.mouseWheel}</span>
              <span className="hidden text-[#e7d6ba]/80 lg:inline"> · {t.mouseWheelDesc}</span>
            </li>
            <li className="truncate">
              <span className="font-semibold text-[#ffe4ab]">{t.mouseWheelPress}</span>
              <span className="hidden text-[#e7d6ba]/80 lg:inline"> · {t.mouseWheelPressDesc}</span>
            </li>
          </ul>
        </aside>
      )}

      {/* Transparent Full Screen / Reduce toggle on the lower-left edge */}
      {snapshot && (
        <button
          type="button"
          onClick={toggleFullscreen}
          title={isFullscreen ? t.fullscreenExit : t.fullscreenEnter}
          aria-label={isFullscreen ? t.fullscreenExit : t.fullscreenEnter}
          className="fixed bottom-3 left-3 z-30 flex h-7 items-center gap-1.5 rounded-md border border-[#e3c284]/30 bg-[#140e0a]/35 px-2 text-[10.5px] font-medium text-[#f4e6ca] transition-colors hover:border-[#e3c284]/55 hover:bg-[#140e0a]/55 focus-visible:outline-2 focus-visible:outline-[#d9b166]"
        >
          {isFullscreen ? (
            <Minimize2 className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5 shrink-0" />
          )}
          <span className="hidden sm:inline">
            {isFullscreen ? t.fullscreenExit : t.fullscreenEnter}
          </span>
        </button>
      )}

      {/* Transparent Frosted Dwarf Hover Popup */}
      {dwarfHover && snapshot && !drawerOpen && (
        <div
          role="tooltip"
          style={{
            left: Math.min(
              Math.max(12, dwarfHover.x + 16),
              typeof window !== 'undefined' ? window.innerWidth - 260 : dwarfHover.x + 16
            ),
            top:
              dwarfHover.y > 140
                ? Math.max(12, dwarfHover.y - 122)
                : Math.min(
                    typeof window !== 'undefined' ? window.innerHeight - 132 : dwarfHover.y + 18,
                    dwarfHover.y + 18
                  ),
          }}
          className="pointer-events-none fixed z-30 w-60 rounded-xl border border-[#e6c88d]/45 bg-[#140e0a]/40 px-3.5 py-2.5 text-[#fdf6e7] shadow-lg backdrop-blur-md transition-opacity duration-150"
        >
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-semibold tracking-wide text-[#ffe29e] drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
              {DWARF_NAMES[activeLang][dwarfHover.id]}
            </span>
            <span className="text-[10px] font-medium uppercase tracking-wider text-[#f0dab2]/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
              {DWARF_PROFILES[activeLang][dwarfHover.id].role}
            </span>
          </div>
          <p className="mt-1 text-[11px] font-medium italic leading-snug text-[#ffd98a]/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
            {DWARF_PROFILES[activeLang][dwarfHover.id].character}
          </p>
          <p className="mt-1 text-xs leading-snug text-[#f7eedc]/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
            {DWARF_PROFILES[activeLang][dwarfHover.id].interest}
          </p>
        </div>
      )}

      {/* Discreet almost-transparent secret code prompt for desktop download (double-click/tap version number) */}
      {downloadPromptOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/15 px-4"
          onClick={() => setDownloadPromptOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setDownloadPromptOpen(false);
          }}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              if (downloadBusy) return;
              const trimmed = downloadCode.trim();
              if (!trimmed) {
                setDownloadError('Invalid code');
                return;
              }
              setDownloadBusy(true);
              setDownloadError(null);
              try {
                const res = await fetch('/api/download-bundle', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ code: trimmed }),
                });
                if (!res.ok) {
                  if (res.status === 429) {
                    setDownloadError('Too many attempts. Try later.');
                  } else if (res.status === 404) {
                    setDownloadError('Archive unavailable');
                  } else {
                    setDownloadError('Invalid code');
                  }
                  return;
                }
                const blob = await res.blob();
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'Nine-Mens-Morris-Linux-Windows.zip';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                setDownloadPromptOpen(false);
                setDownloadCode('');
                setDownloadError(null);
              } catch {
                setDownloadError('Download failed');
              } finally {
                setDownloadBusy(false);
              }
            }}
            className="flex w-full max-w-[260px] flex-col gap-2 rounded-xl border border-[#e3c284]/25 bg-black/20 p-3.5 text-[#f6ead3] shadow-lg backdrop-blur-[2px]"
          >
            <input
              type="password"
              autoFocus
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={downloadCode}
              onChange={(e) => {
                setDownloadCode(e.target.value);
                if (downloadError) setDownloadError(null);
              }}
              placeholder="Code"
              aria-label="Download code"
              className="w-full rounded-md border border-[#e3c284]/30 bg-black/25 px-2.5 py-1.5 font-mono text-sm tracking-widest text-[#f6ead3] placeholder-[#cbb593]/50 focus:border-[#d9b166]/70 focus:outline-none"
            />
            {downloadError && (
              <span className="text-[11px] text-[#f4a5a5]/90">{downloadError}</span>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDownloadPromptOpen(false)}
                className="rounded-md px-2.5 py-1 text-xs text-[#cbb593] hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={downloadBusy}
                className="rounded-md border border-[#d9b166]/45 bg-[#d9b166]/25 px-3 py-1 text-xs font-medium text-[#f6ead3] hover:bg-[#d9b166]/40 disabled:opacity-50"
              >
                {downloadBusy ? '...' : 'OK'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function IconBtn({
  children,
  label,
  onClick,
  active = false,
  size = 'md',
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
  size?: 'sm' | 'md';
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`flex shrink-0 items-center justify-center rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-[#d9b166] ${
        size === 'sm' ? 'h-7 w-7' : 'h-9 w-9'
      } ${
        active
          ? 'bg-[#d9b166] text-[#1d140e]'
          : 'text-[#d6c2a2] hover:bg-white/10 hover:text-[#fff5e4]'
      }`}
    >
      {children}
    </button>
  );
}

function DockButton({
  children,
  label,
  title,
  onClick,
  disabled = false,
  active = false,
}: {
  children: React.ReactNode;
  label: string;
  title?: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title ?? label}
      aria-label={title ?? label}
      aria-pressed={active || undefined}
      className={`flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-[10.5px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-[#d9b166] sm:px-2 ${
        active
          ? 'bg-[#d9b166]/20 text-[#ffd56a] hover:bg-[#d9b166]/30'
          : 'text-[#e6d6bc] hover:bg-white/10 hover:text-[#fff6e6]'
      }`}
    >
      {children}
      <span className="hidden md:inline">{label}</span>
    </button>
  );
}
