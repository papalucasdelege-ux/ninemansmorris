#!/usr/bin/env node
/**
 * Bakes all 126 offline character-voiced dwarf MP3 clips:
 *   7 dwarfs (each with his own unique Gemini TTS voice + custom Voice Design)
 *   × 6 event-specific sentences:
 *       0 = advantage (mill / double mill / taking the lead)
 *       1 = action    (carrying / moving / placing / blocking a mill)
 *       2 = pressure  (rival mill / capture / trapped / grumpy anger)
 *       3 = giant     (giant footsteps trembling the clearing)
 *       4 = woodland  (clearing wildlife / garden blooms / tree trunks / dancing)
 *       5 = endgame   (flying stones / match victory / defeat / draw)
 *   × 3 languages (en, de, fr)
 * into:
 *   public/audio/dwarfs/{lang}/{dwarf}_{0..5}.mp3
 */
import 'dotenv/config';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { GoogleGenAI } from '@google/genai';

const ROOT = process.cwd();
const OUT_ROOT = path.join(ROOT, 'public', 'audio', 'dwarfs');
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'dwarf_tts_bake-'));

if (!process.env.GEMINI_API_KEY) {
  console.error('Missing GEMINI_API_KEY');
  process.exit(1);
}

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

const MODEL = 'gemini-3.8-flash-tts';

const LANG_CODE = {
  en: 'en-US',
  de: 'de-DE',
  fr: 'fr-FR',
};

// 7 completely distinct individual Gemini TTS voices — zero shared base voices across the 7 dwarfs
const DWARF_VOICE_DESIGN = {
  doc: {
    voice: 'Charon',
    styles: {
      en: 'Scholarly, warm, slightly flustered elderly fairy-tale dwarf professor speaking with polite authority and amusing slight hesitation on his tongue-twisters',
      de: 'Gelehrter, warmherziger, leicht zerstreuter älterer Märchenzwerg-Professor mit höflicher Würde und charmantem kleinen Stolpern über seine Wortspielereien, natürliches Deutsch',
      fr: 'Vieux nain professeur de conte de fées, érudit, chaleureux et légèrement distrait, parlant avec une autorité polie et de charmantes petites hésitations sur ses mots savants, français naturel',
    },
  },
  grumpy: {
    voice: 'Algenib',
    styles: {
      en: 'Gruff, deeply gravelly, raspy, stubborn old fairy-tale dwarf grumbling through his beard with fiery comic irritation',
      de: 'Knurriger, tief rauer, brummiger, sturer alter Märchenzwerg, der grantig und komisch empört in seinen Bart brummelt, natürliches Deutsch',
      fr: 'Vieux nain grognon de conte de fées à la voix grave, très rauque et bourrue, râlant dans sa barbe avec une irritation comique, français naturel',
    },
  },
  happy: {
    voice: 'Sadachbia',
    styles: {
      en: 'Jovial, booming, rosy-cheeked, cheerful fairy-tale dwarf bursting with hearty laughter and festive warmth',
      de: 'Fröhlicher, herzlicher, laut lachender, rotwangiger Märchenzwerg voller ansteckender guter Laune und festlicher Wärme, natürliches Deutsch',
      fr: 'Nain jovial, chaleureux et rieur de conte de fées, débordant de bonne humeur, de rires francs et d’enthousiasme festif, français naturel',
    },
  },
  sleepy: {
    voice: 'Enceladus',
    styles: {
      en: 'Soft, breathy, cozy, unhurried sleepy old fairy-tale dwarf speaking gently through a brief drowsy yawn, warm and half-asleep',
      de: 'Weicher, gemütlicher, sanfter, schläfriger alter Märchenzwerg, der gemächlich und entspannt durch ein kurzes müdes Gähnen spricht, natürliches Deutsch',
      fr: 'Vieux nain doux, paisible et somnolent de conte de fées, parlant tranquillement et chaleureusement à travers un petit bâillement, français naturel',
    },
  },
  bashful: {
    voice: 'Umbriel',
    styles: {
      en: 'Shy, sweet, gentle, soft-spoken fairy-tale dwarf speaking politely with modest shy giggles and warm blushing hesitation',
      de: 'Schüchterner, lieber, sanfter, leise sprechender Märchenzwerg, der bescheiden, höflich und verlegen lächelnd spricht, natürliches Deutsch',
      fr: 'Nain timide, doux, modeste et discret de conte de fées, parlant gentiment avec une hésitation polie et un petit rire gêné, français naturel',
    },
  },
  sneezy: {
    voice: 'Fenrir',
    styles: {
      en: 'Energetic, eager, helpful fairy-tale dwarf with a tickly stuffy nose, sniffing briskly and letting out a big comical cheerful sneeze mid-sentence',
      de: 'Lebhafter, hilfsbereiter Märchenzwerg mit kitzeliger verschnupfter Nase, der kurz schnieft und mitten im Satz ein herrlich komisches Niesen loslässt, natürliches Deutsch',
      fr: 'Nain énergique et serviable de conte de fées au nez chatouilleux et encombré, reniflant vivement et lâchant un grand éternuement comique en pleine phrase, français naturel',
    },
  },
  dopey: {
    voice: 'Puck',
    styles: {
      en: 'Playful, goofy, bouncy, high-spirited whimsical fairy-tale dwarf acrobat bursting with silly giggles and joyful childlike whoops',
      de: 'Verspielter, alberner, fröhlich hüpfender, lebhafter kleiner Märchenzwerg-Akrobat voller lustigem Kichern und kindlicher Begeisterung, natürliches Deutsch',
      fr: 'Petit nain acrobate espiègle, rigolo et bondissant de conte de fées, débordant de petits rires malicieux et d’exclamations joyeuses, français naturel',
    },
  },
};

