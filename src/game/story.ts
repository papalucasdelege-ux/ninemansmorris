import type {
  DwarfId,
  DwarfSituation,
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
    doc: 'Doc',
    grumpy: 'Grumpy',
    happy: 'Happy',
    sleepy: 'Sleepy',
    bashful: 'Bashful',
    sneezy: 'Sneezy',
    dopey: 'Dopey',
  },
  fr: {
    doc: 'Doc',
    grumpy: 'Grumpy',
    happy: 'Happy',
    sleepy: 'Sleepy',
    bashful: 'Bashful',
    sneezy: 'Sneezy',
    dopey: 'Dopey',
  },
};

export interface DwarfProfile {
  role: string;
  character: string;
  interest: string;
}

export const DWARF_PROFILES: Record<Language, Record<DwarfId, DwarfProfile>> = {
  en: {
    doc: {
      role: 'Leader & Strategist',
      character: 'Wise, polite, scatterbrained, bespectacled',
      interest: 'Reads by the cottage and advises Snow White on clever moves',
    },
    grumpy: {
      role: 'Mill Guard',
      character: 'Hot-tempered, stubborn, secretly soft-hearted',
      interest: 'Watches the wooden lines closely and swings his pickaxe when Snow White loses a piece',
    },
    happy: {
      role: 'Morale & Cheer',
      character: 'Jovial, warm, optimistic, loud-laughing',
      interest: 'Dances with joy, whistles happily, and celebrates every mill',
    },
    sleepy: {
      role: 'Tea & Rest',
      character: 'Calm, drowsy, unhurried, gentle',
      interest: 'Sips warm forest tea and sneaks cozy naps between turns',
    },
    bashful: {
      role: 'Gentle Carrier',
      character: 'Shy, sweet, modest, easily blushing',
      interest: 'Quietly tidies fallen leaves and places pieces with great care',
    },
    sneezy: {
      role: 'Groundskeeper (Broom)',
      character: 'Helpful, energetic, sneezy, tidy',
      interest: 'Sweeps away molehills, leaves, and giant hiking boot prints',
    },
    dopey: {
      role: 'Acrobat & Helper',
      character: 'Playful, goofy, silent, boundless energy',
      interest: 'Loves high hops, silly throws, and cheering wildly by the board',
    },
  },
  de: {
    doc: {
      role: 'Anführer & Stratege',
      character: 'Klug, höflich, leicht zerstreut, mit Brille',
      interest: 'Liest vor der Hütte und berät Schneewittchen bei klugen Zügen',
    },
    grumpy: {
      role: 'Mühlenwächter',
      character: 'Aufbrausend, stur, im Herzen ganz sanft',
      interest: 'Prüft jede Holzlinie streng und schwingt seine Spitzhacke, wenn ein Stein verloren geht',
    },
    happy: {
      role: 'Gute Laune & Tanz',
      character: 'Fröhlich, herzlich, optimistisch, lacht laut',
      interest: 'Tanzt voller Freude, pfeift vergnügt und feiert jede Mühle',
    },
    sleepy: {
      role: 'Tee & Ruhepause',
      character: 'Ruhig, schläfrig, gemächlich, sanftmütig',
      interest: 'Genießt warmen Waldtee und ein Nickerchen zwischen den Zügen',
    },
    bashful: {
      role: 'Behutsamer Helfer',
      character: 'Schüchtern, lieb, bescheiden, errötet schnell',
      interest: 'Räumt leise gefallene Blätter weg und setzt Steine ganz sanft',
    },
    sneezy: {
      role: 'Platzwart (Besen)',
      character: 'Hilfsbereit, fleißig, ordentlich, niest oft',
      interest: 'Fegt Maulwurfshügel, Laub und riesige Stiefelabdrücke weg',
    },
    dopey: {
      role: 'Akrobat & Helfer',
      character: 'Verspielt, albern, schweigsam, voller Energie',
      interest: 'Liebt weite Sprünge, lustige Würfe und ausgelassenes Anfeuern am Brett',
    },
  },
  fr: {
    doc: {
      role: 'Chef & Stratège',
      character: 'Sage, poli, un peu distrait, à lunettes',
      interest: 'Lit près de la chaumière et conseille Blanche-Neige sur ses coups',
    },
    grumpy: {
      role: 'Gardien des moulins',
      character: 'Colérique, têtu, mais au cœur tout tendre',
      interest: 'Surveille les lignes de près et abat sa pioche quand Blanche-Neige perd un pion',
    },
    happy: {
      role: 'Joie & Danse',
      character: 'Jovial, chaleureux, optimiste, rieur',
      interest: 'Danse de bonheur, siffle joyeusement et célèbre chaque moulin',
    },
    sleepy: {
      role: 'Thé & Sieste',
      character: 'Calme, somnolent, paisible, doux',
      interest: 'Sirote un thé de la forêt et sommeille tranquillement entre les coups',
    },
    bashful: {
      role: 'Aide attentif',
      character: 'Timide, doux, modeste, rougit facilement',
      interest: 'Ramasse doucement les feuilles et pose les pions avec grand soin',
    },
    sneezy: {
      role: 'Jardinier (Balai)',
      character: 'Serviable, énergique, soigneux, enrhumé',
      interest: 'Balaie taupinières, feuilles et traces de botte géante',
    },
    dopey: {
      role: 'Acrobate & Aide',
      character: 'Espiègle, malicieux, silencieux, infatigable',
      interest: 'Adore les grands bonds, les lancers joyeux et applaudir près du plateau',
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
      desperate: 'Desperate!',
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
      desperate: 'Verzweifelt!',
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
      desperate: 'Désespérée !',
      win: 'Victoire',
      lose: 'Bien joué',
      draw: 'Nulle',
    },
  },
};

type MsgBuilder = (dwarf: string, notation: string) => string;
type MessageVariants = readonly MsgBuilder[];

