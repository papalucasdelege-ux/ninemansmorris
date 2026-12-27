#!/usr/bin/env node
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { GoogleGenAI, Modality } from '@google/genai';

const ROOT = process.cwd();
const OUT_ROOT = path.join(ROOT, 'public', 'audio', 'snow-white');
const TMP_DIR = '/tmp/aoede_live_bake';
fs.mkdirSync(TMP_DIR, { recursive: true });

if (!process.env.GEMINI_API_KEY) {
  console.error('Missing GEMINI_API_KEY');
  process.exit(1);
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const MODEL = 'gemini-2.5-flash-native-audio-preview-12-2025';
const VOICE = 'Aoede';

const LANG_SYSTEM = {
  en: 'You are Snow White, a sweet, warm, graceful 18-year-old fairy-tale princess with a soft, luminous, smiling young soprano voice. Your ONLY job is to read aloud VERBATIM, word-for-word, the exact English phrase enclosed in quotes in each user message. Do NOT add greetings, replies, comments, extra words, or explanations. Speak warmly, gently, and naturally — never robotic.',
  de: 'Du bist Schneewittchen, eine liebe, süße, anmutige 18-jährige Märchenprinzessin mit einer sanften, hellen, lächelnden natürlichen Frauenstimme. Deine EINZIGE Aufgabe ist es, genau den deutschen Satz in Anführungszeichen wortwörtlich laut vorzulesen. Füge KEINE Kommentare, Antworten oder extra Wörter hinzu. Sprich warm, zart und natürlich.',
  fr: 'Tu es Blanche-Neige, une douce, tendre et gracieuse princesse de conte de fées de 18 ans, à la voix humaine lumineuse, veloutée et souriante. Ton UNIQUE rôle est de lire à voix haute MOT POUR MOT exactement la phrase française entre guillemets dans chaque message. N’ajoute AUCUN commentaire, aucune réponse, aucun mot en plus.',
};

const COORD_KEYS = [
  'a1', 'd1', 'g1', 'b2', 'd2', 'f2', 'c3', 'd3', 'e3',
  'a4', 'b4', 'c4', 'e4', 'f4', 'g4', 'c5', 'd5', 'e5',
  'b6', 'd6', 'f6', 'a7', 'd7', 'g7',
];

const COORD_TEXT = {
  en: (k) => `${k[0].toUpperCase()} ${k[1]}`,
  de: (k) => {
    const nums = { 1: 'eins', 2: 'zwei', 3: 'drei', 4: 'vier', 5: 'fünf', 6: 'sechs', 7: 'sieben' };
    return `${k[0].toUpperCase()} ${nums[k[1]]}`;
  },
  fr: (k) => {
    const nums = { 1: 'un', 2: 'deux', 3: 'trois', 4: 'quatre', 5: 'cinq', 6: 'six', 7: 'sept' };
    return `${k[0].toUpperCase()} ${nums[k[1]]}`;
  },
};

const CATALOG = {
  en: [
    // Fillers
    { key: 'filler_well', text: 'Well...' },
    { key: 'filler_eehm', text: 'Uhm...' },
    { key: 'filler_oooh', text: 'Oooh!' },
    { key: 'filler_hmm', text: 'Hmm...' },
    { key: 'filler_ahem', text: 'Ahem...' },
    // Dwarfs
    { key: 'dwarf_doc', text: 'Doc' },
    { key: 'dwarf_grumpy', text: 'Grumpy' },
    { key: 'dwarf_happy', text: 'Happy' },
    { key: 'dwarf_sleepy', text: 'Sleepy' },
    { key: 'dwarf_bashful', text: 'Bashful' },
    { key: 'dwarf_sneezy', text: 'Sneezy' },
    { key: 'dwarf_dopey', text: 'Dopey' },
    // Coordinates
    ...COORD_KEYS.map((k) => ({ key: `coord_${k}`, text: COORD_TEXT.en(k) })),
    // Welcomes
    { key: 'welcome_0', text: 'Hello! Welcome to our game, the Seven Dwarfs will gladly carry every piece for me.' },
    { key: 'welcome_1', text: 'Welcome to our quiet forest table. Place your first piece whenever you wish!' },
    { key: 'welcome_2', text: 'How lovely to have you here in the clearing! Shall we share a friendly game?' },
    // Thinking
    { key: 'thinking_0_pre', text: 'Let me whisper to' },
    { key: 'thinking_0_suf', text: 'we are weighing every wooden line.' },
    { key: 'thinking_1', text: 'Hmm, give me just a moment to consult the mirror of possibilities.' },
    { key: 'thinking_2', text: 'Oh, you make me think! Hold on while I find a clever spot.' },
    // Dynamic move pieces
    { key: 'place_0_mid', text: 'kindly carry this piece onto' },
    { key: 'place_1_pre', text: 'Steady hands' },
    { key: 'place_1_mid', text: 'set our piece neatly on' },
    { key: 'place_2_pre', text: 'Off you go' },
    { key: 'place_2_mid', text: 'looks lovely on' },
    { key: 'move_0_mid', text: 'give that piece a careful slide to' },
    { key: 'move_1_pre', text: 'Heave-ho' },
    { key: 'move_1_mid', text: 'guide our piece to' },
    { key: 'move_2_pre', text: 'Nicely pushed' },
    { key: 'move_2_mid', text: 'new paths open at' },
    { key: 'throw_0_pre', text: 'Only three pieces left! Throw it across to' },
    { key: 'throw_1_pre', text: 'Up and over the board! What a catch at' },
    { key: 'throw_2_pre', text: 'Watch the sky' },
    { key: 'throw_2_mid', text: 'soaring straight toward' },
    { key: 'mill_0_pre', text: 'Three in a row at' },
    { key: 'mill_0_mid', text: 'dance away' },
    { key: 'mill_1_pre', text: 'A royal mill at' },
    { key: 'mill_1_mid', text: 'which piece shall we borrow?' },
    { key: 'mill_2_pre', text: 'Oh, wonderful!' },
    { key: 'mill_2_mid', text: 'lined up three at' },
    { key: 'doubleMill_0_pre', text: 'A double mill at' },
    { key: 'doubleMill_0_mid', text: 'even Grumpy is grinning today!' },
    { key: 'doubleMill_1_pre', text: 'Marvelous' },
    { key: 'doubleMill_1_mid', text: 'two mills blooming at' },
    { key: 'doubleMill_2_pre', text: 'Two sparkling mills side by side at' },
    { key: 'capture_0_mid', text: 'gently tuck that piece into the shade from' },
    { key: 'capture_1_pre', text: 'Thank you' },
    { key: 'capture_1_mid', text: 'clearing' },
    { key: 'capture_1_suf', text: 'helps us stay ahead.' },
    { key: 'capture_2_pre', text: 'No hard feelings!' },
    { key: 'capture_2_mid', text: 'kindly whisk the piece away from' },
    // Reactions & Endings
    { key: 'playerMill_0', text: 'Oh! What a clever mill, even Doc is adjusting his spectacles!' },
    { key: 'playerMill_1', text: 'Bravo! Three pieces shining straight as pine trees.' },
    { key: 'playerMill_2', text: 'My goodness, you caught me napping! Lovely mill you made there.' },
    { key: 'playerCapture_0_pre', text: 'Oh dear!' },
    { key: 'playerCapture_0_suf', text: 'go comfort our captured friend by the board edge.' },
    { key: 'playerCapture_1', text: 'A fair capture indeed! I shall have to think even more carefully.' },
    { key: 'playerCapture_2', text: 'Ouch, well played! You have such sharp eyes across the wood.' },
    { key: 'flyingStart_0', text: 'Down to three pieces! Now the dwarfs get to throw them across the sky!' },
    { key: 'flyingStart_1', text: 'Only three left for us! Hold onto your hat, my pieces are ready to fly!' },
    { key: 'flyingStart_2', text: 'Things just got lively! With three pieces left, we can leap anywhere on the board!' },
    { key: 'win_0', text: 'Hurrah! The Seven Dwarfs cheer across the clearing. Thank you for a lovely match!' },
    { key: 'win_1', text: 'Oh, what a joyful victory! Come play with us again whenever you like!' },
    { key: 'win_2', text: 'We did it! The birds are singing and the dwarfs are dancing. Rematch soon?' },
    { key: 'lose_0', text: 'Well played! You outsmarted us fair and square. The dwarfs applaud you!' },
    { key: 'lose_1', text: 'Oh, congratulations! That was truly brilliant, even Grumpy tips his cap!' },
    { key: 'lose_2', text: 'You won! Thank you for such a warm game; I promise I will practice more!' },
    { key: 'draw_0', text: 'A peaceful tie! The dwarfs tip their caps to you!' },
    { key: 'draw_1', text: 'Neither side could outwit the other! Shall we pour some tea and call it even?' },
    { key: 'draw_2', text: 'A friendly draw in the forest! You matched every single move of ours.' },
  ],
  de: [
    // Fillers
    { key: 'filler_well', text: 'Nun...' },
    { key: 'filler_eehm', text: 'Ähm...' },
    { key: 'filler_oooh', text: 'Ohh!' },
    { key: 'filler_hmm', text: 'Hmm...' },
    { key: 'filler_ahem', text: 'Hm...' },
    // Dwarfs
    { key: 'dwarf_doc', text: 'Chef' },
    { key: 'dwarf_grumpy', text: 'Brummbär' },
    { key: 'dwarf_happy', text: 'Happy' },
    { key: 'dwarf_sleepy', text: 'Schlafmütz' },
    { key: 'dwarf_bashful', text: 'Pimpel' },
    { key: 'dwarf_sneezy', text: 'Hatschi' },
    { key: 'dwarf_dopey', text: 'Seppl' },
    // Coordinates
    ...COORD_KEYS.map((k) => ({ key: `coord_${k}`, text: COORD_TEXT.de(k) })),
    // Welcomes
    { key: 'welcome_0', text: 'Hallo! Die sieben Zwerge tragen jeden Stein für mich.' },
    { key: 'welcome_1', text: 'Willkommen an unserem Waldbrett. Setze deinen ersten Stein!' },
    { key: 'welcome_2', text: 'Wie schön, dass du auf unserer Lichtung bist! Lust auf eine freundliche Partie?' },
    // Thinking
    { key: 'thinking_0_pre', text: 'Ich flüstere kurz mit' },
    { key: 'thinking_0_suf', text: 'wir prüfen jede Holzlinie.' },
    { key: 'thinking_1', text: 'Einen Moment noch, ich befrage den Spiegel der Züge.' },
    { key: 'thinking_2', text: 'Oh, du machst es mir nicht leicht! Kurz überlegen.' },
    // Dynamic move pieces
    { key: 'place_0_mid', text: 'trag diesen Stein bitte behutsam nach' },
    { key: 'place_1_pre', text: 'Ruhige Hände' },
    { key: 'place_1_mid', text: 'setz unseren Stein genau auf' },
    { key: 'place_2_pre', text: 'Los geht es' },
    { key: 'place_2_mid', text: 'das passt wunderbar auf' },
    { key: 'move_0_mid', text: 'schiebe den Stein vorsichtig bis nach' },
    { key: 'move_1_pre', text: 'Hau-ruck' },
    { key: 'move_1_mid', text: 'begleite unseren Stein nach' },
    { key: 'move_2_pre', text: 'Schön geschoben' },
    { key: 'move_2_mid', text: 'neue Wege öffnen sich bei' },
    { key: 'throw_0_pre', text: 'Nur noch drei Steine! Wirf ihn bis nach' },
    { key: 'throw_1_pre', text: 'Hoch über das Brett! Was für ein Fang auf' },
    { key: 'throw_2_pre', text: 'Blick nach oben' },
    { key: 'throw_2_mid', text: 'unser Stein fliegt nach' },
    { key: 'mill_0_pre', text: 'Drei in einer Reihe bei' },
    { key: 'mill_0_mid', text: 'tanzt los' },
    { key: 'mill_1_pre', text: 'Eine Mühle auf' },
    { key: 'mill_1_mid', text: 'welchen Stein nehmen wir?' },
    { key: 'mill_2_pre', text: 'Wie wunderbar!' },
    { key: 'mill_2_mid', text: 'hat drei vereint bei' },
    { key: 'doubleMill_0_pre', text: 'Eine Zwickmühle auf' },
    { key: 'doubleMill_0_mid', text: 'sogar Brummbär lächelt heute!' },
    { key: 'doubleMill_1_pre', text: 'Wunderbar' },
    { key: 'doubleMill_1_mid', text: 'zwei Mühlen zugleich bei' },
    { key: 'doubleMill_2_pre', text: 'Gleich zwei Mühlen auf einmal bei' },
    { key: 'capture_0_mid', text: 'bring den Stein sanft zur Seite von' },
    { key: 'capture_1_pre', text: 'Danke' },
    { key: 'capture_1_mid', text: 'das Feld' },
    { key: 'capture_1_suf', text: 'ist wieder frei.' },
    { key: 'capture_2_pre', text: 'Nicht böse sein!' },
    { key: 'capture_2_mid', text: 'räum den Stein behutsam weg von' },
    // Reactions & Endings
    { key: 'playerMill_0', text: 'Oh! Eine kluge Mühle, selbst Chef richtet seine Brille!' },
    { key: 'playerMill_1', text: 'Bravo! Drei Steine gerade wie Tannen im Wald.' },
    { key: 'playerMill_2', text: 'Ach herrje, du hast mich überrascht! Wirklich eine schöne Mühle.' },
    { key: 'playerCapture_0_pre', text: 'Oh je!' },
    { key: 'playerCapture_0_suf', text: 'tröste unseren gefangenen Stein am Rand.' },
    { key: 'playerCapture_1', text: 'Ein fairer Schlag! Ich muss wohl noch genauer nachdenken.' },
    { key: 'playerCapture_2', text: 'Autsch, gut gesehen! Dir entgeht wirklich nichts auf dem Brett.' },
    { key: 'flyingStart_0', text: 'Nur noch drei Steine! Jetzt dürfen die Zwerge sie werfen!' },
    { key: 'flyingStart_1', text: 'Nur noch drei für uns! Halte deinen Hut fest, jetzt fliegen die Steine!' },
    { key: 'flyingStart_2', text: 'Jetzt wird es spannend! Mit drei Steinen dürfen wir überall hinspringen!' },
    { key: 'win_0', text: 'Hurra! Die sieben Zwerge jubeln. Danke für diese schöne Partie!' },
    { key: 'win_1', text: 'Was für ein fröhlicher Sieg! Spiel bald wieder mit uns auf der Lichtung!' },
    { key: 'win_2', text: 'Geschafft! Die Vögel singen und die Zwerge tanzen. Lust auf eine Revanche?' },
    { key: 'lose_0', text: 'Großartig gespielt! Die Zwerge klatschen voller Respekt.' },
    { key: 'lose_1', text: 'Herzlichen Glückwunsch! Sogar Brummbär zieht heute den Hut vor dir!' },
    { key: 'lose_2', text: 'Du hast gewonnen! Danke für die schöne Runde, ich übe noch ein bisschen!' },
    { key: 'draw_0', text: 'Ein friedliches Unentschieden! Die Zwerge ziehen ihre Mützen!' },
    { key: 'draw_1', text: 'Gleich stark! Wollen wir eine Tasse Tee trinken?' },
    { key: 'draw_2', text: 'Ein freundliches Remis im Wald! Du hast jeden Zug gekontert.' },
  ],
  fr: [
    // Fillers
    { key: 'filler_well', text: 'Eh bien...' },
    { key: 'filler_eehm', text: 'Euh...' },
    { key: 'filler_oooh', text: 'Oh!' },
    { key: 'filler_hmm', text: 'Hmm...' },
    { key: 'filler_ahem', text: 'Hum...' },
    // Dwarfs
    { key: 'dwarf_doc', text: 'Prof' },
    { key: 'dwarf_grumpy', text: 'Grincheux' },
    { key: 'dwarf_happy', text: 'Joyeux' },
    { key: 'dwarf_sleepy', text: 'Dormeur' },
    { key: 'dwarf_bashful', text: 'Timide' },
    { key: 'dwarf_sneezy', text: 'Atchoum' },
    { key: 'dwarf_dopey', text: 'Simplet' },
    // Coordinates
    ...COORD_KEYS.map((k) => ({ key: `coord_${k}`, text: COORD_TEXT.fr(k) })),
    // Welcomes
    { key: 'welcome_0', text: 'Bonjour ! Les sept nains déplacent chaque pion pour moi.' },
    { key: 'welcome_1', text: 'Bienvenue à notre table du bois. Posez votre premier pion !' },
    { key: 'welcome_2', text: 'Quelle joie de vous accueillir dans la clairière ! On fait une belle partie ?' },
    // Thinking
    { key: 'thinking_0_pre', text: 'Je chuchote avec' },
    { key: 'thinking_0_suf', text: 'nous observons chaque ligne.' },
    { key: 'thinking_1', text: 'Un instant, je consulte le miroir des possibilités.' },
    { key: 'thinking_2', text: 'Oh, vous me donnez du fil à retordre ! Laissez-moi chercher un joli coup.' },
    // Dynamic move pieces
    { key: 'place_0_mid', text: 'veux-tu bien porter ce pion jusqu’en' },
    { key: 'place_1_pre', text: 'Tout en douceur' },
    { key: 'place_1_mid', text: 'pose notre pion bien droit en' },
    { key: 'place_2_pre', text: 'En route' },
    { key: 'place_2_mid', text: 'cette case est parfaite en' },
    { key: 'move_0_mid', text: 'fais glisser ce pion prudemment vers' },
    { key: 'move_1_pre', text: 'Hisse-ho' },
    { key: 'move_1_mid', text: 'guide notre pion jusqu’en' },
    { key: 'move_2_pre', text: 'Bien poussé' },
    { key: 'move_2_mid', text: 'de beaux chemins s’ouvrent en' },
    { key: 'throw_0_pre', text: 'Plus que trois pions ! Lance-le jusqu’en' },
    { key: 'throw_1_pre', text: 'Par-dessus tout le plateau ! Quel rattrapage en' },
    { key: 'throw_2_pre', text: 'Regarde le ciel' },
    { key: 'throw_2_mid', text: 'notre pion s’envole tout droit vers' },
    { key: 'mill_0_pre', text: 'Trois alignés en' },
    { key: 'mill_0_mid', text: 'dansez maintenant' },
    { key: 'mill_1_pre', text: 'Un moulin en' },
    { key: 'mill_1_mid', text: 'quel pion allons-nous prendre ?' },
    { key: 'mill_2_pre', text: 'Oh merveille !' },
    { key: 'mill_2_mid', text: 'a aligné trois pions en' },
    { key: 'doubleMill_0_pre', text: 'Un double moulin en' },
    { key: 'doubleMill_0_mid', text: 'même Grincheux sourit !' },
    { key: 'doubleMill_1_pre', text: 'Merveilleux' },
    { key: 'doubleMill_1_mid', text: 'deux moulins éclosent en' },
    { key: 'doubleMill_2_pre', text: 'Deux jolis moulins d’un seul coup en' },
    { key: 'capture_0_mid', text: 'range délicatement ce pion pris en' },
    { key: 'capture_1_pre', text: 'Merci' },
    { key: 'capture_1_mid', text: 'la case' },
    { key: 'capture_1_suf', text: 'est dégagée.' },
    { key: 'capture_2_pre', text: 'Sans rancune !' },
    { key: 'capture_2_mid', text: 'mets doucement à l’abri ce pion de' },
    // Reactions & Endings
    { key: 'playerMill_0', text: 'Oh ! Quel joli moulin, même Prof ajuste ses lunettes !' },
    { key: 'playerMill_1', text: 'Bravo ! Trois pions bien alignés.' },
    { key: 'playerMill_2', text: 'Eh bien, vous m’avez surprise ! Voilà un moulin très malin.' },
    { key: 'playerCapture_0_pre', text: 'Oh mince !' },
    { key: 'playerCapture_0_suf', text: 'va consoler notre pion au bord du plateau.' },
    { key: 'playerCapture_1', text: 'Belle prise ! Il va falloir redoubler d’attention.' },
    { key: 'playerCapture_2', text: 'Aïe, bien joué ! Rien n’échappe à votre regard sur le bois.' },
    { key: 'flyingStart_0', text: 'Plus que trois pions ! Les nains peuvent désormais les lancer !' },
    { key: 'flyingStart_1', text: 'Plus que trois pour nous ! Tenez votre chapeau, nos pions prennent leur envol !' },
    { key: 'flyingStart_2', text: 'Cela devient passionnant ! Avec trois pions, nous pouvons bondir partout !' },
    { key: 'win_0', text: 'Hourra ! Les sept nains dansent de joie. Merci pour cette partie !' },
    { key: 'win_1', text: 'Oh, quelle belle victoire ! Revenez vite jouer avec nous dans les bois !' },
    { key: 'win_2', text: 'On a réussi ! Les oiseaux chantent et les nains fêtent. Une revanche ?' },
    { key: 'lose_0', text: 'Très bien joué ! Les sept nains vous applaudissent chaleureusement.' },
    { key: 'lose_1', text: 'Félicitations ! Même Grincheux soulève son bonnet devant vous !' },
    { key: 'lose_2', text: 'Vous avez gagné ! Merci pour ce doux moment, je vais m’entraîner !' },
    { key: 'draw_0', text: 'Égalité paisible ! Les nains soulèvent leurs bonnets en votre honneur !' },
    { key: 'draw_1', text: 'Match nul ! Si nous partagions un thé pour célébrer cette égalité ?' },
    { key: 'draw_2', text: 'Une belle nulle dans la forêt ! Vous avez répondu à chacun de nos coups.' },
  ],
};

function encodePcmToMp3(pcmBuf, outMp3Path) {
  const pcmPath = path.join(TMP_DIR, `tmp_${Math.random().toString(36).slice(2)}.pcm`);
  fs.writeFileSync(pcmPath, pcmBuf);
  try {
    // Trim leading/trailing silence gently and encode to compact crisp 24kHz mono 40kbps MP3
    const res = spawnSync(
      'ffmpeg',
      [
        '-y',
        '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', pcmPath,
        '-af', 'silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.04,areverse,silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.05,areverse,afade=t=in:st=0:d=0.008',
        '-c:a', 'libmp3lame',
        '-b:a', '40k',
        '-ar', '24000',
        '-ac', '1',
        outMp3Path,
      ],
      { encoding: 'utf8' }
    );
    if (res.status !== 0) {
      throw new Error(`ffmpeg failed: ${res.stderr?.slice(-200)}`);
    }
  } finally {
    try { fs.unlinkSync(pcmPath); } catch {}
  }
}

async function runSessionBatch(lang, slice, labelPrefix, totalCount) {
  const dir = path.join(OUT_ROOT, lang);
  let chunks = [];
  let turnResolve = null;
  let gotAudio = false;
  let saved = 0;

  const session = await ai.live.connect({
    model: MODEL,
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICE } } },
      systemInstruction: LANG_SYSTEM[lang],
    },
    callbacks: {
      onmessage: (m) => {
        const parts = m?.serverContent?.modelTurn?.parts || [];
        for (const p of parts) {
          if (p.inlineData?.data) {
            chunks.push(Buffer.from(p.inlineData.data, 'base64'));
            gotAudio = true;
          }
        }
        if (m?.serverContent?.turnComplete && turnResolve && gotAudio) {
          const fn = turnResolve;
          turnResolve = null;
          fn();
        }
      },
      onerror: (err) => {
        console.warn(`[${lang}] live err:`, String(err?.message || err).slice(0, 120));
        if (turnResolve) {
          const fn = turnResolve;
          turnResolve = null;
          fn();
        }
      },
      onclose: () => {
        if (turnResolve) {
          const fn = turnResolve;
          turnResolve = null;
          fn();
        }
      },
    },
  });

  const sayVerb =
    lang === 'de'
      ? 'Sprich bitte diese kurzen Worte warm und deutlich auf Deutsch aus:'
      : lang === 'fr'
        ? 'Prononce doucement et clairement ces quelques mots en français :'
        : 'Say these words aloud warmly and clearly:';

  for (let i = 0; i < slice.length; i++) {
    const item = slice[i];
    chunks = [];
    gotAudio = false;
    const donePromise = new Promise((resolve) => {
      turnResolve = resolve;
      setTimeout(() => {
        if (turnResolve === resolve) {
          turnResolve = null;
          resolve();
        }
      }, 12000);
    });
    const rawClean = item.text.replace(/\.{3}/g, '').trim();
    // Add a gentle pause comma inside 2-token coordinates so the native audio model always vocalizes them clearly
    const spokenText = item.key.startsWith('coord_')
      ? `${rawClean.replace(/\s+/, ' ')}.`
      : `${rawClean}${/[.!?]$/.test(rawClean) ? '' : '.'}`;
    try {
      session.sendClientContent({
        turns: [{ role: 'user', parts: [{ text: `${sayVerb} ${spokenText}` }] }],
        turnComplete: true,
      });
    } catch {
      break;
    }
    await donePromise;
    await new Promise((r) => setTimeout(r, 200));

    const pcm = Buffer.concat(chunks);
    if (pcm.length >= 2400) {
      const outMp3 = path.join(dir, `${item.key}.mp3`);
      encodePcmToMp3(pcm, outMp3);
      saved++;
      const kb = (fs.statSync(outMp3).size / 1024).toFixed(1);
      console.log(`  [${lang}] ${labelPrefix} ${i + 1}/${slice.length} (total ${totalCount}) ${item.key}.mp3 (${kb} KB)`);
    } else {
      console.warn(`  [${lang}] WARN short audio for ${item.key} (${pcm.length} B)`);
    }
  }

  try { session.close(); } catch {}
  return saved;
}