// 0 = advantage (mill / double mill / lead)
// 1 = action    (carrying / placing / moving / blocking)
// 2 = pressure  (rival mill / capture / trapped / grumpy anger)
// 3 = giant     (giant footsteps shaking the clearing)
// 4 = woodland  (forest wildlife / garden blooms / tree trunks / dancing)
// 5 = endgame   (flying stones / victory / defeat / draw)
const DWARF_LINES = {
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

function encodeWavToMp3(wavBuf, outMp3Path) {
  const wavPath = path.join(TMP_DIR, `tmp_${crypto.randomBytes(10).toString('hex')}.wav`);
  fs.writeFileSync(wavPath, wavBuf);
  try {
    const res = spawnSync(
      'ffmpeg',
      [
        '-y',
        '-i', wavPath,
        '-af',
        'silenceremove=start_periods=1:start_threshold=-46dB:start_silence=0.025,areverse,silenceremove=start_periods=1:start_threshold=-46dB:start_silence=0.04,areverse,loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:st=0:d=0.008',
        '-c:a', 'libmp3lame',
        '-b:a', '48k',
        '-ar', '24000',
        '-ac', '1',
        outMp3Path,
      ],
      { encoding: 'utf8' }
    );
    if (res.status !== 0) {
      throw new Error(`ffmpeg failed: ${res.stderr?.slice(-240)}`);
    }
  } finally {
    try { fs.unlinkSync(wavPath); } catch {}
  }
}

async function generateOne(job) {
  const { lang, dwarf, idx, text, outPath } = job;
  const design = DWARF_VOICE_DESIGN[dwarf];
  const style = design.styles[lang];

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const interaction = await audioAi.interactions.create({
        model: MODEL,
        input: [
          {
            type: 'text',
            text,
            annotations: [
              {
                type: 'speech_metadata',
                style,
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: LANG_CODE[lang],
              voice: design.voice,
            },
          ],
        },
        store: false,
      });

      const data = interaction.output_audio?.data;
      if (!data) {
        throw new Error('No output_audio.data returned');
      }
      const wavBuf = Buffer.from(data, 'base64');
      if (wavBuf.length < 4000) {
        throw new Error(`WAV too short (${wavBuf.length} B)`);
      }
      encodeWavToMp3(wavBuf, outPath);
      const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
      console.log(`  [${lang}] ${dwarf}_${idx}.mp3 (${design.voice}, ${kb} KB)`);
      return true;
    } catch (err) {
      const msg = String(err?.message || err).slice(0, 140);
      console.warn(`  [${lang}] retry ${attempt}/3 ${dwarf}_${idx}: ${msg}`);
      await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }
  return false;
}

async function main() {
  const forceAll = process.argv.includes('--force');
  const dwarfsArg = process.argv.find((a) => a.startsWith('--dwarfs='));
  const forceDwarfs = dwarfsArg
    ? new Set(dwarfsArg.slice('--dwarfs='.length).split(',').map((s) => s.trim()))
    : null;

  const jobs = [];
  for (const lang of ['en', 'de', 'fr']) {
    const dir = path.join(OUT_ROOT, lang);
    fs.mkdirSync(dir, { recursive: true });
    for (const dwarf of Object.keys(DWARF_VOICE_DESIGN)) {
      const lines = DWARF_LINES[lang][dwarf];
      for (let idx = 0; idx < lines.length; idx++) {
        const outPath = path.join(dir, `${dwarf}_${idx}.mp3`);
        const mustForce = forceAll || (forceDwarfs && forceDwarfs.has(dwarf));
        if (!mustForce && fs.existsSync(outPath) && fs.statSync(outPath).size > 1200) {
          continue;
        }
        jobs.push({ lang, dwarf, idx, text: lines[idx], outPath });
      }
    }
  }

  console.log(`Baking ${jobs.length} dwarf voice clips with ${MODEL}...`);
  const CONCURRENCY = 5;
  let failed = 0;
  for (let i = 0; i < jobs.length; i += CONCURRENCY) {
    const wave = jobs.slice(i, i + CONCURRENCY);
    const results = await Promise.all(wave.map((j) => generateOne(j)));
    failed += results.filter((ok) => !ok).length;
  }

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

  try { fs.rmSync(TMP_DIR, { recursive: true, force: true }); } catch {}
  console.log(`\nDONE! ${totalFiles}/126 dwarf MP3 files (${(totalBytes / 1024 / 1024).toFixed(2)} MB), failed=${failed}`);
  if (failed > 0 || totalFiles < 126) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
