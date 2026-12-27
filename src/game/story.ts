import type {
  DwarfId,
  Language,
  SnowWhiteMessage,
  SnowWhiteMessageKey,
  SnowWhiteMood,
} from './types.ts';

export const SNOW_WHITE_NAME: Record<Language, string> = {
  en: 'Snow White',
  de: 'Schneewittchen',
  fr: 'Blanche-Neige',
};

export const DWARF_NAMES: Record<Language, Record<DwarfId, string>> = {
  en: {
    doc: 'Doc',
    grumpy: 'Grumpy',
    happy: 'Happy',
    sleepy: 'Sleepy',
    bashful: 'Bashful',
    sneezy: 'Sneezy',
    dopey: 'Dopey',
  },
  de: {
    doc: 'Chef',
    grumpy: 'Brummbär',
    happy: 'Happy',
    sleepy: 'Schlafmütz',
    bashful: 'Pimpel',
    sneezy: 'Hatschi',
    dopey: 'Seppl',
  },
  fr: {
    doc: 'Prof',
    grumpy: 'Grincheux',
    happy: 'Joyeux',
    sleepy: 'Dormeur',
    bashful: 'Timide',
    sneezy: 'Atchoum',
    dopey: 'Simplet',
  },
};

export interface DwarfProfile {
  role: string;
  interest: string;
}

export const DWARF_PROFILES: Record<Language, Record<DwarfId, DwarfProfile>> = {
  en: {
    doc: {
      role: 'Leader & Strategist',
      interest: 'Reads by the cottage and advises Snow White on clever moves',
    },
    grumpy: {
      role: 'Mill Guard',
      interest: 'Watches the wooden lines closely; secretly soft-hearted',
    },
    happy: {
      role: 'Morale & Cheer',
      interest: 'Dances with joy, laughs loudly, and celebrates every mill',
    },
    sleepy: {
      role: 'Tea & Rest',
      interest: 'Sips warm forest tea and sneaks cozy naps between turns',
    },
    bashful: {
      role: 'Gentle Carrier',
      interest: 'Quietly tidies fallen leaves and places pieces with care',
    },
    sneezy: {
      role: 'Groundskeeper (Broom)',
      interest: 'Sweeps away molehills, leaves, and giant hiking boot prints',
    },
    dopey: {
      role: 'Acrobat & Helper',
      interest: 'Loves high hops, playful throws, and cheering by the board',
    },
  },
  de: {
    doc: {
      role: 'Anführer & Stratege',
      interest: 'Liest vor der Hütte und berät Schneewittchen bei klugen Zügen',
    },
    grumpy: {
      role: 'Mühlenwächter',
      interest: 'Prüft jede Holzlinie streng — im Herzen aber ganz sanft',
    },
    happy: {
      role: 'Gute Laune & Tanz',
      interest: 'Tanzt fröhlich und feiert jede Mühle mit großem Lachen',
    },
    sleepy: {
      role: 'Tee & Ruhepause',
      interest: 'Genießt warmen Waldtee und ein Nickerchen zwischen den Zügen',
    },
    bashful: {
      role: 'Behutsamer Helfer',
      interest: 'Räumt leise gefallene Blätter weg und setzt Steine ganz sanft',
    },
    sneezy: {
      role: 'Platzwart (Besen)',
      interest: 'Fegt Maulwurfshügel, Laub und riesige Stiefelabdrücke weg',
    },
    dopey: {
      role: 'Akrobat & Helfer',
      interest: 'Liebt weite Sprünge, lustige Würfe und das Anfeuern am Brett',
    },
  },
  fr: {
    doc: {
      role: 'Chef & Stratège',
      interest: 'Lit près de la chaumière et conseille Blanche-Neige',
    },
    grumpy: {
      role: 'Gardien des moulins',
      interest: 'Surveille les lignes de près, avec un cœur tout tendre',
    },
    happy: {
      role: 'Joie & Danse',
      interest: 'Danse de bonheur et célèbre chaque moulin en riant',
    },
    sleepy: {
      role: 'Thé & Sieste',
      interest: 'Sirote un thé de la forêt et sommeille entre les coups',
    },
    bashful: {
      role: 'Aide attentif',
      interest: 'Ramasse doucement les feuilles et pose les pions avec soin',
    },
    sneezy: {
      role: 'Jardinier (Balai)',
      interest: 'Balaie taupinières, feuilles et traces de botte géante',
    },
    dopey: {
      role: 'Acrobate & Aide',
      interest: 'Adore les grands bonds, les lancers joyeux et applaudir',
    },
  },
};

export const SNOW_WHITE_UI: Record<
  Language,
  {
    blackRole: string;
    whiteRole: string;
    openMessages: string;
    closeMessages: string;
    toggleDwarfs: string;
    emptyLog: string;
    latestLabel: string;
    historyLabel: string;
    movePrefix: (n: number) => string;
    moodLabel: Record<SnowWhiteMood, string>;
  }
> = {
  en: {
    blackRole: 'Plays Black · Seven Dwarfs',
    whiteRole: 'Plays White · Seven Dwarfs',
    openMessages: 'Open Snow White messages',
    closeMessages: 'Close messages',
    toggleDwarfs: 'Dwarfs',
    emptyLog: 'The Seven Dwarfs are ready beside the board.',
    latestLabel: 'Latest',
    historyLabel: 'Messages',
    movePrefix: (n) => `Move ${n}`,
    moodLabel: {
      welcome: 'Ready',
      thinking: 'Thinking',
      placing: 'Placing',
      moving: 'Moving',
      throwing: 'Throwing!',
      mill: 'Mill!',
      capture: 'Capture',
      surprised: 'Oh!',
      win: 'Victory',
      lose: 'Well played',
      draw: 'Draw',
    },
  },
  de: {
    blackRole: 'Spielt Schwarz · Sieben Zwerge',
    whiteRole: 'Spielt Weiß · Sieben Zwerge',
    openMessages: 'Schneewittchens Nachrichten öffnen',
    closeMessages: 'Nachrichten schließen',
    toggleDwarfs: 'Zwerge',
    emptyLog: 'Die sieben Zwerge stehen am Spielfeldrand bereit.',
    latestLabel: 'Aktuell',
    historyLabel: 'Nachrichten',
    movePrefix: (n) => `Zug ${n}`,
    moodLabel: {
      welcome: 'Bereit',
      thinking: 'Überlegt',
      placing: 'Setzt',
      moving: 'Zieht',
      throwing: 'Wurf!',
      mill: 'Mühle!',
      capture: 'Schlag',
      surprised: 'Oh!',
      win: 'Sieg',
      lose: 'Gut gespielt',
      draw: 'Remis',
    },
  },
  fr: {
    blackRole: 'Joue Noir · Sept Nains',
    whiteRole: 'Joue Blanc · Sept Nains',
    openMessages: 'Ouvrir les messages de Blanche-Neige',
    closeMessages: 'Fermer les messages',
    toggleDwarfs: 'Nains',
    emptyLog: 'Les sept nains attendent près du plateau.',
    latestLabel: 'Dernier',
    historyLabel: 'Messages',
    movePrefix: (n) => `Coup ${n}`,
    moodLabel: {
      welcome: 'Prête',
      thinking: 'Réfléchit',
      placing: 'Pose',
      moving: 'Déplace',
      throwing: 'Lancer !',
      mill: 'Moulin !',
      capture: 'Prise',
      surprised: 'Oh !',
      win: 'Victoire',
      lose: 'Bien joué',
      draw: 'Nulle',
    },
  },
};

