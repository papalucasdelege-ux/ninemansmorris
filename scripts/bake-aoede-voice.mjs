#!/usr/bin/env node
import 'dotenv/config';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { GoogleGenAI, Modality } from '@google/genai';

const ROOT = process.cwd();
const OUT_ROOT = path.join(ROOT, 'public', 'audio', 'snow-white');
const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'aoede_live_bake-'));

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
  en: 'You are Snow White, a lively, warm, affectionate 18-year-old fairy-tale princess chatting naturally beside a wooden board game. Speak with smooth, fluent, connected natural English prosody — words blended together effortlessly in one flowing breath, natural contractions, relaxed musical cadence, smiling warmth. NEVER read word-by-word, NEVER pause stiffly between words, NEVER sound robotic or like dictation. Output ONLY the requested spoken words with zero commentary.',
  de: 'Du bist Schneewittchen, eine warmherzige, lebendige 18-jährige Märchenprinzessin, die ganz entspannt und liebevoll bei einer Partie Mühle plaudert. Sprich flüssiges, natürliches, melodisches Deutsch mit geschmeidiger Sprachmelodie und natürlich verbundenen Wörtern in einem weichen Atemzug. Lies NIEMALS Wort für Wort, mache KEINE abgehackten Pausen und klinge niemals roboterhaft oder wie ein Diktat. Gib NUR den gewünschten gesprochenen Text ohne jeden Kommentar wieder.',
  fr: 'Tu es Blanche-Neige, une princesse de conte de fées de 18 ans, chaleureuse, naturelle et souriante, qui discute tranquillement autour d’une partie de jeu du moulin. Parle un français fluide, naturel, lié (liaisons et enchaînements fluides), doux et musical, d’un seul souffle souple. Ne lis JAMAIS mot à mot, ne fais AUCUNE pause rigide entre les mots, et ne sonne jamais robotique. Dis UNIQUEMENT les mots demandés, sans aucun commentaire.',
};

const COORD_KEYS = [
  'a1', 'd1', 'g1', 'b2', 'd2', 'f2', 'c3', 'd3', 'e3',
  'a4', 'b4', 'c4', 'e4', 'f4', 'g4', 'c5', 'd5', 'e5',
  'b6', 'd6', 'f6', 'a7', 'd7', 'g7',
];

// Speak letter + digit briskly as one smooth unit (e.g. "D5", "Dé cinq", "Deh fünf")
const DE_LETTER = { a: 'Ah', b: 'Beh', c: 'Zeh', d: 'Deh', e: 'Eh', f: 'Eff', g: 'Geh' };
const DE_NUM = { 1: 'eins', 2: 'zwei', 3: 'drei', 4: 'vier', 5: 'fünf', 6: 'sechs', 7: 'sieben' };
const FR_LETTER = { a: 'A', b: 'Bé', c: 'Cé', d: 'Dé', e: 'E', f: 'Eff', g: 'Gé' };
const FR_NUM = { 1: 'un', 2: 'deux', 3: 'trois', 4: 'quatre', 5: 'cinq', 6: 'six', 7: 'sept' };

const COORD_TEXT = {
  en: (k) => `${k[0].toUpperCase()}${k[1]}`,
  de: (k) => `${DE_LETTER[k[0]]}-${DE_NUM[k[1]]}`,
  fr: (k) => `${FR_LETTER[k[0]]}-${FR_NUM[k[1]]}`,
};