async function bakeLanguage(lang) {
  const dir = path.join(OUT_ROOT, lang);
  fs.mkdirSync(dir, { recursive: true });

  for (let pass = 1; pass <= 3; pass++) {
    const missing = CATALOG[lang].filter((item) => {
      const outPath = path.join(dir, `${item.key}.mp3`);
      return !fs.existsSync(outPath) || fs.statSync(outPath).size < 500;
    });
    if (missing.length === 0) {
      console.log(`[${lang}] COMPLETE — all ${CATALOG[lang].length} clips ready!`);
      return;
    }
    console.log(`[${lang}] pass ${pass}: baking ${missing.length}/${CATALOG[lang].length} clips...`);
    const SESSION_CHUNK = pass === 1 ? 6 : 2;
    for (let start = 0; start < missing.length; start += SESSION_CHUNK) {
      const slice = missing.slice(start, start + SESSION_CHUNK);
      try {
        await runSessionBatch(lang, slice, `p${pass}@${start}`, CATALOG[lang].length);
      } catch (err) {
        console.warn(`[${lang}] batch error:`, String(err?.message || err).slice(0, 120));
      }
      await new Promise((r) => setTimeout(r, 300));
    }
  }
}

async function main() {
  const onlyLang = process.argv[2];
  const langs = onlyLang && CATALOG[onlyLang] ? [onlyLang] : ['en', 'de', 'fr'];
  await Promise.all(langs.map((l) => bakeLanguage(l)));

  let totalFiles = 0;
  let totalBytes = 0;
  for (const lang of ['en', 'de', 'fr']) {
    const dir = path.join(OUT_ROOT, lang);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      if (f.endsWith('.mp3')) {
        totalFiles++;
        totalBytes += fs.statSync(path.join(dir, f)).size;
      }
    }
  }
  console.log(`\nALL DONE! ${totalFiles} Aoede MP3 files (${(totalBytes / 1024 / 1024).toFixed(2)} MB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