const MESSAGE_TEMPLATES: Record<Language, Record<SnowWhiteMessageKey, MessageVariants>> = {
  en: {
    welcome: [
      () => 'Hello there! I’m playing Black, and the Seven Dwarfs can’t wait to carry every piece for me.',
      () => 'Welcome to our cozy table in the woods! Go ahead and place your first White piece whenever you’re ready.',
      () => 'How wonderful to have you in our clearing! Shall we enjoy a friendly game together?',
      () => 'Do pull up a mossy stump and make yourself at home! The teapot is warm and the board is set.',
      () => 'Oh, marvellous — a challenger has found our little glade! Best of luck, my friend.',
      () => 'Mind the acorns on the bench and take your time — there’s nothing sweeter than a calm woodland match.',
    ],
    thinking: [
      (d) => `${d}, come closer — let’s check every line together.`,
      () => 'Give me just a second to peek at the board and find a clever spot.',
      () => 'Oh, you’re keeping me on my toes! Let me think for a moment.',
      () => 'Right then, let me put my thinking cap on before the owls grow impatient.',
      (d) => `Hold my lantern steady, ${d} — I believe I see a cheeky little idea.`,
      () => 'Hmm, this position is as knotty as an old oak root! Just a twinkling while I ponder.',
    ],
    place: [
      (d, n) => `${d}, would you carry this Black piece over to ${n}?`,
      (d, n) => `Nice and steady, ${d}, let’s set our piece on ${n}.`,
      (d, n) => `Off you go, ${d} — let’s place it right on ${n}.`,
      (d, n) => `Mind the fresh paint, ${d}, and pop this piece neatly onto ${n}.`,
      (d, n) => `A splendid little perch at ${n} — would you do the honours, ${d}?`,
      (d, n) => `Right over to ${n}, please, ${d}! That feels wonderfully tidy.`,
    ],
    move: [
      (d, n) => `${d}, slide that piece gently across to ${n}.`,
      (d, n) => `There you go, ${d}, let’s move our piece to ${n}.`,
      (d, n) => `Good job, ${d} — that opens up a lovely line at ${n}.`,
      (d, n) => `Smooth as silk across the grain, ${d} — right into ${n}.`,
      (d, n) => `Step lively, ${d}, let’s wander over to ${n} and see what unfolds.`,
      (d, n) => `Just a dainty nudge into ${n}, ${d} — jolly good teamwork!`,
    ],
    throw: [
      (d, n) => `We’re down to three pieces, so toss it over to ${n}, ${d}!`,
      (d, n) => `Up and over the board — catch it right on ${n}, ${d}!`,
      (d, n) => `Watch the sky, ${d}, that piece is flying straight to ${n}!`,
      (d, n) => `Ready, steady, airborne! Plop it softly onto ${n}, ${d}!`,
      (d, n) => `Over the branches and down on ${n} — mind your hat, ${d}!`,
      (d, n) => `Give it a cheerful loft straight for ${n}, ${d} — fingers crossed!`,
    ],
    mill: [
      (d, n) => `Three in a row at ${n}! Come on and dance, ${d}!`,
      (_, n) => `We made a mill right at ${n}! Which White piece should we take?`,
      (d, n) => `How lovely — ${d} just lined up three at ${n}!`,
      () => 'Oh, hooray! Three in a line — Happy is practically floating with joy!',
      () => 'A neat little mill right before our eyes! The songbirds are cheering too!',
      () => 'What a sparkling row! Even Sleepy opened both eyes for that one!',
      () => 'Look at that lovely alignment — Bashful is blushing with pride!',
      () => 'Three cozy pieces standing hand in hand! That calls for a happy little twirl!',
    ],
    doubleMill: [
      (_, n) => `A double mill right at ${n}! Even Grumpy has to smile at that!`,
      (d, n) => `Oh, marvelous, ${d} — two mills at once on ${n}!`,
      (_, n) => `Two mills blooming side by side at ${n}!`,
      () => 'Two mills at once! Oh, my heart is dancing right alongside the dwarfs!',
      () => 'Goodness me, a double delight! Doc says that belongs in the storybook!',
      () => 'Twice the magic in one clever turn — listen to the clearing cheering!',
      () => 'Double sparkle on the wooden board! Even Sneezy forgot to sneeze!',
      () => 'Oh, what a dazzling twin mill! I can scarcely believe our good luck!',
    ],
    capture: [
      (d, n) => `${d}, gently tuck that White piece away from ${n}.`,
      (d, n) => `Thank you, ${d} — clearing ${n} gives us some breathing room.`,
      (d, n) => `No hard feelings! ${d}, let’s lift the piece off ${n}.`,
      () => 'Sweet and tidy! One less piece for us to worry about.',
      () => 'Nicely gathered! The table feels a whole lot friendlier now.',
      () => 'Oh, what a helpful capture — momentum is swinging our way!',
      () => 'Off to the clearing side it goes, ever so gently!',
      () => 'That opens up the board beautifully! Thank you, forest fortune!',
    ],
    playerMill: [
      () => 'Oh, what a clever mill! Even Doc is adjusting his spectacles!',
      () => 'Bravo! Three White pieces lined up straight as pine trees.',
      () => 'Goodness, you caught me napping! That was a lovely mill.',
      () => 'Oh, my stars! I didn’t see that mill sneaking up on us at all!',
      () => 'Goodness, what a sharp move — the dwarfs are all gasping behind the rail!',
      () => 'Uh-oh, three in a row against us! We’ll have to look twice as closely now.',
      () => 'Oh dear, you wove that mill together like woodland magic!',
      () => 'Well, fiddle-de-dee! You built a mill right under our noses!',
    ],
    playerCapture: [
      (d) => `Oh dear, ${d}, go comfort our poor piece by the edge of the board.`,
      () => 'A fair capture indeed! I’ll have to watch the board even more closely.',
      () => 'Ouch, well played! Nothing gets past those sharp eyes of yours.',
      () => 'Oh, farewell, little piece! Try to stay cozy on the grassy edge.',
      () => 'My goodness, you plucked that one right off the board before I blinked!',
      () => 'Oh no, another piece slips away! Bashful is hiding behind his hands.',
      () => 'Oof, that stings a tiny bit! I really should have guarded that corner.',
      () => 'Away goes our stone! Keep cheering, dwarfs, we’re not finished yet!',
    ],
    grumpyAnger: [
      () => 'Grumpy, take a deep breath — the poor wooden board didn’t steal our piece!',
      () => 'Oh, Grumpy, count to ten and put that pickaxe down before we run out of wood!',
      () => 'Easy now, Grumpy! A gentle heart plays a much wiser game than a grumpy swing.',
      () => 'Now now, Grumpy, banging on the board won’t magically bring our piece back!',
      () => 'Grumpy, please spare the oak! We’ll need this table for our rematch.',
      () => 'Hush now, Grumpy — puffing your cheeks like a frog won’t frighten the opponent!',
      () => 'Oh, Grumpy, put that temper in your pocket before you wake the owls!',
      () => 'Careful, Grumpy! Doc just spent all morning polishing that corner.',
    ],
    desperation: [
      () => 'Oh my goodness, you’re really cornering us now! My poor heart can barely keep up!',
      () => 'Mercy, please! Every time I look at the board, I have fewer pieces left to save!',
      () => 'I don’t think even the Seven Dwarfs can save us from a player as sharp as you!',
      () => 'Oh, my poor nerves! Every path I look down seems closed right in front of us!',
      () => 'Help, somebody! The board feels ten times smaller than it did a minute ago!',
      () => 'Oh dear me, I’m running out of clever tricks fast — you play like a grandmaster!',
      () => 'Wait, wait — give a poor princess one tiny breathing space to think!',
      () => 'Even Doc’s spectacles are steaming up! We’re hanging on by a single pine needle!',
    ],
    flyingStart: [
      () => 'Down to three Black pieces — now the dwarfs get to toss them right across the board!',
      () => 'Only three left for us! Hold onto your hat, because our pieces are ready to fly!',
      () => 'Now things get lively! With three pieces left, we can leap anywhere we like!',
      () => 'Down to our final three! Well, if we must dance on a tightrope, let’s fly high!',
      () => 'Three brave stones left — wish us luck, because every jump counts now!',
      () => 'Goodness, we’re on our very last wing! Time for the dwarfs to throw with all their hearts!',
      () => 'Only three left standing! Oh, my heart is racing — watch where we land next!',
      () => 'Not a single piece to spare now — at least the whole wide board is ours to leap!',
    ],
    takingLead: [
      () => 'Ooh, look at the board now — we’re pulling ahead by a cozy little margin!',
      () => 'Happy is doing a tiny jig! Things are tipping warmly in our favor!',
      () => 'My goodness, we’re ahead on pieces! Let’s keep our wits sharp and play kindly.',
      () => 'Even Doc’s spectacles are sparkling — we’ve found a lovely rhythm!',
      () => 'Splendid teamwork, dwarfs! A gentle lead, though we shan’t get cocky just yet.',
      () => 'Well, bless my bonnet, the wind in the pines is blowing our way!',
    ],
    millBlocked: [
      () => 'Phew! Just in time — I slipped right into that mill before it closed!',
      () => 'Aha! Spotted that clever line and gently stepped across the doorway!',
      () => 'Goodness, that was close! Even Grumpy nodded at that timely block!',
      () => 'Not this time, my friend! I tucked a stone right between those two.',
      () => 'Oh, what a narrow squeak! One blink later and you’d have had us!',
      () => 'Popped right into the gap like a cheeky little robin — safe for now!',
    ],
    nearlyTrapped: [
      () => 'Oh dear, you’re squeezing our elbows in — we barely have room to slide!',
      () => 'My goodness, every path feels crowded! I have to pick my next step very carefully!',
      () => 'Uh-oh, our little stones are getting hemmed in — Sleepy, wake up and help us look!',
      () => 'Oh, this is getting snug! One tiny opening left, so let’s tiptoe through it!',
      () => 'Goodness gracious, I feel like a hedgehog in a teacup — scarcely space to turn!',
      () => 'Careful now, dwarfs — one wrong turn and we’ll be boxed in tighter than a honey jar!',
    ],
    win: [
      () => 'Hurrah! All Seven Dwarfs are cheering across the clearing. Thank you for such a lovely match!',
      () => 'What a joyful win! Come back and play with us in the woods anytime.',
      () => 'We did it! The birds are singing and the dwarfs are dancing — fancy a rematch soon?',
      () => 'Oh, splendid game! Shall we pour a warm cup of elderflower tea and go again?',
      () => 'Goodness, what a thrilling finish! You made us earn every single mill today.',
      () => 'Hip hip hurrah! Even the squirrels are applauding — thank you for playing so kindly!',
    ],
    lose: [
      () => 'Well played! You outsmarted us fair and square, and the dwarfs are clapping for you!',
      () => 'Congratulations! That was truly brilliant — even Grumpy tips his cap to you!',
      () => 'You won! Thank you for such a warm game; I promise I’ll practice harder next time!',
      () => 'Bravo, my friend! Not a single trick slipped past you — a thoroughly deserved victory!',
      () => 'Oh, hats off to you! Doc is already scribbling notes from your clever finish.',
      () => 'Marvellously done! Come back whenever you like and give us a chance for revenge!',
    ],
    draw: [
      () => 'A peaceful tie between White and Black — the dwarfs tip their caps to you!',
      () => 'Neither side could outwit the other! How about a warm cup of tea to celebrate?',
      () => 'A friendly draw in the forest! You matched every single move we made.',
      () => 'Well met, evenly matched! The clearing couldn’t possibly ask for a fairer ending.',
      () => 'A proper gentleman’s draw! Both sides defended like woodland guardians.',
      () => 'Stalemate under the oaks — shall we play a decider to settle the score?',
    ],
    giantSteps: [
      () => 'Goodness me, do you feel the ground shaking? A giant must be passing through our woods!',
      () => 'Hold onto your hats, dwarfs — those booming footsteps sound ten times taller than the oaks!',
      () => 'Oh, heavens! Step aside everyone, before that giant’s boot squashes our little board!',
    ],
    dwarfRemark: [() => ''],
  },
  de: {
    welcome: [
      () => 'Hallo! Ich spiele Schwarz, und die sieben Zwerge tragen jeden Stein für mich.',
      () => 'Willkommen an unserem Tisch im Wald! Setz einfach deinen ersten weißen Stein, wann immer du magst.',
      () => 'Wie schön, dass du auf unserer Lichtung bist! Wollen wir eine freundliche Partie spielen?',
      () => 'Setz dich gemütlich dazu! Der Waldtee dampft schon und das Holzbrett wartet auf dich.',
      () => 'Ei der Daus, ein neuer Spielgast im Märchenwald! Möge das Glück heute freundlich sein.',
      () => 'Nimm dir alle Zeit der Welt — unter unseren alten Eichen spielt es sich am schönsten.',
    ],
    thinking: [
      (d) => `${d}, komm mal kurz her — wir schauen uns jede Linie in Ruhe an.`,
      () => 'Gib mir einen kleinen Moment, ich suche uns ein kluges Plätzchen aus.',
      () => 'Oh, du machst es mir wirklich nicht leicht! Lass mich kurz nachdenken.',
      () => 'Hmm, erst einmal tief durchatmen und den klügsten Winkel auskundschaften.',
      (d) => `Halt die Laterne still, ${d} — ich glaub, da blitzt eine feine Idee auf.`,
      () => 'Holla die Waldfee, das ist gar nicht so einfach! Ein Augenblickchen Geduld.',
    ],
    place: [
      (d, n) => `${d}, bring diesen schwarzen Stein bitte sanft nach ${n}.`,
      (d, n) => `Ganz ruhig, ${d}, leg unseren Stein genau auf ${n}.`,
      (d, n) => `Los geht’s, ${d} — setz ihn direkt auf ${n}.`,
      (d, n) => `Schau mal, ${d}, bei ${n} wartet ein richtig feines Eckchen auf uns.`,
      (d, n) => `Sachte, sachte, ${d} — setz unseren kleinen Stein sauber auf ${n}.`,
      (d, n) => `Auf geht’s nach ${n}, ${d}! Da steht er fest wie eine junge Tanne.`,
    ],
    move: [
      (d, n) => `${d}, schieb den Stein ganz vorsichtig rüber nach ${n}.`,
      (d, n) => `Sehr schön, ${d}, begleite unseren Stein bis nach ${n}.`,
      (d, n) => `Gut geschoben, ${d} — bei ${n} öffnen sich schöne Wege.`,
      (d, n) => `Immer schön der Holzmaserung nach, ${d} — direkt rüber auf ${n}.`,
      (d, n) => `Ein kleiner Schritt nach ${n}, ${d} — mal sehen, was der Wald dazu meint!`,
      (d, n) => `Ganz flink nach ${n}, ${d} — prima Teamwork von euch allen!`,
    ],
    throw: [
      (d, n) => `Nur noch drei Steine, also wirf ihn einfach rüber nach ${n}, ${d}!`,
      (d, n) => `Hoch über das ganze Brett — fang ihn genau auf ${n}, ${d}!`,
      (d, n) => `Schau nach oben, ${d}, unser Stein fliegt geradewegs nach ${n}!`,
      (d, n) => `Auf die Plätze, fertig, huiii — ziel genau auf ${n}, ${d}!`,
      (d, n) => `Im hohen Bogen nach ${n}, ${d}! Paß gut auf deine Zipfelmütze auf!`,
      (d, n) => `Jetzt segelt er wie ein Herbstblatt nach ${n}, ${d} — Daumen drücken!`,
    ],
    mill: [
      (d, n) => `Drei in einer Reihe bei ${n}! Komm schon, tanz los, ${d}!`,
      (_, n) => `Eine schwarze Mühle auf ${n}! Welchen weißen Stein nehmen wir wohl?`,
      (d, n) => `Wie wunderbar — ${d} hat drei Steine bei ${n} vereint!`,
      () => 'Oh, hurra! Drei in einer Reihe — Happy schwebt vor lauter Freude!',
      () => 'Eine feine kleine Mühle direkt vor unseren Augen! Sogar die Singvögel jubeln!',
      () => 'Was für eine glänzende Reihe! Selbst Sleepy hat beide Augen aufgemacht!',
      () => 'Schau nur diese hübsche Linie an — Bashful wird ganz rot vor Stolz!',
      () => 'Drei Steine stehen Hand in Hand zusammen! Dafür drehen wir gleich eine kleine Runde!',
    ],
    doubleMill: [
      (_, n) => `Eine echte Zwickmühle auf ${n}! Da lächelt sogar Grumpy!`,
      (d, n) => `Wunderbar, ${d} — gleich zwei Mühlen auf einmal bei ${n}!`,
      (_, n) => `Schau nur, gleich zwei Mühlen zugleich bei ${n}!`,
      () => 'Zwei Mühlen auf einmal! Oh, mein Herz tanzt gleich mit den Zwergen mit!',
      () => 'Meine Güte, doppeltes Glück! Doc sagt, das gehört ins Märchenbuch!',
      () => 'Doppelter Zauber in einem klugen Zug — hör nur, wie die Lichtung jubelt!',
      () => 'Doppelter Glanz auf dem Holzbrett! Selbst Sneezy hat das Niesen vergessen!',
      () => 'Oh, was für eine prachtvolle Doppelmühle! Ich kann unser Glück kaum fassen!',
    ],
    capture: [
      (d, n) => `${d}, nimm den weißen Stein bitte sanft weg von ${n}.`,
      (d, n) => `Danke, ${d} — jetzt haben wir bei ${n} wieder etwas Luft.`,
      (d, n) => `Nicht böse sein! ${d}, räum den Stein einfach weg von ${n}.`,
      () => 'Schön und ordentlich! Ein Stein weniger, um den wir uns sorgen müssen.',
      () => 'Sauber eingesammelt! Das Spielfeld fühlt sich gleich viel freundlicher an.',
      () => 'Oh, was für ein hilfreicher Schlag — das Glück dreht sich zu uns!',
      () => 'Ganz behutsam an den Rand der Lichtung damit!',
      () => 'Das öffnet das Brett wunderbar! Danke, liebes Waldglück!',
    ],
    playerMill: [
      () => 'Oh, was für eine kluge Mühle! Selbst Doc richtet sich die Brille!',
      () => 'Bravo! Drei weiße Steine, so gerade wie die Tannen im Wald.',
      () => 'Ach herrje, da hast du mich erwischt! Wirklich eine schöne Mühle.',
      () => 'Ach du lieber Himmel! Diese Mühle habe ich wirklich nicht kommen sehen!',
      () => 'Meine Güte, welch scharfer Zug — alle Zwerge schnappen hinter dem Rand nach Luft!',
      () => 'Oh weh, drei in einer Reihe gegen uns! Jetzt müssen wir doppelt so gut aufpassen.',
      () => 'Ach je, diese Mühle hast du wie mit Waldzauber zusammengestrickt!',
      () => 'Na sowas! Eine Mühle direkt vor unserer Nase gebaut!',
    ],
    playerCapture: [
      (d) => `Oh je, ${d}, geh mal schnell unseren Stein am Rand trösten.`,
      () => 'Ein fairer Zug! Jetzt muss ich noch ein bisschen besser aufpassen.',
      () => 'Autsch, gut gesehen! Dir entgeht wirklich nichts auf dem Brett.',
      () => 'Ach, leb wohl, kleiner Stein! Mach’s dir gemütlich am grünen Rand.',
      () => 'Meine Güte, den hast du weggepflückt, noch ehe ich blinzeln konnte!',
      () => 'Oh nein, schon wieder ein Stein fort! Bashful hält sich die Hände vor die Augen.',
      () => 'Uff, das zwickt ein kleines bisschen! Diese Ecke hätte ich besser schützen sollen.',
      () => 'Weg ist unser Stein! Feuert uns weiter an, Zwerge, noch ist nichts verloren!',
    ],
    grumpyAnger: [
      () => 'Grumpy, atme erstmal tief durch — das arme Holzbrett hat unseren Stein doch gar nicht genommen!',
      () => 'Ach, Grumpy, zähl bis zehn und leg die Spitzhacke weg, bevor unser Brett zerbricht!',
      () => 'Immer mit der Ruhe, Grumpy! Mit einem ruhigen Herzen spielt man viel klüger als mit Wut.',
      () => 'Nun aber, Grumpy, aufs Brett klopfen zaubert unseren Stein auch nicht zurück!',
      () => 'Grumpy, schon die gute Eiche! Wir brauchen den Tisch doch noch für die Revanche.',
      () => 'Still jetzt, Grumpy — aufgeblasene Backen machen unserem Gegner keine Angst!',
      () => 'Ach, Grumpy, steck deinen Ärger ein, sonst weckst du noch alle Eulen!',
      () => 'Vorsicht, Grumpy! Doc hat diese Ecke heute früh erst blitzblank poliert.',
    ],
    desperation: [
      () => 'Ach du meine Güte, du drängst uns wirklich in die Enge! Mein armes Herz klopft schon ganz wild!',
      () => 'Hab doch ein kleines bisschen Erbarmen! Mit jedem Zug bleiben uns weniger Steine übrig!',
      () => 'Ich fürchte, selbst alle sieben Zwerge können uns gegen so kluge Züge kaum noch retten!',
      () => 'Oh, meine armen Nerven! Jeder Weg, den ich sehe, ist plötzlich versperrt!',
      () => 'Hilfe! Das Brett fühlt sich zehnmal kleiner an als noch vor einer Minute!',
      () => 'Ach herrje, mir gehen die klugen Tricks aus — du spielst wie ein Großmeister!',
      () => 'Warte, warte — lass einer armen Prinzessin nur einen winzigen Atemzug zum Nachdenken!',
      () => 'Selbst Docs Brille beschlägt schon! Wir hängen nur noch an einer einzigen Tannennadel!',
    ],
    flyingStart: [
      () => 'Nur noch drei schwarze Steine — jetzt dürfen die Zwerge sie quer übers Brett werfen!',
      () => 'Nur noch drei für uns! Halt deinen Hut fest, gleich fliegen die Steine!',
      () => 'Jetzt wird es richtig spannend! Mit drei Steinen dürfen wir überall hinspringen!',
      () => 'Nur noch unsere letzten drei! Wenn es schon eng wird, fliegen wir eben hoch hinaus!',
      () => 'Drei tapfere Steine bleiben noch — drück uns die Daumen, jetzt zählt jeder Sprung!',
      () => 'Meine Güte, wir spielen auf dem letzten Flügel! Werft mit ganzem Herzen, Zwerge!',
      () => 'Nur noch drei übrig! Mein Herz klopft ganz schnell — schau nur, wohin wir springen!',
      () => 'Kein einziger Stein darf mehr verloren gehen — dafür gehört uns jetzt das ganze Brett!',
    ],
    takingLead: [
      () => 'Schau nur aufs Brett — wir liegen jetzt mit einem gemütlichen kleinen Vorsprung vorn!',
      () => 'Happy macht schon ein kleines Tänzchen! Das Blatt wendet sich freundlich zu uns!',
      () => 'Meine Güte, wir führen nach Steinen! Bleiben wir wachsam und spielen ganz fein weiter.',
      () => 'Sogar Docs Brille funkelt vor Freude — wir haben einen wunderbaren Rhythmus gefunden!',
      () => 'Fein gemacht, ihr Lieben — nur nicht übermütig werden, sonst lacht der Kuckuck!',
      () => 'Da staunt der Wald! Ein hübscher kleiner Vorsprung für unser Team.',
    ],
    millBlocked: [
      () => 'Puh! Gerade noch rechtzeitig — ich bin noch in die Mühle geschlüpft, bevor sie zuging!',
      () => 'Aha! Diese kluge Reihe habe ich entdeckt und mich sanft in den Weg gestellt!',
      () => 'Meine Güte, das war knapp! Sogar Grumpy hat bei diesem Block genickt!',
      () => 'Diesmal nicht, mein Freund! Da habe ich schnell einen Stein dazwischengeschoben.',
      () => 'Holla die Waldfee, das hing am seidenen Faden — Glück gehabt!',
      () => 'Schwuppdiwupp den Riegel vorgeschoben! Da hast du sicher kurz gestaunt.',
    ],
    nearlyTrapped: [
      () => 'Ach herrje, du rückst uns ganz schön auf die Pelle — wir haben kaum noch Platz zum Ziehen!',
      () => 'Meine Güte, jeder Weg wirkt so eng! Den nächsten Schritt muss ich ganz genau wählen!',
      () => 'Oh weh, unsere Steinchen werden eingeklemmt — Sleepy, wach auf und hilf uns suchen!',
      () => 'Oh, wird das kuschelig eng! Ein winziges Schlupfloch bleibt noch — also ganz behutsam!',
      () => 'Du meine Güte, hier ist es enger als in einer kleinen Zwergenhöhle!',
      () => 'Aufgepasst, Zwerge — noch ein kleiner Patzer und wir sitzen fest wie im Dornengestrüpp!',
    ],
    win: [
      () => 'Hurra! Alle sieben Zwerge jubeln auf der Lichtung. Danke für diese schöne Partie!',
      () => 'Was für ein fröhlicher Sieg! Komm bald wieder in den Wald auf eine Runde.',
      () => 'Geschafft! Die Vögel singen und die Zwerge tanzen — Lust auf eine Revanche?',
      () => 'Oh, was für ein Märchensieg! Danke, dass du so fair und klug gespielt hast.',
      () => 'Juhu! Jetzt gibt es zur Feier warmen Kräutertee für alle — noch eine Partie?',
      () => 'Das war spannend bis zum allerletzten Stein! Komm bald wieder vorbei.',
    ],
    lose: [
      () => 'Großartig gespielt! Die Zwerge klatschen voller Respekt für dich.',
      () => 'Herzlichen Glückwunsch! Das war wirklich stark — sogar Grumpy zieht den Hut vor dir!',
      () => 'Du hast gewonnen! Danke für die schöne Runde — beim nächsten Mal übe ich noch mehr!',
      () => 'Chapeau! Da war ich chancenlos — ein wirklich verdienter Sieg auf ganzer Linie.',
      () => 'Ei der Daus, wie du das gemacht hast! Doc schreibt sich deine Züge sofort auf.',
      () => 'Wunderbar gespielt! Gönn uns bald eine kleine Revanche im Wald, ja?',
    ],
    draw: [
      () => 'Ein friedliches Unentschieden — die Zwerge ziehen ihre Mützen vor dir!',
      () => 'Gleich stark! Wollen wir das mit einer warmen Tasse Tee feiern?',
      () => 'Ein freundliches Remis im Wald! Du hast wirklich jeden Zug gekontert.',
      () => 'Ein echtes Bilderbuch-Remis! Beide Seiten haben wie echte Mühlenmeister gekämpft.',
      () => 'Weder Weiß noch Schwarz gibt nach — was für ein herrlich faires Ende!',
      () => 'Unentschieden unter den Eichen! Eine Entscheidungsrunde gefällig?',
    ],
    giantSteps: [
      () => 'Ach du meine Güte, bebt hier der ganze Boden? Da stapft ein Riese durch unseren Wald!',
      () => 'Haltet eure Mützen fest, Zwerge — diese gewaltigen Schritte lassen selbst die Eichen zittern!',
      () => 'Oh je, schnell zur Seite alle miteinander, ehe der Riesenstiefel noch unser Brett trifft!',
    ],
    dwarfRemark: [() => ''],
  },
  fr: {
    welcome: [
      () => 'Bonjour ! Je joue Noir, et les sept nains ont hâte de déplacer chaque pion pour moi.',
      () => 'Bienvenue à notre petite table dans les bois ! Posez votre premier pion blanc quand vous voulez.',
      () => 'Quelle joie de vous voir dans la clairière ! On fait une belle partie ensemble ?',
      () => 'Installez-vous confortablement à l’ombre des chênes — la théière est chaude et le jeu est prêt !',
      () => 'Mille merveilles, un nouvel ami dans notre forêt enchantée ! Que la partie soit douce.',
      () => 'Prenez tout votre temps — rien n’est plus agréable qu’un beau jeu au chant des oiseaux.',
    ],
    thinking: [
      (d) => `${d}, viens voir par ici — regardons chaque ligne ensemble.`,
      () => 'Laissez-moi une petite seconde pour trouver un joli coup.',
      () => 'Oh, vous me donnez du fil à retordre ! Je réfléchis un instant.',
      () => 'Hum… un petit moment de réflexion, comme dirait un vrai sage des bois.',
      (d) => `Tiens bien la lanterne, ${d} — j’ai comme une jolie intuition par ici.`,
      () => 'Sapristi, voilà une position bien malicieuse ! Accordez-moi un battement de cil.',
    ],
    place: [
      (d, n) => `${d}, veux-tu poser ce pion noir tout doucement en ${n} ?`,
      (d, n) => `Tout en douceur, ${d}, place notre pion juste en ${n}.`,
      (d, n) => `C’est parti, ${d} — pose-le droit en ${n}.`,
      (d, n) => `Regarde comme ${n} est un coin charmant, ${d} — veux-tu y installer notre pion ?`,
      (d, n) => `Tout délicatement sur ${n}, ${d} — comme une feuille sur la mousse.`,
      (d, n) => `Direction ${n}, ${d} ! Voilà une position pleine d’allure.`,
    ],
    move: [
      (d, n) => `${d}, fais glisser ce pion prudemment jusqu’en ${n}.`,
      (d, n) => `Très bien, ${d}, guide notre pion vers ${n}.`,
      (d, n) => `Bien joué, ${d} — cela ouvre un joli chemin en ${n}.`,
      (d, n) => `À pas de velours jusqu’en ${n}, ${d} — quel bel équilibre !`,
      (d, n) => `Glisse tout doucement en ${n}, ${d} — voyons quelle surprise nous attend.`,
      (d, n) => `Un petit pas gracieux vers ${n}, ${d} — merci pour ce joli travail d’équipe !`,
    ],
    throw: [
      (d, n) => `Plus que trois pions, alors lance-le tout droit en ${n}, ${d} !`,
      (d, n) => `Par-dessus tout le plateau — attrape-le bien en ${n}, ${d} !`,
      (d, n) => `Regarde en l’air, ${d}, notre pion s’envole vers ${n} !`,
      (d, n) => `Attention, en vol ! Dépose-le comme une plume en ${n}, ${d} !`,
      (d, n) => `Hop, un joli saut au-dessus du bois jusqu’en ${n}, ${d} — tiens ton bonnet !`,
      (d, n) => `Lancer gracieux vers ${n}, ${d} — tous les oiseaux retiennent leur souffle !`,
    ],
    mill: [
      (d, n) => `Trois pions alignés en ${n} ! Allez, danse un peu, ${d} !`,
      (_, n) => `Un moulin noir en ${n} ! Quel pion blanc va-t-on choisir ?`,
      (d, n) => `Quelle merveille — ${d} a aligné trois pions en ${n} !`,
      () => 'Oh, hourra ! Trois pions alignés — Happy flotte littéralement de joie !',
      () => 'Un joli petit moulin juste sous nos yeux ! Même les oiseaux applaudissent !',
      () => 'Quelle belle rangée ! Même Sleepy a ouvert les deux yeux pour voir ça !',
      () => 'Regardez ce bel alignement — Bashful en rougit de fierté !',
      () => 'Trois jolis pions main dans la main ! Cela mérite un petit tour de danse !',
    ],
    doubleMill: [
      (_, n) => `Un beau double moulin en ${n} ! Même Grumpy en sourit !`,
      (d, n) => `Merveilleux, ${d} — deux moulins d’un coup en ${n} !`,
      (_, n) => `Oh, deux jolis moulins côte à côte en ${n} !`,
      () => 'Deux moulins d’un seul coup ! Oh, mon cœur danse avec les nains !',
      () => 'Quelle merveille, double bonheur ! Doc dit que ça mérite d’entrer dans le livre de contes !',
      () => 'Deux fois plus de magie en un seul coup — écoutez la clairière qui applaudit !',
      () => 'Double éclat sur le plateau en bois ! Même Sneezy a oublié d’éternuer !',
      () => 'Oh, quel double moulin étincelant ! J’ai peine à croire à une si belle chance !',
    ],
    capture: [
      (d, n) => `${d}, retire doucement ce pion blanc qui est en ${n}.`,
      (d, n) => `Merci, ${d} — ça nous donne un peu d’air en ${n}.`,
      (d, n) => `Sans rancune ! ${d}, mets ce pion de côté depuis ${n}.`,
      () => 'Propre et délicat ! Un pion de moins à surveiller.',
      () => 'Bien ramassé ! Le plateau paraît tout de suite beaucoup plus doux.',
      () => 'Oh, quelle prise utile — le vent tourne doucement en notre faveur !',
      () => 'Et voilà un pion déposé tout doucement au bord de la clairière !',
      () => 'Cela libère joliment le plateau ! Merci, douce fortune des bois !',
    ],
    playerMill: [
      () => 'Oh, quel joli moulin ! Même Doc en ajuste ses lunettes !',
      () => 'Bravo ! Trois pions blancs bien alignés comme des sapins.',
      () => 'Eh bien, vous m’avez surprise ! C’est un moulin vraiment malin.',
      () => 'Oh, mon étoile ! Je n’ai absolument pas vu ce moulin arriver !',
      () => 'Bonté divine, quel coup vif — tous les nains soupirent derrière le bord !',
      () => 'Oh là là, trois pions alignés contre nous ! Il va falloir ouvrir grand les yeux.',
      () => 'Mon Dieu, vous avez tissé ce moulin comme par magie !',
      () => 'Eh bien alors ! Un moulin monté juste sous notre nez !',
    ],
    playerCapture: [
      (d) => `Oh mince, ${d}, va vite consoler notre pauvre pion au bord du plateau.`,
      () => 'Jolie prise ! Il va falloir que je reste encore plus attentive.',
      () => 'Aïe, bien joué ! Rien n’échappe à votre regard sur le bois.',
      () => 'Oh, au revoir petit pion ! Installe-toi bien au bord de l’herbe.',
      () => 'Bonté du ciel, vous l’avez cueilli avant même que je cligne des yeux !',
      () => 'Oh non, encore un pion qui s’en va ! Bashful se cache déjà les yeux.',
      () => 'Ouh, ça pique un petit peu ! J’aurais dû mieux protéger ce coin.',
      () => 'Et voilà notre pion parti ! Encouragez-nous, les nains, rien n’est encore perdu !',
    ],
    grumpyAnger: [
      () => 'Grumpy, prends une grande inspiration — ce pauvre plateau en bois n’y est pour rien !',
      () => 'Oh, Grumpy, compte jusqu’à dix et pose cette pioche avant de fendre tout le plateau !',
      () => 'Tout doux, Grumpy ! Un cœur calme joue bien mieux qu’un coup de colère.',
      () => 'Allons, Grumpy, taper sur le plateau ne fera pas revenir notre pion !',
      () => 'Grumpy, épargne donc ce beau chêne ! On en aura encore besoin pour la revanche.',
      () => 'Doucement, Grumpy — gonfler les joues ne fera pas peur à notre adversaire !',
      () => 'Oh, Grumpy, range cette colère avant de réveiller toutes les chouettes !',
      () => 'Attention, Grumpy ! Doc vient de passer la matinée à polir ce coin.',
    ],
    desperation: [
      () => 'Oh mon Dieu, vous nous acculez vraiment maintenant ! Mon pauvre cœur n’en peut plus !',
      () => 'Un peu de pitié, je vous en prie ! À chaque coup, il nous reste de moins en moins de pions !',
      () => 'Je crois que même les sept nains ne pourront plus nous sauver face à un joueur aussi redoutable !',
      () => 'Oh, mes pauvres nerfs ! Chaque chemin que je regarde se referme devant nous !',
      () => 'Au secours ! Le plateau paraît dix fois plus petit qu’il y a une minute !',
      () => 'Mon Dieu, je n’ai presque plus de ruses — vous jouez comme un grand maître !',
      () => 'Attendez, attendez — laissez à une pauvre princesse une petite seconde pour respirer !',
      () => 'Même les lunettes de Doc s’embuent ! Nous ne tenons plus qu’à un fil !',
    ],
    flyingStart: [
      () => 'Plus que trois pions noirs — les nains peuvent maintenant les lancer partout !',
      () => 'Plus que trois pour nous ! Tenez votre chapeau, nos pions prennent leur envol !',
      () => 'Ça devient passionnant ! Avec trois pions, on peut bondir où l’on veut !',
      () => 'Plus que nos trois derniers ! Quitte à marcher sur un fil, envolons-nous très haut !',
      () => 'Trois braves pions restent debout — croisez les doigts, chaque bond compte maintenant !',
      () => 'Bonté divine, c’est notre dernière aile ! Lancez de tout votre cœur, les nains !',
      () => 'Il n’en reste plus que trois ! Mon cœur bat si vite — regardez où nous atterrissons !',
      () => 'Plus un seul pion à perdre — au moins tout le plateau nous appartient pour bondir !',
    ],
    takingLead: [
      () => 'Regardez le plateau maintenant — nous prenons une jolie petite avance !',
      () => 'Happy esquisse déjà une petite gigue ! Le vent tourne gentiment en notre faveur !',
      () => 'Bonté divine, nous avons l’avantage ! Gardons l’esprit clair et jouons en douceur.',
      () => 'Même les lunettes de Doc brillent de joie — nous avons trouvé un merveilleux rythme !',
      () => 'Bravo les nains — restons tout de même prudents, le bois réserve toujours des surprises !',
      () => 'Quelle douce brise en notre faveur ! On avance tranquillement vers le succès.',
    ],
    millBlocked: [
      () => 'Ouf ! Juste à temps — je me suis glissée dans ce moulin avant qu’il ne se referme !',
      () => 'Aha ! J’ai repéré cette jolie ligne et j’ai doucement fermé la porte !',
      () => 'Bonté du ciel, c’était tout juste ! Même Grumpy a approuvé ce blocage !',
      () => 'Pas cette fois, mon ami ! J’ai glissé un pion juste entre vos deux.',
      () => 'Oh, quel coup de théâtre ! Une seconde plus tard et vous fermiez ce moulin !',
      () => 'Hop, verrouillé tout en douceur — la clairière pousse un soupir de soulagement !',
    ],
    nearlyTrapped: [
      () => 'Oh là là, vous nous serrez de tout près — nous avons à peine la place de glisser !',
      () => 'Bonté divine, chaque chemin semble encombré ! Je dois choisir mon prochain pas avec soin !',
      () => 'Oh mince, nos petits pions sont coincés — Sleepy, réveille-toi et aide-nous à chercher !',
      () => 'Oh, comme c’est étroit ! Une minuscule ouverture reste — passons-y sur la pointe des pieds !',
      () => 'Mille sapristis, nous voilà à l’étroit comme des noisettes dans une poche !',
      () => 'Prudence, les nains — un seul faux pas et nous sommes cernés jusqu’à demain !',
    ],
    win: [
      () => 'Hourra ! Tous les sept nains dansent de joie. Merci pour cette belle partie !',
      () => 'Quelle belle victoire ! Revenez vite jouer avec nous dans les bois.',
      () => 'On a réussi ! Les oiseaux chantent et les nains fêtent — on fait une revanche ?',
      () => 'Oh, quel dénouement féerique ! Vous nous avez offert une partie pleine d’élégance.',
      () => 'Toute la clairière applaudit ! Une tasse de tisane chaude pour célébrer ensemble ?',
      () => 'Quel beau suspense jusqu’au dernier pion ! Merci pour votre charmante compagnie.',
    ],
    lose: [
      () => 'Très bien joué ! Les sept nains vous applaudissent chaleureusement.',
      () => 'Félicitations ! C’était magnifique — même Grumpy soulève son bonnet devant vous !',
      () => 'Vous avez gagné ! Merci pour ce doux moment, je vais encore m’entraîner !',
      () => 'Chapeau bas ! Vous avez joué comme un véritable maître de la forêt.',
      () => 'Bravo ! Doc note déjà vos jolis coups dans son grand carnet de sagesse.',
      () => 'Quelle splendide victoire ! Offrez-nous bientôt une petite revanche dans les bois !',
    ],
    draw: [
      () => 'Une belle égalité — les nains soulèvent leurs bonnets en votre honneur !',
      () => 'Match nul ! On partage un bon thé chaud pour fêter ça ?',
      () => 'Une jolie nulle dans la forêt ! Vous avez répondu à chacun de nos coups.',
      () => 'Quelle parfaite harmonie ! Aucun camp n’a voulu céder le moindre pouce.',
      () => 'Égalité royale sous les chênes ! Une belle partie d’une élégance rare.',
      () => 'Match nul tout en douceur — une petite manche décisive vous tenterait-elle ?',
    ],
    giantSteps: [
      () => 'Bonté divine, vous sentez la terre trembler ? Un géant traverse notre forêt !',
      () => 'Tenez vos bonnets, les nains — ces pas immenses font vibrer tous les vieux chênes !',
      () => 'Oh ciel, écartez-vous vite avant que cette botte géante n’écrase notre joli plateau !',
    ],
    dwarfRemark: [() => ''],
  },
};