const CATALOG = {
  en: [
    // Dwarfs (reused across EN, DE, and FR for consistent English names)
    { key: 'dwarf_doc', text: 'Doc', kind: 'name' },
    { key: 'dwarf_grumpy', text: 'Grumpy', kind: 'name' },
    { key: 'dwarf_happy', text: 'Happy', kind: 'name' },
    { key: 'dwarf_sleepy', text: 'Sleepy', kind: 'name' },
    { key: 'dwarf_bashful', text: 'Bashful', kind: 'name' },
    { key: 'dwarf_sneezy', text: 'Sneezy', kind: 'name' },
    { key: 'dwarf_dopey', text: 'Dopey', kind: 'name' },
    // Coordinates
    ...COORD_KEYS.map((k) => ({ key: `coord_${k}`, text: COORD_TEXT.en(k), kind: 'coord' })),
    // Welcomes
    { key: 'welcome_0', text: 'Hello there! The Seven Dwarfs can’t wait to carry every piece for me.' },
    { key: 'welcome_1', text: 'Welcome to our cozy table in the woods! Go ahead and place your first piece whenever you’re ready.' },
    { key: 'welcome_2', text: 'How wonderful to have you in our clearing! Shall we enjoy a friendly game together?' },
    // Thinking
    { key: 'thinking_0_suf', text: 'come closer, let’s check every line together.' },
    { key: 'thinking_1', text: 'Give me just a second to peek at the board and find a clever spot.' },
    { key: 'thinking_2', text: 'Oh, you’re keeping me on my toes! Let me think for a moment.' },
    // Dynamic move pieces
    { key: 'place_0_mid', text: 'would you carry this piece over to', kind: 'cont' },
    { key: 'place_1_pre', text: 'Nice and steady,', kind: 'cont' },
    { key: 'place_1_mid', text: 'let’s set our piece on', kind: 'cont' },
    { key: 'place_2_pre', text: 'Off you go,', kind: 'cont' },
    { key: 'place_2_mid', text: 'let’s place it right on', kind: 'cont' },
    { key: 'move_0_mid', text: 'slide that piece gently across to', kind: 'cont' },
    { key: 'move_1_pre', text: 'There you go,', kind: 'cont' },
    { key: 'move_1_mid', text: 'let’s move our piece to', kind: 'cont' },
    { key: 'move_2_pre', text: 'Good job,', kind: 'cont' },
    { key: 'move_2_mid', text: 'that opens up a lovely line at', kind: 'cont' },
    { key: 'throw_0_pre', text: 'We’re down to three pieces, so toss it over to', kind: 'cont' },
    { key: 'throw_1_pre', text: 'Up and over the board — catch it right on', kind: 'cont' },
    { key: 'throw_2_pre', text: 'Watch the sky,', kind: 'cont' },
    { key: 'throw_2_mid', text: 'that piece is flying straight to', kind: 'cont' },
    { key: 'mill_0_pre', text: 'Three in a row at', kind: 'cont' },
    { key: 'mill_0_mid', text: 'Come on and dance,', kind: 'cont' },
    { key: 'mill_1_pre', text: 'We made a mill right at', kind: 'cont' },
    { key: 'mill_1_mid', text: 'Which piece should we take?' },
    { key: 'mill_2_pre', text: 'How lovely,', kind: 'cont' },
    { key: 'mill_2_mid', text: 'just lined up three at', kind: 'cont' },
    { key: 'doubleMill_0_pre', text: 'A double mill right at', kind: 'cont' },
    { key: 'doubleMill_0_mid', text: 'Even Grumpy has to smile at that!' },
    { key: 'doubleMill_1_pre', text: 'Oh, marvelous,', kind: 'cont' },
    { key: 'doubleMill_1_mid', text: 'two mills at once on', kind: 'cont' },
    { key: 'doubleMill_2_pre', text: 'Two mills blooming side by side at', kind: 'cont' },
    { key: 'capture_0_mid', text: 'gently tuck that piece away from', kind: 'cont' },
    { key: 'capture_1_pre', text: 'Thank you,', kind: 'cont' },
    { key: 'capture_1_mid', text: 'clearing', kind: 'cont' },
    { key: 'capture_1_suf', text: 'gives us some breathing room.' },
    { key: 'capture_2_pre', text: 'No hard feelings!', kind: 'cont' },
    { key: 'capture_2_mid', text: 'let’s lift the piece off', kind: 'cont' },
    // Reactions & Endings
    { key: 'playerMill_0', text: 'Oh, what a clever mill! Even Doc is adjusting his spectacles!' },
    { key: 'playerMill_1', text: 'Bravo! Three pieces lined up straight as pine trees.' },
    { key: 'playerMill_2', text: 'Goodness, you caught me napping! That was a lovely mill.' },
    { key: 'playerCapture_0_pre', text: 'Oh dear,', kind: 'cont' },
    { key: 'playerCapture_0_suf', text: 'go comfort our poor piece by the edge of the board.' },
    { key: 'playerCapture_1', text: 'A fair capture indeed! I’ll have to watch the board even more closely.' },
    { key: 'playerCapture_2', text: 'Ouch, well played! Nothing gets past those sharp eyes of yours.' },
    { key: 'grumpyAnger_0', text: 'Grumpy, take a deep breath — the poor wooden board didn’t steal our piece!' },
    { key: 'grumpyAnger_1', text: 'Oh, Grumpy, count to ten and put that pickaxe down before we run out of wood!' },
    { key: 'grumpyAnger_2', text: 'Easy now, Grumpy! A gentle heart plays a much wiser game than a grumpy swing.' },
    { key: 'desperation_0', text: 'Oh my goodness, you’re really cornering us now! My poor heart can barely keep up!', kind: 'desperate' },
    { key: 'desperation_1', text: 'Mercy, please! Every time I look at the board, I have fewer pieces left to save!', kind: 'desperate' },
    { key: 'desperation_2', text: 'I don’t think even the Seven Dwarfs can save us from a player as sharp as you!', kind: 'desperate' },
    { key: 'flyingStart_0', text: 'Down to three pieces — now the dwarfs get to toss them right across the board!' },
    { key: 'flyingStart_1', text: 'Only three left for us! Hold onto your hat, because our pieces are ready to fly!' },
    { key: 'flyingStart_2', text: 'Now things get lively! With three pieces left, we can leap anywhere we like!' },
    { key: 'mill_3', text: 'Oh, hooray! Three in a line — Happy is practically floating with joy!', kind: 'happy' },
    { key: 'mill_4', text: 'A neat little mill right before our eyes! The songbirds are cheering too!', kind: 'happy' },
    { key: 'mill_5', text: 'What a sparkling row! Even Sleepy opened both eyes for that one!', kind: 'happy' },
    { key: 'mill_6', text: 'Look at that lovely alignment — Bashful is blushing with pride!', kind: 'happy' },
    { key: 'mill_7', text: 'Three cozy pieces standing hand in hand! That calls for a happy little twirl!', kind: 'happy' },
    { key: 'doubleMill_3', text: 'Two mills at once! Oh, my heart is dancing right alongside the dwarfs!', kind: 'happy' },
    { key: 'doubleMill_4', text: 'Goodness me, a double delight! Doc says that belongs in the storybook!', kind: 'happy' },
    { key: 'doubleMill_5', text: 'Twice the magic in one clever turn — listen to the clearing cheering!', kind: 'happy' },
    { key: 'doubleMill_6', text: 'Double sparkle on the wooden board! Even Sneezy forgot to sneeze!', kind: 'happy' },
    { key: 'doubleMill_7', text: 'Oh, what a dazzling twin mill! I can scarcely believe our good luck!', kind: 'happy' },
    { key: 'capture_3', text: 'Sweet and tidy! One less piece for us to worry about.', kind: 'happy' },
    { key: 'capture_4', text: 'Nicely gathered! The table feels a whole lot friendlier now.', kind: 'happy' },
    { key: 'capture_5', text: 'Oh, what a helpful capture — momentum is swinging our way!', kind: 'happy' },
    { key: 'capture_6', text: 'Off to the clearing side it goes, ever so gently!', kind: 'happy' },
    { key: 'capture_7', text: 'That opens up the board beautifully! Thank you, forest fortune!', kind: 'happy' },
    { key: 'playerMill_3', text: 'Oh, my stars! I didn’t see that mill sneaking up on us at all!', kind: 'worried' },
    { key: 'playerMill_4', text: 'Goodness, what a sharp move — the dwarfs are all gasping behind the rail!', kind: 'worried' },
    { key: 'playerMill_5', text: 'Uh-oh, three in a row against us! We’ll have to look twice as closely now.', kind: 'worried' },
    { key: 'playerMill_6', text: 'Oh dear, you wove that mill together like woodland magic!', kind: 'worried' },
    { key: 'playerMill_7', text: 'Well, fiddle-de-dee! You built a mill right under our noses!', kind: 'worried' },
    { key: 'playerCapture_3', text: 'Oh, farewell, little piece! Try to stay cozy on the grassy edge.', kind: 'worried' },
    { key: 'playerCapture_4', text: 'My goodness, you plucked that one right off the board before I blinked!', kind: 'worried' },
    { key: 'playerCapture_5', text: 'Oh no, another piece slips away! Bashful is hiding behind his hands.', kind: 'worried' },
    { key: 'playerCapture_6', text: 'Oof, that stings a tiny bit! I really should have guarded that corner.', kind: 'worried' },
    { key: 'playerCapture_7', text: 'Away goes our stone! Keep cheering, dwarfs, we’re not finished yet!', kind: 'worried' },
    { key: 'grumpyAnger_3', text: 'Now now, Grumpy, banging on the board won’t magically bring our piece back!', kind: 'worried' },
    { key: 'grumpyAnger_4', text: 'Grumpy, please spare the oak! We’ll need this table for our rematch.', kind: 'worried' },
    { key: 'grumpyAnger_5', text: 'Hush now, Grumpy — puffing your cheeks like a frog won’t frighten the opponent!', kind: 'worried' },
    { key: 'grumpyAnger_6', text: 'Oh, Grumpy, put that temper in your pocket before you wake the owls!', kind: 'worried' },
    { key: 'grumpyAnger_7', text: 'Careful, Grumpy! Doc just spent all morning polishing that corner.', kind: 'worried' },
    { key: 'desperation_3', text: 'Oh, my poor nerves! Every path I look down seems closed right in front of us!', kind: 'desperate' },
    { key: 'desperation_4', text: 'Help, somebody! The board feels ten times smaller than it did a minute ago!', kind: 'desperate' },
    { key: 'desperation_5', text: 'Oh dear me, I’m running out of clever tricks fast — you play like a grandmaster!', kind: 'desperate' },
    { key: 'desperation_6', text: 'Wait, wait — give a poor princess one tiny breathing space to think!', kind: 'desperate' },
    { key: 'desperation_7', text: 'Even Doc’s spectacles are steaming up! We’re hanging on by a single pine needle!', kind: 'desperate' },
    { key: 'flyingStart_3', text: 'Down to our final three! Well, if we must dance on a tightrope, let’s fly high!', kind: 'worried' },
    { key: 'flyingStart_4', text: 'Three brave stones left — wish us luck, because every jump counts now!', kind: 'worried' },
    { key: 'flyingStart_5', text: 'Goodness, we’re on our very last wing! Time for the dwarfs to throw with all their hearts!', kind: 'worried' },
    { key: 'flyingStart_6', text: 'Only three left standing! Oh, my heart is racing — watch where we land next!', kind: 'worried' },
    { key: 'flyingStart_7', text: 'Not a single piece to spare now — at least the whole wide board is ours to leap!', kind: 'worried' },
    { key: 'mill_3', text: 'Oh, hooray! Three in a line — Happy is practically floating with joy!', kind: 'happy' },
    { key: 'mill_4', text: 'A neat little mill right before our eyes! The songbirds are cheering too!', kind: 'happy' },
    { key: 'mill_5', text: 'What a sparkling row! Even Sleepy opened both eyes for that one!', kind: 'happy' },
    { key: 'mill_6', text: 'Look at that lovely alignment — Bashful is blushing with pride!', kind: 'happy' },
    { key: 'mill_7', text: 'Three cozy pieces standing hand in hand! That calls for a happy little twirl!', kind: 'happy' },
    { key: 'doubleMill_3', text: 'Two mills at once! Oh, my heart is dancing right alongside the dwarfs!', kind: 'happy' },
    { key: 'doubleMill_4', text: 'Goodness me, a double delight! Doc says that belongs in the storybook!', kind: 'happy' },
    { key: 'doubleMill_5', text: 'Twice the magic in one clever turn — listen to the clearing cheering!', kind: 'happy' },
    { key: 'doubleMill_6', text: 'Double sparkle on the wooden board! Even Sneezy forgot to sneeze!', kind: 'happy' },
    { key: 'doubleMill_7', text: 'Oh, what a dazzling twin mill! I can scarcely believe our good luck!', kind: 'happy' },
    { key: 'capture_3', text: 'Sweet and tidy! One less piece for us to worry about.', kind: 'happy' },
    { key: 'capture_4', text: 'Nicely gathered! The table feels a whole lot friendlier now.', kind: 'happy' },
    { key: 'capture_5', text: 'Oh, what a helpful capture — momentum is swinging our way!', kind: 'happy' },
    { key: 'capture_6', text: 'Off to the clearing side it goes, ever so gently!', kind: 'happy' },
    { key: 'capture_7', text: 'That opens up the board beautifully! Thank you, forest fortune!', kind: 'happy' },
    { key: 'playerMill_3', text: 'Oh, my stars! I didn’t see that mill sneaking up on us at all!', kind: 'worried' },
    { key: 'playerMill_4', text: 'Goodness, what a sharp move — the dwarfs are all gasping behind the rail!', kind: 'worried' },
    { key: 'playerMill_5', text: 'Uh-oh, three in a row against us! We’ll have to look twice as closely now.', kind: 'worried' },
    { key: 'playerMill_6', text: 'Oh dear, you wove that mill together like woodland magic!', kind: 'worried' },
    { key: 'playerMill_7', text: 'Well, fiddle-de-dee! You built a mill right under our noses!', kind: 'worried' },
    { key: 'playerCapture_3', text: 'Oh, farewell, little piece! Try to stay cozy on the grassy edge.', kind: 'worried' },
    { key: 'playerCapture_4', text: 'My goodness, you plucked that one right off the board before I blinked!', kind: 'worried' },
    { key: 'playerCapture_5', text: 'Oh no, another piece slips away! Bashful is hiding behind his hands.', kind: 'worried' },
    { key: 'playerCapture_6', text: 'Oof, that stings a tiny bit! I really should have guarded that corner.', kind: 'worried' },
    { key: 'playerCapture_7', text: 'Away goes our stone! Keep cheering, dwarfs, we’re not finished yet!', kind: 'worried' },
    { key: 'grumpyAnger_3', text: 'Now now, Grumpy, banging on the board won’t magically bring our piece back!', kind: 'worried' },
    { key: 'grumpyAnger_4', text: 'Grumpy, please spare the oak! We’ll need this table for our rematch.', kind: 'worried' },
    { key: 'grumpyAnger_5', text: 'Hush now, Grumpy — puffing your cheeks like a frog won’t frighten the opponent!', kind: 'worried' },
    { key: 'grumpyAnger_6', text: 'Oh, Grumpy, put that temper in your pocket before you wake the owls!', kind: 'worried' },
    { key: 'grumpyAnger_7', text: 'Careful, Grumpy! Doc just spent all morning polishing that corner.', kind: 'worried' },
    { key: 'desperation_3', text: 'Oh, my poor nerves! Every path I look down seems closed right in front of us!', kind: 'desperate' },
    { key: 'desperation_4', text: 'Help, somebody! The board feels ten times smaller than it did a minute ago!', kind: 'desperate' },
    { key: 'desperation_5', text: 'Oh dear me, I’m running out of clever tricks fast — you play like a grandmaster!', kind: 'desperate' },
    { key: 'desperation_6', text: 'Wait, wait — give a poor princess one tiny breathing space to think!', kind: 'desperate' },
    { key: 'desperation_7', text: 'Even Doc’s spectacles are steaming up! We’re hanging on by a single pine needle!', kind: 'desperate' },
    { key: 'flyingStart_3', text: 'Down to our final three! Well, if we must dance on a tightrope, let’s fly high!', kind: 'worried' },
    { key: 'flyingStart_4', text: 'Three brave stones left — wish us luck, because every jump counts now!', kind: 'worried' },
    { key: 'flyingStart_5', text: 'Goodness, we’re on our very last wing! Time for the dwarfs to throw with all their hearts!', kind: 'worried' },
    { key: 'flyingStart_6', text: 'Only three left standing! Oh, my heart is racing — watch where we land next!', kind: 'worried' },
    { key: 'flyingStart_7', text: 'Not a single piece to spare now — at least the whole wide board is ours to leap!', kind: 'worried' },
    { key: 'win_0', text: 'Hurrah! All Seven Dwarfs are cheering across the clearing. Thank you for such a lovely match!' },
    { key: 'win_1', text: 'What a joyful win! Come back and play with us in the woods anytime.' },
    { key: 'win_2', text: 'We did it! The birds are singing and the dwarfs are dancing — fancy a rematch soon?' },
    { key: 'lose_0', text: 'Well played! You outsmarted us fair and square, and the dwarfs are clapping for you!' },
    { key: 'lose_1', text: 'Congratulations! That was truly brilliant — even Grumpy tips his cap to you!' },
    { key: 'lose_2', text: 'You won! Thank you for such a warm game; I promise I’ll practice harder next time!' },
    { key: 'draw_0', text: 'A peaceful tie! The dwarfs tip their caps to you!' },
    { key: 'draw_1', text: 'Neither side could outwit the other! How about a warm cup of tea to celebrate?' },
    { key: 'draw_2', text: 'A friendly draw in the forest! You matched every single move we made.' },
    { key: 'takingLead_0', text: 'Ooh, look at the board now — we’re pulling ahead by a cozy little margin!', kind: 'happy' },
    { key: 'takingLead_1', text: 'Happy is doing a tiny jig! Things are tipping warmly in our favor!', kind: 'happy' },
    { key: 'takingLead_2', text: 'My goodness, we’re ahead on pieces! Let’s keep our wits sharp and play kindly.', kind: 'happy' },
    { key: 'takingLead_3', text: 'Even Doc’s spectacles are sparkling — we’ve found a lovely rhythm!', kind: 'happy' },
    { key: 'millBlocked_0', text: 'Phew! Just in time — I slipped right into that mill before it closed!', kind: 'happy' },
    { key: 'millBlocked_1', text: 'Aha! Spotted that clever line and gently stepped across the doorway!', kind: 'happy' },
    { key: 'millBlocked_2', text: 'Goodness, that was close! Even Grumpy nodded at that timely block!', kind: 'happy' },
    { key: 'millBlocked_3', text: 'Not this time, my friend! I tucked a stone right between those two.', kind: 'happy' },
    { key: 'nearlyTrapped_0', text: 'Oh dear, you’re squeezing our elbows in — we barely have room to slide!', kind: 'worried' },
    { key: 'nearlyTrapped_1', text: 'My goodness, every path feels crowded! I have to pick my next step very carefully!', kind: 'worried' },
    { key: 'nearlyTrapped_2', text: 'Uh-oh, our little stones are getting hemmed in — Sleepy, wake up and help us look!', kind: 'worried' },
    { key: 'nearlyTrapped_3', text: 'Oh, this is getting snug! One tiny opening left, so let’s tiptoe through it!', kind: 'worried' },
    // Additional offline variants (indices 3..5 / 4..5)
    { key: 'welcome_3', text: 'Do pull up a mossy stump and make yourself at home! The teapot is warm and the board is set.' },
    { key: 'welcome_4', text: 'Oh, marvellous — a challenger has found our little glade! Best of luck, my friend.' },
    { key: 'welcome_5', text: 'Mind the acorns on the bench and take your time — there’s nothing sweeter than a calm woodland match.' },
    { key: 'thinking_3', text: 'Right then, let me put my thinking cap on before the owls grow impatient.' },
    { key: 'thinking_4_pre', text: 'Hold my lantern steady,', kind: 'cont' },
    { key: 'thinking_4_suf', text: 'I believe I see a cheeky little idea.' },
    { key: 'thinking_5', text: 'Hmm, this position is as knotty as an old oak root! Just a twinkling while I ponder.' },
    { key: 'place_3_pre', text: 'Mind the fresh paint,', kind: 'cont' },
    { key: 'place_3_mid', text: 'and pop this piece neatly onto', kind: 'cont' },
    { key: 'place_4_pre', text: 'A splendid little perch at', kind: 'cont' },
    { key: 'place_4_mid', text: 'would you do the honours,', kind: 'cont' },
    { key: 'place_5_pre', text: 'Right over to', kind: 'cont' },
    { key: 'place_5_mid', text: 'please,', kind: 'cont' },
    { key: 'place_5_suf', text: 'That feels wonderfully tidy.' },
    { key: 'move_3_pre', text: 'Smooth as silk across the grain,', kind: 'cont' },
    { key: 'move_3_mid', text: 'right into', kind: 'cont' },
    { key: 'move_4_pre', text: 'Step lively,', kind: 'cont' },
    { key: 'move_4_mid', text: 'let’s wander over to', kind: 'cont' },
    { key: 'move_4_suf', text: 'and see what unfolds.' },
    { key: 'move_5_pre', text: 'Just a dainty nudge into', kind: 'cont' },
    { key: 'move_5_suf', text: 'jolly good teamwork!' },
    { key: 'throw_3_pre', text: 'Ready, steady, airborne! Plop it softly onto', kind: 'cont' },
    { key: 'throw_4_pre', text: 'Over the branches and down on', kind: 'cont' },
    { key: 'throw_4_mid', text: 'mind your hat,', kind: 'cont' },
    { key: 'throw_5_pre', text: 'Give it a cheerful loft straight for', kind: 'cont' },
    { key: 'throw_5_suf', text: 'fingers crossed!' },
    { key: 'takingLead_4', text: 'Splendid teamwork, dwarfs! A gentle lead, though we shan’t get cocky just yet.', kind: 'happy' },
    { key: 'takingLead_5', text: 'Well, bless my bonnet, the wind in the pines is blowing our way!', kind: 'happy' },
    { key: 'millBlocked_4', text: 'Oh, what a narrow squeak! One blink later and you’d have had us!', kind: 'happy' },
    { key: 'millBlocked_5', text: 'Popped right into the gap like a cheeky little robin — safe for now!', kind: 'happy' },
    { key: 'nearlyTrapped_4', text: 'Goodness gracious, I feel like a hedgehog in a teacup — scarcely space to turn!', kind: 'worried' },
    { key: 'nearlyTrapped_5', text: 'Careful now, dwarfs — one wrong turn and we’ll be boxed in tighter than a honey jar!', kind: 'worried' },
    { key: 'win_3', text: 'Oh, splendid game! Shall we pour a warm cup of elderflower tea and go again?', kind: 'happy' },
    { key: 'win_4', text: 'Goodness, what a thrilling finish! You made us earn every single mill today.', kind: 'happy' },
    { key: 'win_5', text: 'Hip hip hurrah! Even the squirrels are applauding — thank you for playing so kindly!', kind: 'happy' },
    { key: 'lose_3', text: 'Bravo, my friend! Not a single trick slipped past you — a thoroughly deserved victory!' },
    { key: 'lose_4', text: 'Oh, hats off to you! Doc is already scribbling notes from your clever finish.' },
    { key: 'lose_5', text: 'Marvellously done! Come back whenever you like and give us a chance for revenge!' },
    { key: 'draw_3', text: 'Well met, evenly matched! The clearing couldn’t possibly ask for a fairer ending.' },
    { key: 'draw_4', text: 'A proper gentleman’s draw! Both sides defended like woodland guardians.' },
    { key: 'draw_5', text: 'Stalemate under the oaks — shall we play a decider to settle the score?' },
    { key: 'giantSteps_0', text: 'Goodness me, do you feel the ground shaking? A giant must be passing through our woods!', kind: 'worried' },
    { key: 'giantSteps_1', text: 'Hold onto your hats, dwarfs — those booming footsteps sound ten times taller than the oaks!', kind: 'worried' },
    { key: 'giantSteps_2', text: 'Oh, heavens! Step aside everyone, before that giant’s boot squashes our little board!', kind: 'worried' },
  ],
  de: [
    // Coordinates
    ...COORD_KEYS.map((k) => ({ key: `coord_${k}`, text: COORD_TEXT.de(k), kind: 'coord' })),
    // Welcomes
    { key: 'welcome_0', text: 'Hallo! Die sieben Zwerge tragen jeden Stein für mich.' },
    { key: 'welcome_1', text: 'Willkommen an unserem Tisch im Wald! Setz einfach deinen ersten Stein, wann immer du magst.' },
    { key: 'welcome_2', text: 'Wie schön, dass du auf unserer Lichtung bist! Wollen wir eine freundliche Partie spielen?' },
    // Thinking
    { key: 'thinking_0_suf', text: 'komm mal kurz her, wir schauen uns jede Linie in Ruhe an.' },
    { key: 'thinking_1', text: 'Gib mir einen kleinen Moment, ich suche uns ein kluges Plätzchen aus.' },
    { key: 'thinking_2', text: 'Oh, du machst es mir wirklich nicht leicht! Lass mich kurz nachdenken.' },
    // Dynamic move pieces
    { key: 'place_0_mid', text: 'bring diesen Stein bitte sanft nach', kind: 'cont' },
    { key: 'place_1_pre', text: 'Ganz ruhig,', kind: 'cont' },
    { key: 'place_1_mid', text: 'leg unseren Stein genau auf', kind: 'cont' },
    { key: 'place_2_pre', text: 'Los geht’s,', kind: 'cont' },
    { key: 'place_2_mid', text: 'setz ihn direkt auf', kind: 'cont' },
    { key: 'move_0_mid', text: 'schieb den Stein ganz vorsichtig rüber nach', kind: 'cont' },
    { key: 'move_1_pre', text: 'Sehr schön,', kind: 'cont' },
    { key: 'move_1_mid', text: 'begleite unseren Stein bis nach', kind: 'cont' },
    { key: 'move_2_pre', text: 'Gut geschoben,', kind: 'cont' },
    { key: 'move_2_mid', text: 'schöne Wege öffnen sich bei', kind: 'cont' },
    { key: 'throw_0_pre', text: 'Nur noch drei Steine, also wirf ihn einfach rüber nach', kind: 'cont' },
    { key: 'throw_1_pre', text: 'Hoch über das ganze Brett — fang ihn genau auf', kind: 'cont' },
    { key: 'throw_2_pre', text: 'Schau nach oben,', kind: 'cont' },
    { key: 'throw_2_mid', text: 'unser Stein fliegt geradewegs nach', kind: 'cont' },
    { key: 'mill_0_pre', text: 'Drei in einer Reihe bei', kind: 'cont' },
    { key: 'mill_0_mid', text: 'Komm schon, tanz los,', kind: 'cont' },
    { key: 'mill_1_pre', text: 'Eine Mühle auf', kind: 'cont' },
    { key: 'mill_1_mid', text: 'Welchen Stein nehmen wir wohl?' },
    { key: 'mill_2_pre', text: 'Wie wunderbar,', kind: 'cont' },
    { key: 'mill_2_mid', text: 'hat drei Steine vereint bei', kind: 'cont' },
    { key: 'doubleMill_0_pre', text: 'Eine echte Zwickmühle auf', kind: 'cont' },
    { key: 'doubleMill_0_mid', text: 'Da lächelt sogar Grumpy!' },
    { key: 'doubleMill_1_pre', text: 'Wunderbar,', kind: 'cont' },
    { key: 'doubleMill_1_mid', text: 'gleich zwei Mühlen auf einmal bei', kind: 'cont' },
    { key: 'doubleMill_2_pre', text: 'Schau nur, gleich zwei Mühlen zugleich bei', kind: 'cont' },
    { key: 'capture_0_mid', text: 'nimm den Stein bitte sanft weg von', kind: 'cont' },
    { key: 'capture_1_pre', text: 'Danke,', kind: 'cont' },
    { key: 'capture_1_mid', text: 'das Feld', kind: 'cont' },
    { key: 'capture_1_suf', text: 'gibt uns wieder etwas Luft.' },
    { key: 'capture_2_pre', text: 'Nicht böse sein!', kind: 'cont' },
    { key: 'capture_2_mid', text: 'räum den Stein einfach weg von', kind: 'cont' },
    // Reactions & Endings
    { key: 'playerMill_0', text: 'Oh, was für eine kluge Mühle! Selbst Doc richtet sich die Brille!' },
    { key: 'playerMill_1', text: 'Bravo! Drei Steine, so gerade wie die Tannen im Wald.' },
    { key: 'playerMill_2', text: 'Ach herrje, da hast du mich erwischt! Wirklich eine schöne Mühle.' },
    { key: 'playerCapture_0_pre', text: 'Oh je,', kind: 'cont' },
    { key: 'playerCapture_0_suf', text: 'geh mal schnell unseren Stein am Rand trösten.' },
    { key: 'playerCapture_1', text: 'Ein fairer Zug! Jetzt muss ich noch ein bisschen besser aufpassen.' },
    { key: 'playerCapture_2', text: 'Autsch, gut gesehen! Dir entgeht wirklich nichts auf dem Brett.' },
    { key: 'grumpyAnger_0', text: 'Grumpy, atme erstmal tief durch — das arme Holzbrett hat unseren Stein doch gar nicht genommen!' },
    { key: 'grumpyAnger_1', text: 'Ach, Grumpy, zähl bis zehn und leg die Spitzhacke weg, bevor unser Brett zerbricht!' },
    { key: 'grumpyAnger_2', text: 'Immer mit der Ruhe, Grumpy! Mit einem ruhigen Herzen spielt man viel klüger als mit Wut.' },
    { key: 'desperation_0', text: 'Ach du meine Güte, du drängst uns wirklich in die Enge! Mein armes Herz klopft schon ganz wild!', kind: 'desperate' },
    { key: 'desperation_1', text: 'Hab doch ein kleines bisschen Erbarmen! Mit jedem Zug bleiben uns weniger Steine übrig!', kind: 'desperate' },
    { key: 'desperation_2', text: 'Ich fürchte, selbst alle sieben Zwerge können uns gegen so kluge Züge kaum noch retten!', kind: 'desperate' },
    { key: 'flyingStart_0', text: 'Nur noch drei Steine — jetzt dürfen die Zwerge sie quer übers Brett werfen!' },
    { key: 'flyingStart_1', text: 'Nur noch drei für uns! Halt deinen Hut fest, gleich fliegen die Steine!' },
    { key: 'flyingStart_2', text: 'Jetzt wird es richtig spannend! Mit drei Steinen dürfen wir überall hinspringen!' },
    { key: 'mill_3', text: 'Oh, hurra! Drei in einer Reihe — Happy schwebt vor lauter Freude!', kind: 'happy' },
    { key: 'mill_4', text: 'Eine feine kleine Mühle direkt vor unseren Augen! Sogar die Singvögel jubeln!', kind: 'happy' },
    { key: 'mill_5', text: 'Was für eine glänzende Reihe! Selbst Sleepy hat beide Augen aufgemacht!', kind: 'happy' },
    { key: 'mill_6', text: 'Schau nur diese hübsche Linie an — Bashful wird ganz rot vor Stolz!', kind: 'happy' },
    { key: 'mill_7', text: 'Drei Steine stehen Hand in Hand zusammen! Dafür drehen wir gleich eine kleine Runde!', kind: 'happy' },
    { key: 'doubleMill_3', text: 'Zwei Mühlen auf einmal! Oh, mein Herz tanzt gleich mit den Zwergen mit!', kind: 'happy' },
    { key: 'doubleMill_4', text: 'Meine Güte, doppeltes Glück! Doc sagt, das gehört ins Märchenbuch!', kind: 'happy' },
    { key: 'doubleMill_5', text: 'Doppelter Zauber in einem klugen Zug — hör nur, wie die Lichtung jubelt!', kind: 'happy' },
    { key: 'doubleMill_6', text: 'Doppelter Glanz auf dem Holzbrett! Selbst Sneezy hat das Niesen vergessen!', kind: 'happy' },
    { key: 'doubleMill_7', text: 'Oh, was für eine prachtvolle Doppelmühle! Ich kann unser Glück kaum fassen!', kind: 'happy' },
    { key: 'capture_3', text: 'Schön und ordentlich! Ein Stein weniger, um den wir uns sorgen müssen.', kind: 'happy' },
    { key: 'capture_4', text: 'Sauber eingesammelt! Das Spielfeld fühlt sich gleich viel freundlicher an.', kind: 'happy' },
    { key: 'capture_5', text: 'Oh, was für ein hilfreicher Schlag — das Glück dreht sich zu uns!', kind: 'happy' },
    { key: 'capture_6', text: 'Ganz behutsam an den Rand der Lichtung damit!', kind: 'happy' },
    { key: 'capture_7', text: 'Das öffnet das Brett wunderbar! Danke, liebes Waldglück!', kind: 'happy' },
    { key: 'playerMill_3', text: 'Ach du lieber Himmel! Diese Mühle habe ich wirklich nicht kommen sehen!', kind: 'worried' },
    { key: 'playerMill_4', text: 'Meine Güte, welch scharfer Zug — alle Zwerge schnappen hinter dem Rand nach Luft!', kind: 'worried' },
    { key: 'playerMill_5', text: 'Oh weh, drei in einer Reihe gegen uns! Jetzt müssen wir doppelt so gut aufpassen.', kind: 'worried' },
    { key: 'playerMill_6', text: 'Ach je, diese Mühle hast du wie mit Waldzauber zusammengestrickt!', kind: 'worried' },
    { key: 'playerMill_7', text: 'Na sowas! Eine Mühle direkt vor unserer Nase gebaut!', kind: 'worried' },
    { key: 'playerCapture_3', text: 'Ach, leb wohl, kleiner Stein! Mach’s dir gemütlich am grünen Rand.', kind: 'worried' },
    { key: 'playerCapture_4', text: 'Meine Güte, den hast du weggepflückt, noch ehe ich blinzeln konnte!', kind: 'worried' },
    { key: 'playerCapture_5', text: 'Oh nein, schon wieder ein Stein fort! Bashful hält sich die Hände vor die Augen.', kind: 'worried' },
    { key: 'playerCapture_6', text: 'Uff, das zwickt ein kleines bisschen! Diese Ecke hätte ich besser schützen sollen.', kind: 'worried' },
    { key: 'playerCapture_7', text: 'Weg ist unser Stein! Feuert uns weiter an, Zwerge, noch ist nichts verloren!', kind: 'worried' },
    { key: 'grumpyAnger_3', text: 'Nun aber, Grumpy, aufs Brett klopfen zaubert unseren Stein auch nicht zurück!', kind: 'worried' },
    { key: 'grumpyAnger_4', text: 'Grumpy, schon die gute Eiche! Wir brauchen den Tisch doch noch für die Revanche.', kind: 'worried' },
    { key: 'grumpyAnger_5', text: 'Still jetzt, Grumpy — aufgeblasene Backen machen unserem Gegner keine Angst!', kind: 'worried' },
    { key: 'grumpyAnger_6', text: 'Ach, Grumpy, steck deinen Ärger ein, sonst weckst du noch alle Eulen!', kind: 'worried' },
    { key: 'grumpyAnger_7', text: 'Vorsicht, Grumpy! Doc hat diese Ecke heute früh erst blitzblank poliert.', kind: 'worried' },
    { key: 'desperation_3', text: 'Oh, meine armen Nerven! Jeder Weg, den ich sehe, ist plötzlich versperrt!', kind: 'desperate' },
    { key: 'desperation_4', text: 'Hilfe! Das Brett fühlt sich zehnmal kleiner an als noch vor einer Minute!', kind: 'desperate' },
    { key: 'desperation_5', text: 'Ach herrje, mir gehen die klugen Tricks aus — du spielst wie ein Großmeister!', kind: 'desperate' },
    { key: 'desperation_6', text: 'Warte, warte — lass einer armen Prinzessin nur einen winzigen Atemzug zum Nachdenken!', kind: 'desperate' },
    { key: 'desperation_7', text: 'Selbst Docs Brille beschlägt schon! Wir hängen nur noch an einer einzigen Tannennadel!', kind: 'desperate' },
    { key: 'flyingStart_3', text: 'Nur noch unsere letzten drei! Wenn es schon eng wird, fliegen wir eben hoch hinaus!', kind: 'worried' },
    { key: 'flyingStart_4', text: 'Drei tapfere Steine bleiben noch — drück uns die Daumen, jetzt zählt jeder Sprung!', kind: 'worried' },
    { key: 'flyingStart_5', text: 'Meine Güte, wir spielen auf dem letzten Flügel! Werft mit ganzem Herzen, Zwerge!', kind: 'worried' },
    { key: 'flyingStart_6', text: 'Nur noch drei übrig! Mein Herz klopft ganz schnell — schau nur, wohin wir springen!', kind: 'worried' },
    { key: 'flyingStart_7', text: 'Kein einziger Stein darf mehr verloren gehen — dafür gehört uns jetzt das ganze Brett!', kind: 'worried' },
    { key: 'mill_3', text: 'Oh, hurra! Drei in einer Reihe — Happy schwebt vor lauter Freude!', kind: 'happy' },
    { key: 'mill_4', text: 'Eine feine kleine Mühle direkt vor unseren Augen! Sogar die Singvögel jubeln!', kind: 'happy' },
    { key: 'mill_5', text: 'Was für eine glänzende Reihe! Selbst Sleepy hat beide Augen aufgemacht!', kind: 'happy' },
    { key: 'mill_6', text: 'Schau nur diese hübsche Linie an — Bashful wird ganz rot vor Stolz!', kind: 'happy' },
    { key: 'mill_7', text: 'Drei Steine stehen Hand in Hand zusammen! Dafür drehen wir gleich eine kleine Runde!', kind: 'happy' },
    { key: 'doubleMill_3', text: 'Zwei Mühlen auf einmal! Oh, mein Herz tanzt gleich mit den Zwergen mit!', kind: 'happy' },
    { key: 'doubleMill_4', text: 'Meine Güte, doppeltes Glück! Doc sagt, das gehört ins Märchenbuch!', kind: 'happy' },
    { key: 'doubleMill_5', text: 'Doppelter Zauber in einem klugen Zug — hör nur, wie die Lichtung jubelt!', kind: 'happy' },
    { key: 'doubleMill_6', text: 'Doppelter Glanz auf dem Holzbrett! Selbst Sneezy hat das Niesen vergessen!', kind: 'happy' },
    { key: 'doubleMill_7', text: 'Oh, was für eine prachtvolle Doppelmühle! Ich kann unser Glück kaum fassen!', kind: 'happy' },
    { key: 'capture_3', text: 'Schön und ordentlich! Ein Stein weniger, um den wir uns sorgen müssen.', kind: 'happy' },
    { key: 'capture_4', text: 'Sauber eingesammelt! Das Spielfeld fühlt sich gleich viel freundlicher an.', kind: 'happy' },
    { key: 'capture_5', text: 'Oh, was für ein hilfreicher Schlag — das Glück dreht sich zu uns!', kind: 'happy' },
    { key: 'capture_6', text: 'Ganz behutsam an den Rand der Lichtung damit!', kind: 'happy' },
    { key: 'capture_7', text: 'Das öffnet das Brett wunderbar! Danke, liebes Waldglück!', kind: 'happy' },
    { key: 'playerMill_3', text: 'Ach du lieber Himmel! Diese Mühle habe ich wirklich nicht kommen sehen!', kind: 'worried' },
    { key: 'playerMill_4', text: 'Meine Güte, welch scharfer Zug — alle Zwerge schnappen hinter dem Rand nach Luft!', kind: 'worried' },
    { key: 'playerMill_5', text: 'Oh weh, drei in einer Reihe gegen uns! Jetzt müssen wir doppelt so gut aufpassen.', kind: 'worried' },
    { key: 'playerMill_6', text: 'Ach je, diese Mühle hast du wie mit Waldzauber zusammengestrickt!', kind: 'worried' },
    { key: 'playerMill_7', text: 'Na sowas! Eine Mühle direkt vor unserer Nase gebaut!', kind: 'worried' },
    { key: 'playerCapture_3', text: 'Ach, leb wohl, kleiner Stein! Mach’s dir gemütlich am grünen Rand.', kind: 'worried' },
    { key: 'playerCapture_4', text: 'Meine Güte, den hast du weggepflückt, noch ehe ich blinzeln konnte!', kind: 'worried' },
    { key: 'playerCapture_5', text: 'Oh nein, schon wieder ein Stein fort! Bashful hält sich die Hände vor die Augen.', kind: 'worried' },
    { key: 'playerCapture_6', text: 'Uff, das zwickt ein kleines bisschen! Diese Ecke hätte ich besser schützen sollen.', kind: 'worried' },
    { key: 'playerCapture_7', text: 'Weg ist unser Stein! Feuert uns weiter an, Zwerge, noch ist nichts verloren!', kind: 'worried' },
    { key: 'grumpyAnger_3', text: 'Nun aber, Grumpy, aufs Brett klopfen zaubert unseren Stein auch nicht zurück!', kind: 'worried' },
    { key: 'grumpyAnger_4', text: 'Grumpy, schon die gute Eiche! Wir brauchen den Tisch doch noch für die Revanche.', kind: 'worried' },
    { key: 'grumpyAnger_5', text: 'Still jetzt, Grumpy — aufgeblasene Backen machen unserem Gegner keine Angst!', kind: 'worried' },
    { key: 'grumpyAnger_6', text: 'Ach, Grumpy, steck deinen Ärger ein, sonst weckst du noch alle Eulen!', kind: 'worried' },
    { key: 'grumpyAnger_7', text: 'Vorsicht, Grumpy! Doc hat diese Ecke heute früh erst blitzblank poliert.', kind: 'worried' },
    { key: 'desperation_3', text: 'Oh, meine armen Nerven! Jeder Weg, den ich sehe, ist plötzlich versperrt!', kind: 'desperate' },
    { key: 'desperation_4', text: 'Hilfe! Das Brett fühlt sich zehnmal kleiner an als noch vor einer Minute!', kind: 'desperate' },
    { key: 'desperation_5', text: 'Ach herrje, mir gehen die klugen Tricks aus — du spielst wie ein Großmeister!', kind: 'desperate' },
    { key: 'desperation_6', text: 'Warte, warte — lass einer armen Prinzessin nur einen winzigen Atemzug zum Nachdenken!', kind: 'desperate' },
    { key: 'desperation_7', text: 'Selbst Docs Brille beschlägt schon! Wir hängen nur noch an einer einzigen Tannennadel!', kind: 'desperate' },
    { key: 'flyingStart_3', text: 'Nur noch unsere letzten drei! Wenn es schon eng wird, fliegen wir eben hoch hinaus!', kind: 'worried' },
    { key: 'flyingStart_4', text: 'Drei tapfere Steine bleiben noch — drück uns die Daumen, jetzt zählt jeder Sprung!', kind: 'worried' },
    { key: 'flyingStart_5', text: 'Meine Güte, wir spielen auf dem letzten Flügel! Werft mit ganzem Herzen, Zwerge!', kind: 'worried' },
    { key: 'flyingStart_6', text: 'Nur noch drei übrig! Mein Herz klopft ganz schnell — schau nur, wohin wir springen!', kind: 'worried' },
    { key: 'flyingStart_7', text: 'Kein einziger Stein darf mehr verloren gehen — dafür gehört uns jetzt das ganze Brett!', kind: 'worried' },
    { key: 'win_0', text: 'Hurra! Alle sieben Zwerge jubeln auf der Lichtung. Danke für diese schöne Partie!' },
    { key: 'win_1', text: 'Was für ein fröhlicher Sieg! Komm bald wieder in den Wald auf eine Runde.' },
    { key: 'win_2', text: 'Geschafft! Die Vögel singen und die Zwerge tanzen — Lust auf eine Revanche?' },
    { key: 'lose_0', text: 'Großartig gespielt! Die Zwerge klatschen voller Respekt für dich.' },
    { key: 'lose_1', text: 'Herzlichen Glückwunsch! Das war wirklich stark — sogar Grumpy zieht den Hut vor dir!' },
    { key: 'lose_2', text: 'Du hast gewonnen! Danke für die schöne Runde — beim nächsten Mal übe ich noch mehr!' },
    { key: 'draw_0', text: 'Ein friedliches Unentschieden — die Zwerge ziehen ihre Mützen vor dir!' },
    { key: 'draw_1', text: 'Gleich stark! Wollen wir das mit einer warmen Tasse Tee feiern?' },
    { key: 'draw_2', text: 'Ein freundliches Remis im Wald! Du hast wirklich jeden Zug gekontert.' },
    { key: 'takingLead_0', text: 'Schau nur aufs Brett — wir liegen jetzt mit einem gemütlichen kleinen Vorsprung vorn!', kind: 'happy' },
    { key: 'takingLead_1', text: 'Happy macht schon ein kleines Tänzchen! Das Blatt wendet sich freundlich zu uns!', kind: 'happy' },
    { key: 'takingLead_2', text: 'Meine Güte, wir führen nach Steinen! Bleiben wir wachsam und spielen ganz fein weiter.', kind: 'happy' },
    { key: 'takingLead_3', text: 'Sogar Docs Brille funkelt vor Freude — wir haben einen wunderbaren Rhythmus gefunden!', kind: 'happy' },
    { key: 'millBlocked_0', text: 'Puh! Gerade noch rechtzeitig — ich bin noch in die Mühle geschlüpft, bevor sie zuging!', kind: 'happy' },
    { key: 'millBlocked_1', text: 'Aha! Diese kluge Reihe habe ich entdeckt und mich sanft in den Weg gestellt!', kind: 'happy' },
    { key: 'millBlocked_2', text: 'Meine Güte, das war knapp! Sogar Grumpy hat bei diesem Block genickt!', kind: 'happy' },
    { key: 'millBlocked_3', text: 'Diesmal nicht, mein Freund! Da habe ich schnell einen Stein dazwischengeschoben.', kind: 'happy' },
    { key: 'nearlyTrapped_0', text: 'Ach herrje, du rückst uns ganz schön auf die Pelle — wir haben kaum noch Platz zum Ziehen!', kind: 'worried' },
    { key: 'nearlyTrapped_1', text: 'Meine Güte, jeder Weg wirkt so eng! Den nächsten Schritt muss ich ganz genau wählen!', kind: 'worried' },
    { key: 'nearlyTrapped_2', text: 'Oh weh, unsere Steinchen werden eingeklemmt — Sleepy, wach auf und hilf uns suchen!', kind: 'worried' },
    { key: 'nearlyTrapped_3', text: 'Oh, wird das kuschelig eng! Ein winziges Schlupfloch bleibt noch — also ganz behutsam!', kind: 'worried' },
    // Zusätzliche Offline-Varianten (Indizes 3..5 / 4..5)
    { key: 'welcome_3', text: 'Setz dich gemütlich dazu! Der Waldtee dampft schon und das Holzbrett wartet auf dich.' },
    { key: 'welcome_4', text: 'Ei der Daus, ein neuer Spielgast im Märchenwald! Möge das Glück heute freundlich sein.' },
    { key: 'welcome_5', text: 'Nimm dir alle Zeit der Welt — unter unseren alten Eichen spielt es sich am schönsten.' },
    { key: 'thinking_3', text: 'Hmm, erst einmal tief durchatmen und den klügsten Winkel auskundschaften.' },
    { key: 'thinking_4_pre', text: 'Halt die Laterne still,', kind: 'cont' },
    { key: 'thinking_4_suf', text: 'ich glaub, da blitzt eine feine Idee auf.' },
    { key: 'thinking_5', text: 'Holla die Waldfee, das ist gar nicht so einfach! Ein Augenblickchen Geduld.' },
    { key: 'place_3_pre', text: 'Schau mal,', kind: 'cont' },
    { key: 'place_3_mid', text: 'bei', kind: 'cont' },
    { key: 'place_3_suf', text: 'wartet ein richtig feines Eckchen auf uns.' },
    { key: 'place_4_pre', text: 'Sachte, sachte,', kind: 'cont' },
    { key: 'place_4_mid', text: 'setz unseren kleinen Stein sauber auf', kind: 'cont' },
    { key: 'place_5_pre', text: 'Auf geht’s nach', kind: 'cont' },
    { key: 'place_5_suf', text: 'Da steht er fest wie eine junge Tanne.' },
    { key: 'move_3_pre', text: 'Immer schön der Holzmaserung nach,', kind: 'cont' },
    { key: 'move_3_mid', text: 'direkt rüber auf', kind: 'cont' },
    { key: 'move_4_pre', text: 'Ein kleiner Schritt nach', kind: 'cont' },
    { key: 'move_4_suf', text: 'mal sehen, was der Wald dazu meint!' },
    { key: 'move_5_pre', text: 'Ganz flink nach', kind: 'cont' },
    { key: 'move_5_suf', text: 'prima Teamwork von euch allen!' },
    { key: 'throw_3_pre', text: 'Auf die Plätze, fertig, huiii — ziel genau auf', kind: 'cont' },
    { key: 'throw_4_pre', text: 'Im hohen Bogen nach', kind: 'cont' },
    { key: 'throw_4_suf', text: 'Pass gut auf deine Zipfelmütze auf!' },
    { key: 'throw_5_pre', text: 'Jetzt segelt er wie ein Herbstblatt nach', kind: 'cont' },
    { key: 'throw_5_suf', text: 'Daumen drücken!' },
    { key: 'takingLead_4', text: 'Fein gemacht, ihr Lieben — nur nicht übermütig werden, sonst lacht der Kuckuck!', kind: 'happy' },
    { key: 'takingLead_5', text: 'Da staunt der Wald! Ein hübscher kleiner Vorsprung für unser Team.', kind: 'happy' },
    { key: 'millBlocked_4', text: 'Holla die Waldfee, das hing am seidenen Faden — Glück gehabt!', kind: 'happy' },
    { key: 'millBlocked_5', text: 'Schwuppdiwupp den Riegel vorgeschoben! Da hast du sicher kurz gestaunt.', kind: 'happy' },
    { key: 'nearlyTrapped_4', text: 'Du meine Güte, hier ist es enger als in einer kleinen Zwergenhöhle!', kind: 'worried' },
    { key: 'nearlyTrapped_5', text: 'Aufgepasst, Zwerge — noch ein kleiner Patzer und wir sitzen fest wie im Dornengestrüpp!', kind: 'worried' },
    { key: 'win_3', text: 'Oh, was für ein Märchensieg! Danke, dass du so fair und klug gespielt hast.', kind: 'happy' },
    { key: 'win_4', text: 'Juhu! Jetzt gibt es zur Feier warmen Kräutertee für alle — noch eine Partie?', kind: 'happy' },
    { key: 'win_5', text: 'Das war spannend bis zum allerletzten Stein! Komm bald wieder vorbei.', kind: 'happy' },
    { key: 'lose_3', text: 'Chapeau! Da war ich chancenlos — ein wirklich verdienter Sieg auf ganzer Linie.' },
    { key: 'lose_4', text: 'Ei der Daus, wie du das gemacht hast! Doc schreibt sich deine Züge sofort auf.' },
    { key: 'lose_5', text: 'Wunderbar gespielt! Gönn uns bald eine kleine Revanche im Wald, ja?' },
    { key: 'draw_3', text: 'Ein echtes Bilderbuch-Remis! Beide Seiten haben wie echte Mühlenmeister gekämpft.' },
    { key: 'draw_4', text: 'Weder Weiß noch Schwarz gibt nach — was für ein herrlich faires Ende!' },
    { key: 'draw_5', text: 'Unentschieden unter den Eichen! Eine Entscheidungsrunde gefällig?' },
    { key: 'giantSteps_0', text: 'Ach du meine Güte, bebt hier der ganze Boden? Da stapft ein Riese durch unseren Wald!', kind: 'worried' },
    { key: 'giantSteps_1', text: 'Haltet eure Mützen fest, Zwerge — diese gewaltigen Schritte lassen selbst die Eichen zittern!', kind: 'worried' },
    { key: 'giantSteps_2', text: 'Oh je, schnell zur Seite alle miteinander, ehe der Riesenstiefel noch unser Brett trifft!', kind: 'worried' },
  ],
  fr: [
    // Coordinates
    ...COORD_KEYS.map((k) => ({ key: `coord_${k}`, text: COORD_TEXT.fr(k), kind: 'coord' })),
    // Welcomes
    { key: 'welcome_0', text: 'Bonjour ! Les sept nains ont hâte de déplacer chaque pion pour moi.' },
    { key: 'welcome_1', text: 'Bienvenue à notre petite table dans les bois ! Posez votre premier pion quand vous voulez.' },
    { key: 'welcome_2', text: 'Quelle joie de vous voir dans la clairière ! On fait une belle partie ensemble ?' },
    // Thinking
    { key: 'thinking_0_suf', text: 'viens voir par ici, regardons chaque ligne ensemble.' },
    { key: 'thinking_1', text: 'Laissez-moi une petite seconde pour trouver un joli coup.' },
    { key: 'thinking_2', text: 'Oh, vous me donnez du fil à retordre ! Je réfléchis un instant.' },
    // Dynamic move pieces
    { key: 'place_0_mid', text: 'veux-tu poser ce pion tout doucement en', kind: 'cont' },
    { key: 'place_1_pre', text: 'Tout en douceur,', kind: 'cont' },
    { key: 'place_1_mid', text: 'place notre pion juste en', kind: 'cont' },
    { key: 'place_2_pre', text: 'C’est parti,', kind: 'cont' },
    { key: 'place_2_mid', text: 'pose-le droit en', kind: 'cont' },
    { key: 'move_0_mid', text: 'fais glisser ce pion prudemment jusqu’en', kind: 'cont' },
    { key: 'move_1_pre', text: 'Très bien,', kind: 'cont' },
    { key: 'move_1_mid', text: 'guide notre pion vers', kind: 'cont' },
    { key: 'move_2_pre', text: 'Bien joué,', kind: 'cont' },
    { key: 'move_2_mid', text: 'cela ouvre un joli chemin en', kind: 'cont' },
    { key: 'throw_0_pre', text: 'Plus que trois pions, alors lance-le tout droit en', kind: 'cont' },
    { key: 'throw_1_pre', text: 'Par-dessus tout le plateau — attrape-le bien en', kind: 'cont' },
    { key: 'throw_2_pre', text: 'Regarde en l’air,', kind: 'cont' },
    { key: 'throw_2_mid', text: 'notre pion s’envole vers', kind: 'cont' },
    { key: 'mill_0_pre', text: 'Trois pions alignés en', kind: 'cont' },
    { key: 'mill_0_mid', text: 'Allez, danse un peu,', kind: 'cont' },
    { key: 'mill_1_pre', text: 'Un moulin en', kind: 'cont' },
    { key: 'mill_1_mid', text: 'Quel pion va-t-on choisir ?' },
    { key: 'mill_2_pre', text: 'Quelle merveille,', kind: 'cont' },
    { key: 'mill_2_mid', text: 'a aligné trois pions en', kind: 'cont' },
    { key: 'doubleMill_0_pre', text: 'Un beau double moulin en', kind: 'cont' },
    { key: 'doubleMill_0_mid', text: 'Même Grumpy en sourit !' },
    { key: 'doubleMill_1_pre', text: 'Merveilleux,', kind: 'cont' },
    { key: 'doubleMill_1_mid', text: 'deux moulins d’un coup en', kind: 'cont' },
    { key: 'doubleMill_2_pre', text: 'Oh, deux jolis moulins côte à côte en', kind: 'cont' },
    { key: 'capture_0_mid', text: 'retire doucement ce pion qui est en', kind: 'cont' },
    { key: 'capture_1_pre', text: 'Merci,', kind: 'cont' },
    { key: 'capture_1_mid', text: 'la case', kind: 'cont' },
    { key: 'capture_1_suf', text: 'nous donne un peu d’air.' },
    { key: 'capture_2_pre', text: 'Sans rancune !', kind: 'cont' },
    { key: 'capture_2_mid', text: 'mets ce pion de côté depuis', kind: 'cont' },
    // Reactions & Endings
    { key: 'playerMill_0', text: 'Oh, quel joli moulin ! Même Doc en ajuste ses lunettes !' },
    { key: 'playerMill_1', text: 'Bravo ! Trois pions bien alignés comme des sapins.' },
    { key: 'playerMill_2', text: 'Eh bien, vous m’avez surprise ! C’est un moulin vraiment malin.' },
    { key: 'playerCapture_0_pre', text: 'Oh mince,', kind: 'cont' },
    { key: 'playerCapture_0_suf', text: 'va vite consoler notre pauvre pion au bord du plateau.' },
    { key: 'playerCapture_1', text: 'Jolie prise ! Il va falloir que je reste encore plus attentive.' },
    { key: 'playerCapture_2', text: 'Aïe, bien joué ! Rien n’échappe à votre regard sur le bois.' },
    { key: 'grumpyAnger_0', text: 'Grumpy, prends une grande inspiration — ce pauvre plateau en bois n’y est pour rien !' },
    { key: 'grumpyAnger_1', text: 'Oh, Grumpy, compte jusqu’à dix et pose cette pioche avant de fendre tout le plateau !' },
    { key: 'grumpyAnger_2', text: 'Tout doux, Grumpy ! Un cœur calme joue bien mieux qu’un coup de colère.' },
    { key: 'desperation_0', text: 'Oh mon Dieu, vous nous acculez vraiment maintenant ! Mon pauvre cœur n’en peut plus !', kind: 'desperate' },
    { key: 'desperation_1', text: 'Un peu de pitié, je vous en prie ! À chaque coup, il nous reste de moins en moins de pions !', kind: 'desperate' },
    { key: 'desperation_2', text: 'Je crois que même les sept nains ne pourront plus nous sauver face à un joueur aussi redoutable !', kind: 'desperate' },
    { key: 'flyingStart_0', text: 'Plus que trois pions noirs — les nains peuvent maintenant les lancer partout !' },
    { key: 'flyingStart_1', text: 'Plus que trois pour nous ! Tenez votre chapeau, nos pions prennent leur envol !' },
    { key: 'flyingStart_2', text: 'Ça devient passionnant ! Avec trois pions, on peut bondir où l’on veut !' },
    { key: 'mill_3', text: 'Oh, hourra ! Trois pions alignés — Happy flotte littéralement de joie !', kind: 'happy' },
    { key: 'mill_4', text: 'Un joli petit moulin juste sous nos yeux ! Même les oiseaux applaudissent !', kind: 'happy' },
    { key: 'mill_5', text: 'Quelle belle rangée ! Même Sleepy a ouvert les deux yeux pour voir ça !', kind: 'happy' },
    { key: 'mill_6', text: 'Regardez ce bel alignement — Bashful en rougit de fierté !', kind: 'happy' },
    { key: 'mill_7', text: 'Trois jolis pions main dans la main ! Cela mérite un petit tour de danse !', kind: 'happy' },
    { key: 'doubleMill_3', text: 'Deux moulins d’un seul coup ! Oh, mon cœur danse avec les nains !', kind: 'happy' },
    { key: 'doubleMill_4', text: 'Quelle merveille, double bonheur ! Doc dit que ça mérite d’entrer dans le livre de contes !', kind: 'happy' },
    { key: 'doubleMill_5', text: 'Deux fois plus de magie en un seul coup — écoutez la clairière qui applaudit !', kind: 'happy' },
    { key: 'doubleMill_6', text: 'Double éclat sur le plateau en bois ! Même Sneezy a oublié d’éternuer !', kind: 'happy' },
    { key: 'doubleMill_7', text: 'Oh, quel double moulin étincelant ! J’ai peine à croire à une si belle chance !', kind: 'happy' },
    { key: 'capture_3', text: 'Propre et délicat ! Un pion de moins à surveiller.', kind: 'happy' },
    { key: 'capture_4', text: 'Bien ramassé ! Le plateau paraît tout de suite beaucoup plus doux.', kind: 'happy' },
    { key: 'capture_5', text: 'Oh, quelle prise utile — le vent tourne doucement en notre faveur !', kind: 'happy' },
    { key: 'capture_6', text: 'Et voilà un pion déposé tout doucement au bord de la clairière !', kind: 'happy' },
    { key: 'capture_7', text: 'Cela libère joliment le plateau ! Merci, douce fortune des bois !', kind: 'happy' },
    { key: 'playerMill_3', text: 'Oh, mon étoile ! Je n’ai absolument pas vu ce moulin arriver !', kind: 'worried' },
    { key: 'playerMill_4', text: 'Bonté divine, quel coup vif — tous les nains soupirent derrière le bord !', kind: 'worried' },
    { key: 'playerMill_5', text: 'Oh là là, trois pions alignés contre nous ! Il va falloir ouvrir grand les yeux.', kind: 'worried' },
    { key: 'playerMill_6', text: 'Mon Dieu, vous avez tissé ce moulin comme par magie !', kind: 'worried' },
    { key: 'playerMill_7', text: 'Eh bien alors ! Un moulin monté juste sous notre nez !', kind: 'worried' },
    { key: 'playerCapture_3', text: 'Oh, au revoir petit pion ! Installe-toi bien au bord de l’herbe.', kind: 'worried' },
    { key: 'playerCapture_4', text: 'Bonté du ciel, vous l’avez cueilli avant même que je cligne des yeux !', kind: 'worried' },
    { key: 'playerCapture_5', text: 'Oh non, encore un pion qui s’en va ! Bashful se cache déjà les yeux.', kind: 'worried' },
    { key: 'playerCapture_6', text: 'Ouh, ça pique un petit peu ! J’aurais dû mieux protéger ce coin.', kind: 'worried' },
    { key: 'playerCapture_7', text: 'Et voilà notre pion parti ! Encouragez-nous, les nains, rien n’est encore perdu !', kind: 'worried' },
    { key: 'grumpyAnger_3', text: 'Allons, Grumpy, taper sur le plateau ne fera pas revenir notre pion !', kind: 'worried' },
    { key: 'grumpyAnger_4', text: 'Grumpy, épargne donc ce beau chêne ! On en aura encore besoin pour la revanche.', kind: 'worried' },
    { key: 'grumpyAnger_5', text: 'Doucement, Grumpy — gonfler les joues ne fera pas peur à notre adversaire !', kind: 'worried' },
    { key: 'grumpyAnger_6', text: 'Oh, Grumpy, range cette colère avant de réveiller toutes les chouettes !', kind: 'worried' },
    { key: 'grumpyAnger_7', text: 'Attention, Grumpy ! Doc vient de passer la matinée à polir ce coin.', kind: 'worried' },
    { key: 'desperation_3', text: 'Oh, mes pauvres nerfs ! Chaque chemin que je regarde se referme devant nous !', kind: 'desperate' },
    { key: 'desperation_4', text: 'Au secours ! Le plateau paraît dix fois plus petit qu’il y a une minute !', kind: 'desperate' },
    { key: 'desperation_5', text: 'Mon Dieu, je n’ai presque plus de ruses — vous jouez comme un grand maître !', kind: 'desperate' },
    { key: 'desperation_6', text: 'Attendez, attendez — laissez à une pauvre princesse une petite seconde pour respirer !', kind: 'desperate' },
    { key: 'desperation_7', text: 'Même les lunettes de Doc s’embuent ! Nous ne tenons plus qu’à un fil !', kind: 'desperate' },
    { key: 'flyingStart_3', text: 'Plus que nos trois derniers ! Quitte à marcher sur un fil, envolons-nous très haut !', kind: 'worried' },
    { key: 'flyingStart_4', text: 'Trois braves pions restent debout — croisez les doigts, chaque bond compte maintenant !', kind: 'worried' },
    { key: 'flyingStart_5', text: 'Bonté divine, c’est notre dernière aile ! Lancez de tout votre cœur, les nains !', kind: 'worried' },
    { key: 'flyingStart_6', text: 'Il n’en reste plus que trois ! Mon cœur bat si vite — regardez où nous atterrissons !', kind: 'worried' },
    { key: 'flyingStart_7', text: 'Plus un seul pion à perdre — au moins tout le plateau nous appartient pour bondir !', kind: 'worried' },
    { key: 'mill_3', text: 'Oh, hourra ! Trois pions alignés — Happy flotte littéralement de joie !', kind: 'happy' },
    { key: 'mill_4', text: 'Un joli petit moulin juste sous nos yeux ! Même les oiseaux applaudissent !', kind: 'happy' },
    { key: 'mill_5', text: 'Quelle belle rangée ! Même Sleepy a ouvert les deux yeux pour voir ça !', kind: 'happy' },
    { key: 'mill_6', text: 'Regardez ce bel alignement — Bashful en rougit de fierté !', kind: 'happy' },
    { key: 'mill_7', text: 'Trois jolis pions main dans la main ! Cela mérite un petit tour de danse !', kind: 'happy' },
    { key: 'doubleMill_3', text: 'Deux moulins d’un seul coup ! Oh, mon cœur danse avec les nains !', kind: 'happy' },
    { key: 'doubleMill_4', text: 'Quelle merveille, double bonheur ! Doc dit que ça mérite d’entrer dans le livre de contes !', kind: 'happy' },
    { key: 'doubleMill_5', text: 'Deux fois plus de magie en un seul coup — écoutez la clairière qui applaudit !', kind: 'happy' },
    { key: 'doubleMill_6', text: 'Double éclat sur le plateau en bois ! Même Sneezy a oublié d’éternuer !', kind: 'happy' },
    { key: 'doubleMill_7', text: 'Oh, quel double moulin étincelant ! J’ai peine à croire à une si belle chance !', kind: 'happy' },
    { key: 'capture_3', text: 'Propre et délicat ! Un pion de moins à surveiller.', kind: 'happy' },
    { key: 'capture_4', text: 'Bien ramassé ! Le plateau paraît tout de suite beaucoup plus doux.', kind: 'happy' },
    { key: 'capture_5', text: 'Oh, quelle prise utile — le vent tourne doucement en notre faveur !', kind: 'happy' },
    { key: 'capture_6', text: 'Et voilà un pion déposé tout doucement au bord de la clairière !', kind: 'happy' },
    { key: 'capture_7', text: 'Cela libère joliment le plateau ! Merci, douce fortune des bois !', kind: 'happy' },
    { key: 'playerMill_3', text: 'Oh, mon étoile ! Je n’ai absolument pas vu ce moulin arriver !', kind: 'worried' },
    { key: 'playerMill_4', text: 'Bonté divine, quel coup vif — tous les nains soupirent derrière le bord !', kind: 'worried' },
    { key: 'playerMill_5', text: 'Oh là là, trois pions alignés contre nous ! Il va falloir ouvrir grand les yeux.', kind: 'worried' },
    { key: 'playerMill_6', text: 'Mon Dieu, vous avez tissé ce moulin comme par magie !', kind: 'worried' },
    { key: 'playerMill_7', text: 'Eh bien alors ! Un moulin monté juste sous notre nez !', kind: 'worried' },
    { key: 'playerCapture_3', text: 'Oh, au revoir petit pion ! Installe-toi bien au bord de l’herbe.', kind: 'worried' },
    { key: 'playerCapture_4', text: 'Bonté du ciel, vous l’avez cueilli avant même que je cligne des yeux !', kind: 'worried' },
    { key: 'playerCapture_5', text: 'Oh non, encore un pion qui s’en va ! Bashful se cache déjà les yeux.', kind: 'worried' },
    { key: 'playerCapture_6', text: 'Ouh, ça pique un petit peu ! J’aurais dû mieux protéger ce coin.', kind: 'worried' },
    { key: 'playerCapture_7', text: 'Et voilà notre pion parti ! Encouragez-nous, les nains, rien n’est encore perdu !', kind: 'worried' },
    { key: 'grumpyAnger_3', text: 'Allons, Grumpy, taper sur le plateau ne fera pas revenir notre pion !', kind: 'worried' },
    { key: 'grumpyAnger_4', text: 'Grumpy, épargne donc ce beau chêne ! On en aura encore besoin pour la revanche.', kind: 'worried' },
    { key: 'grumpyAnger_5', text: 'Doucement, Grumpy — gonfler les joues ne fera pas peur à notre adversaire !', kind: 'worried' },
    { key: 'grumpyAnger_6', text: 'Oh, Grumpy, range cette colère avant de réveiller toutes les chouettes !', kind: 'worried' },
    { key: 'grumpyAnger_7', text: 'Attention, Grumpy ! Doc vient de passer la matinée à polir ce coin.', kind: 'worried' },
    { key: 'desperation_3', text: 'Oh, mes pauvres nerfs ! Chaque chemin que je regarde se referme devant nous !', kind: 'desperate' },
    { key: 'desperation_4', text: 'Au secours ! Le plateau paraît dix fois plus petit qu’il y a une minute !', kind: 'desperate' },
    { key: 'desperation_5', text: 'Mon Dieu, je n’ai presque plus de ruses — vous jouez comme un grand maître !', kind: 'desperate' },
    { key: 'desperation_6', text: 'Attendez, attendez — laissez à une pauvre princesse une petite seconde pour respirer !', kind: 'desperate' },
    { key: 'desperation_7', text: 'Même les lunettes de Doc s’embuent ! Nous ne tenons plus qu’à un fil !', kind: 'desperate' },
    { key: 'flyingStart_3', text: 'Plus que nos trois derniers ! Quitte à marcher sur un fil, envolons-nous très haut !', kind: 'worried' },
    { key: 'flyingStart_4', text: 'Trois braves pions restent debout — croisez les doigts, chaque bond compte maintenant !', kind: 'worried' },
    { key: 'flyingStart_5', text: 'Bonté divine, c’est notre dernière aile ! Lancez de tout votre cœur, les nains !', kind: 'worried' },
    { key: 'flyingStart_6', text: 'Il n’en reste plus que trois ! Mon cœur bat si vite — regardez où nous atterrissons !', kind: 'worried' },
    { key: 'flyingStart_7', text: 'Plus un seul pion à perdre — au moins tout le plateau nous appartient pour bondir !', kind: 'worried' },
    { key: 'win_0', text: 'Hourra ! Tous les sept nains dansent de joie. Merci pour cette belle partie !' },
    { key: 'win_1', text: 'Quelle belle victoire ! Revenez vite jouer avec nous dans les bois.' },
    { key: 'win_2', text: 'On a réussi ! Les oiseaux chantent et les nains fêtent — on fait une revanche ?' },
    { key: 'lose_0', text: 'Très bien joué ! Les sept nains vous applaudissent chaleureusement.' },
    { key: 'lose_1', text: 'Félicitations ! C’était magnifique — même Grumpy soulève son bonnet devant vous !' },
    { key: 'lose_2', text: 'Vous avez gagné ! Merci pour ce doux moment, je vais encore m’entraîner !' },
    { key: 'draw_0', text: 'Une belle égalité — les nains soulèvent leurs bonnets en votre honneur !' },
    { key: 'draw_1', text: 'Match nul ! On partage un bon thé chaud pour fêter ça ?' },
    { key: 'draw_2', text: 'Une jolie nulle dans la forêt ! Vous avez répondu à chacun de nos coups.' },
    { key: 'takingLead_0', text: 'Regardez le plateau maintenant — nous prenons une jolie petite avance !', kind: 'happy' },
    { key: 'takingLead_1', text: 'Happy esquisse déjà une petite gigue ! Le vent tourne gentiment en notre faveur !', kind: 'happy' },
    { key: 'takingLead_2', text: 'Bonté divine, nous avons l’avantage ! Gardons l’esprit clair et jouons en douceur.', kind: 'happy' },
    { key: 'takingLead_3', text: 'Même les lunettes de Doc brillent de joie — nous avons trouvé un merveilleux rythme !', kind: 'happy' },
    { key: 'millBlocked_0', text: 'Ouf ! Juste à temps — je me suis glissée dans ce moulin avant qu’il ne se referme !', kind: 'happy' },
    { key: 'millBlocked_1', text: 'Aha ! J’ai repéré cette jolie ligne et j’ai doucement fermé la porte !', kind: 'happy' },
    { key: 'millBlocked_2', text: 'Bonté du ciel, c’était tout juste ! Même Grumpy a approuvé ce blocage !', kind: 'happy' },
    { key: 'millBlocked_3', text: 'Pas cette fois, mon ami ! J’ai glissé un pion juste entre vos deux.', kind: 'happy' },
    { key: 'nearlyTrapped_0', text: 'Oh là là, vous nous serrez de tout près — nous avons à peine la place de glisser !', kind: 'worried' },
    { key: 'nearlyTrapped_1', text: 'Bonté divine, chaque chemin semble encombré ! Je dois choisir mon prochain pas avec soin !', kind: 'worried' },
    { key: 'nearlyTrapped_2', text: 'Oh mince, nos petits pions sont coincés — Sleepy, réveille-toi et aide-nous à chercher !', kind: 'worried' },
    { key: 'nearlyTrapped_3', text: 'Oh, comme c’est étroit ! Une minuscule ouverture reste — passons-y sur la pointe des pieds !', kind: 'worried' },
    // Variantes hors ligne supplémentaires (indices 3..5 / 4..5)
    { key: 'welcome_3', text: 'Installez-vous confortablement à l’ombre des chênes — la théière est chaude et le jeu est prêt !' },
    { key: 'welcome_4', text: 'Mille merveilles, un nouvel ami dans notre forêt enchantée ! Que la partie soit douce.' },
    { key: 'welcome_5', text: 'Prenez tout votre temps — rien n’est plus agréable qu’un beau jeu au chant des oiseaux.' },
    { key: 'thinking_3', text: 'Hum… un petit moment de réflexion, comme dirait un vrai sage des bois.' },
    { key: 'thinking_4_pre', text: 'Tiens bien la lanterne,', kind: 'cont' },
    { key: 'thinking_4_suf', text: 'j’ai comme une jolie intuition par ici.' },
    { key: 'thinking_5', text: 'Sapristi, voilà une position bien malicieuse ! Accordez-moi un battement de cil.' },
    { key: 'place_3_pre', text: 'Regarde comme', kind: 'cont' },
    { key: 'place_3_mid', text: 'est un coin charmant,', kind: 'cont' },
    { key: 'place_3_suf', text: 'veux-tu y installer notre pion ?' },
    { key: 'place_4_pre', text: 'Tout délicatement sur', kind: 'cont' },
    { key: 'place_4_suf', text: 'comme une feuille sur la mousse.' },
    { key: 'place_5_pre', text: 'Direction', kind: 'cont' },
    { key: 'place_5_suf', text: 'Voilà une position pleine d’allure.' },
    { key: 'move_3_pre', text: 'À pas de velours jusqu’en', kind: 'cont' },
    { key: 'move_3_suf', text: 'quel bel équilibre !' },
    { key: 'move_4_pre', text: 'Glisse tout doucement en', kind: 'cont' },
    { key: 'move_4_suf', text: 'voyons quelle surprise nous attend.' },
    { key: 'move_5_pre', text: 'Un petit pas gracieux vers', kind: 'cont' },
    { key: 'move_5_suf', text: 'merci pour ce joli travail d’équipe !' },
    { key: 'throw_3_pre', text: 'Attention, en vol ! Dépose-le comme une plume en', kind: 'cont' },
    { key: 'throw_4_pre', text: 'Hop, un joli saut au-dessus du bois jusqu’en', kind: 'cont' },
    { key: 'throw_4_suf', text: 'tiens ton bonnet !' },
    { key: 'throw_5_pre', text: 'Lancer gracieux vers', kind: 'cont' },
    { key: 'throw_5_suf', text: 'tous les oiseaux retiennent leur souffle !' },
    { key: 'takingLead_4', text: 'Bravo les nains — restons tout de même prudents, le bois réserve toujours des surprises !', kind: 'happy' },
    { key: 'takingLead_5', text: 'Quelle douce brise en notre faveur ! On avance tranquillement vers le succès.', kind: 'happy' },
    { key: 'millBlocked_4', text: 'Oh, quel coup de théâtre ! Une seconde plus tard et vous fermiez ce moulin !', kind: 'happy' },
    { key: 'millBlocked_5', text: 'Hop, verrouillé tout en douceur — la clairière pousse un soupir de soulagement !', kind: 'happy' },
    { key: 'nearlyTrapped_4', text: 'Mille sapristis, nous voilà à l’étroit comme des noisettes dans une poche !', kind: 'worried' },
    { key: 'nearlyTrapped_5', text: 'Prudence, les nains — un seul faux pas et nous sommes cernés jusqu’à demain !', kind: 'worried' },
    { key: 'win_3', text: 'Oh, quel dénouement féerique ! Vous nous avez offert une partie pleine d’élégance.', kind: 'happy' },
    { key: 'win_4', text: 'Toute la clairière applaudit ! Une tasse de tisane chaude pour célébrer ensemble ?', kind: 'happy' },
    { key: 'win_5', text: 'Quel beau suspense jusqu’au dernier pion ! Merci pour votre charmante compagnie.', kind: 'happy' },
    { key: 'lose_3', text: 'Chapeau bas ! Vous avez joué comme un véritable maître de la forêt.' },
    { key: 'lose_4', text: 'Bravo ! Doc note déjà vos jolis coups dans son grand carnet de sagesse.' },
    { key: 'lose_5', text: 'Quelle splendide victoire ! Offrez-nous bientôt une petite revanche dans les bois !' },
    { key: 'draw_3', text: 'Quelle parfaite harmonie ! Aucun camp n’a voulu céder le moindre pouce.' },
    { key: 'draw_4', text: 'Égalité royale sous les chênes ! Une belle partie d’une élégance rare.' },
    { key: 'draw_5', text: 'Match nul tout en douceur — une petite manche décisive vous tenterait-elle ?' },
    { key: 'giantSteps_0', text: 'Bonté divine, vous sentez la terre trembler ? Un géant traverse notre forêt !', kind: 'worried' },
    { key: 'giantSteps_1', text: 'Tenez vos bonnets, les nains — ces pas immenses font vibrer tous les vieux chênes !', kind: 'worried' },
    { key: 'giantSteps_2', text: 'Oh ciel, écartez-vous vite avant que cette botte géante n’écrase notre joli plateau !', kind: 'worried' },
  ],
};

