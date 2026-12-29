import { useEffect, useId, useMemo, useState } from 'react';
import { Users, Volume2, VolumeX, X } from 'lucide-react';
import {
  DWARF_NAMES,
  SNOW_WHITE_NAME,
  SNOW_WHITE_UI,
  formatSnowWhiteMessage,
  getSpeakerName,
} from '../game/story.ts';
import { DwarfPortrait } from './DwarfPortrait.tsx';
import type { DwarfId, Language, Player, SnowWhiteMessage, SnowWhiteMood } from '../game/types.ts';

interface SnowWhiteAvatarProps {
  mood: SnowWhiteMood;
  talking?: boolean;
  className?: string;
}

// Refined Cupid's-bow upper lip + luminous plump lower lip visemes
const MOUTH_VISEMES = [
  // 0: poised gentle closed princess smile
  {
    upper: 'M 43.9 58.3 C 46.1 57.1, 48.2 56.7, 49.3 57.1 C 49.7 57.3, 50 57.7, 50 57.7 C 50 57.7, 50.3 57.3, 50.7 57.1 C 51.8 56.7, 53.9 57.1, 56.1 58.3 C 54.0 58.9, 51.9 59.0, 50 58.8 C 48.1 59.0, 46.0 58.9, 43.9 58.3 Z',
    lower: 'M 44.3 58.4 C 46.6 61.3, 53.4 61.3, 55.7 58.4 C 53.4 59.3, 46.6 59.3, 44.3 58.4 Z',
    inner: '',
    tongueY: 59.5,
    teeth: false,
  },
  // 1: soft parted 'eh'
  {
    upper: 'M 44.1 58.0 C 46.2 56.8, 48.3 56.4, 49.3 56.9 C 49.7 57.1, 50 57.4, 50 57.4 C 50 57.4, 50.3 57.1, 50.7 56.9 C 51.7 56.4, 53.8 56.8, 55.9 58.0 C 53.8 58.5, 51.9 58.5, 50 58.3 C 48.1 58.5, 46.2 58.5, 44.1 58.0 Z',
    lower: 'M 44.5 59.8 C 46.8 62.4, 53.2 62.4, 55.5 59.8 C 53.2 60.7, 46.8 60.7, 44.5 59.8 Z',
    inner: 'M 44.9 58.2 C 46.9 58.1, 53.1 58.1, 55.1 58.2 C 54.3 60.6, 45.7 60.6, 44.9 58.2 Z',
    tongueY: 59.9,
    teeth: true,
  },
  // 2: warm open 'ah'
  {
    upper: 'M 44.4 57.6 C 46.4 56.4, 48.4 56.0, 49.4 56.5 C 49.7 56.7, 50 57.0, 50 57.0 C 50 57.0, 50.3 56.7, 50.6 56.5 C 51.6 56.0, 53.6 56.4, 55.6 57.6 C 53.6 58.0, 51.8 58.0, 50 57.8 C 48.2 58.0, 46.4 58.0, 44.4 57.6 Z',
    lower: 'M 44.9 60.9 C 47.0 63.9, 53.0 63.9, 55.1 60.9 C 52.8 61.8, 47.2 61.8, 44.9 60.9 Z',
    inner: 'M 45.0 57.7 C 47.1 57.6, 52.9 57.6, 55.0 57.7 C 54.6 62.0, 45.4 62.0, 45.0 57.7 Z',
    tongueY: 60.7,
    teeth: true,
  },
  // 3: graceful rounded 'oh'
  {
    upper: 'M 46.5 57.5 C 47.8 56.5, 48.9 56.3, 50 57.0 C 51.1 56.3, 52.2 56.5, 53.5 57.5 C 52.1 58.0, 47.9 58.0, 46.5 57.5 Z',
    lower: 'M 46.8 60.9 C 48.2 63.0, 51.8 63.0, 53.2 60.9 C 51.8 61.6, 48.2 61.6, 46.8 60.9 Z',
    inner: 'M 47.1 57.6 C 48.6 57.4, 51.4 57.4, 52.9 57.6 C 53.2 61.5, 46.8 61.5, 47.1 57.6 Z',
    tongueY: 60.4,
    teeth: false,
  },
  // 4: bright gentle 'ee'
  {
    upper: 'M 43.7 58.1 C 46.0 56.9, 48.1 56.5, 49.3 56.9 C 49.7 57.1, 50 57.5, 50 57.5 C 50 57.5, 50.3 57.1, 50.7 56.9 C 51.9 56.5, 54.0 56.9, 56.3 58.1 C 53.9 58.6, 51.9 58.6, 50 58.4 C 48.1 58.6, 46.1 58.6, 43.7 58.1 Z',
    lower: 'M 44.1 59.5 C 46.6 61.8, 53.4 61.8, 55.9 59.5 C 53.5 60.2, 46.5 60.2, 44.1 59.5 Z',
    inner: 'M 44.5 58.2 C 46.8 58.1, 53.2 58.1, 55.5 58.2 C 54.3 59.9, 45.7 59.9, 44.5 58.2 Z',
    tongueY: 59.5,
    teeth: true,
  },
] as const;

const TALK_SEQUENCE = [1, 2, 0, 3, 1, 4, 2, 1, 0, 3, 2, 4];

// Delicate pearl & cardinal diamond beads placed evenly around the gilded cameo frame
const CAMEO_BEADS = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2;
  return {
    x: 50 + Math.cos(angle) * 46.65,
    y: 50 + Math.sin(angle) * 46.65,
    major: i % 6 === 0,
    medium: i % 3 === 0 && i % 6 !== 0,
    angleDeg: (angle * 180) / Math.PI,
  };
});

/**
 * Refined classical storybook cameo portrait of Snow White inside her round gilded frame.
 * No wings and no halo — sculpted heart-oval face, feathered tapered brows, almond hazel-chestnut
 * eyes with eyelid shadow and iris depth, painterly nose contour, glossy Cupid's-bow lips,
 * layered raven waves with sapphire sheen, silk crimson bow, lace standing collar, faceted ruby
 * brooch, twilight forest bokeh, gentle breathing, blinking, and talking lip-sync.
 */