type MsgBuilder = (dwarf: string, notation: string) => string;
type ThreeVariants = readonly [MsgBuilder, MsgBuilder, MsgBuilder];

const MESSAGE_TEMPLATES: Record<Language, Record<SnowWhiteMessageKey, ThreeVariants>> = {
  en: {
    welcome: [
      () => 'Hello! I shall play Black, and the Seven Dwarfs will gladly carry every piece for me.',
      () => 'Welcome to our quiet forest table. Place your first White piece whenever you wish!',
      () => 'How lovely to have you here in the clearing! Shall we share a friendly game?',
    ],
    thinking: [
      (d) => `Let me whisper to ${d}... we are weighing every wooden line.`,
      () => 'Hmm, give me just a moment to consult the mirror of possibilities.',
      () => 'Oh, you make me think! Hold on while I find a clever spot.',
    ],
    place: [
      (d, n) => `${d}, kindly carry this Black piece onto ${n}.`,
      (d, n) => `Steady hands, ${d}! Set our piece neatly on ${n}.`,
      (d, n) => `Off you go, ${d} — ${n} looks lovely for Black.`,
    ],
    move: [
      (d, n) => `${d}, give that piece a careful slide to ${n}.`,
      (d, n) => `Heave-ho, ${d}! Guide our Black piece to ${n}.`,
      (d, n) => `Nicely pushed, ${d}! ${n} opens new paths.`,
    ],
    throw: [
      (d, n) => `Only three pieces left! Ready... throw it across to ${n}, ${d}!`,
      (d, n) => `Up and over the board! What a catch at ${n}, ${d}!`,
      (d, n) => `Watch the sky, ${d}! Our piece is soaring straight toward ${n}!`,
    ],
    mill: [
      (d, n) => `Three in a row at ${n}! Dance away, ${d} and friends!`,
      (_, n) => `A royal Black mill at ${n}! Now, which White piece shall we borrow?`,
      (d, n) => `Oh, wonderful! ${d} lined up three at ${n} — your turn to watch closely!`,
    ],
    doubleMill: [
      (_, n) => `A double mill at ${n}! Even Grumpy is grinning today!`,
      (d, n) => `Marvelous, ${d}! Two mills blooming at ${n}!`,
      (_, n) => `Did you see that at ${n}? Two sparkling mills side by side!`,
    ],
    capture: [
      (d, n) => `${d}, gently tuck that White piece from ${n} into the shade.`,
      (d, n) => `Thank you, ${d} — clearing ${n} helps us stay ahead.`,
      (d, n) => `No hard feelings! ${d}, kindly whisk the piece at ${n} to safety.`,
    ],
    playerMill: [
      () => 'Oh! What a clever mill — even Doc is adjusting his spectacles!',
      () => 'Bravo! Three White pieces shining straight as pine trees.',
      () => 'My goodness, you caught me napping! Lovely mill you made there.',
    ],
    playerCapture: [
      (d) => `Oh dear! ${d}, go comfort our captured friend by the board edge.`,
      () => 'A fair capture indeed! I shall have to think even more carefully.',
      () => 'Ouch, well played! You have such sharp eyes across the wood.',
    ],
    flyingStart: [
      () => 'Down to three Black pieces — now the dwarfs get to throw them across the sky!',
      () => 'Only three left for us! Hold onto your hat — my pieces are ready to fly!',
      () => 'Things just got lively! With three pieces left, we can leap anywhere on the board!',
    ],
    win: [
      () => 'Hurrah! The Seven Dwarfs cheer across the clearing. Thank you for a lovely match!',
      () => 'Oh, what a joyful victory! Come play with us again whenever you like!',
      () => 'We did it! The birds are singing and the dwarfs are dancing — rematch soon?',
    ],
    lose: [
      () => 'Well played! You outsmarted us fair and square. The dwarfs applaud you!',
      () => 'Oh, congratulations! That was truly brilliant — even Grumpy tips his cap!',
      () => 'You won! Thank you for such a warm game; I promise I will practice more!',
    ],
    draw: [
      () => 'A peaceful tie between White and Black — the dwarfs tip their caps to you!',
      () => 'Neither side could outwit the other! Shall we pour some tea and call it even?',
      () => 'A friendly draw in the forest! You matched every single move of ours.',
    ],
  },
  de: {
    welcome: [
      () => 'Hallo! Ich spiele Schwarz, und die sieben Zwerge tragen jeden Stein für mich.',
      () => 'Willkommen an unserem Waldbrett. Setze deinen ersten weißen Stein!',
      () => 'Wie schön, dass du auf unserer Lichtung bist! Lust auf eine freundliche Partie?',
    ],
    thinking: [
      (d) => `Ich flüstere kurz mit ${d} ... wir prüfen jede Holzlinie.`,
      () => 'Einen Moment noch — ich befrage den Spiegel der Züge.',
      () => 'Oh, du machst es mir nicht leicht! Kurz überlegen, wo unser Stein hinpasst.',
    ],
    place: [
      (d, n) => `${d}, trag diesen schwarzen Stein bitte behutsam nach ${n}.`,
      (d, n) => `Ruhige Hände, ${d}! Setz unseren Stein genau auf ${n}.`,
      (d, n) => `Los geht’s, ${d} — ${n} passt wunderbar zu Schwarz.`,
    ],
    move: [
      (d, n) => `${d}, schiebe den Stein vorsichtig bis nach ${n}.`,
      (d, n) => `Hau-ruck, ${d}! Begleite unseren schwarzen Stein nach ${n}.`,
      (d, n) => `Schön geschoben, ${d}! ${n} eröffnet neue Wege.`,
    ],
    throw: [
      (d, n) => `Nur noch drei Steine! Auf die Plätze ... wirf ihn bis nach ${n}, ${d}!`,
      (d, n) => `Hoch über das Brett! Was für ein Fang auf ${n}, ${d}!`,
      (d, n) => `Blick nach oben, ${d}! Unser Stein fliegt im hohen Bogen nach ${n}!`,
    ],
    mill: [
      (d, n) => `Drei in einer Reihe bei ${n}! Tanzt los, ${d} und Freunde!`,
      (_, n) => `Eine schwarze Mühle auf ${n}! Welchen weißen Stein nehmen wir?`,
      (d, n) => `Wie wunderbar! ${d} hat drei bei ${n} vereint — gib gut acht!`,
    ],
    doubleMill: [
      (_, n) => `Eine Zwickmühle auf ${n}! Sogar Brummbär lächelt heute!`,
      (d, n) => `Wunderbar, ${d}! Zwei Mühlen zugleich bei ${n}!`,
      (_, n) => `Hast du das auf ${n} gesehen? Gleich zwei Mühlen auf einmal!`,
    ],
    capture: [
      (d, n) => `${d}, bring den weißen Stein von ${n} sanft zur Seite.`,
      (d, n) => `Danke, ${d} — ${n} ist wieder frei.`,
      (d, n) => `Nicht böse sein! ${d}, räum den Stein von ${n} behutsam weg.`,
    ],
    playerMill: [
      () => 'Oh! Eine kluge Mühle — selbst Chef richtet seine Brille!',
      () => 'Bravo! Drei weiße Steine gerade wie Tannen im Wald.',
      () => 'Ach herrje, du hast mich überrascht! Wirklich eine schöne Mühle.',
    ],
    playerCapture: [
      (d) => `Oh je! ${d}, tröste unseren gefangenen Stein am Rand.`,
      () => 'Ein fairer Schlag! Ich muss wohl noch genauer nachdenken.',
      () => 'Autsch, gut gesehen! Dir entgeht wirklich nichts auf dem Brett.',
    ],
    flyingStart: [
      () => 'Nur noch drei schwarze Steine — jetzt dürfen die Zwerge sie werfen!',
      () => 'Nur noch drei für uns! Halte deinen Hut fest — jetzt fliegen die Steine!',
      () => 'Jetzt wird es spannend! Mit drei Steinen dürfen wir überall hinspringen!',
    ],
    win: [
      () => 'Hurra! Die sieben Zwerge jubeln. Danke für diese schöne Partie!',
      () => 'Was für ein fröhlicher Sieg! Spiel bald wieder mit uns auf der Lichtung!',
      () => 'Geschafft! Die Vögel singen und die Zwerge tanzen — Lust auf eine Revanche?',
    ],
    lose: [
      () => 'Großartig gespielt! Die Zwerge klatschen voller Respekt.',
      () => 'Herzlichen Glückwunsch! Sogar Brummbär zieht heute den Hut vor dir!',
      () => 'Du hast gewonnen! Danke für die schöne Runde — ich übe noch ein bisschen!',
    ],
    draw: [
      () => 'Ein friedliches Unentschieden — die Zwerge ziehen ihre Mützen!',
      () => 'Gleich stark! Wollen wir eine Tasse Tee trinken und Frieden schließen?',
      () => 'Ein freundliches Remis im Wald! Du hast jeden Zug gekontert.',
    ],
  },
  fr: {
    welcome: [
      () => 'Bonjour ! Je joue Noir, et les sept nains déplacent chaque pion pour moi.',
      () => 'Bienvenue à notre table du bois. Posez votre premier pion blanc !',
      () => 'Quelle joie de vous accueillir dans la clairière ! On fait une belle partie ?',
    ],
    thinking: [
      (d) => `Je chuchote avec ${d}... nous observons chaque ligne.`,
      () => 'Un instant, je consulte le miroir des possibilités.',
      () => 'Oh, vous me donnez du fil à retordre ! Laissez-moi chercher un joli coup.',
    ],
    place: [
      (d, n) => `${d}, veux-tu bien porter ce pion noir jusqu’en ${n} ?`,
      (d, n) => `Tout en douceur, ${d} ! Pose notre pion bien droit en ${n}.`,
      (d, n) => `En route, ${d} — la case ${n} est parfaite pour Noir.`,
    ],
    move: [
      (d, n) => `${d}, fais glisser ce pion prudemment vers ${n}.`,
      (d, n) => `Hisse-ho, ${d} ! Guide notre pion noir jusqu’en ${n}.`,
      (d, n) => `Bien poussé, ${d} ! ${n} ouvre de beaux chemins.`,
    ],
    throw: [
      (d, n) => `Plus que trois pions ! Attention... lance-le jusqu’en ${n}, ${d} !`,
      (d, n) => `Par-dessus tout le plateau ! Quel rattrapage en ${n}, ${d} !`,
      (d, n) => `Regarde le ciel, ${d} ! Notre pion s’envole tout droit vers ${n} !`,
    ],
    mill: [
      (d, n) => `Trois alignés en ${n} ! Dansez, ${d} et vos amis !`,
      (_, n) => `Un moulin noir en ${n} ! Quel pion blanc allons-nous prendre ?`,
      (d, n) => `Oh merveille ! ${d} a aligné trois pions en ${n} — ouvrez l’œil !`,
    ],
    doubleMill: [
      (_, n) => `Un double moulin en ${n} ! Même Grincheux sourit !`,
      (d, n) => `Merveilleux, ${d} ! Deux moulins éclosent en ${n} !`,
      (_, n) => `Avez-vous vu cela en ${n} ? Deux jolis moulins d’un seul coup !`,
    ],
    capture: [
      (d, n) => `${d}, range délicatement ce pion blanc pris en ${n}.`,
      (d, n) => `Merci, ${d} — la case ${n} est dégagée.`,
      (d, n) => `Sans rancune ! ${d}, mets ce pion de ${n} doucement à l’abri.`,
    ],
    playerMill: [
      () => 'Oh ! Quel joli moulin — même Prof ajuste ses lunettes !',
      () => 'Bravo ! Trois pions blancs bien alignés.',
      () => 'Eh bien, vous m’avez surprise ! Voilà un moulin très malin.',
    ],
    playerCapture: [
      (d) => `Oh mince ! ${d}, va consoler notre pion au bord du plateau.`,
      () => 'Belle prise ! Il va falloir redoubler d’attention.',
      () => 'Aïe, bien joué ! Rien n’échappe à votre regard sur le bois.',
    ],
    flyingStart: [
      () => 'Plus que trois pions noirs — les nains peuvent désormais les lancer !',
      () => 'Plus que trois pour nous ! Tenez votre chapeau, nos pions prennent leur envol !',
      () => 'Cela devient passionnant ! Avec trois pions, nous pouvons bondir partout !',
    ],
    win: [
      () => 'Hourra ! Les sept nains dansent de joie. Merci pour cette partie !',
      () => 'Oh, quelle belle victoire ! Revenez vite jouer avec nous dans les bois !',
      () => 'On a réussi ! Les oiseaux chantent et les nains fêtent — une revanche ?',
    ],
    lose: [
      () => 'Très bien joué ! Les sept nains vous applaudissent chaleureusement.',
      () => 'Félicitations ! Même Grincheux soulève son bonnet devant vous !',
      () => 'Vous avez gagné ! Merci pour ce doux moment, je vais m’entraîner !',
    ],
    draw: [
      () => 'Égalité paisible — les nains soulèvent leurs bonnets en votre honneur !',
      () => 'Match nul ! Si nous partagions un thé pour célébrer cette égalité ?',
      () => 'Une belle nulle dans la forêt ! Vous avez répondu à chacun de nos coups.',
    ],
  },
};

