import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Disc3,
  Download,
  FolderOpen,
  HelpCircle,
  Leaf,
  Lightbulb,
  Maximize2,
  Minimize2,
  Music,
  Play,
  Rainbow,
  Redo2,
  RotateCcw,
  Save,
  Sparkles,
  Trees,
  Undo2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BoardFallback2D } from './components/BoardFallback2D.tsx';
import { DwarfPortrait } from './components/DwarfPortrait.tsx';
import { RankMovePopup } from './components/RankMovePopup.tsx';
import { SideDrawer, type DrawerTab } from './components/SideDrawer.tsx';
import {
  SnowWhiteMessagesModal,
  SnowWhitePortrait,
} from './components/SnowWhiteAvatar.tsx';
import { RAINBOW_GRADIENT_CSS } from './game/calcColors.ts';
import { woodAudio } from './game/audio.ts';
import { themeSongs } from './game/themeSongs.ts';
import { princessVoice } from './game/princessVoice.ts';
import { aoedePlayer } from './game/aoedePlayer.ts';
import { MorrisEngine } from './game/engine.ts';
import { TRANSLATIONS, type Translations } from './game/i18n.ts';
import {
  DWARF_NAMES,
  DWARF_PROFILES,
  formatSnowWhiteMessage,
  getSpeakerName,
  SNOW_WHITE_NAME,
  SNOW_WHITE_UI,
} from './game/story.ts';
import type {
  DwarfId,
  HintSuggestion,
  HudSnapshot,
  Language,
  MoveEvalBreakdown,
  SnowWhiteMessage,
} from './game/types.ts';