function buildPrompt(lang, item) {
  const txt = item.text.trim();
  if (lang === 'de') {
    if (item.kind === 'coord') return `Sprich dieses Spielfeld ganz flüssig und zusammenhängend wie ein einziges Wort aus: "${txt}"`;
    if (item.kind === 'cont') return `Sprich diesen Satzanfang weich und fließend aus, als ginge der Satz danach sofort nahtlos weiter (keine abschließende Fallstimme): "${txt}"`;
    if (item.kind === 'happy') return `Sprich diesen Satz mit strahlender, fröhlicher und begeisterter Märchenstimme, ganz flüssig in einem einzigen weichen Atemzug: "${txt}"`;
    if (item.kind === 'worried') return `Sprich diesen Satz mit überraschter, leicht bedauernder aber liebevoll-charmanter Märchenstimme, ganz flüssig in einem Atemzug: "${txt}"`;
    if (item.kind === 'desperate') return `Sprich diesen Satz mit besorgter, verzweifelt-charmanter und leicht atemloser Märchenstimme, ganz flüssig in einem Atemzug: "${txt}"`;
    return `Sprich diesen Satz ganz flüssig, warm und lebendig in einem einzigen weichen Atemzug aus: "${txt}"`;
  }
  if (lang === 'fr') {
    if (item.kind === 'coord') return `Prononce cette case de façon fluide et liée, comme un seul mot naturel : « ${txt} »`;
    if (item.kind === 'cont') return `Prononce ce début de phrase avec un ton souple et continu, comme si la suite arrivait aussitôt sans pause : « ${txt} »`;
    if (item.kind === 'happy') return `Dis cette phrase avec une voix rayonnante, joyeuse et enthousiaste de princesse de conte, d’un seul souffle fluide : « ${txt} »`;
    if (item.kind === 'worried') return `Dis cette phrase d’une voix surprise, légèrement désolée mais toujours douce et espiègle, d’un seul souffle fluide : « ${txt} »`;
    if (item.kind === 'desperate') return `Dis cette phrase d’une voix légèrement inquiète, essoufflée et désespérée mais toujours douce et naturelle, d’un seul souffle fluide : « ${txt} »`;
    return `Dis cette phrase de façon très fluide, naturelle et chaleureuse, d’un seul souffle lié : « ${txt} »`;
  }
  if (item.kind === 'coord') return `Say this board coordinate smoothly and briskly together as one connected word: "${txt}"`;
  if (item.kind === 'name') return `Say the name "${txt}" once, warmly and clearly, as if calling a dear friend over.`;
  if (item.kind === 'cont') return `Speak this phrase smoothly in a flowing, connected voice, keeping the intonation gently open as if the next word follows immediately: "${txt}"`;
  if (item.kind === 'happy') return `Say this sentence smoothly in a bright, joyful, sparkling fairy-tale voice, smiling warmly in one flowing breath: "${txt}"`;
  if (item.kind === 'worried') return `Say this sentence smoothly in a surprised, gently dismayed yet charming and playful fairy-tale voice, all in one flowing breath: "${txt}"`;
  if (item.kind === 'desperate') return `Say this sentence smoothly in a charmingly worried, slightly breathless, mock-desperate fairy-tale voice, all in one flowing breath: "${txt}"`;
  return `Say this sentence smoothly and conversationally in one natural, flowing breath — not word by word: "${txt}"`;
}