type ThreeStrings = readonly [string, string, string];

type HolidayKey =
  | 'newYear'
  | 'epiphany'
  | 'valentine'
  | 'aprilFools'
  | 'easter'
  | 'mayDay'
  | 'halloween'
  | 'stNicholas'
  | 'christmas'
  | 'newYearsEve';

type SeasonKey = 'spring' | 'summer' | 'autumn' | 'winter';
type DayPartKey = 'morning' | 'afternoon' | 'evening' | 'night';
type WeekMoodKey = 'monday' | 'friday' | 'weekend' | 'midweek';

/** Anonymous Gregorian Easter Sunday (month 1..12, day 1..31) for any year. */
function getEasterSunday(year: number): { month: number; day: number } {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { month, day };
}

function detectHoliday(now: Date): HolidayKey | null {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const day = now.getDate();

  if (month === 1 && day === 1) return 'newYear';
  if (month === 1 && day === 6) return 'epiphany';
  if (month === 2 && day === 14) return 'valentine';
  if (month === 4 && day === 1) return 'aprilFools';
  if (month === 5 && day === 1) return 'mayDay';
  if (month === 10 && day === 31) return 'halloween';
  if (month === 12 && day === 6) return 'stNicholas';
  if (month === 12 && day >= 24 && day <= 26) return 'christmas';
  if (month === 12 && day === 31) return 'newYearsEve';

  const easter = getEasterSunday(year);
  const easterDate = new Date(year, easter.month - 1, easter.day);
  const todayMid = new Date(year, now.getMonth(), day);
  const diffDays = Math.round((todayMid.getTime() - easterDate.getTime()) / 86_400_000);
  if (diffDays === 0 || diffDays === 1) return 'easter';

  return null;
}