function formatChrono(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

const RANK_FACTOR_KEYS: Array<Exclude<keyof MoveEvalBreakdown, 'total'>> = [
  'material',
  'closedMills',
  'twoPiece',
  'forkThreat',
  'doubleMills',
  'mobility',
  'blocked',
  'position',
  'pendingCapture',
];

function formatSignedScore(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}

const LANGUAGES: Language[] = ['en', 'de', 'fr'];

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
  const [rankExplainOpen, setRankExplainOpen] = useState(false);
  const [selectedRankIdx, setSelectedRankIdx] = useState(0);
  const [rankPopup, setRankPopup] = useState<{
    moveIndex: number;
    anchor: { x: number; y: number } | null;
  } | null>(null);
  const [canDownloadBundle, setCanDownloadBundle] = useState(false);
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
  const [saveFeedback, setSaveFeedback] = useState<'saved' | 'loaded' | null>(null);
  const saveFeedbackTimerRef = useRef<number | null>(null);
  const suppressSpeechSyncRef = useRef(false);

  const [bundleDownloadPct, setBundleDownloadPct] = useState<number | null>(null);
  const bundleDownloadBusyRef = useRef(false);

  // Only probe for the Linux & Windows download bundle in non-desktop (AI Studio) builds
  useEffect(() => {
    if (__OFFLINE_DESKTOP__) return;
    const ctrl = new AbortController();
    fetch('./api/download-bundle', { method: 'HEAD', signal: ctrl.signal, cache: 'no-store' })
      .then((res) => {
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (res.ok && ct.includes('zip')) {
          setCanDownloadBundle(true);
        }
      })
      .catch(() => {
        // Not running against a server that provides the desktop bundle
      });
    return () => ctrl.abort();
  }, []);

  const triggerDesktopBundleDownload = useCallback(() => {
    if (__OFFLINE_DESKTOP__ || !canDownloadBundle || bundleDownloadBusyRef.current) return;
    bundleDownloadBusyRef.current = true;
    setBundleDownloadPct(0);

    void (async () => {
      try {
        const headRes = await fetch('./api/download-bundle', {
          method: 'HEAD',
          cache: 'no-store',
        });
        if (!headRes.ok) {
          throw new Error('Bundle unavailable');
        }
        const rawSize =
          headRes.headers.get('x-bundle-size') || headRes.headers.get('content-length') || '0';
        const totalSize = Number.parseInt(rawSize, 10);
        if (!Number.isFinite(totalSize) || totalSize <= 22) {
          throw new Error('Invalid bundle size');
        }

        // Download in 2 MiB slices so reverse proxies never truncate the 25+ MB ZIP
        const CHUNK_BYTES = 2 * 1024 * 1024;
        const chunks: Uint8Array<ArrayBuffer>[] = [];
        let received = 0;

        for (let start = 0; start < totalSize; start += CHUNK_BYTES) {
          const end = Math.min(totalSize - 1, start + CHUNK_BYTES - 1);
          const expectedLen = end - start + 1;
          let chunkData: Uint8Array<ArrayBuffer> | null = null;

          for (let attempt = 0; attempt < 3; attempt++) {
            try {
              const res = await fetch(`./api/download-bundle?start=${start}&end=${end}`, {
                cache: 'no-store',
              });
              if (!res.ok) continue;
              const buf = await res.arrayBuffer();
              if (buf.byteLength === expectedLen) {
                chunkData = new Uint8Array(buf);
                break;
              }
            } catch {
              // Retry transient chunk failure
            }
          }

          if (!chunkData) {
            throw new Error(`Chunk ${start}-${end} failed`);
          }
          chunks.push(chunkData);
          received += chunkData.byteLength;
          setBundleDownloadPct(Math.min(99, Math.round((received / totalSize) * 100)));
        }

        if (received !== totalSize || chunks.length === 0) {
          throw new Error('Incomplete ZIP download');
        }

        // Verify ZIP local file header signature (PK\x03\x04) at byte 0
        const first = chunks[0];
        if (
          first.length < 4 ||
          first[0] !== 0x50 ||
          first[1] !== 0x4b ||
          first[2] !== 0x03 ||
          first[3] !== 0x04
        ) {
          throw new Error('Invalid ZIP header');
        }

        // Verify ZIP End of Central Directory signature (PK\x05\x06) across the tail bytes
        const tailLen = Math.min(totalSize, 65557);
        const tailProbe = new Uint8Array(tailLen);
        let tailRemaining = tailLen;
        for (let ci = chunks.length - 1; ci >= 0 && tailRemaining > 0; ci--) {
          const ch = chunks[ci];
          const take = Math.min(ch.length, tailRemaining);
          tailProbe.set(ch.subarray(ch.length - take), tailRemaining - take);
          tailRemaining -= take;
        }
        let hasEocd = false;
        for (let i = tailProbe.length - 22; i >= 0; i--) {
          if (
            tailProbe[i] === 0x50 &&
            tailProbe[i + 1] === 0x4b &&
            tailProbe[i + 2] === 0x05 &&
            tailProbe[i + 3] === 0x06
          ) {
            hasEocd = true;
            break;
          }
        }
        if (!hasEocd) {
          throw new Error('Missing ZIP End of Central Directory');
        }

        setBundleDownloadPct(100);
        const blob = new Blob(chunks, { type: 'application/zip' });
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = 'Nine-Mens-Morris-Linux-Windows.zip';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
      } catch (err) {
        console.warn('[bundle-download] Verified chunk download failed:', err);
      } finally {
        bundleDownloadBusyRef.current = false;
        window.setTimeout(() => setBundleDownloadPct(null), 900);
      }
    })();
  }, [canDownloadBundle]);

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
    engine.setOnRankClick((info) => {
      if (!info) {
        setRankPopup(null);
      } else {
        setSelectedRankIdx(info.moveIndex);
        setRankPopup({ moveIndex: info.moveIndex, anchor: { x: info.x, y: info.y } });
      }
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

  useEffect(() => {
    setSelectedRankIdx(0);
    setRankPopup(null);
  }, [snapshot?.moveRankSummary]);

  const swMessages = snapshot?.snowWhiteMessages;
  const latestSwMsg =
    swMessages && swMessages.length > 0 ? swMessages[swMessages.length - 1] : null;
  const currentDisplayedMsg = activeSpokenMsg ?? latestSwMsg;
  const activeSpeakerDwarfId: DwarfId | null =
    currentDisplayedMsg?.speaker && currentDisplayedMsg.speaker !== 'snow-white'
      ? currentDisplayedMsg.speaker
      : null;
  const activeSpeakerIsDwarf = activeSpeakerDwarfId !== null;
  const dwarfIsTalking = swTalking && activeSpeakerIsDwarf;
  const activeSpeakerName = currentDisplayedMsg
    ? getSpeakerName(currentDisplayedMsg, activeLang)
    : SNOW_WHITE_NAME[activeLang];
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
    const upcomingNow = speechQueueRef.current[0];
    if (upcomingNow?.directionReply && swVoiceEnabledRef.current && soundOnRef.current) {
      aoedePlayer.preloadDwarfMessage(upcomingNow, lang);
    }
    speakSnowWhiteLine(text, lang, false, nextMsg, () => {
      engineRef.current?.notifySnowWhiteSpeechCompleted(nextMsg.id);
      if (speechGapTimerRef.current !== null) {
        window.clearTimeout(speechGapTimerRef.current);
      }
      const upcoming = speechQueueRef.current[0];
      // Tight cue when a dwarf answers Snow White's piece-setting direction;
      // more relaxed, casual pause for all other dwarf remarks and general chatter.
      const gapMs = upcoming?.directionReply
        ? 90
        : upcoming?.key === 'dwarfRemark'
          ? 520
          : nextMsg.key === 'dwarfRemark' && !nextMsg.directionReply
            ? 380
            : 220;
      speechGapTimerRef.current = window.setTimeout(() => {
        speechGapTimerRef.current = null;
        speechBusyRef.current = false;
        drainSpeechQueueRef.current();
      }, gapMs);
    });
  };

  // Strict FIFO sequential queue: play every new Snow White sentence one after another, never simultaneously
  useEffect(() => {
    if (!swMessages || swMessages.length === 0) return;
    const highestId = swMessages[swMessages.length - 1].id;
    // After loading a saved game, sync cursor without replaying historical lines
    if (suppressSpeechSyncRef.current) {
      suppressSpeechSyncRef.current = false;
      lastEnqueuedMsgIdRef.current = highestId;
      return;
    }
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
      if (saveFeedbackTimerRef.current !== null) {
        window.clearTimeout(saveFeedbackTimerRef.current);
      }
    };
  }, []);

  const flashSaveFeedback = useCallback((kind: 'saved' | 'loaded') => {
    setSaveFeedback(kind);
    if (saveFeedbackTimerRef.current !== null) {
      window.clearTimeout(saveFeedbackTimerRef.current);
    }
    saveFeedbackTimerRef.current = window.setTimeout(() => {
      setSaveFeedback(null);
      saveFeedbackTimerRef.current = null;
    }, 1800);
  }, []);

  const handleSaveGame = useCallback(() => {
    const ok = engineRef.current?.saveGame() ?? false;
    if (ok) {
      flashSaveFeedback('saved');
    }
  }, [flashSaveFeedback]);

  const handleLoadGame = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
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
    setSwTalking(false);
    setActiveSpokenMsg(null);
    setRankPopup(null);
    suppressSpeechSyncRef.current = true;
    const ok = engine.loadGame();
    if (ok) {
      flashSaveFeedback('loaded');
    } else {
      suppressSpeechSyncRef.current = false;
    }
  }, [flashSaveFeedback]);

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
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <p
                    onDoubleClick={!__OFFLINE_DESKTOP__ ? triggerDesktopBundleDownload : undefined}
                    onPointerUp={
                      !__OFFLINE_DESKTOP__
                        ? (e) => {
                            if (e.pointerType !== 'touch' || !canDownloadBundle) return;
                            const nowMs = Date.now();
                            if (nowMs - lastVersionTapRef.current < 420) {
                              lastVersionTapRef.current = 0;
                              triggerDesktopBundleDownload();
                            } else {
                              lastVersionTapRef.current = nowMs;
                            }
                          }
                        : undefined
                    }
                    className="font-display cursor-default select-none truncate text-xs italic leading-snug tracking-wide text-[#d9b879] sm:text-sm"
                  >
                    v1.1.0 · copyright by Jan Rom 2026
                  </p>
                  {!__OFFLINE_DESKTOP__ && canDownloadBundle && (
                    <button
                      type="button"
                      disabled={bundleDownloadPct !== null}
                      onClick={triggerDesktopBundleDownload}
                      title={t.navDownload}
                      aria-label={t.navDownload}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#e3c284]/35 bg-[#1b140d]/65 px-2 py-0.5 font-sans text-[10px] font-medium tracking-wide text-[#f0dca8] transition hover:border-[#f3d48c]/70 hover:bg-[#2a1e12]/85 hover:text-[#fff3d2] disabled:cursor-wait disabled:opacity-80 sm:text-[11px]"
                    >
                      <Download className="h-3 w-3 shrink-0" />
                      <span className="whitespace-nowrap">
                        {bundleDownloadPct !== null
                          ? `Linux & Windows · ${bundleDownloadPct}%`
                          : 'Linux & Windows'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Top-Center: Game Information Line centered along the upper edge */}
          <div className="pointer-events-auto order-3 flex w-full flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 text-center text-xs text-[#cbb593] xl:order-none xl:absolute xl:left-1/2 xl:top-5 xl:w-auto xl:-translate-x-1/2 xl:flex-nowrap xl:whitespace-nowrap">
            <span>{t.subtitle[snapshot.rules.variant]}</span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-mono-tabular inline-flex items-center gap-1 whitespace-nowrap ${
                lightActive ? 'font-semibold text-[#f7d794]' : ''
              }`}
            >
              <span>
                {snapshot.humanSide === 'dark' ? `${t.white} · ${SNOW_WHITE_NAME[activeLang]}` : t.white}{' '}
                {snapshot.onBoardLight + snapshot.unplacedLight} ({t.handShort(snapshot.unplacedLight)})
              </span>
              <span
                title={
                  activeLang === 'de'
                    ? 'Spielzeit (nur Anzeige, kein Zeitlimit)'
                    : activeLang === 'fr'
                      ? 'Temps de jeu (affichage seul, sans limite)'
                      : 'Playing time (display only, no timeout)'
                }
                className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[11px] tabular-nums ${
                  lightActive
                    ? 'bg-[#f7d794]/18 text-[#ffe6a8]'
                    : 'bg-black/25 text-[#d8c4a4]/85'
                }`}
              >
                <Clock className="h-3 w-3 shrink-0 opacity-85" aria-hidden="true" />
                {formatChrono(snapshot.elapsedLightMs)}
              </span>
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={`font-mono-tabular inline-flex items-center gap-1 whitespace-nowrap ${
                darkActive ? 'font-semibold text-[#f7d794]' : ''
              }`}
            >
              <span>
                {snapshot.humanSide === 'dark' ? t.black : `${t.black} · ${SNOW_WHITE_NAME[activeLang]}`}{' '}
                {snapshot.onBoardDark + snapshot.unplacedDark} ({t.handShort(snapshot.unplacedDark)})
              </span>
              <span
                title={
                  activeLang === 'de'
                    ? 'Spielzeit (nur Anzeige, kein Zeitlimit)'
                    : activeLang === 'fr'
                      ? 'Temps de jeu (affichage seul, sans limite)'
                      : 'Playing time (display only, no timeout)'
                }
                className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[11px] tabular-nums ${
                  darkActive
                    ? 'bg-[#f7d794]/18 text-[#ffe6a8]'
                    : 'bg-black/25 text-[#d8c4a4]/85'
                }`}
              >
                <Clock className="h-3 w-3 shrink-0 opacity-85" aria-hidden="true" />
                {formatChrono(snapshot.elapsedDarkMs)}
              </span>
            </span>
          </div>

          {/* Top-Right: Language Switcher & Snow White Avatar */}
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

            {/* Snow White / Speaking Dwarf Portrait Avatar (Upper-Right Frame) */}
            <button
              type="button"
              onClick={() => setStoryModalOpen((prev) => !prev)}
              title={
                dwarfIsTalking
                  ? activeSpeakerName
                  : SNOW_WHITE_UI[activeLang].openMessages
              }
              aria-label={
                dwarfIsTalking
                  ? activeSpeakerName
                  : SNOW_WHITE_UI[activeLang].openMessages
              }
              aria-expanded={storyModalOpen}
              className={`relative h-[68px] w-[68px] shrink-0 overflow-hidden rounded-full bg-black transition-all duration-300 hover:scale-105 focus-visible:outline-2 focus-visible:outline-[#d9b166] sm:h-[82px] sm:w-[82px] ${
                dwarfIsTalking
                  ? 'ring-2 ring-[#cbe08f]/85 shadow-[0_0_28px_rgba(185,207,123,0.52)]'
                  : swTalking && !activeSpeakerIsDwarf
                    ? 'ring-2 ring-[#ffd873]/85 shadow-[0_0_28px_rgba(255,212,102,0.52)]'
                    : storyModalOpen
                      ? 'ring-1 ring-[#ffd56a]/70 shadow-[0_4px_16px_rgba(0,0,0,0.5)]'
                      : 'ring-1 ring-[#d9b166]/40 shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
              }`}
            >
              {dwarfIsTalking && activeSpeakerDwarfId ? (
                <DwarfPortrait dwarfId={activeSpeakerDwarfId} talking />
              ) : (
                <SnowWhitePortrait
                  mood={snapshot.snowWhiteMood}
                  talking={swTalking && !activeSpeakerIsDwarf}
                />
              )}
            </button>
          </div>
        </header>
      )}

      {/* Live Speech Bubble beneath Snow White's portrait while Snow White or a Dwarf is speaking */}
      {snapshot &&
        swTalking &&
        !storyModalOpen &&
        !drawerOpen &&
        currentDisplayedMsg && (
          <button
            type="button"
            onClick={() => {
              if (latestSwText) {
                speakSnowWhiteLine(latestSwText, activeLang, true, currentDisplayedMsg);
              }
            }}
            title={activeLang === 'de' ? 'Anhören' : activeLang === 'fr' ? 'Écouter' : 'Listen'}
            aria-label={`${activeSpeakerName}: ${latestSwText}`}
            className={`hud-surface fixed right-3 top-[92px] z-30 max-w-[min(86vw,290px)] rounded-xl border px-3.5 py-2.5 text-left text-xs leading-relaxed text-[#f7ebd4] shadow-[0_10px_30px_rgba(0,0,0,0.55)] transition-transform hover:scale-[1.02] sm:right-6 sm:top-[108px] ${
              activeSpeakerIsDwarf
                ? 'border-[#b9cf7b]/60'
                : 'border-[#ffd873]/55'
            }`}
          >
            <span
              aria-hidden="true"
              className={`absolute -top-1.5 right-6 h-3 w-3 rotate-45 border-l border-t bg-[#120e0b]/95 sm:right-7 ${
                activeSpeakerIsDwarf
                  ? 'border-[#b9cf7b]/60'
                  : 'border-[#ffd873]/55'
              }`}
            />
            <span
              className={`block font-display text-[13px] font-semibold ${
                activeSpeakerIsDwarf ? 'text-[#cbe08f]' : 'text-[#ffd873]'
              }`}
            >
              {activeSpeakerName}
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
          talking={swTalking && !activeSpeakerIsDwarf}
          speakingDwarfId={dwarfIsTalking ? activeSpeakerDwarfId : null}
          dwarfTalking={dwarfIsTalking}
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
            const msg = latestSwMsgRef.current;
            if (msg) {
              speakSnowWhiteLine(formatSnowWhiteMessage(msg, activeLang), activeLang, true, msg);
            }
          }}
          onClose={() => setStoryModalOpen(false)}
        />
      )}

      {/* Collapsible Unified Bottom Control Dock */}
      {snapshot && (
        <div
          className={`fixed bottom-0 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center transition-transform duration-300 ease-out ${
            snapshot.showMoveRank
              ? 'w-[min(96vw,780px)]'
              : 'w-fit max-w-[96vw]'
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

            {/* Switchable Normalized Rainbow Move Ranking Strip (Red = best -> Violet = worst) */}
            {snapshot.showMoveRank && snapshot.moveRankSummary && (() => {
              const rs = snapshot.moveRankSummary;
              const sideLabel = rs.player === 'light' ? t.rankTeamWhite : t.rankTeamBlack;
              const teamLabel =
                snapshot.mode === 'aivai'
                  ? rs.isSnowWhiteTeam
                    ? t.rankTeamSnowWhite
                    : sideLabel
                  : snapshot.mode === 'pvp'
                  ? sideLabel
                  : rs.isSnowWhiteTeam
                  ? t.rankTeamSnowWhite
                  : t.rankTeamYou;
              const topMoves = rs.moves.slice(0, 4);
              const worstMove = rs.moves.length > 4 ? rs.moves[rs.moves.length - 1] : null;
              const activeRm = rs.moves[selectedRankIdx] ?? rs.moves[0];
              const handleSelectRankMove = (rank: number) => {
                const idx = Math.max(0, Math.min(rs.moves.length - 1, rank - 1));
                setSelectedRankIdx(idx);
                setRankExplainOpen(true);
                setRankPopup({ moveIndex: idx, anchor: null });
              };
              return (
                <div className="mt-1.5 border-t border-[#dab986]/15 pt-1.5 text-[10px] text-[#cbb593]">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Rainbow className="h-3.5 w-3.5 text-[#ff8c00]" />
                      <span
                        className="inline-block h-2 w-2 rounded-full border border-[#e3c284]/60"
                        style={{
                          backgroundColor: rs.player === 'light' ? '#ebd4aa' : '#2e1d14',
                        }}
                      />
                      <span className="font-semibold text-[#f3e5cc]">
                        {teamLabel} · {sideLabel}
                      </span>
                      <span className="text-[#a89272]">·</span>
                      <span>{t.calcDepth(rs.depthSearched)}</span>
                      <span className="text-[#a89272]">·</span>
                      <span>{rs.moveCount}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setRankExplainOpen((prev) => !prev)}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[10px] transition-colors ${
                          rankExplainOpen
                            ? 'bg-[#e3c284]/20 text-[#fff3d2]'
                            : 'text-[#d4bfa0] hover:bg-white/10 hover:text-[#fff3d2]'
                        }`}
                      >
                        <HelpCircle className="h-3 w-3" />
                        <span>{rankExplainOpen ? t.rankHideExplainBtn : t.rankExplainBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => engineRef.current?.setShowMoveRank(false)}
                        className="cursor-pointer rounded border border-[#ff6b4a]/45 bg-[#ff4d36]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#ffd7cf] transition-colors hover:bg-[#ff4d36]/30"
                      >
                        {t.rankOn}
                      </button>
                    </div>
                  </div>

                  {/* Normalized Red -> Violet spectrum bar */}
                  <div className="mt-1.5 flex items-center gap-2">
                    <span className="shrink-0 font-medium text-[#ff7066]">
                      {t.rankBestRed} ({formatSignedScore(rs.maxScore)})
                    </span>
                    <div
                      className="h-2 flex-1 rounded-full border border-white/15"
                      style={{ background: RAINBOW_GRADIENT_CSS }}
                      aria-hidden="true"
                    />
                    <span className="shrink-0 font-medium text-[#b58cff]">
                      {t.rankWorstViolet} ({formatSignedScore(rs.minScore)})
                    </span>
                  </div>

                  {/* Top candidate moves + worst candidate (clickable to inspect exact score breakdown) */}
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {topMoves.map((rm) => {
                      const isSelected = activeRm?.rank === rm.rank;
                      return (
                        <button
                          key={`${rm.rank}-${rm.notation}`}
                          type="button"
                          onClick={() => handleSelectRankMove(rm.rank)}
                          title={t.rankReasons[rm.reasonKey]}
                          className={`inline-flex cursor-pointer items-center gap-1 rounded border px-1.5 py-0.5 font-mono-tabular text-[10px] text-[#f2e6d0] transition-colors ${
                            isSelected && rankExplainOpen
                              ? 'bg-black/50 ring-1 ring-[#fff1d0]/80'
                              : 'bg-black/25 hover:bg-black/45'
                          }`}
                          style={{ borderColor: `${rm.colorHex}88` }}
                        >
                          <span
                            className="inline-block h-2 w-2 rounded-full"
                            style={{ backgroundColor: rm.colorHex }}
                          />
                          <span className="font-semibold">#{rm.rank}</span>
                          <span>{rm.notation}</span>
                          <span className="text-[#c9b493]">
                            {formatSignedScore(rm.score)}
                          </span>
                          {rm.rank === 1 && (
                            <span className="font-sans text-[#f6ead3]/85">
                              · {t.rankReasons[rm.reasonKey]}
                            </span>
                          )}
                        </button>
                      );
                    })}
                    {worstMove && (
                      <button
                        type="button"
                        onClick={() => handleSelectRankMove(worstMove.rank)}
                        title={t.rankReasons[worstMove.reasonKey]}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded border px-1.5 py-0.5 font-mono-tabular text-[10px] text-[#d6c2e8] transition-colors ${
                          activeRm?.rank === worstMove.rank && rankExplainOpen
                            ? 'bg-black/50 ring-1 ring-[#fff1d0]/80'
                            : 'bg-black/25 hover:bg-black/45'
                        }`}
                        style={{ borderColor: `${worstMove.colorHex}88` }}
                      >
                        <span
                          className="inline-block h-2 w-2 rounded-full"
                          style={{ backgroundColor: worstMove.colorHex }}
                        />
                        <span className="font-semibold">#{worstMove.rank}</span>
                        <span>{worstMove.notation}</span>
                        <span>{formatSignedScore(worstMove.score)}</span>
                      </button>
                    )}
                  </div>

                  {/* Collapsible interactive breakdown & plain-language explanation */}
                  {rankExplainOpen && activeRm && (
                    <div className="mt-1.5 space-y-1.5 rounded border border-[#dab986]/20 bg-black/35 px-2 py-1.5 text-[10px] leading-snug text-[#e2d2b5]">
                      <div className="flex items-center justify-between gap-2 text-[9.5px] text-[#cbb593]">
                        <span>{t.rankInspectHint}</span>
                      </div>

                      {/* Scrollable selector for all legal moves */}
                      <div className="flex flex-nowrap items-center gap-1 overflow-x-auto pb-0.5 [scrollbar-width:thin]">
                        {rs.moves.map((rm) => {
                          const isSelected = activeRm.rank === rm.rank;
                          return (
                            <button
                              key={`sel-${rm.rank}-${rm.notation}`}
                              type="button"
                              onClick={() => setSelectedRankIdx(rm.rank - 1)}
                              className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded border px-1.5 py-0.5 font-mono-tabular text-[9.5px] transition-colors ${
                                isSelected
                                  ? 'bg-[#f4e4c4]/20 font-semibold text-[#fff7e6] ring-1 ring-[#fff1d0]/80'
                                  : 'bg-black/25 text-[#d7c4a5] hover:bg-black/45'
                              }`}
                              style={{ borderColor: `${rm.colorHex}99` }}
                            >
                              <span
                                className="inline-block h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: rm.colorHex }}
                              />
                              <span>#{rm.rank}</span>
                              <span>{rm.notation}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Selected move header + predicted reply line + real score terms */}
                      <div className="rounded border border-[#dab986]/20 bg-black/30 px-2 py-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 border-b border-[#dab986]/15 pb-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: activeRm.colorHex }}
                            />
                            <span className="font-mono-tabular font-semibold text-[#fff4dd]">
                              #{activeRm.rank} {activeRm.notation}
                            </span>
                            <span className="text-[#d6c2a0]">
                              · {t.rankReasons[activeRm.reasonKey]}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 font-mono-tabular">
                            <span className="font-semibold text-[#fff4dd]">
                              {formatSignedScore(activeRm.score)}
                            </span>
                            {activeRm.rank > 1 && (
                              <span className="text-[#f0a58f]">
                                ({formatSignedScore(activeRm.deltaFromBest)} {t.rankDeltaLabel})
                              </span>
                            )}
                          </div>
                        </div>

                        {activeRm.pvLine.length > 0 && (
                          <div className="mt-1 flex flex-wrap items-center gap-1 text-[9.5px]">
                            <span className="font-semibold text-[#d9c49e]">{t.rankPvLabel}:</span>
                            <span className="font-mono-tabular text-[#89dce9]">
                              {activeRm.pvLine.join(' → ')}
                            </span>
                          </div>
                        )}

                        <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-0.5 font-mono-tabular text-[9.5px] sm:grid-cols-3">
                          {RANK_FACTOR_KEYS.map((key) => {
                            const val = activeRm.breakdown[key];
                            const valClass =
                              val > 0
                                ? 'text-[#86e39d]'
                                : val < 0
                                ? 'text-[#f2957e]'
                                : 'text-[#8c7b65]';
                            return (
                              <div key={key} className="flex items-center justify-between gap-2">
                                <span className="truncate font-sans text-[#cbb593]">
                                  {t.rankFactorLabels[key]}
                                </span>
                                <span className={valClass}>{formatSignedScore(val)}</span>
                              </div>
                            );
                          })}
                        </div>

                        <div className="mt-1 flex items-center justify-between border-t border-[#dab986]/15 pt-1 font-mono-tabular text-[10px]">
                          <span className="font-sans font-semibold text-[#f3e5cc]">
                            {t.rankTotalLabel}
                          </span>
                          <span
                            className={`font-semibold ${
                              activeRm.breakdown.total > 0
                                ? 'text-[#86e39d]'
                                : activeRm.breakdown.total < 0
                                ? 'text-[#f2957e]'
                                : 'text-[#f3e5cc]'
                            }`}
                          >
                            {formatSignedScore(activeRm.breakdown.total)}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-0.5 text-[9.5px] text-[#d6c5a7]">
                        <p>{t.rankExplainScoring}</p>
                        <p>{t.rankExplainNorm}</p>
                        <p className="text-[#bca684]">{t.rankExplainSides}</p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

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
                  label={`${t.rankToggle} ${snapshot.showMoveRank ? t.rankOn : t.rankOff}`}
                  title={t.rankTitle}
                  onClick={() =>
                    engineRef.current?.setShowMoveRank(!snapshot.showMoveRank)
                  }
                  active={snapshot.showMoveRank}
                >
                  <Rainbow className="h-3.5 w-3.5" />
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
                    if (next) {
                      engineRef.current?.setSoundEnabled(true);
                      themeSongs.playMusicNow(activeLang, true);
                    } else {
                      themeSongs.setBgMusicEnabled(false);
                      themeSongs.sync(activeLang, soundOn);
                    }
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
                  title={t.saveGameTitle}
                  aria-label={t.saveGameTitle}
                  onClick={handleSaveGame}
                  className={`flex h-7 items-center gap-1 whitespace-nowrap rounded-md border px-2 text-[10.5px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#fff2d6] ${
                    saveFeedback === 'saved'
                      ? 'border-[#86e39d]/70 bg-[#1c3322]/85 text-[#c8f7d4]'
                      : 'border-[#d9b166]/45 bg-[#20160f]/75 text-[#f2dfb7] hover:bg-[#d9b166]/20'
                  }`}
                >
                  {saveFeedback === 'saved' ? (
                    <Check className="h-3 w-3 text-[#86e39d]" />
                  ) : (
                    <Save className="h-3 w-3 text-[#e8c67f]" />
                  )}
                  <span>{saveFeedback === 'saved' ? t.gameSaved : t.saveGame}</span>
                </button>
                <button
                  type="button"
                  disabled={!snapshot.hasSavedGame}
                  title={
                    snapshot.hasSavedGame && snapshot.savedGameAt
                      ? `${t.loadGameTitle} (${new Date(snapshot.savedGameAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })})`
                      : t.noSavedGameTitle
                  }
                  aria-label={snapshot.hasSavedGame ? t.loadGameTitle : t.noSavedGameTitle}
                  onClick={handleLoadGame}
                  className={`flex h-7 items-center gap-1 whitespace-nowrap rounded-md border px-2 text-[10.5px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-[#20160f]/75 focus-visible:outline-2 focus-visible:outline-[#fff2d6] ${
                    saveFeedback === 'loaded'
                      ? 'border-[#89dce9]/70 bg-[#162c33]/85 text-[#ccf2f8]'
                      : 'border-[#d9b166]/45 bg-[#20160f]/75 text-[#f2dfb7] hover:bg-[#d9b166]/20'
                  }`}
                >
                  {saveFeedback === 'loaded' ? (
                    <Check className="h-3 w-3 text-[#89dce9]" />
                  ) : (
                    <FolderOpen className="h-3 w-3 text-[#e8c67f]" />
                  )}
                  <span>{saveFeedback === 'loaded' ? t.gameLoaded : t.loadGame}</span>
                </button>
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

      {/* Move Explanation Popup (schematic + localized advantages/disadvantages) */}
      {rankPopup &&
        snapshot?.showMoveRank &&
        snapshot.moveRankSummary &&
        (() => {
          const rm = snapshot.moveRankSummary.moves[rankPopup.moveIndex];
          if (!rm) return null;
          const canPlay =
            !snapshot.aiThinking &&
            snapshot.winner === null &&
            snapshot.drawReason === null &&
            (snapshot.mode === 'pvp' ||
              (snapshot.mode === 'pvai' && snapshot.turn === snapshot.humanSide));
          return (
            <RankMovePopup
              move={rm}
              board={snapshot.board}
              rules={snapshot.rules}
              language={activeLang}
              anchor={rankPopup.anchor}
              canPlay={canPlay}
              reasonLabel={t.rankReasons[rm.reasonKey]}
              factorLabels={t.rankFactorLabels}
              pvLabel={t.rankPvLabel}
              deltaLabel={t.rankDeltaLabel}
              totalLabel={t.rankTotalLabel}
              onPlay={() => engineRef.current?.playRankedMove(rm.move)}
              onClose={() => setRankPopup(null)}
            />
          );
        })()}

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
