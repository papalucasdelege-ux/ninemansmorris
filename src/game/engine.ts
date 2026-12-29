import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  ADJ_STANDARD,
  ADJ_WITH_DIAGONALS,
  BOARD_HALF_SIZE,
  BOARD_OUTER_HALF_SIZE,
  BOARD_SURFACE_Y,
  DIAGONAL_EDGES,
  GROUND_Y,
  NODE_COUNT,
  NODE_LABELS,
  NODE_MILLS_STANDARD,
  NODE_MILLS_WITH_DIAGONALS,
  NODE_WORLD_POS,
  OPPONENT,
  STANDARD_EDGES,
  VARIANT_INFO,
  WOOD_THEMES,
} from './constants.ts';
import { TRANSLATIONS, getPlayerName } from './i18n.ts';
import { chooseBestMoveWithTrace, computeHint, evaluateRootMoveRankings } from './ai.ts';
import {
  AI_EVENT_INT,
  AI_EVENT_OPACITY,
  AI_EVENT_ORDER,
  AI_EVENT_PRIORITY,
  AI_EVENT_RGB,
} from './calcColors.ts';
import { CharacterDirector } from './characters.ts';
import { FairyTaleForestDirector } from './forest.ts';
import {
  GardenLabyrinthBoard,
  TRUNK_STUMP_TOP_Y,
  createVariedFlowerGeometries,
  type GardenEpisodeMode,
  type VariedFlowerGeometries,
} from './gardenBoard.ts';
import { WoodlandBunnyDirector } from './bunny.ts';
import { WoodlandMoleDirector } from './mole.ts';
import { GiantFootDirector } from './giantFoot.ts';
import { FallingLeavesDirector } from './fallingLeaves.ts';
import { WormBirdDirector } from './wormBird.ts';
import { CuckooDirector } from './cuckoo.ts';
import { WoodpeckerDirector } from './woodpecker.ts';
import { DragonflyDirector } from './dragonfly.ts';
import { WoodAntDirector } from './ants.ts';
import { woodAudio } from './audio.ts';
import { themeSongs } from './themeSongs.ts';
import {
  applyMove,
  createInitialState,
  getAllActiveMillLines,
  getCapturableNodes,
  getCurrentPhase,
  getMaxRepetitionCount,
  getPlayerPhase,
  getValidDestinationsFrom,
} from './rules.ts';
import {
  DEFAULT_PREFS,
  getSavedGameTimestamp,
  loadGameFromStorage,
  loadPreferences,
  loadStats,
  saveGameToStorage,
  savePreferences,
  saveStats,
} from './storage.ts';
import { textureCache } from './textures.ts';
import { DWARF_SITUATION_INDEX } from './story.ts';
import type {
  AiCalcEvent,
  AiEventKind,
  AiSearchTrace,
  CalcViewMode,
  CameraPresetId,
  Difficulty,
  DwarfId,
  DwarfSituation,
  GameMode,
  GameMove,
  GameState,
  GameStats,
  GameVariant,
  HintSuggestion,
  HudSnapshot,
  Language,
  MoveRankSummary,
  Player,
  RuleConfig,
  SavedGameData,
  SnowWhiteMessage,
  SnowWhiteMessageKey,
  SnowWhiteMood,
  WoodThemeId,
} from './types.ts';

const CALC_MAX_EVENTS = 1400;
const CALC_ARC_SEGMENTS = 8;
const CALC_BEST_ARC_SEGMENTS = 20;
const CALC_MAX_TRACES = 40;
const CALC_REPLAY_WALL_MS = 2800;
const CALC_SPEED_MIN = 0.05;
const CALC_SPEED_MAX = 2.0;

// Pre-allocated math helpers (zero GC inside render loop)
const _vec3 = new THREE.Vector3();
const _vec3b = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _scale = new THREE.Vector3(1, 1, 1);
const _up = new THREE.Vector3(0, 1, 0);

interface PieceEntity {
  id: string;
  player: Player;
  slotIndex: number; // 0..11
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  potGroup: THREE.Group;
  node: number | null; // null if floating in reserve void or captured
  captured: boolean;
  // Smooth animation state (interpolated in rAF)
  animActive: boolean;
  animStartTime: number;
  animDuration: number;
  animFrom: THREE.Vector3;
  animTo: THREE.Vector3;
  animArcHeight: number;
  targetPos: THREE.Vector3;
  baseY: number;
  visible: boolean;
  dwarfCarryUntil: number;
}

interface CameraPreset {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  perspective: {
    position: new THREE.Vector3(0, 10.6, 10.8),
    target: new THREE.Vector3(0, 0.25, -0.5),
  },
  topdown: {
    position: new THREE.Vector3(0, 14.4, 0.08),
    target: new THREE.Vector3(0, 0.25, 0),
  },
  low: {
    position: new THREE.Vector3(0, 4.7, 11.6),
    target: new THREE.Vector3(0, 0.35, 0),
  },
  side: {
    position: new THREE.Vector3(9.6, 7.6, 6.8),
    target: new THREE.Vector3(0, 0.28, 0),
  },
};

const IDLE_ZOOM_OUT_MS = 6000;
const IDLE_MAX_VIEW_GOAL: CameraPreset = {
  position: new THREE.Vector3(0, 14.3, 14.4),
  target: new THREE.Vector3(0, 0.25, -0.9),
};