function getSeason(now: Date): SeasonKey {
  const month = now.getMonth() + 1;
  const day = now.getDate();
  if ((month === 3 && day >= 20) || month === 4 || month === 5 || (month === 6 && day < 21)) {
    return 'spring';
  }
  if ((month === 6 && day >= 21) || month === 7 || month === 8 || (month === 9 && day < 22)) {
    return 'summer';
  }
  if ((month === 9 && day >= 22) || month === 10 || month === 11 || (month === 12 && day < 21)) {
    return 'autumn';
  }
  return 'winter';
}

function getDayPart(now: Date): DayPartKey {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  if (hour >= 18 && hour < 22) return 'evening';
  return 'night';
}

function getWeekMood(now: Date): WeekMoodKey {
  const dow = now.getDay();
  if (dow === 0 || dow === 6) return 'weekend';
  if (dow === 1) return 'monday';
  if (dow === 5) return 'friday';
  return 'midweek';
}

const HOLIDAY_WELCOMES: Record<Language, Record<HolidayKey, ThreeStrings>> = {
  en: {
    newYear: [
      'Happy New Year! The dwarfs toasted with warm cider — shall we begin the year with a match?',
      'A sparkling New Year to you! May every line on our board bring good fortune.',
      'Happy New Year from the clearing! Ready for our very first game together?',
    ],
    epiphany: [
      'Happy Three Kings Day! The cottage smells of sweet cake — fancy a cozy game?',
      'A bright Epiphany to you! Even Doc wears a golden paper crown today.',
      'Welcome on this festive January day! Place your first White piece to begin.',
    ],
    valentine: [
      'Happy Valentine’s Day! The dwarfs braided little red ribbons by the board for you.',
      'Sending you woodland warmth on Valentine’s Day! Shall we play a sweet game?',
      'What a lovely Valentine’s Day for a friendly match between White and Black!',
    ],
    aprilFools: [
      'Happy April Fools’ Day! I promise the dwarfs will not hide your pieces — probably!',
      'Watch out, it is April first! Dopey wanted to play with pinecones instead of stones.',
      'Welcome on April Fools’ Day! Ready for a clever game full of surprises?',
    ],
    easter: [
      'Happy Easter! The bunnies hopped right past the table — shall we play among the blooms?',
      'A joyful Easter to you! The dwarfs painted wooden eggs before setting up our board.',
      'Happy Easter from our sunny clearing! Place your first piece whenever you wish.',
    ],
    mayDay: [
      'Happy May Day! The forest is bursting with fresh blossoms — let us play a joyful round!',
      'Welcome on this lovely first of May! We tucked lily-of-the-valley beside the board.',
      'A bright May Day greeting to you! Ready to move the first White piece?',
    ],
    halloween: [
      'Happy Halloween! Our carved pumpkins are glowing beside the cottage — brave enough to play?',
      'Ooh, a spooky Halloween evening in the woods! Do not worry, only friendly dwarfs live here.',
      'Trick or treat! How about a charming game of Nine Men’s Morris instead?',
    ],
    stNicholas: [
      'Happy St. Nicholas Day! The dwarfs left nuts and gingerbread near the fireplace.',
      'Welcome on December sixth! Come warm your hands and enjoy a merry match.',
      'A cheerful St. Nicholas Day to you! Place your White piece whenever you are ready.',
    ],
    christmas: [
      'Merry Christmas! Pine needles, candlelight, and a cozy game with the Seven Dwarfs.',
      'A very Merry Christmas to you! The clearing feels extra peaceful beneath the winter sky.',
      'Warm Christmas wishes from our cottage! Shall we share a joyful holiday match?',
    ],
    newYearsEve: [
      'Happy New Year’s Eve! One last lively match before the midnight bells ring!',
      'Welcome on the final day of the year! Let us make this game one to remember.',
      'New Year’s Eve greetings! The dwarfs promised to stay awake until the last move.',
    ],
  },
  de: {
    newYear: [
      'Frohes neues Jahr! Die Zwerge haben mit warmem Apfelsaft angestoßen — spielen wir?',
      'Ein glückliches neues Jahr! Möge jeder Zug auf unserem Brett Glück bringen.',
      'Neujahrsgrüße von unserer Lichtung! Bereit für die erste gemeinsame Partie?',
    ],
    epiphany: [
      'Schönen Dreikönigstag! In der Hütte duftet es nach Kuchen — Lust auf eine Runde?',
      'Frohen Dreikönigstag! Selbst Chef trägt heute eine kleine goldene Krone.',
      'Willkommen an diesem festlichen Januartag! Setze deinen ersten weißen Stein.',
    ],
    valentine: [
      'Alles Liebe zum Valentinstag! Die Zwerge haben rote Bänder um das Brett gebunden.',
      'Herzliche Valentinstagsgrüße aus dem Wald! Lust auf eine freundliche Partie?',
      'Was für ein schöner Valentinstag für ein fröhliches Spiel zwischen Weiß und Schwarz!',
    ],
    aprilFools: [
      'Schönen ersten April! Ich verspreche, die Zwerge verstecken keinen Stein — fast!',
      'Vorsicht, heute ist der erste April! Seppl wollte Tannenzapfen statt Steine nutzen.',
      'April, April! Bereit für eine kluge Partie voller Überraschungen?',
    ],
    easter: [
      'Frohe Ostern! Die Häschen sind gerade am Brett vorbeigehoppelt — spielen wir los?',
      'Schöne Ostertage! Die Zwerge haben bunte Holzeier bemalt, bevor es losging.',
      'Ostergrüße von unserer Frühlingslichtung! Setze gern deinen ersten Stein.',
    ],
    mayDay: [
      'Schönen ersten Mai! Der Wald steht voller Blüten — lass uns eine fröhliche Runde spielen!',
      'Willkommen zum Maifeiertag! Neben dem Brett stehen frische Maiglöckchen.',
      'Herzliche Maigrüße! Bereit für deinen ersten weißen Zug?',
    ],
    halloween: [
      'Fröhliches Halloween! Unsere Kürbisse leuchten vor der Hütte — traust du dich an das Brett?',
      'Hui, ein schaurig-schöner Halloween-Abend im Wald! Hier sind aber nur liebe Zwerge.',
      'Süßes oder Saures! Wie wäre es stattdessen mit einer gemütlichen Partie Mühle?',
    ],
    stNicholas: [
      'Schönen Nikolaustag! Die Zwerge haben Nüsse und Lebkuchen am Kamin bereitgestellt.',
      'Willkommen am sechsten Dezember! Wärm dir die Hände und lass uns spielen.',
      'Herzliche Nikolausgrüße! Setze deinen ersten weißen Stein, sobald du bereit bist.',
    ],
    christmas: [
      'Frohe Weihnachten! Tannenduft, Kerzenschein und eine gemütliche Partie mit den Zwergen.',
      'Ganz herzliche Weihnachtsgrüße! Unsere Lichtung ist heute besonders friedlich.',
      'Fröhliche Weihnachten aus der Hütte! Lust auf eine festliche Runde Mühle?',
    ],
    newYearsEve: [
      'Einen guten Rutsch! Noch eine muntere Partie, bevor das neue Jahr beginnt!',
      'Willkommen am letzten Tag des Jahres! Machen wir dieses Spiel unvergesslich.',
      'Silvestergrüße aus dem Wald! Schlafmütz will heute bis Mitternacht wach bleiben.',
    ],
  },
  fr: {
    newYear: [
      'Bonne année ! Les nains ont trinqué au cidre chaud — on commence l’année en jouant ?',
      'Meilleurs vœux ! Que chaque ligne du plateau vous porte bonheur cette année.',
      'Belle et heureuse année depuis la clairière ! Prêt pour notre première partie ?',
    ],
    epiphany: [
      'Bonne Épiphanie ! La chaumière sent bon la galette — une petite partie chaleureuse ?',
      'Joyeuse fête des Rois ! Même Prof porte une petite couronne dorée aujourd’hui.',
      'Bienvenue en cette fête de janvier ! Posez votre premier pion blanc pour commencer.',
    ],
    valentine: [
      'Joyeuse Saint-Valentin ! Les nains ont noué de petits rubans rouges près du plateau.',
      'Douces pensées de la forêt pour la Saint-Valentin ! On joue une jolie partie ?',
      'Quel charmant jour de la Saint-Valentin pour un match amical entre Blanc et Noir !',
    ],
    aprilFools: [
      'Joyeux premier avril ! Promis, les nains ne cacheront pas vos pions… enfin presque !',
      'Attention au poisson d’avril ! Simplet voulait jouer avec des pommes de pin.',
      'Bienvenue le premier avril ! Prêt pour une partie malicieuse pleine de surprises ?',
    ],
    easter: [
      'Joyeuses Pâques ! Les lapins viennent de sautiller près de la table — on joue ?',
      'Belles fêtes de Pâques ! Les nains ont peint des œufs en bois avant de vous accueillir.',
      'Joyeuses Pâques dans la clairière fleurie ! Posez votre premier pion quand vous voulez.',
    ],
    mayDay: [
      'Joyeux premier mai ! Un brin de muguet porte-bonheur vous attend au bord du plateau.',
      'Bienvenue en ce doux premier mai ! La forêt s’éveille en fleurs pour notre partie.',
      'Belles salutations de mai ! Prêt à poser le tout premier pion blanc ?',
    ],
    halloween: [
      'Joyeux Halloween ! Nos citrouilles brillent près de la chaumière — oserez-vous jouer ?',
      'Ouh, quelle drôle de soirée d’Halloween ! Rassurez-vous, seuls de gentils nains vivent ici.',
      'Un bonbon ou un sort ! Et si nous jouions plutôt au jeu du moulin ?',
    ],
    stNicholas: [
      'Joyeuse Saint-Nicolas ! Les nains ont laissé des noix et du pain d’épices près du feu.',
      'Bienvenue le six décembre ! Réchauffez-vous les mains et partageons une partie.',
      'Douce fête de la Saint-Nicolas ! Posez votre pion blanc dès que vous êtes prêt.',
    ],
    christmas: [
      'Joyeux Noël ! Parfum de sapin, chandelles douces et une partie avec les sept nains.',
      'Très joyeux Noël à vous ! Notre clairière est si paisible en cette fête d’hiver.',
      'Chaleureux vœux de Noël depuis la chaumière ! On partage une belle partie festive ?',
    ],
    newYearsEve: [
      'Joyeux réveillon ! Une dernière partie animée avant que sonnent les douze coups !',
      'Bienvenue au dernier jour de l’année ! Rendons cette partie inoubliable.',
      'Belles fêtes de fin d’année ! Dormeur a promis de rester éveillé jusqu’au dernier coup.',
    ],
  },
};

