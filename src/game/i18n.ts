import type { Difficulty, GameVariant, Language, Player, RankReasonKey } from './types.ts';

export interface Translations {
  title: string;
  storySubtitle: string;
  subtitle: Record<GameVariant, string>;
  white: string;
  black: string;
  whiteFirst: string;
  blackSecond: string;
  handShort: (n: number) => string;
  // Dock & top controls
  hideControls: string;
  showControls: string;
  undo: string;
  redo: string;
  hint: string;
  view: string;
  mute: string;
  unmute: string;
  newGame: string;
  playAgain: string;
  saveGame: string;
  loadGame: string;
  saveGameTitle: string;
  loadGameTitle: string;
  noSavedGameTitle: string;
  gameSaved: string;
  gameLoaded: string;
  letSnowWhiteStart: string;
  letSnowWhiteStartTitle: string;
  youStartWhiteHint: string;
  snowWhiteStartsWhiteHint: string;
  lastMove: string;
  // Header tooltips
  navNotation: string;
  navRules: string;
  navStats: string;
  navSetup: string;
  navDownload: string;
  closePanel: string;
  // Drawer titles & tabs
  tabSetup: string;
  tabNotation: string;
  tabRules: string;
  tabStats: string;
  titleSetup: string;
  titleNotation: string;
  titleRules: string;
  titleStats: string;
  // Setup drawer
  opponentMode: string;
  modePvai: string;
  modePvp: string;
  modeAivai: string;
  yourPieces: string;
  aiStrength: string;
  difficultyLabels: Record<Difficulty, string>;
  variant: string;
  menSuffix: (n: number) => string;
  variants: Record<GameVariant, { name: string; desc: string }>;
  houseRules: string;
  ruleFlying: string;
  ruleBreakMill: string;
  ruleThreefold: string;
  ruleFiftyMove: string;
  ruleCoords: string;
  ruleValidTargets: string;
  ruleNatureAnimations: string;
  // Notation drawer
  movesCount: string;
  fiftyMoveClock: string;
  repeatMax: string;
  noMovesYet: string;
  notationKey: string;
  keyPlace: string;
  keySlide: string;
  keyFly: string;
  keyMill: string;
  keyDoubleMill: string;
  keyCapture: string;
  // Rules drawer
  rulesObjectiveTitle: string;
  rulesObjectiveBody: string;
  rulesPhasesTitle: string;
  rulesPhase1Title: string;
  rulesPhase1Body: string;
  rulesPhase2Title: string;
  rulesPhase2Body: string;
  rulesPhase3Title: string;
  rulesPhase3Body: string;
  rulesMillsTitle: string;
  rulesMillsBody1: string;
  rulesMillsBody2Prefix: string;
  rulesMillsBody2Strong: string;
  rulesMillsBody2Suffix: string;
  rulesShortcutsTitle: string;
  shortcutUndoRedo: string;
  shortcutHint: string;
  shortcutCamera: string;
  shortcutDock: string;
  shortcutMute: string;
  shortcutNew: string;
  // Stats drawer
  statGames: string;
  statDraws: string;
  statWhiteWins: string;
  statBlackWins: string;
  statPlayerWins: string;
  statAiWins: string;
  statCurrentStreak: string;
  statBestStreak: string;
  statMills: string;
  statDoubleMills: string;
  resetRecord: string;
  // Status messages
  winLessThanThree: (winner: string) => string;
  winNoMoves: (winner: string) => string;
  drawRepetition: string;
  drawFiftyMove: string;
  thinking: (actor: string) => string;
  doubleMillCapture: (actor: string) => string;
  millCapture: (actor: string) => string;
  placeOrSlide: (actor: string) => string;
  placePiece: (actor: string, left: number) => string;
  flyPiece: (actor: string) => string;
  chooseDestination: (actor: string, from: string) => string;
  selectPiece: (actor: string) => string;
  // Hints
  suggestionPrefix: (notation: string) => string;
  hintOnlyCapture: (node: string) => string;
  hintCapture: (node: string) => string;
  hintDoubleMill: (node: string) => string;
  hintMill: (node: string) => string;
  hintBlock: (node: string) => string;
  hintFly: (from: string, to: string) => string;
  hintPlace: (node: string) => string;
  hintMove: (notation: string) => string;
  // AI calculation trace visualizer
  calcToggle: string;
  calcReplay: string;
  calcPause: string;
  calcPrev: string;
  calcNext: string;
  calcMoveLabel: (n: number, player: string) => string;
  calcNodes: (n: number) => string;
  calcDepth: (d: number) => string;
  calcBestSoFar: string;
  calcLinesShown: (shown: number, total: number) => string;
  calcSpeedLabel: string;
  calcSpeedTitle: string;
  calcModeStep: string;
  calcModeAll: string;
  calcStepLabel: (current: number, total: number) => string;
  calcPrevStep: string;
  calcNextStep: string;
  // Rainbow normalized move ranking visualizer
  rankToggle: string;
  rankTitle: string;
  rankOn: string;
  rankOff: string;
  rankBestRed: string;
  rankWorstViolet: string;
  rankTeamYou: string;
  rankTeamSnowWhite: string;
  rankTeamWhite: string;
  rankTeamBlack: string;
  rankExplainBtn: string;
  rankHideExplainBtn: string;
  rankExplainScoring: string;
  rankExplainNorm: string;
  rankExplainSides: string;
  rankPvLabel: string;
  rankDeltaLabel: string;
  rankInspectHint: string;
  rankTotalLabel: string;
  rankFactorLabels: {
    material: string;
    closedMills: string;
    twoPiece: string;
    forkThreat: string;
    doubleMills: string;
    mobility: string;
    blocked: string;
    position: string;
    pendingCapture: string;
  };
  rankReasons: Record<RankReasonKey, string>;
  forestLabel: string;
  forestTitle: string;
  dwarfsLabel: string;
  dwarfsTitle: string;
  boardAnimLabel: string;
  boardAnimTitle: string;
  natureAnimLabel: string;
  natureAnimTitle: string;
  musicLabel: string;
  musicTitle: string;
  playMusicLabel: string;
  playMusicTitle: string;
  songsLabel: string;
  songsTitle: string;
  calcLegend: Record<'best' | 'mill' | 'capture' | 'cutoff' | 'root' | 'explore', string>;
  // Mouse camera guide & fullscreen controls
  mouseMenuTitle: string;
  mouseLeftClick: string;
  mouseLeftClickDesc: string;
  mouseLeftDrag: string;
  mouseLeftDragDesc: string;
  mouseLeftDragLockedDesc: string;
  mouseRightDrag: string;
  mouseRightDragDesc: string;
  mouseWheel: string;
  mouseWheelDesc: string;
  mouseWheelPress: string;
  mouseWheelPressDesc: string;
  fullscreenEnter: string;
  fullscreenExit: string;
  // 2D fallback
  fallbackNotice: (err: string) => string;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    title: "Nine Men's Morris in the Woods",
    storySubtitle: 'With Snow White and the Seven Dwarfs',
    subtitle: {
      classic9: 'Classic',
      lasker10: 'Lasker',
      morabaraba12: 'Twelve',
    },
    white: 'White',
    black: 'Black',
    whiteFirst: 'White (1st)',
    blackSecond: 'Black (2nd)',
    handShort: (n) => `${n} left`,
    hideControls: 'Hide Controls',
    showControls: 'Show Controls',
    undo: 'Undo',
    redo: 'Redo',
    hint: 'Hint',
    view: 'View',
    mute: 'Mute sound',
    unmute: 'Unmute sound',
    newGame: 'New Game',
    playAgain: 'Play Again',
    saveGame: 'Save',
    loadGame: 'Load',
    saveGameTitle: 'Save current game',
    loadGameTitle: 'Load saved game',
    noSavedGameTitle: 'No saved game yet',
    gameSaved: 'Saved!',
    gameLoaded: 'Loaded!',
    letSnowWhiteStart: 'Snow White 1st',
    letSnowWhiteStartTitle: 'Start a new match with Snow White playing White (1st)',
    youStartWhiteHint: 'You start with White · Snow White plays Black',
    snowWhiteStartsWhiteHint: 'Snow White starts with White · You play Black',
    lastMove: 'Last',
    navNotation: 'Move notation',
    navRules: 'Rules and shortcuts',
    navStats: 'Lifetime record',
    navSetup: 'Game setup',
    navDownload: 'Download (Linux & Windows)',
    closePanel: 'Close panel',
    tabSetup: 'Setup',
    tabNotation: 'Notation',
    tabRules: 'Rules',
    tabStats: 'Record',
    titleSetup: 'Game Setup',
    titleNotation: 'Move Notation',
    titleRules: 'Rules & Strategy',
    titleStats: 'Lifetime Record',
    opponentMode: 'Opponent Mode',
    modePvai: 'Vs AI',
    modePvp: '2 Players',
    modeAivai: 'AI Demo',
    yourPieces: 'Your Pieces',
    aiStrength: 'AI Strength',
    difficultyLabels: { novice: 'Novice', club: 'Club', master: 'Master' },
    variant: 'Variant',
    menSuffix: (n) => `${n} pieces`,
    variants: {
      classic9: {
        name: "Nine Men's Morris",
        desc: 'Traditional 9-piece game across three concentric squares.',
      },
      lasker10: {
        name: 'Lasker Morris',
        desc: '10 pieces each; players may either place or slide from the very first turn.',
      },
      morabaraba12: {
        name: "Twelve Men's Morris",
        desc: '12 pieces each with corner diagonals creating 20 possible mills.',
      },
    },
    houseRules: 'House Rules & Display',
    ruleFlying: 'Allow flying at 3 pieces',
    ruleBreakMill: 'Break mill if all opponent pieces are in mills',
    ruleThreefold: 'Threefold repetition draw',
    ruleFiftyMove: '50-move no-mill draw',
    ruleCoords: 'Show board coordinates (a7–g1)',
    ruleValidTargets: 'Highlight valid destinations',
    ruleNatureAnimations: 'Nature animations',
    movesCount: 'Moves',
    fiftyMoveClock: '50-move clock',
    repeatMax: 'Repeat max',
    noMovesYet: 'No moves played yet. Place a piece on any intersection to begin.',
    notationKey: 'Notation key:',
    keyPlace: 'place',
    keySlide: 'slide',
    keyFly: 'fly',
    keyMill: 'mill',
    keyDoubleMill: 'double mill',
    keyCapture: 'capture',
    rulesObjectiveTitle: 'Objective',
    rulesObjectiveBody:
      'Reduce your opponent to fewer than 3 pieces or leave them with no legal moves.',
    rulesPhasesTitle: 'Three Phases of Play',
    rulesPhase1Title: '1. Placing:',
    rulesPhase1Body: 'Alternate placing pieces onto empty intersections.',
    rulesPhase2Title: '2. Moving:',
    rulesPhase2Body: 'Slide one of your pieces along a board line to an adjacent empty intersection.',
    rulesPhase3Title: '3. Flying:',
    rulesPhase3Body: 'When reduced to exactly 3 pieces, you may jump to any empty intersection.',
    rulesMillsTitle: 'Mills & Captures',
    rulesMillsBody1:
      "Forming 3 in a row along any line completes a mill and lets you remove one opponent piece. Pieces inside an opponent's mill are protected unless all of their pieces belong to mills.",
    rulesMillsBody2Prefix: 'A ',
    rulesMillsBody2Strong: 'double mill',
    rulesMillsBody2Suffix: ' opens and closes a mill on consecutive turns to rapidly win pieces.',
    rulesShortcutsTitle: 'Keyboard Shortcuts',
    shortcutUndoRedo: 'Undo / Redo',
    shortcutHint: 'Move Hint',
    shortcutCamera: 'Cycle Camera',
    shortcutDock: 'Toggle Dock',
    shortcutMute: 'Mute Audio',
    shortcutNew: 'New Game',
    statGames: 'Games Played',
    statDraws: 'Draws',
    statWhiteWins: 'White Wins',
    statBlackWins: 'Black Wins',
    statPlayerWins: 'Vs AI Wins',
    statAiWins: 'AI Wins',
    statCurrentStreak: 'Current Streak',
    statBestStreak: 'Best Streak',
    statMills: 'Mills Formed',
    statDoubleMills: 'Double Mills',
    resetRecord: 'Reset Lifetime Record',
    winLessThanThree: (w) => `${w} wins — opponent reduced below 3 pieces`,
    winNoMoves: (w) => `${w} wins — opponent has no legal moves`,
    drawRepetition: 'Draw — threefold position repetition',
    drawFiftyMove: 'Draw — 50 moves without a mill or capture',
    thinking: (a) => `${a} is thinking...`,
    doubleMillCapture: (a) => `Double mill! ${a}: remove an opponent piece`,
    millCapture: (a) => `Mill! ${a}: remove an opponent piece`,
    placeOrSlide: (a) => `${a}: place a piece or slide one`,
    placePiece: (a, n) => `${a}: place a piece (${n} left)`,
    flyPiece: (a) => `${a}: fly any piece to any empty spot`,
    chooseDestination: (a, f) => `${a}: choose destination from ${f}`,
    selectPiece: (a) => `${a}: select a piece to move`,
    suggestionPrefix: (n) => `Suggestion (${n}):`,
    hintOnlyCapture: (node) => `Only legal piece to remove at ${node}.`,
    hintCapture: (node) => `Remove the piece at ${node} to disrupt their alignment.`,
    hintDoubleMill: (node) => `Forms a double mill at ${node}.`,
    hintMill: (node) => `Completes a mill at ${node} to earn a capture.`,
    hintBlock: (node) => `Blocks your opponent's immediate mill threat at ${node}.`,
    hintFly: (f, t) => `Fly from ${f} to ${t} to create counterplay.`,
    hintPlace: (node) => `Strong central intersection at ${node} for future mills.`,
    hintMove: (n) => `Improves mobility and mill pressure via ${n}.`,
    calcToggle: 'Calc Lines',
    calcReplay: 'Replay calculation',
    calcPause: 'Pause replay',
    calcPrev: 'Previous calculation',
    calcNext: 'Next calculation',
    calcMoveLabel: (n, p) => `Move ${n} · ${p}`,
    calcNodes: (n) => `${n.toLocaleString('en-US')} nodes`,
    calcDepth: (d) => `Depth ${d}`,
    calcBestSoFar: 'Best',
    calcLinesShown: (s, tot) => `${s}/${tot} lines`,
    calcSpeedLabel: 'Speed',
    calcSpeedTitle: 'Replay speed on time axis',
    calcModeStep: 'Step-by-step',
    calcModeAll: 'All lines',
    calcStepLabel: (cur, tot) => `Step ${cur}/${tot}`,
    calcPrevStep: 'Previous step',
    calcNextStep: 'Next step',
    rankToggle: 'Rank',
    rankTitle: 'Toggle rainbow move ranking (Red = best → Violet = worst) on/off',
    rankOn: 'ON',
    rankOff: 'OFF',
    rankBestRed: 'Best (Red)',
    rankWorstViolet: 'Worst (Violet)',
    rankTeamYou: 'Your turn',
    rankTeamSnowWhite: "Snow White's team",
    rankTeamWhite: 'White',
    rankTeamBlack: 'Black',
    rankExplainBtn: 'Explain',
    rankHideExplainBtn: 'Hide',
    rankExplainScoring:
      'Scoring: material count (±260/piece) weighs most, plus closed mills (+75–85), open 2-piece & fork threats (+38–140), double mills (+90), blocking enemy mills, mobility, and 4-way hub control.',
    rankExplainNorm:
      'Normalized color: Red = highest legal move score, Violet = lowest legal move score. Big score gaps push weaker moves quickly toward green, blue, or violet.',
    rankExplainSides:
      "Works for both sides — updates automatically on your turn and on Snow White's turn after every move, capture, undo, or redo.",
    rankPvLabel: 'Predicted line',
    rankDeltaLabel: 'vs #1',
    rankInspectHint: 'Click any ranked move below to see its exact score breakdown:',
    rankTotalLabel: 'Total',
    rankFactorLabels: {
      material: 'Pieces',
      closedMills: 'Closed mills',
      twoPiece: '2-piece threats',
      forkThreat: 'Fork threats',
      doubleMills: 'Double mills',
      mobility: 'Mobility',
      blocked: 'Blocked enemy',
      position: 'Hub position',
      pendingCapture: 'Capture bonus',
    },
    rankReasons: {
      'win-now': 'Winning move',
      'only-capture': 'Only capture',
      capture: 'Removes opponent piece',
      'double-mill': 'Double mill',
      mill: 'Closes a mill',
      'block-mill': "Blocks opponent's mill",
      'fork-threat': 'Creates threat / fork',
      hub: 'Strong hub position',
      trap: 'Restricts opponent',
      mobility: 'Improves mobility',
      'safe-move': 'Solid positional move',
    },
    forestLabel: 'Woods',
    forestTitle: 'Toggle fairy-tale forest environment on/off',
    dwarfsLabel: 'Dwarfs',
    dwarfsTitle: 'Toggle dwarfs & Snow White animations on/off',
    boardAnimLabel: 'Board',
    boardAnimTitle: 'Toggle board animations (flowers, pond, veggies, trunks) on/off',
    natureAnimLabel: 'Nature',
    natureAnimTitle: 'Toggle all nature animations (sway, creatures, leaves, birds, boot) on/off',
    musicLabel: 'Music',
    musicTitle: 'Toggle all background music (intro loop & songs) on/off',
    playMusicLabel: 'Play Music',
    playMusicTitle: 'Start playing background music right now',
    songsLabel: 'Songs',
    songsTitle: 'Toggle English, German & French songs on/off',
    calcLegend: {
      best: 'Best',
      mill: 'Mill',
      capture: 'Capture',
      cutoff: 'Pruned',
      root: 'Candidate',
      explore: 'Search',
    },
    mouseMenuTitle: '3D Camera Controls',
    mouseLeftClick: 'Left Click',
    mouseLeftClickDesc: 'Select, place & move pieces',
    mouseLeftDrag: 'Left Drag',
    mouseLeftDragDesc: 'Orbit & tilt 3D view',
    mouseLeftDragLockedDesc: 'Camera rotation disabled',
    mouseRightDrag: 'Right Drag',
    mouseRightDragDesc: 'Camera position locked',
    mouseWheel: 'Scroll Wheel',
    mouseWheelDesc: 'Zoom in & out',
    mouseWheelPress: 'Wheel Press + Drag',
    mouseWheelPressDesc: 'Smooth dolly zoom',
    fullscreenEnter: 'Full Screen',
    fullscreenExit: 'Reduce',
    fallbackNotice: (err) => `Using 2D board view (${err})`,
  },

  de: {
    title: 'Mühle im Wald',
    storySubtitle: 'Mit Schneewittchen und den sieben Zwergen',
    subtitle: {
      classic9: 'Klassisch',
      lasker10: 'Lasker',
      morabaraba12: 'Große Mühle',
    },
    white: 'Weiß',
    black: 'Schwarz',
    whiteFirst: 'Weiß (1.)',
    blackSecond: 'Schwarz (2.)',
    handShort: (n) => `${n} frei`,
    hideControls: 'Steuerung ausblenden',
    showControls: 'Steuerung zeigen',
    undo: 'Zurück',
    redo: 'Vor',
    hint: 'Tipp',
    view: 'Ansicht',
    mute: 'Ton aus',
    unmute: 'Ton an',
    newGame: 'Neues Spiel',
    playAgain: 'Nochmal spielen',
    saveGame: 'Speichern',
    loadGame: 'Laden',
    saveGameTitle: 'Aktuelles Spiel speichern',
    loadGameTitle: 'Gespeichertes Spiel laden',
    noSavedGameTitle: 'Noch kein Spielstand gespeichert',
    gameSaved: 'Gespeichert!',
    gameLoaded: 'Geladen!',
    letSnowWhiteStart: 'Schneewittchen 1.',
    letSnowWhiteStartTitle: 'Neues Spiel starten: Schneewittchen spielt Weiß (1.)',
    youStartWhiteHint: 'Du beginnst mit Weiß · Schneewittchen spielt Schwarz',
    snowWhiteStartsWhiteHint: 'Schneewittchen beginnt mit Weiß · Du spielst Schwarz',
    lastMove: 'Letzter',
    navNotation: 'Zugnotation',
    navRules: 'Regeln und Kürzel',
    navStats: 'Statistik',
    navSetup: 'Einstellungen',
    navDownload: 'Herunterladen (Linux & Windows)',
    closePanel: 'Schließen',
    tabSetup: 'Spiel',
    tabNotation: 'Notation',
    tabRules: 'Regeln',
    tabStats: 'Bilanz',
    titleSetup: 'Spieleinstellungen',
    titleNotation: 'Zugnotation',
    titleRules: 'Regeln & Strategie',
    titleStats: 'Gesamtbilanz',
    opponentMode: 'Spielmodus',
    modePvai: 'Gegen KI',
    modePvp: '2 Spieler',
    modeAivai: 'KI-Demo',
    yourPieces: 'Deine Steine',
    aiStrength: 'KI-Stärke',
    difficultyLabels: { novice: 'Leicht', club: 'Mittel', master: 'Meister' },
    variant: 'Variante',
    menSuffix: (n) => `${n} Steine`,
    variants: {
      classic9: {
        name: 'Mühle',
        desc: 'Klassisches Spiel mit 9 Steinen auf drei konzentrischen Quadraten.',
      },
      lasker10: {
        name: 'Lasker-Mühle',
        desc: '10 Steine pro Spieler; ab dem ersten Zug darf gesetzt oder gezogen werden.',
      },
      morabaraba12: {
        name: 'Große Mühle',
        desc: '12 Steine mit Eckdiagonalen für insgesamt 20 mögliche Mühlen.',
      },
    },
    houseRules: 'Regeln & Anzeige',
    ruleFlying: 'Springen ab 3 Steinen erlauben',
    ruleBreakMill: 'Mühle schlagen, falls alle Gegnersteine in Mühlen liegen',
    ruleThreefold: 'Remis bei dreifacher Stellungswiederholung',
    ruleFiftyMove: 'Remis nach 50 Zügen ohne Mühle',
    ruleCoords: 'Koordinaten anzeigen (a7–g1)',
    ruleValidTargets: 'Gültige Zielfelder hervorheben',
    ruleNatureAnimations: 'Naturanimationen',
    movesCount: 'Züge',
    fiftyMoveClock: '50-Züge-Regel',
    repeatMax: 'Wiederhol.',
    noMovesYet: 'Noch kein Zug gespielt. Setze einen Stein auf einen Schnittpunkt.',
    notationKey: 'Legende:',
    keyPlace: 'setzen',
    keySlide: 'ziehen',
    keyFly: 'springen',
    keyMill: 'Mühle',
    keyDoubleMill: 'Doppelmühle',
    keyCapture: 'schlagen',
    rulesObjectiveTitle: 'Spielziel',
    rulesObjectiveBody:
      'Reduziere deinen Gegner auf weniger als 3 Steine oder blockiere alle legalen Züge.',
    rulesPhasesTitle: 'Die drei Spielphasen',
    rulesPhase1Title: '1. Setzphase:',
    rulesPhase1Body: 'Abwechselnd Steine auf freie Schnittpunkte setzen.',
    rulesPhase2Title: '2. Zugphase:',
    rulesPhase2Body: 'Einen eigenen Stein entlang einer Linie auf ein freies Nachbarfeld ziehen.',
    rulesPhase3Title: '3. Springphase:',
    rulesPhase3Body: 'Mit genau 3 Steinen darfst du auf jedes beliebige freie Feld springen.',
    rulesMillsTitle: 'Mühlen & Schlagen',
    rulesMillsBody1:
      'Drei eigene Steine in einer Reihe bilden eine Mühle und erlauben das Entfernen eines gegnerischen Steins. Steine in einer Mühle sind geschützt, solange freie Steine vorhanden sind.',
    rulesMillsBody2Prefix: 'Eine ',
    rulesMillsBody2Strong: 'Zwickmühle',
    rulesMillsBody2Suffix: ' öffnet und schließt eine Mühle abwechselnd, um schnell Steine zu gewinnen.',
    rulesShortcutsTitle: 'Tastenkürzel',
    shortcutUndoRedo: 'Zurück / Vor',
    shortcutHint: 'Zugtipp',
    shortcutCamera: 'Kamera wechseln',
    shortcutDock: 'Leiste umschalten',
    shortcutMute: 'Ton ein/aus',
    shortcutNew: 'Neues Spiel',
    statGames: 'Partien',
    statDraws: 'Unentschieden',
    statWhiteWins: 'Siege Weiß',
    statBlackWins: 'Siege Schwarz',
    statPlayerWins: 'Siege gegen KI',
    statAiWins: 'KI-Siege',
    statCurrentStreak: 'Aktuelle Serie',
    statBestStreak: 'Beste Serie',
    statMills: 'Mühlen gebaut',
    statDoubleMills: 'Doppelmühlen',
    resetRecord: 'Bilanz zurücksetzen',
    winLessThanThree: (w) => `${w} gewinnt — Gegner hat weniger als 3 Steine`,
    winNoMoves: (w) => `${w} gewinnt — Gegner hat keinen Zug mehr`,
    drawRepetition: 'Remis — dreifache Stellungswiederholung',
    drawFiftyMove: 'Remis — 50 Züge ohne Mühle oder Schlag',
    thinking: (a) => `${a} überlegt...`,
    doubleMillCapture: (a) => `Doppelmühle! ${a}: gegnerischen Stein entfernen`,
    millCapture: (a) => `Mühle! ${a}: gegnerischen Stein entfernen`,
    placeOrSlide: (a) => `${a}: Stein setzen oder ziehen`,
    placePiece: (a, n) => `${a}: Stein setzen (${n} frei)`,
    flyPiece: (a) => `${a}: beliebig springen`,
    chooseDestination: (a, f) => `${a}: Zielfeld ab ${f} wählen`,
    selectPiece: (a) => `${a}: Stein zum Ziehen wählen`,
    suggestionPrefix: (n) => `Tipp (${n}):`,
    hintOnlyCapture: (node) => `Einzig möglicher Schlagstein auf ${node}.`,
    hintCapture: (node) => `Entferne den Stein auf ${node}, um die Reihe zu stören.`,
    hintDoubleMill: (node) => `Bildet eine Doppelmühle auf ${node}.`,
    hintMill: (node) => `Schließt eine Mühle auf ${node} und erlaubt einen Schlag.`,
    hintBlock: (node) => `Blockiert die drohende Mühle des Gegners auf ${node}.`,
    hintFly: (f, t) => `Von ${f} nach ${t} springen für Gegenspiel.`,
    hintPlace: (node) => `Starker Schnittpunkt auf ${node} für künftige Mühlen.`,
    hintMove: (n) => `Verbessert Beweglichkeit und Mühlendruck mit ${n}.`,
    calcToggle: 'Rechenwege',
    calcReplay: 'Berechnung abspielen',
    calcPause: 'Wiedergabe pausieren',
    calcPrev: 'Vorherige Berechnung',
    calcNext: 'Nächste Berechnung',
    calcMoveLabel: (n, p) => `Zug ${n} · ${p}`,
    calcNodes: (n) => `${n.toLocaleString('de-DE')} Knoten`,
    calcDepth: (d) => `Tiefe ${d}`,
    calcBestSoFar: 'Beste',
    calcLinesShown: (s, tot) => `${s}/${tot} Linien`,
    calcSpeedLabel: 'Tempo',
    calcSpeedTitle: 'Wiedergabetempo auf der Zeitachse',
    calcModeStep: 'Schrittweise',
    calcModeAll: 'Alle Linien',
    calcStepLabel: (cur, tot) => `Schritt ${cur}/${tot}`,
    calcPrevStep: 'Vorheriger Schritt',
    calcNextStep: 'Nächster Schritt',
    rankToggle: 'Rang',
    rankTitle: 'Regenbogen-Zugbewertung (Rot = bester → Violett = schlechtester) ein-/ausschalten',
    rankOn: 'AN',
    rankOff: 'AUS',
    rankBestRed: 'Bester (Rot)',
    rankWorstViolet: 'Schlechtester (Violett)',
    rankTeamYou: 'Dein Zug',
    rankTeamSnowWhite: 'Schneewittchens Team',
    rankTeamWhite: 'Weiß',
    rankTeamBlack: 'Schwarz',
    rankExplainBtn: 'Erklären',
    rankHideExplainBtn: 'Ausblenden',
    rankExplainScoring:
      'Wertung: Steinanzahl (±260/Stein) zählt am stärksten, dazu geschlossene Mühlen (+75–85), offene 2er- & Gabeldrohungen (+38–140), Zwickmühlen (+90), gegnerische Mühlen blockieren, Beweglichkeit und Kreuzungspunkte.',
    rankExplainNorm:
      'Normierte Farbe: Rot = stärkster legaler Zug, Violett = schwächster. Große Bewertungsabstände schieben schwächere Züge sofort Richtung Grün, Blau oder Violett.',
    rankExplainSides:
      'Gilt für beide Seiten — wechselt automatisch zwischen deinem Zug und Schneewittchens Team nach jedem Zug, Schlag, Rückgängig oder Wiederholen.',
    rankPvLabel: 'Erwartete Zugfolge',
    rankDeltaLabel: 'zu #1',
    rankInspectHint: 'Klicke auf einen Zug unten für seine genaue Punkte-Aufschlüsselung:',
    rankTotalLabel: 'Gesamt',
    rankFactorLabels: {
      material: 'Steine',
      closedMills: 'Mühlen',
      twoPiece: '2er-Drohungen',
      forkThreat: 'Gabeldrohungen',
      doubleMills: 'Zwickmühlen',
      mobility: 'Beweglichkeit',
      blocked: 'Blockierter Gegner',
      position: 'Kreuzungen',
      pendingCapture: 'Schlagbonus',
    },
    rankReasons: {
      'win-now': 'Gewinnzug',
      'only-capture': 'Einziger Schlagzug',
      capture: 'Schlägt gegnerischen Stein',
      'double-mill': 'Zwickmühle / Doppelmühle',
      mill: 'Schließt eine Mühle',
      'block-mill': 'Blockiert gegn. Mühle',
      'fork-threat': 'Erzeugt Drohung / Gabel',
      hub: 'Starker Kreuzungspunkt',
      trap: 'Engt Gegner ein',
      mobility: 'Mehr Beweglichkeit',
      'safe-move': 'Solider Positionszug',
    },
    forestLabel: 'Wald',
    forestTitle: 'Waldumgebung um das Brett ein-/ausschalten',
    dwarfsLabel: 'Zwerge',
    dwarfsTitle: 'Zwergen- & Schneewittchen-Animationen ein-/ausschalten',
    boardAnimLabel: 'Brett',
    boardAnimTitle: 'Brett-Animationen (Blumen, Teich, Gemüse, Stämme) ein-/ausschalten',
    natureAnimLabel: 'Natur',
    natureAnimTitle: 'Alle Naturanimationen (Wind, Tiere, Laub, Vögel, Stiefel) ein-/ausschalten',
    musicLabel: 'Musik',
    musicTitle: 'Gesamte Hintergrundmusik (Intro & Lieder) ein-/ausschalten',
    playMusicLabel: 'Musik abspielen',
    playMusicTitle: 'Hintergrundmusik sofort abspielen',
    songsLabel: 'Lieder',
    songsTitle: 'Englische, deutsche & französische Lieder ein-/ausschalten',
    calcLegend: {
      best: 'Beste',
      mill: 'Mühle',
      capture: 'Schlag',
      cutoff: 'Schnitt',
      root: 'Kandidat',
      explore: 'Suche',
    },
    mouseMenuTitle: '3D-Kamerasteuerung',
    mouseLeftClick: 'Linksklick',
    mouseLeftClickDesc: 'Steine wählen & setzen',
    mouseLeftDrag: 'Links ziehen',
    mouseLeftDragDesc: '3D-Ansicht drehen & neigen',
    mouseLeftDragLockedDesc: 'Kameradrehung deaktiviert',
    mouseRightDrag: 'Rechts ziehen',
    mouseRightDragDesc: 'Kameraposition gesperrt',
    mouseWheel: 'Mausrad',
    mouseWheelDesc: 'Hinein- & herauszoomen',
    mouseWheelPress: 'Rad drücken + ziehen',
    mouseWheelPressDesc: 'Sanftes Dolly-Zoomen',
    fullscreenEnter: 'Vollbild',
    fullscreenExit: 'Verkleinern',
    fallbackNotice: (err) => `2D-Ansicht aktiv (${err})`,
  },

  fr: {
    title: 'Jeu du Moulin dans le bois',
    storySubtitle: 'Avec Blanche-Neige et les sept nains',
    subtitle: {
      classic9: 'Classique',
      lasker10: 'Lasker',
      morabaraba12: 'Douze',
    },
    white: 'Blanc',
    black: 'Noir',
    whiteFirst: 'Blanc (1er)',
    blackSecond: 'Noir (2e)',
    handShort: (n) => `${n} en main`,
    hideControls: 'Masquer les contrôles',
    showControls: 'Afficher les contrôles',
    undo: 'Annuler',
    redo: 'Rétablir',
    hint: 'Indice',
    view: 'Vue',
    mute: 'Couper le son',
    unmute: 'Activer le son',
    newGame: 'Nouvelle partie',
    playAgain: 'Rejouer',
    saveGame: 'Sauver',
    loadGame: 'Charger',
    saveGameTitle: 'Sauvegarder la partie en cours',
    loadGameTitle: 'Charger la partie sauvegardée',
    noSavedGameTitle: 'Aucune partie sauvegardée',
    gameSaved: 'Sauvé !',
    gameLoaded: 'Chargée !',
    letSnowWhiteStart: 'Blanche-Neige 1re',
    letSnowWhiteStartTitle: 'Nouvelle partie avec Blanche-Neige en Blanc (1er)',
    youStartWhiteHint: 'Vous commencez en Blanc · Blanche-Neige joue Noir',
    snowWhiteStartsWhiteHint: 'Blanche-Neige commence en Blanc · Vous jouez Noir',
    lastMove: 'Dernier',
    navNotation: 'Notation',
    navRules: 'Règles et raccourcis',
    navStats: 'Palmarès',
    navSetup: 'Réglages',
    navDownload: 'Télécharger (Linux & Windows)',
    closePanel: 'Fermer',
    tabSetup: 'Partie',
    tabNotation: 'Notation',
    tabRules: 'Règles',
    tabStats: 'Bilan',
    titleSetup: 'Configuration',
    titleNotation: 'Notation des coups',
    titleRules: 'Règles & Stratégie',
    titleStats: 'Palmarès',
    opponentMode: 'Mode de jeu',
    modePvai: 'Vs IA',
    modePvp: '2 Joueurs',
    modeAivai: 'Démo IA',
    yourPieces: 'Vos pions',
    aiStrength: "Niveau de l'IA",
    difficultyLabels: { novice: 'Débutant', club: 'Club', master: 'Maître' },
    variant: 'Variante',
    menSuffix: (n) => `${n} pions`,
    variants: {
      classic9: {
        name: 'Jeu du Moulin',
        desc: 'Jeu traditionnel à 9 pions sur trois carrés concentriques.',
      },
      lasker10: {
        name: 'Moulin de Lasker',
        desc: '10 pions chacun ; on peut poser ou déplacer dès le premier tour.',
      },
      morabaraba12: {
        name: 'Moulin à douze pions',
        desc: '12 pions avec diagonales formant 20 moulins possibles.',
      },
    },
    houseRules: 'Règles & Affichage',
    ruleFlying: 'Autoriser le vol à 3 pions',
    ruleBreakMill: "Prendre dans un moulin si tous les pions adverses y sont",
    ruleThreefold: 'Nulle par triple répétition',
    ruleFiftyMove: 'Nulle après 50 coups sans moulin',
    ruleCoords: 'Afficher les coordonnées (a7–g1)',
    ruleValidTargets: 'Indiquer les cases valides',
    ruleNatureAnimations: 'Animations de la nature',
    movesCount: 'Coups',
    fiftyMoveClock: 'Règle des 50',
    repeatMax: 'Répét. max',
    noMovesYet: 'Aucun coup joué. Posez un pion sur une intersection pour commencer.',
    notationKey: 'Légende :',
    keyPlace: 'poser',
    keySlide: 'glisser',
    keyFly: 'voler',
    keyMill: 'moulin',
    keyDoubleMill: 'double moulin',
    keyCapture: 'prise',
    rulesObjectiveTitle: 'Objectif',
    rulesObjectiveBody:
      "Réduisez votre adversaire à moins de 3 pions ou privez-le de tout coup légal.",
    rulesPhasesTitle: 'Les trois phases',
    rulesPhase1Title: '1. Pose :',
    rulesPhase1Body: 'Placez alternativement vos pions sur les intersections libres.',
    rulesPhase2Title: '2. Déplacement :',
    rulesPhase2Body: "Faites glisser un pion le long d'une ligne vers une case adjacente libre.",
    rulesPhase3Title: '3. Vol :',
    rulesPhase3Body: 'Avec exactement 3 pions, sautez vers n’importe quelle intersection libre.',
    rulesMillsTitle: 'Moulins & Captures',
    rulesMillsBody1:
      'Aligner 3 pions forme un moulin et permet de retirer un pion adverse. Les pions dans un moulin adverse sont protégés tant que d’autres pions restent libres.',
    rulesMillsBody2Prefix: 'Un ',
    rulesMillsBody2Strong: 'double moulin',
    rulesMillsBody2Suffix: ' s’ouvre et se referme à chaque tour pour capturer rapidement.',
    rulesShortcutsTitle: 'Raccourcis clavier',
    shortcutUndoRedo: 'Annuler / Rétablir',
    shortcutHint: 'Indice',
    shortcutCamera: 'Changer de vue',
    shortcutDock: 'Afficher / Masquer',
    shortcutMute: 'Son',
    shortcutNew: 'Nouvelle partie',
    statGames: 'Parties jouées',
    statDraws: 'Nulles',
    statWhiteWins: 'Victoires Blanc',
    statBlackWins: 'Victoires Noir',
    statPlayerWins: 'Victoires vs IA',
    statAiWins: "Victoires de l'IA",
    statCurrentStreak: 'Série en cours',
    statBestStreak: 'Meilleure série',
    statMills: 'Moulins formés',
    statDoubleMills: 'Doubles moulins',
    resetRecord: 'Réinitialiser le bilan',
    winLessThanThree: (w) => `${w} gagne — moins de 3 pions adverses`,
    winNoMoves: (w) => `${w} gagne — aucun coup légal restant`,
    drawRepetition: 'Nulle — triple répétition de position',
    drawFiftyMove: 'Nulle — 50 coups sans moulin ni capture',
    thinking: (a) => `${a} réfléchit...`,
    doubleMillCapture: (a) => `Double moulin ! ${a} : retirez un pion adverse`,
    millCapture: (a) => `Moulin ! ${a} : retirez un pion adverse`,
    placeOrSlide: (a) => `${a} : posez ou déplacez un pion`,
    placePiece: (a, n) => `${a} : posez un pion (${n} en main)`,
    flyPiece: (a) => `${a} : volez vers n'importe quelle case libre`,
    chooseDestination: (a, f) => `${a} : choisissez la destination depuis ${f}`,
    selectPiece: (a) => `${a} : sélectionnez un pion à déplacer`,
    suggestionPrefix: (n) => `Indice (${n}) :`,
    hintOnlyCapture: (node) => `Seul pion prenable en ${node}.`,
    hintCapture: (node) => `Retirez le pion en ${node} pour briser l'alignement.`,
    hintDoubleMill: (node) => `Forme un double moulin en ${node}.`,
    hintMill: (node) => `Complète un moulin en ${node} pour capturer.`,
    hintBlock: (node) => `Bloque le moulin immédiat adverse en ${node}.`,
    hintFly: (f, t) => `Volez de ${f} vers ${t} pour créer du contre-jeu.`,
    hintPlace: (node) => `Intersection centrale forte en ${node} pour les moulins.`,
    hintMove: (n) => `Améliore la mobilité et la pression via ${n}.`,
    calcToggle: 'Calculs',
    calcReplay: 'Rejouer le calcul',
    calcPause: 'Mettre en pause',
    calcPrev: 'Calcul précédent',
    calcNext: 'Calcul suivant',
    calcMoveLabel: (n, p) => `Coup ${n} · ${p}`,
    calcNodes: (n) => `${n.toLocaleString('fr-FR')} nœuds`,
    calcDepth: (d) => `Prof. ${d}`,
    calcBestSoFar: 'Meilleur',
    calcLinesShown: (s, tot) => `${s}/${tot} lignes`,
    calcSpeedLabel: 'Vitesse',
    calcSpeedTitle: "Vitesse de lecture sur l'axe temporel",
    calcModeStep: 'Étape par étape',
    calcModeAll: 'Toutes lignes',
    calcStepLabel: (cur, tot) => `Étape ${cur}/${tot}`,
    calcPrevStep: 'Étape précédente',
    calcNextStep: 'Étape suivante',
    rankToggle: 'Rang',
    rankTitle: 'Activer/désactiver le classement arc-en-ciel des coups (Rouge = meilleur → Violet = pire)',
    rankOn: 'ON',
    rankOff: 'OFF',
    rankBestRed: 'Meilleur (Rouge)',
    rankWorstViolet: 'Pire (Violet)',
    rankTeamYou: 'Votre tour',
    rankTeamSnowWhite: 'Équipe Blanche-Neige',
    rankTeamWhite: 'Blanc',
    rankTeamBlack: 'Noir',
    rankExplainBtn: 'Expliquer',
    rankHideExplainBtn: 'Masquer',
    rankExplainScoring:
      'Score : le matériel (±260/pion) pèse le plus, puis moulins fermés (+75–85), menaces à 2 pions / fourchettes (+38–140), doubles moulins (+90), blocage adverse, mobilité et carrefours centraux.',
    rankExplainNorm:
      "Couleur normalisée : Rouge = meilleur coup légal, Violet = moins bon. Un grand écart de score fait vite passer les autres coups vers le vert, bleu ou violet.",
    rankExplainSides:
      "Actif pour les deux camps — se met à jour automatiquement à votre tour comme à celui de Blanche-Neige après chaque coup, prise, annulation ou rétablissement.",
    rankPvLabel: 'Ligne prévue',
    rankDeltaLabel: 'écart n°1',
    rankInspectHint: 'Cliquez sur un coup ci-dessous pour voir le détail exact de son score :',
    rankTotalLabel: 'Total',
    rankFactorLabels: {
      material: 'Pions',
      closedMills: 'Moulins fermés',
      twoPiece: 'Menaces (2 pions)',
      forkThreat: 'Fourchettes',
      doubleMills: 'Doubles moulins',
      mobility: 'Mobilité',
      blocked: 'Adversaire bloqué',
      position: 'Carrefours',
      pendingCapture: 'Bonus de prise',
    },
    rankReasons: {
      'win-now': 'Coup gagnant',
      'only-capture': 'Seule prise possible',
      capture: 'Retire un pion adverse',
      'double-mill': 'Double moulin',
      mill: 'Ferme un moulin',
      'block-mill': 'Bloque un moulin adverse',
      'fork-threat': 'Crée une menace / fourchette',
      hub: 'Carrefour stratégique',
      trap: 'Bloque l’adversaire',
      mobility: 'Améliore la mobilité',
      'safe-move': 'Coup positionnel solide',
    },
    forestLabel: 'Forêt',
    forestTitle: 'Activer/désactiver la forêt autour du plateau',
    dwarfsLabel: 'Nains',
    dwarfsTitle: 'Activer/désactiver les animations des nains et Blanche-Neige',
    boardAnimLabel: 'Plateau',
    boardAnimTitle: 'Activer/désactiver les animations du plateau (fleurs, mare, potager, troncs)',
    natureAnimLabel: 'Nature',
    natureAnimTitle: 'Activer/désactiver toutes les animations de la nature (vent, animaux, feuilles, oiseaux, botte)',
    musicLabel: 'Musique',
    musicTitle: 'Activer/désactiver toute la musique de fond (intro & chansons)',
    playMusicLabel: 'Jouer musique',
    playMusicTitle: 'Lancer immédiatement la musique de fond',
    songsLabel: 'Chansons',
    songsTitle: 'Activer/désactiver les chansons EN, DE & FR',
    calcLegend: {
      best: 'Meilleur',
      mill: 'Moulin',
      capture: 'Prise',
      cutoff: 'Élagué',
      root: 'Candidat',
      explore: 'Recherche',
    },
    mouseMenuTitle: 'Contrôles caméra 3D',
    mouseLeftClick: 'Clic gauche',
    mouseLeftClickDesc: 'Sélectionner & poser un pion',
    mouseLeftDrag: 'Glisser gauche',
    mouseLeftDragDesc: 'Pivoter & incliner la vue 3D',
    mouseLeftDragLockedDesc: 'Rotation caméra désactivée',
    mouseRightDrag: 'Glisser droit',
    mouseRightDragDesc: 'Position caméra verrouillée',
    mouseWheel: 'Molette',
    mouseWheelDesc: 'Zoomer / dézoomer',
    mouseWheelPress: 'Clic molette + glisser',
    mouseWheelPressDesc: 'Zoom fluide',
    fullscreenEnter: 'Plein écran',
    fullscreenExit: 'Réduire',
    fallbackNotice: (err) => `Vue 2D active (${err})`,
  },
};

export function getPlayerName(player: Player, lang: Language): string {
  return player === 'light' ? TRANSLATIONS[lang].white : TRANSLATIONS[lang].black;
}