// Side pieces hover directly over the pure black void flanking the wooden board
const SIDE_PIECE_OFFSET_X = 5.55;
const SIDE_HOVER_Y = 0.36;

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class MorrisEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: HudSnapshot) => void;

  // Device profile split
  private readonly isMobile: boolean;
  private readonly isSoftwareGl: boolean;

  // Three.js core (pure JS, strictly decoupled from React)
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private controls: OrbitControls | null = null;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();

  // Scene hierarchy refs
  private boardGroup: THREE.Group | null = null;
  private woodBoardVisuals: THREE.Group | null = null;
  private outerFrameGroup: THREE.Group | null = null;
  private gardenBoard: GardenLabyrinthBoard | null = null;
  private sharedFlowerGeos: VariedFlowerGeometries | null = null;
  private lastPiecePotBlend = -1;
  private lastGardenActive = false;
  private lastGardenMode: GardenEpisodeMode = 'flowers';
  private activeSurfaceY = BOARD_SURFACE_Y;
  private activePieceRestY = BOARD_SURFACE_Y + 0.011;
  private diagonalLinesGroup: THREE.Group | null = null;
  private millBeamsGroup: THREE.Group | null = null;
  private hintBeamMesh: THREE.Mesh | null = null;
  private coordsGroup: THREE.Group | null = null;
  private lastCoordStyle: 'wood' | 'floral' | 'trunks' = 'wood';
  private coordFileMats = new Map<string, THREE.MeshBasicMaterial>();
  private coordRankMats = new Map<string, THREE.MeshBasicMaterial>();
  private spokenCoordFiles = new Set<string>();
  private spokenCoordRanks = new Set<string>();
  private moveCoordFiles = new Set<string>();
  private moveCoordRanks = new Set<string>();
  private moveCoordUntilMs = 0;
  private hoverCoordFile: string | null = null;
  private hoverCoordRank: string | null = null;
  private readonly hoverBoardPlane = new THREE.Plane(
    new THREE.Vector3(0, 1, 0),
    -BOARD_SURFACE_Y
  );
  private readonly hoverBoardHit = new THREE.Vector3();
  private hitTargets: THREE.Mesh[] = [];
  private hoverMarker: THREE.Mesh | null = null;
  private selectedMarker: THREE.Mesh | null = null;
  private lastMoveMarkers: THREE.Mesh[] = [];
  private targetMarkers: THREE.Mesh[] = [];
  private captureMarkers: THREE.Mesh[] = [];
  private hintMarkers: THREE.Mesh[] = [];
  private pieces: PieceEntity[] = [];

  // Two-wood matte board & carved piece materials (ZERO metal, ZERO shine)
  private fieldMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial | null = null;
  private frameAndLineMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial | null = null;
  private lightPieceMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial | null = null;
  private darkPieceMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial | null = null;

  // Disposable geometry/material lists
  private geometries: THREE.BufferGeometry[] = [];
  private extraMaterials: THREE.Material[] = [];

  // Crisp multicolor AI calculation line overlay (NormalBlending per-kind to prevent white blowout)
  private calcGroup: THREE.Group | null = null;
  private calcKindBuffers: Record<
    AiEventKind,
    { geo: THREE.BufferGeometry; pos: Float32Array; cursor: number }
  > | null = null;
  private calcPointsGeo: THREE.BufferGeometry | null = null;
  private calcPointPos: Float32Array | null = null;
  private calcPointCol: Float32Array | null = null;
  private calcStemGeo: THREE.BufferGeometry | null = null;
  private calcStemPos: Float32Array | null = null;
  private calcStemCol: Float32Array | null = null;
  private calcAnchorGeo: THREE.BufferGeometry | null = null;
  private calcAnchorPos: Float32Array | null = null;
  private calcAnchorCol: Float32Array | null = null;
  private calcBestGeo: THREE.BufferGeometry | null = null;
  private calcBestPos: Float32Array | null = null;
  private calcBestLine: THREE.Line | null = null;

  // Articulated 3D Snow White and Seven Dwarfs director
  private characterDirector: CharacterDirector | null = null;
  private forestDirector: FairyTaleForestDirector | null = null;
  private bunnyDirector: WoodlandBunnyDirector | null = null;
  private moleDirector: WoodlandMoleDirector | null = null;
  private giantFootDirector: GiantFootDirector | null = null;
  private fallingLeavesDirector: FallingLeavesDirector | null = null;
  private wormBirdDirector: WormBirdDirector | null = null;
  private cuckooDirector: CuckooDirector | null = null;
  private woodpeckerDirector: WoodpeckerDirector | null = null;
  private dragonflyDirector: DragonflyDirector | null = null;
  private antsDirector: WoodAntDirector | null = null;
  private shakeIntensity = 0;
  private shakeOffsetX = 0;
  private shakeOffsetY = 0;
  private readonly voidBgColor = new THREE.Color(0x000000);
  private readonly forestBgColor = new THREE.Color(0x16241d);
  private readonly forestFog = new THREE.FogExp2(0x18261e, 0.021);

  // Loops
  private rafId = 0;
  private simTimerId = 0;
  private resizeObserver: ResizeObserver | null = null;
  private disposed = false;
  private contextLost = false;
  private lastFrameTime = performance.now();
  private lastHoverRaycast = 0;
  private pointerDownPos = { x: 0, y: 0 };
  private isDraggingOrbit = false;
  private activeCameraGoal: CameraPreset | null = null;
  private lastUserActivityMs = performance.now();
  private idleZoomOutActive = false;
  private hoveredNode: number | null = null;
  private renderBusy = false;
  private renderDirty = false;
  private continuousAnimTime = 0;

  // Game state (pure JS, never stored in React state)
  private gameState: GameState;
  private undoStack: GameState[] = [];
  private redoStack: GameState[] = [];
  private selectedNode: number | null = null;
  private mode: GameMode;
  private humanSide: Player;
  private difficulty: Difficulty;
  private woodTheme: WoodThemeId;
  private cameraPreset: CameraPresetId = 'perspective';
  private soundEnabled: boolean;
  private showCoordinates: boolean;
  private showValidTargets: boolean;
  private language: Language;
  private rules: RuleConfig;
  private stats: GameStats;
  private hint: HintSuggestion | null = null;
  private webglError: string | null = null;
  private aiThinking = false;
  private aiThinkTicksRemaining = 0;
  private waitingForWelcomeSpeech = false;
  private welcomeSpeechMsgId: number | null = null;
  private welcomeFallbackTimer: number | null = null;
  private swVoiceActive = true;
  private pendingSpokenActions = new Map<number, () => void>();
  private pendingSpokenActionTimers = new Map<number, number>();
  private pendingSpokenPieces = new Map<number, PieceEntity>();
  private pendingDwarfActionStarters = new Map<number, (durationMs?: number) => void>();
  private pendingDwarfActionFallbackTimers = new Map<number, number>();
  private pendingDwarfActionPieces = new Map<number, PieceEntity>();
  private activeDwarfReplies = new Set<number>();
  private activeDwarfReplyTimers = new Map<number, number>();
  private dwarfMoveBusyUntilMs = 0;
  private pendingPieceSfxTimers: number[] = [];
  private gameEndRecorded = false;
  private millPulseTimer = 0;

  // Timed AI calculation trace history & playback state
  private showCalcLines = false;
  private calcTraces: AiSearchTrace[] = [];
  private calcTraceIndex = -1;
  private calcCursorMs = 0;
  private calcVisibleCount = 0;
  private calcPlaying = false;
  private calcSpeed = 0.5;
  private calcViewMode: CalcViewMode = 'step';
  private calcSteps: AiCalcEvent[] = [];
  private calcStepIndex = 0;
  private calcStepAccumSec = 0;
  private calcCurrentBestNotation: string | null = null;
  private calcCurrentBestScore: number | null = null;
  private calcLastEmitTime = 0;

  // Switchable normalized Rainbow Move Ranking overlay (Red=best -> Violet=worst) for both sides
  private showMoveRank = false;
  private moveRankSummary: MoveRankSummary | null = null;
  private moveRankCacheKey = '';
  private rankGroup: THREE.Group | null = null;
  private rankRings: THREE.Mesh[] = [];
  private rankRingMats: THREE.MeshBasicMaterial[] = [];
  private rankShadows: THREE.Mesh[] = [];
  private rankShadowMats: THREE.MeshBasicMaterial[] = [];
  private rankShadowTex: THREE.CanvasTexture | null = null;
  private rankBaseScales: number[] = [];
  private rankHasPiece: boolean[] = [];
  private rankSprites: THREE.Mesh[] = [];
  private rankSpriteMats: THREE.MeshBasicMaterial[] = [];
  private rankArcLines: THREE.Line[] = [];
  private rankArcMats: THREE.LineBasicMaterial[] = [];
  private rankArcGeos: THREE.BufferGeometry[] = [];
  private rankBadgeTexCache = new Map<number, THREE.CanvasTexture>();
  private rankTopNode = -1;
  private rankBestMoveIndexAtNode: number[] = Array(NODE_COUNT).fill(-1);

  // Display-only playing time chronometers (count-up only, never trigger a timeout)
  private elapsedLightMs = 0;
  private elapsedDarkMs = 0;
  private lastClockEmitSecLight = -1;
  private lastClockEmitSecDark = -1;
  private savedGameAt: number | null = null;

  // Snow White narrative state (she plays Black alongside the Seven Dwarfs)
  private showCharacters = true;
  private showForest = true;
  private showBoardAnimations = true;
  private showNatureAnimations = true;
  private snowWhiteMood: SnowWhiteMood = 'welcome';
  private snowWhiteMessages: SnowWhiteMessage[] = [];
  private nextStoryMsgId = 1;
  private storyVariantCounters: Partial<Record<SnowWhiteMessageKey, number>> = {};
  private pendingGrumpyAnger = false;
  private isSnowWhiteDesperate = false;
  private lastDesperationMoveNum = -99;
  private lastTakingLeadMoveNum = -99;
  private lastMillBlockedMoveNum = -99;
  private lastNearlyTrappedMoveNum = -99;
  private lastGiantSpeechMs = -99999;
  private lastWoodlandDwarfSpeechMs = -99999;
  private pendingDesperationSpeech = false;
  private readonly dwarfVoiceRotation: DwarfId[] = [
    'doc',
    'grumpy',
    'happy',
    'sleepy',
    'bashful',
    'sneezy',
    'dopey',
  ];
  private dwarfVoiceCursor = 0;
  private lastSpokenDwarf: DwarfId | null = null;
  private lastDwarfRemarkMove = -10;
  private lastClickedDwarf: DwarfId | null = null;
  private lastClickedDwarfIdx = 0;

  // Bound event listeners
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundPointerLeave: () => void;
  private hoveredDwarf: DwarfId | null = null;
  private lastDwarfHoverX = -999;
  private lastDwarfHoverY = -999;
  private onDwarfHover: ((info: { id: DwarfId; x: number; y: number } | null) => void) | null = null;
  private onRankClick: ((info: { node: number; moveIndex: number; x: number; y: number } | null) => void) | null = null;
  private boundContextLost: (e: Event) => void;
  private boundContextRestored: () => void;

  constructor(container: HTMLElement, onSnapshot: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;

    this.isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
    this.isSoftwareGl = detectSoftwareGl();

    const prefs = loadPreferences();
    this.stats = loadStats();
    this.savedGameAt = getSavedGameTimestamp();
    this.mode = prefs.mode;
    this.humanSide = prefs.humanSide;
    this.difficulty = prefs.difficulty;
    this.woodTheme = 'maple-walnut';
    this.soundEnabled = prefs.soundEnabled;
    this.showCoordinates = true;
    this.showValidTargets = prefs.showValidTargets;
    this.language = prefs.language || 'en';
    this.rules = { ...DEFAULT_PREFS.rules, ...prefs.rules };
    woodAudio.setEnabled(this.soundEnabled);
    try {
      const savedBoardAnim = window.localStorage?.getItem('morris_board_animations');
      if (savedBoardAnim === 'false') this.showBoardAnimations = false;
      else if (savedBoardAnim === 'true') this.showBoardAnimations = true;
      const savedNatureAnim = window.localStorage?.getItem('morris_nature_animations');
      if (savedNatureAnim === 'false') this.showNatureAnimations = false;
      else if (savedNatureAnim === 'true') this.showNatureAnimations = true;
    } catch {
      // Ignore storage read errors in private/restricted browsers
    }

    this.gameState = createInitialState(this.rules);
    this.pushSnowWhiteMessage('welcome', 'welcome');

    this.boundPointerDown = this.handlePointerDown.bind(this);
    this.boundPointerMove = this.handlePointerMove.bind(this);
    this.boundPointerUp = this.handlePointerUp.bind(this);
    this.boundPointerLeave = this.handlePointerLeave.bind(this);
    this.boundContextLost = this.handleContextLost.bind(this);
    this.boundContextRestored = this.handleContextRestored.bind(this);

    this.initWebGL();
    this.startSimulationTicker();
    this.emitSnapshot();
  }

  private initWebGL(): void {
    try {
      const width = Math.max(this.container.clientWidth, 1);
      const height = Math.max(this.container.clientHeight, 1);

      const renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl && !this.isMobile,
        powerPreference: 'high-performance',
        alpha: false,
      });

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.02;

      const targetDpr = this.isSoftwareGl
        ? 1
        : this.isMobile
        ? Math.min(window.devicePixelRatio || 1, 1.5)
        : Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(targetDpr);
      renderer.setSize(width, height, false);
      renderer.setClearColor(0x000000, 1);

      renderer.shadowMap.enabled = !this.isMobile && !this.isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const canvas = renderer.domElement;
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      canvas.style.touchAction = 'none';
      canvas.setAttribute('aria-label', "3D carved wooden Nine Men's Morris board");

      this.container.innerHTML = '';
      this.container.appendChild(canvas);

      canvas.addEventListener('webglcontextlost', this.boundContextLost, false);
      canvas.addEventListener('webglcontextrestored', this.boundContextRestored, false);
      canvas.addEventListener('pointerdown', this.boundPointerDown, { passive: true });
      canvas.addEventListener('pointermove', this.boundPointerMove, { passive: true });
      canvas.addEventListener('pointerup', this.boundPointerUp, { passive: true });
      canvas.addEventListener('pointerleave', this.boundPointerLeave, { passive: true });

      this.renderer = renderer;

      textureCache.configure(renderer.capabilities.getMaxAnisotropy(), this.isMobile);

      // Totally black void background — no environment reflection sheen on wood
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x000000);
      scene.environment = null;
      this.scene = scene;

      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
      camera.position.copy(CAMERA_PRESETS.perspective.position);
      camera.lookAt(CAMERA_PRESETS.perspective.target);
      this.camera = camera;

      const controls = new OrbitControls(camera, canvas);
      controls.target.copy(CAMERA_PRESETS.perspective.target);
      controls.enableDamping = !this.isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.enablePan = false;
      controls.enableRotate = false;
      controls.enableZoom = true;
      controls.minDistance = 6.2;
      controls.maxDistance = 21.0;
      controls.minPolarAngle = 0.04;
      controls.maxPolarAngle = Math.PI * 0.46;
      controls.addEventListener('start', () => {
        this.activeCameraGoal = null;
        this.idleZoomOutActive = false;
        this.lastUserActivityMs = performance.now();
      });
      controls.addEventListener('change', () => {
        controls.target.x = THREE.MathUtils.clamp(controls.target.x, -4.4, 4.4);
        controls.target.z = THREE.MathUtils.clamp(controls.target.z, -4.4, 4.4);
        controls.target.y = THREE.MathUtils.clamp(controls.target.y, -0.2, 1.6);
        this.requestRender();
      });
      controls.update();
      this.controls = controls;

      // Restrict raycasting strictly to intersection hit-targets on layer 1
      this.raycaster.layers.set(1);

      this.buildLighting(scene);
      this.buildMaterials();
      this.buildBoard(scene);
      this.buildInteractiveIndicators(scene);
      this.buildCoordinateLabels(scene);
      this.buildPieces(scene);
      this.buildCalcOverlay(scene);
      this.buildRankOverlay(scene);
      this.characterDirector = new CharacterDirector(
        scene,
        this.isMobile,
        !this.isMobile && !this.isSoftwareGl
      );
      this.characterDirector.setVisible(this.showCharacters);
      this.characterDirector.onPickaxeStrike = () => {
        if (!this.pendingGrumpyAnger || this.disposed) return;
        this.pendingGrumpyAnger = false;
        this.pushSnowWhiteMessage('grumpyAnger', 'surprised', 'grumpy');
        if (this.showCharacters) {
          this.pushDwarfRemark('grumpy', 'pressure', 'surprised');
        }
        this.emitSnapshot();
      };
      this.characterDirector.onPieceHopLand = (player, slotIndex) => {
        if (this.disposed) return;
        const piece = this.pieces.find(
          (p) => p.player === player && p.slotIndex === slotIndex && p.node === null
        );
        if (piece) {
          piece.group.position.y = piece.baseY - 0.11;
        }
        woodAudio.playSelect();
      };
      this.forestDirector = new FairyTaleForestDirector(
        scene,
        this.isMobile,
        !this.isMobile && !this.isSoftwareGl
      );
      this.forestDirector.setIntroTimeProvider(() => themeSongs.getIntroPlaybackTime());
      this.bunnyDirector = new WoodlandBunnyDirector(
        scene,
        this.isMobile,
        !this.isMobile && !this.isSoftwareGl,
        (onBoard, isFast) => {
          woodAudio.playBunnyHop(onBoard, isFast);
        }
      );
      this.bunnyDirector.setVisible(this.showNatureAnimations);
      this.moleDirector = new WoodlandMoleDirector(
        scene,
        this.isMobile,
        !this.isMobile && !this.isSoftwareGl,
        {
          onMolehillReadyToClean: (target) => {
            if (!this.showCharacters || !this.characterDirector) return;
            this.characterDirector.dispatchMolehillCleanup(target, (progress) => {
              this.moleDirector?.setCleanupProgress(progress);
            });
            const nowMs = performance.now();
            if (nowMs - this.lastWoodlandDwarfSpeechMs >= 26000) {
              this.lastWoodlandDwarfSpeechMs = nowMs;
              this.pushDwarfRemark(this.pickRotatingDwarf(), 'woodland', 'welcome', undefined, false);
              this.emitSnapshot();
            }
          },
        }
      );
      this.moleDirector.setVisible(this.showNatureAnimations);
      this.giantFootDirector = new GiantFootDirector(
        scene,
        this.isMobile,
        !this.isMobile && !this.isSoftwareGl,
        {
          onDistantStep: (ev) => {
            woodAudio.playGiantFootstep(false, ev.intensity, ev.pan);
            // Escalate/decay seismic camera shake smoothly with proximity
            const targetShake = Math.pow(ev.intensity, 1.55) * 0.28;
            this.shakeIntensity = Math.max(this.shakeIntensity, targetShake);
            // Gentle escalating cosmetic hop on pieces once the giant gets close
            if (ev.intensity >= 0.42) {
              const hopScale = (ev.intensity - 0.35) * 0.14;
              for (let i = 0; i < this.pieces.length; i++) {
                const p = this.pieces[i];
                if (!p.visible || p.captured) continue;
                p.group.position.y = Math.max(p.group.position.y, p.baseY + hopScale);
              }
            }
            if (ev.phase === 'approaching' && ev.intensity >= 0.6) {
              this.characterDirector?.setMood('surprised', 1.6);
            }
          },
          onTargetChosen: (target) => {
            this.characterDirector?.triggerGiantBootWarning(
              target.x,
              target.z,
              target.onBoard ? 4.2 : 4.6,
              4.8
            );
            const nowMs = performance.now();
            if (this.showCharacters && nowMs - this.lastGiantSpeechMs >= 22000) {
              this.lastGiantSpeechMs = nowMs;
              this.pushSnowWhiteMessage('giantSteps', 'surprised');
              this.pushDwarfRemark(this.pickRotatingDwarf(), 'giant', 'surprised', undefined, false);
              this.emitSnapshot();
            }
          },
          onStomp: (ev) => {
            woodAudio.playGiantFootstep(ev.onBoard, 1.0, 0);
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.4);
            // Visually bounce pieces across the board (strictly cosmetic — never touches rules!)
            for (let i = 0; i < this.pieces.length; i++) {
              const p = this.pieces[i];
              if (!p.visible || p.captured) continue;
              const dist = Math.hypot(p.group.position.x - ev.x, p.group.position.z - ev.z);
              if (dist < 6.4) {
                const factor = 1 - dist / 6.4;
                p.group.position.y = p.baseY + 0.38 * factor;
              }
            }
            this.characterDirector?.triggerGiantBootWarning(
              ev.x,
              ev.z,
              ev.onBoard ? 4.2 : 4.6,
              3.4
            );
          },
          onWalkFinished: (prints) => {
            if (this.showCharacters && this.characterDirector) {
              this.characterDirector.dispatchGiantCleanup(prints, (id, progress) => {
                this.giantFootDirector?.setFootprintCleanupProgress(id, progress);
              });
            }
          },
        }
      );
      this.giantFootDirector.setEnabled(this.showBoardAnimations && this.showNatureAnimations);
      this.giantFootDirector.setAutoFade(!this.showCharacters);
      this.fallingLeavesDirector = new FallingLeavesDirector(
        scene,
        this.isMobile,
        !this.isMobile && !this.isSoftwareGl,
        {
          onBoardLeafLanded: (target) => {
            if (!this.showCharacters || !this.characterDirector) return;
            this.characterDirector.dispatchLeafPickup(target, {
              onPickup: (id) => this.fallingLeavesDirector?.markLeafCarried(id),
              onCarry: (id, x, y, z, yaw) =>
                this.fallingLeavesDirector?.moveCarriedLeaf(id, x, y, z, yaw),
              onRelease: (id, vx, vy, vz) =>
                this.fallingLeavesDirector?.releaseCarriedLeaf(id, vx, vy, vz),
            });
          },
        }
      );
      this.fallingLeavesDirector.setIntroTimeProvider(() => themeSongs.getIntroPlaybackTime());
      this.fallingLeavesDirector.setVisible(this.showForest && this.showNatureAnimations);
      this.fallingLeavesDirector.setAutoFade(!this.showCharacters);
      this.wormBirdDirector = new WormBirdDirector(
        scene,
        this.isMobile,
        !this.isMobile && !this.isSoftwareGl,
        {
          onBirdChirp: () => woodAudio.playBirdSwoopChirp(),
        }
      );
      this.wormBirdDirector.setVisible(this.showForest && this.showNatureAnimations);
      this.cuckooDirector = new CuckooDirector(scene, this.isMobile, {
        onCall: () => woodAudio.playCuckooCall(),
      });
      this.cuckooDirector.setVisible(this.showForest && this.showNatureAnimations);
      this.woodpeckerDirector = new WoodpeckerDirector(
        scene,
        this.isMobile,
        !this.isMobile && !this.isSoftwareGl,
        {
          onPeck: (intensity, isDrum, pan) =>
            woodAudio.playWoodpeckerPeck(intensity, isDrum, pan),
          getCamera: () => this.camera,
        }
      );
      this.woodpeckerDirector.setVisible(this.showForest && this.showNatureAnimations);
      this.dragonflyDirector = new DragonflyDirector(scene, this.isMobile);
      this.dragonflyDirector.setVisible(this.showForest && this.showNatureAnimations);
      this.antsDirector = new WoodAntDirector(scene, this.isMobile);
      this.antsDirector.setVisible(this.showForest && this.showNatureAnimations);
      this.characterDirector.setCottageDoorController({
        isAvailable: () => Boolean(this.forestDirector?.isVisible()),
        setDoorOpen: (open: number) => this.forestDirector?.setCottageDoorOpen(open),
        getDoorRoute: () => this.forestDirector!.getCottageDoorRoute(),
      });
      this.characterDirector.setOuthouseDoorController({
        isAvailable: () => Boolean(this.forestDirector?.isVisible()),
        setDoorOpen: (open: number) => this.forestDirector?.setOuthouseDoorOpen(open),
        getDoorRoute: () => this.forestDirector!.getOuthouseDoorRoute(),
      });
      this.applyForestAtmosphere();
      this.syncPiecesImmediate();
      this.syncVariantVisuals();

      if (!this.isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);

      this.webglError = null;
      this.startRenderLoop();
    } catch (err) {
      console.error('[MorrisEngine] initWebGL failed:', err);
      const msg = err instanceof Error ? err.message : 'WebGL initialization failed';
      this.webglError = msg;
      this.emitSnapshot();
    }
  }

  private handleContextLost(e: Event): void {
    e.preventDefault();
    this.contextLost = true;
    this.webglError = 'WebGL graphics context was interrupted. Waiting to restore...';
    this.emitSnapshot();
  }

  private handleContextRestored(): void {
    this.contextLost = false;
    this.webglError = null;
    this.requestRender();
    this.emitSnapshot();
  }

  private createMatteWoodMaterial(
    color: number,
    map: THREE.Texture | null,
    roughMap: THREE.Texture | null,
    roughness: number
  ): THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial {
    if (this.isMobile) {
      // Mobile optimization: downgrade MeshPhysicalMaterial to MeshStandardMaterial
      return new THREE.MeshStandardMaterial({
        color,
        map,
        roughnessMap: roughMap,
        roughness,
        metalness: 0.0,
      });
    }
    // Desktop: dry hand-rubbed matte wood (neutral, zero sheen tint, zero gloss)
    return new THREE.MeshPhysicalMaterial({
      color,
      map,
      roughnessMap: roughMap,
      roughness,
      metalness: 0.0,
      clearcoat: 0.0,
      reflectivity: 0.06,
      sheen: 0.0,
    });
  }

  private buildLighting(scene: THREE.Scene): void {
    // Neutral crisp daylight so bright wood stays true yellowish maple and dark wood stays pure dark wengé
    const hemi = new THREE.HemisphereLight(0xf6f6f5, 0x242426, 0.9);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffffff, 1.45);
    key.position.set(6.5, 13.0, 6.2);
    if (!this.isMobile && !this.isSoftwareGl) {
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.camera.near = 2;
      key.shadow.camera.far = 36;
      const d = 9.5;
      key.shadow.camera.left = -d;
      key.shadow.camera.right = d;
      key.shadow.camera.top = d;
      key.shadow.camera.bottom = -d;
      key.shadow.bias = -0.0005;
      key.shadow.normalBias = 0.025;
    }
    scene.add(key);

    // Cool neutral fill keeps dark wengé grain crisp against pure black without warming it red
    const fill = new THREE.DirectionalLight(0xe6ecf2, 0.72);
    fill.position.set(-8.5, 6.5, -5.5);
    scene.add(fill);

    // Neutral rim separates dark wengé edges cleanly from the black void
    const rim = new THREE.DirectionalLight(0xeef2f6, 0.58);
    rim.position.set(0, 5.5, -12);
    scene.add(rim);
  }

  private buildMaterials(): void {
    const theme = WOOD_THEMES[this.woodTheme];
    const fieldMap = textureCache.getWoodColorMap(theme.boardField, 3, 1, 1);
    const frameMap = textureCache.getWoodColorMap(theme.boardFrame, 7, 1, 1);
    // High-roughness natural wood grain map — matte carved wood, zero shine
    const matteRoughMap = textureCache.getWoodRoughnessMap(13, 0.88);
    const pieceRoughMap = textureCache.getWoodRoughnessMap(27, 0.86);

    // Board uses ONLY these two wood materials
    this.fieldMat = this.createMatteWoodMaterial(0xffffff, fieldMap, matteRoughMap, 0.92);
    this.frameAndLineMat = this.createMatteWoodMaterial(0xffffff, frameMap, matteRoughMap, 0.92);
    this.frameAndLineMat.polygonOffset = true;
    this.frameAndLineMat.polygonOffsetFactor = -1;
    this.frameAndLineMat.polygonOffsetUnits = -1;

    // Carved wooden pieces use the exact same two woods and colors as the board itself
    const isDarkField = theme.boardField === 'walnut';
    const lightSpecies = isDarkField ? theme.boardFrame : theme.boardField;
    const darkSpecies = isDarkField ? theme.boardField : theme.boardFrame;
    const lightPieceTex = textureCache.getWoodColorMap(lightSpecies, 3, 1, 1);
    const darkPieceTex = textureCache.getWoodColorMap(darkSpecies, 7, 1, 1);

    this.lightPieceMat = this.createMatteWoodMaterial(
      0xffffff,
      lightPieceTex,
      pieceRoughMap,
      0.88
    );
    this.darkPieceMat = this.createMatteWoodMaterial(
      0xffffff,
      darkPieceTex,
      pieceRoughMap,
      0.9
    );
  }

  private buildBoard(scene: THREE.Scene): void {
    const group = new THREE.Group();
    this.boardGroup = group;
    scene.add(group);

    // Container for wood-only board meshes so GardenLabyrinthBoard can swap seamlessly
    const woodGroup = new THREE.Group();
    this.woodBoardVisuals = woodGroup;
    group.add(woodGroup);

    // Bright wood core playing field slab (wider margin around outer line, thick solid timber)
    const slabThickness = 0.42;
    const frameGap = 0.032; // subtle realistic recessed marquetry gap between field & dark frame
    const railWidth = BOARD_OUTER_HALF_SIZE - BOARD_HALF_SIZE - frameGap; // ~0.288 thinner dark frame
    const railHeight = 0.47;

    const fieldGeo = new THREE.BoxGeometry(
      BOARD_HALF_SIZE * 2,
      slabThickness,
      BOARD_HALF_SIZE * 2
    );
    this.geometries.push(fieldGeo);
    const fieldMesh = new THREE.Mesh(fieldGeo, this.fieldMat!);
    fieldMesh.position.set(0, BOARD_SURFACE_Y - slabThickness / 2, 0);
    fieldMesh.receiveShadow = !this.isMobile && !this.isSoftwareGl;
    fieldMesh.castShadow = !this.isMobile && !this.isSoftwareGl;
    woodGroup.add(fieldMesh);

    // Dark outer wooden frame rails + seam bed grouped so they disappear cleanly in tree-trunk mode
    const outerFrame = new THREE.Group();
    this.outerFrameGroup = outerFrame;

    // Recessed darker wood bottom shadow floor inside the hairline seam gap
    const gapBedGeo = new THREE.BoxGeometry(
      BOARD_OUTER_HALF_SIZE * 2 - 0.06,
      0.16,
      BOARD_OUTER_HALF_SIZE * 2 - 0.06
    );
    this.geometries.push(gapBedGeo);
    const gapBed = new THREE.Mesh(gapBedGeo, this.frameAndLineMat!);
    gapBed.position.set(0, BOARD_SURFACE_Y - slabThickness + 0.08, 0);
    outerFrame.add(gapBed);

    // Thinner dark wood outer frame rails — rotated so straight grain runs lengthwise along every rail!
    const horizGeo = new THREE.BoxGeometry(BOARD_OUTER_HALF_SIZE * 2, railHeight, railWidth);
    const vertLen = (BOARD_HALF_SIZE + frameGap) * 2;
    // Build vertGeo along X then rotate Y by 90° so UV grain flows lengthwise along north-south rails too
    const vertGeo = new THREE.BoxGeometry(vertLen, railHeight, railWidth);
    this.geometries.push(horizGeo, vertGeo);

    const railY = BOARD_SURFACE_Y - slabThickness + railHeight / 2;
    const railCenterOffset = BOARD_HALF_SIZE + frameGap + railWidth / 2;

    const north = new THREE.Mesh(horizGeo, this.frameAndLineMat!);
    north.position.set(0, railY, -railCenterOffset);
    const south = new THREE.Mesh(horizGeo, this.frameAndLineMat!);
    south.position.set(0, railY, railCenterOffset);
    const west = new THREE.Mesh(vertGeo, this.frameAndLineMat!);
    west.position.set(-railCenterOffset, railY, 0);
    west.rotation.y = Math.PI / 2;
    const east = new THREE.Mesh(vertGeo, this.frameAndLineMat!);
    east.position.set(railCenterOffset, railY, 0);
    east.rotation.y = Math.PI / 2;

    for (const r of [north, south, west, east]) {
      r.castShadow = !this.isMobile && !this.isSoftwareGl;
      r.receiveShadow = !this.isMobile && !this.isSoftwareGl;
      outerFrame.add(r);
    }
    woodGroup.add(outerFrame);

    // Authentic routed marquetry wood inlay:
    // 1) Slightly wider deep dark groove channel underneath creates a tiny hairline seam gap
    //    between the bright board wood and BOTH sides of every brown inlaid wood strip.
    // 2) Continuous brown wood strips overlap cleanly so all 24 intersections are solidly filled.
    const stripWidth = 0.13;
    const sideGap = 0.018; // tiny realistic hairline gap along each side of the brown wood inlay
    const grooveWidth = stripWidth + sideGap * 2;

    const grooveMat = new THREE.MeshStandardMaterial({
      color: 0x120b07,
      roughness: 0.98,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.extraMaterials.push(grooveMat);

    const grooveGeo = new THREE.BoxGeometry(1, 0.008, grooveWidth);
    const lineGeo = new THREE.BoxGeometry(1, 0.015, stripWidth);
    const capGrooveGeo = new THREE.BoxGeometry(grooveWidth, 0.008, grooveWidth);
    const capInlayGeo = new THREE.BoxGeometry(stripWidth, 0.0155, stripWidth);
    this.geometries.push(grooveGeo, lineGeo, capGrooveGeo, capInlayGeo);

    const grooveInst = new THREE.InstancedMesh(grooveGeo, grooveMat, STANDARD_EDGES.length);
    const lineInst = new THREE.InstancedMesh(
      lineGeo,
      this.frameAndLineMat!,
      STANDARD_EDGES.length
    );
    lineInst.receiveShadow = !this.isMobile && !this.isSoftwareGl;

    for (let i = 0; i < STANDARD_EDGES.length; i++) {
      const [a, b] = STANDARD_EDGES[i];
      const [ax, az] = NODE_WORLD_POS[a];
      const [bx, bz] = NODE_WORLD_POS[b];
      const dx = bx - ax;
      const dz = bz - az;
      const baseLen = Math.hypot(dx, dz);
      const angle = -Math.atan2(dz, dx);

      _quat.setFromAxisAngle(_up, angle);

      // Recessed shadow groove extending slightly past node centers to wrap corners cleanly
      _vec3.set((ax + bx) / 2, BOARD_SURFACE_Y + 0.002, (az + bz) / 2);
      _scale.set(baseLen + grooveWidth, 1, 1);
      _mat4.compose(_vec3, _quat, _scale);
      grooveInst.setMatrixAt(i, _mat4);

      // Continuous solid brown wood inlay strip filling every corner & intersection seamlessly
      _vec3.set((ax + bx) / 2, BOARD_SURFACE_Y + 0.006, (az + bz) / 2);
      _scale.set(baseLen + stripWidth, 1, 1);
      _mat4.compose(_vec3, _quat, _scale);
      lineInst.setMatrixAt(i, _mat4);
    }
    grooveInst.instanceMatrix.needsUpdate = true;
    grooveInst.computeBoundingSphere();
    lineInst.instanceMatrix.needsUpdate = true;
    lineInst.computeBoundingSphere();
    woodGroup.add(grooveInst, lineInst);

    // Solid filled corner/intersection caps (instanced) ensure crisp square edges at all 24 junctions
    const capGrooveInst = new THREE.InstancedMesh(capGrooveGeo, grooveMat, NODE_COUNT);
    const capInlayInst = new THREE.InstancedMesh(
      capInlayGeo,
      this.frameAndLineMat!,
      NODE_COUNT
    );
    capInlayInst.receiveShadow = !this.isMobile && !this.isSoftwareGl;
    _quat.identity();
    _scale.set(1, 1, 1);
    for (let i = 0; i < NODE_COUNT; i++) {
      const [wx, wz] = NODE_WORLD_POS[i];
      _vec3.set(wx, BOARD_SURFACE_Y + 0.002, wz);
      _mat4.compose(_vec3, _quat, _scale);
      capGrooveInst.setMatrixAt(i, _mat4);

      _vec3.set(wx, BOARD_SURFACE_Y + 0.006, wz);
      _mat4.compose(_vec3, _quat, _scale);
      capInlayInst.setMatrixAt(i, _mat4);
    }
    capGrooveInst.instanceMatrix.needsUpdate = true;
    capGrooveInst.computeBoundingSphere();
    capInlayInst.instanceMatrix.needsUpdate = true;
    capInlayInst.computeBoundingSphere();
    woodGroup.add(capGrooveInst, capInlayInst);

    // Optional 8 diagonal inlaid wood lines for Twelve Men's Morris (same groove + filled wood strip)
    const diagGroup = new THREE.Group();
    this.diagonalLinesGroup = diagGroup;
    const diagGrooveInst = new THREE.InstancedMesh(grooveGeo, grooveMat, DIAGONAL_EDGES.length);
    const diagInst = new THREE.InstancedMesh(
      lineGeo,
      this.frameAndLineMat!,
      DIAGONAL_EDGES.length
    );
    diagInst.receiveShadow = !this.isMobile && !this.isSoftwareGl;
    for (let i = 0; i < DIAGONAL_EDGES.length; i++) {
      const [a, b] = DIAGONAL_EDGES[i];
      const [ax, az] = NODE_WORLD_POS[a];
      const [bx, bz] = NODE_WORLD_POS[b];
      const dx = bx - ax;
      const dz = bz - az;
      const baseLen = Math.hypot(dx, dz);
      _quat.setFromAxisAngle(_up, -Math.atan2(dz, dx));

      _vec3.set((ax + bx) / 2, BOARD_SURFACE_Y + 0.002, (az + bz) / 2);
      _scale.set(baseLen + 0.06, 1, 0.85);
      _mat4.compose(_vec3, _quat, _scale);
      diagGrooveInst.setMatrixAt(i, _mat4);

      _vec3.set((ax + bx) / 2, BOARD_SURFACE_Y + 0.006, (az + bz) / 2);
      _scale.set(baseLen + 0.04, 1, 0.85);
      _mat4.compose(_vec3, _quat, _scale);
      diagInst.setMatrixAt(i, _mat4);
    }
    diagGrooveInst.instanceMatrix.needsUpdate = true;
    diagGrooveInst.computeBoundingSphere();
    diagInst.instanceMatrix.needsUpdate = true;
    diagInst.computeBoundingSphere();
    diagGroup.add(diagGrooveInst, diagInst);
    woodGroup.add(diagGroup);

    // Periodic classical garden flower-bed overlay filling every bright-wood pocket
    // (keeps the ENTIRE wooden board frame, inlaid grid lines & exact height stationary!)
    if (!this.sharedFlowerGeos) {
      this.sharedFlowerGeos = createVariedFlowerGeometries();
      const fg = this.sharedFlowerGeos;
      this.geometries.push(
        fg.rose,
        fg.tulip,
        fg.lily,
        fg.daisy,
        fg.pompom,
        fg.spire,
        fg.centerDot,
        fg.leafCushion
      );
    }
    const gardenBoard = new GardenLabyrinthBoard(
      this.isMobile,
      !this.isMobile && !this.isSoftwareGl,
      this.sharedFlowerGeos
    );
    gardenBoard.setDiagonalsVisible(VARIANT_INFO[this.rules.variant].hasDiagonals);
    gardenBoard.setEnabled(this.showBoardAnimations);
    this.gardenBoard = gardenBoard;
    group.add(gardenBoard.group);

    // Forgiving invisible raycast hit-cylinders on layer 1 (no visible rings or circles!)
    const hitGeo = new THREE.CylinderGeometry(0.49, 0.49, 0.56, 12);
    this.geometries.push(hitGeo);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.extraMaterials.push(hitMat);
    for (let i = 0; i < NODE_COUNT; i++) {
      const [wx, wz] = NODE_WORLD_POS[i];
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.set(wx, BOARD_SURFACE_Y + 0.24, wz);
      hitMesh.userData.nodeIndex = i;
      hitMesh.layers.set(1);
      group.add(hitMesh);
      this.hitTargets.push(hitMesh);
    }
  }

  private buildInteractiveIndicators(scene: THREE.Scene): void {
    // Round flat ghost circles matching the exact footprint radius of the carved wooden pieces (0.388)
    const pieceCircleGeo = new THREE.CircleGeometry(0.388, 36);
    pieceCircleGeo.rotateX(-Math.PI / 2);
    this.geometries.push(pieceCircleGeo);

    const makeMat = (color: number, opacity: number) => {
      const m = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        depthWrite: false,
      });
      this.extraMaterials.push(m);
      return m;
    };

    // Subtle round hover ghost disc
    this.hoverMarker = new THREE.Mesh(pieceCircleGeo, makeMat(0xe8cfa0, 0.32));
    this.hoverMarker.position.y = BOARD_SURFACE_Y + 0.018;
    this.hoverMarker.visible = false;
    scene.add(this.hoverMarker);

    // Subtle round selected base disc
    this.selectedMarker = new THREE.Mesh(pieceCircleGeo, makeMat(0xe6c785, 0.4));
    this.selectedMarker.position.y = BOARD_SURFACE_Y + 0.016;
    this.selectedMarker.visible = false;
    scene.add(this.selectedMarker);

    // Last move subtle round ghost discs
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(pieceCircleGeo, makeMat(0xdfc082, 0.24));
      m.position.y = BOARD_SURFACE_Y + 0.014;
      m.visible = false;
      scene.add(m);
      this.lastMoveMarkers.push(m);
    }

    // Valid target round ghost discs (matching piece size)
    const targetMat = makeMat(0x88b88a, 0.42);
    for (let i = 0; i < NODE_COUNT; i++) {
      const m = new THREE.Mesh(pieceCircleGeo, targetMat);
      m.position.y = BOARD_SURFACE_Y + 0.016;
      m.visible = false;
      scene.add(m);
      this.targetMarkers.push(m);
    }

    // Capturable opponent round ghost discs (matching piece size)
    const capMat = makeMat(0xc9624c, 0.56);
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(pieceCircleGeo, capMat);
      m.position.y = BOARD_SURFACE_Y + 0.018;
      m.visible = false;
      scene.add(m);
      this.captureMarkers.push(m);
    }

    // Hint round ghost discs (matching piece size)
    const hintMat = makeMat(0x78c7d4, 0.48);
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(pieceCircleGeo, hintMat);
      m.position.y = BOARD_SURFACE_Y + 0.02;
      m.visible = false;
      scene.add(m);
      this.hintMarkers.push(m);
    }

    // Hint connecting strip
    const hintBeamGeo = new THREE.BoxGeometry(1, 0.018, 0.08);
    this.geometries.push(hintBeamGeo);
    this.hintBeamMesh = new THREE.Mesh(hintBeamGeo, makeMat(0x78c7d4, 0.48));
    this.hintBeamMesh.visible = false;
    scene.add(this.hintBeamMesh);

    // Mill beam highlight group (illuminates the exact wood line channel)
    this.millBeamsGroup = new THREE.Group();
    scene.add(this.millBeamsGroup);
  }

  private buildCalcOverlay(scene: THREE.Scene): void {
    const group = new THREE.Group();
    group.visible = this.showCalcLines;
    this.calcGroup = group;

    // 1) Separate LineSegments per event kind using NormalBlending so overlapping
    //    colors stay deeply saturated and NEVER blow out to white.
    const maxVertsPerKind = CALC_MAX_EVENTS * CALC_ARC_SEGMENTS * 2;
    const kindBuffers = {} as Record<
      AiEventKind,
      { geo: THREE.BufferGeometry; pos: Float32Array; cursor: number }
    >;
    // Draw from faintest/deepest (`explore`) up to brightest (`best`) for clean layering
    const drawOrder: AiEventKind[] = ['explore', 'root', 'cutoff', 'mill', 'capture', 'best'];
    drawOrder.forEach((kind, orderIdx) => {
      const pos = new Float32Array(maxVertsPerKind * 3);
      const geo = new THREE.BufferGeometry();
      const posAttr = new THREE.BufferAttribute(pos, 3);
      posAttr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', posAttr);
      geo.setDrawRange(0, 0);
      this.geometries.push(geo);

      const mat = new THREE.LineBasicMaterial({
        color: AI_EVENT_INT[kind],
        transparent: true,
        opacity: AI_EVENT_OPACITY[kind],
        depthWrite: false,
        blending: THREE.NormalBlending,
      });
      this.extraMaterials.push(mat);

      const segs = new THREE.LineSegments(geo, mat);
      segs.frustumCulled = false;
      segs.renderOrder = 2 + orderIdx;
      group.add(segs);

      kindBuffers[kind] = { geo, pos, cursor: 0 };
    });
    this.calcKindBuffers = kindBuffers;

    // 2) Vertical connector stems rising from each touched board node to the highest calc layer
    //    (up to 24 board nodes + 2 dedicated golden best-move endpoint risers)
    const maxStemVerts = (NODE_COUNT + 2) * 2;
    this.calcStemPos = new Float32Array(maxStemVerts * 3);
    this.calcStemCol = new Float32Array(maxStemVerts * 3);
    const stemGeo = new THREE.BufferGeometry();
    const stemPosAttr = new THREE.BufferAttribute(this.calcStemPos, 3);
    stemPosAttr.setUsage(THREE.DynamicDrawUsage);
    const stemColAttr = new THREE.BufferAttribute(this.calcStemCol, 3);
    stemColAttr.setUsage(THREE.DynamicDrawUsage);
    stemGeo.setAttribute('position', stemPosAttr);
    stemGeo.setAttribute('color', stemColAttr);
    stemGeo.setDrawRange(0, 0);
    this.calcStemGeo = stemGeo;
    this.geometries.push(stemGeo);

    const stemMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.extraMaterials.push(stemMat);

    const stemSegs = new THREE.LineSegments(stemGeo, stemMat);
    stemSegs.frustumCulled = false;
    stemSegs.renderOrder = 8;
    group.add(stemSegs);

    // 3) Colored anchor dots seated right on each touched board node intersection
    this.calcAnchorPos = new Float32Array((NODE_COUNT + 2) * 3);
    this.calcAnchorCol = new Float32Array((NODE_COUNT + 2) * 3);
    const anchorGeo = new THREE.BufferGeometry();
    const anchorPosAttr = new THREE.BufferAttribute(this.calcAnchorPos, 3);
    anchorPosAttr.setUsage(THREE.DynamicDrawUsage);
    const anchorColAttr = new THREE.BufferAttribute(this.calcAnchorCol, 3);
    anchorColAttr.setUsage(THREE.DynamicDrawUsage);
    anchorGeo.setAttribute('position', anchorPosAttr);
    anchorGeo.setAttribute('color', anchorColAttr);
    anchorGeo.setDrawRange(0, 0);
    this.calcAnchorGeo = anchorGeo;
    this.geometries.push(anchorGeo);

    const anchorMat = new THREE.PointsMaterial({
      size: this.isMobile ? 0.16 : 0.21,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.extraMaterials.push(anchorMat);

    const anchorPts = new THREE.Points(anchorGeo, anchorMat);
    anchorPts.frustumCulled = false;
    anchorPts.renderOrder = 9;
    group.add(anchorPts);

    // 4) Saturated multicolor constellation nodes at evaluated layer intersections
    this.calcPointPos = new Float32Array(CALC_MAX_EVENTS * 3);
    this.calcPointCol = new Float32Array(CALC_MAX_EVENTS * 3);
    const ptGeo = new THREE.BufferGeometry();
    const ptPosAttr = new THREE.BufferAttribute(this.calcPointPos, 3);
    ptPosAttr.setUsage(THREE.DynamicDrawUsage);
    const ptColAttr = new THREE.BufferAttribute(this.calcPointCol, 3);
    ptColAttr.setUsage(THREE.DynamicDrawUsage);
    ptGeo.setAttribute('position', ptPosAttr);
    ptGeo.setAttribute('color', ptColAttr);
    ptGeo.setDrawRange(0, 0);
    this.calcPointsGeo = ptGeo;
    this.geometries.push(ptGeo);

    const ptMat = new THREE.PointsMaterial({
      size: this.isMobile ? 0.14 : 0.18,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.extraMaterials.push(ptMat);

    const pts = new THREE.Points(ptGeo, ptMat);
    pts.frustumCulled = false;
    pts.renderOrder = 10;
    group.add(pts);

    // 5) Crisp amber-gold arc highlighting the leading best-so-far move at cursorMs
    const bestVerts = CALC_BEST_ARC_SEGMENTS + 1;
    this.calcBestPos = new Float32Array(bestVerts * 3);
    const bestGeo = new THREE.BufferGeometry();
    const bestAttr = new THREE.BufferAttribute(this.calcBestPos, 3);
    bestAttr.setUsage(THREE.DynamicDrawUsage);
    bestGeo.setAttribute('position', bestAttr);
    bestGeo.setDrawRange(0, 0);
    this.calcBestGeo = bestGeo;
    this.geometries.push(bestGeo);

    const bestMat = new THREE.LineBasicMaterial({
      color: AI_EVENT_INT.best,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.extraMaterials.push(bestMat);

    const bestLine = new THREE.Line(bestGeo, bestMat);
    bestLine.frustumCulled = false;
    bestLine.visible = false;
    bestLine.renderOrder = 11;
    this.calcBestLine = bestLine;
    group.add(bestLine);

    scene.add(group);
  }

  private getActiveCalcTrace(): AiSearchTrace | null {
    if (this.calcTraceIndex < 0 || this.calcTraceIndex >= this.calcTraces.length) return null;
    return this.calcTraces[this.calcTraceIndex];
  }

  private buildCalcSteps(trace: AiSearchTrace): AiCalcEvent[] {
    const events = trace.events;
    if (events.length === 0) return [];
    const MAX_STEPS = 16;

    const picked: AiCalcEvent[] = [];
    const seenRoot = new Set<string>();
    let lastBestEv: AiCalcEvent | null = null;

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.kind === 'best') {
        lastBestEv = ev;
        const prev = picked[picked.length - 1];
        if (!prev || prev.kind !== 'best' || prev.notation !== ev.notation) {
          picked.push(ev);
        }
      } else if (ev.kind === 'mill' || ev.kind === 'capture') {
        const prev = picked[picked.length - 1];
        if (!prev || prev.kind !== ev.kind || prev.notation !== ev.notation) {
          picked.push(ev);
        }
      } else if (ev.kind === 'root' && !seenRoot.has(ev.notation)) {
        seenRoot.add(ev.notation);
        picked.push(ev);
      }
    }

    if (lastBestEv && picked[picked.length - 1] !== lastBestEv) {
      picked.push(lastBestEv);
    }
    if (picked.length === 0) {
      return [events[events.length - 1]];
    }
    if (picked.length <= MAX_STEPS) {
      return picked;
    }

    // Thin down cleanly while preserving the first candidate, all 'best' upgrades, and final choice
    const out: AiCalcEvent[] = [];
    const mustKeep = new Set<number>([0, picked.length - 1]);
    for (let i = 0; i < picked.length; i++) {
      if (picked[i].kind === 'best') mustKeep.add(i);
    }
    if (mustKeep.size >= MAX_STEPS) {
      const mustArr = Array.from(mustKeep).sort((a, b) => a - b);
      const step = (mustArr.length - 1) / (MAX_STEPS - 1);
      for (let k = 0; k < MAX_STEPS; k++) {
        out.push(picked[mustArr[Math.round(k * step)]]);
      }
      return out;
    }
    const stride = picked.length / MAX_STEPS;
    for (let i = 0; i < picked.length; i++) {
      if (mustKeep.has(i) || i % Math.max(1, Math.round(stride)) === 0) {
        out.push(picked[i]);
      }
    }
    if (out[out.length - 1] !== picked[picked.length - 1]) {
      out.push(picked[picked.length - 1]);
    }
    return out.slice(0, MAX_STEPS);
  }

  private pushCalcTrace(trace: AiSearchTrace): void {
    this.calcTraces.push(trace);
    if (this.calcTraces.length > CALC_MAX_TRACES) {
      this.calcTraces.shift();
    }
    this.calcTraceIndex = this.calcTraces.length - 1;
    this.calcSteps = this.buildCalcSteps(trace);
    this.calcStepIndex = Math.max(0, this.calcSteps.length - 1);
    this.calcStepAccumSec = 0;
    this.calcCursorMs = trace.totalMs;
    this.calcPlaying = false;
    this.rebuildCalcGeometry();
  }

  private getCalcNodeAnchor(node: number | null, player: Player, height: number): [number, number, number] {
    if (node === null) {
      // Root placing/capture originates from the player's side reserve flank in the black void
      const sx = player === 'light' ? -4.85 : 4.85;
      return [sx, height, 0];
    }
    const [wx, wz] = NODE_WORLD_POS[node];
    return [wx, height, wz];
  }

  private rebuildCalcGeometry(): void {
    if (!this.calcGroup) return;
    const trace = this.getActiveCalcTrace();
    this.calcGroup.visible = this.showCalcLines && trace !== null;

    if (
      !trace ||
      !this.calcKindBuffers ||
      !this.calcPointsGeo ||
      !this.calcPointPos ||
      !this.calcPointCol ||
      !this.calcStemGeo ||
      !this.calcStemPos ||
      !this.calcStemCol ||
      !this.calcAnchorGeo ||
      !this.calcAnchorPos ||
      !this.calcAnchorCol ||
      !this.calcBestGeo ||
      !this.calcBestPos ||
      !this.calcBestLine
    ) {
      this.calcVisibleCount = 0;
      this.calcCurrentBestNotation = null;
      this.calcCurrentBestScore = null;
      return;
    }

    const kindBuffers = this.calcKindBuffers;
    for (const kind of AI_EVENT_ORDER) {
      kindBuffers[kind].cursor = 0;
    }

    const cutoffMs = this.calcCursorMs;
    const events = trace.events;

    // Per-board-node tracking for vertical riser stems linking board nodes to calc layers
    const nodeMaxY = new Float32Array(NODE_COUNT);
    const nodeBestKind: Array<AiEventKind | null> = new Array(NODE_COUNT).fill(null);

    let pointCursor = 0;
    let visibleEvents = 0;
    let latestBest: AiSearchTrace['events'][number] | null = null;

    const recordNodeTouch = (node: number | null, y: number, kind: AiEventKind) => {
      if (node === null || node < 0 || node >= NODE_COUNT) return;
      if (y > nodeMaxY[node]) nodeMaxY[node] = y;
      const prev = nodeBestKind[node];
      if (!prev || AI_EVENT_PRIORITY[kind] > AI_EVENT_PRIORITY[prev]) {
        nodeBestKind[node] = kind;
      }
    };

    const writeArc = (
      ev: AiCalcEvent,
      bufferKind: AiEventKind,
      yStart: number,
      yEnd: number,
      bowMag: number,
      arcLift: number,
      dotPoint: boolean
    ) => {
      const rgb = AI_EVENT_RGB[ev.kind];
      const kb = kindBuffers[bufferKind];
      const srcNode = ev.from !== null ? ev.from : ev.parentTo;
      if (dotPoint) {
        recordNodeTouch(srcNode, yStart, ev.kind);
        recordNodeTouch(ev.to, yEnd, ev.kind);
      }

      const [ax, ay, az] = this.getCalcNodeAnchor(srcNode, ev.player, yStart);
      const [bx, by, bz] = this.getCalcNodeAnchor(ev.to, ev.player, yEnd);

      const dx = bx - ax;
      const dz = bz - az;
      const dist = Math.hypot(dx, dz) || 1;
      const perpX = -dz / dist;
      const perpZ = dx / dist;

      let prevX = ax;
      let prevY = ay;
      let prevZ = az;

      for (let s = 1; s <= CALC_ARC_SEGMENTS; s++) {
        const u = s / CALC_ARC_SEGMENTS;
        const arch = Math.sin(u * Math.PI);
        const nx = ax + dx * u + perpX * bowMag * arch;
        const ny = ay + (by - ay) * u + arcLift * arch;
        const nz = az + dz * u + perpZ * bowMag * arch;

        const base = kb.cursor * 3;
        kb.pos[base] = prevX;
        kb.pos[base + 1] = prevY;
        kb.pos[base + 2] = prevZ;
        kb.pos[base + 3] = nx;
        kb.pos[base + 4] = ny;
        kb.pos[base + 5] = nz;

        kb.cursor += 2;
        prevX = nx;
        prevY = ny;
        prevZ = nz;
      }

      if (dotPoint) {
        const pBase = pointCursor * 3;
        this.calcPointPos![pBase] = bx;
        this.calcPointPos![pBase + 1] = by;
        this.calcPointPos![pBase + 2] = bz;
        this.calcPointCol![pBase] = rgb[0];
        this.calcPointCol![pBase + 1] = rgb[1];
        this.calcPointCol![pBase + 2] = rgb[2];
        pointCursor++;
      }
    };

    if (this.calcViewMode === 'step' && this.calcSteps.length > 0) {
      const clampedIdx = Math.max(0, Math.min(this.calcSteps.length - 1, this.calcStepIndex));
      this.calcStepIndex = clampedIdx;
      const activeEv = this.calcSteps[clampedIdx];
      visibleEvents = clampedIdx + 1;

      // Track best move found up through the current step for side-by-side comparison
      for (let i = 0; i <= clampedIdx; i++) {
        if (this.calcSteps[i].kind === 'best') {
          latestBest = this.calcSteps[i];
        }
      }

      // Draw up to 2 very faint recent trail arcs so the sequence flows smoothly without clutter
      const trailStart = Math.max(0, clampedIdx - 2);
      for (let i = trailStart; i < clampedIdx; i++) {
        const trailEv = this.calcSteps[i];
        writeArc(
          trailEv,
          'explore',
          BOARD_SURFACE_Y + 0.56,
          BOARD_SURFACE_Y + 0.56,
          i === clampedIdx - 1 ? 0.14 : -0.18,
          0.42,
          false
        );
      }

      // Draw the single bright active step clearly above the board
      const activeY = BOARD_SURFACE_Y + 0.72;
      writeArc(activeEv, activeEv.kind, activeY, activeY, 0, 0.72, true);
      // Avoid duplicating the golden line if the active step itself IS the best move
      if (latestBest && latestBest === activeEv) {
        latestBest = null;
      }
      this.calcCurrentBestNotation =
        (latestBest ?? (activeEv.kind === 'best' ? activeEv : null))?.notation ?? null;
      this.calcCurrentBestScore = Math.round(
        (latestBest ?? (activeEv.kind === 'best' ? activeEv : activeEv)).score
      );
    } else {
      for (let i = 0; i < events.length && i < CALC_MAX_EVENTS; i++) {
        const ev = events[i];
        if (ev.timeMs > cutoffMs) break;
        visibleEvents++;

        if (ev.kind === 'best') {
          latestBest = ev;
        }

        // Crisp vertically separated strata over the board
        const yEnd = BOARD_SURFACE_Y + 0.62 + ev.depth * 0.5;
        const yStart =
          ev.from !== null
            ? BOARD_SURFACE_Y + 0.62 + Math.max(0, ev.depth - 0.15) * 0.5
            : ev.parentTo !== null
            ? BOARD_SURFACE_Y + 0.62 + ev.parentDepth * 0.5
            : BOARD_SURFACE_Y + 0.72;

        // Gentle deterministic lateral bow separates overlapping parallel branches into a readable web
        const bowSign = i % 2 === 0 ? 1 : -1;
        const bowMag = Math.min(0.42, ((i % 7) + 1) * 0.05) * bowSign;
        const arcLift = 0.24 + ev.depth * 0.08 + (ev.kind === 'best' ? 0.22 : 0);

        writeArc(ev, ev.kind, yStart, yEnd, bowMag, arcLift, true);
      }

      this.calcCurrentBestNotation = latestBest ? latestBest.notation : null;
      this.calcCurrentBestScore = latestBest ? Math.round(latestBest.score) : null;
    }

    this.calcVisibleCount = visibleEvents;

    for (const kind of AI_EVENT_ORDER) {
      const kb = this.calcKindBuffers[kind];
      kb.geo.setDrawRange(0, kb.cursor);
      (kb.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    this.calcPointsGeo.setDrawRange(0, pointCursor);
    (this.calcPointsGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.calcPointsGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;

    // Build crisp vertical connector stems & board-surface anchor dots for every touched node
    let stemVertCursor = 0;
    let anchorCursor = 0;
    const stemBaseY = BOARD_SURFACE_Y + 0.015;
    const anchorY = BOARD_SURFACE_Y + 0.032;

    for (let n = 0; n < NODE_COUNT; n++) {
      const kind = nodeBestKind[n];
      if (!kind || nodeMaxY[n] <= stemBaseY) continue;
      const [wx, wz] = NODE_WORLD_POS[n];
      const rgb = AI_EVENT_RGB[kind];

      const sBase = stemVertCursor * 3;
      this.calcStemPos[sBase] = wx;
      this.calcStemPos[sBase + 1] = stemBaseY;
      this.calcStemPos[sBase + 2] = wz;
      this.calcStemPos[sBase + 3] = wx;
      this.calcStemPos[sBase + 4] = nodeMaxY[n];
      this.calcStemPos[sBase + 5] = wz;

      this.calcStemCol[sBase] = rgb[0];
      this.calcStemCol[sBase + 1] = rgb[1];
      this.calcStemCol[sBase + 2] = rgb[2];
      this.calcStemCol[sBase + 3] = rgb[0];
      this.calcStemCol[sBase + 4] = rgb[1];
      this.calcStemCol[sBase + 5] = rgb[2];
      stemVertCursor += 2;

      const aBase = anchorCursor * 3;
      this.calcAnchorPos[aBase] = wx;
      this.calcAnchorPos[aBase + 1] = anchorY;
      this.calcAnchorPos[aBase + 2] = wz;
      this.calcAnchorCol[aBase] = rgb[0];
      this.calcAnchorCol[aBase + 1] = rgb[1];
      this.calcAnchorCol[aBase + 2] = rgb[2];
      anchorCursor++;
    }

    // Crisp amber-gold arc & two golden vertical riser stems tracking the leading best candidate
    if (latestBest) {
      const bestStartY = BOARD_SURFACE_Y + 0.72;
      const bestEndY = BOARD_SURFACE_Y + 0.64;
      const [ax, ay, az] = this.getCalcNodeAnchor(latestBest.from, latestBest.player, bestStartY);
      const [bx, by, bz] = this.getCalcNodeAnchor(latestBest.to, latestBest.player, bestEndY);
      for (let s = 0; s <= CALC_BEST_ARC_SEGMENTS; s++) {
        const u = s / CALC_BEST_ARC_SEGMENTS;
        const arch = Math.sin(u * Math.PI);
        const base = s * 3;
        this.calcBestPos[base] = ax + (bx - ax) * u;
        this.calcBestPos[base + 1] = ay + (by - ay) * u + arch * 1.15;
        this.calcBestPos[base + 2] = az + (bz - az) * u;
      }
      this.calcBestGeo.setDrawRange(0, CALC_BEST_ARC_SEGMENTS + 1);
      (this.calcBestGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      this.calcBestLine.visible = true;

      // Extra bright golden risers connecting start/end directly to the board surface
      const bRgb = AI_EVENT_RGB.best;
      for (const [rx, ry, rz] of [
        [ax, ay, az],
        [bx, by, bz],
      ] as const) {
        const sBase = stemVertCursor * 3;
        this.calcStemPos[sBase] = rx;
        this.calcStemPos[sBase + 1] = stemBaseY;
        this.calcStemPos[sBase + 2] = rz;
        this.calcStemPos[sBase + 3] = rx;
        this.calcStemPos[sBase + 4] = ry;
        this.calcStemPos[sBase + 5] = rz;
        this.calcStemCol[sBase] = bRgb[0];
        this.calcStemCol[sBase + 1] = bRgb[1];
        this.calcStemCol[sBase + 2] = bRgb[2];
        this.calcStemCol[sBase + 3] = bRgb[0];
        this.calcStemCol[sBase + 4] = bRgb[1];
        this.calcStemCol[sBase + 5] = bRgb[2];
        stemVertCursor += 2;

        const aBase = anchorCursor * 3;
        this.calcAnchorPos[aBase] = rx;
        this.calcAnchorPos[aBase + 1] = anchorY;
        this.calcAnchorPos[aBase + 2] = rz;
        this.calcAnchorCol[aBase] = bRgb[0];
        this.calcAnchorCol[aBase + 1] = bRgb[1];
        this.calcAnchorCol[aBase + 2] = bRgb[2];
        anchorCursor++;
      }
    } else {
      this.calcBestGeo.setDrawRange(0, 0);
      this.calcBestLine.visible = false;
    }

    this.calcStemGeo.setDrawRange(0, stemVertCursor);
    (this.calcStemGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.calcStemGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;

    this.calcAnchorGeo.setDrawRange(0, anchorCursor);
    (this.calcAnchorGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.calcAnchorGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;

    this.requestRender();
  }

  private buildCoordinateLabels(scene: THREE.Scene): void {
    const group = new THREE.Group();
    this.coordsGroup = group;
    // Fit cleanly right inside the flat top of the dark outer frame rail (~0.288 wide), 1/6 smaller
    const planeGeo = new THREE.PlaneGeometry(0.48, 0.48);
    planeGeo.rotateX(-Math.PI / 2);
    this.geometries.push(planeGeo);

    const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const ranks = ['7', '6', '5', '4', '3', '2', '1'];
    // Centered on the dark outer border rail (BOARD_HALF_SIZE + gap + railWidth/2 ≈ 4.356)
    const frameGap = 0.032;
    const railWidth = BOARD_OUTER_HALF_SIZE - BOARD_HALF_SIZE - frameGap;
    const labelOffset = BOARD_HALF_SIZE + frameGap + railWidth / 2;
    const railTopY = BOARD_SURFACE_Y - 0.42 + 0.47;
    const labelY = railTopY + 0.009;

    this.coordFileMats.clear();
    this.coordRankMats.clear();
    this.lastCoordStyle = 'wood';
    const initialOpacity = this.showCoordinates ? 0.68 : 0;

    for (let c = 0; c < 7; c++) {
      const x = (c - 3) * 1.15;
      const tex = textureCache.getCoordinateLabelTexture(files[c], 'wood');
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: initialOpacity,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      this.coordFileMats.set(files[c], mat);
      this.extraMaterials.push(mat);

      const front = new THREE.Mesh(planeGeo, mat);
      front.position.set(x, labelY, labelOffset);
      front.renderOrder = 2;
      const back = new THREE.Mesh(planeGeo, mat);
      back.position.set(x, labelY, -labelOffset);
      back.renderOrder = 2;
      group.add(front, back);
    }

    for (let r = 0; r < 7; r++) {
      const z = (r - 3) * 1.15;
      const tex = textureCache.getCoordinateLabelTexture(ranks[r], 'wood');
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: initialOpacity,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      this.coordRankMats.set(ranks[r], mat);
      this.extraMaterials.push(mat);

      const left = new THREE.Mesh(planeGeo, mat);
      left.position.set(-labelOffset, labelY, z);
      left.renderOrder = 2;
      const right = new THREE.Mesh(planeGeo, mat);
      right.position.set(labelOffset, labelY, z);
      right.renderOrder = 2;
      group.add(left, right);
    }

    group.visible = this.showCoordinates;
    scene.add(group);
  }

  private buildPieces(scene: THREE.Scene): void {
    // Refined, slightly slimmer carved wood disc (height ~0.275) with crisp sharp bevel edges
    // Duplicate crease vertices at transitions ensure sharp, clean light catch on carved edges
    const lathePoints = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.365, 0.0),
      new THREE.Vector2(0.388, 0.02),
      new THREE.Vector2(0.388, 0.022),
      new THREE.Vector2(0.388, 0.252),
      new THREE.Vector2(0.388, 0.254),
      new THREE.Vector2(0.364, 0.275),
      new THREE.Vector2(0.362, 0.275),
      new THREE.Vector2(0.242, 0.275),
      new THREE.Vector2(0.24, 0.273),
      new THREE.Vector2(0.212, 0.242), // crisp carved top recess step
      new THREE.Vector2(0.208, 0.24),
      new THREE.Vector2(0.0, 0.24),
    ];
    const bodyGeo = new THREE.LatheGeometry(lathePoints, this.isMobile ? 24 : 40);
    bodyGeo.computeVertexNormals();
    this.geometries.push(bodyGeo);

    // Shared 6-species flower geometries for filling every wooden piece's carved top recess
    // (NO ceramic pot, NO stone, NO brown earth — pure lush green foliage + varied blooms!)
    if (!this.sharedFlowerGeos) {
      this.sharedFlowerGeos = createVariedFlowerGeometries();
      const fg = this.sharedFlowerGeos;
      this.geometries.push(
        fg.rose,
        fg.tulip,
        fg.lily,
        fg.daisy,
        fg.pompom,
        fg.spire,
        fg.centerDot,
        fg.leafCushion
      );
    }
    const fGeos = this.sharedFlowerGeos;
    const speciesGeos = [
      fGeos.rose,
      fGeos.tulip,
      fGeos.lily,
      fGeos.daisy,
      fGeos.pompom,
      fGeos.spire,
    ];
    const speciesNeedCenter = [false, false, true, true, false, false];

    const cushionDiscGeo = new THREE.CylinderGeometry(0.244, 0.214, 0.045, this.isMobile ? 14 : 22);
    const leafGeo = new THREE.PlaneGeometry(0.088, 0.145, 1, 2);
    leafGeo.translate(0, 0.072, 0);
    {
      const lp = leafGeo.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < lp.count; k++) {
        const y = lp.getY(k);
        const u = y / 0.145;
        const w = Math.sin(u * Math.PI) * 1.15;
        lp.setX(k, lp.getX(k) * w);
        lp.setZ(k, u * u * 0.072);
      }
      leafGeo.computeVertexNormals();
    }
    this.geometries.push(cushionDiscGeo, leafGeo);

    const cushionGreenMat = new THREE.MeshStandardMaterial({ color: 0x2a6125, roughness: 0.92 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x3f8433,
      roughness: 0.84,
      side: THREE.DoubleSide,
    });
    const pollenMat = new THREE.MeshStandardMaterial({ color: 0xf4c842, roughness: 0.72 });
    this.extraMaterials.push(cushionGreenMat, leafMat, pollenMat);

    // Harmonious floral palettes: sunlit pastels for Light wood, royal jewel tones for Dark wood
    const lightFlowerHex = [0xfff8ef, 0xf7c53b, 0x62a5f0, 0xf47fa4, 0xff9e54, 0xc39bff];
    const darkFlowerHex = [0xe02c4b, 0x8d40d8, 0xf24b82, 0x4368e0, 0xf59128, 0xffd04a];
    const lightPetalMats = lightFlowerHex.map((hex) => {
      const m = new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.72,
        side: THREE.DoubleSide,
      });
      this.extraMaterials.push(m);
      return m;
    });
    const darkPetalMats = darkFlowerHex.map((hex) => {
      const m = new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.72,
        side: THREE.DoubleSide,
      });
      this.extraMaterials.push(m);
      return m;
    });

    // Densely packed bouquet of 7 varied flowers completely filling the carved wooden recess
    const flowerSlots: Array<{
      x: number;
      z: number;
      y: number;
      tx: number;
      tz: number;
      s: number;
    }> = [
      { x: 0.0, z: 0.0, y: 0.056, tx: 0.0, tz: 0.0, s: 1.24 },
      { x: 0.135, z: 0.0, y: 0.044, tx: 0.0, tz: -0.34, s: 1.05 },
      { x: -0.135, z: 0.015, y: 0.044, tx: 0.05, tz: 0.34, s: 1.05 },
      { x: 0.068, z: 0.125, y: 0.042, tx: 0.34, tz: -0.16, s: 1.0 },
      { x: -0.072, z: 0.12, y: 0.042, tx: 0.32, tz: 0.18, s: 1.0 },
      { x: 0.072, z: -0.122, y: 0.042, tx: -0.32, tz: -0.18, s: 1.0 },
      { x: -0.068, z: -0.125, y: 0.042, tx: -0.34, tz: 0.16, s: 1.0 },
    ];

    for (const player of ['light', 'dark'] as Player[]) {
      const bodyMat = player === 'light' ? this.lightPieceMat! : this.darkPieceMat!;
      const petalMats = player === 'light' ? lightPetalMats : darkPetalMats;

      for (let i = 0; i < 12; i++) {
        const g = new THREE.Group();

        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.castShadow = !this.isMobile && !this.isSoftwareGl;
        body.receiveShadow = !this.isMobile && !this.isSoftwareGl;
        // Slight per-piece rotation so wood grain looks naturally hand-cut from unique blocks
        body.rotation.y = (i * 1.17 + (player === 'dark' ? 0.8 : 0)) % (Math.PI * 2);
        g.add(body);

        // Overflowing lush floral crown seated right inside the wooden piece's carved top recess
        const potGroup = new THREE.Group();
        potGroup.visible = false;
        potGroup.position.y = 0.242; // exact floor of the carved wooden top recess!
        potGroup.rotation.y = (i * 1.37 + (player === 'dark' ? 0.6 : 0)) % (Math.PI * 2);

        // Velvety emerald foliage cushion sealing the recess completely (zero brown earth!)
        const cushion = new THREE.Mesh(cushionDiscGeo, cushionGreenMat);
        cushion.position.y = 0.014;
        potGroup.add(cushion);

        // Lush ring of 8 leafy sprigs peeking over the crisp carved wood lip
        const leafCount = this.isMobile ? 6 : 8;
        for (let l = 0; l < leafCount; l++) {
          const la = (l / leafCount) * Math.PI * 2 + 0.2;
          const leaf = new THREE.Mesh(leafGeo, leafMat);
          leaf.position.set(Math.cos(la) * 0.165, 0.032, Math.sin(la) * 0.165);
          leaf.rotation.order = 'YXZ';
          leaf.rotation.y = -la + Math.PI / 2;
          leaf.rotation.x = 0.88 + (l % 2) * 0.16;
          leaf.scale.setScalar(0.84 + (l % 2) * 0.14);
          potGroup.add(leaf);
        }

        // 7 richly varied flower shapes bursting out of every wooden piece!
        for (let f = 0; f < flowerSlots.length; f++) {
          const fs = flowerSlots[f];
          const speciesIdx = (i + f) % speciesGeos.length;
          const head = new THREE.Group();
          head.position.set(fs.x, fs.y, fs.z);
          head.rotation.set(fs.tx, (i * 0.9 + f * 1.15), fs.tz);
          head.scale.setScalar(fs.s);

          const corolla = new THREE.Mesh(
            speciesGeos[speciesIdx],
            petalMats[(i + f * 2) % petalMats.length]
          );
          head.add(corolla);
          if (speciesNeedCenter[speciesIdx]) {
            const pollen = new THREE.Mesh(fGeos.centerDot, pollenMat);
            pollen.position.y = speciesIdx === 2 ? 0.036 : 0.025;
            head.add(pollen);
          }
          potGroup.add(head);
        }

        g.add(potGroup);
        scene.add(g);

        const slotPos = this.getReserveVoidPosition(player, i);
        g.position.copy(slotPos);

        this.pieces.push({
          id: `${player}-${i}`,
          player,
          slotIndex: i,
          group: g,
          bodyMesh: body,
          potGroup,
          node: null,
          captured: false,
          animActive: false,
          animStartTime: 0,
          animDuration: 340,
          animFrom: slotPos.clone(),
          animTo: slotPos.clone(),
          animArcHeight: 0,
          targetPos: slotPos.clone(),
          baseY: slotPos.y,
          visible: true,
          dwarfCarryUntil: 0,
        });
      }
    }
  }

  private getReserveVoidPosition(player: Player, index: number): THREE.Vector3 {
    const side = player === 'light' ? -1 : 1;
    const col = index % 2;
    const row = Math.floor(index / 2); // 0..5
    const x = side * SIDE_PIECE_OFFSET_X + (col === 0 ? -0.5 : 0.5);
    const z = 0.28 + row * 0.9;
    return new THREE.Vector3(x, SIDE_HOVER_Y, z);
  }

  private getCapturedVoidPosition(player: Player, index: number): THREE.Vector3 {
    // Captured stones hover in a neat upper cluster on the opponent's flank in the black void
    const side = player === 'light' ? 1 : -1;
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = side * SIDE_PIECE_OFFSET_X + (col === 0 ? -0.5 : 0.5);
    const z = -1.05 - row * 0.9;
    return new THREE.Vector3(x, SIDE_HOVER_Y, z);
  }

  private getNodeWorldPosition(node: number): THREE.Vector3 {
    const [wx, wz] = NODE_WORLD_POS[node];
    return new THREE.Vector3(wx, this.activePieceRestY, wz);
  }

  private animatePieceTo(
    piece: PieceEntity,
    destination: THREE.Vector3,
    durationMs: number,
    arcHeight: number
  ): void {
    piece.animFrom.copy(piece.group.position);
    piece.animTo.copy(destination);
    piece.targetPos.copy(destination);
    piece.baseY = destination.y;
    piece.animStartTime = performance.now();
    piece.animDuration = durationMs;
    piece.animArcHeight = arcHeight;
    piece.animActive = true;
    this.requestRender();
  }

  private syncPiecesImmediate(): void {
    const maxPieces = VARIANT_INFO[this.gameState.rules.variant].pieces;
    for (const p of this.pieces) {
      p.node = null;
      p.captured = false;
      p.animActive = false;
      p.visible = p.slotIndex < maxPieces;
      p.group.visible = p.visible;
    }
    this.characterDirector?.setOccupiedNodes(this.gameState.board);

    const nextLight = { idx: 0 };
    const nextDark = { idx: 0 };

    const takeNext = (player: Player): PieceEntity => {
      const counter = player === 'light' ? nextLight : nextDark;
      const entity = this.pieces.find(
        (pc) => pc.player === player && pc.slotIndex === counter.idx
      )!;
      counter.idx++;
      return entity;
    };

    for (let node = 0; node < NODE_COUNT; node++) {
      const owner = this.gameState.board[node];
      if (!owner) continue;
      const piece = takeNext(owner);
      piece.node = node;
      const pos = this.getNodeWorldPosition(node);
      piece.targetPos.copy(pos);
      piece.baseY = pos.y;
      piece.group.position.copy(pos);
    }

    for (const player of ['light', 'dark'] as Player[]) {
      const count = this.gameState.unplaced[player];
      for (let i = 0; i < count; i++) {
        const piece = takeNext(player);
        piece.node = null;
        piece.captured = false;
        const pos = this.getReserveVoidPosition(player, i);
        piece.targetPos.copy(pos);
        piece.baseY = pos.y;
        piece.group.position.copy(pos);
      }

      const opp = OPPONENT[player];
      const capCount = this.gameState.capturedCount[opp];
      for (let i = 0; i < capCount; i++) {
        const piece = takeNext(player);
        piece.node = null;
        piece.captured = true;
        const pos = this.getCapturedVoidPosition(player, i);
        piece.targetPos.copy(pos);
        piece.baseY = pos.y;
        piece.group.position.copy(pos);
      }
    }

    this.refreshVisualMarkers();
  }

  private syncVariantVisuals(): void {
    const hasDiags = VARIANT_INFO[this.rules.variant].hasDiagonals;
    if (this.diagonalLinesGroup) {
      this.diagonalLinesGroup.visible = hasDiags;
    }
    this.gardenBoard?.setDiagonalsVisible(hasDiags);
    this.requestRender();
  }

  private refreshMillBeams(): void {
    if (!this.millBeamsGroup) return;
    while (this.millBeamsGroup.children.length > 0) {
      const child = this.millBeamsGroup.children.pop() as THREE.Mesh;
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
    }

    const activeMills = getAllActiveMillLines(this.gameState.board, this.gameState.rules);
    for (const line of activeMills) {
      const owner = this.gameState.board[line[0]];
      if (!owner) continue;
      const [ax, az] = NODE_WORLD_POS[line[0]];
      const [cx, cz] = NODE_WORLD_POS[line[2]];
      const dx = cx - ax;
      const dz = cz - az;
      const len = Math.hypot(dx, dz) + 0.14;

      const isJustFormed = this.gameState.lastMillLines.some(
        (lm) => lm[0] === line[0] && lm[1] === line[1] && lm[2] === line[2]
      );

      // Subtle warm highlight right along the wooden mill line channel
      const geo = new THREE.BoxGeometry(len, 0.017, 0.16);
      const color = isJustFormed ? 0xefc36e : owner === 'light' ? 0xdcc088 : 0xb88b58;
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: isJustFormed ? 0.72 : 0.3,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(geo, mat);
      beam.position.set((ax + cx) / 2, BOARD_SURFACE_Y + 0.011, (az + cz) / 2);
      beam.rotation.y = -Math.atan2(dz, dx);
      beam.userData.justFormed = isJustFormed;
      this.millBeamsGroup.add(beam);
    }
  }

  private refreshVisualMarkers(): void {
    const sy = this.activeSurfaceY;
    if (this.selectedMarker) {
      if (this.selectedNode !== null) {
        const [wx, wz] = NODE_WORLD_POS[this.selectedNode];
        this.selectedMarker.position.set(wx, sy + 0.016, wz);
        this.selectedMarker.visible = true;
      } else {
        this.selectedMarker.visible = false;
      }
    }

    const lastFrom = this.gameState.lastMoveFrom;
    const lastTo = this.gameState.lastMoveTo;
    if (this.lastMoveMarkers.length === 2) {
      if (lastFrom !== null) {
        const [wx, wz] = NODE_WORLD_POS[lastFrom];
        this.lastMoveMarkers[0].position.set(wx, sy + 0.014, wz);
        this.lastMoveMarkers[0].visible = true;
      } else {
        this.lastMoveMarkers[0].visible = false;
      }
      if (lastTo !== null) {
        const [wx, wz] = NODE_WORLD_POS[lastTo];
        this.lastMoveMarkers[1].position.set(wx, sy + 0.014, wz);
        this.lastMoveMarkers[1].visible = true;
      } else {
        this.lastMoveMarkers[1].visible = false;
      }
    }

    const validTargets = this.getVisibleValidTargets();
    // Keep the board sparse: only show destination markers when sliding/flying a selected piece
    // or when explicitly hovering/toggling during placing
    const showPlacementHints =
      this.showValidTargets && !this.gameState.pendingCapture && this.selectedNode !== null;
    for (let i = 0; i < this.targetMarkers.length; i++) {
      if (i < validTargets.length && showPlacementHints) {
        const [wx, wz] = NODE_WORLD_POS[validTargets[i]];
        this.targetMarkers[i].position.set(wx, sy + 0.016, wz);
        this.targetMarkers[i].visible = true;
      } else {
        this.targetMarkers[i].visible = false;
      }
    }

    const capturable = this.gameState.pendingCapture
      ? getCapturableNodes(this.gameState.board, this.gameState.turn, this.gameState.rules)
      : [];
    for (let i = 0; i < this.captureMarkers.length; i++) {
      if (i < capturable.length) {
        const [wx, wz] = NODE_WORLD_POS[capturable[i]];
        this.captureMarkers[i].position.set(wx, sy + 0.018, wz);
        this.captureMarkers[i].visible = true;
      } else {
        this.captureMarkers[i].visible = false;
      }
    }

    if (this.hint && this.hintBeamMesh && this.hintMarkers.length === 2) {
      const m = this.hint.move;
      const [tx, tz] = NODE_WORLD_POS[m.to];
      this.hintMarkers[0].position.set(tx, sy + 0.02, tz);
      this.hintMarkers[0].visible = true;

      if (m.from !== null) {
        const [fx, fz] = NODE_WORLD_POS[m.from];
        this.hintMarkers[1].position.set(fx, sy + 0.02, fz);
        this.hintMarkers[1].visible = true;

        const dx = tx - fx;
        const dz = tz - fz;
        const len = Math.hypot(dx, dz);
        this.hintBeamMesh.scale.set(len, 1, 1);
        this.hintBeamMesh.position.set((fx + tx) / 2, sy + 0.019, (fz + tz) / 2);
        this.hintBeamMesh.rotation.y = -Math.atan2(dz, dx);
        this.hintBeamMesh.visible = true;
      } else {
        this.hintMarkers[1].visible = false;
        this.hintBeamMesh.visible = false;
      }
    } else if (this.hintBeamMesh && this.hintMarkers.length === 2) {
      this.hintMarkers[0].visible = false;
      this.hintMarkers[1].visible = false;
      this.hintBeamMesh.visible = false;
    }

    this.refreshMillBeams();
    this.refreshRankOverlay();
    this.requestRender();
  }

  private getRankBadgeTexture(rank: number): THREE.CanvasTexture {
    const cached = this.rankBadgeTexCache.get(rank);
    if (cached) return cached;

    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, size, size);
      // Pure bold white numeral (tinted directly to its exact rainbow code via SpriteMaterial.color)
      ctx.fillStyle = '#ffffff';
      ctx.font = rank >= 10 ? '900 76px system-ui, sans-serif' : '900 92px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(rank), size / 2, size / 2 + 3);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.rankBadgeTexCache.set(rank, tex);
    return tex;
  }

  private getRankShadowTexture(): THREE.CanvasTexture {
    if (this.rankShadowTex) return this.rankShadowTex;
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const cx = size * 0.5;
    const cy = size * 0.5;
    const grad = ctx.createRadialGradient(cx, cy, size * 0.16, cx, cy, size * 0.49);
    grad.addColorStop(0.0, 'rgba(18, 10, 4, 0.04)');
    grad.addColorStop(0.46, 'rgba(18, 10, 4, 0.12)');
    grad.addColorStop(0.66, 'rgba(14, 8, 3, 0.44)');
    grad.addColorStop(0.84, 'rgba(14, 8, 3, 0.18)');
    grad.addColorStop(1.0, 'rgba(14, 8, 3, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this.rankShadowTex = tex;
    return tex;
  }

  private buildRankOverlay(scene: THREE.Scene): void {
    const group = new THREE.Group();
    group.name = 'RainbowMoveRankOverlay';
    group.visible = this.showMoveRank;
    this.rankGroup = group;

    const ringGeo = new THREE.RingGeometry(0.28, 0.43, 32);
    ringGeo.rotateX(-Math.PI * 0.5);
    this.geometries.push(ringGeo);

    const shadowGeo = new THREE.PlaneGeometry(1.16, 1.16);
    shadowGeo.rotateX(-Math.PI * 0.5);
    this.geometries.push(shadowGeo);
    const shadowTex = this.getRankShadowTexture();

    const badgeGeo = new THREE.PlaneGeometry(1, 1);
    badgeGeo.rotateX(-Math.PI * 0.5);
    this.geometries.push(badgeGeo);

    for (let i = 0; i < NODE_COUNT; i++) {
      const [wx, wz] = NODE_WORLD_POS[i];

      // Subtle soft shadow disc right on the board surface beneath each hovering rank ring
      const shMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      this.extraMaterials.push(shMat);
      const shadow = new THREE.Mesh(shadowGeo, shMat);
      shadow.position.set(wx + 0.03, BOARD_SURFACE_Y + 0.011, wz + 0.045);
      shadow.visible = false;
      shadow.renderOrder = 8;
      group.add(shadow);
      this.rankShadows.push(shadow);
      this.rankShadowMats.push(shMat);

      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.extraMaterials.push(mat);
      const ring = new THREE.Mesh(ringGeo, mat);
      ring.position.set(wx, BOARD_SURFACE_Y + 0.14, wz);
      ring.userData.nodeIndex = i;
      ring.visible = false;
      ring.renderOrder = 10;
      group.add(ring);
      this.rankRings.push(ring);
      this.rankRingMats.push(mat);
      this.rankBaseScales.push(1.0);
      this.rankHasPiece.push(false);

      const sMat = new THREE.MeshBasicMaterial({
        map: this.getRankBadgeTexture(i + 1),
        color: 0xffffff,
        transparent: true,
        opacity: 0.50,
        side: THREE.DoubleSide,
        depthTest: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      this.extraMaterials.push(sMat);
      const badge = new THREE.Mesh(badgeGeo, sMat);
      badge.position.set(wx, BOARD_SURFACE_Y + 0.144, wz);
      badge.scale.set(0.56, 1, 0.56);
      badge.userData.nodeIndex = i;
      badge.visible = false;
      badge.renderOrder = 14;
      group.add(badge);
      this.rankSprites.push(badge);
      this.rankSpriteMats.push(sMat);
    }

    const ARC_POOL = 48;
    const ARC_SEGS = 16;
    for (let i = 0; i < ARC_POOL; i++) {
      const positions = new Float32Array((ARC_SEGS + 1) * 3);
      const geo = new THREE.BufferGeometry();
      const attr = new THREE.BufferAttribute(positions, 3);
      attr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', attr);
      this.geometries.push(geo);

      const mat = new THREE.LineBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      });
      this.extraMaterials.push(mat);

      const line = new THREE.Line(geo, mat);
      line.visible = false;
      line.frustumCulled = false;
      line.renderOrder = 11;
      group.add(line);
      this.rankArcLines.push(line);
      this.rankArcMats.push(mat);
      this.rankArcGeos.push(geo);
    }

    scene.add(group);
  }

  private getRankCacheKey(): string {
    const s = this.gameState;
    return [
      s.turn,
      s.pendingCapture ? 1 : 0,
      s.unplaced.light,
      s.unplaced.dark,
      s.board.map((c) => (c === 'light' ? 'L' : c === 'dark' ? 'D' : '.')).join(''),
      this.difficulty,
      s.rules.variant,
      s.rules.allowFlying ? 1 : 0,
      s.rules.allowCaptureFromMillWhenAllInMill ? 1 : 0,
      this.getSnowWhiteSide(),
    ].join('|');
  }

  private refreshRankOverlay(): void {
    if (!this.rankGroup) return;
    if (!this.showMoveRank || this.gameState.winner !== null || this.gameState.drawReason !== null) {
      this.rankGroup.visible = false;
      this.rankTopNode = -1;
      if (this.gameState.winner !== null || this.gameState.drawReason !== null) {
        this.moveRankSummary = null;
        this.moveRankCacheKey = '';
      }
      return;
    }

    const key = this.getRankCacheKey();
    if (key !== this.moveRankCacheKey || !this.moveRankSummary) {
      const isSwTeam = this.gameState.turn === this.getSnowWhiteSide();
      this.moveRankSummary = evaluateRootMoveRankings(this.gameState, this.difficulty, isSwTeam);
      this.moveRankCacheKey = key;
    }

    const summary = this.moveRankSummary;
    if (!summary || summary.moves.length === 0) {
      this.rankGroup.visible = false;
      this.rankTopNode = -1;
      this.rankBestMoveIndexAtNode.fill(-1);
      return;
    }

    // Track best move per destination node so badges never overlap illegibly
    const bestAtNode = new Map<number, (typeof summary.moves)[number]>();
    this.rankBestMoveIndexAtNode.fill(-1);
    for (let mIdx = 0; mIdx < summary.moves.length; mIdx++) {
      const rm = summary.moves[mIdx];
      const dest = rm.move.to;
      if (!bestAtNode.has(dest)) {
        bestAtNode.set(dest, rm);
        this.rankBestMoveIndexAtNode[dest] = mIdx;
      }
    }

    this.rankTopNode = summary.moves[0].move.to;

    const surfY = this.activeSurfaceY;
    for (let i = 0; i < NODE_COUNT; i++) {
      const rm = bestAtNode.get(i);
      const ring = this.rankRings[i];
      const rMat = this.rankRingMats[i];
      const shadow = this.rankShadows[i];
      const shMat = this.rankShadowMats[i];
      const sprite = this.rankSprites[i];
      const sMat = this.rankSpriteMats[i];
      if (!rm) {
        ring.visible = false;
        shadow.visible = false;
        sprite.visible = false;
        continue;
      }

      const isBest = rm.rank === 1;
      const hasPieceHere = this.gameState.board[i] !== null;
      const scale = isBest ? 1.18 : 0.88 + rm.norm * 0.2;
      const hoverLift = hasPieceHere ? 0.42 : 0.14;
      this.rankBaseScales[i] = scale;
      this.rankHasPiece[i] = hasPieceHere;

      shadow.visible = !hasPieceHere;
      shadow.position.y = surfY + 0.011;
      shadow.scale.set(scale * 1.06, 1, scale * 1.06);
      shMat.opacity = isBest ? 0.24 : 0.13 + rm.norm * 0.08;

      ring.visible = true;
      ring.position.y = surfY + hoverLift;
      ring.scale.set(scale, 1, scale);
      ring.renderOrder = isBest ? 13 : 10 + Math.round(rm.norm * 2);
      rMat.color.set(rm.colorHex);
      rMat.opacity = isBest ? 0.44 : 0.20 + rm.norm * 0.18;

      sprite.visible = true;
      sMat.map = this.getRankBadgeTexture(rm.rank);
      sMat.color.set(rm.colorHex);
      sMat.opacity = isBest ? 0.58 : 0.36 + rm.norm * 0.18;
      sMat.depthTest = !hasPieceHere;
      sMat.needsUpdate = true;
      const badgeSize = isBest ? 0.68 : 0.52 + rm.norm * 0.10;
      sprite.scale.set(badgeSize, 1, badgeSize);
      sprite.position.y = surfY + hoverLift + 0.004;
      sprite.renderOrder = isBest ? 18 : 14 + Math.round(rm.norm * 3);
    }

    // Draw curved rainbow arcs for slide / fly moves (best moves first & arched highest)
    const arcMoves = summary.moves.filter((rm) => rm.move.from !== null);
    const maxArcs = Math.min(arcMoves.length, this.rankArcLines.length);
    const ARC_SEGS = 16;

    for (let i = 0; i < this.rankArcLines.length; i++) {
      const line = this.rankArcLines[i];
      if (i >= maxArcs) {
        line.visible = false;
        continue;
      }
      const rm = arcMoves[i];
      const fromIdx = rm.move.from!;
      const [fx, fz] = NODE_WORLD_POS[fromIdx];
      const [tx, tz] = NODE_WORLD_POS[rm.move.to];
      const dist = Math.hypot(tx - fx, tz - fz);
      const peakH = surfY + 0.22 + rm.norm * 0.26 + Math.min(0.28, dist * 0.06);

      const posAttr = this.rankArcGeos[i].getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let s = 0; s <= ARC_SEGS; s++) {
        const u = s / ARC_SEGS;
        const x = fx + (tx - fx) * u;
        const z = fz + (tz - fz) * u;
        const y = surfY + 0.15 + Math.sin(u * Math.PI) * (peakH - surfY);
        arr[s * 3] = x;
        arr[s * 3 + 1] = y;
        arr[s * 3 + 2] = z;
      }
      posAttr.needsUpdate = true;

      const mat = this.rankArcMats[i];
      mat.color.set(rm.colorHex);
      const matchesSelected = this.selectedNode === null || this.selectedNode === fromIdx;
      mat.opacity = matchesSelected
        ? rm.rank === 1
          ? 0.48
          : 0.16 + rm.norm * 0.24
        : 0.07;
      line.renderOrder = rm.rank === 1 ? 15 : 11 + Math.round(rm.norm * 3);
      line.visible = true;
    }

    this.rankGroup.visible = true;
  }

  private getVisibleValidTargets(): number[] {
    if (this.gameState.winner !== null || this.gameState.drawReason !== null) return [];
    if (!this.isHumanTurn()) return [];
    if (this.gameState.pendingCapture) return [];

    if (this.selectedNode !== null) {
      return getValidDestinationsFrom(this.gameState, this.selectedNode);
    }
    if (this.gameState.unplaced[this.gameState.turn] > 0) {
      const empties: number[] = [];
      for (let i = 0; i < NODE_COUNT; i++) {
        if (this.gameState.board[i] === null) empties.push(i);
      }
      return empties;
    }
    return [];
  }

  private isHumanTurn(): boolean {
    if (this.gameState.winner !== null || this.gameState.drawReason !== null) return false;
    if (this.mode === 'pvp') return true;
    if (this.mode === 'aivai') return false;
    return this.gameState.turn === this.humanSide;
  }

  private handlePointerDown(e: PointerEvent): void {
    woodAudio.unlock();
    this.lastUserActivityMs = performance.now();
    this.pointerDownPos.x = e.clientX;
    this.pointerDownPos.y = e.clientY;
    this.isDraggingOrbit = false;
  }

  public setOnDwarfHover(
    cb: ((info: { id: DwarfId; x: number; y: number } | null) => void) | null
  ): void {
    this.onDwarfHover = cb;
  }

  public setOnRankClick(
    cb: ((info: { node: number; moveIndex: number; x: number; y: number } | null) => void) | null
  ): void {
    this.onRankClick = cb;
  }

  public playRankedMove(move: GameMove): void {
    if (!this.isHumanTurn() || this.aiThinking) return;
    if (this.gameState.winner !== null || this.gameState.drawReason !== null) return;
    this.executeMove(move, true);
  }

  private clearDwarfHover(): void {
    if (this.hoveredDwarf !== null) {
      this.hoveredDwarf = null;
      this.lastDwarfHoverX = -999;
      this.lastDwarfHoverY = -999;
      this.onDwarfHover?.(null);
    }
  }

  private handlePointerLeave(): void {
    this.clearDwarfHover();
    if (this.hoverCoordFile !== null || this.hoverCoordRank !== null) {
      this.hoverCoordFile = null;
      this.hoverCoordRank = null;
      this.requestRender();
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.idleZoomOutActive) {
      this.lastUserActivityMs = performance.now();
    }
    if (e.buttons !== 0) {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (Math.hypot(dx, dy) > 8) {
        this.isDraggingOrbit = true;
        this.clearDwarfHover();
      }
    }

    const now = performance.now();
    if (now - this.lastHoverRaycast < 45) return;
    this.lastHoverRaycast = now;

    if (!this.renderer || !this.camera) return;
    const hitNode = this.raycastNode(e);
    if (hitNode !== this.hoveredNode) {
      this.hoveredNode = hitNode;
      if (this.hoverMarker) {
        if (hitNode !== null && this.isHumanTurn()) {
          const [wx, wz] = NODE_WORLD_POS[hitNode];
          this.hoverMarker.position.set(wx, this.activeSurfaceY + 0.018, wz);
          this.hoverMarker.visible = true;
          this.renderer.domElement.style.cursor = 'pointer';
        } else if (
          this.showMoveRank &&
          this.moveRankSummary &&
          hitNode !== null &&
          this.rankBestMoveIndexAtNode[hitNode] >= 0
        ) {
          this.hoverMarker.visible = false;
          this.renderer.domElement.style.cursor = 'pointer';
        } else {
          this.hoverMarker.visible = false;
          this.renderer.domElement.style.cursor = 'grab';
        }
      }
      this.requestRender();
    }

    // Blend in slightly transparent file/rank coordinates wherever the mouse hovers over the board
    let nextFile: string | null = null;
    let nextRank: string | null = null;
    if (hitNode !== null) {
      const lbl = NODE_LABELS[hitNode];
      nextFile = lbl[0].toLowerCase();
      nextRank = lbl[1];
    } else if (e.pointerType !== 'touch') {
      this.hoverBoardPlane.constant = -this.activeSurfaceY;
      if (this.raycaster.ray.intersectPlane(this.hoverBoardPlane, this.hoverBoardHit)) {
        if (
          Math.abs(this.hoverBoardHit.x) <= BOARD_HALF_SIZE &&
          Math.abs(this.hoverBoardHit.z) <= BOARD_HALF_SIZE
        ) {
          const col = Math.max(
            0,
            Math.min(6, Math.round(this.hoverBoardHit.x / 1.15) + 3)
          );
          const row = Math.max(
            0,
            Math.min(6, Math.round(this.hoverBoardHit.z / 1.15) + 3)
          );
          nextFile = 'abcdefg'[col];
          nextRank = String(7 - row);
        }
      }
    }
    if (nextFile !== this.hoverCoordFile || nextRank !== this.hoverCoordRank) {
      this.hoverCoordFile = nextFile;
      this.hoverCoordRank = nextRank;
      if (this.coordsGroup && (nextFile !== null || nextRank !== null)) {
        this.coordsGroup.visible = true;
      }
      this.requestRender();
    }

    // Lightweight non-touch hover detection over the Seven Dwarfs
    if (e.pointerType !== 'touch' && e.buttons === 0 && this.showCharacters && this.characterDirector) {
      const dwarfId = this.characterDirector.pickDwarfAtRay(this.raycaster);
      if (dwarfId !== null) {
        if (
          dwarfId !== this.hoveredDwarf ||
          Math.abs(e.clientX - this.lastDwarfHoverX) > 6 ||
          Math.abs(e.clientY - this.lastDwarfHoverY) > 6
        ) {
          this.hoveredDwarf = dwarfId;
          this.lastDwarfHoverX = e.clientX;
          this.lastDwarfHoverY = e.clientY;
          this.onDwarfHover?.({ id: dwarfId, x: e.clientX, y: e.clientY });
        }
      } else {
        this.clearDwarfHover();
      }
    } else {
      this.clearDwarfHover();
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    if (this.isDraggingOrbit) return;
    if (this.showMoveRank && this.moveRankSummary) {
      const rankHit = this.raycastRankRing(e);
      if (rankHit) {
        woodAudio.playSelect();
        this.onRankClick?.({
          node: rankHit.node,
          moveIndex: rankHit.moveIndex,
          x: e.clientX,
          y: e.clientY,
        });
        return;
      }
    }
    const canPlayHuman = this.isHumanTurn() && !this.aiThinking;
    const node = canPlayHuman ? this.raycastNode(e) : null;
    if (node !== null) {
      this.handleNodeClick(node);
      return;
    }
    if (this.showCharacters && this.characterDirector && this.renderer && this.camera) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const clickedDwarf = this.characterDirector.pickDwarfAtRay(this.raycaster);
        if (clickedDwarf !== null) {
          this.triggerDwarfClickRemark(clickedDwarf);
          return;
        }
      }
    }
    if (canPlayHuman && this.selectedNode !== null) {
      this.selectedNode = null;
      this.refreshVisualMarkers();
      this.emitSnapshot();
    }
  }

  private raycastRankRing(e: PointerEvent): { node: number; moveIndex: number } | null {
    if (!this.renderer || !this.camera || !this.rankGroup?.visible) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const targets: THREE.Object3D[] = [];
    for (let i = 0; i < NODE_COUNT; i++) {
      if (this.rankBestMoveIndexAtNode[i] < 0) continue;
      if (this.rankRings[i]?.visible) targets.push(this.rankRings[i]);
      if (this.rankSprites[i]?.visible) targets.push(this.rankSprites[i]);
    }
    if (targets.length > 0) {
      const hits = this.raycaster.intersectObjects(targets, false);
      if (hits.length > 0) {
        const node = hits[0].object.userData.nodeIndex;
        if (typeof node === 'number' && this.rankBestMoveIndexAtNode[node] >= 0) {
          return { node, moveIndex: this.rankBestMoveIndexAtNode[node] };
        }
      }
    }
    // Also accept clicks inside the hollow center of a visible rank ring
    const nodeHits = this.raycaster.intersectObjects(this.hitTargets, false);
    if (nodeHits.length > 0) {
      const node = nodeHits[0].object.userData.nodeIndex;
      if (typeof node === 'number' && this.rankBestMoveIndexAtNode[node] >= 0) {
        return { node, moveIndex: this.rankBestMoveIndexAtNode[node] };
      }
    }
    return null;
  }

  private raycastNode(e: PointerEvent): number | null {
    if (!this.renderer || !this.camera) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitTargets, false);
    if (hits.length === 0) return null;
    const idx = hits[0].object.userData.nodeIndex;
    return typeof idx === 'number' ? idx : null;
  }

  public handleNodeClick(node: number): void {
    if (!this.isHumanTurn() || this.aiThinking) return;
    if (this.gameState.winner !== null || this.gameState.drawReason !== null) return;

    const turn = this.gameState.turn;

    if (this.gameState.pendingCapture) {
      const capturable = getCapturableNodes(this.gameState.board, turn, this.gameState.rules);
      if (capturable.includes(node)) {
        this.executeMove({ type: 'capture', player: turn, from: null, to: node }, true);
      }
      return;
    }

    const cell = this.gameState.board[node];
    const unplaced = this.gameState.unplaced[turn];
    const canMoveWhilePlacing = VARIANT_INFO[this.gameState.rules.variant].canMoveDuringPlacing;

    if (cell === turn) {
      if (unplaced === 0 || canMoveWhilePlacing) {
        if (this.selectedNode === node) {
          this.selectedNode = null;
        } else {
          const dests = getValidDestinationsFrom(this.gameState, node);
          if (dests.length > 0) {
            this.selectedNode = node;
            woodAudio.playSelect();
          }
        }
        this.refreshVisualMarkers();
        this.emitSnapshot();
      }
      return;
    }

    if (cell === null) {
      if (this.selectedNode !== null) {
        const dests = getValidDestinationsFrom(this.gameState, this.selectedNode);
        if (dests.includes(node)) {
          const isFlying =
            this.gameState.rules.allowFlying &&
            unplaced === 0 &&
            this.gameState.onBoard[turn] === 3;
          this.executeMove(
            {
              type: isFlying ? 'fly' : 'move',
              player: turn,
              from: this.selectedNode,
              to: node,
            },
            true
          );
          return;
        }
      }

      if (unplaced > 0) {
        this.executeMove({ type: 'place', player: turn, from: null, to: node }, true);
      }
    }
  }

  private executeMove(move: GameMove, recordUndo: boolean): void {
    if (recordUndo) {
      this.undoStack.push(this.gameState);
      this.redoStack = [];
    }

    const prevState = this.gameState;
    const nextState = applyMove(prevState, move);
    if (nextState === prevState) return;

    this.gameState = nextState;
    this.characterDirector?.setOccupiedNodes(nextState.board);
    this.selectedNode = null;
    this.hint = null;

    const nowMs = performance.now();
    const snowWhiteSide = this.getSnowWhiteSide();
    const isSnowWhiteMove = move.player === snowWhiteSide;
    let primaryDwarf: DwarfId | undefined;
    const notation =
      nextState.moveHistory.length > 0
        ? nextState.moveHistory[nextState.moveHistory.length - 1].notation
        : NODE_LABELS[move.to];

    if (move.type === 'place') {
      const piece = this.pieces.find(
        (p) => p.player === move.player && p.node === null && !p.captured && p.visible
      );
      const dropPos = this.getNodeWorldPosition(move.to);
      if (isSnowWhiteMove) {
        const useDwarfs = Boolean(this.characterDirector && this.showCharacters);
        if (useDwarfs && this.characterDirector) {
          primaryDwarf = this.characterDirector.pickNextDwarfId();
        }
        const pickPos = piece ? piece.group.position.clone() : dropPos.clone();
        if (piece) {
          piece.node = move.to;
          piece.targetPos.copy(dropPos);
          piece.baseY = dropPos.y;
          piece.animActive = false;
          if (useDwarfs) {
            // Keep piece resting patiently at its pick spot until Snow White finishes pronouncing her direction!
            piece.dwarfCarryUntil = nowMs + 45000;
          }
        }
        const msgId = this.pushSnowWhiteMessage('place', 'placing', primaryDwarf, notation);
        const moveNum = nextState.moveHistory.length;
        const shouldDwarfAnswer =
          useDwarfs &&
          !nextState.pendingCapture &&
          nextState.winner === null &&
          nextState.drawReason === null &&
          moveNum - this.lastDwarfRemarkMove >= 3;
        const answerMsgId = shouldDwarfAnswer
          ? this.pushDwarfRemark(
              primaryDwarf ?? this.pickRotatingDwarf(),
              'action',
              'placing',
              notation,
              true,
              true
            )
          : null;
        let placeStarted = false;
        const startPlaceChoreo = (replyDurationMs?: number) => {
          if (placeStarted || this.disposed) return;
          placeStarted = true;
          const tNow = performance.now();
          const choreoSec = this.computeDirectionChoreoSec('place', replyDurationMs);
          let actualSec = choreoSec;
          if (piece && useDwarfs && this.characterDirector) {
            const res = this.characterDirector.dispatchBlackMoveChoreography(
              'place',
              piece.group,
              pickPos,
              dropPos,
              dropPos.y,
              primaryDwarf,
              choreoSec
            );
            actualSec = res.durationSec > 0 ? res.durationSec : choreoSec;
            piece.dwarfCarryUntil = tNow + actualSec * 1000 + 220;
            this.dwarfMoveBusyUntilMs = Math.max(
              this.dwarfMoveBusyUntilMs,
              tNow + actualSec * 1000 + 150
            );
          } else if (piece) {
            this.animatePieceTo(piece, dropPos, 340, 1.35);
          }
          if (useDwarfs) {
            this.schedulePieceSfx('place', actualSec);
          } else {
            woodAudio.playPlace();
          }
          this.showMoveDirectionCoords(
            notation,
            useDwarfs ? Math.round(actualSec * 1000) + 150 : 1500
          );
        };
        if (answerMsgId !== null && this.swVoiceActive && this.soundEnabled) {
          this.registerDwarfDirectionReply(
            msgId,
            answerMsgId,
            startPlaceChoreo,
            piece && useDwarfs ? piece : undefined
          );
        } else {
          this.queueActionAfterSpeech(
            msgId,
            () => startPlaceChoreo(undefined),
            piece && useDwarfs ? piece : undefined
          );
        }
      } else {
        if (piece) {
          piece.node = move.to;
          piece.targetPos.copy(dropPos);
          piece.baseY = dropPos.y;
          this.animatePieceTo(piece, dropPos, 340, 1.35);
        }
        woodAudio.playPlace();
      }
    } else if (move.type === 'move' || move.type === 'fly') {
      const piece = this.pieces.find((p) => p.node === move.from && p.visible);
      const dropPos = this.getNodeWorldPosition(move.to);
      const isFly = move.type === 'fly';
      if (isSnowWhiteMove) {
        const useDwarfs = Boolean(this.characterDirector && this.showCharacters);
        if (useDwarfs && this.characterDirector) {
          primaryDwarf = this.characterDirector.pickNextDwarfId();
        }
        const pickPos = piece ? piece.group.position.clone() : dropPos.clone();
        if (piece) {
          piece.node = move.to;
          piece.targetPos.copy(dropPos);
          piece.baseY = dropPos.y;
          piece.animActive = false;
          if (useDwarfs) {
            piece.dwarfCarryUntil = nowMs + 45000;
          }
        }
        const msgId = this.pushSnowWhiteMessage(
          isFly ? 'throw' : 'move',
          isFly ? 'throwing' : 'moving',
          primaryDwarf,
          notation
        );
        const moveNum = nextState.moveHistory.length;
        const shouldDwarfAnswer =
          useDwarfs &&
          !nextState.pendingCapture &&
          nextState.winner === null &&
          nextState.drawReason === null &&
          moveNum - this.lastDwarfRemarkMove >= 3;
        const answerMsgId = shouldDwarfAnswer
          ? this.pushDwarfRemark(
              primaryDwarf ?? this.pickRotatingDwarf(),
              'action',
              isFly ? 'throwing' : 'moving',
              notation,
              true,
              true
            )
          : null;
        let moveStarted = false;
        const startMoveChoreo = (replyDurationMs?: number) => {
          if (moveStarted || this.disposed) return;
          moveStarted = true;
          const tNow = performance.now();
          const kind = isFly ? 'fly' : 'move';
          const choreoSec = this.computeDirectionChoreoSec(kind, replyDurationMs);
          let actualSec = choreoSec;
          if (piece && useDwarfs && this.characterDirector) {
            const res = this.characterDirector.dispatchBlackMoveChoreography(
              kind,
              piece.group,
              pickPos,
              dropPos,
              dropPos.y,
              primaryDwarf,
              choreoSec
            );
            actualSec = res.durationSec > 0 ? res.durationSec : choreoSec;
            piece.dwarfCarryUntil = tNow + actualSec * 1000 + 220;
            this.dwarfMoveBusyUntilMs = Math.max(
              this.dwarfMoveBusyUntilMs,
              tNow + actualSec * 1000 + 150
            );
          } else if (piece) {
            this.animatePieceTo(piece, dropPos, isFly ? 420 : 280, isFly ? 2.1 : 0.45);
          }
          if (useDwarfs) {
            this.schedulePieceSfx(kind, actualSec);
          } else {
            woodAudio.playMove(isFly);
          }
          this.showMoveDirectionCoords(
            notation,
            useDwarfs ? Math.round(actualSec * 1000) + 150 : 1500
          );
        };
        if (answerMsgId !== null && this.swVoiceActive && this.soundEnabled) {
          this.registerDwarfDirectionReply(
            msgId,
            answerMsgId,
            startMoveChoreo,
            piece && useDwarfs ? piece : undefined
          );
        } else {
          this.queueActionAfterSpeech(
            msgId,
            () => startMoveChoreo(undefined),
            piece && useDwarfs ? piece : undefined
          );
        }
      } else {
        if (piece) {
          piece.node = move.to;
          piece.targetPos.copy(dropPos);
          piece.baseY = dropPos.y;
          this.animatePieceTo(piece, dropPos, isFly ? 420 : 280, isFly ? 2.1 : 0.45);
        }
        woodAudio.playMove(isFly);
      }
    } else if (move.type === 'capture') {
      const piece = this.pieces.find((p) => p.node === move.to && p.visible);
      if (isSnowWhiteMove) {
        const useDwarfs = Boolean(this.characterDirector && this.showCharacters);
        if (useDwarfs && this.characterDirector) {
          primaryDwarf = this.characterDirector.pickNextDwarfId();
        }
        let pickPos = new THREE.Vector3();
        let dropPos = new THREE.Vector3();
        if (piece) {
          const opp = piece.player;
          pickPos = piece.group.position.clone();
          piece.node = null;
          piece.captured = true;
          const capIdx = Math.max(0, nextState.capturedCount[OPPONENT[opp]] - 1);
          dropPos = this.getCapturedVoidPosition(opp, capIdx);
          piece.targetPos.copy(dropPos);
          piece.baseY = dropPos.y;
          piece.animActive = false;
          if (useDwarfs) {
            piece.dwarfCarryUntil = nowMs + 45000;
          }
        }
        const msgId = this.pushSnowWhiteMessage('capture', 'capture', primaryDwarf, notation);
        this.queueActionAfterSpeech(msgId, () => {
          const tNow = performance.now();
          let actualSec = 1.6;
          if (piece && useDwarfs && this.characterDirector) {
            const res = this.characterDirector.dispatchBlackMoveChoreography(
              'capture',
              piece.group,
              pickPos,
              dropPos,
              dropPos.y,
              primaryDwarf,
              1.6
            );
            actualSec = res.durationSec > 0 ? res.durationSec : 1.6;
            piece.dwarfCarryUntil = tNow + actualSec * 1000 + 220;
            this.dwarfMoveBusyUntilMs = Math.max(
              this.dwarfMoveBusyUntilMs,
              tNow + actualSec * 1000 + 150
            );
          } else if (piece) {
            this.animatePieceTo(piece, dropPos, 460, 1.85);
          }
          if (useDwarfs) {
            this.schedulePieceSfx('capture', actualSec);
          } else {
            woodAudio.playCapture();
          }
          this.showMoveDirectionCoords(
            notation,
            useDwarfs ? Math.round(actualSec * 1000) + 150 : 1500
          );
        }, piece && useDwarfs ? piece : undefined);
      } else {
        if (piece) {
          const opp = piece.player;
          piece.node = null;
          piece.captured = true;
          const capIdx = Math.max(0, nextState.capturedCount[OPPONENT[opp]] - 1);
          const dropPos = this.getCapturedVoidPosition(opp, capIdx);
          piece.targetPos.copy(dropPos);
          piece.baseY = dropPos.y;
          this.animatePieceTo(piece, dropPos, 460, 1.85);
        }
        woodAudio.playCapture();
        const grumpyStrikes = this.characterDirector?.triggerOpponentReaction('capture') ?? false;
        const droppedToFlying =
          prevState.unplaced[snowWhiteSide] === 0 &&
          prevState.onBoard[snowWhiteSide] > 3 &&
          nextState.onBoard[snowWhiteSide] === 3 &&
          nextState.rules.allowFlying;
        const gameEndedNow = nextState.winner !== null || nextState.drawReason !== null;
        const prevDesperate = this.isSnowWhiteDesperate;
        const nowDesperate = this.computeSnowWhiteDesperate(nextState);
        const moveNum = nextState.moveHistory.length;
        const shouldDesperateSpeak =
          !gameEndedNow &&
          !droppedToFlying &&
          nowDesperate &&
          (!prevDesperate || moveNum - this.lastDesperationMoveNum >= 2);
        if (shouldDesperateSpeak) {
          this.lastDesperationMoveNum = moveNum;
          this.pendingGrumpyAnger = false;
          this.pendingDesperationSpeech = true;
          this.pushSnowWhiteMessage('desperation', 'desperate', undefined, notation);
          this.characterDirector?.setMood('desperate', 4.6);
          if (this.showCharacters && moveNum - this.lastDwarfRemarkMove >= 2) {
            this.pushDwarfRemark(this.pickRotatingDwarf('doc'), 'pressure', 'desperate', notation);
          }
        } else if (grumpyStrikes && this.showCharacters && !droppedToFlying) {
          this.pendingGrumpyAnger = true;
        } else {
          const capDwarf = this.characterDirector?.pickNextDwarfId();
          this.pushSnowWhiteMessage('playerCapture', 'surprised', capDwarf, notation);
          if (this.showCharacters && !gameEndedNow && moveNum - this.lastDwarfRemarkMove >= 2) {
            this.pushDwarfRemark(
              this.pickRotatingDwarf(capDwarf),
              'pressure',
              'surprised',
              notation
            );
          }
        }
      }
    }

    // Notice when Snow White drops to exactly 3 pieces and unlocks flying throws!
    if (
      prevState.unplaced[snowWhiteSide] === 0 &&
      prevState.onBoard[snowWhiteSide] > 3 &&
      nextState.onBoard[snowWhiteSide] === 3 &&
      nextState.rules.allowFlying
    ) {
      this.pushSnowWhiteMessage('flyingStart', 'throwing');
      if (this.showCharacters) {
        this.pushDwarfRemark(this.pickRotatingDwarf('dopey'), 'endgame', 'throwing');
      }
    }

    if (move.type !== 'capture' && nextState.lastMillLines.length > 0 && nextState.pendingCapture) {
      const isDouble = nextState.lastMillLines.length >= 2;
      this.millPulseTimer = 1.6;
      this.stats.millsFormed += 1;
      if (isDouble) this.stats.doubleMills += 1;
      saveStats(this.stats);
      window.setTimeout(() => woodAudio.playMill(isDouble), 110);

      if (isSnowWhiteMove) {
        this.characterDirector?.triggerMillCelebration(
          isDouble,
          this.getNodeWorldPosition(move.to)
        );
        this.pushSnowWhiteMessage(
          isDouble ? 'doubleMill' : 'mill',
          'mill',
          primaryDwarf,
          notation
        );
        if (this.showCharacters) {
          this.pushDwarfRemark(
            this.pickRotatingDwarf(primaryDwarf ?? 'happy'),
            'advantage',
            'mill',
            notation
          );
        }
      } else {
        this.characterDirector?.triggerOpponentReaction('mill');
        const nowDesperate = this.computeSnowWhiteDesperate(nextState);
        const moveNum = nextState.moveHistory.length;
        if (nowDesperate && moveNum - this.lastDesperationMoveNum >= 2) {
          this.lastDesperationMoveNum = moveNum;
          this.pendingDesperationSpeech = true;
          this.pushSnowWhiteMessage('desperation', 'desperate', undefined, notation);
          this.characterDirector?.setMood('desperate', 4.6);
          if (this.showCharacters && moveNum - this.lastDwarfRemarkMove >= 2) {
            this.pushDwarfRemark(this.pickRotatingDwarf('grumpy'), 'pressure', 'desperate', notation);
          }
        } else {
          this.pushSnowWhiteMessage('playerMill', 'surprised', undefined, notation);
          if (this.showCharacters && moveNum - this.lastDwarfRemarkMove >= 2) {
            this.pushDwarfRemark(this.pickRotatingDwarf(), 'pressure', 'surprised', notation);
          }
        }
      }
    }

    // Keep Snow White's desperation dance-suppression state continuously synchronized
    this.isSnowWhiteDesperate = this.computeSnowWhiteDesperate(nextState);
    this.characterDirector?.setDesperate(this.isSnowWhiteDesperate);
    this.characterDirector?.setWaitingForFirstMove(
      nextState.moveHistory.length === 0 &&
        nextState.winner === null &&
        nextState.drawReason === null
    );
    const matchJustEnded =
      (prevState.winner === null && prevState.drawReason === null) &&
      (nextState.winner !== null || nextState.drawReason !== null);
    if (matchJustEnded) {
      this.lastUserActivityMs = nowMs;
      this.idleZoomOutActive = false;
    } else if (nextState.moveHistory.length > 0 && nextState.winner === null && nextState.drawReason === null) {
      this.lastUserActivityMs = nowMs;
      if (this.idleZoomOutActive) {
        this.idleZoomOutActive = false;
        this.activeCameraGoal = {
          position: CAMERA_PRESETS[this.cameraPreset].position.clone(),
          target: CAMERA_PRESETS[this.cameraPreset].target.clone(),
        };
      }
    }

    // Additional positive/negative tactical commentary (played sequentially via speech queue)
    const gameEndedNow = nextState.winner !== null || nextState.drawReason !== null;
    if (!gameEndedNow) {
      const oppSide: Player = OPPONENT[snowWhiteSide];
      const moveNum = nextState.moveHistory.length;
      const hasDiag = VARIANT_INFO[nextState.rules.variant].hasDiagonals;
      const nodeMills = hasDiag ? NODE_MILLS_WITH_DIAGONALS : NODE_MILLS_STANDARD;
      const adj = hasDiag ? ADJ_WITH_DIAGONALS : ADJ_STANDARD;
      const swTotalNext = nextState.unplaced[snowWhiteSide] + nextState.onBoard[snowWhiteSide];
      const oppTotalNext = nextState.unplaced[oppSide] + nextState.onBoard[oppSide];
      const leadNext = swTotalNext - oppTotalNext;

      if (isSnowWhiteMove && move.type === 'capture') {
        const swTotalPrev = prevState.unplaced[snowWhiteSide] + prevState.onBoard[snowWhiteSide];
        const oppTotalPrev = prevState.unplaced[oppSide] + prevState.onBoard[oppSide];
        const leadPrev = swTotalPrev - oppTotalPrev;
        if (
          leadNext >= 2 &&
          (leadPrev < 2 || moveNum - this.lastTakingLeadMoveNum >= 5) &&
          moveNum - this.lastTakingLeadMoveNum >= 3
        ) {
          this.lastTakingLeadMoveNum = moveNum;
          this.pushSnowWhiteMessage('takingLead', 'mill', undefined, notation);
          if (this.showCharacters && moveNum - this.lastDwarfRemarkMove >= 2) {
            this.pushDwarfRemark(this.pickRotatingDwarf('doc'), 'advantage', 'mill', notation);
          }
        }
      } else if (
        isSnowWhiteMove &&
        !nextState.pendingCapture &&
        (move.type === 'place' || move.type === 'move' || move.type === 'fly') &&
        moveNum - this.lastMillBlockedMoveNum >= 3
      ) {
        const oppCanPlace = prevState.unplaced[oppSide] > 0;
        const oppCanFly =
          !oppCanPlace && prevState.onBoard[oppSide] === 3 && prevState.rules.allowFlying;
        let blockedMill = false;
        for (const triplet of nodeMills[move.to]) {
          const other0 = triplet[0] === move.to ? triplet[1] : triplet[0];
          const other1 =
            triplet[2] === move.to ? triplet[1] : triplet[1] === other0 ? triplet[2] : triplet[2];
          if (
            prevState.board[other0] === oppSide &&
            prevState.board[other1] === oppSide &&
            prevState.board[move.to] === null
          ) {
            if (oppCanPlace || oppCanFly) {
              blockedMill = true;
              break;
            }
            const hasAdjacentThreatPiece = adj[move.to].some(
              (nb) => nb !== other0 && nb !== other1 && prevState.board[nb] === oppSide
            );
            if (hasAdjacentThreatPiece) {
              blockedMill = true;
              break;
            }
          }
        }
        if (blockedMill) {
          this.lastMillBlockedMoveNum = moveNum;
          this.pushSnowWhiteMessage('millBlocked', 'surprised', undefined, notation);
          if (this.showCharacters && moveNum - this.lastDwarfRemarkMove >= 2) {
            this.pushDwarfRemark(this.pickRotatingDwarf('bashful'), 'action', 'surprised', notation);
          }
        }
      } else if (
        !isSnowWhiteMove &&
        !nextState.pendingCapture &&
        nextState.turn === snowWhiteSide &&
        !this.isSnowWhiteDesperate &&
        nextState.unplaced[snowWhiteSide] === 0 &&
        nextState.onBoard[snowWhiteSide] > 3 &&
        moveNum - this.lastNearlyTrappedMoveNum >= 4
      ) {
        let legalSlides = 0;
        for (let i = 0; i < NODE_COUNT; i++) {
          if (nextState.board[i] === snowWhiteSide) {
            for (const nb of adj[i]) {
              if (nextState.board[nb] === null) legalSlides++;
            }
          }
        }
        if (legalSlides >= 1 && legalSlides <= 2) {
          this.lastNearlyTrappedMoveNum = moveNum;
          this.pushSnowWhiteMessage('nearlyTrapped', 'surprised', undefined, notation);
          if (this.showCharacters && moveNum - this.lastDwarfRemarkMove >= 2) {
            this.pushDwarfRemark(this.pickRotatingDwarf(), 'pressure', 'surprised', notation);
          }
        }
      }
    }

    if (
      (nextState.winner !== null || nextState.drawReason !== null) &&
      !this.gameEndRecorded
    ) {
      this.gameEndRecorded = true;
      this.stats.gamesPlayed += 1;
      if (nextState.winner === 'light') this.stats.winsLight += 1;
      else if (nextState.winner === 'dark') this.stats.winsDark += 1;
      else this.stats.draws += 1;

      if (this.mode === 'pvai') {
        if (nextState.winner === this.humanSide) {
          this.stats.playerWins += 1;
          this.stats.currentStreak += 1;
          this.stats.bestStreak = Math.max(this.stats.bestStreak, this.stats.currentStreak);
        } else if (nextState.winner !== null) {
          this.stats.aiWins += 1;
          this.stats.currentStreak = 0;
        }
      }
      saveStats(this.stats);
      window.setTimeout(() => woodAudio.playVictory(), 220);

      if (nextState.winner === snowWhiteSide) {
        this.characterDirector?.setGameEnd('win');
        this.pushSnowWhiteMessage('win', 'win');
        if (this.showCharacters) {
          this.pushDwarfRemark(this.pickRotatingDwarf('happy'), 'endgame', 'win');
        }
      } else if (nextState.winner !== null) {
        this.characterDirector?.setGameEnd('lose');
        this.pushSnowWhiteMessage('lose', 'lose');
        if (this.showCharacters) {
          this.pushDwarfRemark(this.pickRotatingDwarf('doc'), 'endgame', 'lose');
        }
        window.setTimeout(() => woodAudio.playDwarfsApplauseAndWhistle(), 320);
      } else {
        this.characterDirector?.setGameEnd('draw');
        this.pushSnowWhiteMessage('draw', 'draw');
        if (this.showCharacters) {
          this.pushDwarfRemark(this.pickRotatingDwarf('sleepy'), 'endgame', 'draw');
        }
      }
    }

    this.refreshVisualMarkers();
    this.scheduleAiIfNeeded();
    this.emitSnapshot();
  }

  private getSnowWhiteSide(): Player {
    return this.mode === 'pvai' && this.humanSide === 'dark' ? 'light' : 'dark';
  }

  private computeSnowWhiteDesperate(state: GameState): boolean {
    if (state.winner !== null || state.drawReason !== null) return false;
    const swSide = this.getSnowWhiteSide();
    const oppSide: Player = swSide === 'dark' ? 'light' : 'dark';
    const swTotal = state.unplaced[swSide] + state.onBoard[swSide];
    const oppTotal = state.unplaced[oppSide] + state.onBoard[oppSide];
    const deficit = oppTotal - swTotal;
    return deficit >= 2 || (swTotal <= 4 && oppTotal > swTotal);
  }

  private scheduleAiIfNeeded(): void {
    if (this.gameState.winner !== null || this.gameState.drawReason !== null) {
      this.aiThinking = false;
      this.aiThinkTicksRemaining = 0;
      this.pendingDesperationSpeech = false;
      return;
    }
    const isAiTurn =
      this.mode === 'aivai' || (this.mode === 'pvai' && this.gameState.turn !== this.humanSide);
    if (isAiTurn) {
      this.aiThinking = true;
      const isOpeningAiMove = this.gameState.moveHistory.length === 0 && !this.gameState.pendingCapture;
      const holdForSpeech = this.pendingGrumpyAnger || this.pendingDesperationSpeech;
      const holdForWelcome =
        isOpeningAiMove && this.waitingForWelcomeSpeech && this.swVoiceActive && this.soundEnabled;
      this.pendingDesperationSpeech = false;
      this.aiThinkTicksRemaining = this.gameState.pendingCapture
        ? 5
        : holdForSpeech
          ? 58
          : holdForWelcome
            ? 8
            : isOpeningAiMove
              ? 14
              : 10;
      if (this.gameState.turn === this.getSnowWhiteSide()) {
        if (!this.isSnowWhiteDesperate) {
          this.characterDirector?.setMood('thinking', 1.2);
        }
      }
    } else {
      this.aiThinking = false;
      this.aiThinkTicksRemaining = 0;
    }
  }

  /**
   * Independent 100ms Simulation Interval Ticker — strictly decoupled from requestAnimationFrame.
   */
  private startSimulationTicker(): void {
    this.simTimerId = window.setInterval(() => {
      if (this.disposed) return;

      if (this.millPulseTimer > 0) {
        this.millPulseTimer = Math.max(0, this.millPulseTimer - 0.1);
      }

      // Display-only playing time chronometers (count-up only, never timeout)
      if (
        this.gameState.winner === null &&
        this.gameState.drawReason === null &&
        (this.gameState.moveHistory.length > 0 || this.aiThinking)
      ) {
        if (this.gameState.turn === 'light') {
          this.elapsedLightMs += 100;
          const sec = Math.floor(this.elapsedLightMs / 1000);
          if (sec !== this.lastClockEmitSecLight) {
            this.lastClockEmitSecLight = sec;
            this.emitSnapshot();
          }
        } else {
          this.elapsedDarkMs += 100;
          const sec = Math.floor(this.elapsedDarkMs / 1000);
          if (sec !== this.lastClockEmitSecDark) {
            this.lastClockEmitSecDark = sec;
            this.emitSnapshot();
          }
        }
      }

      // Wait strictly for Snow White's greeting, spoken directions, paired dwarf piece-setting replies,
      // and active dwarf piece-carry choreography before ticking the opponent's next AI move.
      // Casual dwarf remarks remain non-blocking.
      const holdingForVoice =
        (this.swVoiceActive &&
          this.soundEnabled &&
          (this.waitingForWelcomeSpeech ||
            this.pendingSpokenActions.size > 0 ||
            this.pendingDwarfActionStarters.size > 0 ||
            this.activeDwarfReplies.size > 0)) ||
        performance.now() < this.dwarfMoveBusyUntilMs;
      if (this.aiThinking && this.aiThinkTicksRemaining > 0 && !holdingForVoice) {
        this.aiThinkTicksRemaining--;
        if (this.aiThinkTicksRemaining === 0) {
          const { move: best, trace } = chooseBestMoveWithTrace(this.gameState, this.difficulty, true);
          this.aiThinking = false;
          if (trace) this.pushCalcTrace(trace);
          if (best) {
            this.executeMove(best, false);
          } else {
            this.emitSnapshot();
          }
        }
      }
    }, 100);
  }

  private afterDraw(cb: () => void): void {
    if (!this.renderer) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.rafId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.rafId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.rafId = window.setTimeout(cb, 80);
      }
    };
    this.rafId = window.setTimeout(poll, 5);
  }

  private startRenderLoop(): void {
    this.lastFrameTime = performance.now();
    const tick = () => {
      if (this.disposed) return;
      this.renderFrame();
      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    if (this.isSoftwareGl) {
      this.rafId = window.setTimeout(tick, 16);
    } else {
      this.rafId = requestAnimationFrame(tick);
    }
  }

  private requestRender(): void {
    if (this.disposed || this.contextLost) return;
    this.renderDirty = true;
    if (!this.isSoftwareGl) return;
    if (this.renderBusy) return;
    this.renderBusy = true;
    this.afterDraw(() => {
      this.renderBusy = false;
      if (this.renderDirty) {
        this.renderDirty = false;
        this.renderFrame();
      }
    });
  }

  private renderFrame(): void {
    if (this.disposed || this.contextLost || !this.renderer || !this.scene || !this.camera) return;

    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    this.continuousAnimTime += dt;

    const isNonMatchState =
      this.gameState.moveHistory.length === 0 ||
      this.gameState.winner !== null ||
      this.gameState.drawReason !== null;
    if (
      isNonMatchState &&
      !this.idleZoomOutActive &&
      now - this.lastUserActivityMs >= IDLE_ZOOM_OUT_MS
    ) {
      this.idleZoomOutActive = true;
      this.activeCameraGoal = {
        position: IDLE_MAX_VIEW_GOAL.position.clone(),
        target: IDLE_MAX_VIEW_GOAL.target.clone(),
      };
    }

    if (this.activeCameraGoal && this.controls) {
      const k = this.idleZoomOutActive ? 2.0 : 7.5;
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        this.activeCameraGoal.position.x,
        k,
        dt
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        this.activeCameraGoal.position.y,
        k,
        dt
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        this.activeCameraGoal.position.z,
        k,
        dt
      );
      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        this.activeCameraGoal.target.x,
        k,
        dt
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        this.activeCameraGoal.target.y,
        k,
        dt
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        this.activeCameraGoal.target.z,
        k,
        dt
      );

      if (
        this.camera.position.distanceTo(this.activeCameraGoal.position) < 0.025 &&
        this.controls.target.distanceTo(this.activeCameraGoal.target) < 0.015
      ) {
        this.camera.position.copy(this.activeCameraGoal.position);
        this.controls.target.copy(this.activeCameraGoal.target);
        this.activeCameraGoal = null;
      }
    }

    if (this.controls) this.controls.update();

    const t = this.continuousAnimTime;
    const capturable = this.gameState.pendingCapture
      ? getCapturableNodes(this.gameState.board, this.gameState.turn, this.gameState.rules)
      : [];

    for (let i = 0; i < this.pieces.length; i++) {
      const p = this.pieces[i];
      if (!p.visible) continue;

      if (now < p.dwarfCarryUntil) {
        // Piece is currently carried, pushed, or thrown by one of the Seven Dwarfs
        continue;
      } else if (p.animActive) {
        const raw = (now - p.animStartTime) / p.animDuration;
        if (raw >= 1) {
          p.animActive = false;
          p.group.position.copy(p.animTo);
        } else {
          const eased = 1 - Math.pow(1 - raw, 3);
          _vec3b.lerpVectors(p.animFrom, p.animTo, eased);
          _vec3b.y += Math.sin(raw * Math.PI) * p.animArcHeight;
          p.group.position.copy(_vec3b);
        }
      } else if (p.node === null) {
        // Side reserve & captured pieces gently hover over the black void
        const bob = Math.sin(t * 1.15 + p.slotIndex * 0.55 + (p.player === 'dark' ? 1.4 : 0)) * 0.035;
        p.group.position.y = THREE.MathUtils.damp(p.group.position.y, p.baseY + bob, 8, dt);
      } else if (p.node === this.selectedNode) {
        // Selected wooden piece lifts cleanly off the board
        p.group.position.y = THREE.MathUtils.damp(
          p.group.position.y,
          p.baseY + 0.42 + Math.sin(t * 3.8) * 0.04,
          12,
          dt
        );
      } else if (capturable.includes(p.node)) {
        p.group.position.y = THREE.MathUtils.damp(
          p.group.position.y,
          p.baseY + 0.14 + Math.abs(Math.sin(t * 4.5)) * 0.09,
          10,
          dt
        );
      } else if (Math.abs(p.group.position.y - p.baseY) > 0.002) {
        p.group.position.y = THREE.MathUtils.damp(p.group.position.y, p.baseY, 14, dt);
      }
    }

    if (this.millBeamsGroup && this.millPulseTimer > 0) {
      for (const child of this.millBeamsGroup.children) {
        if (child.userData.justFormed) {
          const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
          mat.opacity = this.showBoardAnimations
            ? 0.42 + Math.abs(Math.sin(t * 6.5)) * 0.35
            : 0.65;
        }
      }
    }

    if (this.showMoveRank && this.rankGroup?.visible) {
      const surfY = this.activeSurfaceY;
      for (let i = 0; i < this.rankRings.length; i++) {
        const ring = this.rankRings[i];
        if (!ring.visible) continue;
        const sprite = this.rankSprites[i];
        const shadow = this.rankShadows[i];
        const shMat = this.rankShadowMats[i];
        const hasPieceHere = this.rankHasPiece[i];
        const baseLift = hasPieceHere ? 0.42 : 0.14;
        const bobWave = Math.sin(t * 2.25 + i * 0.42);
        const bob = bobWave * 0.022;
        ring.position.y = surfY + baseLift + bob;
        if (sprite?.visible) {
          sprite.position.y = surfY + baseLift + bob + 0.004;
        }
        if (shadow?.visible && !hasPieceHere) {
          const baseScale = this.rankBaseScales[i] ?? 1.0;
          const spread = 1.05 + bobWave * 0.055;
          shadow.position.y = surfY + 0.011;
          shadow.scale.set(baseScale * spread, 1, baseScale * spread);
          shMat.opacity = (i === this.rankTopNode ? 0.24 : 0.16) - bobWave * 0.035;
        }
      }
      if (this.rankTopNode >= 0 && this.rankTopNode < this.rankRings.length) {
        const pulse = 1 + Math.sin(t * 4.2) * 0.08;
        const topRing = this.rankRings[this.rankTopNode];
        const topSprite = this.rankSprites[this.rankTopNode];
        if (topRing?.visible) topRing.scale.set(1.18 * pulse, 1, 1.18 * pulse);
        if (topSprite?.visible) {
          const s = 0.68 * (1 + Math.sin(t * 4.2) * 0.05);
          topSprite.scale.set(s, 1, s);
        }
      }
    }

    // Drive articulated 3D Snow White & Seven Dwarfs idles, carrying, pushing, throws & dances
    this.characterDirector?.update(t, dt);
    if (this.showNatureAnimations) {
      this.forestDirector?.update(t, dt);
      this.bunnyDirector?.update(t, dt);
      this.moleDirector?.update(t, dt);
      this.giantFootDirector?.update(dt);
      this.fallingLeavesDirector?.update(t, dt);
      this.wormBirdDirector?.update(t, dt);
      this.woodpeckerDirector?.update(t, dt);
      if (this.camera) {
        this.cuckooDirector?.update(t, dt, this.camera);
        this.dragonflyDirector?.update(t, dt, this.camera);
      }
      this.antsDirector?.update(
        t,
        dt,
        this.activeSurfaceY,
        Boolean(this.outerFrameGroup?.visible)
      );
    }

    // Smoothly blend in slightly translucent coordinate labels for hover, Snow White's voice, and dwarf moves
    if (this.moveCoordUntilMs > 0 && now >= this.moveCoordUntilMs) {
      this.moveCoordFiles.clear();
      this.moveCoordRanks.clear();
      this.moveCoordUntilMs = 0;
    }
    if (this.coordsGroup) {
      let maxOpacity = 0;
      let stillFading = false;
      this.coordFileMats.forEach((mat, file) => {
        const active =
          this.spokenCoordFiles.has(file) ||
          this.moveCoordFiles.has(file) ||
          this.hoverCoordFile === file;
        const target = active ? 0.94 : this.showCoordinates ? 0.68 : 0;
        if (Math.abs(mat.opacity - target) > 0.005) {
          mat.opacity = THREE.MathUtils.damp(mat.opacity, target, 8.5, dt);
          stillFading = true;
        } else {
          mat.opacity = target;
        }
        if (mat.opacity > maxOpacity) maxOpacity = mat.opacity;
      });
      this.coordRankMats.forEach((mat, rank) => {
        const active =
          this.spokenCoordRanks.has(rank) ||
          this.moveCoordRanks.has(rank) ||
          this.hoverCoordRank === rank;
        const target = active ? 0.94 : this.showCoordinates ? 0.68 : 0;
        if (Math.abs(mat.opacity - target) > 0.005) {
          mat.opacity = THREE.MathUtils.damp(mat.opacity, target, 8.5, dt);
          stillFading = true;
        } else {
          mat.opacity = target;
        }
        if (mat.opacity > maxOpacity) maxOpacity = mat.opacity;
      });
      this.coordsGroup.visible = this.showCoordinates || maxOpacity > 0.01;
      if (stillFading) {
        this.renderDirty = true;
      }
    }
    if (this.gardenBoard) {
      this.gardenBoard.update(dt);
      const b = this.gardenBoard.getBlend();
      const mode = this.gardenBoard.getMode();
      const active = b > 0.25;
      const desiredCoordStyle: 'wood' | 'floral' | 'trunks' = !active
        ? 'wood'
        : mode === 'trunks'
          ? 'trunks'
          : 'floral';
      if (desiredCoordStyle !== this.lastCoordStyle) {
        this.lastCoordStyle = desiredCoordStyle;
        this.coordFileMats.forEach((mat, file) => {
          mat.map = textureCache.getCoordinateLabelTexture(file, desiredCoordStyle);
          mat.needsUpdate = true;
        });
        this.coordRankMats.forEach((mat, rank) => {
          mat.map = textureCache.getCoordinateLabelTexture(rank, desiredCoordStyle);
          mat.needsUpdate = true;
        });
      }
      if (active !== this.lastGardenActive || mode !== this.lastGardenMode) {
        const justActivated = active && !this.lastGardenActive;
        this.lastGardenActive = active;
        this.lastGardenMode = mode;
        this.characterDirector?.setGardenActive(active, mode);
        this.moleDirector?.setAllowInsideBoard(
          active && (mode === 'trunks' || mode === 'veggies')
        );
        this.lastPiecePotBlend = -1;
        if (justActivated && this.showCharacters) {
          const nowMs = performance.now();
          if (nowMs - this.lastWoodlandDwarfSpeechMs >= 26000) {
            this.lastWoodlandDwarfSpeechMs = nowMs;
            this.pushDwarfRemark(this.pickRotatingDwarf(), 'woodland', 'welcome', undefined, false);
            this.emitSnapshot();
          }
        }
      }
      if (Math.abs(b - this.lastPiecePotBlend) > 0.002) {
        this.lastPiecePotBlend = b;
        const floral = this.gardenBoard.isFloralMode();
        const showFlowers = floral && b > 0.02;
        const isTrunks = mode === 'trunks';
        // Hide the dark outer frame rails immediately during tree-trunk mode
        if (this.outerFrameGroup) {
          this.outerFrameGroup.visible = !(isTrunks && b > 0.04);
        }
        // Sink and hide the elevated wooden board slab completely so tree trunks sit right on ground level!
        if (this.woodBoardVisuals) {
          if (isTrunks) {
            const sinkP = Math.min(1, b / 0.72);
            this.woodBoardVisuals.position.y = -(BOARD_SURFACE_Y - GROUND_Y + 0.02) * sinkP;
            this.woodBoardVisuals.visible = b <= 0.72;
          } else {
            this.woodBoardVisuals.position.y = 0;
            this.woodBoardVisuals.visible = true;
          }
        }
        // Ground-level tree-stump top sits at TRUNK_STUMP_TOP_Y (GROUND_Y + 0.185)
        const surfaceY = isTrunks
          ? THREE.MathUtils.lerp(BOARD_SURFACE_Y, TRUNK_STUMP_TOP_Y, b)
          : BOARD_SURFACE_Y;
        const pieceRestY = isTrunks
          ? THREE.MathUtils.lerp(BOARD_SURFACE_Y + 0.011, TRUNK_STUMP_TOP_Y + 0.004, b)
          : BOARD_SURFACE_Y + 0.011;
        this.activeSurfaceY = surfaceY;
        this.activePieceRestY = pieceRestY;

        const p = Math.max(0, Math.min(1, (b - 0.08) / 0.92));
        const sXZ = Math.max(0.001, p * p * (3 - 2 * p));
        const sY = Math.max(0.001, p + Math.sin(p * Math.PI) * 0.12);
        for (let i = 0; i < this.pieces.length; i++) {
          const piece = this.pieces[i];
          // Wooden exterior stays 100% intact & stationary!
          piece.bodyMesh.visible = true;
          piece.potGroup.visible = showFlowers;
          if (showFlowers) {
            piece.potGroup.scale.set(sXZ, sY, sXZ);
          }
          // Seat placed pieces right on top of the active surface (wood slab or ground-level stumps)
          if (piece.node !== null && !piece.captured) {
            piece.baseY = pieceRestY;
          }
        }
        // Keep selection/target/hover/hint markers, mill beams, coords, and raycast targets aligned
        if (this.hoverMarker) this.hoverMarker.position.y = surfaceY + 0.018;
        if (this.selectedMarker) this.selectedMarker.position.y = surfaceY + 0.016;
        for (let i = 0; i < this.lastMoveMarkers.length; i++) {
          this.lastMoveMarkers[i].position.y = surfaceY + 0.014;
        }
        for (let i = 0; i < this.targetMarkers.length; i++) {
          this.targetMarkers[i].position.y = surfaceY + 0.016;
        }
        for (let i = 0; i < this.captureMarkers.length; i++) {
          this.captureMarkers[i].position.y = surfaceY + 0.018;
        }
        for (let i = 0; i < this.hintMarkers.length; i++) {
          this.hintMarkers[i].position.y = surfaceY + 0.02;
        }
        if (this.hintBeamMesh) {
          this.hintBeamMesh.position.y = surfaceY + 0.019;
        }
        if (this.millBeamsGroup) {
          this.millBeamsGroup.position.y = surfaceY - BOARD_SURFACE_Y;
        }
        if (this.rankGroup) {
          this.rankGroup.position.y = surfaceY - BOARD_SURFACE_Y;
        }
        if (this.coordsGroup) {
          this.coordsGroup.position.y = isTrunks
            ? THREE.MathUtils.lerp(0, GROUND_Y + 0.032 - (BOARD_SURFACE_Y + 0.059), b)
            : 0;
        }
        for (let i = 0; i < this.hitTargets.length; i++) {
          this.hitTargets[i].position.y = surfaceY + 0.24;
        }
        this.moleDirector?.setSurfaceHeight(
          isTrunks ? THREE.MathUtils.lerp(BOARD_SURFACE_Y, GROUND_Y + 0.012, b) : BOARD_SURFACE_Y,
          !isTrunks || b < 0.2
        );
        this.bunnyDirector?.setBoardElevated(!isTrunks || b < 0.35);
        this.giantFootDirector?.setBoardSurfaceY(surfaceY);
        this.fallingLeavesDirector?.setBoardSurfaceY(surfaceY);
      }
    }

    // Smooth playback: sequential step-by-step dwell OR continuous millisecond axis
    if (this.calcPlaying) {
      const trace = this.getActiveCalcTrace();
      if (!trace) {
        this.calcPlaying = false;
      } else if (this.calcViewMode === 'step') {
        const stepDurationSec = Math.max(0.28, 0.85 / this.calcSpeed);
        this.calcStepAccumSec += dt;
        if (this.calcStepAccumSec >= stepDurationSec) {
          this.calcStepAccumSec = 0;
          if (this.calcStepIndex >= this.calcSteps.length - 1) {
            this.calcPlaying = false;
          } else {
            this.calcStepIndex++;
            this.calcCursorMs = this.calcSteps[this.calcStepIndex].timeMs;
          }
          this.rebuildCalcGeometry();
          this.emitSnapshot();
        }
      } else {
        const msPerSec = (trace.totalMs / (CALC_REPLAY_WALL_MS / 1000)) * this.calcSpeed;
        this.calcCursorMs += dt * msPerSec;
        if (this.calcCursorMs >= trace.totalMs) {
          this.calcCursorMs = trace.totalMs;
          this.calcPlaying = false;
          this.rebuildCalcGeometry();
          this.emitSnapshot();
        } else {
          this.rebuildCalcGeometry();
          if (now - this.calcLastEmitTime >= 85) {
            this.calcLastEmitTime = now;
            this.emitSnapshot();
          }
        }
      }
    }

    // Apply decaying seismic micro-shake strictly during render so OrbitControls never drifts
    if (this.shakeIntensity > 0.002) {
      this.shakeOffsetX = (Math.random() - 0.5) * this.shakeIntensity * 2;
      this.shakeOffsetY = (Math.random() - 0.5) * this.shakeIntensity * 1.6;
      this.camera.position.x += this.shakeOffsetX;
      this.camera.position.y += this.shakeOffsetY;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 7.5, dt);
    } else {
      this.shakeIntensity = 0;
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }

    this.renderer.render(this.scene, this.camera);

    if (this.shakeOffsetX !== 0 || this.shakeOffsetY !== 0) {
      this.camera.position.x -= this.shakeOffsetX;
      this.camera.position.y -= this.shakeOffsetY;
    }
  }

  private handleResize(): void {
    if (!this.renderer || !this.camera || !this.container) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.requestRender();
  }

  // ---- Public Control API ----

  public newGame(): void {
    this.gameState = createInitialState(this.rules);
    this.undoStack = [];
    this.redoStack = [];
    this.selectedNode = null;
    this.hint = null;
    this.gameEndRecorded = false;
    this.elapsedLightMs = 0;
    this.elapsedDarkMs = 0;
    this.lastClockEmitSecLight = -1;
    this.lastClockEmitSecDark = -1;
    this.aiThinking = false;
    this.aiThinkTicksRemaining = 0;
    this.calcTraces = [];
    this.calcTraceIndex = -1;
    this.calcSteps = [];
    this.calcStepIndex = 0;
    this.calcStepAccumSec = 0;
    this.calcCursorMs = 0;
    this.calcPlaying = false;
    this.clearPendingSpokenActions(false);
    this.snowWhiteMessages = [];
    this.pendingGrumpyAnger = false;
    this.isSnowWhiteDesperate = false;
    this.lastDesperationMoveNum = -99;
    this.lastTakingLeadMoveNum = -99;
    this.lastMillBlockedMoveNum = -99;
    this.lastNearlyTrappedMoveNum = -99;
    this.pendingDesperationSpeech = false;
    this.lastDwarfRemarkMove = -10;
    this.lastSpokenDwarf = null;
    this.lastClickedDwarf = null;
    this.lastClickedDwarfIdx = 0;
    this.pushSnowWhiteMessage('welcome', 'welcome');
    this.characterDirector?.cancelAllTasks();
    this.characterDirector?.setDesperate(false);
    this.characterDirector?.setGameEnd('none');
    this.characterDirector?.setWaitingForFirstMove(true);
    this.lastUserActivityMs = performance.now();
    this.idleZoomOutActive = false;
    this.moveCoordFiles.clear();
    this.moveCoordRanks.clear();
    this.moveCoordUntilMs = 0;
    this.pieces.forEach((p) => {
      p.dwarfCarryUntil = 0;
    });
    this.rebuildCalcGeometry();
    this.syncVariantVisuals();
    this.syncPiecesImmediate();
    if (this.showCharacters && this.characterDirector) {
      const setupEntries = this.pieces
        .filter((p) => p.visible)
        .map((p) => ({
          obj: p.group,
          dropPos: p.targetPos.clone(),
          baseY: p.baseY,
        }));
      const setupMs = this.characterDirector.dispatchNewGameSetup(setupEntries);
      if (setupMs > 0) {
        const until = performance.now() + setupMs + 160;
        this.pieces.forEach((p) => {
          if (p.visible) p.dwarfCarryUntil = until;
        });
      }
    }
    woodAudio.playSelect();
    themeSongs.onNewMatch(this.language, this.soundEnabled);
    this.scheduleAiIfNeeded();
    this.emitSnapshot();
  }

  public undo(): void {
    if (this.undoStack.length === 0) return;
    this.clearPendingSpokenActions(false);
    this.redoStack.push(this.gameState);
    this.gameState = this.undoStack.pop()!;
    this.selectedNode = null;
    this.hint = null;
    this.gameEndRecorded = false;
    this.aiThinking = false;
    this.aiThinkTicksRemaining = 0;
    this.characterDirector?.cancelAllTasks();
    this.isSnowWhiteDesperate = this.computeSnowWhiteDesperate(this.gameState);
    this.characterDirector?.setDesperate(this.isSnowWhiteDesperate);
    this.characterDirector?.setGameEnd('none');
    this.characterDirector?.setWaitingForFirstMove(
      this.gameState.moveHistory.length === 0
    );
    this.pieces.forEach((p) => {
      p.dwarfCarryUntil = 0;
    });
    this.syncPiecesImmediate();
    woodAudio.playUndo();
    this.emitSnapshot();
  }

  public redo(): void {
    if (this.redoStack.length === 0) return;
    this.clearPendingSpokenActions(false);
    this.undoStack.push(this.gameState);
    this.gameState = this.redoStack.pop()!;
    this.selectedNode = null;
    this.hint = null;
    this.characterDirector?.cancelAllTasks();
    this.isSnowWhiteDesperate = this.computeSnowWhiteDesperate(this.gameState);
    this.characterDirector?.setDesperate(this.isSnowWhiteDesperate);
    this.pieces.forEach((p) => {
      p.dwarfCarryUntil = 0;
    });
    this.syncPiecesImmediate();
    woodAudio.playSelect();
    this.scheduleAiIfNeeded();
    this.emitSnapshot();
  }

  public saveGame(): boolean {
    const savedAt = Date.now();
    const payload: SavedGameData = {
      version: 1,
      savedAt,
      gameState: this.gameState,
      undoStack: this.undoStack,
      redoStack: this.redoStack,
      mode: this.mode,
      humanSide: this.humanSide,
      difficulty: this.difficulty,
      elapsedLightMs: this.elapsedLightMs,
      elapsedDarkMs: this.elapsedDarkMs,
      snowWhiteMood: this.snowWhiteMood,
      snowWhiteMessages: this.snowWhiteMessages,
    };
    const ok = saveGameToStorage(payload);
    if (ok) {
      this.savedGameAt = savedAt;
      woodAudio.playSelect();
      this.emitSnapshot();
    }
    return ok;
  }

  public loadGame(): boolean {
    const saved = loadGameFromStorage();
    if (!saved) {
      this.savedGameAt = null;
      this.emitSnapshot();
      return false;
    }

    this.clearPendingSpokenActions(false);
    this.gameState = saved.gameState;
    this.undoStack = saved.undoStack;
    this.redoStack = saved.redoStack;
    this.mode = saved.mode;
    this.humanSide = saved.humanSide;
    this.difficulty = saved.difficulty;
    this.rules = { ...saved.gameState.rules };
    this.savedGameAt = saved.savedAt;

    this.selectedNode = null;
    this.hint = null;
    this.aiThinking = false;
    this.aiThinkTicksRemaining = 0;
    this.waitingForWelcomeSpeech = false;
    this.welcomeSpeechMsgId = null;
    if (this.welcomeFallbackTimer !== null) {
      window.clearTimeout(this.welcomeFallbackTimer);
      this.welcomeFallbackTimer = null;
    }

    this.elapsedLightMs = saved.elapsedLightMs;
    this.elapsedDarkMs = saved.elapsedDarkMs;
    this.lastClockEmitSecLight = Math.floor(this.elapsedLightMs / 1000);
    this.lastClockEmitSecDark = Math.floor(this.elapsedDarkMs / 1000);
    this.gameEndRecorded =
      this.gameState.winner !== null || this.gameState.drawReason !== null;

    this.calcTraces = [];
    this.calcTraceIndex = -1;
    this.calcSteps = [];
    this.calcStepIndex = 0;
    this.calcStepAccumSec = 0;
    this.calcCursorMs = 0;
    this.calcPlaying = false;
    this.moveRankCacheKey = '';

    this.snowWhiteMood = saved.snowWhiteMood;
    this.snowWhiteMessages = saved.snowWhiteMessages;
    let maxMsgId = 0;
    for (const m of this.snowWhiteMessages) {
      if (m.id > maxMsgId) maxMsgId = m.id;
    }
    this.nextStoryMsgId = Math.max(this.nextStoryMsgId, maxMsgId + 1);
    this.pendingGrumpyAnger = false;
    this.pendingDesperationSpeech = false;
    this.lastDwarfRemarkMove = this.gameState.moveHistory.length;

    this.characterDirector?.cancelAllTasks();
    this.isSnowWhiteDesperate = this.computeSnowWhiteDesperate(this.gameState);
    this.characterDirector?.setDesperate(this.isSnowWhiteDesperate);
    const swSide = this.getSnowWhiteSide();
    const endState: 'none' | 'win' | 'lose' | 'draw' =
      this.gameState.winner !== null
        ? this.gameState.winner === swSide
          ? 'win'
          : 'lose'
        : this.gameState.drawReason !== null
          ? 'draw'
          : 'none';
    this.characterDirector?.setGameEnd(endState);
    this.characterDirector?.setWaitingForFirstMove(
      this.gameState.moveHistory.length === 0 && endState === 'none'
    );

    this.lastUserActivityMs = performance.now();
    this.idleZoomOutActive = false;
    this.moveCoordFiles.clear();
    this.moveCoordRanks.clear();
    this.moveCoordUntilMs = 0;
    this.pieces.forEach((p) => {
      p.dwarfCarryUntil = 0;
    });

    this.persistPrefs();
    this.rebuildCalcGeometry();
    this.syncVariantVisuals();
    this.syncPiecesImmediate();
    this.refreshRankOverlay();
    woodAudio.playSelect();
    this.scheduleAiIfNeeded();
    this.emitSnapshot();
    return true;
  }

  private queueActionAfterSpeech(
    msgId: number,
    action: () => void,
    waitingPiece?: PieceEntity,
    maxWaitMs = 40000
  ): void {
    if (!this.swVoiceActive || !this.soundEnabled) {
      action();
      return;
    }
    this.pendingSpokenActions.set(msgId, action);
    if (waitingPiece) {
      this.pendingSpokenPieces.set(msgId, waitingPiece);
    }
    const timer = window.setTimeout(() => {
      this.pendingSpokenActionTimers.delete(msgId);
      this.runPendingSpokenAction(msgId);
    }, maxWaitMs);
    this.pendingSpokenActionTimers.set(msgId, timer);
  }

  private runPendingSpokenAction(msgId: number): void {
    const timer = this.pendingSpokenActionTimers.get(msgId);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      this.pendingSpokenActionTimers.delete(msgId);
    }
    this.pendingSpokenPieces.delete(msgId);
    const action = this.pendingSpokenActions.get(msgId);
    if (!action) return;
    this.pendingSpokenActions.delete(msgId);
    if (!this.disposed) {
      action();
    }
  }

  private computeDirectionChoreoSec(
    kind: 'place' | 'move' | 'fly' | 'capture',
    replyDurationMs?: number
  ): number {
    const baseSec = kind === 'fly' ? 1.9 : kind === 'move' ? 1.65 : kind === 'capture' ? 1.6 : 1.55;
    if (typeof replyDurationMs === 'number' && Number.isFinite(replyDurationMs) && replyDurationMs > 0) {
      // Pace the walk/carry/set-down so the piece lands cleanly during the dwarf's answer without dragging Sleepy's yawn
      return Math.max(baseSec, Math.min(4.8, (replyDurationMs / 1000) * 0.56));
    }
    return baseSec;
  }

  private schedulePieceSfx(kind: 'place' | 'move' | 'fly' | 'capture', choreoSec: number): void {
    const landFrac = kind === 'fly' ? 0.78 : kind === 'move' ? 0.76 : 0.8;
    const delayMs = Math.max(120, Math.round(choreoSec * landFrac * 1000));
    const timer = window.setTimeout(() => {
      this.pendingPieceSfxTimers = this.pendingPieceSfxTimers.filter((id) => id !== timer);
      if (this.disposed) return;
      if (kind === 'place') woodAudio.playPlace();
      else if (kind === 'capture') woodAudio.playCapture();
      else woodAudio.playMove(kind === 'fly');
    }, delayMs);
    this.pendingPieceSfxTimers.push(timer);
  }

  private registerDwarfDirectionReply(
    directionMsgId: number,
    answerMsgId: number,
    starter: (durationMs?: number) => void,
    waitingPiece?: PieceEntity
  ): void {
    this.pendingDwarfActionStarters.set(answerMsgId, starter);
    if (waitingPiece) {
      this.pendingDwarfActionPieces.set(answerMsgId, waitingPiece);
    }
    this.activeDwarfReplies.add(answerMsgId);
    const safetyTimer = window.setTimeout(() => {
      this.activeDwarfReplyTimers.delete(answerMsgId);
      this.activeDwarfReplies.delete(answerMsgId);
    }, 45000);
    this.activeDwarfReplyTimers.set(answerMsgId, safetyTimer);

    this.queueActionAfterSpeech(
      directionMsgId,
      () => {
        if (
          !this.swVoiceActive ||
          !this.soundEnabled ||
          !this.pendingDwarfActionStarters.has(answerMsgId)
        ) {
          this.runPendingDwarfStarter(answerMsgId, undefined);
          return;
        }
        // Short fallback in case audio playback stalls before notifySnowWhiteSpeechStarted fires
        const fbTimer = window.setTimeout(() => {
          this.pendingDwarfActionFallbackTimers.delete(answerMsgId);
          this.runPendingDwarfStarter(answerMsgId, undefined);
        }, 1200);
        this.pendingDwarfActionFallbackTimers.set(answerMsgId, fbTimer);
      },
      waitingPiece
    );
  }

  private runPendingDwarfStarter(answerMsgId: number, durationMs?: number): void {
    const fbTimer = this.pendingDwarfActionFallbackTimers.get(answerMsgId);
    if (fbTimer !== undefined) {
      window.clearTimeout(fbTimer);
      this.pendingDwarfActionFallbackTimers.delete(answerMsgId);
    }
    this.pendingDwarfActionPieces.delete(answerMsgId);
    const starter = this.pendingDwarfActionStarters.get(answerMsgId);
    if (!starter) return;
    this.pendingDwarfActionStarters.delete(answerMsgId);
    if (!this.disposed) {
      starter(durationMs);
    }
  }

  private clearPendingSpokenActions(executeRemaining: boolean): void {
    if (this.welcomeFallbackTimer !== null) {
      window.clearTimeout(this.welcomeFallbackTimer);
      this.welcomeFallbackTimer = null;
    }
    this.waitingForWelcomeSpeech = false;
    this.welcomeSpeechMsgId = null;
    this.pendingSpokenActionTimers.forEach((timer) => window.clearTimeout(timer));
    this.pendingSpokenActionTimers.clear();
    this.pendingSpokenPieces.clear();
    this.pendingDwarfActionFallbackTimers.forEach((timer) => window.clearTimeout(timer));
    this.pendingDwarfActionFallbackTimers.clear();
    this.pendingDwarfActionPieces.clear();
    this.activeDwarfReplyTimers.forEach((timer) => window.clearTimeout(timer));
    this.activeDwarfReplyTimers.clear();
    this.activeDwarfReplies.clear();
    this.dwarfMoveBusyUntilMs = 0;
    for (const t of this.pendingPieceSfxTimers) {
      window.clearTimeout(t);
    }
    this.pendingPieceSfxTimers.length = 0;
    if (executeRemaining) {
      const actions = Array.from(this.pendingSpokenActions.values());
      this.pendingSpokenActions.clear();
      for (const act of actions) {
        if (!this.disposed) act();
      }
      const starters = Array.from(this.pendingDwarfActionStarters.values());
      this.pendingDwarfActionStarters.clear();
      for (const start of starters) {
        if (!this.disposed) start(undefined);
      }
    } else {
      this.pendingSpokenActions.clear();
      this.pendingDwarfActionStarters.clear();
    }
  }

  private pushSnowWhiteMessage(
    key: SnowWhiteMessageKey,
    mood: SnowWhiteMood,
    dwarfId?: DwarfId,
    notation?: string
  ): number {
    this.snowWhiteMood = mood;
    const msgId = this.nextStoryMsgId++;
    if (key === 'welcome') {
      this.waitingForWelcomeSpeech = true;
      this.welcomeSpeechMsgId = msgId;
      if (this.welcomeFallbackTimer !== null) {
        window.clearTimeout(this.welcomeFallbackTimer);
      }
      this.welcomeFallbackTimer = window.setTimeout(() => {
        this.welcomeFallbackTimer = null;
        if (this.welcomeSpeechMsgId === msgId) {
          this.waitingForWelcomeSpeech = false;
          this.welcomeSpeechMsgId = null;
        }
      }, 16000);
    }
    const existing = this.storyVariantCounters[key];
    const variantIndex =
      existing !== undefined
        ? existing
        : key === 'welcome'
          ? 0
          : Math.floor(Math.random() * 8);
    this.storyVariantCounters[key] = variantIndex + 1;
    this.snowWhiteMessages.push({
      id: msgId,
      moveNumber: this.gameState.moveHistory.length,
      mood,
      key,
      dwarfId,
      notation,
      snowWhiteSide: this.getSnowWhiteSide(),
      variantIndex,
    });
    if (this.snowWhiteMessages.length > 36) {
      this.snowWhiteMessages.shift();
    }
    return msgId;
  }

  private pickRotatingDwarf(preferred?: DwarfId): DwarfId {
    if (preferred && preferred !== this.lastSpokenDwarf) {
      this.lastSpokenDwarf = preferred;
      return preferred;
    }
    let candidate = this.dwarfVoiceRotation[this.dwarfVoiceCursor % this.dwarfVoiceRotation.length];
    this.dwarfVoiceCursor = (this.dwarfVoiceCursor + 1) % this.dwarfVoiceRotation.length;
    if (candidate === this.lastSpokenDwarf) {
      candidate = this.dwarfVoiceRotation[this.dwarfVoiceCursor % this.dwarfVoiceRotation.length];
      this.dwarfVoiceCursor = (this.dwarfVoiceCursor + 1) % this.dwarfVoiceRotation.length;
    }
    this.lastSpokenDwarf = candidate;
    return candidate;
  }

  private computeCurrentDwarfSituation(): DwarfSituation {
    const s = this.gameState;
    const swSide = this.getSnowWhiteSide();
    const oppSide: Player = OPPONENT[swSide];
    if (s.winner !== null || s.drawReason !== null) return 'endgame';
    if (s.unplaced[swSide] === 0 && s.onBoard[swSide] === 3 && s.rules.allowFlying) {
      return 'endgame';
    }
    if (this.isSnowWhiteDesperate) return 'pressure';
    const swTotal = s.unplaced[swSide] + s.onBoard[swSide];
    const oppTotal = s.unplaced[oppSide] + s.onBoard[oppSide];
    if (swTotal - oppTotal >= 1) return 'advantage';
    if (oppTotal - swTotal >= 1) return 'pressure';
    if (this.lastGardenActive) return 'woodland';
    return 'action';
  }

  private pushDwarfRemark(
    dwarfId: DwarfId,
    situation: DwarfSituation,
    mood: SnowWhiteMood,
    notation?: string,
    recordCooldown = true,
    directionReply = false
  ): number {
    const msgId = this.nextStoryMsgId++;
    if (recordCooldown) {
      this.lastDwarfRemarkMove = this.gameState.moveHistory.length;
    }
    this.lastSpokenDwarf = dwarfId;
    this.snowWhiteMessages.push({
      id: msgId,
      moveNumber: this.gameState.moveHistory.length,
      mood,
      key: 'dwarfRemark',
      speaker: dwarfId,
      dwarfId,
      dwarfSituation: situation,
      notation,
      snowWhiteSide: this.getSnowWhiteSide(),
      variantIndex: DWARF_SITUATION_INDEX[situation],
      directionReply: directionReply || undefined,
    });
    if (this.snowWhiteMessages.length > 36) {
      this.snowWhiteMessages.shift();
    }
    return msgId;
  }

  private triggerDwarfClickRemark(dwarfId: DwarfId): void {
    const situations: DwarfSituation[] = [
      'advantage',
      'action',
      'pressure',
      'giant',
      'woodland',
      'endgame',
    ];
    let sit: DwarfSituation;
    if (this.lastClickedDwarf === dwarfId) {
      this.lastClickedDwarfIdx = (this.lastClickedDwarfIdx + 1) % situations.length;
      sit = situations[this.lastClickedDwarfIdx];
    } else {
      sit = this.computeCurrentDwarfSituation();
      this.lastClickedDwarf = dwarfId;
      this.lastClickedDwarfIdx = DWARF_SITUATION_INDEX[sit];
    }
    const mood: SnowWhiteMood =
      sit === 'advantage' || sit === 'endgame'
        ? 'mill'
        : sit === 'pressure' || sit === 'giant'
          ? 'surprised'
          : sit === 'woodland'
            ? 'welcome'
            : 'placing';
    this.pushDwarfRemark(dwarfId, sit, mood, undefined, false);
    woodAudio.playSelect();
    this.emitSnapshot();
  }

  public setSnowWhiteVoiceActive(active: boolean): void {
    this.swVoiceActive = active;
    if (!active) {
      this.clearPendingSpokenActions(true);
      if (this.aiThinking && this.aiThinkTicksRemaining > 8) {
        this.aiThinkTicksRemaining = 8;
      }
    }
  }

  public notifySnowWhiteSpeechStarted(msgId: number, durationMs?: number): void {
    const safetyMs = Math.max(4000, Math.min(25000, (durationMs ?? 12000) + 4000));
    if (this.pendingSpokenActions.has(msgId)) {
      const existing = this.pendingSpokenActionTimers.get(msgId);
      if (existing !== undefined) {
        window.clearTimeout(existing);
      }
      const timer = window.setTimeout(() => {
        this.pendingSpokenActionTimers.delete(msgId);
        this.runPendingSpokenAction(msgId);
      }, safetyMs);
      this.pendingSpokenActionTimers.set(msgId, timer);

      const waitingPiece = this.pendingSpokenPieces.get(msgId);
      if (waitingPiece) {
        waitingPiece.dwarfCarryUntil = performance.now() + safetyMs + 2000;
      }
    }
    if (this.pendingDwarfActionStarters.has(msgId)) {
      this.runPendingDwarfStarter(msgId, durationMs);
    }
    if (this.activeDwarfReplies.has(msgId)) {
      const existingReplyTimer = this.activeDwarfReplyTimers.get(msgId);
      if (existingReplyTimer !== undefined) {
        window.clearTimeout(existingReplyTimer);
      }
      const replyTimer = window.setTimeout(() => {
        this.activeDwarfReplyTimers.delete(msgId);
        this.activeDwarfReplies.delete(msgId);
      }, safetyMs);
      this.activeDwarfReplyTimers.set(msgId, replyTimer);
    }
    if (this.waitingForWelcomeSpeech && this.welcomeSpeechMsgId === msgId) {
      if (this.welcomeFallbackTimer !== null) {
        window.clearTimeout(this.welcomeFallbackTimer);
      }
      this.welcomeFallbackTimer = window.setTimeout(() => {
        this.welcomeFallbackTimer = null;
        if (this.welcomeSpeechMsgId === msgId) {
          this.waitingForWelcomeSpeech = false;
          this.welcomeSpeechMsgId = null;
        }
      }, safetyMs);
    }
  }

  public notifySnowWhiteSpeechCompleted(msgId: number): void {
    // Release the exact dwarf action ONLY now that Snow White finished speaking this sentence!
    this.runPendingSpokenAction(msgId);
    if (this.pendingDwarfActionStarters.has(msgId)) {
      this.runPendingDwarfStarter(msgId, undefined);
    }
    const replyTimer = this.activeDwarfReplyTimers.get(msgId);
    if (replyTimer !== undefined) {
      window.clearTimeout(replyTimer);
      this.activeDwarfReplyTimers.delete(msgId);
    }
    this.activeDwarfReplies.delete(msgId);
    if (this.waitingForWelcomeSpeech && (this.welcomeSpeechMsgId === msgId || this.welcomeSpeechMsgId === null)) {
      if (this.welcomeFallbackTimer !== null) {
        window.clearTimeout(this.welcomeFallbackTimer);
        this.welcomeFallbackTimer = null;
      }
      this.waitingForWelcomeSpeech = false;
      this.welcomeSpeechMsgId = null;
      if (this.aiThinking && this.aiThinkTicksRemaining > 5) {
        this.aiThinkTicksRemaining = 5;
      }
    }
  }

  public notifySnowWhiteSpeechEnded(): void {
    if (this.welcomeSpeechMsgId !== null) {
      this.notifySnowWhiteSpeechCompleted(this.welcomeSpeechMsgId);
    }
  }

  public setShowCharacters(show: boolean): void {
    this.showCharacters = show;
    this.characterDirector?.setVisible(show);
    this.giantFootDirector?.setAutoFade(!show);
    this.fallingLeavesDirector?.setAutoFade(!show);
    if (!show) {
      this.pendingGrumpyAnger = false;
      this.clearDwarfHover();
      this.characterDirector?.cancelAllTasks();
      this.pieces.forEach((p) => {
        p.dwarfCarryUntil = 0;
      });
      this.syncPiecesImmediate();
    }
    this.requestRender();
    this.emitSnapshot();
  }

  private applyForestAtmosphere(): void {
    const showNature = this.showNatureAnimations;
    this.forestDirector?.setVisible(this.showForest);
    this.bunnyDirector?.setVisible(showNature);
    this.moleDirector?.setVisible(showNature);
    this.fallingLeavesDirector?.setVisible(this.showForest && showNature);
    this.wormBirdDirector?.setVisible(this.showForest && showNature);
    this.cuckooDirector?.setVisible(this.showForest && showNature);
    this.woodpeckerDirector?.setVisible(this.showForest && showNature);
    this.dragonflyDirector?.setVisible(this.showForest && showNature);
    this.antsDirector?.setVisible(this.showForest && showNature);
    if (!this.scene) return;
    if (this.showForest) {
      this.scene.background = this.forestBgColor;
      this.scene.fog = this.forestFog;
    } else {
      this.scene.background = this.voidBgColor;
      this.scene.fog = null;
    }
  }

  public setShowForest(show: boolean): void {
    this.showForest = show;
    this.applyForestAtmosphere();
    this.requestRender();
    this.emitSnapshot();
  }

  public setShowBoardAnimations(show: boolean): void {
    this.showBoardAnimations = show;
    try {
      window.localStorage?.setItem('morris_board_animations', show ? 'true' : 'false');
    } catch {
      // Ignore storage write errors in private/restricted browsers
    }
    this.gardenBoard?.setEnabled(show);
    this.giantFootDirector?.setEnabled(show && this.showNatureAnimations);
    if (!show) {
      this.lastPiecePotBlend = -1;
      this.lastGardenActive = false;
      this.characterDirector?.setGardenActive(false, 'flowers');
    }
    this.requestRender();
    this.emitSnapshot();
  }

  public setShowNatureAnimations(show: boolean): void {
    this.showNatureAnimations = show;
    try {
      window.localStorage?.setItem('morris_nature_animations', show ? 'true' : 'false');
    } catch {
      // Ignore storage write errors in private/restricted browsers
    }
    this.giantFootDirector?.setEnabled(this.showBoardAnimations && show);
    this.applyForestAtmosphere();
    this.requestRender();
    this.emitSnapshot();
  }

  /**
   * Renders an isolated studio portrait PNG of Snow White or any individual dwarf
   * using the EXISTING WebGLRenderer (zero extra WebGL contexts!).
   * Supports crisp alpha transparency via edge-connected flood fill from corners
   * so dark hair, eyes, and boots inside the figurine remain 100% solid opaque.
   */
  public exportCharacterPortraitPng(
    target: 'snow-white' | DwarfId,
    transparent = true
  ): string | null {
    if (!this.renderer || !this.scene || !this.camera || !this.characterDirector) return null;

    const focus = this.characterDirector.getCharacterFocus(target);
    if (!focus) return null;

    const size = this.isMobile ? 768 : 1024;
    const prevWidth = Math.max(this.container.clientWidth, 1);
    const prevHeight = Math.max(this.container.clientHeight, 1);
    const prevPixelRatio = this.renderer.getPixelRatio();
    const prevCamPos = this.camera.position.clone();
    const prevCamQuat = this.camera.quaternion.clone();
    const prevCamAspect = this.camera.aspect;

    // Save visibility of all non-character scene nodes
    const prevBoardVis = this.boardGroup?.visible ?? true;
    const prevCalcVis = this.calcGroup?.visible ?? true;
    const prevCoordsVis = this.coordsGroup?.visible ?? true;
    const prevMillVis = this.millBeamsGroup?.visible ?? true;
    const prevCharVis = this.showCharacters;
    const prevForestVis = this.forestDirector?.isVisible() ?? false;
    const prevBg = this.scene.background;
    const prevFog = this.scene.fog;
    const prevPieceVis = this.pieces.map((p) => p.group.visible);
    const prevHoverVis = this.hoverMarker?.visible ?? false;
    const prevSelVis = this.selectedMarker?.visible ?? false;
    const prevLastVis = this.lastMoveMarkers.map((m) => m.visible);
    const prevTargetVis = this.targetMarkers.map((m) => m.visible);
    const prevCapVis = this.captureMarkers.map((m) => m.visible);
    const prevHintVis = this.hintMarkers.map((m) => m.visible);
    const prevHintBeamVis = this.hintBeamMesh?.visible ?? false;

    try {
      if (this.boardGroup) this.boardGroup.visible = false;
      if (this.calcGroup) this.calcGroup.visible = false;
      if (this.coordsGroup) this.coordsGroup.visible = false;
      if (this.millBeamsGroup) this.millBeamsGroup.visible = false;
      if (this.forestDirector) this.forestDirector.setVisible(false);
      this.bunnyDirector?.setVisible(false);
      this.moleDirector?.setVisible(false);
      this.fallingLeavesDirector?.setVisible(false);
      this.wormBirdDirector?.setVisible(false);
      this.cuckooDirector?.setVisible(false);
      this.woodpeckerDirector?.setVisible(false);
      this.dragonflyDirector?.setVisible(false);
      this.antsDirector?.setVisible(false);
      this.scene.background = this.voidBgColor;
      this.scene.fog = null;
      if (this.hoverMarker) this.hoverMarker.visible = false;
      if (this.selectedMarker) this.selectedMarker.visible = false;
      this.lastMoveMarkers.forEach((m) => (m.visible = false));
      this.targetMarkers.forEach((m) => (m.visible = false));
      this.captureMarkers.forEach((m) => (m.visible = false));
      this.hintMarkers.forEach((m) => (m.visible = false));
      if (this.hintBeamMesh) this.hintBeamMesh.visible = false;
      this.pieces.forEach((p) => (p.group.visible = false));

      this.characterDirector.setVisible(true);
      this.characterDirector.setOnlyCharacterVisible(target);

      this.renderer.setPixelRatio(1);
      this.renderer.setSize(size, size, false);
      this.camera.aspect = 1;
      this.camera.position.copy(focus.position);
      this.camera.lookAt(focus.target);
      this.camera.updateProjectionMatrix();

      this.renderer.render(this.scene, this.camera);

      // Copy WebGL frame onto 2D canvas for optional clean alpha cutout
      const out = document.createElement('canvas');
      out.width = size;
      out.height = size;
      const ctx = out.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(this.renderer.domElement, 0, 0, size, size);

      if (transparent) {
        const img = ctx.getImageData(0, 0, size, size);
        const data = img.data;
        const visited = new Uint8Array(size * size);
        const stack: number[] = [];

        const pushIfBlack = (x: number, y: number) => {
          const idx = y * size + x;
          if (visited[idx]) return;
          const b = idx * 4;
          if (data[b] + data[b + 1] + data[b + 2] <= 24) {
            visited[idx] = 1;
            stack.push(idx);
          }
        };

        // Seed flood fill strictly along outer edges so dark eyes/hair/boots stay opaque!
        for (let x = 0; x < size; x++) {
          pushIfBlack(x, 0);
          pushIfBlack(x, size - 1);
        }
        for (let y = 0; y < size; y++) {
          pushIfBlack(0, y);
          pushIfBlack(size - 1, y);
        }

        while (stack.length > 0) {
          const idx = stack.pop()!;
          data[idx * 4 + 3] = 0;
          const x = idx % size;
          const y = (idx - x) / size;
          if (x > 0) pushIfBlack(x - 1, y);
          if (x < size - 1) pushIfBlack(x + 1, y);
          if (y > 0) pushIfBlack(x, y - 1);
          if (y < size - 1) pushIfBlack(x, y + 1);
        }

        ctx.putImageData(img, 0, 0);
      }

      return out.toDataURL('image/png');
    } catch {
      return null;
    } finally {
      this.characterDirector.setOnlyCharacterVisible(null);
      this.characterDirector.setVisible(prevCharVis);
      this.forestDirector?.setVisible(prevForestVis);
      this.bunnyDirector?.setVisible(this.showNatureAnimations);
      this.moleDirector?.setVisible(this.showNatureAnimations);
      this.fallingLeavesDirector?.setVisible(prevForestVis && this.showNatureAnimations);
      this.wormBirdDirector?.setVisible(prevForestVis && this.showNatureAnimations);
      this.cuckooDirector?.setVisible(prevForestVis && this.showNatureAnimations);
      this.woodpeckerDirector?.setVisible(prevForestVis && this.showNatureAnimations);
      this.dragonflyDirector?.setVisible(prevForestVis && this.showNatureAnimations);
      this.antsDirector?.setVisible(prevForestVis && this.showNatureAnimations);
      this.scene.background = prevBg;
      this.scene.fog = prevFog;
      if (this.boardGroup) this.boardGroup.visible = prevBoardVis;
      if (this.calcGroup) this.calcGroup.visible = prevCalcVis;
      if (this.coordsGroup) this.coordsGroup.visible = prevCoordsVis;
      if (this.millBeamsGroup) this.millBeamsGroup.visible = prevMillVis;
      if (this.hoverMarker) this.hoverMarker.visible = prevHoverVis;
      if (this.selectedMarker) this.selectedMarker.visible = prevSelVis;
      this.lastMoveMarkers.forEach((m, i) => (m.visible = prevLastVis[i]));
      this.targetMarkers.forEach((m, i) => (m.visible = prevTargetVis[i]));
      this.captureMarkers.forEach((m, i) => (m.visible = prevCapVis[i]));
      this.hintMarkers.forEach((m, i) => (m.visible = prevHintVis[i]));
      if (this.hintBeamMesh) this.hintBeamMesh.visible = prevHintBeamVis;
      this.pieces.forEach((p, i) => (p.group.visible = prevPieceVis[i]));

      this.renderer.setPixelRatio(prevPixelRatio);
      this.renderer.setSize(prevWidth, prevHeight, false);
      this.camera.aspect = prevCamAspect;
      this.camera.position.copy(prevCamPos);
      this.camera.quaternion.copy(prevCamQuat);
      this.camera.updateProjectionMatrix();
      this.renderer.render(this.scene, this.camera);
    }
  }

  public requestHint(): void {
    if (this.gameState.winner !== null || this.gameState.drawReason !== null) return;
    if (this.aiThinking) return;
    const { hint, trace } = computeHint(this.gameState);
    this.hint = hint;
    if (trace) this.pushCalcTrace(trace);
    if (this.hint) woodAudio.playSelect();
    this.refreshVisualMarkers();
    this.emitSnapshot();
  }

  public setShowCalcLines(show: boolean): void {
    this.showCalcLines = show;
    if (!show) this.calcPlaying = false;
    this.rebuildCalcGeometry();
    this.emitSnapshot();
  }

  public setShowMoveRank(show: boolean): void {
    this.showMoveRank = show;
    if (!show) this.onRankClick?.(null);
    this.moveRankCacheKey = '';
    this.refreshRankOverlay();
    this.requestRender();
    this.emitSnapshot();
  }

  public setCalcCursorMs(ms: number): void {
    const trace = this.getActiveCalcTrace();
    if (!trace) return;
    this.calcPlaying = false;
    this.calcCursorMs = Math.max(0, Math.min(trace.totalMs, ms));
    this.rebuildCalcGeometry();
    this.emitSnapshot();
  }

  public setCalcSpeed(speed: number): void {
    const clamped = Math.max(CALC_SPEED_MIN, Math.min(CALC_SPEED_MAX, speed));
    if (!Number.isFinite(clamped)) return;
    this.calcSpeed = clamped;
    this.emitSnapshot();
  }

  public setCalcViewMode(mode: CalcViewMode): void {
    if (this.calcViewMode === mode) return;
    this.calcViewMode = mode;
    this.calcPlaying = false;
    this.calcStepAccumSec = 0;
    if (mode === 'all') {
      const trace = this.getActiveCalcTrace();
      if (trace) this.calcCursorMs = trace.totalMs;
    } else if (this.calcSteps.length > 0) {
      this.calcStepIndex = Math.max(0, Math.min(this.calcSteps.length - 1, this.calcStepIndex));
      this.calcCursorMs = this.calcSteps[this.calcStepIndex].timeMs;
    }
    this.rebuildCalcGeometry();
    this.emitSnapshot();
  }

  public setCalcStepIndex(index: number): void {
    if (this.calcSteps.length === 0) return;
    this.calcPlaying = false;
    this.calcStepAccumSec = 0;
    this.calcStepIndex = Math.max(0, Math.min(this.calcSteps.length - 1, index));
    this.calcCursorMs = this.calcSteps[this.calcStepIndex].timeMs;
    this.rebuildCalcGeometry();
    this.emitSnapshot();
  }

  public stepCalc(delta: number): void {
    this.setCalcStepIndex(this.calcStepIndex + delta);
  }

  public toggleCalcReplay(): void {
    const trace = this.getActiveCalcTrace();
    if (!trace) return;
    if (!this.showCalcLines) this.showCalcLines = true;
    if (this.calcPlaying) {
      this.calcPlaying = false;
    } else if (this.calcViewMode === 'step') {
      if (this.calcSteps.length > 0 && this.calcStepIndex >= this.calcSteps.length - 1) {
        this.calcStepIndex = 0;
        this.calcCursorMs = this.calcSteps[0].timeMs;
      }
      this.calcStepAccumSec = 0;
      this.calcPlaying = true;
      this.calcLastEmitTime = performance.now();
    } else {
      if (this.calcCursorMs >= trace.totalMs - 0.05) {
        this.calcCursorMs = 0;
      }
      this.calcPlaying = true;
      this.calcLastEmitTime = performance.now();
    }
    this.rebuildCalcGeometry();
    this.emitSnapshot();
  }

  public selectCalcTrace(index: number): void {
    if (index < 0 || index >= this.calcTraces.length) return;
    this.calcTraceIndex = index;
    this.calcPlaying = false;
    this.calcSteps = this.buildCalcSteps(this.calcTraces[index]);
    this.calcStepIndex = Math.max(0, this.calcSteps.length - 1);
    this.calcStepAccumSec = 0;
    this.calcCursorMs = this.calcTraces[index].totalMs;
    this.rebuildCalcGeometry();
    this.emitSnapshot();
  }

  public setWoodTheme(themeId: WoodThemeId): void {
    this.woodTheme = themeId;
    const theme = WOOD_THEMES[themeId];
    const fieldMap = textureCache.getWoodColorMap(theme.boardField, 3, 1, 1);
    const frameMap = textureCache.getWoodColorMap(theme.boardFrame, 7, 1, 1);

    const isDarkField = theme.boardField === 'walnut';
    const lightPieceMap = isDarkField ? frameMap : fieldMap;
    const darkPieceMap = isDarkField ? fieldMap : frameMap;

    if (this.fieldMat) {
      this.fieldMat.map = fieldMap;
      this.fieldMat.needsUpdate = true;
    }
    if (this.frameAndLineMat) {
      this.frameAndLineMat.map = frameMap;
      this.frameAndLineMat.needsUpdate = true;
    }
    if (this.lightPieceMat) {
      this.lightPieceMat.map = lightPieceMap;
      this.lightPieceMat.needsUpdate = true;
    }
    if (this.darkPieceMat) {
      this.darkPieceMat.map = darkPieceMap;
      this.darkPieceMat.needsUpdate = true;
    }

    this.persistPrefs();
    this.requestRender();
    this.emitSnapshot();
  }

  public setCameraPreset(preset: CameraPresetId): void {
    this.cameraPreset = preset;
    this.idleZoomOutActive = false;
    this.lastUserActivityMs = performance.now();
    this.activeCameraGoal = {
      position: CAMERA_PRESETS[preset].position.clone(),
      target: CAMERA_PRESETS[preset].target.clone(),
    };
    this.emitSnapshot();
    this.requestRender();
  }

  public cycleCameraPreset(): void {
    const order: CameraPresetId[] = ['perspective', 'topdown', 'low', 'side'];
    const idx = order.indexOf(this.cameraPreset);
    this.setCameraPreset(order[(idx + 1) % order.length]);
  }

  public setSoundEnabled(on: boolean): void {
    this.soundEnabled = on;
    woodAudio.setEnabled(on);
    this.persistPrefs();
    this.emitSnapshot();
  }

  public setShowCoordinates(show: boolean): void {
    this.showCoordinates = show;
    if (this.coordsGroup) {
      if (show) {
        this.coordsGroup.visible = true;
        this.coordFileMats.forEach((mat) => {
          mat.opacity = 0.68;
        });
        this.coordRankMats.forEach((mat) => {
          mat.opacity = 0.68;
        });
      }
    }
    this.persistPrefs();
    this.requestRender();
    this.emitSnapshot();
  }

  public setSpokenCoordinates(coords: string[]): void {
    this.spokenCoordFiles.clear();
    this.spokenCoordRanks.clear();
    for (const raw of coords) {
      const m = raw.toLowerCase().match(/([a-g])([1-7])/);
      if (m) {
        this.spokenCoordFiles.add(m[1]);
        this.spokenCoordRanks.add(m[2]);
      }
    }
    if (
      this.coordsGroup &&
      (this.spokenCoordFiles.size > 0 || this.spokenCoordRanks.size > 0)
    ) {
      this.coordsGroup.visible = true;
    }
    this.requestRender();
  }

  private showMoveDirectionCoords(notation: string, arriveMs: number): void {
    this.moveCoordFiles.clear();
    this.moveCoordRanks.clear();
    const matches = notation.toLowerCase().match(/([a-g])([1-7])/g) ?? [];
    for (const coord of matches) {
      this.moveCoordFiles.add(coord[0]);
      this.moveCoordRanks.add(coord[1]);
    }
    if (this.moveCoordFiles.size > 0 || this.moveCoordRanks.size > 0) {
      // Keep coordinates blended in while the dwarf moves the piece + ~1s after arrival
      this.moveCoordUntilMs = Math.max(
        this.moveCoordUntilMs,
        performance.now() + arriveMs + 1000
      );
      if (this.coordsGroup) this.coordsGroup.visible = true;
      this.requestRender();
    }
  }

  public startWithSnowWhiteFirst(): void {
    this.mode = 'pvai';
    this.humanSide = 'dark';
    this.persistPrefs();
    this.newGame();
  }

  public setShowValidTargets(show: boolean): void {
    this.showValidTargets = show;
    this.persistPrefs();
    this.refreshVisualMarkers();
    this.emitSnapshot();
  }

  public setMode(mode: GameMode): void {
    this.mode = mode;
    this.moveRankCacheKey = '';
    this.persistPrefs();
    this.refreshRankOverlay();
    this.scheduleAiIfNeeded();
    this.emitSnapshot();
  }

  public setHumanSide(side: Player): void {
    this.humanSide = side;
    this.moveRankCacheKey = '';
    this.persistPrefs();
    this.refreshRankOverlay();
    this.scheduleAiIfNeeded();
    this.emitSnapshot();
  }

  public setDifficulty(difficulty: Difficulty): void {
    this.difficulty = difficulty;
    this.moveRankCacheKey = '';
    this.persistPrefs();
    this.refreshRankOverlay();
    this.emitSnapshot();
  }

  public setVariant(variant: GameVariant): void {
    this.rules = { ...this.rules, variant };
    this.persistPrefs();
    this.newGame();
  }

  public updateRules(partial: Partial<RuleConfig>): void {
    const variantChanged = partial.variant && partial.variant !== this.rules.variant;
    this.rules = { ...this.rules, ...partial };
    this.gameState = { ...this.gameState, rules: { ...this.rules } };
    this.persistPrefs();
    if (variantChanged) {
      this.newGame();
    } else {
      this.refreshVisualMarkers();
      this.emitSnapshot();
    }
  }

  public resetStats(): void {
    this.stats = {
      winsLight: 0,
      winsDark: 0,
      draws: 0,
      aiWins: 0,
      playerWins: 0,
      currentStreak: 0,
      bestStreak: 0,
      millsFormed: 0,
      doubleMills: 0,
      gamesPlayed: 0,
    };
    saveStats(this.stats);
    this.emitSnapshot();
  }

  public setLanguage(lang: Language): void {
    this.language = lang;
    this.persistPrefs();
    this.emitSnapshot();
  }

  private persistPrefs(): void {
    savePreferences({
      mode: this.mode,
      humanSide: this.humanSide,
      difficulty: this.difficulty,
      woodTheme: this.woodTheme,
      soundEnabled: this.soundEnabled,
      showCoordinates: this.showCoordinates,
      showValidTargets: this.showValidTargets,
      language: this.language,
      rules: this.rules,
    });
  }

  private buildStatusLine(): string {
    const s = this.gameState;
    const t = TRANSLATIONS[this.language];
    if (s.winner !== null) {
      const winnerLabel = getPlayerName(s.winner, this.language);
      return s.winReason === 'less-than-three'
        ? t.winLessThanThree(winnerLabel)
        : t.winNoMoves(winnerLabel);
    }
    if (s.drawReason === 'repetition') return t.drawRepetition;
    if (s.drawReason === 'fifty-move') return t.drawFiftyMove;

    const actor = getPlayerName(s.turn, this.language);
    if (this.aiThinking) return t.thinking(actor);
    if (s.pendingCapture) {
      const isDouble = s.lastMillLines.length >= 2;
      return isDouble ? t.doubleMillCapture(actor) : t.millCapture(actor);
    }

    const phase = getCurrentPhase(s);
    if (phase === 'placing') {
      const canSlide = VARIANT_INFO[s.rules.variant].canMoveDuringPlacing;
      return canSlide ? t.placeOrSlide(actor) : t.placePiece(actor, s.unplaced[s.turn]);
    }
    if (phase === 'flying') {
      return t.flyPiece(actor);
    }
    return this.selectedNode !== null
      ? t.chooseDestination(actor, NODE_LABELS[this.selectedNode])
      : t.selectPiece(actor);
  }

  private emitSnapshot(): void {
    const s = this.gameState;
    if (this.controls) {
      this.controls.enableRotate = false;
      this.controls.enablePan = false;
    }
    const lastRec = s.moveHistory.length > 0 ? s.moveHistory[s.moveHistory.length - 1] : null;
    const activeTrace = this.getActiveCalcTrace();
    const snap: HudSnapshot = {
      board: [...s.board],
      turn: s.turn,
      phase: getCurrentPhase(s),
      turnPhaseLight: getPlayerPhase(s, 'light'),
      turnPhaseDark: getPlayerPhase(s, 'dark'),
      unplacedLight: s.unplaced.light,
      unplacedDark: s.unplaced.dark,
      onBoardLight: s.onBoard.light,
      onBoardDark: s.onBoard.dark,
      capturedByLight: s.capturedCount.light,
      capturedByDark: s.capturedCount.dark,
      pendingCapture: s.pendingCapture,
      winner: s.winner,
      drawReason: s.drawReason,
      winReason: s.winReason,
      selectedNode: this.selectedNode,
      validTargets: this.getVisibleValidTargets(),
      capturableNodes: s.pendingCapture
        ? getCapturableNodes(s.board, s.turn, s.rules)
        : [],
      activeMillLines: getAllActiveMillLines(s.board, s.rules),
      lastMoveNotation: lastRec ? lastRec.notation : null,
      lastMoveIsDoubleMill: lastRec ? lastRec.isDoubleMill : false,
      moveHistory: s.moveHistory,
      canUndo: this.undoStack.length > 0,
      canRedo: this.redoStack.length > 0,
      aiThinking: this.aiThinking,
      hint: this.hint,
      mode: this.mode,
      humanSide: this.humanSide,
      difficulty: this.difficulty,
      woodTheme: this.woodTheme,
      cameraPreset: this.cameraPreset,
      soundEnabled: this.soundEnabled,
      showCoordinates: this.showCoordinates,
      showValidTargets: this.showValidTargets,
      showCalcLines: this.showCalcLines,
      showMoveRank: this.showMoveRank,
      moveRankSummary: this.showMoveRank ? this.moveRankSummary : null,
      showCharacters: this.showCharacters,
      showForest: this.showForest,
      showBoardAnimations: this.showBoardAnimations,
      showNatureAnimations: this.showNatureAnimations,
      snowWhiteMood: this.snowWhiteMood,
      snowWhiteMessages: [...this.snowWhiteMessages],
      calcTraceCount: this.calcTraces.length,
      calcTraceIndex: this.calcTraceIndex,
      calcTrace: activeTrace
        ? {
            id: activeTrace.id,
            moveNumber: activeTrace.moveNumber,
            player: activeTrace.player,
            difficulty: activeTrace.difficulty,
            totalMs: activeTrace.totalMs,
            totalNodes: activeTrace.totalNodes,
            maxDepthReached: activeTrace.maxDepthReached,
            chosenNotation: activeTrace.chosenNotation,
            chosenScore: activeTrace.chosenScore,
            eventCount: activeTrace.events.length,
            timelineBins: activeTrace.timelineBins,
          }
        : null,
      calcCursorMs: this.calcCursorMs,
      calcVisibleCount: this.calcVisibleCount,
      calcPlaying: this.calcPlaying,
      calcSpeed: this.calcSpeed,
      calcViewMode: this.calcViewMode,
      calcStepIndex: this.calcStepIndex,
      calcStepCount: this.calcSteps.length,
      calcStepKinds: this.calcSteps.map((s) => s.kind),
      calcActiveStep:
        this.calcSteps.length > 0 && this.calcStepIndex < this.calcSteps.length
          ? {
              index: this.calcStepIndex,
              kind: this.calcSteps[this.calcStepIndex].kind,
              notation: this.calcSteps[this.calcStepIndex].notation,
              score: Math.round(this.calcSteps[this.calcStepIndex].score),
              depth: this.calcSteps[this.calcStepIndex].depth,
              timeMs: this.calcSteps[this.calcStepIndex].timeMs,
            }
          : null,
      calcCurrentBestNotation: this.calcCurrentBestNotation,
      calcCurrentBestScore: this.calcCurrentBestScore,
      calcEventsForFallback: this.webglError && activeTrace ? activeTrace.events : null,
      calcStepsForFallback: this.webglError && this.calcSteps.length > 0 ? this.calcSteps : null,
      language: this.language,
      rules: { ...this.rules },
      stats: { ...this.stats },
      webglError: this.webglError,
      isMobileProfile: this.isMobile,
      statusLine: this.buildStatusLine(),
      halfMoveClock: s.halfMoveClock,
      positionRepeatMax: getMaxRepetitionCount(s),
      elapsedLightMs: this.elapsedLightMs,
      elapsedDarkMs: this.elapsedDarkMs,
      hasSavedGame: this.savedGameAt !== null,
      savedGameAt: this.savedGameAt,
    };
    this.onSnapshot(snap);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.rafId);
    window.clearInterval(this.simTimerId);

    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    if (this.renderer) {
      const canvas = this.renderer.domElement;
      canvas.removeEventListener('webglcontextlost', this.boundContextLost);
      canvas.removeEventListener('webglcontextrestored', this.boundContextRestored);
      canvas.removeEventListener('pointerdown', this.boundPointerDown);
      canvas.removeEventListener('pointermove', this.boundPointerMove);
      canvas.removeEventListener('pointerup', this.boundPointerUp);
      canvas.removeEventListener('pointerleave', this.boundPointerLeave);
    }

    if (this.controls) this.controls.dispose();

    for (const g of this.geometries) g.dispose();
    this.geometries = [];

    for (const m of this.extraMaterials) m.dispose();
    this.extraMaterials = [];

    this.fieldMat?.dispose();
    this.frameAndLineMat?.dispose();
    this.lightPieceMat?.dispose();
    this.darkPieceMat?.dispose();
    this.rankShadowTex?.dispose();
    this.rankShadowTex = null;

    if (this.millBeamsGroup) {
      while (this.millBeamsGroup.children.length > 0) {
        const child = this.millBeamsGroup.children.pop() as THREE.Mesh;
        child.geometry.dispose();
        (child.material as THREE.Material).dispose();
      }
    }

    for (const tex of this.rankBadgeTexCache.values()) tex.dispose();
    this.rankBadgeTexCache.clear();

    this.clearPendingSpokenActions(false);
    this.characterDirector?.dispose();
    this.characterDirector = null;

    this.forestDirector?.dispose();
    this.forestDirector = null;

    this.bunnyDirector?.dispose();
    this.bunnyDirector = null;
    this.fallingLeavesDirector?.dispose();
    this.fallingLeavesDirector = null;
    this.wormBirdDirector?.dispose();
    this.wormBirdDirector = null;
    this.cuckooDirector?.dispose();
    this.cuckooDirector = null;
    this.woodpeckerDirector?.dispose();
    this.woodpeckerDirector = null;
    this.dragonflyDirector?.dispose();
    this.dragonflyDirector = null;
    this.antsDirector?.dispose();
    this.antsDirector = null;
    this.moleDirector?.dispose();
    this.moleDirector = null;
    this.giantFootDirector?.dispose();
    this.giantFootDirector = null;

    this.gardenBoard?.dispose();
    this.gardenBoard = null;

    textureCache.disposeAll();

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
  }
}