const SEASON_WELCOMES: Record<Language, Record<SeasonKey, ThreeStrings>> = {
  en: {
    spring: [
      'Happy spring! Fresh blossoms are drifting past the board — shall we begin?',
      'The woodland smells of spring rain and clover! Place your first White piece.',
      'Springtime in the clearing wakes up even Sleepy! Ready for a cheerful game?',
    ],
    summer: [
      'What a golden summer day in the woods! Let us play in the cool shade of the oaks.',
      'Summer birds are singing above our table! Ready to place your first piece?',
      'Welcome under the warm summer canopy! Shall we share a lively match?',
    ],
    autumn: [
      'Amber leaves are fluttering across our clearing! A wonderful autumn day for a game.',
      'Welcome this crisp autumn day! Nothing beats wood pieces and rustling trees.',
      'Autumn paints the forest gold today — place your first White piece whenever you wish!',
    ],
    winter: [
      'The winter air is crisp and cozy today! Come sit by our table for a warm game.',
      'Happy winter from the clearing! Even the pine trees are listening closely to our moves.',
      'What a peaceful winter day for Nine Men’s Morris! Shall White go first?',
    ],
  },
  de: {
    spring: [
      'Schönen Frühling! Frische Blüten tanzen am Brett vorbei — fangen wir an?',
      'Der Wald duftet nach Frühlingsregen und Klee! Setze deinen ersten weißen Stein.',
      'Der Frühling weckt selbst Schlafmütz auf! Bereit für eine fröhliche Partie?',
    ],
    summer: [
      'Was für ein goldener Sommertag im Wald! Spielen wir im kühlen Schatten der Eichen.',
      'Die Sommervögel singen über unserem Tisch! Bereit für deinen ersten Zug?',
      'Willkommen unter dem warmen Sommerdach! Lust auf eine lebendige Runde?',
    ],
    autumn: [
      'Bunte Herbstblätter segeln über die Lichtung! Ein herrlicher Tag für Mühle.',
      'Willkommen an diesem klaren Herbsttag! Holzsteine und raschelnde Bäume passen perfekt.',
      'Der Herbst färbt den Wald golden — setze deinen ersten weißen Stein!',
    ],
    winter: [
      'Die Winterluft ist klar und gemütlich! Komm an unser Brett für eine warme Partie.',
      'Liebe Wintergrüße von der Lichtung! Selbst die Tannen schauen heute gespannt zu.',
      'Ein friedlicher Wintertag für eine Runde Mühle! Darf Weiß beginnen?',
    ],
  },
  fr: {
    spring: [
      'Joyeux printemps ! Les fleurs nouvelles flottent près du plateau — on commence ?',
      'La forêt sent la pluie de printemps et le trèfle ! Posez votre premier pion blanc.',
      'Le printemps réveille même Dormeur ! Prêt pour une partie joyeuse ?',
    ],
    summer: [
      'Quelle belle journée d’été dans les bois ! Jouons à l’ombre fraîche des chênes.',
      'Les oiseaux d’été chantent au-dessus de la table ! Prêt pour votre premier coup ?',
      'Bienvenue sous la douce lumière d’été ! On partage une partie animée ?',
    ],
    autumn: [
      'Les feuilles dorées tourbillonnent dans la clairière ! Un bel automne pour jouer.',
      'Bienvenue en ce doux jour d’automne ! Le bois du plateau s’accorde si bien à la saison.',
      'L’automne peint la forêt d’or aujourd’hui — posez votre premier pion blanc !',
    ],
    winter: [
      'L’air d’hiver est vif et chaleureux près de la chaumière ! Jouons une douce partie.',
      'Douces salutations d’hiver depuis la clairière ! Même les sapins observent nos coups.',
      'Quelle paisible journée d’hiver pour le jeu du moulin ! À Blanc de commencer ?',
    ],
  },
};