export function SnowWhitePortrait({
  mood,
  talking = false,
  className = 'h-full w-full',
}: SnowWhiteAvatarProps) {
  const uid = useId().replace(/:/g, '');
  const isHappy = mood === 'mill' || mood === 'win' || mood === 'throwing';
  const isSurprised = mood === 'surprised' || mood === 'desperate';
  const isThinking = mood === 'thinking';
  const isLose = mood === 'lose';

  const [blink, setBlink] = useState(false);
  const [talkStep, setTalkStep] = useState(0);
  const [phase, setPhase] = useState(0);

  // Natural blinking rhythm (occasional delicate double-blink)
  useEffect(() => {
    let waitTimer: number | undefined;
    let closeTimer: number | undefined;
    let secondTimer: number | undefined;
    let reopenTimer: number | undefined;

    const scheduleBlink = () => {
      const wait = 2600 + Math.random() * 2800;
      waitTimer = window.setTimeout(() => {
        setBlink(true);
        closeTimer = window.setTimeout(() => {
          setBlink(false);
          if (Math.random() < 0.25) {
            secondTimer = window.setTimeout(() => {
              setBlink(true);
              reopenTimer = window.setTimeout(() => {
                setBlink(false);
                scheduleBlink();
              }, 115);
            }, 125);
          } else {
            scheduleBlink();
          }
        }, 128);
      }, wait);
    };
    scheduleBlink();
    return () => {
      if (waitTimer !== undefined) window.clearTimeout(waitTimer);
      if (closeTimer !== undefined) window.clearTimeout(closeTimer);
      if (secondTimer !== undefined) window.clearTimeout(secondTimer);
      if (reopenTimer !== undefined) window.clearTimeout(reopenTimer);
    };
  }, []);

  // Gentle living motion + talking syllable rhythm
  useEffect(() => {
    const stepMs = talking ? 100 : 180;
    const id = window.setInterval(() => {
      setPhase((prev) => (prev + (talking ? 0.34 : 0.12)) % (Math.PI * 2));
      if (talking) {
        setTalkStep((prev) => (prev + 1) % TALK_SEQUENCE.length);
      } else {
        setTalkStep(0);
      }
    }, stepMs);
    return () => window.clearInterval(id);
  }, [talking]);

  const shapeIdx = talking ? TALK_SEQUENCE[talkStep] : 0;
  const viseme = MOUTH_VISEMES[shapeIdx];
  const mouthOpen = talking && shapeIdx !== 0;

  // Mood-sensitive facial adjustments
  const browLift =
    (talking && shapeIdx === 2 ? -0.9 : talking && shapeIdx === 3 ? -0.5 : 0) +
    (isSurprised ? -1.35 : 0);
  const leftBrowY = (isThinking ? 40.3 : isLose ? 41.3 : 40.8) + browLift;
  const rightBrowY = (isThinking ? 41.4 : isLose ? 41.3 : 40.8) + browLift;
  const eyeScaleY = isSurprised ? 1.14 : isHappy ? 0.94 : 1.0;

  const headTilt = talking ? Math.sin(phase) * 2.0 : Math.sin(phase * 0.8) * 0.78;
  const headNodY = talking ? Math.cos(phase * 1.45) * 0.88 : Math.sin(phase * 0.7) * 0.4;
  const bodyLiftY = Math.sin(phase * 0.65) * 0.38;
  const bowSway = -3 + Math.sin(phase * 1.15) * (talking ? 2.4 : 0.85);
  const tailSway = Math.sin(phase * 1.35 + 0.6) * (talking ? 3.0 : 1.0);
  const sparkleOpacityA = 0.24 + 0.46 * Math.max(0, Math.sin(phase * 1.6));
  const sparkleOpacityB = 0.2 + 0.42 * Math.max(0, Math.cos(phase * 1.25 + 0.9));

  const ids = useMemo(
    () => ({
      bg: `sw-bg-${uid}`,
      vignette: `sw-vig-${uid}`,
      glassSheen: `sw-glass-${uid}`,
      skin: `sw-skin-${uid}`,
      skinSideL: `sw-skinl-${uid}`,
      skinSideR: `sw-skinr-${uid}`,
      skinShade: `sw-shade-${uid}`,
      cheek: `sw-cheek-${uid}`,
      eyeshadow: `sw-eyesh-${uid}`,
      dress: `sw-dress-${uid}`,
      velvetRed: `sw-red-${uid}`,
      gold: `sw-gold-${uid}`,
      goldRing: `sw-ring-${uid}`,
      hair: `sw-hair-${uid}`,
      hairDeep: `sw-haird-${uid}`,
      hairSheen: `sw-hsheen-${uid}`,
      hairShade: `sw-hairsh-${uid}`,
      iris: `sw-iris-${uid}`,
      lidShadow: `sw-lidsh-${uid}`,
      sclera: `sw-sclera-${uid}`,
      collar: `sw-collar-${uid}`,
      ruby: `sw-ruby-${uid}`,
      clip: `sw-clip-${uid}`,
      eyeClipL: `sw-eclipl-${uid}`,
      eyeClipR: `sw-eclipr-${uid}`,
      ribbon: `sw-ribbon-${uid}`,
      ribbonDark: `sw-ribbond-${uid}`,
      ribbonHi: `sw-ribbonhi-${uid}`,
      lipUpper: `sw-lipu-${uid}`,
      lipLower: `sw-lipl-${uid}`,
      softBlur: `sw-blur-${uid}`,
      bokehBlur: `sw-bblur-${uid}`,
    }),
    [uid]
  );

  // Subtle mood-adapted closed smile overrides when not actively talking
  const idleSmileUpper = isHappy
    ? 'M 43.3 57.9 C 45.8 56.5, 48.1 56.1, 49.3 56.7 C 49.7 56.9, 50 57.3, 50 57.3 C 50 57.3, 50.3 56.9, 50.7 56.7 C 51.9 56.1, 54.2 56.5, 56.7 57.9 C 54.2 58.8, 52.0 59.0, 50 58.7 C 48.0 59.0, 45.8 58.8, 43.3 57.9 Z'
    : isThinking
    ? 'M 45.1 58.6 C 47.4 57.5, 51.4 57.6, 54.9 58.5 C 52.1 59.2, 47.9 59.2, 45.1 58.6 Z'
    : isLose
    ? 'M 44.8 59.3 C 47.3 58.0, 52.7 58.0, 55.2 59.3 C 52.7 59.6, 47.3 59.6, 44.8 59.3 Z'
    : viseme.upper;

  const idleSmileLower = isHappy
    ? 'M 43.8 58.1 C 46.4 62.1, 53.6 62.1, 56.2 58.1 C 53.7 59.2, 46.3 59.2, 43.8 58.1 Z'
    : isThinking
    ? 'M 45.4 58.7 C 47.9 60.8, 52.1 60.8, 54.6 58.7 C 52.1 59.4, 47.9 59.4, 45.4 58.7 Z'
    : isLose
    ? 'M 45.1 59.5 C 47.6 61.0, 52.4 61.0, 54.9 59.5 C 52.5 60.1, 47.5 60.1, 45.1 59.5 Z'
    : viseme.lower;

  // Delicate almond eye shapes reused for sclera + iris clipping
  const leftEyePath =
    'M 37.3 46.3 C 38.9 42.7, 44.2 42.6, 46.7 46.2 C 44.7 49.4, 39.4 49.5, 37.3 46.3 Z';
  const rightEyePath =
    'M 53.3 46.2 C 55.8 42.6, 61.1 42.7, 62.7 46.3 C 60.6 49.5, 55.3 49.4, 53.3 46.2 Z';

  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <clipPath id={ids.clip}>
          <circle cx="50" cy="50" r="44.1" />
        </clipPath>
        <clipPath id={ids.eyeClipL}>
          <path d={leftEyePath} />
        </clipPath>
        <clipPath id={ids.eyeClipR}>
          <path d={rightEyePath} />
        </clipPath>

        {/* Subtle soft-focus filters strictly for blush, highlights & distant forest bokeh */}
        <filter id={ids.softBlur} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="1.25" />
        </filter>
        <filter id={ids.bokehBlur} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.6" />
        </filter>

        {/* Rich enchanted emerald-indigo twilight backdrop (no halo behind head) */}
        <radialGradient id={ids.bg} cx="48%" cy="68%" r="68%">
          <stop offset="0%" stopColor={talking ? '#3b3324' : '#262b26'} />
          <stop offset="48%" stopColor="#121e1d" />
          <stop offset="82%" stopColor="#0c1118" />
          <stop offset="100%" stopColor="#06070a" />
        </radialGradient>

        <radialGradient id={ids.vignette} cx="50%" cy="48%" r="52%">
          <stop offset="65%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#040507" stopOpacity="0.62" />
        </radialGradient>

        {/* Delicate cameo crystal glass highlight arc */}
        <linearGradient id={ids.glassSheen} x1="0%" y1="0%" x2="80%" y2="90%">
          <stop offset="0%" stopColor="#fff8ea" stopOpacity="0.22" />
          <stop offset="28%" stopColor="#fff8ea" stopOpacity="0.04" />
          <stop offset="60%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>

        {/* Luminous alabaster-peach porcelain skin with classical 3D chiaroscuro modeling */}
        <radialGradient id={ids.skin} cx="41%" cy="35%" r="60%">
          <stop offset="0%" stopColor="#fffbf6" />
          <stop offset="36%" stopColor="#fae2cf" />
          <stop offset="68%" stopColor="#e6b497" />
          <stop offset="100%" stopColor="#bd8168" />
        </radialGradient>
        <linearGradient id={ids.skinSideL} x1="0%" y1="0%" x2="100%" y2="24%">
          <stop offset="0%" stopColor="#b97861" stopOpacity="0.46" />
          <stop offset="55%" stopColor="#c98e77" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#c78d77" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={ids.skinSideR} x1="100%" y1="0%" x2="0%" y2="26%">
          <stop offset="0%" stopColor="#a6624d" stopOpacity="0.62" />
          <stop offset="48%" stopColor="#ba7762" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#be826e" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={ids.skinShade} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#9c5c47" stopOpacity="0.72" />
          <stop offset="55%" stopColor="#b87862" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#bc7f69" stopOpacity="0" />
        </linearGradient>

        <radialGradient id={ids.cheek} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#e87380" stopOpacity={talking ? '0.52' : '0.44'} />
          <stop offset="60%" stopColor="#e4848c" stopOpacity="0.20" />
          <stop offset="100%" stopColor="#e88a90" stopOpacity="0" />
        </radialGradient>

        {/* Subtle dusty-rose upper-lid shadow */}
        <radialGradient id={ids.eyeshadow} cx="50%" cy="72%" r="56%">
          <stop offset="0%" stopColor="#b97b7f" stopOpacity="0.44" />
          <stop offset="70%" stopColor="#c78f89" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#c78f89" stopOpacity="0" />
        </radialGradient>

        {/* Deep royal sapphire velvet bodice */}
        <linearGradient id={ids.dress} x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#2f529c" />
          <stop offset="46%" stopColor="#192e60" />
          <stop offset="100%" stopColor="#091124" />
        </linearGradient>

        {/* Crimson velvet sleeve slashes */}
        <linearGradient id={ids.velvetRed} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#c83542" />
          <stop offset="52%" stopColor="#8b1b27" />
          <stop offset="100%" stopColor="#480d15" />
        </linearGradient>

        {/* Sculpted antique storybook gold */}
        <linearGradient id={ids.gold} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff2c2" />
          <stop offset="38%" stopColor="#e5be66" />
          <stop offset="76%" stopColor="#b3802a" />
          <stop offset="100%" stopColor="#724d14" />
        </linearGradient>
        <linearGradient id={ids.goldRing} x1="10%" y1="6%" x2="90%" y2="94%">
          <stop offset="0%" stopColor="#fff0be" />
          <stop offset="28%" stopColor="#d1a044" />
          <stop offset="52%" stopColor="#fff5d1" />
          <stop offset="78%" stopColor="#93651d" />
          <stop offset="100%" stopColor="#ecc771" />
        </linearGradient>

        {/* Raven ebony hair with velvety sapphire-violet silk sheen */}
        <linearGradient id={ids.hair} x1="18%" y1="0%" x2="82%" y2="100%">
          <stop offset="0%" stopColor="#2c2d42" />
          <stop offset="36%" stopColor="#141420" />
          <stop offset="76%" stopColor="#0b0b12" />
          <stop offset="100%" stopColor="#050508" />
        </linearGradient>
        <linearGradient id={ids.hairDeep} x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#151521" />
          <stop offset="100%" stopColor="#050508" />
        </linearGradient>
        <linearGradient id={ids.hairSheen} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#6c76a3" stopOpacity="0" />
          <stop offset="38%" stopColor="#8f9bc9" stopOpacity="0.56" />
          <stop offset="55%" stopColor="#b6c0e6" stopOpacity="0.62" />
          <stop offset="100%" stopColor="#6c76a3" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={ids.hairShade} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#2a1d19" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#2a1d19" stopOpacity="0" />
        </linearGradient>

        {/* Silk crimson bow gradients */}
        <linearGradient id={ids.ribbon} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e54b56" />
          <stop offset="52%" stopColor="#b01f2d" />
          <stop offset="100%" stopColor="#6d1018" />
        </linearGradient>
        <linearGradient id={ids.ribbonDark} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#991b27" />
          <stop offset="100%" stopColor="#4c0b12" />
        </linearGradient>
        <linearGradient id={ids.ribbonHi} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#ffbcc0" stopOpacity="0" />
          <stop offset="50%" stopColor="#ffd1d4" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#ffbcc0" stopOpacity="0" />
        </linearGradient>

        {/* Warm ivory standing lace collar */}
        <linearGradient id={ids.collar} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="58%" stopColor="#f4ebdf" />
          <stop offset="100%" stopColor="#ccb695" />
        </linearGradient>

        {/* Luminous multi-stop hazel-amber-chestnut iris */}
        <radialGradient id={ids.iris} cx="46%" cy="48%" r="54%">
          <stop offset="0%" stopColor="#c47e42" />
          <stop offset="38%" stopColor="#7a4424" />
          <stop offset="76%" stopColor="#3e1e10" />
          <stop offset="100%" stopColor="#170b06" />
        </radialGradient>

        {/* Soft ivory sclera with subtle corner shadow */}
        <radialGradient id={ids.sclera} cx="50%" cy="54%" r="58%">
          <stop offset="0%" stopColor="#fffdf9" />
          <stop offset="76%" stopColor="#f6eee7" />
          <stop offset="100%" stopColor="#dfd0c9" />
        </radialGradient>

        {/* Soft top eyelid shadow cast onto eye */}
        <linearGradient id={ids.lidShadow} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#4e2e29" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#4e2e29" stopOpacity="0" />
        </linearGradient>

        {/* Faceted ruby neckline brooch */}
        <radialGradient id={ids.ruby} cx="35%" cy="28%" r="68%">
          <stop offset="0%" stopColor="#ffb0b6" />
          <stop offset="36%" stopColor="#d41c34" />
          <stop offset="78%" stopColor="#7a0d1c" />
          <stop offset="100%" stopColor="#42050d" />
        </radialGradient>

        {/* Rose-berry satin lips */}
        <linearGradient id={ids.lipUpper} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#9d2031" />
          <stop offset="55%" stopColor="#bd2f3f" />
          <stop offset="100%" stopColor="#d24652" />
        </linearGradient>
        <linearGradient id={ids.lipLower} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#c43444" />
          <stop offset="48%" stopColor="#e45e68" />
          <stop offset="82%" stopColor="#cf4452" />
          <stop offset="100%" stopColor="#9c2432" />
        </linearGradient>
      </defs>

      {/* Outer Jeweled Antique Gold Cameo Bezel */}
      <circle cx="50" cy="50" r="49.3" fill="#17110b" />
      <circle
        cx="50"
        cy="50"
        r="48.2"
        fill="none"
        stroke={`url(#${ids.goldRing})`}
        strokeWidth="2.1"
      />
      <circle
        cx="50"
        cy="50"
        r="45.0"
        fill="none"
        stroke="#2c1d0d"
        strokeWidth="0.9"
        opacity="0.85"
      />
      <circle
        cx="50"
        cy="50"
        r="44.55"
        fill="none"
        stroke={`url(#${ids.gold})`}
        strokeWidth="0.72"
        opacity="0.92"
      />

      {/* Clipped portrait scene */}
      <g clipPath={`url(#${ids.clip})`}>
        <rect width="100" height="100" fill={`url(#${ids.bg})`} />

        {/* Distant softly-blurred twilight forest bokeh orbs (low & flanking, no halo behind head) */}
        <g filter={`url(#${ids.bokehBlur})`} opacity={talking ? 0.56 : 0.36}>
          <circle cx="17" cy="70" r="7.5" fill="#9a7239" opacity="0.55" />
          <circle cx="83" cy="68" r="6.8" fill="#4f7359" opacity="0.48" />
          <circle cx="15" cy="44" r="4.2" fill="#3a6150" opacity="0.42" />
          <circle cx="86" cy="42" r="4.5" fill="#7c5d33" opacity="0.38" />
        </g>

        {/* Subtle golden fairy-tale dust motes drifting low at the sides */}
        <g opacity={talking ? 0.9 : 0.42}>
          <path
            d="M 18 68 L 18.8 69.9 L 20.6 70.5 L 18.8 71.1 L 18 73 L 17.2 71.1 L 15.4 70.5 L 17.2 69.9 Z"
            fill="#ffe9ad"
            opacity={sparkleOpacityA}
          />
          <path
            d="M 82 64 L 82.6 65.5 L 84.2 66.1 L 82.6 66.7 L 82 68.2 L 81.4 66.7 L 79.8 66.1 L 81.4 65.5 Z"
            fill="#ffe9ad"
            opacity={sparkleOpacityB}
          />
          <circle cx="14.5" cy="51" r="0.65" fill="#f7da92" opacity={sparkleOpacityB * 0.72} />
          <circle cx="85.2" cy="47" r="0.6" fill="#f7da92" opacity={sparkleOpacityA * 0.68} />
        </g>

        {/* Breathing torso, standing lace collar, slashed puff sleeves & ruby brooch */}
        <g
          style={{
            transform: `translateY(${bodyLiftY}px)`,
            transition: 'transform 160ms ease-out',
          }}
        >
          {/* High sculpted white fairy-tale standing lace collar */}
          <path
            d="M 24.5 73 C 23.5 61.5, 31 54.5, 41 64.5 L 44.5 69 L 41.5 79.5 L 27.5 81.5 Z"
            fill={`url(#${ids.collar})`}
            stroke="#c5ae8e"
            strokeWidth="0.6"
          />
          <path
            d="M 75.5 73 C 76.5 61.5, 69 54.5, 59 64.5 L 55.5 69 L 58.5 79.5 L 72.5 81.5 Z"
            fill={`url(#${ids.collar})`}
            stroke="#c5ae8e"
            strokeWidth="0.6"
          />
          {/* Subtle pleated collar fold lines */}
          <path
            d="M 28.5 74 L 29.8 64.2 M 33 73 L 34.4 63.4 M 71.5 74 L 70.2 64.2 M 67 73 L 65.6 63.4"
            stroke="#cbb496"
            strokeWidth="0.45"
            opacity="0.55"
            strokeLinecap="round"
          />
          {/* Fine golden scalloped lace rim along standing collar */}
          <path
            d="M 25.5 70.8 C 25.8 61.8, 32 56.8, 41 65.6"
            fill="none"
            stroke={`url(#${ids.gold})`}
            strokeWidth="0.88"
            strokeLinecap="round"
            opacity="0.88"
          />
          <path
            d="M 74.5 70.8 C 74.2 61.8, 68 56.8, 59 65.6"
            fill="none"
            stroke={`url(#${ids.gold})`}
            strokeWidth="0.88"
            strokeLinecap="round"
            opacity="0.88"
          />

          {/* Rounded puffed velvet royal sleeves (sapphire with crimson teardrop slashes) */}
          <path
            d="M 10 100 C 8 83, 18 72, 31 74 C 33 83, 32 92, 30 100 Z"
            fill={`url(#${ids.dress})`}
            stroke="#080e1d"
            strokeWidth="0.5"
          />
          <path
            d="M 90 100 C 92 83, 82 72, 69 74 C 67 83, 68 92, 70 100 Z"
            fill={`url(#${ids.dress})`}
            stroke="#080e1d"
            strokeWidth="0.5"
          />
          {/* Crimson teardrop sleeve slashes with golden piping */}
          <path
            d="M 17 94 C 15 86, 19 79, 23 78 C 21 84, 21 89, 21 95 Z"
            fill={`url(#${ids.velvetRed})`}
            stroke={`url(#${ids.gold})`}
            strokeWidth="0.55"
          />
          <path
            d="M 24.5 96 C 24 88, 26 81, 28.5 79 C 28 85, 28 90, 27.5 96 Z"
            fill={`url(#${ids.velvetRed})`}
            stroke={`url(#${ids.gold})`}
            strokeWidth="0.45"
          />
          <path
            d="M 83 94 C 85 86, 81 79, 77 78 C 79 84, 79 89, 79 95 Z"
            fill={`url(#${ids.velvetRed})`}
            stroke={`url(#${ids.gold})`}
            strokeWidth="0.55"
          />
          <path
            d="M 75.5 96 C 76 88, 74 81, 71.5 79 C 72 85, 72 90, 72.5 96 Z"
            fill={`url(#${ids.velvetRed})`}
            stroke={`url(#${ids.gold})`}
            strokeWidth="0.45"
          />

          {/* Fitted princess sapphire bodice & sweetheart neckline */}
          <path
            d="M 27.5 100 C 28.2 84, 32.5 74.2, 39 73.6 C 43 76.5, 47 77.6, 50 77.6 C 53 77.6, 57 76.5, 61 73.6 C 67.5 74.2, 71.8 84, 72.5 100 Z"
            fill={`url(#${ids.dress})`}
          />
          {/* Soft velvet shoulder highlight */}
          <path
            d="M 30 84 C 33 78, 37 76, 41 77"
            fill="none"
            stroke="#6d92d4"
            strokeWidth="1.2"
            opacity="0.22"
            strokeLinecap="round"
          />
          <path
            d="M 70 84 C 67 78, 63 76, 59 77"
            fill="none"
            stroke="#6d92d4"
            strokeWidth="1.2"
            opacity="0.18"
            strokeLinecap="round"
          />
          {/* Subtle bodice corset princess-seams */}
          <path
            d="M 41.2 78.2 C 42.2 86, 43.2 93, 44.2 100"
            fill="none"
            stroke={`url(#${ids.gold})`}
            strokeWidth="0.52"
            opacity="0.58"
          />
          <path
            d="M 58.8 78.2 C 57.8 86, 56.8 93, 55.8 100"
            fill="none"
            stroke={`url(#${ids.gold})`}
            strokeWidth="0.52"
            opacity="0.58"
          />
          {/* Golden sweetheart collar braid */}
          <path
            d="M 35.2 74.6 Q 50 85.4 64.8 74.6"
            fill="none"
            stroke={`url(#${ids.gold})`}
            strokeWidth="1.45"
            strokeLinecap="round"
          />
          <path
            d="M 38.6 75.8 Q 50 83.2 61.4 75.8"
            fill="none"
            stroke="#fff2c4"
            strokeWidth="0.42"
            opacity="0.68"
          />

          {/* Graceful slimmer porcelain neck & soft sculpted chin/collarbone shadow */}
          <path
            d="M 44.2 62.6 L 44.0 74.3 C 46.5 79.4, 53.5 79.4, 56.0 74.3 L 55.8 62.6 Z"
            fill={`url(#${ids.skin})`}
          />
          <path
            d="M 44.0 62.8 C 47.4 69.2, 52.6 69.2, 56.0 62.8 L 56.0 69.6 C 52.8 71.8, 47.2 71.8, 44.0 69.6 Z"
            fill={`url(#${ids.skinShade})`}
          />
          {/* Delicate sunlit neck sheen & clavicle highlight */}
          <ellipse cx="48.8" cy="73.2" rx="2.6" ry="1.4" fill="#fffaf3" opacity="0.28" filter={`url(#${ids.softBlur})`} />

          {/* Delicate golden pearl choker + faceted ruby teardrop brooch */}
          <path
            d="M 41.4 75.4 Q 50 80.8 58.6 75.4"
            fill="none"
            stroke={`url(#${ids.gold})`}
            strokeWidth="0.68"
          />
          <circle cx="44.2" cy="77.0" r="0.82" fill="#fff9f0" />
          <circle cx="47.0" cy="78.1" r="0.68" fill="#fff9f0" />
          <circle cx="53.0" cy="78.1" r="0.68" fill="#fff9f0" />
          <circle cx="55.8" cy="77.0" r="0.82" fill="#fff9f0" />
          <g transform="translate(50, 86.2)">
            <path
              d="M 0 -5.0 C 2.9 -3.3, 3.7 -0.8, 3.2 1.7 C 2.6 3.6, 1.3 4.8, 0 5.6 C -1.3 4.8, -2.6 3.6, -3.2 1.7 C -3.7 -0.8, -2.9 -3.3, 0 -5.0 Z"
              fill={`url(#${ids.gold})`}
            />
            <ellipse cx="0" cy="0.3" rx="2.15" ry="3.1" fill={`url(#${ids.ruby})`} />
            <path
              d="M 0 -2.4 L 1.2 -0.2 L 0 2.6 L -1.2 -0.2 Z"
              fill="none"
              stroke="#ff9da4"
              strokeWidth="0.28"
              opacity="0.45"
            />
            <ellipse cx="-0.72" cy="-0.85" rx="0.58" ry="1.05" fill="#ffe2e5" opacity="0.88" />
            <circle cx="0.65" cy="1.6" r="0.36" fill="#ff9ea6" opacity="0.65" />
          </g>
        </g>

        {/* Expressive animated princess head */}
        <g
          style={{
            transformOrigin: '50px 71px',
            transform: `translateY(${headNodY}px) rotate(${headTilt}deg)`,
            transition: 'transform 115ms ease-out',
          }}
        >
          {/* Back cascading raven-ebony layered waves */}
          <path
            d="M 22.8 46.5 C 19.6 62.5, 25.5 74.5, 34.8 77.2 C 39.2 78.4, 43.2 76.8, 44.5 74.5 L 55.5 74.5 C 56.8 76.8, 60.8 78.4, 65.2 77.2 C 74.5 74.5, 80.4 62.5, 77.2 46.5 C 78.0 25.5, 67.2 12.6, 50 12.6 C 32.8 12.6, 22.0 25.5, 22.8 46.5 Z"
            fill={`url(#${ids.hair})`}
          />
          {/* Sculpted romantic side curl clusters */}
          <path
            d="M 24.0 54.5 C 18.8 59.8, 20.6 69.8, 27.8 73.2 C 31.2 74.8, 34.5 71.2, 33.2 66.2 C 31.5 63.0, 27.8 59.5, 24.0 54.5 Z"
            fill={`url(#${ids.hairDeep})`}
          />
          <path
            d="M 76.0 54.5 C 81.2 59.8, 79.4 69.8, 72.2 73.2 C 68.8 74.8, 65.5 71.2, 66.8 66.2 C 68.5 63.0, 72.2 59.5, 76.0 54.5 Z"
            fill={`url(#${ids.hairDeep})`}
          />
          {/* Soft dark under-curl sheen waves */}
          <path
            d="M 23.8 58.2 C 21.8 64.0, 24.6 69.6, 29.8 71.6"
            fill="none"
            stroke={`url(#${ids.hairSheen})`}
            strokeWidth="1.25"
            strokeLinecap="round"
            opacity="0.55"
          />
          <path
            d="M 76.2 58.2 C 78.2 64.0, 75.4 69.6, 70.2 71.6"
            fill="none"
            stroke={`url(#${ids.hairSheen})`}
            strokeWidth="1.25"
            strokeLinecap="round"
            opacity="0.55"
          />

          {/* Delicate luminous pearl drop earrings */}
          <circle cx="33.1" cy="54.2" r="0.5" fill={`url(#${ids.gold})`} />
          <ellipse cx="33.0" cy="56.1" rx="1.28" ry="1.65" fill="#fffaf2" stroke="#cbb494" strokeWidth="0.28" />
          <circle cx="32.6" cy="55.5" r="0.45" fill="#ffffff" />
          <circle cx="66.9" cy="54.2" r="0.5" fill={`url(#${ids.gold})`} />
          <ellipse cx="67.0" cy="56.1" rx="1.28" ry="1.65" fill="#fffaf2" stroke="#cbb494" strokeWidth="0.28" />
          <circle cx="66.6" cy="55.5" r="0.45" fill="#ffffff" />

          {/* Graceful classical heart-oval porcelain face */}
          <path
            d="M 33.4 42.0 C 33.3 29.2, 40.3 22.8, 50 22.8 C 59.7 22.8, 66.7 29.2, 66.6 42.0 C 66.5 52.0, 62.6 58.6, 56.6 62.6 C 53.8 64.5, 51.8 65.1, 50 65.1 C 48.2 65.1, 46.2 64.5, 43.4 62.6 C 37.4 58.6, 33.5 52.0, 33.4 42.0 Z"
            fill={`url(#${ids.skin})`}
          />

          {/* Soft sculptural cheek, temple & jawline chiaroscuro modeling */}
          <path
            d="M 33.4 42.0 C 33.5 52.0, 37.4 58.6, 43.4 62.6 C 45.6 64.1, 47.4 64.8, 49.0 65.0 L 49.0 22.9 C 40.1 23.1, 33.3 29.5, 33.4 42.0 Z"
            fill={`url(#${ids.skinSideL})`}
          />
          <path
            d="M 66.6 42.0 C 66.5 52.0, 62.6 58.6, 56.6 62.6 C 54.4 64.1, 52.6 64.8, 51.0 65.0 L 51.0 22.9 C 59.9 23.1, 66.7 29.5, 66.6 42.0 Z"
            fill={`url(#${ids.skinSideR})`}
          />
          {/* Subtle hairline shadow cast gently onto upper forehead */}
          <path
            d="M 34.4 38.2 C 37.2 29.5, 43.4 25.4, 50 24.4 C 56.6 25.4, 62.8 29.5, 65.6 38.2 L 65.6 32.0 C 62.5 24.5, 56.4 22.6, 50 22.6 C 43.6 22.6, 37.5 24.5, 34.4 32.0 Z"
            fill={`url(#${ids.hairShade})`}
          />

          {/* Sculpted 3D facial relief planes (temples, orbital sockets, under-cheekbones, jawline & chin cup) */}
          <g filter={`url(#${ids.softBlur})`}>
            {/* Gentle eye-socket / brow-arch relief shadowing */}
            <ellipse cx="42.4" cy="43.1" rx="5.2" ry="3.0" fill="#ba7d68" opacity="0.28" />
            <ellipse cx="57.9" cy="43.2" rx="5.4" ry="3.2" fill="#ad6f5b" opacity="0.34" />
            {/* Soft under-cheekbone contour ribbons lifting the rosy apples */}
            <path
              d="M 35.0 54.0 C 37.2 57.6, 40.6 60.4, 44.4 61.9 C 41.2 59.2, 38.4 56.8, 36.6 53.6 Z"
              fill="#b5745f"
              opacity="0.36"
            />
            <path
              d="M 65.0 53.6 C 62.8 57.8, 59.2 60.8, 55.2 62.3 C 58.6 59.4, 61.5 56.8, 63.4 53.2 Z"
              fill="#a3604b"
              opacity="0.46"
            />
            {/* Soft temple shadow cupping both sides of the rounded forehead */}
            <ellipse cx="36.2" cy="36.2" rx="3.2" ry="5.0" fill="#b87a64" opacity="0.22" />
            <ellipse cx="63.8" cy="36.4" rx="3.5" ry="5.4" fill="#a86752" opacity="0.30" />
            {/* Delicate lower-jaw wrap shadow framing the dainty chin */}
            <path
              d="M 42.8 62.6 C 46.2 65.2, 53.8 65.2, 57.4 62.5 C 54.0 64.2, 46.0 64.2, 42.8 62.6 Z"
              fill="#9e5e48"
              opacity="0.38"
            />
            {/* Luminous pearl-ivory forehead, cheekbone & chin highlights */}
            <ellipse cx="47.2" cy="33.8" rx="5.8" ry="2.8" fill="#fffdf9" opacity="0.44" />
            <ellipse cx="50" cy="62.5" rx="2.9" ry="1.35" fill="#fffaf3" opacity="0.54" />
            <ellipse cx="39.2" cy="51.6" rx="6.0" ry="3.5" fill={`url(#${ids.cheek})`} />
            <ellipse cx="60.6" cy="51.6" rx="5.9" ry="3.5" fill={`url(#${ids.cheek})`} />
            <ellipse cx="39.3" cy="49.5" rx="2.8" ry="1.15" fill="#fffaf4" opacity="0.46" />
            <ellipse cx="60.3" cy="49.6" rx="2.4" ry="1.05" fill="#fff8f2" opacity="0.36" />
            {/* Soft under-eye tear-trough lightness for fresh youthful sparkle */}
            <ellipse cx="42.1" cy="48.8" rx="3.2" ry="0.85" fill="#fff8f0" opacity="0.28" />
            <ellipse cx="57.7" cy="48.8" rx="3.0" ry="0.82" fill="#fff8f0" opacity="0.22" />
          </g>

          {/* Sweeping parted ebony hair waves & silky framing temple curls */}
          <path
            d="M 27.6 48.2 C 25.8 29.2, 34.2 16.8, 50 18.6 C 45.4 23.0, 38.2 28.4, 34.9 41.6 C 33.7 46.5, 31.8 50.2, 28.5 50.5 Z"
            fill={`url(#${ids.hair})`}
          />
          <path
            d="M 72.4 48.2 C 74.2 29.2, 65.8 16.8, 50 18.6 C 54.6 23.0, 61.8 28.4, 65.1 41.6 C 66.3 46.5, 68.2 50.2, 71.5 50.5 Z"
            fill={`url(#${ids.hair})`}
          />
          {/* Soft wispy curved hair strands gently kissing each temple */}
          <path
            d="M 34.8 40.5 C 33.6 45.2, 34.2 50.4, 36.2 53.6"
            fill="none"
            stroke="#141320"
            strokeWidth="1.05"
            strokeLinecap="round"
            opacity="0.72"
          />
          <path
            d="M 33.9 44.2 C 33.1 47.4, 33.6 50.8, 34.9 52.8"
            fill="none"
            stroke="#1c1b2c"
            strokeWidth="0.6"
            strokeLinecap="round"
            opacity="0.58"
          />
          <path
            d="M 65.2 40.5 C 66.4 45.2, 65.8 50.4, 63.8 53.6"
            fill="none"
            stroke="#141320"
            strokeWidth="1.05"
            strokeLinecap="round"
            opacity="0.72"
          />
          <path
            d="M 66.1 44.2 C 66.9 47.4, 66.4 50.8, 65.1 52.8"
            fill="none"
            stroke="#1c1b2c"
            strokeWidth="0.6"
            strokeLinecap="round"
            opacity="0.58"
          />
          {/* Glossy midnight-sapphire hair silk sheen bands */}
          <path
            d="M 32.0 26.2 C 36.8 19.6, 44.6 17.6, 50.8 18.8"
            fill="none"
            stroke={`url(#${ids.hairSheen})`}
            strokeWidth="1.95"
            strokeLinecap="round"
          />
          <path
            d="M 68.0 26.2 C 63.2 19.6, 55.4 17.6, 49.2 18.8"
            fill="none"
            stroke={`url(#${ids.hairSheen})`}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M 29.5 34.5 C 31.8 29.2, 35.5 25.0, 40.5 23.2"
            fill="none"
            stroke={`url(#${ids.hairSheen})`}
            strokeWidth="1.05"
            strokeLinecap="round"
            opacity="0.65"
          />
          <path
            d="M 70.5 34.5 C 68.2 29.2, 64.5 25.0, 59.5 23.2"
            fill="none"
            stroke={`url(#${ids.hairSheen})`}
            strokeWidth="0.95"
            strokeLinecap="round"
            opacity="0.55"
          />

          {/* Crimson silk headband with gold piping + sculpted layered princess bow */}
          <path
            d="M 27.6 31.0 Q 50 17.0 72.4 31.0"
            fill="none"
            stroke={`url(#${ids.ribbon})`}
            strokeWidth="3.1"
            strokeLinecap="round"
          />
          <path
            d="M 29.6 29.3 Q 50 17.1 70.4 29.3"
            fill="none"
            stroke={`url(#${ids.gold})`}
            strokeWidth="0.46"
            opacity="0.78"
          />
          <g transform={`translate(50, 20.6) rotate(${bowSway})`}>
            {/* Flowing fluttering silk ribbon tails behind bow */}
            <path
              d="M -1.4 1.1 C -4.8 5.0, -8.8 8.0, -13.2 9.5 C -11.7 6.8, -10.2 4.6, -7.8 2.6 Z"
              fill={`url(#${ids.ribbonDark})`}
              transform={`rotate(${tailSway * 0.4})`}
            />
            <path
              d="M 1.4 1.1 C 4.8 5.0, 8.8 8.0, 13.2 9.5 C 11.7 6.8, 10.2 4.6, 7.8 2.6 Z"
              fill={`url(#${ids.ribbonDark})`}
              transform={`rotate(${-tailSway * 0.4})`}
            />
            {/* Sculpted puffed left & right silk loops */}
            <path
              d="M 0 0.2 C -5.4 -6.6, -13.2 -5.0, -11.1 0.8 C -9.9 4.7, -4.4 4.1, 0 0.2 Z"
              fill={`url(#${ids.ribbon})`}
            />
            <path
              d="M 0 0.2 C 5.4 -6.6, 13.2 -5.0, 11.1 0.8 C 9.9 4.7, 4.4 4.1, 0 0.2 Z"
              fill={`url(#${ids.ribbon})`}
            />
            {/* Inner silk folds + glossy highlight bands */}
            <path
              d="M -1.5 -0.2 C -4.5 -2.2, -7.2 -1.6, -8.2 0.2"
              fill="none"
              stroke="#6c0f18"
              strokeWidth="0.65"
              opacity="0.52"
              strokeLinecap="round"
            />
            <path
              d="M 1.5 -0.2 C 4.5 -2.2, 7.2 -1.6, 8.2 0.2"
              fill="none"
              stroke="#6c0f18"
              strokeWidth="0.65"
              opacity="0.52"
              strokeLinecap="round"
            />
            <path
              d="M -2.2 -0.9 C -5.4 -3.8, -8.4 -3.6, -9.8 -0.8"
              fill="none"
              stroke={`url(#${ids.ribbonHi})`}
              strokeWidth="0.95"
              strokeLinecap="round"
            />
            <path
              d="M 2.2 -0.9 C 5.4 -3.8, 8.4 -3.6, 9.8 -0.8"
              fill="none"
              stroke={`url(#${ids.ribbonHi})`}
              strokeWidth="0.95"
              strokeLinecap="round"
            />
            {/* Pinched satin center knot with golden clasp trim */}
            <rect
              x="-2.3"
              y="-2.1"
              width="4.6"
              height="4.4"
              rx="1.5"
              fill={`url(#${ids.ribbonDark})`}
              stroke={`url(#${ids.gold})`}
              strokeWidth="0.46"
            />
            <circle cx="-0.4" cy="-0.6" r="0.48" fill="#ffc4c8" opacity="0.42" />
          </g>

          {/* Graceful tapered filled eyebrows (fuller inner brow sweeping to delicate tail) */}
          <path
            d={`M 46.2 ${leftBrowY - 0.55} C 43.3 ${leftBrowY - 2.35}, 39.2 ${leftBrowY - 2.45}, 36.2 ${leftBrowY + 0.35} C 39.4 ${leftBrowY - 1.45}, 43.1 ${leftBrowY - 1.25}, 46.0 ${leftBrowY + 0.28} C 46.3 ${leftBrowY + 0.35}, 46.5 ${leftBrowY - 0.25}, 46.2 ${leftBrowY - 0.55} Z`}
            fill="#271913"
            opacity="0.9"
          />
          <path
            d={`M 53.8 ${rightBrowY - 0.55} C 56.7 ${rightBrowY - 2.35}, 60.8 ${rightBrowY - 2.45}, 63.8 ${rightBrowY + 0.35} C 60.6 ${rightBrowY - 1.45}, 56.9 ${rightBrowY - 1.25}, 54.0 ${rightBrowY + 0.28} C 53.7 ${rightBrowY + 0.35}, 53.5 ${rightBrowY - 0.25}, 53.8 ${rightBrowY - 0.55} Z`}
            fill="#271913"
            opacity="0.9"
          />

          {/* Captivating multi-layered almond hazel-chestnut princess eyes */}
          {mood === 'win' || blink ? (
            <>
              <path
                d={
                  mood === 'win'
                    ? 'M 37.4 46.4 C 39.8 42.9, 44.1 42.9, 46.5 46.4'
                    : 'M 37.6 46.6 C 40.0 48.6, 44.1 48.6, 46.4 46.6'
                }
                fill="none"
                stroke="#1c120d"
                strokeWidth="1.55"
                strokeLinecap="round"
              />
              <path
                d={
                  mood === 'win'
                    ? 'M 53.5 46.4 C 55.9 42.9, 60.2 42.9, 62.6 46.4'
                    : 'M 53.6 46.6 C 55.9 48.6, 60.0 48.6, 62.4 46.6'
                }
                fill="none"
                stroke="#1c120d"
                strokeWidth="1.55"
                strokeLinecap="round"
              />
              <path
                d="M 37.8 46.8 C 36.8 47.4, 36.2 47.6, 35.6 47.4 M 62.2 46.8 C 63.2 47.4, 63.8 47.6, 64.4 47.4"
                fill="none"
                stroke="#1c120d"
                strokeWidth="0.82"
                strokeLinecap="round"
              />
            </>
          ) : (
            <g
              style={{
                transformOrigin: '50px 46px',
                transform: `scaleY(${eyeScaleY})`,
              }}
            >
              {/* Soft dusty-rose upper eyelid wash & delicate crease */}
              <ellipse cx="42.1" cy="43.8" rx="4.9" ry="2.2" fill={`url(#${ids.eyeshadow})`} />
              <ellipse cx="57.9" cy="43.8" rx="4.9" ry="2.2" fill={`url(#${ids.eyeshadow})`} />
              <path
                d="M 38.2 42.6 Q 42.1 40.9 46.2 43.0"
                fill="none"
                stroke="#b17e6b"
                strokeWidth="0.48"
                opacity="0.62"
                strokeLinecap="round"
              />
              <path
                d="M 53.8 43.0 Q 57.9 40.9 61.8 42.6"
                fill="none"
                stroke="#b17e6b"
                strokeWidth="0.48"
                opacity="0.62"
                strokeLinecap="round"
              />

              {/* Left Eye (clipped to graceful almond sclera) */}
              <path d={leftEyePath} fill={`url(#${ids.sclera})`} />
              <g clipPath={`url(#${ids.eyeClipL})`}>
                {/* Warm rosy tear-duct corner */}
                <ellipse cx="46.4" cy="46.3" rx="0.95" ry="1.05" fill="#e6a6a4" opacity="0.65" />
                {/* Deep limbal ring + luminous hazel-amber-chestnut iris */}
                <circle cx="42.2" cy="46.1" r="3.32" fill="#1b0d07" />
                <circle cx="42.2" cy="46.1" r="2.98" fill={`url(#${ids.iris})`} />
                {/* Soft golden-honey inner lower iris bounce glow */}
                <path
                  d="M 40.0 47.0 A 2.55 2.55 0 0 0 44.4 47.0 A 2.8 1.9 0 0 1 40.0 47.0 Z"
                  fill="#df9652"
                  opacity="0.58"
                />
                {/* Delicate radial iris starburst hint */}
                <g stroke="#e8a767" strokeWidth="0.22" opacity="0.26">
                  <line x1="42.2" y1="43.4" x2="42.2" y2="48.8" />
                  <line x1="39.6" y1="46.1" x2="44.8" y2="46.1" />
                  <line x1="40.4" y1="44.3" x2="44.0" y2="47.9" />
                  <line x1="40.4" y1="47.9" x2="44.0" y2="44.3" />
                </g>
                {/* Velvety deep pupil */}
                <circle cx="42.2" cy="46.1" r="1.44" fill="#110804" />
                {/* Realistic upper-lid cast shadow across sclera & top of iris */}
                <path d="M 36.5 42.2 L 47.5 42.2 L 47.5 45.6 Q 42.2 44.5 36.5 45.6 Z" fill={`url(#${ids.lidShadow})`} />
                {/* Crisp primary curved window catchlight + smaller sparkle */}
                <ellipse cx="43.45" cy="44.65" rx="1.15" ry="0.88" transform="rotate(-22 43.45 44.65)" fill="#ffffff" />
                <circle cx="41.05" cy="47.45" r="0.46" fill="#fff2de" opacity="0.88" />
                <circle cx="44.15" cy="46.75" r="0.24" fill="#ffffff" opacity="0.72" />
              </g>

              {/* Right Eye (clipped to graceful almond sclera) */}
              <path d={rightEyePath} fill={`url(#${ids.sclera})`} />
              <g clipPath={`url(#${ids.eyeClipR})`}>
                <ellipse cx="53.6" cy="46.3" rx="0.95" ry="1.05" fill="#e6a6a4" opacity="0.65" />
                <circle cx="57.8" cy="46.1" r="3.32" fill="#1b0d07" />
                <circle cx="57.8" cy="46.1" r="2.98" fill={`url(#${ids.iris})`} />
                <path
                  d="M 55.6 47.0 A 2.55 2.55 0 0 0 60.0 47.0 A 2.8 1.9 0 0 1 55.6 47.0 Z"
                  fill="#df9652"
                  opacity="0.58"
                />
                <g stroke="#e8a767" strokeWidth="0.22" opacity="0.26">
                  <line x1="57.8" y1="43.4" x2="57.8" y2="48.8" />
                  <line x1="55.2" y1="46.1" x2="60.4" y2="46.1" />
                  <line x1="56.0" y1="44.3" x2="59.6" y2="47.9" />
                  <line x1="56.0" y1="47.9" x2="59.6" y2="44.3" />
                </g>
                <circle cx="57.8" cy="46.1" r="1.44" fill="#110804" />
                <path d="M 52.5 42.2 L 63.5 42.2 L 63.5 45.6 Q 57.8 44.5 52.5 45.6 Z" fill={`url(#${ids.lidShadow})`} />
                <ellipse cx="59.05" cy="44.65" rx="1.15" ry="0.88" transform="rotate(-22 59.05 44.65)" fill="#ffffff" />
                <circle cx="56.65" cy="47.45" r="0.46" fill="#fff2de" opacity="0.88" />
                <circle cx="59.75" cy="46.75" r="0.24" fill="#ffffff" opacity="0.72" />
              </g>

              {/* Sculpted tapered winged upper lashlines */}
              <path
                d="M 46.8 46.1 C 44.4 42.3, 39.2 42.1, 36.7 45.3 C 36.1 45.2, 35.4 44.8, 34.7 44.0 C 35.3 45.2, 36.2 46.0, 37.3 46.2 C 39.5 43.2, 44.2 43.1, 46.8 46.1 Z"
                fill="#160d09"
              />
              <path
                d="M 53.2 46.1 C 55.6 42.3, 60.8 42.1, 63.3 45.3 C 63.9 45.2, 64.6 44.8, 65.3 44.0 C 64.7 45.2, 63.8 46.0, 62.7 46.2 C 60.5 43.2, 55.8 43.1, 53.2 46.1 Z"
                fill="#160d09"
              />
              {/* Graceful curved feathered outer lashes */}
              <path
                d="M 37.3 44.2 C 36.2 43.4, 35.6 42.8, 35.3 42.1 M 38.7 43.2 C 38.0 42.4, 37.6 41.7, 37.4 41.1 M 40.3 42.8 C 40.0 42.0, 39.8 41.4, 39.7 40.9"
                fill="none"
                stroke="#180e0a"
                strokeWidth="0.56"
                strokeLinecap="round"
              />
              <path
                d="M 62.7 44.2 C 63.8 43.4, 64.4 42.8, 64.7 42.1 M 61.3 43.2 C 62.0 42.4, 62.4 41.7, 62.6 41.1 M 59.7 42.8 C 60.0 42.0, 60.2 41.4, 60.3 40.9"
                fill="none"
                stroke="#180e0a"
                strokeWidth="0.56"
                strokeLinecap="round"
              />
              {/* Soft subtle lower lashline & whisper outer lower lashes */}
              <path
                d="M 38.2 48.6 Q 42.1 49.6 45.6 48.7"
                fill="none"
                stroke="#91685b"
                strokeWidth="0.44"
                opacity="0.58"
                strokeLinecap="round"
              />
              <path
                d="M 54.4 48.7 Q 57.9 49.6 61.8 48.6"
                fill="none"
                stroke="#91685b"
                strokeWidth="0.44"
                opacity="0.58"
                strokeLinecap="round"
              />
            </g>
          )}

          {/* Painterly dainty nose: sculpted bridge sides, soft cast shadow & luminous tip */}
          <g filter={`url(#${ids.softBlur})`} opacity="0.72">
            {/* Soft shading flanking both sides of the slender nose bridge */}
            <path
              d="M 48.7 45.6 C 48.2 48.8, 47.6 51.6, 48.5 53.0 L 49.4 52.8 C 49.0 50.6, 49.2 48.2, 49.4 45.6 Z"
              fill="#be816c"
              opacity="0.38"
            />
            <path
              d="M 51.3 45.6 C 51.8 48.8, 52.4 51.6, 51.5 53.0 L 50.6 52.8 C 51.0 50.6, 50.8 48.2, 50.6 45.6 Z"
              fill="#ad6b56"
              opacity="0.52"
            />
            {/* Delicate soft cast shadow just beneath the nose tip */}
            <ellipse cx="50.35" cy="53.55" rx="1.85" ry="0.72" fill="#a86452" opacity="0.46" />
          </g>
          <path
            d="M 49.75 46.8 L 49.75 51.8"
            fill="none"
            stroke="#fffaf5"
            strokeWidth="0.82"
            strokeLinecap="round"
            opacity="0.68"
          />
          <ellipse cx="49.85" cy="52.25" rx="0.88" ry="0.58" fill="#fffbf6" opacity="0.82" />
          {/* Soft delicate under-tip contour & tiny nostrils */}
          <path
            d="M 48.5 53.0 Q 50.0 53.95 51.5 53.0"
            fill="none"
            stroke="#a86956"
            strokeWidth="0.48"
            strokeLinecap="round"
            opacity="0.54"
          />
          <circle cx="48.92" cy="53.06" r="0.30" fill="#8f5546" opacity="0.50" />
          <circle cx="51.08" cy="53.06" r="0.30" fill="#8f5546" opacity="0.54" />
          {/* Whisper-soft philtrum */}
          <path
            d="M 49.4 54.4 Q 50.0 55.6 50.6 54.4"
            fill="none"
            stroke="#c8907d"
            strokeWidth="0.42"
            opacity="0.32"
          />

          {/* Luminous rose-berry Cupid's-bow princess lips */}
          {talking || !isSurprised ? (
            <g>
              {mouthOpen && viseme.inner && (
                <path d={viseme.inner} fill="#4d1019" />
              )}
              {mouthOpen && viseme.teeth && (
                <path
                  d="M 46.3 58.1 Q 50 57.9 53.7 58.1 Q 50 59.1 46.3 58.1 Z"
                  fill="#fffaf5"
                  opacity="0.92"
                />
              )}
              {mouthOpen && (
                <ellipse
                  cx="50"
                  cy={viseme.tongueY}
                  rx="2.1"
                  ry="0.95"
                  fill="#d4626e"
                />
              )}
              <path
                d={talking ? viseme.upper : idleSmileUpper}
                fill={`url(#${ids.lipUpper})`}
              />
              <path
                d={talking ? viseme.lower : idleSmileLower}
                fill={`url(#${ids.lipLower})`}
              />
              {/* Delicate Cupid's-bow ridge sheen & glossy lower-lip crescent */}
              <path
                d="M 49.0 57.2 Q 50 57.7 51.0 57.2"
                fill="none"
                stroke="#fff2ea"
                strokeWidth="0.36"
                strokeLinecap="round"
                opacity="0.58"
              />
              <ellipse
                cx="49.7"
                cy={mouthOpen ? viseme.tongueY + 1.55 : 59.85}
                rx="1.65"
                ry="0.44"
                fill="#ffd6d9"
                opacity="0.72"
              />
              <ellipse
                cx="51.2"
                cy={mouthOpen ? viseme.tongueY + 1.45 : 59.75}
                rx="0.48"
                ry="0.22"
                fill="#fff5f6"
                opacity="0.78"
              />
              {/* Soft corner smile dimples & sculpted under-lip chin crease shadow */}
              <path
                d="M 42.9 58.1 Q 43.4 58.6 43.9 58.3 M 57.1 58.1 Q 56.6 58.6 56.1 58.3"
                fill="none"
                stroke="#a96d5a"
                strokeWidth="0.48"
                strokeLinecap="round"
                opacity="0.56"
              />
              <ellipse
                cx="50.1"
                cy="61.9"
                rx="3.0"
                ry="0.72"
                fill="#ab6c58"
                opacity="0.34"
                filter={`url(#${ids.softBlur})`}
              />
              <path
                d="M 47.4 61.9 Q 50 62.7 52.6 61.9"
                fill="none"
                stroke="#aa6a57"
                strokeWidth="0.52"
                strokeLinecap="round"
                opacity="0.48"
              />
            </g>
          ) : (
            <g>
              <ellipse cx="50" cy="59.4" rx="2.4" ry="2.75" fill="#4d1019" stroke="#b82f3c" strokeWidth="1.0" />
              <ellipse cx="50" cy="60.7" rx="1.4" ry="0.75" fill="#d4626e" />
            </g>
          )}
        </g>

        {/* Soft chiaroscuro vignette + delicate cameo crystal glass sheen */}
        <circle cx="50" cy="50" r="44.1" fill={`url(#${ids.vignette})`} />
        <path
          d="M 14 34 A 40 40 0 0 1 56 8 A 46 46 0 0 0 14 34 Z"
          fill={`url(#${ids.glassSheen})`}
          opacity="0.65"
        />
      </g>

      {/* Ornate rotating golden cameo micro-pearls & cardinal filigree diamonds */}
      <g
        style={{
          transformOrigin: '50px 50px',
          transform: talking ? `rotate(${((phase * 180) / Math.PI) * 0.08}deg)` : 'none',
          transition: 'transform 220ms linear',
        }}
      >
        {CAMEO_BEADS.map((b, i) =>
          b.major ? (
            <path
              key={i}
              d="M 0 -2.15 L 1.45 0 L 0 2.15 L -1.45 0 Z"
              transform={`translate(${b.x.toFixed(2)}, ${b.y.toFixed(2)}) rotate(${b.angleDeg + 90})`}
              fill={`url(#${ids.goldRing})`}
              stroke="#3a240e"
              strokeWidth="0.3"
            />
          ) : b.medium ? (
            <circle
              key={i}
              cx={b.x}
              cy={b.y}
              r={talking ? 0.92 : 0.84}
              fill="#fff7e6"
              stroke="#9a6d24"
              strokeWidth="0.22"
              opacity="0.96"
            />
          ) : (
            <circle
              key={i}
              cx={b.x}
              cy={b.y}
              r={talking ? 0.56 : 0.48}
              fill="#ffe9ad"
              opacity={talking ? 0.88 : 0.62}
            />
          )
        )}
      </g>
    </svg>
  );
}