export const DWARF_SITUATION_INDEX: Record<DwarfSituation, 0 | 1 | 2 | 3 | 4 | 5> = {
  advantage: 0,
  action: 1,
  pressure: 2,
  giant: 3,
  woodland: 4,
  endgame: 5,
};

export const DWARF_REMARK_COUNT = 6;

/**
 * 7 dwarfs × 6 event-related sentences (0=advantage, 1=action, 2=pressure,
 * 3=giant, 4=woodland, 5=endgame) × 3 languages.
 * Exact text matching the 126 offline baked MP3 clips in public/audio/dwarfs/{lang}/{dwarf}_{0..5}.mp3.
 */
export const DWARF_REMARK_LINES: Record<
  Language,
  Record<DwarfId, readonly [string, string, string, string, string, string]>
> = {
  en: {
    doc: [
      'Ahem! Just as my—uh, stratagical calculizations predicted—a splindid, I mean splendid mill!',
      'Right away, Princess! Let me adjust my spectacles and set this stone with utmost precisition!',
      'Goodness, my glasses are fogging! Quick, lads, we must confabulate a clever defense!',
      'Bless my beard, what a tremolous earthquake! Everybody hold your hats—a giant is stomping past!',
      'Fascinating! Look at our enchanted glade blooming—truly a marvel of woodland botanistics!',
      'Bravo, my friends! Whether we fly across the board or bow at the finish, what a magisterial match!',
    ],
    grumpy: [
      'Hmph! Well, I suppose that wasn’t half bad—shows ’em not to mess with our board!',
      'Bah, heavy oak pieces again! Fine, fine, I’ll haul it over—just don’t expect me to whistle!',
      'Grrr! Blasted sneaky move! Give me my pickaxe—nobody steals our stones and gets away with it!',
      'Hmph! Watch where you put those colossal boots, you clumsy giant—you’re rattling my beard!',
      'Bah, bunnies, moles, and blooming weeds everywhere! Can’t a dwarf finish a serious game in peace?',
      'Hmph… alright, alright, I’ll admit it—that final showdown was worth putting down my shovel for!',
    ],
    happy: [
      'Ha-ha! Now that’s what I call fairy-tale magic! Come on, everybody, strike up a cheerful tune!',
      'Oho, with pleasure, Snow White! Carrying pieces in this sunny glade is the finest job in the woods!',
      'Ho-ho, don’t fret a wink, folks! A bright smile and a clever turn will flip this board right back!',
      'Whoa-ho-ho! Feel the meadow bounce! Even a giant’s footsteps can’t shake our merry spirits!',
      'Ha-ha, look at the birds, flowers, and dancing! Our woodland clearing is bursting with pure joy!',
      'Hooray, ha-ha! What a grand finale—let’s clap our hands and dance a victory jig together!',
    ],
    sleepy: [
      'Yaaawn… oh, did we make a mill? How lovely… wake me up when the victory tea is poured.',
      'Mmmm… alright then… one slow step at a time… no need to rush an old wooden stone.',
      'Ooh, yaaawn… trouble on the board already? Let me rub my eyes… I was dreaming of a cozy pillow.',
      'Mmmm… yaaawn… was that thunder or a giant’s boot? Do try to stomp a little quieter, please…',
      'Ahhh… soft moss, sweet blossoms, and gentle birdsong… this clearing makes the finest napping spot.',
      'Yaaawn… what a cozy, thrilling finish… now if you’ll excuse me, I think I’ve earned a little snooze.',
    ],
    bashful: [
      'Oh, gosh… did we really pull that off? Hehe, oh my, you’re making my ears turn bright red!',
      'Oh—um, if you don’t mind, Princess, I’ll just tiptoe over and set this stone down ever so softly.',
      'Oh dear, oh dear… I’m a tiny bit nervous now, hehe… maybe I should peek from behind my beard!',
      'Eek—oh goodness! That giant’s boot is awfully huge! Excuse me while I tuck behind this oak tree!',
      'Oh my, isn’t the clearing lovely today? Hehe, even the little bunnies make me blush and smile!',
      'Oh, golly… what a wonderful finish! Hehe, thank you kindly for playing such a sweet match with us!',
    ],
    sneezy: [
      'Ah—ah—ACHOO! Excuse me! Even the oak dust couldn’t stop that brilliant, sparkling mill!',
      'Sniff—on my way! Let me sweep off the pine pollen and place this piece—ah-choo!—neat as a pin!',
      'Sniff, sniff—oh no, that rival move tickles my nose! Ah—ACHOO! Sorry, I nearly blew the stones away!',
      'Sniff—whoa! That giant kicked up a whole cloud of forest dust—ah—ah—ACHOO! Bless me!',
      'Ooh, fresh blossoms and woodland pollen everywhere! Sniff—how pretty—ah-choo!—pardon my nose!',
      'Ah—ACHOO! What an exciting finish! Sniff—hand me a handkerchief, my eyes are watering with pride!',
    ],
    dopey: [
      'Wheee-hee-hee! Boing, boing! Three in a row—watch me do a happy flip-flop!',
      'Oopsy-daisy, hee-hee! Up goes the stone, hop-skip-plop—right onto the mossy spot!',
      'Whoooa, yikes! Bonk-bonk! My big hat fell over my eyes—hold tight, everybody!',
      'Whoa-nelly, boing-boing! The giant’s boot made me bounce like a bunny—hee-hee-hee!',
      'Tee-hee! Look at the wiggly critters and magic flowers—come twirl and hop with me!',
      'Yippee-ki-yay, hee-hee! Flying stones and a grand finale—clap, clap, clap and take a silly bow!',
    ],
  },
  de: {
    doc: [
      'Ähem! Genau wie meine — äh, strategetischen Berechnereien zeigten — eine prächtige, fabelhafte Mühle!',
      'Sofort, Prinzessin! Ich rücke nur rasch meine Brille zurecht und setze den Stein mit höchster Präzisität!',
      'Ach herrje, meine Brille beschlägt! Rasch, Männer, wir müssen umgehend eine kluge Gegen-Taktegie beraten!',
      'Beim Barte, was für eine seismologikale Erschütterung! Haltet die Mützen fest — ein Riese stapft vorbei!',
      'Faszinierend! Seht nur unsere zauberhafte Waldlichtung — ein wahres Meisterwerk der Botanistik!',
      'Bravo, meine Freunde! Ob im Sprungspiel oder am Ziel — welch eine wahrhaft meisterliche Partie!',
    ],
    grumpy: [
      'Hmpf! Na schön, das war gar nicht mal so übel — das zeigt denen, wer hier das Holz regiert!',
      'Bah, wieder diese schweren Eichensteine! Ja, ja, ich schleppe ihn schon — aber pfeifen tu ich nicht!',
      'Grrr! Verflixter Hinterhalt! Her mit meiner Spitzhacke — niemand klaut uns ungestraft einen Stein!',
      'Hmpf! Pass bloß auf deine riesigen Stiefel auf, du Trampelriese — mir wackelt ja der ganze Bart!',
      'Bah, Hasen, Maulwürfe und überall blühendes Gestrüpp! Kann ein Zwerg hier nicht in Ruhe spielen?',
      'Hmpf… na gut, ich geb’s ja zu — für so ein spannendes Finale lege ich sogar mal die Schaufel weg!',
    ],
    happy: [
      'Ha-ha! Das nenne ich echten Märchenzauber! Auf geht’s, Freunde, stimmt ein fröhliches Liedchen an!',
      'Oho, für mein Leben gern, Schneewittchen! Auf dieser sonnigen Lichtung Steine zu tragen ist die reinste Freude!',
      'Ho-ho, Kopf hoch, ihr Lieben! Mit einem fröhlichen Lachen drehen wir das Spiel gleich wieder um!',
      'Hoho-ha! Die ganze Wiese hüpft! Selbst Riesenstiefel bringen unsere gute Laune nicht aus dem Takt!',
      'Ha-ha, schaut nur die Vögel, die Blumen und den Tanz! Unsere Lichtung sprüht vor Lebensfreude!',
      'Hurra, ha-ha! Was für ein prächtiges Finale — klatscht in die Hände und lasst uns fröhlich tanzen!',
    ],
    sleepy: [
      'Gääähn… oh, haben wir eine Mühle geschafft? Wie herrlich… weckt mich, wenn der Siegestee zieht.',
      'Mmmm… na gut… ganz gemütlich Schritt für Schritt… ein guter Holzstein mag keine Eile.',
      'Ohhh, gääähn… schon wieder brenzlig auf dem Brett? Moment, ich reibe mir kurz die Augen…',
      'Mmmm… gääähn… war das Donner oder ein Riesenstiefel? Könnte man bitte etwas leiser stapfen…',
      'Ahhh… weiches Moos, sanfte Blüten und Vogelgesang… auf dieser Lichtung schläft es sich wunderbar.',
      'Gääähn… was für ein gemütliches, feines Ende… verzeiht mir, jetzt habe ich mir ein Nickerchen verdient.',
    ],
    bashful: [
      'Oh, du meine Güte… haben wir das wirklich geschafft? Hihi, da werde ich gleich bis zu den Ohren rot!',
      'Oh — ähm, wenn es recht ist, Prinzessin, tipple ich ganz leise hin und lege den Stein behutsam ab.',
      'Ach je, ach je… da klopft mir ein bisschen das Herz, hihi… ich luge lieber kurz hinter meinem Bart hervor!',
      'Huch — du meine Güte! Dieser Riesenstiefel ist ja gewaltig! Ich ducke mich rasch hinter die Eiche!',
      'Oh je, wie hübsch die Lichtung heute blüht! Hihi, sogar die kleinen Häschen bringen mich zum Erröten!',
      'Ach, wie schön… welch wundervoller Abschluss! Hihi, herzlichen Dank für diese liebevolle Partie!',
    ],
    sneezy: [
      'Ha—ha—HATSCHI! Verzeihung! Selbst der ganze Blütenstaub konnte diese glänzende Mühle nicht aufhalten!',
      'Schnief — bin schon unterwegs! Schnell den Staub wegfegen und — hatschi! — blitzsauber hingesetzt!',
      'Schnief, schnief — oh weh, dieser Zug kitzelt mir in der Nase! Ha—HATSCHI! Hoppla, fast hätte ich die Steine weggepustet!',
      'Schnief — hoppla! Der Riese wirbelt ja den ganzen Waldstaub auf — ha—ha—HATSCHI! Gesundheit!',
      'Oh, all die frischen Blüten und Pollen ringsum! Schnief — so hübsch — hatschi! — verzeiht meiner Nase!',
      'Ha—HATSCHI! Was für ein packendes Finale! Schnief — reicht mir ein Taschentuch, ich bin ganz gerührt!',
    ],
    dopey: [
      'Huiii-hihi! Hüpf, hüpf! Drei in einer Reihe — schaut alle her, ich mache einen Purzelbaum!',
      'Hoppla-hopp, hihi! Hoch mit dem Stein, schwuppdiwupp und plumps — genau aufs richtige Plätzchen!',
      'Huch, auweia! Plonk! Jetzt ist mir die große Mütze über die Augen gerutscht — festhalten, alle zusammen!',
      'Huiii, boing-boing! Der Riesenstiefel hat mich wie ein Häschen hochhüpfen lassen — hihihi!',
      'Hihi! Schaut mal die lustigen Tiere und Zauberblumen — kommt alle her und dreht euch im Kreis!',
      'Jippie, hihihi! Fliegende Steine und großes Finale — klatsch, klatsch, klatsch und ein lustiger Knicks!',
    ],
  },
  fr: {
    doc: [
      'Hum ! Exactement comme mes — euh, calculaisons stratégiques l’annonçaient — un moulin splondide, enfin splendide !',
      'Tout de suite, Princesse ! Laissez-moi ajuster mes lunettes et poser ce pion avec une préscision exemplaire !',
      'Bonté divine, mes lunettes s’embuent ! Vite, les amis, il nous faut élaborer une contre-stratagie de toute urgence !',
      'Par ma barbe, quelle secousse sismologique ! Tenez vos bonnets — un géant traverse notre clairière !',
      'Fascinant ! Admirez notre bois enchanté en fleurs — une véritable merveille de botanistiquerie !',
      'Bravo, mes amis ! Qu’on saute sur le plateau ou qu’on salue la fin, quelle partie absolument magistrale !',
    ],
    grumpy: [
      'Pff ! Bon, j’avoue que ce coup n’était pas trop mal — ça leur apprendra à défier notre plateau !',
      'Bah, encore un pion en chêne lourd comme un roc ! Bon, je le porte, mais ne comptez pas sur moi pour sourire !',
      'Grrr ! Quel sale tour ! Passez-moi ma pioche — personne ne nous chipe un pion sans m’entendre grogner !',
      'Pff ! Fais donc attention où tu poses tes bottes énormes, gros géant maladroit — tu fais trembler ma barbe !',
      'Bah, des lapins, des taupes et des fleurs partout ! Un nain ne peut donc jamais jouer tranquillement ?',
      'Pff… bon, d’accord, je l’admets — ce final valait bien la peine de poser ma pelle un instant !',
    ],
    happy: [
      'Ha-ha ! Voilà ce que j’appelle de la vraie magie de conte ! Allons, les amis, lançons un air joyeux !',
      'Oho, avec bonheur, Blanche-Neige ! Porter des pions dans cette clairière ensoleillée, c’est le plus beau métier du bois !',
      'Ho-ho, ne faisons pas grise mine ! Un grand sourire et un joli coup vont vite retourner la partie !',
      'Oho-ha-ha ! Toute la prairie rebondit ! Même les pas d’un géant ne sauraient gâcher notre bonne humeur !',
      'Ha-ha, regardez ces oiseaux, ces fleurs et cette danse ! Notre clairière déborde de joie pure !',
      'Hourra, ha-ha ! Quel final magnifique — frappons dans nos mains et dansons une gigue joyeuse ensemble !',
    ],
    sleepy: [
      'Bâââille… oh, on a fait un moulin ? Quelle douceur… réveillez-moi quand la tisane de victoire sera prête.',
      'Mmmm… j’y vais tout doucement… un pas après l’autre… un beau pion en bois n’aime pas se presser.',
      'Ohhh, bâââille… déjà du danger sur le plateau ? Laissez-moi me frotter les yeux… je rêvais d’un coussin de mousse.',
      'Mmmm… bâââille… c’est l’orage ou la botte d’un géant ? Pourrait-on marcher un peu plus doucement, s’il vous plaît…',
      'Ahhh… de la mousse tendre, de jolies fleurs et le chant des oiseaux… quel coin parfait pour une petite sieste.',
      'Bâââille… quelle belle fin tout en douceur… si vous permettez, je crois que j’ai bien mérité un petit somme.',
    ],
    bashful: [
      'Oh, mon Dieu… on a vraiment réussi ça ? Hihi, vous allez me faire rougir jusqu’au bout des oreilles !',
      'Oh — euh, si vous permettez, Princesse, je vais marcher sur la pointe des pieds pour déposer ce pion tout doucement.',
      'Oh là là, oh là là… je suis un tout petit peu intimidé, hihi… je vais me cacher un instant derrière ma barbe !',
      'Oh ciel ! Cette botte de géant est drôlement immense ! Pardonnez-moi, je vais me blottir derrière ce grand chêne !',
      'Oh, comme la clairière est ravissante aujourd’hui ! Hihi, même les petits lapins me font sourire et rougir !',
      'Oh, bonté… quelle adorable fin de partie ! Hihi, merci infiniment d’avoir partagé ce beau jeu avec nous !',
    ],
    sneezy: [
      'A—a—ATCHOUM ! Pardon ! Même toute cette poussière de chêne n’a pas pu arrêter ce magnifique moulin !',
      'Snif — j’arrive ! Un petit coup de balai contre le pollen et — atchoum ! — le pion est posé tout propre !',
      'Snif, snif — oh non, ce coup adverse me chatouille le nez ! A—ATCHOUM ! Oups, j’ai failli souffler les pions !',
      'Snif — houla ! Ce géant soulève un nuage de poussière — a—a—ATCHOUM ! À mes souhaits !',
      'Oh, que de fleurs fraîches et de pollen partout ! Snif — c’est si joli — atchoum ! — pardonnez mon nez !',
      'A—ATCHOUM ! Quel final palpitant ! Snif — passez-moi un mouchoir, j’en ai les yeux tout brillants d’émotion !',
    ],
    dopey: [
      'Youpiii-hihi ! Boing, boing ! Trois en ligne — regardez tous, je fais une pirouette rigolote !',
      'Oups-la-la, hihi ! En l’air le petit pion, hop-hop et plouf — pile-poil sur la bonne case !',
      'Ouh-là-là, aïe ! Bong ! Mon grand bonnet m’est tombé sur les yeux — tenez bon, les copains !',
      'Houla-la, boing-boing ! La botte du géant m’a fait bondir comme un petit lapin — hihihi !',
      'Hihi ! Regardez les petites bêtes et les fleurs magiques — venez tous tournoyer et sautiller avec moi !',
      'Youpiii, hihihi ! Des pions qui volent et un grand final — bravo, bravo et une révérence rigolote !',
    ],
  },
};