const DAY_PART_WELCOMES: Record<Language, Record<DayPartKey, ThreeStrings>> = {
  en: {
    morning: [
      'Good morning! The dew is still sparkling on the ferns — ready for an early game?',
      'Good morning from our forest cottage! The dwarfs just finished breakfast and are eager.',
      'What a bright morning to think ahead! Place your first White piece whenever you wish.',
    ],
    afternoon: [
      'Good afternoon! Take a gentle break in the clearing and play a round with us.',
      'Good afternoon! Sunbeams are dancing right across the board — shall we begin?',
      'A lovely afternoon to share a friendly match between White and Black!',
    ],
    evening: [
      'Good evening! Fireflies are waking up along the mossy edge of our table.',
      'Good evening from the clearing! A calm game is the nicest way to unwind.',
      'Warm evening greetings! Place your first White piece under the gentle lantern glow.',
    ],
    night: [
      'Still awake under the starry forest sky? Come play a quiet late-night round!',
      'Good night-owl greeting! Even Sleepy cracked one eye open to watch our match.',
      'The owls are softly hooting tonight — ready for a peaceful midnight game?',
    ],
  },
  de: {
    morning: [
      'Guten Morgen! Der Tau glitzert noch auf den Farnen — bereit für eine frühe Partie?',
      'Guten Morgen aus unserer Waldhütte! Die Zwerge sind frisch gestärkt und startklar.',
      'Was für ein freundlicher Morgen für kluge Züge! Setze gern deinen ersten Stein.',
    ],
    afternoon: [
      'Guten Tag! Gönn dir eine schöne Pause auf der Lichtung und spiel mit uns.',
      'Schönen Nachmittag! Sonnenstrahlen tanzen direkt über das Brett — fangen wir an?',
      'Ein herrlicher Nachmittag für eine freundliche Partie zwischen Weiß und Schwarz!',
    ],
    evening: [
      'Guten Abend! Glühwürmchen erwachen bereits am moosigen Rand unseres Tisches.',
      'Guten Abend von der Lichtung! Eine ruhige Runde ist genau das Richtige.',
      'Liebe Abendgrüße! Setze deinen ersten weißen Stein im sanften Laternenlicht.',
    ],
    night: [
      'Noch wach unter dem Sternenhimmel? Komm zu einer ruhigen Nachtpartie vorbei!',
      'Hallo, kleine Nachteule! Sogar Schlafmütz blinzelt heute neugierig zum Brett.',
      'Die Eulen rufen leise durch die Nacht — bereit für eine friedliche Runde?',
    ],
  },
  fr: {
    morning: [
      'Bonjour ! La rosée brille encore sur les fougères — prêt pour une partie matinale ?',
      'Bon matin depuis notre chaumière ! Les nains viennent de déjeuner et sont tout prêts.',
      'Quelle belle matinée pour réfléchir ensemble ! Posez votre premier pion blanc.',
    ],
    afternoon: [
      'Bon après-midi ! Offrez-vous une pause douce dans la clairière avec nous.',
      'Bon après-midi ! Les rayons du soleil dansent sur le plateau — on commence ?',
      'Un charmant après-midi pour partager une partie amicale entre Blanc et Noir !',
    ],
    evening: [
      'Bonsoir ! Les lucioles s’éveillent doucement le long de la mousse du plateau.',
      'Bonsoir depuis la clairière ! Une partie paisible est idéale pour se détendre.',
      'Chaleureux bonsoir ! Posez votre premier pion blanc à la lueur des lanternes.',
    ],
    night: [
      'Encore éveillé sous les étoiles de la forêt ? Partageons une partie toute calme !',
      'Coucou, petit oiseau de nuit ! Même Dormeur entrouvre un œil pour nous regarder.',
      'Les chouettes chantent doucement ce soir — prêt pour une ronde sous la lune ?',
    ],
  },
};