function encodePcmToMp3(pcmBuf, outMp3Path) {
  const pcmPath = path.join(TMP_DIR, `tmp_${crypto.randomBytes(12).toString('hex')}.pcm`);
  fs.writeFileSync(pcmPath, pcmBuf);
  try {
    // Gentle silence trim preserving soft consonant tails and natural breathing edges
    const res = spawnSync(
      'ffmpeg',
      [
        '-y',
        '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', pcmPath,
        '-af', 'silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.02,areverse,silenceremove=start_periods=1:start_threshold=-48dB:start_silence=0.03,areverse,afade=t=in:st=0:d=0.006',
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
      }, 14000);
    });
    const promptText = buildPrompt(lang, item);
    try {
      session.sendClientContent({
        turns: [{ role: 'user', parts: [{ text: promptText }] }],
        turnComplete: true,
      });
    } catch {
      break;
    }
    await donePromise;
    await new Promise((r) => setTimeout(r, 180));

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

async function bakeLanguage(lang, forceKeys) {
  const dir = path.join(OUT_ROOT, lang);
  fs.mkdirSync(dir, { recursive: true });

  for (let pass = 1; pass <= 4; pass++) {
    const missing = CATALOG[lang].filter((item) => {
      const outPath = path.join(dir, `${item.key}.mp3`);
      if (pass === 1 && forceKeys) return true;
      return !fs.existsSync(outPath) || fs.statSync(outPath).size < 500;
    });
    if (missing.length === 0) {
      console.log(`[${lang}] COMPLETE — all ${CATALOG[lang].length} clips ready!`);
      return;
    }
    console.log(`[${lang}] pass ${pass}: baking ${missing.length}/${CATALOG[lang].length} clips...`);
    const SESSION_CHUNK = pass === 1 ? 6 : pass === 2 ? 2 : 1;
    const batches = [];
    for (let start = 0; start < missing.length; start += SESSION_CHUNK) {
      batches.push({ start, slice: missing.slice(start, start + SESSION_CHUNK) });
    }
    const CONCURRENCY = pass === 1 ? 2 : 1;
    for (let b = 0; b < batches.length; b += CONCURRENCY) {
      const wave = batches.slice(b, b + CONCURRENCY);
      await Promise.all(
        wave.map(async ({ start, slice }) => {
          try {
            await runSessionBatch(lang, slice, `p${pass}@${start}`, CATALOG[lang].length);
          } catch (err) {
            console.warn(`[${lang}] batch error:`, String(err?.message || err).slice(0, 120));
          }
        })
      );
      await new Promise((r) => setTimeout(r, 250));
    }
  }
}