export function getSpeakerName(msg: SnowWhiteMessage, lang: Language): string {
  if (msg.speaker && msg.speaker !== 'snow-white') {
    return DWARF_NAMES[lang][msg.speaker];
  }
  return SNOW_WHITE_NAME[lang];
}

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
      'Frohen Dreikönigstag! Selbst Doc trägt heute eine kleine goldene Krone.',
      'Willkommen an diesem festlichen Januartag! Setze deinen ersten weißen Stein.',
    ],
    valentine: [
      'Alles Liebe zum Valentinstag! Die Zwerge haben rote Bänder um das Brett gebunden.',
      'Herzliche Valentinstagsgrüße aus dem Wald! Lust auf eine freundliche Partie?',
      'Was für ein schöner Valentinstag für ein fröhliches Spiel zwischen Weiß und Schwarz!',
    ],
    aprilFools: [
      'Schönen ersten April! Ich verspreche, die Zwerge verstecken keinen Stein — fast!',
      'Vorsicht, heute ist der erste April! Dopey wollte Tannenzapfen statt Steine nutzen.',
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
      'Silvestergrüße aus dem Wald! Sleepy will heute bis Mitternacht wach bleiben.',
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
      'Joyeuse fête des Rois ! Même Doc porte une petite couronne dorée aujourd’hui.',
      'Bienvenue en cette fête de janvier ! Posez votre premier pion blanc pour commencer.',
    ],
    valentine: [
      'Joyeuse Saint-Valentin ! Les nains ont noué de petits rubans rouges près du plateau.',
      'Douces pensées de la forêt pour la Saint-Valentin ! On joue une jolie partie ?',
      'Quel charmant jour de la Saint-Valentin pour un match amical entre Blanc et Noir !',
    ],
    aprilFools: [
      'Joyeux premier avril ! Promis, les nains ne cacheront pas vos pions… enfin presque !',
      'Attention au poisson d’avril ! Dopey voulait jouer avec des pommes de pin.',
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
      'Belles fêtes de fin d’année ! Sleepy a promis de rester éveillé jusqu’au dernier coup.',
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
      'Der Frühling weckt selbst Sleepy auf! Bereit für eine fröhliche Partie?',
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
      'Le printemps réveille même Sleepy ! Prêt pour une partie joyeuse ?',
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
      'Hallo, kleine Nachteule! Sogar Sleepy blinzelt heute neugierig zum Brett.',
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
      'Coucou, petit oiseau de nuit ! Même Sleepy entrouvre un œil pour nous regarder.',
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
  const welcomeTemplates = MESSAGE_TEMPLATES[lang].welcome;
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
  const fullIdx = ((seq % welcomeTemplates.length) + welcomeTemplates.length) % welcomeTemplates.length;
  return welcomeTemplates[fullIdx]('', '');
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
  if (msg.key === 'dwarfRemark') {
    const dwarf: DwarfId =
      msg.speaker && msg.speaker !== 'snow-white' ? msg.speaker : msg.dwarfId ?? 'doc';
    const rawIdx =
      msg.dwarfSituation !== undefined
        ? DWARF_SITUATION_INDEX[msg.dwarfSituation]
        : msg.variantIndex ?? msg.id;
    const idx = ((rawIdx % DWARF_REMARK_COUNT) + DWARF_REMARK_COUNT) % DWARF_REMARK_COUNT;
    return DWARF_REMARK_LINES[lang][dwarf][idx];
  }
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