const WEEK_WELCOMES: Record<Language, Record<WeekMoodKey, ThreeStrings>> = {
  en: {
    monday: [
      'Happy Monday! A clever little game is the cheerfullest way to start the week.',
      'Fresh Monday greetings! The dwarfs polished the board just for you.',
      'Hello this Monday! Shall we kick off the week with a friendly match?',
    ],
    friday: [
      'Happy Friday! The dwarfs are already humming weekend tunes beside the board.',
      'Yay, it is Friday! Treat yourself to a joyful game in our forest clearing.',
      'Friday greetings to you! Ready to celebrate the coming weekend with a match?',
    ],
    weekend: [
      'Happy weekend! There is no rush at all today — enjoy a leisurely game with us.',
      'What a lovely weekend in the clearing! Sit back and place your first White piece.',
      'Weekend greetings! The Seven Dwarfs have all day to carry pieces for you.',
    ],
    midweek: [
      'Hello there! A little break in the middle of the week does wonders for the spirit.',
      'Welcome back to the clearing! Let us brighten today with a charming game.',
      'So glad you stopped by today! Shall White place the very first piece?',
    ],
  },
  de: {
    monday: [
      'Schönen Montag! Eine kleine Partie ist der fröhlichste Start in die Woche.',
      'Frische Montagsgrüße! Die Zwerge haben das Brett extra für dich poliert.',
      'Hallo an diesem Montag! Starten wir die Woche mit einem freundlichen Spiel?',
    ],
    friday: [
      'Schönen Freitag! Die Zwerge summen schon Wochenend-Lieder neben dem Brett.',
      'Endlich Freitag! Gönn dir eine fröhliche Runde auf unserer Waldlichtung.',
      'Liebe Freitagsgrüße! Bereit, das Wochenende mit einer Partie einzuläuten?',
    ],
    weekend: [
      'Schönes Wochenende! Heute gibt es keine Eile — genieße eine entspannte Runde.',
      'Was für ein wunderbares Wochenende! Lehn dich zurück und setze deinen ersten Stein.',
      'Wochenendgrüße! Die sieben Zwerge haben heute ganz viel Zeit für dich.',
    ],
    midweek: [
      'Hallo! Eine kleine Spielpause mitten in der Woche tut der Seele richtig gut.',
      'Willkommen zurück auf der Lichtung! Verschönern wir den Tag mit einer Partie.',
      'Wie schön, dass du vorbeischaust! Darf Weiß den ersten Stein setzen?',
    ],
  },
  fr: {
    monday: [
      'Bon lundi ! Une petite partie est la plus joyeuse façon de démarrer la semaine.',
      'Douces salutations de lundi ! Les nains ont poli le plateau rien que pour vous.',
      'Bonjour en ce lundi ! On ouvre la semaine par un match amical ?',
    ],
    friday: [
      'Bon vendredi ! Les nains fredonnent déjà des airs de week-end près du plateau.',
      'Voilà le vendredi ! Offrez-vous une jolie partie dans notre clairière.',
      'Joyeux vendredi à vous ! Prêt à fêter la fin de la semaine autour du moulin ?',
    ],
    weekend: [
      'Bon week-end ! Aucune presse aujourd’hui — profitez d’une partie tranquille.',
      'Quel agréable week-end dans la clairière ! Installez-vous et jouez le premier pion.',
      'Salutations du week-end ! Les sept nains ont tout leur temps pour vous aujourd’hui.',
    ],
    midweek: [
      'Bonjour ! Une petite pause au cœur de la semaine fait tellement plaisir.',
      'Bienvenue dans la clairière ! Illuminons cette journée par une belle partie.',
      'Quelle joie de vous voir aujourd’hui ! À Blanc de poser le tout premier pion ?',
    ],
  },
};

function formatContextualWelcome(seq: number, lang: Language, now: Date): string {
  const variantIdx = ((seq % 3) + 3) % 3;
  const holiday = detectHoliday(now);
  if (holiday) {
    return HOLIDAY_WELCOMES[lang][holiday][variantIdx];
  }

  // Strictly alternate across season, time of day, weekday, and classic welcome buckets — identical across EN/DE/FR!
  const bucket = ((seq + now.getDate()) % 4 + 4) % 4;
  if (bucket === 0) {
    return SEASON_WELCOMES[lang][getSeason(now)][variantIdx];
  }
  if (bucket === 1) {
    return DAY_PART_WELCOMES[lang][getDayPart(now)][variantIdx];
  }
  if (bucket === 2) {
    return WEEK_WELCOMES[lang][getWeekMood(now)][variantIdx];
  }
  return MESSAGE_TEMPLATES[lang].welcome[variantIdx]('', '');
}

const COLOR_SWAP_PATTERNS: Record<Language, { regex: RegExp; map: Record<string, string> }> = {
  en: {
    regex: /\b(Black|White|black|white)\b/g,
    map: { Black: 'White', White: 'Black', black: 'white', white: 'black' },
  },
  de: {
    regex: /\b(Schwarzen|Schwarze|Schwarz|schwarzen|schwarze|schwarz|Weißen|Weiße|Weiß|weißen|weiße|weiß)\b/g,
    map: {
      Schwarzen: 'Weißen',
      Schwarze: 'Weiße',
      Schwarz: 'Weiß',
      schwarzen: 'weißen',
      schwarze: 'weiße',
      schwarz: 'weiß',
      Weißen: 'Schwarzen',
      Weiße: 'Schwarze',
      Weiß: 'Schwarz',
      weißen: 'schwarzen',
      weiße: 'schwarze',
      weiß: 'schwarz',
    },
  },
  fr: {
    regex: /\b(Noirs|Noir|noirs|noir|Blancs|Blanc|blancs|blanc)\b/g,
    map: {
      Noirs: 'Blancs',
      Noir: 'Blanc',
      noirs: 'blancs',
      noir: 'blanc',
      Blancs: 'Noirs',
      Blanc: 'Noir',
      blancs: 'noirs',
      blanc: 'noir',
    },
  },
};

function swapStoryColors(text: string, lang: Language): string {
  const { regex, map } = COLOR_SWAP_PATTERNS[lang];
  return text.replace(regex, (match) => map[match] ?? match);
}

// Per-session random salt so every game feels freshly spontaneous while each message
// stays stable across React re-renders (speech bubble, history, and TTS all match).
const SESSION_FILLER_SALT =
  typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function'
    ? crypto.getRandomValues(new Uint32Array(1))[0]
    : Math.floor(Math.random() * 0xffffffff);

