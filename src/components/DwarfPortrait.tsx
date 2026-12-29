import { useEffect, useId, useMemo, useState } from 'react';
import type { DwarfId } from '../game/types.ts';

interface DwarfPortraitProps {
  dwarfId: DwarfId;
  talking?: boolean;
  className?: string;
}

interface DwarfStyleSpec {
  tunic: string;
  tunicDark: string;
  tunicLight: string;
  hat: string;
  hatDark: string;
  hatLight: string;
  skinLight: string;
  skinMid: string;
  skinDark: string;
  beardLight: string;
  beardMid: string;
  beardDark: string;
  noseColor: string;
  noseHighlight: string;
  cheekOpacity: number;
  eyeColor: string;
  hasBeard: boolean;
  bgGlow: string;
}

// Palettes matched directly to each dwarf's 3D model in src/game/characters.ts
const DWARF_STYLES: Record<DwarfId, DwarfStyleSpec> = {
  doc: {
    tunic: '#732837',
    tunicDark: '#3f121b',
    tunicLight: '#9c3e51',
    hat: '#8c3944',
    hatDark: '#4f1b22',
    hatLight: '#b55461',
    skinLight: '#fce6d4',
    skinMid: '#edc9af',
    skinDark: '#b87d60',
    beardLight: '#f8f4ed',
    beardMid: '#ebe5da',
    beardDark: '#b7ae9f',
    noseColor: '#e2a38a',
    noseHighlight: '#fff3e8',
    cheekOpacity: 0.34,
    eyeColor: '#5c3c24',
    hasBeard: true,
    bgGlow: '#473026',
  },
  grumpy: {
    tunic: '#913226',
    tunicDark: '#4e1610',
    tunicLight: '#b9493b',
    hat: '#5a251f',
    hatDark: '#2f110e',
    hatLight: '#7c3830',
    skinLight: '#f4d3be',
    skinMid: '#e7bca2',
    skinDark: '#a86e54',
    beardLight: '#ebe5dc',
    beardMid: '#d7d1c7',
    beardDark: '#9d9589',
    noseColor: '#cf7c6e',
    noseHighlight: '#f7d5c6',
    cheekOpacity: 0.44,
    eyeColor: '#3f2e22',
    hasBeard: true,
    bgGlow: '#45241e',
  },
  happy: {
    tunic: '#b2822c',
    tunicDark: '#6b4a12',
    tunicLight: '#d8a64a',
    hat: '#825e21',
    hatDark: '#4a330e',
    hatLight: '#ae8335',
    skinLight: '#fff0e0',
    skinMid: '#f2ccb0',
    skinDark: '#bd8162',
    beardLight: '#fcfaf6',
    beardMid: '#f2ede4',
    beardDark: '#c2b9aa',
    noseColor: '#e49880',
    noseHighlight: '#fff4e8',
    cheekOpacity: 0.56,
    eyeColor: '#4e331e',
    hasBeard: true,
    bgGlow: '#46371e',
  },
  bashful: {
    tunic: '#567048',
    tunicDark: '#2e4025',
    tunicLight: '#759465',
    hat: '#3e5434',
    hatDark: '#212e1b',
    hatLight: '#5c784f',
    skinLight: '#fff0e3',
    skinMid: '#f2d1b8',
    skinDark: '#be856a',
    beardLight: '#f6f2ec',
    beardMid: '#e7e0d6',
    beardDark: '#b3aa9c',
    noseColor: '#e59d8d',
    noseHighlight: '#fff2ea',
    cheekOpacity: 0.72,
    eyeColor: '#495a42',
    hasBeard: true,
    bgGlow: '#293a27',
  },
  sleepy: {
    tunic: '#3a6370',
    tunicDark: '#1c353d',
    tunicLight: '#568594',
    hat: '#2a4b55',
    hatDark: '#13272d',
    hatLight: '#456f7c',
    skinLight: '#f7e0cf',
    skinMid: '#e7c3aa',
    skinDark: '#ae7960',
    beardLight: '#efebe3',
    beardMid: '#ddd7cc',
    beardDark: '#a69e92',
    noseColor: '#d99884',
    noseHighlight: '#f9e5da',
    cheekOpacity: 0.30,
    eyeColor: '#3f4a4f',
    hasBeard: true,
    bgGlow: '#22353d',
  },
  sneezy: {
    tunic: '#6b4770',
    tunicDark: '#38213b',
    tunicLight: '#8e6294',
    hat: '#4e3353',
    hatDark: '#29192c',
    hatLight: '#704b77',
    skinLight: '#fce5d5',
    skinMid: '#efcab1',
    skinDark: '#b87d63',
    beardLight: '#f7f3ee',
    beardMid: '#eae4db',
    beardDark: '#b6aea2',
    noseColor: '#d94d4d',
    noseHighlight: '#ffd1cc',
    cheekOpacity: 0.50,
    eyeColor: '#4c384e',
    hasBeard: true,
    bgGlow: '#3c2940',
  },
  dopey: {
    tunic: '#476f4a',
    tunicDark: '#233b25',
    tunicLight: '#67966b',
    hat: '#735280',
    hatDark: '#3e2947',
    hatLight: '#9770a6',
    skinLight: '#ffefe2',
    skinMid: '#f2cfb4',
    skinDark: '#ba8164',
    beardLight: '#f2cfb4',
    beardMid: '#f2cfb4',
    beardDark: '#ba8164',
    noseColor: '#e79e88',
    noseHighlight: '#fff5ec',
    cheekOpacity: 0.48,
    eyeColor: '#3c6e8a',
    hasBeard: false,
    bgGlow: '#312b42',
  },
};