interface SnowWhiteModalProps {
  open: boolean;
  language: Language;
  mood: SnowWhiteMood;
  talking?: boolean;
  speakingDwarfId?: DwarfId | null;
  dwarfTalking?: boolean;
  voiceEnabled?: boolean;
  snowWhiteSide?: Player;
  messages: SnowWhiteMessage[];
  showCharacters: boolean;
  onToggleCharacters: () => void;
  onToggleVoice?: () => void;
  onSpeakLatest?: () => void;
  onClose: () => void;
}

const VOICE_UI: Record<Language, { speak: string; mute: string; unmute: string }> = {
  en: {
    speak: 'Listen',
    mute: 'Mute Snow White voice',
    unmute: 'Enable Snow White voice',
  },
  de: {
    speak: 'Anhören',
    mute: 'Stimme stummschalten',
    unmute: 'Stimme aktivieren',
  },
  fr: {
    speak: 'Écouter',
    mute: 'Couper la voix',
    unmute: 'Activer la voix',
  },
};

export function SnowWhiteMessagesModal({
  open,
  language,
  mood,
  talking = false,
  speakingDwarfId = null,
  dwarfTalking = false,
  voiceEnabled = true,
  snowWhiteSide = 'dark',
  messages,
  showCharacters,
  onToggleCharacters,
  onToggleVoice,
  onSpeakLatest,
  onClose,
}: SnowWhiteModalProps) {
  if (!open) return null;

  const ui = SNOW_WHITE_UI[language];
  const latest = messages.length > 0 ? messages[messages.length - 1] : null;
  const recent = [...messages].reverse();
  const latestDwarfId: DwarfId | null =
    latest?.speaker && latest.speaker !== 'snow-white' ? latest.speaker : null;
  const activeDwarfId: DwarfId | null =
    dwarfTalking && speakingDwarfId ? speakingDwarfId : latestDwarfId;
  const isDwarfTalkingInModal = Boolean(dwarfTalking && activeDwarfId);
  const isAnyTalking = talking || isDwarfTalkingInModal;

  return (
    <div
      className="fixed right-3 top-24 z-30 w-[min(92vw,346px)] sm:right-6 sm:top-[118px]"
      role="dialog"
      aria-label={activeDwarfId ? DWARF_NAMES[language][activeDwarfId] : SNOW_WHITE_NAME[language]}
    >
      <div className="hud-surface overflow-hidden rounded-xl text-[#f4ede2]">
        {/* Header with larger animated talking portrait & mood */}
        <div className="flex items-center gap-3.5 border-b border-[#dab986]/20 px-4 py-3.5">
          <div
            className={`relative h-24 w-24 shrink-0 overflow-hidden rounded-full bg-black transition-shadow duration-300 sm:h-28 sm:w-28 ${
              isDwarfTalkingInModal
                ? 'ring-2 ring-[#cbe08f]/85 shadow-[0_0_26px_rgba(185,207,123,0.48)]'
                : talking
                  ? 'ring-2 ring-[#ffd873]/80 shadow-[0_0_26px_rgba(255,212,102,0.48)]'
                  : 'ring-1 ring-[#d9b166]/45 shadow-[0_4px_16px_rgba(0,0,0,0.55)]'
            }`}
          >
            {activeDwarfId ? (
              <DwarfPortrait dwarfId={activeDwarfId} talking={isDwarfTalkingInModal} />
            ) : (
              <SnowWhitePortrait mood={mood} talking={talking} />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-display truncate text-xl font-semibold leading-tight text-[#f7ebd4]">
                {activeDwarfId ? DWARF_NAMES[language][activeDwarfId] : SNOW_WHITE_NAME[language]}
              </h3>
              {!activeDwarfId && (
                <span className="font-mono-tabular whitespace-nowrap text-[10px] text-[#d9b166]">
                  {ui.moodLabel[mood]}
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-[#bfa988]">
              {activeDwarfId
                ? SNOW_WHITE_NAME[language]
                : snowWhiteSide === 'light'
                  ? ui.whiteRole
                  : ui.blackRole}
            </p>
            {latest && latest.speaker && latest.speaker !== 'snow-white' && activeDwarfId !== latest.speaker && (
              <p className="mt-1.5 font-display text-[12px] font-semibold text-[#cbe08f]">
                {getSpeakerName(latest, language)}
              </p>
            )}
            <p className={`${latest && latest.speaker && latest.speaker !== 'snow-white' && activeDwarfId !== latest.speaker ? 'mt-0.5' : 'mt-2'} text-xs leading-relaxed text-[#f6ead3]`}>
              {latest ? `“${formatSnowWhiteMessage(latest, language)}”` : ui.emptyLog}
            </p>
            {latest && (onSpeakLatest || onToggleVoice) && (
              <div className="mt-2 flex items-center gap-1.5">
                {onSpeakLatest && (
                  <button
                    type="button"
                    onClick={onSpeakLatest}
                    className={`flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                      isDwarfTalkingInModal
                        ? 'border-[#cbe08f]/60 bg-[#b9cf7b]/20 text-[#cbe08f]'
                        : isAnyTalking
                          ? 'border-[#ffd873]/60 bg-[#d9b166]/20 text-[#ffd873]'
                          : 'border-[#dab986]/25 bg-black/30 text-[#e8d5b6] hover:bg-white/10'
                    }`}
                  >
                    <Volume2 className="h-3 w-3" />
                    <span>{VOICE_UI[language].speak}</span>
                  </button>
                )}
                {onToggleVoice && (
                  <button
                    type="button"
                    onClick={onToggleVoice}
                    title={voiceEnabled ? VOICE_UI[language].mute : VOICE_UI[language].unmute}
                    aria-label={voiceEnabled ? VOICE_UI[language].mute : VOICE_UI[language].unmute}
                    className={`flex h-5 w-5 items-center justify-center rounded-md border transition-colors ${
                      voiceEnabled
                        ? 'border-[#d9b166]/35 text-[#d9b166] hover:bg-white/10'
                        : 'border-[#dab986]/20 text-[#8f7d65] hover:bg-white/5'
                    }`}
                  >
                    {voiceEnabled ? (
                      <Volume2 className="h-3 w-3" />
                    ) : (
                      <VolumeX className="h-3 w-3" />
                    )}
                  </button>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={ui.closeMessages}
            className="flex h-7 w-7 shrink-0 self-start items-center justify-center rounded-md text-[#ccb99b] transition-colors hover:bg-white/10 hover:text-[#fff5e4]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Quick Action: Toggle 3D Dwarfs */}
        <div className="flex items-center border-b border-[#dab986]/15 px-4 py-2">
          <button
            type="button"
            onClick={onToggleCharacters}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
              showCharacters
                ? 'border-[#d9b166]/45 bg-[#d9b166]/18 text-[#ffd56a]'
                : 'border-[#dab986]/18 text-[#c9b494] hover:bg-white/5'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>{ui.toggleDwarfs}</span>
          </button>
        </div>

        {/* Scrollable Message History */}
        {recent.length > 1 && (
          <div className="wood-scroll max-h-[210px] space-y-2 overflow-y-auto px-4 py-3">
            <p className="text-[10px] uppercase tracking-wider text-[#ab9576]">
              {ui.historyLabel}
            </p>
            {recent.slice(1, 14).map((msg) => {
              const isDwarfSpeaker = Boolean(msg.speaker && msg.speaker !== 'snow-white');
              return (
                <div
                  key={msg.id}
                  className={`border-l-2 pl-2.5 text-[11px] leading-snug text-[#d6c3a5] ${
                    isDwarfSpeaker ? 'border-[#b9cf7b]/55' : 'border-[#d9b166]/35'
                  }`}
                >
                  <div className="mb-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-[#ab9576]">
                    {isDwarfSpeaker && (
                      <span className="font-semibold text-[#cbe08f]">
                        {getSpeakerName(msg, language)}
                      </span>
                    )}
                    {msg.moveNumber > 0 && (
                      <>
                        {isDwarfSpeaker && <span aria-hidden="true">·</span>}
                        <span className="font-mono-tabular">{ui.movePrefix(msg.moveNumber)}</span>
                      </>
                    )}
                    {!isDwarfSpeaker && msg.dwarfId && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{DWARF_NAMES[language][msg.dwarfId]}</span>
                      </>
                    )}
                    {msg.notation && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular text-[#d9b166]">{msg.notation}</span>
                      </>
                    )}
                  </div>
                  <p>{formatSnowWhiteMessage(msg, language)}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