async function main() {
  const args = process.argv.slice(2);
  const forceAll = args.includes('--force');
  const onlyLang = args.find((a) => CATALOG[a]);
  const langs = onlyLang ? [onlyLang] : ['en', 'de', 'fr'];

  if (forceAll) {
    for (const lang of langs) {
      const dir = path.join(OUT_ROOT, lang);
      if (fs.existsSync(dir)) {
        for (const f of fs.readdirSync(dir)) {
          if (f.endsWith('.mp3')) fs.unlinkSync(path.join(dir, f));
        }
      }
    }
  }

  await Promise.all(langs.map((l) => bakeLanguage(l, false)));

  // Copy shared English dwarf-name MP3s into de/ and fr/ so every language folder stays complete
  for (const lang of ['de', 'fr']) {
    const srcDir = path.join(OUT_ROOT, 'en');
    const dstDir = path.join(OUT_ROOT, lang);
    if (!fs.existsSync(srcDir) || !fs.existsSync(dstDir)) continue;
    for (const f of fs.readdirSync(srcDir)) {
      if (f.startsWith('dwarf_') && f.endsWith('.mp3')) {
        fs.copyFileSync(path.join(srcDir, f), path.join(dstDir, f));
      }
    }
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
  console.log(`\nALL DONE! ${totalFiles} fluent Aoede MP3 files (${(totalBytes / 1024 / 1024).toFixed(2)} MB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