// Talking syllable visemes for expressive dwarf mouths (closed, eh, ah, oh, ee)
const TALK_SEQUENCE = [1, 2, 0, 3, 2, 4, 1, 0, 3, 1, 4, 2];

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
 * Animated storybook cameo portrait for any of the Seven Dwarfs inside the gilded circular frame.
 * Matches SnowWhitePortrait's antique gold bezel, twilight bokeh, chiaroscuro shading, blinking,
 * gentle breathing/head-nod, and live talking lip-sync with subtle beard/mustache motion.
 */
export function DwarfPortrait({
  dwarfId,
  talking = false,
  className = 'h-full w-full',
}: DwarfPortraitProps) {
  const uid = useId().replace(/:/g, '');
  const style = DWARF_STYLES[dwarfId];

  const [blink, setBlink] = useState(false);
  const [talkStep, setTalkStep] = useState(0);
  const [phase, setPhase] = useState(0);

  // Natural blinking rhythm (Sleepy blinks slower and longer)
  useEffect(() => {
    let waitTimer: number | undefined;
    let closeTimer: number | undefined;
    const scheduleBlink = () => {
      const wait = dwarfId === 'sleepy' ? 2200 + Math.random() * 1900 : 2800 + Math.random() * 2600;
      waitTimer = window.setTimeout(() => {
        setBlink(true);
        closeTimer = window.setTimeout(
          () => {
            setBlink(false);
            scheduleBlink();
          },
          dwarfId === 'sleepy' ? 290 : 125
        );
      }, wait);
    };
    scheduleBlink();
    return () => {
      if (waitTimer !== undefined) window.clearTimeout(waitTimer);
      if (closeTimer !== undefined) window.clearTimeout(closeTimer);
    };
  }, [dwarfId]);

  // Living breathing + animated talking syllable cadence
  useEffect(() => {
    const stepMs = talking ? (dwarfId === 'sleepy' ? 145 : dwarfId === 'happy' ? 92 : 105) : 185;
    const id = window.setInterval(() => {
      setPhase((prev) => (prev + (talking ? 0.36 : 0.11)) % (Math.PI * 2));
      if (talking) {
        setTalkStep((prev) => (prev + 1) % TALK_SEQUENCE.length);
      } else {
        setTalkStep(0);
      }
    }, stepMs);
    return () => window.clearInterval(id);
  }, [talking, dwarfId]);

  const shapeIdx = talking ? TALK_SEQUENCE[talkStep] : 0;
  const mouthOpen = talking && shapeIdx !== 0;

  // Expressive head motion per personality
  const tiltAmp = dwarfId === 'grumpy' ? 2.4 : dwarfId === 'happy' ? 2.8 : dwarfId === 'sleepy' ? 1.5 : 2.1;
  const headTilt = talking ? Math.sin(phase) * tiltAmp : Math.sin(phase * 0.7) * 0.75;
  const headNodY = talking ? Math.cos(phase * 1.55) * 0.95 : Math.sin(phase * 0.65) * 0.38;
  const bodyLiftY = Math.sin(phase * 0.65) * 0.4;
  const jawDropY = mouthOpen ? (shapeIdx === 2 ? 1.85 : shapeIdx === 3 ? 1.35 : 0.95) : 0;
  const browLift =
    mouthOpen && shapeIdx === 2
      ? dwarfId === 'grumpy'
        ? -0.35
        : -0.95
      : mouthOpen && shapeIdx === 3
        ? -0.45
        : 0;
  const sparkleA = 0.22 + 0.46 * Math.max(0, Math.sin(phase * 1.5));
  const sparkleB = 0.18 + 0.42 * Math.max(0, Math.cos(phase * 1.2 + 0.8));

  const ids = useMemo(
    () => ({
      bg: `dw-bg-${uid}`,
      vig: `dw-vig-${uid}`,
      glass: `dw-glass-${uid}`,
      skin: `dw-skin-${uid}`,
      skinShadeL: `dw-skl-${uid}`,
      skinShadeR: `dw-skr-${uid}`,
      tunic: `dw-tun-${uid}`,
      hat: `dw-hat-${uid}`,
      beard: `dw-brd-${uid}`,
      beardDark: `dw-brdd-${uid}`,
      nose: `dw-nose-${uid}`,
      cheek: `dw-chk-${uid}`,
      gold: `dw-gold-${uid}`,
      goldRing: `dw-gring-${uid}`,
      lens: `dw-lens-${uid}`,
      clip: `dw-clip-${uid}`,
      blur: `dw-blur-${uid}`,
      bokeh: `dw-bokeh-${uid}`,
    }),
    [uid]
  );

  // Mouth cavity dimensions based on active talking viseme
  const mouthRx =
    shapeIdx === 2 ? 5.1 : shapeIdx === 3 ? 3.2 : shapeIdx === 4 ? 5.5 : shapeIdx === 1 ? 4.4 : 0;
  const mouthRy =
    shapeIdx === 2 ? 3.8 : shapeIdx === 3 ? 3.3 : shapeIdx === 4 ? 2.2 : shapeIdx === 1 ? 2.6 : 0;
  const mouthCy = dwarfId === 'dopey' ? 58.6 : 57.5;

  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <clipPath id={ids.clip}>
          <circle cx="50" cy="50" r="44.1" />
        </clipPath>
        <filter id={ids.blur} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
        <filter id={ids.bokeh} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.6" />
        </filter>

        <radialGradient id={ids.bg} cx="50%" cy="66%" r="68%">
          <stop offset="0%" stopColor={talking ? style.bgGlow : '#232824'} />
          <stop offset="50%" stopColor="#121c1a" />
          <stop offset="84%" stopColor="#0b1014" />
          <stop offset="100%" stopColor="#060709" />
        </radialGradient>

        <radialGradient id={ids.vig} cx="50%" cy="48%" r="52%">
          <stop offset="64%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#040507" stopOpacity="0.62" />
        </radialGradient>

        <linearGradient id={ids.glass} x1="0%" y1="0%" x2="80%" y2="90%">
          <stop offset="0%" stopColor="#fff8ea" stopOpacity="0.2" />
          <stop offset="30%" stopColor="#fff8ea" stopOpacity="0.03" />
          <stop offset="62%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>

        <radialGradient id={ids.skin} cx="42%" cy="38%" r="62%">
          <stop offset="0%" stopColor={style.skinLight} />
          <stop offset="48%" stopColor={style.skinMid} />
          <stop offset="100%" stopColor={style.skinDark} />
        </radialGradient>
        <linearGradient id={ids.skinShadeL} x1="0%" y1="0%" x2="100%" y2="20%">
          <stop offset="0%" stopColor={style.skinDark} stopOpacity="0.42" />
          <stop offset="100%" stopColor={style.skinDark} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={ids.skinShadeR} x1="100%" y1="0%" x2="0%" y2="20%">
          <stop offset="0%" stopColor={style.skinDark} stopOpacity="0.56" />
          <stop offset="100%" stopColor={style.skinDark} stopOpacity="0" />
        </linearGradient>

        <linearGradient id={ids.tunic} x1="16%" y1="0%" x2="84%" y2="100%">
          <stop offset="0%" stopColor={style.tunicLight} />
          <stop offset="50%" stopColor={style.tunic} />
          <stop offset="100%" stopColor={style.tunicDark} />
        </linearGradient>

        <linearGradient id={ids.hat} x1="20%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor={style.hatLight} />
          <stop offset="48%" stopColor={style.hat} />
          <stop offset="100%" stopColor={style.hatDark} />
        </linearGradient>

        <linearGradient id={ids.beard} x1="30%" y1="0%" x2="70%" y2="100%">
          <stop offset="0%" stopColor={style.beardLight} />
          <stop offset="58%" stopColor={style.beardMid} />
          <stop offset="100%" stopColor={style.beardDark} />
        </linearGradient>
        <linearGradient id={ids.beardDark} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={style.beardMid} />
          <stop offset="100%" stopColor={style.beardDark} />
        </linearGradient>

        <radialGradient id={ids.nose} cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor={style.noseHighlight} />
          <stop offset="36%" stopColor={style.noseColor} />
          <stop offset="100%" stopColor={style.skinDark} />
        </radialGradient>

        <radialGradient id={ids.cheek} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={dwarfId === 'sneezy' ? '#e66e72' : '#e47b78'} stopOpacity={style.cheekOpacity} />
          <stop offset="65%" stopColor="#e48a82" stopOpacity={style.cheekOpacity * 0.35} />
          <stop offset="100%" stopColor="#e89488" stopOpacity="0" />
        </radialGradient>

        <linearGradient id={ids.gold} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff2c2" />
          <stop offset="40%" stopColor="#e5be66" />
          <stop offset="78%" stopColor="#b3802a" />
          <stop offset="100%" stopColor="#724d14" />
        </linearGradient>
        <linearGradient id={ids.goldRing} x1="10%" y1="6%" x2="90%" y2="94%">
          <stop offset="0%" stopColor="#fff0be" />
          <stop offset="28%" stopColor="#d1a044" />
          <stop offset="52%" stopColor="#fff5d1" />
          <stop offset="78%" stopColor="#93651d" />
          <stop offset="100%" stopColor="#ecc771" />
        </linearGradient>
        <linearGradient id={ids.lens} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fffef5" stopOpacity="0.48" />
          <stop offset="45%" stopColor="#e8f3ff" stopOpacity="0.10" />
          <stop offset="100%" stopColor="#cbe0f5" stopOpacity="0.22" />
        </linearGradient>
      </defs>

      {/* Matching Jeweled Antique Gold Cameo Bezel */}
      <circle cx="50" cy="50" r="49.3" fill="#17110b" />
      <circle cx="50" cy="50" r="48.2" fill="none" stroke={`url(#${ids.goldRing})`} strokeWidth="2.1" />
      <circle cx="50" cy="50" r="45.0" fill="none" stroke="#2c1d0d" strokeWidth="0.9" opacity="0.85" />
      <circle cx="50" cy="50" r="44.55" fill="none" stroke={`url(#${ids.gold})`} strokeWidth="0.72" opacity="0.92" />

      {/* Clipped portrait scene */}
      <g clipPath={`url(#${ids.clip})`}>
        <rect width="100" height="100" fill={`url(#${ids.bg})`} />

        {/* Soft woodland bokeh orbs */}
        <g filter={`url(#${ids.bokeh})`} opacity={talking ? 0.58 : 0.36}>
          <circle cx="16" cy="70" r="7.5" fill="#9a7239" opacity="0.52" />
          <circle cx="84" cy="68" r="7" fill="#517859" opacity="0.48" />
          <circle cx="15" cy="42" r="4.2" fill="#3a6150" opacity="0.42" />
          <circle cx="86" cy="40" r="4.4" fill="#7c5d33" opacity="0.38" />
        </g>

        {/* Warm golden speaking sparkles */}
        <g opacity={talking ? 0.9 : 0.36}>
          <path
            d="M 17 65 L 17.7 66.8 L 19.4 67.4 L 17.7 68.0 L 17 69.8 L 16.3 68.0 L 14.6 67.4 L 16.3 66.8 Z"
            fill="#ffe9ad"
            opacity={sparkleA}
          />
          <path
            d="M 83 62 L 83.6 63.4 L 85.1 64.0 L 83.6 64.6 L 83 66.0 L 82.4 64.6 L 80.9 64.0 L 82.4 63.4 Z"
            fill="#ffe9ad"
            opacity={sparkleB}
          />
        </g>

        {/* Breathing dwarf shoulders & tunic */}
        <g
          style={{
            transform: `translateY(${bodyLiftY}px)`,
            transition: 'transform 160ms ease-out',
          }}
        >
          {/* Broad cozy tunic shoulders */}
          <path
            d="M 14 100 C 13 80, 25 69, 50 69 C 75 69, 87 80, 86 100 Z"
            fill={`url(#${ids.tunic})`}
            stroke="#160f0a"
            strokeWidth="0.6"
          />
          {/* Subtle shoulder highlights */}
          <path
            d="M 21 84 C 24 76, 31 72, 38 72"
            fill="none"
            stroke="#fff6e0"
            strokeWidth="1.2"
            opacity="0.16"
            strokeLinecap="round"
          />
          <path
            d="M 79 84 C 76 76, 69 72, 62 72"
            fill="none"
            stroke="#fff6e0"
            strokeWidth="1.0"
            opacity="0.12"
            strokeLinecap="round"
          />
          {/* Dwarf-specific collar/vest accents */}
          {dwarfId === 'doc' && (
            <path
              d="M 27 76 Q 50 86 73 76 C 72 82, 64 87, 50 87 C 36 87, 28 82, 27 76 Z"
              fill={`url(#${ids.beard})`}
              stroke="#9e9585"
              strokeWidth="0.45"
            />
          )}
          {dwarfId === 'happy' && (
            <g>
              <line x1="50" y1="74" x2="50" y2="100" stroke="#5e3e0c" strokeWidth="0.8" opacity="0.55" />
              <circle cx="50" cy="86" r="1.75" fill="#f5efe4" stroke="#856f4d" strokeWidth="0.4" />
              <circle cx="50" cy="94" r="1.75" fill="#f5efe4" stroke="#856f4d" strokeWidth="0.4" />
            </g>
          )}
          {dwarfId === 'sneezy' && (
            <path
              d="M 28 73 Q 50 84 72 73 L 71 81 Q 50 92 29 81 Z"
              fill="#a880ad"
              stroke="#3b2140"
              strokeWidth="0.55"
            />
          )}
          {dwarfId === 'sleepy' && (
            <path
              d="M 22 79 Q 50 91 78 79 L 79 88 Q 50 98 21 88 Z"
              fill="#55808f"
              stroke="#1f3840"
              strokeWidth="0.55"
            />
          )}
          {dwarfId === 'dopey' && (
            <path
              d="M 32 72 Q 50 83 68 72 L 66 79 Q 50 88 34 79 Z"
              fill="#355638"
              stroke="#1e3320"
              strokeWidth="0.45"
            />
          )}
          {/* Leather belt hint near bottom */}
          <path
            d="M 22 93 Q 50 97 78 93 L 78 99 Q 50 102 22 99 Z"
            fill="#2b1b12"
            opacity="0.72"
          />
          <rect x="46.2" y="93.2" width="7.6" height="5.2" rx="1" fill={`url(#${ids.gold})`} stroke="#2a190a" strokeWidth="0.45" />
        </g>

        {/* Expressive animated dwarf head */}
        <g
          style={{
            transformOrigin: '50px 70px',
            transform: `translateY(${headNodY}px) rotate(${headTilt}deg)`,
            transition: 'transform 110ms ease-out',
          }}
        >
          {/* Back hair tufts behind ears (for bearded dwarfs) */}
          {style.hasBeard && (
            <path
              d="M 24.5 44 C 21 50, 22 60, 29 63 L 71 63 C 78 60, 79 50, 75.5 44 Z"
              fill={`url(#${ids.beardDark})`}
            />
          )}

          {/* Ears — HUGE adorable flared ears for Dopey, cozy rounded ears for others */}
          {dwarfId === 'dopey' ? (
            <g>
              <ellipse cx="24.5" cy="49.5" rx="9.5" ry="6.6" transform="rotate(-18 24.5 49.5)" fill={`url(#${ids.skin})`} stroke="#a86d52" strokeWidth="0.55" />
              <ellipse cx="25.2" cy="49.8" rx="5.8" ry="3.8" transform="rotate(-18 25.2 49.8)" fill="#df9b88" opacity="0.55" />
              <ellipse cx="75.5" cy="49.5" rx="9.5" ry="6.6" transform="rotate(18 75.5 49.5)" fill={`url(#${ids.skin})`} stroke="#a86d52" strokeWidth="0.55" />
              <ellipse cx="74.8" cy="49.8" rx="5.8" ry="3.8" transform="rotate(18 74.8 49.8)" fill="#df9b88" opacity="0.55" />
            </g>
          ) : (
            <g>
              <ellipse cx="29.8" cy="48.5" rx="3.4" ry="4.4" fill={style.skinMid} stroke={style.skinDark} strokeWidth="0.45" />
              <ellipse cx="70.2" cy="48.5" rx="3.4" ry="4.4" fill={style.skinMid} stroke={style.skinDark} strokeWidth="0.45" />
            </g>
          )}

          {/* Sculpted warm round dwarf face */}
          <path
            d={
              dwarfId === 'happy'
                ? 'M 29.8 45.5 C 29.8 31.5, 38.2 26.5, 50 26.5 C 61.8 26.5, 70.2 31.5, 70.2 45.5 C 70.2 58.2, 62.6 66.2, 50 66.2 C 37.4 66.2, 29.8 58.2, 29.8 45.5 Z'
                : 'M 31.2 45.0 C 31.2 31.5, 39.2 26.5, 50 26.5 C 60.8 26.5, 68.8 31.5, 68.8 45.0 C 68.8 57.8, 61.8 66.0, 50 66.0 C 38.2 66.0, 31.2 57.8, 31.2 45.0 Z'
            }
            fill={`url(#${ids.skin})`}
          />
          {/* Left & right chiaroscuro face modeling */}
          <path
            d="M 31.2 45.0 C 31.2 57.8, 38.2 66.0, 49.0 66.0 L 49.0 26.5 C 38.8 26.7, 31.2 31.8, 31.2 45.0 Z"
            fill={`url(#${ids.skinShadeL})`}
          />
          <path
            d="M 68.8 45.0 C 68.8 57.8, 61.8 66.0, 51.0 66.0 L 51.0 26.5 C 61.2 26.7, 68.8 31.8, 68.8 45.0 Z"
            fill={`url(#${ids.skinShadeR})`}
          />

          {/* Soft rosy cheeks & forehead highlight */}
          <g filter={`url(#${ids.blur})`}>
            <ellipse cx="47.5" cy="35.0" rx="6.2" ry="2.6" fill="#fffaf3" opacity="0.34" />
            <ellipse cx="37.2" cy="51.2" rx="5.8" ry="3.7" fill={`url(#${ids.cheek})`} />
            <ellipse cx="62.8" cy="51.2" rx="5.8" ry="3.7" fill={`url(#${ids.cheek})`} />
          </g>

          {/* Dwarf-specific iconic hat/cap silhouette */}
          {dwarfId === 'doc' && (
            <g>
              {/* Scholarly domed burgundy beret */}
              <path
                d="M 25.0 34.5 C 24.0 18.5, 36.0 11.2, 50.5 11.8 C 65.5 12.2, 76.2 19.2, 75.0 34.5 C 65.5 31.0, 34.5 31.0, 25.0 34.5 Z"
                fill={`url(#${ids.hat})`}
                stroke="#351117"
                strokeWidth="0.6"
              />
              <path
                d="M 28.0 34.2 Q 50 28.5 72.0 34.2"
                fill="none"
                stroke="#4a161e"
                strokeWidth="3.6"
                strokeLinecap="round"
              />
            </g>
          )}
          {dwarfId === 'grumpy' && (
            <g>
              {/* Flat-creased sturdy dark maroon cap */}
              <path
                d="M 26.8 36.0 C 26.2 21.5, 33.0 13.0, 50.0 14.2 C 67.0 13.0, 73.8 21.5, 73.2 36.0 C 64.0 32.0, 36.0 32.0, 26.8 36.0 Z"
                fill={`url(#${ids.hat})`}
                stroke="#260c0a"
                strokeWidth="0.65"
              />
              <path d="M 35 19 Q 50 22 65 19" fill="none" stroke="#2d100d" strokeWidth="1.2" opacity="0.55" />
            </g>
          )}
          {dwarfId === 'happy' && (
            <g>
              {/* Jaunty amber-brown cap with fluffy white pom */}
              <path
                d="M 27.5 35.5 C 26.8 19.0, 38.0 11.5, 53.0 13.0 C 67.0 14.4, 75.0 21.5, 72.8 35.5 C 63.0 31.5, 37.0 31.5, 27.5 35.5 Z"
                fill={`url(#${ids.hat})`}
                stroke="#3d2709"
                strokeWidth="0.6"
              />
              <circle cx="67.5" cy="18.2" r="4.8" fill="#fcfaf5" stroke="#b5a998" strokeWidth="0.45" />
            </g>
          )}
          {dwarfId === 'bashful' && (
            <g>
              {/* Modest curved forest-green hood cap with tiny wildflower daisy */}
              <path
                d="M 26.5 36.0 C 27.0 18.0, 41.0 10.5, 52.5 13.0 C 63.5 15.5, 73.8 22.0, 73.5 36.0 C 64.0 31.8, 36.0 31.8, 26.5 36.0 Z"
                fill={`url(#${ids.hat})`}
                stroke="#1c2916"
                strokeWidth="0.6"
              />
              {/* Tiny white & gold daisy tucked into brim */}
              <g transform="translate(33.5, 31.2)">
                {[0, 60, 120, 180, 240, 300].map((deg) => (
                  <ellipse
                    key={deg}
                    cx="0"
                    cy="-2.1"
                    rx="1.15"
                    ry="1.8"
                    transform={`rotate(${deg})`}
                    fill="#fffaf0"
                    stroke="#c8b99c"
                    strokeWidth="0.22"
                  />
                ))}
                <circle cx="0" cy="0" r="1.45" fill="#f0b636" />
              </g>
            </g>
          )}
          {dwarfId === 'sleepy' && (
            <g>
              {/* Long drooping slate-teal nightcap + golden tassel */}
              <path
                d="M 27.5 35.8 C 28.0 18.5, 42.0 10.2, 57.5 13.5 C 72.5 16.8, 82.0 27.0, 81.5 39.5 C 76.5 34.0, 73.5 31.8, 72.5 35.8 C 63.0 31.6, 37.0 31.6, 27.5 35.8 Z"
                fill={`url(#${ids.hat})`}
                stroke="#102026"
                strokeWidth="0.6"
              />
              <circle cx="80.8" cy="40.2" r="2.7" fill="#e5be66" stroke="#7c5618" strokeWidth="0.4" />
            </g>
          )}
          {dwarfId === 'sneezy' && (
            <g>
              {/* Ruffled plum-violet cap */}
              <path
                d="M 27.0 35.5 C 27.0 17.5, 39.5 10.0, 50.5 11.2 C 62.5 12.2, 74.0 20.0, 73.0 35.5 C 63.5 31.8, 36.5 31.8, 27.0 35.5 Z"
                fill={`url(#${ids.hat})`}
                stroke="#231226"
                strokeWidth="0.6"
              />
            </g>
          )}
          {dwarfId === 'dopey' && (
            <g>
              {/* Giant floppy S-curved purple cap */}
              <path
                d="M 26.5 37.2 C 25.0 15.5, 39.5 7.5, 58.0 11.0 C 75.5 14.5, 84.5 23.0, 81.5 32.5 C 76.5 26.8, 73.2 27.5, 73.5 37.2 C 63.0 32.5, 37.0 32.5, 26.5 37.2 Z"
                fill={`url(#${ids.hat})`}
                stroke="#2f1c38"
                strokeWidth="0.65"
              />
            </g>
          )}
          {/* Soft dark shadow cast by hat brim onto forehead */}
          <path
            d="M 29.8 35.2 Q 50 31.0 70.2 35.2 L 70.2 38.4 Q 50 34.4 29.8 38.4 Z"
            fill="#2b1912"
            opacity="0.24"
          />

          {/* Distinct dwarf beard shapes (bob slightly while talking!) */}
          {style.hasBeard && (
            <g
              style={{
                transformOrigin: '50px 56px',
                transform: `translateY(${jawDropY * 0.55}px)`,
                transition: 'transform 90ms ease-out',
              }}
            >
              {dwarfId === 'doc' && (
                /* Scholarly neat twin-forked beard */
                <path
                  d="M 30.8 50.5 C 29.5 62.5, 36.2 76.5, 44.5 85.0 L 50.0 78.2 L 55.5 85.0 C 63.8 76.5, 70.5 62.5, 69.2 50.5 C 66.5 55.5, 58.5 56.5, 50.0 56.5 C 41.5 56.5, 33.5 55.5, 30.8 50.5 Z"
                  fill={`url(#${ids.beard})`}
                  stroke="#a49a89"
                  strokeWidth="0.55"
                />
              )}
              {dwarfId === 'grumpy' && (
                /* Massive jagged bushy beard */
                <path
                  d="M 27.5 48.0 C 24.0 60.0, 27.5 72.0, 34.0 76.0 L 38.0 82.0 L 44.5 80.5 L 50.0 88.5 L 55.5 80.5 L 62.0 82.0 L 66.0 76.0 C 72.5 72.0, 76.0 60.0, 72.5 48.0 C 67.5 54.0, 58.5 55.5, 50.0 55.5 C 41.5 55.5, 32.5 54.0, 27.5 48.0 Z"
                  fill={`url(#${ids.beard})`}
                  stroke="#8b8275"
                  strokeWidth="0.6"
                />
              )}
              {dwarfId === 'happy' && (
                /* Cloud-puff scalloped rounded beard */
                <path
                  d="M 29.5 51.0 C 27.2 59.5, 30.8 68.5, 38.2 71.5 C 39.2 77.8, 45.2 81.2, 50.0 81.2 C 54.8 81.2, 60.8 77.8, 61.8 71.5 C 69.2 68.5, 72.8 59.5, 70.5 51.0 C 65.5 56.0, 57.5 57.2, 50.0 57.2 C 42.5 57.2, 34.5 56.0, 29.5 51.0 Z"
                  fill={`url(#${ids.beard})`}
                  stroke="#b3a896"
                  strokeWidth="0.55"
                />
              )}
              {dwarfId === 'bashful' && (
                /* Soft billowing shy beard */
                <path
                  d="M 31.0 51.0 C 29.2 62.5, 34.0 76.5, 50.0 82.5 C 66.0 76.5, 70.8 62.5, 69.0 51.0 C 64.5 56.2, 57.2 57.0, 50.0 57.0 C 42.8 57.0, 35.5 56.2, 31.0 51.0 Z"
                  fill={`url(#${ids.beard})`}
                  stroke="#a49b8d"
                  strokeWidth="0.55"
                />
              )}
              {dwarfId === 'sleepy' && (
                /* Cozy tousled drooping beard */
                <path
                  d="M 30.2 50.5 C 28.0 63.0, 35.0 79.0, 50.0 84.5 C 65.0 79.0, 72.0 63.0, 69.8 50.5 C 65.0 55.8, 57.5 56.8, 50.0 56.8 C 42.5 56.8, 35.0 55.8, 30.2 50.5 Z"
                  fill={`url(#${ids.beard})`}
                  stroke="#948c7e"
                  strokeWidth="0.55"
                />
              )}
              {dwarfId === 'sneezy' && (
                /* Ruffled swept-back beard */
                <path
                  d="M 30.0 50.0 C 26.5 58.0, 30.0 67.0, 36.5 72.5 L 40.0 79.5 L 50.0 77.5 L 60.0 79.5 L 63.5 72.5 C 70.0 67.0, 73.5 58.0, 70.0 50.0 C 65.2 55.2, 57.5 56.4, 50.0 56.4 C 42.5 56.4, 34.8 55.2, 30.0 50.0 Z"
                  fill={`url(#${ids.beard})`}
                  stroke="#a49b8e"
                  strokeWidth="0.55"
                />
              )}
              {/* Soft sculpted beard crease highlights */}
              <path
                d="M 42.5 64.5 Q 43.0 71.5 45.5 76.5 M 57.5 64.5 Q 57.0 71.5 54.5 76.5"
                fill="none"
                stroke={style.beardDark}
                strokeWidth="0.7"
                strokeLinecap="round"
                opacity="0.55"
              />
            </g>
          )}

          {/* Expressive Talking Mouth */}
          <g>
            {mouthOpen ? (
              <g>
                <ellipse
                  cx="50"
                  cy={mouthCy + jawDropY * 0.28}
                  rx={mouthRx}
                  ry={mouthRy}
                  fill="#441016"
                  stroke="#7d322c"
                  strokeWidth="0.55"
                />
                {/* Upper teeth flash on eh / ah / ee */}
                {(shapeIdx === 1 || shapeIdx === 2 || shapeIdx === 4) && (
                  <path
                    d={`M ${50 - mouthRx * 0.72} ${mouthCy - mouthRy * 0.28} Q 50 ${mouthCy - mouthRy * 0.65} ${50 + mouthRx * 0.72} ${mouthCy - mouthRy * 0.28} Q 50 ${mouthCy + 0.3} ${50 - mouthRx * 0.72} ${mouthCy - mouthRy * 0.28} Z`}
                    fill="#fffaf2"
                    opacity="0.92"
                  />
                )}
                {/* Warm tongue */}
                <ellipse
                  cx="50"
                  cy={mouthCy + mouthRy * 0.48}
                  rx={Math.max(1.6, mouthRx * 0.56)}
                  ry={Math.max(0.85, mouthRy * 0.42)}
                  fill="#d45e66"
                />
              </g>
            ) : dwarfId === 'grumpy' ? (
              <path
                d="M 44.2 58.6 Q 50 56.2 55.8 58.6"
                fill="none"
                stroke="#6b2e26"
                strokeWidth="1.25"
                strokeLinecap="round"
              />
            ) : dwarfId === 'happy' || dwarfId === 'dopey' ? (
              <path
                d="M 43.2 56.8 Q 50 62.0 56.8 56.8"
                fill="none"
                stroke="#7a322c"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
            ) : dwarfId === 'sleepy' ? (
              <path
                d="M 46.2 57.6 Q 50 58.5 53.8 57.6"
                fill="none"
                stroke="#7a3d34"
                strokeWidth="1.0"
                strokeLinecap="round"
              />
            ) : (
              <path
                d="M 44.8 57.0 Q 50 60.2 55.2 57.0"
                fill="none"
                stroke="#7a3830"
                strokeWidth="1.1"
                strokeLinecap="round"
              />
            )}
          </g>

          {/* Expressive Mustache over top of mouth for bearded dwarfs */}
          {style.hasBeard && (
            <g
              style={{
                transformOrigin: '50px 54px',
                transform: `translateY(${mouthOpen ? -0.45 : 0}px)`,
                transition: 'transform 90ms ease-out',
              }}
            >
              {dwarfId === 'happy' ? (
                /* Curled joyful handlebar mustache */
                <>
                  <path
                    d="M 50 53.5 C 45.5 52.0, 39.2 54.0, 38.2 56.8 C 40.5 57.8, 45.5 56.5, 50 55.0 Z"
                    fill={`url(#${ids.beard})`}
                    stroke="#a39886"
                    strokeWidth="0.4"
                  />
                  <path
                    d="M 50 53.5 C 54.5 52.0, 60.8 54.0, 61.8 56.8 C 59.5 57.8, 54.5 56.5, 50 55.0 Z"
                    fill={`url(#${ids.beard})`}
                    stroke="#a39886"
                    strokeWidth="0.4"
                  />
                </>
              ) : (
                <>
                  <path
                    d="M 50 53.5 C 45.5 52.5, 41.2 54.2, 40.5 56.6 C 43.2 57.0, 47.0 56.2, 50 54.9 Z"
                    fill={`url(#${ids.beard})`}
                    stroke="#a09687"
                    strokeWidth="0.38"
                  />
                  <path
                    d="M 50 53.5 C 54.5 52.5, 58.8 54.2, 59.5 56.6 C 56.8 57.0, 53.0 56.2, 50 54.9 Z"
                    fill={`url(#${ids.beard})`}
                    stroke="#a09687"
                    strokeWidth="0.38"
                  />
                </>
              )}
            </g>
          )}

          {/* Expressive Eyes */}
          {blink ? (
            <g stroke="#2a1a12" strokeWidth="1.5" strokeLinecap="round" fill="none">
              <path d="M 38.2 44.4 Q 42.0 46.2 45.8 44.4" />
              <path d="M 54.2 44.4 Q 58.0 46.2 61.8 44.4" />
            </g>
          ) : dwarfId === 'happy' ? (
            /* Warm crinkled smiling eyes */
            <g stroke="#2a1a12" strokeWidth="1.55" strokeLinecap="round" fill="none">
              <path d="M 38.2 45.0 Q 42.0 41.2 45.8 45.0" />
              <path d="M 54.2 45.0 Q 58.0 41.2 61.8 45.0" />
            </g>
          ) : dwarfId === 'sleepy' ? (
            /* Heavy drooping half-closed sleepy eyelids */
            <g>
              <ellipse cx="42.0" cy="45.2" rx="3.5" ry="2.2" fill="#fbf7f0" stroke="#4f392c" strokeWidth="0.4" />
              <circle cx="42.0" cy="45.8" r="1.4" fill={style.eyeColor} />
              <circle cx="42.0" cy="45.9" r="0.7" fill="#140c08" />
              <path d="M 38.0 44.8 Q 42.0 43.2 46.0 44.8 L 46.0 42.6 L 38.0 42.6 Z" fill={style.skinMid} />
              <path d="M 38.2 44.9 Q 42.0 43.6 45.8 44.9" fill="none" stroke="#36241a" strokeWidth="1.15" strokeLinecap="round" />

              <ellipse cx="58.0" cy="45.2" rx="3.5" ry="2.2" fill="#fbf7f0" stroke="#4f392c" strokeWidth="0.4" />
              <circle cx="58.0" cy="45.8" r="1.4" fill={style.eyeColor} />
              <circle cx="58.0" cy="45.9" r="0.7" fill="#140c08" />
              <path d="M 54.0 44.8 Q 58.0 43.2 62.0 44.8 L 62.0 42.6 L 54.0 42.6 Z" fill={style.skinMid} />
              <path d="M 54.2 44.9 Q 58.0 43.6 61.8 44.9" fill="none" stroke="#36241a" strokeWidth="1.15" strokeLinecap="round" />
            </g>
          ) : (
            <g>
              {/* Left eye */}
              <ellipse
                cx="42.0"
                cy="44.2"
                rx={dwarfId === 'dopey' ? 4.1 : 3.5}
                ry={dwarfId === 'dopey' ? 4.3 : dwarfId === 'sneezy' ? 2.6 : 3.2}
                fill="#fffdf8"
                stroke="#4a3326"
                strokeWidth="0.45"
              />
              <circle
                cx={dwarfId === 'bashful' ? 43.1 : 42.0}
                cy="44.4"
                r={dwarfId === 'dopey' ? 2.15 : 1.85}
                fill={style.eyeColor}
              />
              <circle cx={dwarfId === 'bashful' ? 43.2 : 42.0} cy="44.4" r="0.95" fill="#110906" />
              <circle cx={dwarfId === 'bashful' ? 43.7 : 42.8} cy="43.5" r="0.62" fill="#ffffff" />

              {/* Right eye */}
              <ellipse
                cx="58.0"
                cy="44.2"
                rx={dwarfId === 'dopey' ? 4.1 : 3.5}
                ry={dwarfId === 'dopey' ? 4.3 : dwarfId === 'sneezy' ? 2.6 : 3.2}
                fill="#fffdf8"
                stroke="#4a3326"
                strokeWidth="0.45"
              />
              <circle
                cx={dwarfId === 'bashful' ? 59.1 : 58.0}
                cy="44.4"
                r={dwarfId === 'dopey' ? 2.15 : 1.85}
                fill={style.eyeColor}
              />
              <circle cx={dwarfId === 'bashful' ? 59.2 : 58.0} cy="44.4" r="0.95" fill="#110906" />
              <circle cx={dwarfId === 'bashful' ? 59.7 : 58.8} cy="43.5" r="0.62" fill="#ffffff" />
            </g>
          )}

          {/* Expressive Character Eyebrows */}
          <g transform={`translate(0, ${browLift})`}>
            {dwarfId === 'grumpy' ? (
              /* Iconic heavy furrowed V-shaped bushy brows */
              <>
                <path
                  d="M 35.4 37.8 L 46.8 41.8 L 46.0 44.2 L 34.8 40.6 Z"
                  fill="#dcd6ca"
                  stroke="#7d7468"
                  strokeWidth="0.45"
                />
                <path
                  d="M 64.6 37.8 L 53.2 41.8 L 54.0 44.2 L 65.2 40.6 Z"
                  fill="#dcd6ca"
                  stroke="#7d7468"
                  strokeWidth="0.45"
                />
              </>
            ) : dwarfId === 'dopey' ? (
              <g stroke="#7a5438" strokeWidth="1.25" strokeLinecap="round" fill="none">
                <path d="M 37.5 38.6 Q 41.8 36.2 45.8 38.4" />
                <path d="M 54.2 38.4 Q 58.2 36.2 62.5 38.6" />
              </g>
            ) : dwarfId === 'bashful' ? (
              <g stroke={style.beardLight} strokeWidth="2.0" strokeLinecap="round" fill="none">
                <path d="M 37.6 39.8 Q 42.0 37.8 45.8 39.6" />
                <path d="M 54.2 39.6 Q 58.0 37.8 62.4 39.8" />
              </g>
            ) : (
              <g stroke={style.beardLight} strokeWidth={dwarfId === 'doc' ? 2.5 : 2.3} strokeLinecap="round" fill="none">
                <path d={`M 36.6 ${dwarfId === 'sleepy' ? 40.5 : 39.2} Q 41.8 ${dwarfId === 'happy' ? 36.8 : 38.0} 46.2 ${dwarfId === 'sneezy' ? 40.2 : 39.4}`} />
                <path d={`M 53.8 ${dwarfId === 'sneezy' ? 40.2 : 39.4} Q 58.2 ${dwarfId === 'happy' ? 36.8 : 38.0} 63.4 ${dwarfId === 'sleepy' ? 40.5 : 39.2}`} />
              </g>
            )}
          </g>

          {/* Doc's iconic round golden spectacles */}
          {dwarfId === 'doc' && (
            <g>
              <circle cx="42.0" cy="44.5" r="5.6" fill={`url(#${ids.lens})`} stroke={`url(#${ids.gold})`} strokeWidth="1.25" />
              <circle cx="58.0" cy="44.5" r="5.6" fill={`url(#${ids.lens})`} stroke={`url(#${ids.gold})`} strokeWidth="1.25" />
              <path d="M 47.6 44.3 Q 50 42.6 52.4 44.3" fill="none" stroke={`url(#${ids.gold})`} strokeWidth="1.2" />
              <line x1="36.4" y1="44.5" x2="32.2" y2="45.8" stroke={`url(#${ids.gold})`} strokeWidth="0.95" />
              <line x1="63.6" y1="44.5" x2="67.8" y2="45.8" stroke={`url(#${ids.gold})`} strokeWidth="0.95" />
            </g>
          )}

          {/* Classic rounded bulbous fairy-tale dwarf nose (bright sniffly red for Sneezy!) */}
          <ellipse
            cx="50"
            cy={dwarfId === 'sneezy' ? 50.6 : 49.8}
            rx={dwarfId === 'grumpy' ? 5.6 : dwarfId === 'happy' ? 5.3 : dwarfId === 'dopey' ? 4.4 : 4.9}
            ry={dwarfId === 'sneezy' ? 4.4 : 3.9}
            fill={`url(#${ids.nose})`}
            stroke={dwarfId === 'sneezy' ? '#a62c2c' : style.skinDark}
            strokeWidth="0.45"
          />
          <ellipse
            cx="48.4"
            cy={dwarfId === 'sneezy' ? 49.2 : 48.5}
            rx="1.65"
            ry="1.05"
            fill={style.noseHighlight}
            opacity={dwarfId === 'sneezy' ? 0.85 : 0.65}
          />
        </g>

        {/* Soft vignette & cameo crystal sheen */}
        <circle cx="50" cy="50" r="44.1" fill={`url(#${ids.vig})`} />
        <path
          d="M 14 34 A 40 40 0 0 1 56 8 A 46 46 0 0 0 14 34 Z"
          fill={`url(#${ids.glass})`}
          opacity="0.65"
        />
      </g>

      {/* Matching Ornate Rotating Golden Cameo Ring */}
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