function hashSeed(a: number, b: number, c: number): number {
  let h = (a ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (b >>> 0), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (c >>> 0), 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

function langCodeNum(lang: Language): number {
  return lang === 'de' ? 1 : lang === 'fr' ? 2 : 0;
}

const OPENING_FILLERS: Record<Language, readonly string[]> = {
  en: ['Well... ', 'Eehm... ', 'Oooh, ', 'Hmm... ', 'Ahem... ', 'Oh, well... ', 'Well, hmm... ', 'Ooh, '],
  de: ['Nun... ', 'Ähm... ', 'Oooh, ', 'Hmm... ', 'Hem... ', 'Also... ', 'Ach, nun... ', 'Äh, hmm... '],
  fr: ['Eh bien... ', 'Euh... ', 'Ohhh, ', 'Hmm... ', 'Hum... ', 'Voyons... ', 'Oh, eh bien... ', 'Euh, hmm... '],
};

const WARM_OPENING_FILLERS: Record<Language, readonly string[]> = {
  en: ['Oooh, ', 'Well, ', 'Ahem... ', 'Ooh, '],
  de: ['Oooh, ', 'Nun, ', 'Ach, ', 'Also, '],
  fr: ['Ohhh, ', 'Eh bien, ', 'Oh, ', 'Hum, '],
};

const MID_FILLERS: Record<Language, readonly string[]> = {
  en: ['eehm', 'hmm', 'ahem', 'hem', 'oooh', 'well', 'uhm', 'oh well'],
  de: ['ähm', 'hmm', 'hem', 'hrm', 'nun', 'also', 'oooh', 'tja'],
  fr: ['euh', 'hmm', 'hem', 'hum', 'ohhh', 'eh bien', 'voyons', 'ma foi'],
};

const EXISTING_OPENING_RE =
  /^(oh|ooh|oooh|ohhh|hmm|hm|hum|hem|ahem|eehm|ehm|uhm|ähm|äh|euh|well|nun|also|ach|eh bien|voyons|hui|ouh|aïe|autsch|ouch)\b/i;

const CELEBRATORY_OPENING_RE =
  /^(hello|welcome|good |happy |merry |hurra|hourra|bravo|hallo|willkommen|guten |schönen |frohe|fröhliche|bonjour|bonsoir|bienvenue|joyeux|joyeuse|belle |bonne )/i;

function insertIntermediateFiller(text: string, filler: string, pick: number): string {
  const capFiller = filler.charAt(0).toUpperCase() + filler.slice(1);
  // 1) Prefer an existing pause (dash or ellipsis)
  const pauseRe = /\s*(?:—|\.\.\.|…)\s+/g;
  const pauseMatches: Array<{ index: number; len: number; sep: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = pauseRe.exec(text)) !== null) {
    if (m.index >= 8 && m.index + m[0].length <= text.length - 6) {
      pauseMatches.push({ index: m.index, len: m[0].length, sep: m[0] });
    }
  }
  if (pauseMatches.length > 0) {
    const chosen = pauseMatches[pick % pauseMatches.length];
    const lead = chosen.sep.includes('—') ? ' — ' : '... ';
    return (
      text.slice(0, chosen.index) +
      `${lead}${filler}... ` +
      text.slice(chosen.index + chosen.len)
    );
  }

  // 2) Next prefer a sentence break (! ? .) with enough text on both sides
  const sentRe = /([!?])\s+/g;
  const sentMatches: Array<{ index: number; len: number; punc: string }> = [];
  while ((m = sentRe.exec(text)) !== null) {
    if (m.index >= 10 && m.index + m[0].length <= text.length - 10) {
      sentMatches.push({ index: m.index, len: m[0].length, punc: m[1] });
    }
  }
  if (sentMatches.length > 0) {
    const chosen = sentMatches[pick % sentMatches.length];
    const after = text.slice(chosen.index + chosen.len);
    // Avoid doubling if next sentence already opens with an interjection
    if (!EXISTING_OPENING_RE.test(after)) {
      return (
        text.slice(0, chosen.index + 1) +
        ` ${capFiller}... ` +
        after
      );
    }
  }

  // 3) Fallback to an interior comma before a lowercase word
  const commaRe = /,\s+(?=[a-zäöüßàâéèêëîïôùûç])/g;
  const commaMatches: Array<{ index: number; len: number }> = [];
  while ((m = commaRe.exec(text)) !== null) {
    if (m.index >= 10 && m.index + m[0].length <= text.length - 10) {
      commaMatches.push({ index: m.index, len: m[0].length });
    }
  }
  if (commaMatches.length > 0) {
    const chosen = commaMatches[pick % commaMatches.length];
    return (
      text.slice(0, chosen.index) +
      `, ${filler}, ` +
      text.slice(chosen.index + chosen.len)
    );
  }

  return text;
}

function applyRandomFillers(
  text: string,
  lang: Language,
  msg: SnowWhiteMessage
): string {
  const seed = hashSeed(msg.id * 31 + (msg.variantIndex ?? 0), SESSION_FILLER_SALT, langCodeNum(lang));
  const roll = seed % 100;

  // Keep ~16% of lines crisp and untouched for natural variety
  if (roll < 16) return text;

  const wantOpening = roll >= 54; // 46% get an opening filler (split: ~18% open only, ~28% both)
  const wantMiddle = roll >= 16 && roll < 82; // 66% get a mid-sentence filler/hem

  let out = text;

  if (wantMiddle) {
    const midPool = MID_FILLERS[lang];
    const midPick = hashSeed(seed, 17, 3);
    const filler = midPool[midPick % midPool.length];
    out = insertIntermediateFiller(out, filler, midPick >>> 4);
  }

  if (wantOpening && !EXISTING_OPENING_RE.test(out)) {
    const isCelebratory =
      (msg.key === 'welcome' || msg.key === 'win' || msg.key === 'lose' || msg.key === 'draw') &&
      CELEBRATORY_OPENING_RE.test(out);
    const openPool = isCelebratory ? WARM_OPENING_FILLERS[lang] : OPENING_FILLERS[lang];
    const openPick = hashSeed(seed, 43, 7);
    const prefix = openPool[openPick % openPool.length];
    // Lowercase the first letter only when prefix ends with a comma and first word is not "I" / "I'm" / proper greeting
    const firstWord = out.split(/\s+/)[0] ?? '';
    const canLowerFirst =
      prefix.endsWith(', ') &&
      /^[A-ZÄÖÜÉÈÊÀÂ]/.test(out) &&
      firstWord !== 'I' &&
      firstWord !== 'I’m' &&
      firstWord !== "I'm" &&
      !CELEBRATORY_OPENING_RE.test(out) &&
      lang !== 'de' && // German nouns stay capitalized!
      !DWARF_NAMES[lang].doc.startsWith(firstWord.replace(/[^A-Za-zÀ-ÿ]/g, '')) &&
      !Object.values(DWARF_NAMES[lang]).some((name) => firstWord.startsWith(name));

    const body = canLowerFirst ? out.charAt(0).toLowerCase() + out.slice(1) : out;
    out = `${prefix}${body}`;
  }

  return out;
}

export function formatSnowWhiteMessage(
  msg: SnowWhiteMessage,
  lang: Language,
  now: Date = new Date()
): string {
  const seq = msg.variantIndex ?? msg.id;
  let text: string;
  if (msg.key === 'welcome') {
    text = formatContextualWelcome(seq, lang, now);
  } else {
    const templates = MESSAGE_TEMPLATES[lang][msg.key];
    const fn = templates[((seq % templates.length) + templates.length) % templates.length];
    const dwarfName = msg.dwarfId ? DWARF_NAMES[lang][msg.dwarfId] : DWARF_NAMES[lang].doc;
    text = fn(dwarfName, msg.notation ?? '');
  }
  const colorAdjusted = msg.snowWhiteSide === 'light' ? swapStoryColors(text, lang) : text;
  return applyRandomFillers(colorAdjusted, lang, msg);
}

