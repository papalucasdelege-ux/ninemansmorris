import * as THREE from 'three';
import { BOARD_HALF_SIZE, BOARD_OUTER_HALF_SIZE, BOARD_SURFACE_Y, GROUND_Y, NODE_WORLD_POS } from './constants.ts';
import { woodAudio } from './audio.ts';
import { SNOW_WHITE_WALTZ_DURATION_SEC, themeSongs } from './themeSongs.ts';
import { WoodlandForageDirector } from './woodlandForage.ts';
import { GardenToolsDirector } from './gardenTools.ts';
import type { DwarfId, Player, SnowWhiteMood } from './types.ts';

export interface CottageDoorController {
  isAvailable: () => boolean;
  setDoorOpen: (open: number) => void;
  getDoorRoute: () => {
    approachPos: THREE.Vector3;
    thresholdPos: THREE.Vector3;
    insidePos: THREE.Vector3;
    doorFacingY: number;
  };
}

interface ArticulatedRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  hat?: THREE.Group;
  homePos: THREE.Vector3;
  homeRotY: number;
}

type DwarfIdleAct =
  | 'signature'
  | 'watch'
  | 'cough'
  | 'yawn'
  | 'pee'
  | 'tea'
  | 'tool'
  | 'scratch'
  | 'pipe'
  | 'beard'
  | 'sweep'
  | 'settool'
  | 'picktool'
  | 'read'
  | 'pickaxe-strike'
  | 'lantern-inspect'
  | 'pickaxe-lean-rest'
  | 'broom-air-guitar'
  | 'broom-twirl'
  | 'pillow-hug-nap'
  | 'flower-sniff'
  | 'gem-gaze'
  | 'hat-tip'
  | 'cup-toast'
  | 'beard-braid';

type SocialSceneKind = 'highfive' | 'circle-dance' | 'sw-dance' | 'beard-chase' | 'broom-bonk';

type SwIdleAct =
  | 'gentle'
  | 'curtsy'
  | 'wave-clearing'
  | 'conduct-hum'
  | 'peek-shy'
  | 'heart-sigh'
  | 'canopy-stretch'
  | 'admire-board';

interface SocialScene {
  kind: SocialSceneKind;
  dwarfA: DwarfEntity;
  dwarfB: DwarfEntity | null;
  startTime: number;
  duration: number;
  centerX: number;
  centerZ: number;
  sparkDone: boolean;
}

interface DwarfEntity extends ArticulatedRig {
  id: DwarfId;
  index: number;
  idlePhase: number;
  reactionTimer: number;
  reactionKind: 'none' | 'cheer' | 'surprised' | 'applaud' | 'sneeze';
  task: DwarfTask | null;
  taskQueue: DwarfTask[];
  teaCup: THREE.Group;
  teaLiquid: THREE.Mesh;
  leftHandLocal: THREE.Vector3;
  hatHomePos: THREE.Vector3;
  hatHomeRot: THREE.Euler;
  idleAct: DwarfIdleAct;
  idleActStart: number;
  idleActDuration: number;
  idleNextActAt: number;
  stillUntil: number;
  lastIdleAct: DwarfIdleAct;
  coughSoundPlayed: boolean;
  toolGroup: THREE.Group | null;
  toolArm: THREE.Group | null;
  toolHomePos: THREE.Vector3;
  toolHomeRot: THREE.Euler;
  toolGroundPos: THREE.Vector3;
  toolGroundRot: THREE.Euler;
  toolIsDown: boolean;
  toolPickUpAt: number;
  teaPutToolAtStart: boolean;
  teaPickToolAtEnd: boolean;
  pipePutToolAtStart: boolean;
  teaCupEdgePos: THREE.Vector3;
  teaUseCottage: boolean;
  peeUseOuthouse: boolean;
  postMatchDisperseAt: number;
  postMatchActive: boolean;
  postMatchStart: number;
  roamActive: boolean;
  roamInitialized: boolean;
  roamX: number;
  roamZ: number;
  roamTargetX: number;
  roamTargetZ: number;
  roamWaypoints: Array<{ x: number; z: number }>;
  roamWpIdx: number;
  roamWaitUntil: number;
  roamFaceYaw: number;
  roamSpeed: number;
  roamLastCheckX: number;
  roamLastCheckZ: number;
  roamStuckTime: number;
  roamSector: number;
  roamPauseAct: number;
}

interface DwarfTask {
  kind: 'place' | 'push' | 'carry' | 'escort' | 'throw' | 'catch' | 'capture' | 'cleanup' | 'leaf';
  startTime: number;
  duration: number;
  startPos: THREE.Vector3;
  pickPos: THREE.Vector3;
  dropPos: THREE.Vector3;
  pieceObj: THREE.Object3D | null;
  pieceBaseY: number;
  sparkAtLaunchDone?: boolean;
  sparkAtLandDone?: boolean;
  coopSide?: -1 | 1;
  cleanupId?: number;
  cleanupOnProgress?: (id: number, progress: number) => void;
  cleanupSoundStep?: number;
  leafId?: number;
  leafPicked?: boolean;
  leafReleased?: boolean;
  leafOnPickup?: (id: number) => void;
  leafOnCarry?: (id: number, x: number, y: number, z: number, yaw: number) => void;
  leafOnRelease?: (id: number, vx: number, vy: number, vz: number) => void;
}

interface SparkBurst {
  points: THREE.Points;
  geo: THREE.BufferGeometry;
  posArr: Float32Array;
  velArr: Float32Array;
  age: number;
  life: number;
  active: boolean;
}

interface BoardCrackMark {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  life: number;
  baseOpacity: number;
}

const STEAM_COUNT = 36;
type SmokeKind = 'tea' | 'pipe' | 'dust';

interface SteamParticle {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  kind: SmokeKind;
  age: number;
  life: number;
  phase: number;
  driftX: number;
  driftZ: number;
  rotSpeed: number;
  startScale: number;
  endScale: number;
  peakOpacity: number;
  active: boolean;
}

const DANCE_SPARK_COUNT = 32;

interface DanceSpark {
  age: number;
  life: number;
  vx: number;
  vy: number;
  vz: number;
  active: boolean;
}

const DUST_MOTE_COUNT = 96;

interface DustMote {
  age: number;
  life: number;
  vx: number;
  vy: number;
  vz: number;
  active: boolean;
}

const DWARF_ORDER: DwarfId[] = [
  'doc',
  'grumpy',
  'happy',
  'bashful',
  'sleepy',
  'sneezy',
  'dopey',
];

const DWARF_HOMES: Record<DwarfId, [number, number, number]> = {
  doc: [-4.12, 0.24, -5.28],
  grumpy: [-2.96, 0.24, -5.42],
  happy: [-1.88, 0.24, -5.5],
  bashful: [-0.92, 0.24, -5.54],
  sleepy: [1.14, 0.24, -5.54],
  sneezy: [2.26, 0.24, -5.45],
  dopey: [3.38, 0.24, -5.3],
};

// Wide, unobstructed forest clearing & board destinations (non-match free roam covers full board, lower/left/right edges & clearing)
const CLEARING_ROAM_SPOTS: ReadonlyArray<[number, number]> = [
  // Back forest clearing
  [-5.95, -6.55],
  [-4.55, -7.15],
  [-3.25, -6.85],
  [-1.95, -7.3],
  [-0.65, -6.75],
  [0.85, -7.25],
  [2.2, -6.85],
  [3.6, -6.9],
  [5.0, -6.65],
  [6.05, -6.1],
  [-6.25, -5.05],
  [-3.75, -5.95],
  [-2.1, -5.65],
  [2.15, -5.75],
  [3.65, -5.95],
  [5.75, -4.9],
  // Left edge rail & left meadow flank
  [-6.4, -3.55],
  [-5.55, -1.6],
  [-5.45, 0.75],
  [-5.5, 2.95],
  [-4.36, -1.1],
  [-4.36, 2.1],
  // Right edge rail & right meadow flank
  [6.4, -3.55],
  [5.55, -1.6],
  [5.45, 0.75],
  [5.5, 2.95],
  [4.36, -1.1],
  [4.36, 2.1],
  // Board surface (inlaid wood playfield — clear during non-match idle)
  [-2.95, -2.95],
  [0.0, -3.1],
  [2.95, -2.95],
  [-2.4, -0.55],
  [0.0, 0.0],
  [2.45, -0.4],
  [-2.85, 2.25],
  [-0.35, 2.15],
  [2.65, 2.35],
  [0.0, -1.35],
  // Lower border rail & front clearing apron
  [-3.35, 4.36],
  [-1.15, 4.36],
  [1.25, 4.36],
  [3.35, 4.36],
  [-4.2, 5.25],
  [-1.95, 5.45],
  [0.15, 5.35],
  [2.25, 5.45],
  [4.35, 5.15],
];

const DWARF_ROAM_SPEED: Record<DwarfId, number> = {
  doc: 0.68,
  grumpy: 0.78,
  happy: 0.88,
  bashful: 0.72,
  sleepy: 0.56,
  sneezy: 0.76,
  dopey: 0.92,
};

const DWARF_COUGH_PITCH: Record<DwarfId, number> = {
  doc: 0.92,
  grumpy: 0.78,
  happy: 1.06,
  bashful: 1.18,
  sleepy: 0.85,
  sneezy: 1.24,
  dopey: 1.14,
};

// Reusable math temporaries (zero allocation inside render loop)
const _pos = new THREE.Vector3();
const _target = new THREE.Vector3();
const _cupRimWorld = new THREE.Vector3();
const _handWorld = new THREE.Vector3();
const _mouthWorld = new THREE.Vector3();
const _groundCupWorld = new THREE.Vector3();
const _pipeBowlWorld = new THREE.Vector3();
const _armWorldQuat = new THREE.Quaternion();
const _headWorldQuat = new THREE.Quaternion();
const _hatHeldQuat = new THREE.Quaternion();
const _hatHomeQuat = new THREE.Quaternion();
const _hatTargetLocalQuat = new THREE.Quaternion();
const _hatGripEuler = new THREE.Euler(Math.PI * 0.48 + 0.14, 0, 0.42);
const _hatGripLocalQuat = new THREE.Quaternion().setFromEuler(_hatGripEuler);
const _hatGripOffset = new THREE.Vector3();
const _hatHeldWorldPos = new THREE.Vector3();
const _hatTargetLocalPos = new THREE.Vector3();
const _cupDrinkEuler = new THREE.Euler();
const _cupDrinkQuat = new THREE.Quaternion();
const _cupLipLocal = new THREE.Vector3(0, 0.057, -0.068);
const _cupLipWorldOffset = new THREE.Vector3();
const _cupCenterDrink = new THREE.Vector3();

// Exact per-dwarf mouth/lip anchor in d.head local space for accurate tea & pipe placement
const DWARF_MOUTH_LOCAL: Record<DwarfId, THREE.Vector3> = {
  doc: new THREE.Vector3(0, 0.088, 0.205),
  grumpy: new THREE.Vector3(0, 0.082, 0.228),
  happy: new THREE.Vector3(0, 0.09, 0.222),
  bashful: new THREE.Vector3(0, 0.08, 0.192),
  sleepy: new THREE.Vector3(0, 0.078, 0.202),
  sneezy: new THREE.Vector3(0, 0.084, 0.212),
  dopey: new THREE.Vector3(0, 0.095, 0.198),
};

const _armTargetLocal = new THREE.Vector3();
const _armVecLocal = new THREE.Vector3();
const _armDirTarget = new THREE.Vector3();
const _armDirRest = new THREE.Vector3();
const _armAimQuat = new THREE.Quaternion();
const _clasp1 = new THREE.Vector3();
const _clasp2 = new THREE.Vector3();
const _swHandLeftLocal = new THREE.Vector3(-0.07, -0.41, 0.05);
const _swHandRightLocal = new THREE.Vector3(0.07, -0.41, 0.05);
const _dRightHandLocalFallback = new THREE.Vector3(0.068, -0.23, 0.055);
const _beardTargetLocal = new THREE.Vector3();
const _beardTargetWorld = new THREE.Vector3();
const _beardHandLocal = new THREE.Vector3();
const _broomTipWorld = new THREE.Vector3();
const _toolGroundBox = new THREE.Box3();

// Exact outer-beard surface coordinates in d.head local space (zero clipping; Dopey excluded as beardless)
const DWARF_BEARD_LOCAL: Partial<Record<DwarfId, THREE.Vector3>> = {
  doc: new THREE.Vector3(-0.055, 0.03, 0.312),
  grumpy: new THREE.Vector3(-0.045, 0.02, 0.44),
  happy: new THREE.Vector3(0.04, 0.03, 0.35),
  bashful: new THREE.Vector3(0.035, 0.015, 0.335),
  sleepy: new THREE.Vector3(0.035, -0.02, 0.395),
  sneezy: new THREE.Vector3(-0.04, 0.045, 0.358),
};

// Free arm for beard scratching so primary handheld props stay clear (Dopey excluded)
const DWARF_BEARD_ARM: Partial<Record<DwarfId, 'left' | 'right'>> = {
  doc: 'left',
  grumpy: 'left',
  happy: 'right',
  bashful: 'right',
  sleepy: 'right',
  sneezy: 'left',
};

// Back wooden outer rail coordinates (board surface y = 0.36, rail top y = 0.41, width = 0.288 centered at z = -4.356)
const BOARD_EDGE_RAIL_Z = -4.356;
const BOARD_EDGE_RAIL_TOP_Y = 0.412;
const BOARD_EDGE_STAND_Z = -4.96;

// Clean resting orientation when a dwarf sets his tool down on the wooden back edge of the board
const DWARF_TOOL_GROUND_ROT: Partial<Record<DwarfId, [number, number, number]>> = {
  doc: [0, 0.25, 0], // lantern stands upright on flat brass base
  grumpy: [Math.PI * 0.5 - 0.62, Math.PI * 0.5 - 0.14, 0], // pickaxe lies lengthwise along the rail
  bashful: [Math.PI * 0.5 - 0.45, -Math.PI * 0.4, 0], // daisy wildflower rests gently along the rail
  sleepy: [Math.PI * 0.5, 0.08, 0], // pillow rests flat inside the rail width
  sneezy: [Math.PI * 0.5, Math.PI * 0.5, 0], // hay broom lies horizontally along the rail
  dopey: [0.35, 0.52, 0.24], // glowing crystal sits neatly on its facet
};

const DWARF_TOOL_GROUND_ORDER: Partial<Record<DwarfId, THREE.EulerOrder>> = {
  grumpy: 'YXZ',
  bashful: 'YXZ',
  sneezy: 'YXZ',
};

/**
 * Pure imperative Three.js director for a graceful legless Snow White
 * (no wings, no halo) and seven individually sculpted, legless hovering Dwarfs.
 */
export class CharacterDirector {
  private readonly group = new THREE.Group();
  private readonly isMobile: boolean;
  private readonly enableShadows: boolean;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private snowWhite: ArticulatedRig | null = null;
  private swBlinkLidL: THREE.Mesh | null = null;
  private swBlinkLidR: THREE.Mesh | null = null;
  private swIrisTex: THREE.CanvasTexture | null = null;
  private swBlushTex: THREE.CanvasTexture | null = null;
  private dwarfs: DwarfEntity[] = [];
  private sparks: SparkBurst[] = [];

  private dwarfRotationCursor = 0;
  private slideStyleCursor = 0;
  private gameEndState: 'none' | 'win' | 'lose' | 'draw' = 'none';
  private applauseStartTime = 0;
  private snowWhiteReaction: SnowWhiteMood = 'welcome';
  private snowWhiteReactionTimer = 0;
  private lookTarget = new THREE.Vector3(0, BOARD_SURFACE_Y, 0);
  private bootDangerTimer = 0;
  private swFleeActive = false;
  private swFleeX = 0;
  private swFleeZ = 0;
  private dwarfFleeMap = new Map<DwarfId, { x: number; z: number }>();
  private visible = true;
  private static readonly PEE_COOLDOWN_MS = 180_000;
  private peeOccupiedBy: DwarfId | null = null;
  private peeNextAllowedAtMs = performance.now() + CharacterDirector.PEE_COOLDOWN_MS;
  private teaOccupiedBy: DwarfId | null = null;
  private cottageController: CottageDoorController | null = null;
  private outhouseController: CottageDoorController | null = null;
  private lastAnimTime = 0;
  private scratchCursor = 0;
  private snowWhiteDancing = false;
  private snowWhiteDanceStart = 0;
  private snowWhiteDanceDuration = 6.5;
  private snowWhiteDanceStyle: 0 | 1 = 0;
  private snowWhiteNextDanceAt = 6.5;
  private boardDanceActive = false;
  private boardDanceStart = 0;
  private readonly boardDanceMatchDuration = 10.0;
  private boardDanceDuration = 10.0;
  private boardDanceFullSong = false;
  private boardDanceSongOffsetSec = 0;
  private boardDanceHeadYTarget: number | null = null;
  private boardDancePartners: DwarfId[] = [];
  private boardDanceSwTargetX = 0;
  private boardDanceSwTargetZ = 0;
  private boardDanceEnv = 0;
  private boardDanceHopArc = 0;
  private nextBoardDanceAt = 32 + Math.random() * 18;
  private desperate = false;
  private socialScene: SocialScene | null = null;
  private nextSocialSceneAt = 24.0;
  private socialKindCursor = 0;
  private socialPairCursor = 0;
  private chaseDustCooldown = 0;

  private sparkMat: THREE.PointsMaterial;
  private watchStrapMat: THREE.Material;
  private watchBrassMat: THREE.Material;
  private watchFaceMat: THREE.Material;
  private cupPorcelainMat: THREE.Material;
  private teaLiquidMat: THREE.Material;

  // World-space volumetric swirling smoke/steam billboard pool for tea cup, Doc's pipe & broom dust
  private steamParticles: SteamParticle[] = [];
  private steamSpawnCooldown = 0;

  // Delicate small golden sparkles orbiting dancers
  private danceSparkPoints: THREE.Points | null = null;
  private danceSparkGeo: THREE.BufferGeometry | null = null;
  private danceSparkPosArr: Float32Array = new Float32Array(DANCE_SPARK_COUNT * 3);
  private danceSparks: DanceSpark[] = [];
  private danceSparkCooldown = 0;

  // Tiny warm orange-amber fire sparks when Doc lights his pipe bowl
  private pipeSparkPoints: THREE.Points | null = null;
  private pipeSparkGeo: THREE.BufferGeometry | null = null;
  private pipeSparkMat: THREE.PointsMaterial | null = null;
  private pipeSparkPosArr: Float32Array = new Float32Array(12 * 3);
  private pipeSparkVelArr: Float32Array = new Float32Array(12 * 3);
  private pipeSparkAge = 99;
  private pipeSparkLife = 0.48;

  // Doc's carved briar pipe, ember glow & tiny matchstick flame
  private pipeGroup: THREE.Group | null = null;
  private pipeEmberMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial | null = null;
  private pipeEmberMesh: THREE.Mesh | null = null;
  private pipeFlameMesh: THREE.Mesh | null = null;
  private pipeSparkDone = false;
  private pipeSmokeCooldown = 0;

  // Occupied board pieces for collision-free sweeping/raking & Sneezy's movable broom/rake wrapper
  private occupiedNodes: Array<{ x: number; z: number }> = [];
  private sneezyBroomGroup: THREE.Group | null = null;
  private sneezyBroomVisual: THREE.Group | null = null;
  private sneezyRakeVisual: THREE.Group | null = null;
  private sneezyBroomBristles: THREE.Mesh | null = null;
  private sneezyRakeHeadTip: THREE.Object3D | null = null;
  private gardenActive = false;
  private gardenMode: 'flowers' | 'pond' | 'veggies' | 'trunks' = 'flowers';
  private gardenWorkQueued = false;
  private sweepDustCooldown = 0;
  private sweepMoteCooldown = 0;
  private dustMotePoints: THREE.Points | null = null;
  private dustMoteGeo: THREE.BufferGeometry | null = null;
  private dustMotePosArr: Float32Array = new Float32Array(DUST_MOTE_COUNT * 3);
  private dustMotes: DustMote[] = [];
  private sweepSafeX = 3.35;
  private sweepSafeZ = -3.35;
  private sweepSafeY = BOARD_SURFACE_Y + 0.06;
  private sweepStarted = false;
  private sweepScrubbingSpot = false;
  private sweepSpots: Array<{ x: number; z: number }> = [];
  private sweepLastStrokeSign = 0;
  private sweepAudioCooldown = 0;

  // Cozy 3-minute seated reading props (carved oak stump seat + leather-bound storybook w/ turning page)
  private readerOccupiedBy: DwarfId | null = null;
  private initialReadDone = false;
  private readingStoolGroup: THREE.Group | null = null;
  private readingBookGroup: THREE.Group | null = null;
  private readingLeftWing: THREE.Group | null = null;
  private readingRightWing: THREE.Group | null = null;
  private readingPagePivot: THREE.Group | null = null;
  private bookOnBoardEdge = false;
  private bookPickedFromEdge = false;
  private bookRestPos = new THREE.Vector3(-3.3, BOARD_EDGE_RAIL_TOP_Y, BOARD_EDGE_RAIL_Z);
  private pipeEdgePos = new THREE.Vector3(-3.6, BOARD_EDGE_RAIL_TOP_Y, BOARD_EDGE_RAIL_Z);

  // Grumpy pickaxe strike impact marks & cracks (fade away after 60 seconds)
  private crackGroup = new THREE.Group();
  private crackGeo: THREE.PlaneGeometry | null = null;
  private crackTex: THREE.CanvasTexture | null = null;
  private boardCracks: BoardCrackMark[] = [];
  private pickaxeTargetX = 0;
  private pickaxeTargetZ = 0;
  private pickaxeStrikeDone = false;
  public onPickaxeStrike: (() => void) | null = null;
  public onPieceHopLand: ((player: Player, slotIndex: number) => void) | null = null;
  private forageDirector: WoodlandForageDirector;
  private gardenToolsDirector: GardenToolsDirector;
  private waitingForFirstMove = true;

  // Non-match playful routine: one dwarf hops across all 9 resting side game pieces (0..8)
  private pieceHopDwarfId: DwarfId | null = null;
  private pieceHopPlayer: Player = 'light';
  private pieceHopPhase: 'idle' | 'approach' | 'jump' | 'land' | 'exit' = 'idle';
  private pieceHopIndex = 0;
  private pieceHopPhaseStart = 0;
  private pieceHopPhaseDur = 0.5;
  private pieceHopFromX = 0;
  private pieceHopFromY = 0.24;
  private pieceHopFromZ = 0;
  private pieceHopToX = 0;
  private pieceHopToY = 0.24;
  private pieceHopToZ = 0;
  private pieceHopNextAt = 2.2;
  private pieceHopCursor = 0;
  private swCottagePhase:
    | 'idle'
    | 'walk-to-door'
    | 'open-door'
    | 'enter'
    | 'inside'
    | 'exit-open'
    | 'exit'
    | 'close-door'
    | 'walk-home' = 'idle';
  private swCottagePhaseStart = 0;
  private swNextCottageAt = 9.0;
  private swCottageStartX = 0.1;
  private swCottageStartZ = -5.88;
  private swStrollTargetX = 0.1;
  private swStrollTargetZ = -5.88;
  private swStrollNextAt = 3.5;
  private swIdleAct: SwIdleAct = 'gentle';
  private swIdleActStart = 0;
  private swIdleActDuration = 4.2;
  private swIdleNextAt = 2.6;

  // Handcrafted wooden rocking chair beside the left side upper edge of the board (visible from startup)
  private rockingChairBase: THREE.Group | null = null;
  private rockingChairPivot: THREE.Group | null = null;
  private rockingChairSeatAnchor = new THREE.Object3D();
  private readonly rockingChairX = -5.18;
  private readonly rockingChairZ = -4.25;
  private readonly rockingChairYaw = 0.72; // angled gracefully toward board & camera
  private readonly rockerRadius = 0.62;
  private postMatchDispersed = false;
  private docRockingActive = false;
  private docRockingSeated = false;
  private docRockingToolHidden = false;
  private docRockingAngle = 0;
  private docPreMatchChairNextAt = 16.0;
  private docPreMatchChairUntil = 0;

  // Handcrafted wooden garden bench parallel to the upper edge of the boardgame (visible from startup)
  private gardenBenchGroup: THREE.Group | null = null;
  private readonly gardenBenchX = 0.0;
  private readonly gardenBenchZ = -7.95;
  private readonly benchSeatLeftX = -0.46;
  private readonly benchSeatRightX = 0.46;
  private readonly benchSeatY = GROUND_Y + 0.42;
  private benchPhase: 'idle' | 'sw-walk-to' | 'seated' | 'sw-stand-up' = 'idle';
  private benchPhaseStart = 0;
  private benchStayDur = 15.0;
  private benchNextAt = 9.5;
  private benchSwStartX = 0.1;
  private benchSwStartZ = -5.88;
  private benchSwAlone = false;
  private benchCompanionId: DwarfId | null = null;
  private benchCompanionPhase: 'none' | 'walk-to' | 'seated' | 'stand-up' = 'none';
  private benchCompanionStart = 0;
  private benchCompanionToolHidden = false;

  constructor(scene: THREE.Scene, isMobile: boolean, enableShadows: boolean) {
    this.isMobile = isMobile;
    this.enableShadows = enableShadows;

    this.sparkMat = new THREE.PointsMaterial({
      size: isMobile ? 0.12 : 0.16,
      sizeAttenuation: true,
      color: 0xffe494,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.materials.push(this.sparkMat);

    this.watchStrapMat = this.mat(0x2d2118, 0.88);
    this.watchBrassMat = this.mat(0xd7ae58, 0.42);
    this.watchFaceMat = this.mat(0xf7f1e1, 0.55);
    this.cupPorcelainMat = this.mat(0xf7f1e6, 0.48);
    this.teaLiquidMat = this.mat(0x8c4e1c, 0.35);

    this.buildAngelicSnowWhite();
    this.buildIndividualDwarfs();
    this.buildDocPipe();
    this.buildRockingChair();
    this.buildGardenBench();
    this.buildReadingProps();
    this.buildSparkPool();
    this.buildDanceSparkPool();
    this.buildPipeSparkPool();
    this.buildDustMotePool();
    this.buildSteamPool();
    this.buildCrackResources();
    this.forageDirector = new WoodlandForageDirector(
      this.group,
      this.dwarfs,
      isMobile,
      enableShadows
    );
    this.gardenToolsDirector = new GardenToolsDirector(
      this.group,
      this.dwarfs,
      isMobile,
      enableShadows
    );

    scene.add(this.group);
  }

  private mat(
    color: number,
    roughness = 0.84,
    options?: { transparent?: boolean; opacity?: number; emissive?: number; emissiveIntensity?: number; side?: THREE.Side }
  ): THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial {
    const common = {
      color,
      roughness,
      metalness: 0.0,
      transparent: options?.transparent ?? false,
      opacity: options?.opacity ?? 1.0,
      emissive: options?.emissive ?? 0x000000,
      emissiveIntensity: options?.emissiveIntensity ?? 0,
      side: options?.side ?? THREE.FrontSide,
    };
    const m = this.isMobile
      ? new THREE.MeshStandardMaterial(common)
      : new THREE.MeshPhysicalMaterial({
          ...common,
          clearcoat: 0.0,
          sheen: 0.0,
          reflectivity: 0.08,
        });
    this.materials.push(m);
    return m;
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private addShadow(mesh: THREE.Mesh): THREE.Mesh {
    if (this.enableShadows) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    return mesh;
  }

  private createTaperedCurveTube(
    curve: THREE.CatmullRomCurve3,
    tubularSegs: number,
    radialSegs: number,
    radiusAt: (u: number) => number,
    scaleZ = 1
  ): THREE.BufferGeometry {
    const geo = new THREE.TubeGeometry(curve, tubularSegs, 1, radialSegs, false);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const center = new THREE.Vector3();
    const vert = new THREE.Vector3();
    const stride = radialSegs + 1;
    for (let i = 0; i <= tubularSegs; i++) {
      const u = i / tubularSegs;
      curve.getPointAt(u, center);
      const r = Math.max(0.0005, radiusAt(u));
      for (let j = 0; j <= radialSegs; j++) {
        const idx = i * stride + j;
        vert.fromBufferAttribute(pos, idx).sub(center);
        vert.multiplyScalar(r);
        vert.z *= scaleZ;
        vert.add(center);
        pos.setXYZ(idx, vert.x, vert.y, vert.z);
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return this.trackGeo(geo);
  }

  private getPrincessIrisTexture(): THREE.CanvasTexture {
    if (this.swIrisTex) return this.swIrisTex;
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const cx = size * 0.5;
      const cy = size * 0.5;
      const outerR = size * 0.48;

      // Soft warm espresso-to-amber iris base gradient
      const bg = ctx.createRadialGradient(cx, cy + 8, outerR * 0.14, cx, cy, outerR);
      bg.addColorStop(0.0, '#120a07');
      bg.addColorStop(0.32, '#4a2a16');
      bg.addColorStop(0.68, '#7c4e2c');
      bg.addColorStop(0.86, '#3a2012');
      bg.addColorStop(1.0, '#1a0e09');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.fill();

      // Delicate radial iris silk fibers for luminous life
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(218, 168, 112, 0.28)' : 'rgba(42, 22, 12, 0.34)';
        ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.3;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * outerR * 0.35, cy + Math.sin(a) * outerR * 0.35);
        ctx.lineTo(cx + Math.cos(a) * outerR * 0.88, cy + Math.sin(a) * outerR * 0.88);
        ctx.stroke();
      }

      // Velvet deep pupil
      ctx.fillStyle = '#0c0807';
      ctx.beginPath();
      ctx.arc(cx, cy, outerR * 0.44, 0, Math.PI * 2);
      ctx.fill();

      // Subtle upper eyelid ambient shadow arc
      const lidShadow = ctx.createLinearGradient(0, cy - outerR, 0, cy + outerR * 0.15);
      lidShadow.addColorStop(0, 'rgba(18, 10, 12, 0.56)');
      lidShadow.addColorStop(1, 'rgba(18, 10, 12, 0)');
      ctx.fillStyle = lidShadow;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.fill();

      // Animated-film primary crescent catchlight + delicate lower bounce sparkle
      ctx.fillStyle = 'rgba(255, 252, 246, 0.96)';
      ctx.beginPath();
      ctx.ellipse(cx + outerR * 0.28, cy - outerR * 0.26, outerR * 0.17, outerR * 0.21, 0.32, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 244, 228, 0.72)';
      ctx.beginPath();
      ctx.arc(cx - outerR * 0.25, cy + outerR * 0.28, outerR * 0.085, 0, Math.PI * 2);
      ctx.fill();

      // Warm golden inner bottom iris glow crescent
      ctx.fillStyle = 'rgba(232, 174, 96, 0.22)';
      ctx.beginPath();
      ctx.arc(cx, cy + outerR * 0.16, outerR * 0.56, Math.PI * 0.18, Math.PI * 0.82);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);
    this.swIrisTex = tex;
    return tex;
  }

  private getSoftBlushTexture(): THREE.CanvasTexture {
    if (this.swBlushTex) return this.swBlushTex;
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const cx = size * 0.5;
      const g = ctx.createRadialGradient(cx, cx, 4, cx, cx, cx);
      g.addColorStop(0.0, 'rgba(230, 122, 128, 0.44)');
      g.addColorStop(0.55, 'rgba(230, 128, 130, 0.18)');
      g.addColorStop(1.0, 'rgba(230, 128, 130, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);
    this.swBlushTex = tex;
    return tex;
  }

  // ---- SNOW WHITE (legless, ethereal floating gown, sculpted video-ready princess face, no wings/halo) ----

  private buildAngelicSnowWhite(): void {
    const root = new THREE.Group();
    const homePos = new THREE.Vector3(0.1, 0.34, -5.88);
    root.position.copy(homePos);

    const body = new THREE.Group();
    root.add(body);

    const skinMat = this.mat(0xf8e2cf, 0.74);
    const gownIvoryMat = this.mat(0xf3ebd9, 0.82);
    const gownGoldMat = this.mat(0xd7b362, 0.78);
    const bodiceNavyMat = this.mat(0x213561, 0.84);
    const crimsonMat = this.mat(0x9e2932, 0.8);
    const laceMat = this.mat(0xf7f2e8, 0.86, { side: THREE.DoubleSide });
    const hairMat = this.mat(0x161519, 0.78);
    const eyeMat = this.mat(0x191311, 0.4);
    const cheekMat = this.mat(0xe69894, 0.88);
    const lipMat = this.mat(0xb84045, 0.75);

    const segs = this.isMobile ? 20 : 32;

    // 1) Graceful tapering floating bell-skirt (NO legs, NO shoes — ends in sculpted teardrop point!)
    const gownPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.22, 0.06),
      new THREE.Vector2(0.42, 0.22),
      new THREE.Vector2(0.55, 0.42),
      new THREE.Vector2(0.52, 0.62),
      new THREE.Vector2(0.36, 0.86),
      new THREE.Vector2(0.21, 1.06),
      new THREE.Vector2(0.0, 1.06),
    ];
    const gownGeo = this.trackGeo(new THREE.LatheGeometry(gownPts, segs));
    const gown = this.addShadow(new THREE.Mesh(gownGeo, gownGoldMat));
    body.add(gown);

    // 2) Flowing gossamer outer drape veil strictly outside the golden bell-skirt
    const veilPts = [
      new THREE.Vector2(0.16, 0.03),
      new THREE.Vector2(0.29, 0.09),
      new THREE.Vector2(0.49, 0.24),
      new THREE.Vector2(0.62, 0.44),
      new THREE.Vector2(0.59, 0.64),
      new THREE.Vector2(0.43, 0.87),
      new THREE.Vector2(0.245, 1.05),
    ];
    const veilGeo = this.trackGeo(
      new THREE.LatheGeometry(veilPts, segs, Math.PI * 0.15, Math.PI * 1.7)
    );
    const veilMat = this.mat(0xf7efe0, 0.78, {
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
    });
    const veil = new THREE.Mesh(veilGeo, veilMat);
    veil.rotation.y = Math.PI;
    body.add(veil);

    // Golden sash ribbon cinching the high angelic waist + sculpted oval brooch clasp
    const sashGeo = this.trackGeo(new THREE.TorusGeometry(0.225, 0.028, 10, segs));
    const sash = new THREE.Mesh(sashGeo, gownIvoryMat);
    sash.rotation.x = Math.PI / 2;
    sash.position.y = 1.05;
    body.add(sash);

    const brooch = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.036, 10, 8)), gownGoldMat);
    brooch.scale.set(1.2, 0.9, 0.52);
    brooch.position.set(0, 1.05, 0.242);
    body.add(brooch);

    // Subtle delicate scalloped hem ring encircling the golden skirt flare
    const hemTrim = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.422, 0.016, 8, segs)),
      gownIvoryMat
    );
    hemTrim.rotation.x = Math.PI / 2;
    hemTrim.position.y = 0.22;
    body.add(hemTrim);

    // 3) Slender sculpted royal-navy bodice
    const bodicePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.215, 0.0),
      new THREE.Vector2(0.25, 0.24),
      new THREE.Vector2(0.195, 0.42),
      new THREE.Vector2(0.0, 0.42),
    ];
    const bodiceGeo = this.trackGeo(new THREE.LatheGeometry(bodicePts, segs));
    const bodice = this.addShadow(new THREE.Mesh(bodiceGeo, bodiceNavyMat));
    bodice.position.y = 1.04;
    body.add(bodice);

    // Delicate V-trim sitting cleanly on the front bodice surface + crimson center jewel
    const trimGeo = this.trackGeo(new THREE.BoxGeometry(0.032, 0.34, 0.022));
    const trimL = new THREE.Mesh(trimGeo, gownGoldMat);
    trimL.position.set(-0.068, 1.24, 0.236);
    trimL.rotation.set(-0.08, 0, 0.28);
    const trimR = trimL.clone();
    trimR.position.x = 0.068;
    trimR.rotation.set(-0.08, 0, -0.28);
    const neckJewel = new THREE.Mesh(this.trackGeo(new THREE.OctahedronGeometry(0.026, 0)), crimsonMat);
    neckJewel.scale.set(0.85, 1.25, 0.55);
    neckJewel.position.set(0, 1.32, 0.238);
    body.add(trimL, trimR, neckJewel);

    // 4) Sculpted scalloped collar framing neck & shoulders
    const collarGeo = this.trackGeo(
      new THREE.CylinderGeometry(0.29, 0.16, 0.19, segs, 1, true, Math.PI * 0.45, Math.PI * 1.1)
    );
    const collar = new THREE.Mesh(collarGeo, laceMat);
    collar.position.set(0, 1.48, -0.02);
    collar.rotation.y = Math.PI;
    body.add(collar);

    // 6) Slender graceful arms with puffed shoulders and flowing flared bell-cuffs
    const makeAngelArm = (side: -1 | 1): THREE.Group => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.25, 1.38, 0);

      const puffGeo = this.trackGeo(new THREE.SphereGeometry(0.105, 14, 12));
      const puff = this.addShadow(new THREE.Mesh(puffGeo, bodiceNavyMat));
      pivot.add(puff);

      const slashGeo = this.trackGeo(new THREE.SphereGeometry(0.044, 8, 8));
      const slashFront = new THREE.Mesh(slashGeo, crimsonMat);
      slashFront.scale.set(0.75, 1.28, 0.6);
      slashFront.position.set(side * 0.038, 0.015, 0.078);
      const slashSide = new THREE.Mesh(slashGeo, crimsonMat);
      slashSide.scale.set(0.6, 1.22, 0.72);
      slashSide.position.set(side * 0.088, 0.015, 0.015);
      const puffBand = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.056, 0.01, 6, 14)), gownGoldMat);
      puffBand.rotation.x = Math.PI / 2;
      puffBand.position.set(side * 0.025, -0.065, 0.028);
      pivot.add(slashFront, slashSide, puffBand);

      // Delicate tapering forearm with flared bell-cuff oriented directly downward
      const sleevePts = [
        new THREE.Vector2(0.09, -0.34),
        new THREE.Vector2(0.058, -0.16),
        new THREE.Vector2(0.042, 0.0),
      ];
      const cuffGeo = this.trackGeo(new THREE.LatheGeometry(sleevePts, 14));
      const cuff = new THREE.Mesh(cuffGeo, laceMat);
      cuff.position.set(side * 0.025, -0.06, 0.03);
      cuff.rotation.z = side * 0.16;
      pivot.add(cuff);

      const handGeo = this.trackGeo(new THREE.SphereGeometry(0.046, 10, 8));
      const hand = new THREE.Mesh(handGeo, skinMat);
      hand.scale.set(0.9, 1.15, 0.78);
      hand.position.set(side * 0.07, -0.41, 0.05);
      pivot.add(hand);

      return pivot;
    };

    const leftArm = makeAngelArm(-1);
    const rightArm = makeAngelArm(1);
    body.add(leftArm, rightArm);

    // 7) Video-ready sculpted princess head, graceful swan neck, multi-layer eyes, Cupid's bow lips, raven waves & pleated bow
    const head = new THREE.Group();
    head.position.set(0, 1.48, 0);
    body.add(head);

    const neck = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.055, 0.072, 0.15, 16)),
      skinMat
    );
    neck.position.set(0, 0.036, -0.004);
    head.add(neck);

    // High-resolution anatomically sculpted heart-shaped princess skull (recessed sockets, soft cheekbones, tapered chin, slender temples)
    const headSegW = this.isMobile ? 28 : 48;
    const headSegH = this.isMobile ? 22 : 36;
    const headGeo = this.trackGeo(new THREE.SphereGeometry(0.215, headSegW, headSegH));
    {
      const pos = headGeo.attributes.position as THREE.BufferAttribute;
      const smooth = (edge0: number, edge1: number, x: number) => {
        const k = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
        return k * k * (3 - 2 * k);
      };
      for (let i = 0; i < pos.count; i++) {
        let vx = pos.getX(i);
        let vy = pos.getY(i);
        let vz = pos.getZ(i);
        const nx = vx / 0.215;
        const ny = vy / 0.215;
        const nz = vz / 0.215;

        // Youthful, soft heart-oval princess proportions (sweeter, less elongated)
        vx *= 0.935;
        vy *= 1.055;
        vz *= 0.955;

        // Soft heart-shaped jawline taper into a delicate rounded maiden chin
        if (ny < 0.0) {
          const jawT = smooth(-0.06, -0.94, ny);
          vx *= 1.0 - 0.185 * jawT;
          const chinMask =
            smooth(-0.56, -0.94, ny) *
            smooth(0.18, 0.86, nz) *
            (1.0 - smooth(0.0, 0.44, Math.abs(nx)));
          vz += 0.011 * chinMask;
          vy -= 0.008 * chinMask;
          // Clean under-jaw tuck for graceful profile
          const underJaw = smooth(-0.74, -1.0, ny) * smooth(0.05, 0.65, nz);
          vz -= 0.009 * underJaw;
        }

        // Fuller, higher youthful apple cheeks for a warm, tender smile silhouette
        const cheekL = Math.exp(-(((nx + 0.45) ** 2) / 0.085 + ((ny + 0.11) ** 2) / 0.075));
        const cheekR = Math.exp(-(((nx - 0.45) ** 2) / 0.085 + ((ny + 0.11) ** 2) / 0.075));
        const cheekMask = (cheekL + cheekR) * smooth(0.22, 0.72, nz);
        vz += 0.016 * cheekMask;
        vx += Math.sign(vx) * 0.005 * cheekMask;

        // Soft orbital sockets so larger almond eyes & lids nestle naturally
        const eyeL = Math.exp(-(((nx + 0.35) ** 2) / 0.05 + ((ny - 0.04) ** 2) / 0.05));
        const eyeR = Math.exp(-(((nx - 0.35) ** 2) / 0.05 + ((ny - 0.04) ** 2) / 0.05));
        const socketMask = (eyeL + eyeR) * smooth(0.45, 0.84, nz);
        vz -= 0.019 * socketMask;

        // Delicate nasal-bridge dip between eyes (avoids flat mask profile)
        const bridgeDip =
          Math.exp(-((nx ** 2) / 0.018 + ((ny - 0.07) ** 2) / 0.02)) * smooth(0.65, 0.95, nz);
        vz -= 0.005 * bridgeDip;

        // Soft upper-brow arch fullness & slightly tapered temples
        const browMask =
          Math.exp(-(((ny - 0.23) ** 2) / 0.022)) *
          (1.0 - smooth(0.24, 0.72, Math.abs(nx))) *
          smooth(0.42, 0.85, nz);
        vz += 0.0075 * browMask;
        const templeMask =
          smooth(0.55, 0.92, Math.abs(nx)) *
          smooth(0.08, 0.56, ny) *
          smooth(0.05, 0.5, nz);
        vx -= Math.sign(vx) * 0.0085 * templeMask;

        // Soft lip-bed volume & subtle center philtrum dimple right above Cupid's bow
        const muzzleMask =
          Math.exp(-(((ny + 0.36) ** 2) / 0.055 + (nx ** 2) / 0.085)) * smooth(0.5, 0.9, nz);
        vz += 0.014 * muzzleMask;
        const philtrum =
          Math.exp(-((nx ** 2) / 0.006 + ((ny + 0.25) ** 2) / 0.012)) * smooth(0.75, 0.96, nz);
        vz -= 0.003 * philtrum;

        pos.setXYZ(i, vx, vy, vz);
      }
      pos.needsUpdate = true;
      headGeo.computeVertexNormals();
    }
    const porcelainSkinMat = this.mat(0xfce7d6, 0.58);
    const blushTipMat = this.mat(0xf4c4b5, 0.62);
    const skull = this.addShadow(new THREE.Mesh(headGeo, porcelainSkinMat));
    skull.position.y = 0.24;
    head.add(skull);

    // Petite sculpted ears & luminous ivory pearl stud drops peeking gracefully beneath bob curls
    const pearlMat = this.mat(0xfdf8ee, 0.18, { emissive: 0xfff5e4, emissiveIntensity: 0.08 });
    const earGeo = this.trackGeo(new THREE.SphereGeometry(0.032, 12, 10));
    const pearlGeo = this.trackGeo(new THREE.SphereGeometry(0.011, 10, 8));
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, porcelainSkinMat);
      ear.scale.set(0.48, 1.25, 0.78);
      ear.position.set(side * 0.174, 0.222, -0.012);
      ear.rotation.set(0.08, side * 0.22, side * -0.14);
      const pearl = new THREE.Mesh(pearlGeo, pearlMat);
      pearl.position.set(side * 0.179, 0.168, 0.006);
      head.add(ear, pearl);
    }

    // Lush silk-sheen raven hair crown, rounded nape roll, widow's peak bangs & layered S-curved bob curls
    const silkHairMat = this.mat(0x131117, 0.44);
    const hairCrownGeo = this.trackGeo(new THREE.SphereGeometry(0.24, this.isMobile ? 18 : 28, this.isMobile ? 14 : 22));
    const crown = this.addShadow(new THREE.Mesh(hairCrownGeo, silkHairMat));
    crown.scale.set(1.02, 0.98, 1.03);
    crown.position.set(0, 0.278, -0.056);
    head.add(crown);

    // Rounded full nape bob roll hugging behind the jawline cleanly above the flared lace collar
    const napeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.185, 0.125, -0.04),
      new THREE.Vector3(-0.11, 0.078, -0.175),
      new THREE.Vector3(0.0, 0.068, -0.21),
      new THREE.Vector3(0.11, 0.078, -0.175),
      new THREE.Vector3(0.185, 0.125, -0.04),
    ]);
    const napeRoll = this.addShadow(
      new THREE.Mesh(
        this.createTaperedCurveTube(napeCurve, 22, 10, (u) => 0.062 + Math.sin(u * Math.PI) * 0.028, 0.92),
        silkHairMat
      )
    );
    head.add(napeRoll);

    // Delicate center widow's peak tip right at forehead hairline
    const peak = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.036, 0.048, 8)), silkHairMat);
    peak.rotation.set(Math.PI - 0.18, 0, 0);
    peak.scale.set(1.1, 1.0, 0.45);
    peak.position.set(0, 0.388, 0.16);
    head.add(peak);

    // Feathered swept curtain bangs + layered glossy S-curved side bob waves framing cheeks cleanly
    for (const side of [-1, 1]) {
      const bangCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.006, 0.398, 0.158),
        new THREE.Vector3(side * 0.072, 0.376, 0.168),
        new THREE.Vector3(side * 0.135, 0.332, 0.138),
        new THREE.Vector3(side * 0.172, 0.268, 0.072),
      ]);
      head.add(
        new THREE.Mesh(
          this.createTaperedCurveTube(bangCurve, 16, 8, (u) => 0.018 + Math.sin(u * Math.PI) * 0.022, 0.68),
          silkHairMat
        )
      );

      // Primary lush outer S-curved bob lock sweeping down past cheek and curling inward at jaw
      const waveOuterCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.168, 0.315, 0.02),
        new THREE.Vector3(side * 0.195, 0.225, 0.035),
        new THREE.Vector3(side * 0.188, 0.145, 0.06),
        new THREE.Vector3(side * 0.142, 0.095, 0.042),
      ]);
      head.add(
        this.addShadow(
          new THREE.Mesh(
            this.createTaperedCurveTube(waveOuterCurve, 18, 10, (u) => 0.048 + Math.sin(u * Math.PI) * 0.024, 0.88),
            silkHairMat
          )
        )
      );

      // Secondary back side curl for full layered animation-film volume
      const waveBackCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.165, 0.295, -0.07),
        new THREE.Vector3(side * 0.205, 0.20, -0.06),
        new THREE.Vector3(side * 0.196, 0.112, -0.032),
        new THREE.Vector3(side * 0.155, 0.085, -0.055),
      ]);
      head.add(
        this.addShadow(
          new THREE.Mesh(
            this.createTaperedCurveTube(waveBackCurve, 16, 9, (u) => 0.052 + Math.sin(u * Math.PI) * 0.022, 0.92),
            silkHairMat
          )
        )
      );
    }

    // Iconic satin crimson ribbon headband & sculpted folded silk bow with pinched pleats
    const satinCrimsonMat = this.mat(0xa81d2c, 0.44);
    const band = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.218, 0.021, 10, 32, Math.PI * 1.14)),
      satinCrimsonMat
    );
    band.position.set(0, 0.312, 0.014);
    band.rotation.set(Math.PI * 0.34, 0, -Math.PI * 0.07);
    head.add(band);

    for (const side of [-1, 1]) {
      const loopCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.502, 0.098),
        new THREE.Vector3(side * 0.068, 0.534, 0.088),
        new THREE.Vector3(side * 0.116, 0.505, 0.072),
        new THREE.Vector3(side * 0.068, 0.478, 0.084),
        new THREE.Vector3(0, 0.494, 0.096),
      ]);
      const loop = new THREE.Mesh(
        this.createTaperedCurveTube(loopCurve, 22, 8, (u) => 0.016 + Math.sin(u * Math.PI) * 0.019, 0.65),
        satinCrimsonMat
      );
      head.add(loop);

      // Soft ribbon tail hint cascading diagonally over the headband
      const pleatCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.016, 0.495, 0.104),
        new THREE.Vector3(side * 0.062, 0.498, 0.095),
      ]);
      head.add(
        new THREE.Mesh(
          this.createTaperedCurveTube(pleatCurve, 8, 6, () => 0.009, 0.55),
          crimsonMat
        )
      );
    }
    const bowKnot = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.028, 12, 10)),
      satinCrimsonMat
    );
    bowKnot.scale.set(0.95, 1.15, 0.85);
    bowKnot.position.set(0, 0.499, 0.102);
    head.add(bowKnot);

    // Petite sculpted princess nose: slender delicate bridge into soft upturned button tip & blended nostrils
    const noseBridgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.254, 0.197),
      new THREE.Vector3(0, 0.232, 0.207),
      new THREE.Vector3(0, 0.212, 0.222),
      new THREE.Vector3(0, 0.202, 0.213),
    ]);
    const noseBridge = new THREE.Mesh(
      this.createTaperedCurveTube(
        noseBridgeCurve,
        16,
        10,
        (u) => (u < 0.7 ? 0.0068 + u * 0.0065 : 0.0115 - (u - 0.7) * 0.014),
        1.02
      ),
      porcelainSkinMat
    );
    head.add(noseBridge);

    const noseTip = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.0138, 14, 12)), blushTipMat);
    noseTip.scale.set(1.16, 0.84, 0.94);
    noseTip.position.set(0, 0.208, 0.224);
    head.add(noseTip);

    // Subtle soft highlight sheen on nose tip
    const noseGlint = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.0038, 8, 6)),
      this.mat(0xfff5ec, 0.25, { emissive: 0xfff5ec, emissiveIntensity: 0.18 })
    );
    noseGlint.scale.set(1.3, 0.85, 0.6);
    noseGlint.position.set(0.002, 0.212, 0.236);
    head.add(noseGlint);

    const nostrilGeo = this.trackGeo(new THREE.SphereGeometry(0.0082, 10, 8));
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(nostrilGeo, porcelainSkinMat);
      wing.scale.set(1.05, 0.65, 0.85);
      wing.position.set(side * 0.012, 0.203, 0.212);
      head.add(wing);
    }

    // Larger, warmer storybook princess eyes: sclera, espresso-amber iris, glossy cornea lens, crease, animated lids & gentle brows
    const scleraMat = this.mat(0xfdfaf6, 0.18);
    const irisMat = new THREE.MeshBasicMaterial({ map: this.getPrincessIrisTexture() });
    this.materials.push(irisMat);
    const corneaMat = this.isMobile
      ? this.mat(0xffffff, 0.12, { transparent: true, opacity: 0.16 })
      : new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          roughness: 0.06,
          metalness: 0.0,
          transparent: true,
          opacity: 0.2,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
        });
    if (!this.isMobile) this.materials.push(corneaMat);
    const lashMat = this.mat(0x130e10, 0.52);
    const creaseMat = this.mat(0xc99680, 0.82);
    const blushPlaneMat = new THREE.MeshBasicMaterial({
      map: this.getSoftBlushTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.96,
    });
    this.materials.push(blushPlaneMat);

    const scleraGeo = this.trackGeo(new THREE.SphereGeometry(0.0355, 20, 14));
    const irisGeo = this.trackGeo(new THREE.CircleGeometry(0.0252, 24));
    const corneaGeo = this.trackGeo(new THREE.SphereGeometry(0.027, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.36));
    corneaGeo.rotateX(Math.PI / 2);
    const lidGeo = this.trackGeo(new THREE.SphereGeometry(0.0385, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.44));
    const blushGeo = this.trackGeo(new THREE.PlaneGeometry(0.105, 0.072));
    const lids: THREE.Mesh[] = [];

    for (const side of [-1, 1]) {
      const eyeGroup = new THREE.Group();
      // Slightly wider & lower classic youthful eye placement
      eyeGroup.position.set(side * 0.068, 0.244, 0.181);
      eyeGroup.rotation.y = side * 0.16;

      // Almond porcelain eyeball nestled inside sculpted orbital socket
      const sclera = new THREE.Mesh(scleraGeo, scleraMat);
      sclera.scale.set(1.12, 0.92, 0.62);
      eyeGroup.add(sclera);

      // Rich hand-painted espresso-amber iris disc + dual catchlights
      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.position.set(0, -0.001, 0.0225);
      iris.scale.set(0.96, 1.04, 1.0);
      eyeGroup.add(iris);

      // Glossy transparent cornea dome for lively light reflections
      const cornea = new THREE.Mesh(corneaGeo, corneaMat);
      cornea.position.set(0, -0.001, 0.011);
      eyeGroup.add(cornea);

      // Soft porcelain upper eyelid shell (gently animated for lifelike blinking)
      const lid = new THREE.Mesh(lidGeo, porcelainSkinMat);
      lid.scale.set(1.14, 0.94, 0.68);
      lid.rotation.x = 0.28;
      eyeGroup.add(lid);
      lids.push(lid);

      // Soft upper eyelid crease arc above each eye
      const creaseCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-side * 0.03, 0.026, 0.014),
        new THREE.Vector3(0, 0.036, 0.021),
        new THREE.Vector3(side * 0.031, 0.026, 0.014),
      ]);
      eyeGroup.add(
        new THREE.Mesh(
          this.createTaperedCurveTube(creaseCurve, 12, 5, (u) => 0.0011 + Math.sin(u * Math.PI) * 0.0014, 0.65),
          creaseMat
        )
      );

      // Delicate velvety arched upper eyelash line with soft outer flare
      const lashCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-side * 0.036, 0.004, 0.016),
        new THREE.Vector3(-side * 0.012, 0.024, 0.023),
        new THREE.Vector3(side * 0.017, 0.022, 0.023),
        new THREE.Vector3(side * 0.038, 0.008, 0.015),
        new THREE.Vector3(side * 0.047, 0.017, 0.011),
      ]);
      eyeGroup.add(
        new THREE.Mesh(
          this.createTaperedCurveTube(lashCurve, 16, 6, (u) => 0.0021 + Math.sin(u * Math.PI) * 0.0034, 0.72),
          lashMat
        )
      );

      // Whisper-thin lower outer lash hint
      const lowLashCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-side * 0.026, -0.019, 0.015),
        new THREE.Vector3(side * 0.007, -0.023, 0.02),
        new THREE.Vector3(side * 0.034, -0.013, 0.014),
      ]);
      eyeGroup.add(
        new THREE.Mesh(
          this.createTaperedCurveTube(lowLashCurve, 12, 5, (u) => 0.0009 + Math.sin(u * Math.PI) * 0.001, 0.7),
          lashMat
        )
      );

      head.add(eyeGroup);

      // Softer, sweeter rounded princess eyebrow arch (gentle innocent expression)
      const browCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.027, 0.302, 0.195),
        new THREE.Vector3(side * 0.058, 0.315, 0.197),
        new THREE.Vector3(side * 0.089, 0.312, 0.188),
        new THREE.Vector3(side * 0.118, 0.296, 0.168),
      ]);
      head.add(
        new THREE.Mesh(
          this.createTaperedCurveTube(
            browCurve,
            14,
            6,
            (u) => 0.0044 * (1 - u * 0.62) * (0.65 + 0.35 * Math.sin(Math.min(1, u * 1.55) * Math.PI * 0.5)),
            0.62
          ),
          silkHairMat
        )
      );

      // Luminous airbrushed rosy apple-cheek blush
      const blush = new THREE.Mesh(blushGeo, blushPlaneMat);
      blush.position.set(side * 0.098, 0.199, 0.184);
      blush.rotation.set(0.12, side * 0.42, 0);
      head.add(blush);
    }
    this.swBlinkLidL = lids[0] ?? null;
    this.swBlinkLidR = lids[1] ?? null;

    // Sweeter petite rosebud Cupid's bow lips with soft satin clearcoat sheen & gentle upturned smile
    const roseLipMat = this.isMobile
      ? this.mat(0xc02c3d, 0.34)
      : new THREE.MeshPhysicalMaterial({
          color: 0xc02c3d,
          roughness: 0.28,
          metalness: 0.0,
          clearcoat: 0.38,
          clearcoatRoughness: 0.26,
        });
    if (!this.isMobile) this.materials.push(roseLipMat);
    const lipCreaseMat = this.mat(0x52121a, 0.62);

    const upperLipCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.036, 0.155, 0.194),
      new THREE.Vector3(-0.018, 0.161, 0.205),
      new THREE.Vector3(-0.0085, 0.165, 0.208),
      new THREE.Vector3(0, 0.159, 0.209),
      new THREE.Vector3(0.0085, 0.165, 0.208),
      new THREE.Vector3(0.018, 0.161, 0.205),
      new THREE.Vector3(0.036, 0.155, 0.194),
    ]);
    head.add(
      new THREE.Mesh(
        this.createTaperedCurveTube(upperLipCurve, 22, 8, (u) => 0.002 + Math.sin(u * Math.PI) * 0.0072, 0.8),
        roseLipMat
      )
    );

    const lowerLipCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.034, 0.153, 0.193),
      new THREE.Vector3(-0.016, 0.145, 0.206),
      new THREE.Vector3(0, 0.142, 0.21),
      new THREE.Vector3(0.016, 0.145, 0.206),
      new THREE.Vector3(0.034, 0.153, 0.193),
    ]);
    head.add(
      new THREE.Mesh(
        this.createTaperedCurveTube(lowerLipCurve, 20, 8, (u) => 0.002 + Math.sin(u * Math.PI) * 0.0098, 0.88),
        roseLipMat
      )
    );

    // Velvet smile parting crease with soft upturned outer corners
    const smileCreaseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.037, 0.156, 0.194),
      new THREE.Vector3(-0.016, 0.152, 0.21),
      new THREE.Vector3(0, 0.152, 0.212),
      new THREE.Vector3(0.016, 0.152, 0.21),
      new THREE.Vector3(0.037, 0.156, 0.194),
    ]);
    head.add(
      new THREE.Mesh(
        this.createTaperedCurveTube(smileCreaseCurve, 16, 5, (u) => 0.001 + Math.sin(u * Math.PI) * 0.0017, 0.7),
        lipCreaseMat
      )
    );

    // Tiny satin specular lip highlight dot on lower lip center
    const lipGlint = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.0052, 8, 6)),
      this.mat(0xffd6dc, 0.18, { emissive: 0xffd6dc, emissiveIntensity: 0.3 })
    );
    lipGlint.scale.set(1.85, 0.65, 0.5);
    lipGlint.position.set(0.003, 0.145, 0.218);
    head.add(lipGlint);

    this.group.add(root);
    this.snowWhite = {
      root,
      body,
      head,
      leftArm,
      rightArm,
      homePos,
      homeRotY: 0,
    };
  }

  // ---- SEVEN INDIVIDUALLY SCULPTED, LEGLESS HOVERING DWARFS ----

  private buildIndividualDwarfs(): void {
    DWARF_ORDER.forEach((id, idx) => {
      const rig = this.createDwarfById(id);
      const home = DWARF_HOMES[id];
      const homePos = new THREE.Vector3(home[0], home[1], home[2]);
      rig.root.position.copy(homePos);
      rig.homePos.copy(homePos);

      const { cup: teaCup, liquid: teaLiquid } = this.createTeaCup();
      teaCup.visible = false;
      // Parent tea cup to this.group so it can sit steadily on the ground once finished
      this.group.add(teaCup);

      const hatHomePos = rig.hat ? rig.hat.position.clone() : new THREE.Vector3();
      const hatHomeRot = rig.hat ? rig.hat.rotation.clone() : new THREE.Euler();
      const leftHandLocal =
        rig.leftArm.userData.handLocal instanceof THREE.Vector3
          ? rig.leftArm.userData.handLocal.clone()
          : new THREE.Vector3(-0.068, -0.23, 0.055);

      const toolGroup =
        rig.root.userData.toolGroup instanceof THREE.Group ? rig.root.userData.toolGroup : null;
      const toolArm =
        rig.root.userData.toolArm instanceof THREE.Group ? rig.root.userData.toolArm : null;
      const toolHomePos = toolGroup ? toolGroup.position.clone() : new THREE.Vector3();
      const toolHomeRot = toolGroup ? toolGroup.rotation.clone() : new THREE.Euler();
      const rotTuple = DWARF_TOOL_GROUND_ROT[id] ?? [0, 0, 0];
      const rotOrder = DWARF_TOOL_GROUND_ORDER[id] ?? 'XYZ';
      const toolGroundRot = new THREE.Euler(rotTuple[0], rotTuple[1], rotTuple[2], rotOrder);
      // Top of the dark wooden back outer rail (centered at z = -4.356, top y = 0.412)
      const clampedX = THREE.MathUtils.clamp(homePos.x, -3.95, 3.95);
      const toolGroundPos = new THREE.Vector3(clampedX, BOARD_EDGE_RAIL_TOP_Y, BOARD_EDGE_RAIL_Z);

      this.group.add(rig.root);
      this.dwarfs.push({
        ...rig,
        id,
        index: idx,
        idlePhase: idx * 0.93,
        reactionTimer: 0,
        reactionKind: 'none',
        task: null,
        taskQueue: [],
        teaCup,
        teaLiquid,
        leftHandLocal,
        hatHomePos,
        hatHomeRot,
        idleAct: 'signature',
        idleActStart: 0,
        idleActDuration: 0,
        // Let all 7 dwarfs disperse across the board & total clearing first before starting stationary idle acts
        idleNextActAt: [8.5, 11.5, 14.0, 17.0, 19.5, 10.0, 15.5][idx % 7],
        stillUntil: 0,
        lastIdleAct: 'signature',
        coughSoundPlayed: false,
        toolGroup,
        toolArm,
        toolHomePos,
        toolHomeRot,
        toolGroundPos,
        toolGroundRot,
        toolIsDown: false,
        toolPickUpAt: 0,
        teaPutToolAtStart: false,
        teaPickToolAtEnd: false,
        pipePutToolAtStart: false,
        teaCupEdgePos: new THREE.Vector3(clampedX + 0.34, BOARD_EDGE_RAIL_TOP_Y + 0.058, BOARD_EDGE_RAIL_Z),
        teaUseCottage: false,
        peeUseOuthouse: false,
        postMatchDisperseAt: 0,
        postMatchActive: false,
        postMatchStart: 0,
        roamActive: false,
        roamInitialized: false,
        roamX: homePos.x,
        roamZ: homePos.z,
        roamTargetX: homePos.x,
        roamTargetZ: homePos.z,
        roamWaypoints: [],
        roamWpIdx: 0,
        roamWaitUntil: 0,
        roamFaceYaw: 0,
        roamSpeed: DWARF_ROAM_SPEED[id],
        roamLastCheckX: homePos.x,
        roamLastCheckZ: homePos.z,
        roamStuckTime: 0,
        roamSector: -1,
        roamPauseAct: idx % 6,
      });
    });
  }

  private buildDocPipe(): void {
    const pipe = new THREE.Group();
    const briarMat = this.mat(0x52311b, 0.72);
    const stemMat = this.mat(0x1f1916, 0.5);
    const brassMat = this.watchBrassMat;

    // Curved mouthpiece stem sticking from Doc's mouth forward along +Z
    const stem = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.011, 0.014, 0.17, 8)),
      stemMat
    );
    stem.rotation.x = Math.PI * 0.5 + 0.18;
    stem.position.set(0, -0.016, 0.082);

    // Brass collar band where stem meets wooden bowl
    const band = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.022, 8)),
      brassMat
    );
    band.rotation.x = Math.PI * 0.5 + 0.18;
    band.position.set(0, -0.026, 0.155);

    // Carved briar pipe bowl
    const bowl = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.036, 0.024, 0.082, 12)),
      briarMat
    );
    bowl.position.set(0, 0.008, 0.185);

    // Glowing tobacco ember disc inside bowl
    this.pipeEmberMat = this.mat(0x3a2417, 0.9, { emissive: 0xff5a12, emissiveIntensity: 0 });
    this.pipeEmberMesh = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 10)),
      this.pipeEmberMat
    );
    this.pipeEmberMesh.position.set(0, 0.048, 0.185);

    // Tiny glowing matchstick flame visible only while Doc lights the pipe
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xffcf56,
      transparent: true,
      opacity: 0.94,
    });
    this.materials.push(flameMat);
    this.pipeFlameMesh = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.024, 0.072, 8)),
      flameMat
    );
    this.pipeFlameMesh.position.set(0, 0.095, 0.185);
    this.pipeFlameMesh.visible = false;

    pipe.add(stem, band, bowl, this.pipeEmberMesh, this.pipeFlameMesh);
    pipe.visible = false;
    this.pipeGroup = pipe;
    this.group.add(pipe);
  }

  private hideDocPipe(): void {
    if (this.pipeGroup) this.pipeGroup.visible = false;
    if (this.pipeFlameMesh) this.pipeFlameMesh.visible = false;
    if (this.pipeEmberMat) this.pipeEmberMat.emissiveIntensity = 0;
    this.pipeSparkDone = false;
  }

  /** Handcrafted wooden rocking chair resting beside the upper-left corner of the board from frame 1. */
  private buildRockingChair(): void {
    const base = new THREE.Group();
    base.name = 'WoodenRockingChair';
    base.position.set(this.rockingChairX, GROUND_Y, this.rockingChairZ);
    base.rotation.y = this.rockingChairYaw;

    // Subtle soft ground contact shadow pad
    const padMat = new THREE.MeshBasicMaterial({
      color: 0x160e07,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.materials.push(padMat);
    const pad = new THREE.Mesh(this.trackGeo(new THREE.CircleGeometry(0.46, 16)), padMat);
    pad.rotation.x = -Math.PI * 0.5;
    pad.position.y = 0.008;
    base.add(pad);

    // Pivot centered at rocker arc center so curved rockers roll flush along the meadow grass
    const R = this.rockerRadius;
    const pivot = new THREE.Group();
    pivot.position.set(0, R, 0);
    base.add(pivot);

    const oakMat = this.mat(0x7c4f2b, 0.72);
    const darkTrimMat = this.mat(0x523118, 0.68);
    const cushionMat = this.mat(0x9e3b2e, 0.88);
    const cushionPipingMat = this.mat(0xe6d4b0, 0.84);
    const cast = this.enableShadows;

    const addPart = (mesh: THREE.Mesh, yFromGround: number, x = 0, z = 0) => {
      mesh.position.set(x, yFromGround - R, z);
      mesh.castShadow = cast;
      mesh.receiveShadow = cast;
      pivot.add(mesh);
      return mesh;
    };

    // 2 curved wooden rockers spanning z in [-0.36, +0.36], tangent to ground at z = 0
    const rockerCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, -R + 0.11, -0.38),
      new THREE.Vector3(0, -R - 0.095, 0),
      new THREE.Vector3(0, -R + 0.11, 0.38)
    );
    const rockerGeo = this.trackGeo(new THREE.TubeGeometry(rockerCurve, 18, 0.022, 6, false));
    for (const sx of [-0.23, 0.23]) {
      const rMesh = new THREE.Mesh(rockerGeo, darkTrimMat);
      rMesh.position.x = sx;
      rMesh.castShadow = cast;
      rMesh.receiveShadow = cast;
      pivot.add(rMesh);
    }

    // 4 turned legs (rear legs slightly taller meeting backrest) + stretchers
    const frontLegGeo = this.trackGeo(new THREE.CylinderGeometry(0.021, 0.026, 0.32, 7));
    const backLegGeo = this.trackGeo(new THREE.CylinderGeometry(0.022, 0.027, 0.36, 7));
    const stretcherGeo = this.trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 6));
    for (const sx of [-0.22, 0.22]) {
      addPart(new THREE.Mesh(frontLegGeo, oakMat), 0.17, sx, 0.19);
      addPart(new THREE.Mesh(backLegGeo, oakMat), 0.19, sx, -0.19);
      const sideStr = addPart(new THREE.Mesh(stretcherGeo, darkTrimMat), 0.12, sx, 0);
      sideStr.rotation.x = Math.PI * 0.5;
      sideStr.scale.y = 0.86;
    }
    const frontStr = addPart(new THREE.Mesh(stretcherGeo, darkTrimMat), 0.14, 0, 0.19);
    frontStr.rotation.z = Math.PI * 0.5;

    // Thick plank oak seat + cozy quilted russet cottage cushion
    const seatGeo = this.trackGeo(new THREE.BoxGeometry(0.54, 0.052, 0.46));
    addPart(new THREE.Mesh(seatGeo, oakMat), 0.335, 0, 0.01);

    const cushionGeo = this.trackGeo(new THREE.BoxGeometry(0.45, 0.068, 0.39));
    addPart(new THREE.Mesh(cushionGeo, cushionMat), 0.382, 0, 0.015);
    const pipingGeo = this.trackGeo(new THREE.BoxGeometry(0.465, 0.018, 0.405));
    addPart(new THREE.Mesh(pipingGeo, cushionPipingMat), 0.365, 0, 0.015);

    // 2 turned arm-posts + smooth resting armrests
    const armPostGeo = this.trackGeo(new THREE.CylinderGeometry(0.017, 0.02, 0.24, 6));
    const armRestGeo = this.trackGeo(new THREE.BoxGeometry(0.064, 0.032, 0.44));
    for (const sx of [-0.245, 0.245]) {
      addPart(new THREE.Mesh(armPostGeo, oakMat), 0.46, sx, 0.18);
      const rest = addPart(new THREE.Mesh(armRestGeo, darkTrimMat), 0.585, sx, -0.01);
      rest.rotation.x = 0.05;
    }

    // Gently reclined spindle backrest (2 outer stiles, 5 spindles, arched crest rail)
    const backGroup = new THREE.Group();
    backGroup.position.set(0, 0.34 - R, -0.2);
    backGroup.rotation.x = -0.18;
    pivot.add(backGroup);

    const stileGeo = this.trackGeo(new THREE.CylinderGeometry(0.021, 0.024, 0.58, 7));
    const spindleGeo = this.trackGeo(new THREE.CylinderGeometry(0.011, 0.012, 0.5, 6));
    for (const sx of [-0.22, 0.22]) {
      const stile = new THREE.Mesh(stileGeo, oakMat);
      stile.position.set(sx, 0.29, 0);
      stile.castShadow = cast;
      backGroup.add(stile);
    }
    for (let i = 0; i < 5; i++) {
      const x = -0.15 + i * 0.075;
      const sp = new THREE.Mesh(spindleGeo, darkTrimMat);
      sp.position.set(x, 0.27, 0);
      sp.castShadow = cast;
      backGroup.add(sp);
    }
    const crestGeo = this.trackGeo(new THREE.BoxGeometry(0.56, 0.085, 0.046));
    const crest = new THREE.Mesh(crestGeo, darkTrimMat);
    crest.position.set(0, 0.56, 0);
    crest.castShadow = cast;
    backGroup.add(crest);

    // Exact seated anchor inside the rocking pivot so Doc rides flush with zero sliding
    this.rockingChairSeatAnchor.position.set(0, 0.26 - R, 0.03);
    pivot.add(this.rockingChairSeatAnchor);

    this.rockingChairBase = base;
    this.rockingChairPivot = pivot;
    this.group.add(base);
  }

  /** Handcrafted slatted wooden garden bench parallel to the upper edge of the boardgame (facing +Z). */
  private buildGardenBench(): void {
    const bench = new THREE.Group();
    bench.name = 'WoodenGardenBench';
    bench.position.set(this.gardenBenchX, GROUND_Y, this.gardenBenchZ);
    bench.scale.setScalar(1.22);

    // Subtle soft ground contact shadow pad
    const padMat = new THREE.MeshBasicMaterial({
      color: 0x160e07,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.materials.push(padMat);
    const pad = new THREE.Mesh(this.trackGeo(new THREE.CircleGeometry(0.95, 18)), padMat);
    pad.rotation.x = -Math.PI * 0.5;
    pad.scale.set(1.08, 0.46, 1);
    pad.position.y = 0.008;
    bench.add(pad);

    // All-wood palette: warm honey-oak planks paired with darker walnut-oak frame & trim
    const oakMat = this.mat(0x8e6036, 0.72);
    const darkTrimMat = this.mat(0x5d391d, 0.66);
    const cast = this.enableShadows;

    const addPart = (mesh: THREE.Mesh, x: number, y: number, z: number) => {
      mesh.position.set(x, y, z);
      mesh.castShadow = cast;
      mesh.receiveShadow = cast;
      bench.add(mesh);
      return mesh;
    };

    // 4 sturdy legs + side aprons + lower cross-stretchers
    const frontLegGeo = this.trackGeo(new THREE.CylinderGeometry(0.032, 0.038, 0.34, 7));
    const backLegGeo = this.trackGeo(new THREE.CylinderGeometry(0.032, 0.038, 0.36, 7));
    const sideApronGeo = this.trackGeo(new THREE.BoxGeometry(0.048, 0.052, 0.48));
    const frontStretcherGeo = this.trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 1.52, 6));
    frontStretcherGeo.rotateZ(Math.PI * 0.5);

    for (const sx of [-0.74, 0.74]) {
      addPart(new THREE.Mesh(frontLegGeo, darkTrimMat), sx, 0.17, 0.21);
      addPart(new THREE.Mesh(backLegGeo, darkTrimMat), sx, 0.18, -0.21);
      addPart(new THREE.Mesh(sideApronGeo, oakMat), sx, 0.295, 0);
      addPart(new THREE.Mesh(sideApronGeo, darkTrimMat), sx, 0.13, 0).scale.set(0.65, 0.72, 0.86);
    }
    addPart(new THREE.Mesh(frontStretcherGeo, darkTrimMat), 0, 0.125, -0.02);

    // Front, rear & center support apron rails beneath seat planks
    const apronGeo = this.trackGeo(new THREE.BoxGeometry(1.52, 0.058, 0.042));
    addPart(new THREE.Mesh(apronGeo, oakMat), 0, 0.29, 0.21);
    addPart(new THREE.Mesh(apronGeo, oakMat), 0, 0.29, -0.21);
    addPart(new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.055, 0.048, 0.44)), darkTrimMat), 0, 0.29, 0);

    // 4 solid contoured wooden seat planks with crisp narrow daylight gaps
    const plankGeo = this.trackGeo(new THREE.BoxGeometry(1.66, 0.04, 0.104));
    for (let i = 0; i < 4; i++) {
      const pz = -0.17 + i * 0.118;
      addPart(new THREE.Mesh(plankGeo, i % 2 === 0 ? oakMat : darkTrimMat), 0, 0.34, pz);
    }

    // Turned armrest posts + gently sloping wide wooden armrests
    const armPostGeo = this.trackGeo(new THREE.CylinderGeometry(0.024, 0.028, 0.24, 7));
    const armRestGeo = this.trackGeo(new THREE.BoxGeometry(0.09, 0.036, 0.48));
    for (const sx of [-0.76, 0.76]) {
      addPart(new THREE.Mesh(armPostGeo, oakMat), sx, 0.46, 0.19);
      const rest = addPart(new THREE.Mesh(armRestGeo, darkTrimMat), sx, 0.58, -0.01);
      rest.rotation.x = 0.04;
    }

    // Slightly reclined slatted garden backrest (2 stiles, 2 rails, 7 vertical slats, arched crest)
    const backGrp = new THREE.Group();
    backGrp.position.set(0, 0.34, -0.22);
    backGrp.rotation.x = -0.14;
    bench.add(backGrp);

    const stileGeo = this.trackGeo(new THREE.BoxGeometry(0.056, 0.58, 0.048));
    for (const sx of [-0.74, 0.74]) {
      const stile = new THREE.Mesh(stileGeo, darkTrimMat);
      stile.position.set(sx, 0.29, 0);
      stile.castShadow = cast;
      stile.receiveShadow = cast;
      backGrp.add(stile);
    }
    const lowRailGeo = this.trackGeo(new THREE.BoxGeometry(1.5, 0.046, 0.036));
    const lowRail = new THREE.Mesh(lowRailGeo, oakMat);
    lowRail.position.set(0, 0.12, 0);
    lowRail.castShadow = cast;
    backGrp.add(lowRail);

    const slatGeo = this.trackGeo(new THREE.BoxGeometry(0.054, 0.44, 0.028));
    for (let i = 0; i < 7; i++) {
      const x = -0.54 + i * 0.18;
      const slat = new THREE.Mesh(slatGeo, i % 2 === 0 ? oakMat : darkTrimMat);
      slat.position.set(x, 0.34, 0);
      slat.castShadow = cast;
      slat.receiveShadow = cast;
      backGrp.add(slat);
    }

    const crestGeo = this.trackGeo(new THREE.BoxGeometry(1.62, 0.075, 0.05));
    const crest = new THREE.Mesh(crestGeo, darkTrimMat);
    crest.position.set(0, 0.57, 0);
    crest.castShadow = cast;
    crest.receiveShadow = cast;
    backGrp.add(crest);

    this.gardenBenchGroup = bench;
    this.group.add(bench);
  }

  private placeDocPipeOnBoardEdge(restX: number): void {
    if (!this.pipeGroup) return;
    this.pipeGroup.visible = true;
    this.pipeGroup.rotation.set(0, Math.PI * 0.5 - 0.18, 0);
    this.pipeGroup.position.set(restX, BOARD_EDGE_RAIL_TOP_Y + 0.08, BOARD_EDGE_RAIL_Z);
    this.pipeGroup.updateMatrixWorld(true);
    _toolGroundBox.setFromObject(this.pipeGroup);
    if (Number.isFinite(_toolGroundBox.min.y)) {
      const cx = (_toolGroundBox.min.x + _toolGroundBox.max.x) * 0.5;
      const cz = (_toolGroundBox.min.z + _toolGroundBox.max.z) * 0.5;
      this.pipeGroup.position.x += restX - cx;
      this.pipeGroup.position.z += BOARD_EDGE_RAIL_Z - cz;
      this.pipeGroup.position.y += BOARD_EDGE_RAIL_TOP_Y - _toolGroundBox.min.y;
      this.pipeEdgePos.copy(this.pipeGroup.position);
    } else {
      this.pipeGroup.position.set(restX, BOARD_EDGE_RAIL_TOP_Y + 0.036, BOARD_EDGE_RAIL_Z);
      this.pipeEdgePos.copy(this.pipeGroup.position);
    }
  }

  private buildReadingProps(): void {
    // Low carved oak log reading stump (bottom flush on floor y = 0, top at y = 0.19)
    const stool = new THREE.Group();
    const barkMat = this.mat(0x523926, 0.94);
    const ringTopMat = this.mat(0x9a7549, 0.88);
    const log = this.addShadow(
      new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.31, 0.34, 0.19, 14)), barkMat)
    );
    log.position.y = 0.095;
    const cutTop = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.285, 0.285, 0.012, 14)),
      ringTopMat
    );
    cutTop.position.y = 0.192;
    stool.add(log, cutTop);
    stool.visible = false;
    this.readingStoolGroup = stool;
    this.group.add(stool);

    // Cached hand-drawn parchment page texture with serif lines, drop-cap & warm margin vignette
    const pageCanvas = document.createElement('canvas');
    pageCanvas.width = 128;
    pageCanvas.height = 96;
    const pCtx = pageCanvas.getContext('2d');
    if (pCtx) {
      const grad = pCtx.createLinearGradient(0, 0, 128, 0);
      grad.addColorStop(0, '#e8dab8');
      grad.addColorStop(0.18, '#f6edd5');
      grad.addColorStop(0.84, '#f6edd5');
      grad.addColorStop(1, '#e1d1aa');
      pCtx.fillStyle = grad;
      pCtx.fillRect(0, 0, 128, 96);
      // Decorative crimson/gold border & illuminated drop cap
      pCtx.strokeStyle = 'rgba(138, 92, 48, 0.45)';
      pCtx.lineWidth = 2;
      pCtx.strokeRect(8, 7, 112, 82);
      pCtx.fillStyle = '#8b2f28';
      pCtx.fillRect(15, 14, 18, 18);
      pCtx.fillStyle = '#e5bf69';
      pCtx.font = 'bold 14px Georgia, serif';
      pCtx.fillText('O', 19, 28);
      // Tiny printed storybook text lines
      pCtx.fillStyle = '#4a3525';
      for (let row = 0; row < 10; row++) {
        const y = 18 + row * 7;
        const xStart = row < 3 ? 38 : 16;
        const lineW = row === 9 ? 62 : 94 - ((row * 7) % 14);
        pCtx.fillRect(xStart, y, lineW, 2.2);
      }
    }
    const pageTex = new THREE.CanvasTexture(pageCanvas);
    pageTex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(pageTex);

    const coverMat = this.mat(0x5c2420, 0.78);
    const goldMat = this.mat(0xd4ad5a, 0.42);
    const pageMat = this.isMobile
      ? new THREE.MeshStandardMaterial({ map: pageTex, roughness: 0.9, metalness: 0.0, side: THREE.DoubleSide })
      : new THREE.MeshPhysicalMaterial({ map: pageTex, roughness: 0.88, metalness: 0.0, side: THREE.DoubleSide });
    this.materials.push(pageMat);
    const pageEdgeMat = this.mat(0xe6d6b0, 0.92);

    // Open leather-bound storybook hinged around a central spine
    const book = new THREE.Group();
    const spine = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.036, 0.022, 0.28)),
      coverMat
    );
    const spineBand = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.04, 0.012, 0.026)),
      goldMat
    );
    spineBand.position.set(0, 0.002, 0);

    // Left board + page stack
    const leftWing = new THREE.Group();
    leftWing.rotation.z = -0.26;
    const leftCover = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.21, 0.014, 0.28)),
      coverMat
    );
    leftCover.position.set(-0.105, -0.004, 0);
    const leftPages = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.19, 0.022, 0.255)),
      pageEdgeMat
    );
    leftPages.position.set(-0.1, 0.013, 0);
    const leftFace = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.188, 0.25)),
      pageMat
    );
    leftFace.rotation.x = -Math.PI * 0.5;
    leftFace.position.set(-0.1, 0.0255, 0);
    leftWing.add(leftCover, leftPages, leftFace);

    // Right board + page stack
    const rightWing = new THREE.Group();
    rightWing.rotation.z = 0.26;
    const rightCover = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.21, 0.014, 0.28)),
      coverMat
    );
    rightCover.position.set(0.105, -0.004, 0);
    const rightPages = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.19, 0.022, 0.255)),
      pageEdgeMat
    );
    rightPages.position.set(0.1, 0.013, 0);
    const rightFace = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.188, 0.25)),
      pageMat
    );
    rightFace.rotation.x = -Math.PI * 0.5;
    rightFace.position.set(0.1, 0.0255, 0);
    rightWing.add(rightCover, rightPages, rightFace);

    // Animated parchment page leaf hinged cleanly on the center spine
    const pagePivot = new THREE.Group();
    pagePivot.position.set(0, 0.026, 0);
    const turningLeaf = new THREE.Mesh(
      this.trackGeo(new THREE.PlaneGeometry(0.182, 0.246)),
      pageMat
    );
    turningLeaf.rotation.x = -Math.PI * 0.5;
    turningLeaf.position.set(0.092, 0.002, 0);
    pagePivot.add(turningLeaf);

    book.add(spine, spineBand, leftWing, rightWing, pagePivot);
    book.visible = false;
    this.readingBookGroup = book;
    this.readingLeftWing = leftWing;
    this.readingRightWing = rightWing;
    this.readingPagePivot = pagePivot;
    this.group.add(book);
  }

  private placeReadingBookOnBoardEdge(d: DwarfEntity): void {
    if (this.readingStoolGroup) this.readingStoolGroup.visible = false;
    const restX = THREE.MathUtils.clamp(d.homePos.x, -3.75, 3.75);
    this.bookRestPos.set(restX, 0.412, -4.356);
    if (this.readingBookGroup) {
      this.readingBookGroup.visible = true;
      this.readingBookGroup.scale.setScalar(1);
      this.readingBookGroup.rotation.set(0, 0.16, 0);
      if (this.readingLeftWing) this.readingLeftWing.rotation.z = -0.035;
      if (this.readingRightWing) this.readingRightWing.rotation.z = 0.035;
      if (this.readingPagePivot) this.readingPagePivot.rotation.z = 0.06;
      this.readingBookGroup.position.set(this.bookRestPos.x, 0.52, this.bookRestPos.z);
      this.readingBookGroup.updateMatrixWorld(true);
      _toolGroundBox.setFromObject(this.readingBookGroup);
      if (Number.isFinite(_toolGroundBox.min.y)) {
        this.readingBookGroup.position.y += 0.412 - _toolGroundBox.min.y;
        this.bookRestPos.y = this.readingBookGroup.position.y;
      }
    }
    this.bookOnBoardEdge = true;
    this.bookPickedFromEdge = false;
    if (this.readerOccupiedBy === d.id) this.readerOccupiedBy = null;
    if (d.toolGroup && !d.toolIsDown) d.toolGroup.visible = true;
  }

  private hideReadingBook(d?: DwarfEntity, keepOnEdge = false): void {
    if (this.readingStoolGroup) this.readingStoolGroup.visible = false;
    if (keepOnEdge && d) {
      this.placeReadingBookOnBoardEdge(d);
      return;
    }
    if (this.readingBookGroup) this.readingBookGroup.visible = false;
    this.bookOnBoardEdge = false;
    this.bookPickedFromEdge = false;
    if (d) {
      if (this.readerOccupiedBy === d.id) this.readerOccupiedBy = null;
      if (d.toolGroup && !d.toolIsDown) d.toolGroup.visible = true;
    } else if (this.readerOccupiedBy) {
      const prev = this.dwarfs.find((dw) => dw.id === this.readerOccupiedBy);
      if (prev && prev.toolGroup && !prev.toolIsDown) prev.toolGroup.visible = true;
      this.readerOccupiedBy = null;
    }
  }

  private createTeaCup(): { cup: THREE.Group; liquid: THREE.Mesh } {
    const cup = new THREE.Group();
    const body = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.072, 0.052, 0.115, 12)),
      this.cupPorcelainMat
    );
    const rim = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.07, 0.0085, 6, 14)),
      this.cupPorcelainMat
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.057;
    const handle = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.036, 0.0095, 6, 10, Math.PI * 1.25)),
      this.cupPorcelainMat
    );
    handle.position.set(0.068, 0.0, 0.0);
    handle.rotation.z = -Math.PI * 0.62;
    const liquid = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 12)),
      this.teaLiquidMat
    );
    liquid.position.y = 0.044;
    cup.add(body, rim, handle, liquid);
    return { cup, liquid };
  }

  private createSimpleArm(
    side: -1 | 1,
    anchor: [number, number, number],
    tunicMat: THREE.Material,
    skinMat: THREE.Material,
    sleeveRadius: number,
    sleeveLen: number
  ): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(side * anchor[0], anchor[1], anchor[2]);

    const sleeveGeo = this.trackGeo(
      new THREE.CylinderGeometry(sleeveRadius, sleeveRadius * 0.88, sleeveLen, 10)
    );
    const sleeve = this.addShadow(new THREE.Mesh(sleeveGeo, tunicMat));
    sleeve.position.set(side * 0.035, -sleeveLen * 0.4, 0.025);
    sleeve.rotation.z = side * 0.22;
    pivot.add(sleeve);

    const handGeo = this.trackGeo(new THREE.SphereGeometry(sleeveRadius * 0.92, 10, 8));
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(side * 0.068, -sleeveLen * 0.86, 0.055);
    pivot.add(hand);
    pivot.userData.handLocal = hand.position.clone();
    pivot.userData.handRadius = sleeveRadius * 0.92;

    // Tiny wristwatch on every dwarf's left forearm for the watch-check idle act
    if (side === -1) {
      const watchGroup = new THREE.Group();
      watchGroup.position.set(side * 0.056, -sleeveLen * 0.72, 0.044);
      watchGroup.rotation.z = side * 0.22;

      const strap = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(sleeveRadius * 0.94, sleeveRadius * 0.14, 6, 14)),
        this.watchStrapMat
      );
      strap.rotation.x = Math.PI / 2;

      const bezel = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(sleeveRadius * 0.44, sleeveRadius * 0.44, 0.018, 10)),
        this.watchBrassMat
      );
      bezel.rotation.x = Math.PI / 2;
      bezel.position.set(0, 0, sleeveRadius * 0.92);

      const face = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(sleeveRadius * 0.34, sleeveRadius * 0.34, 0.02, 10)),
        this.watchFaceMat
      );
      face.rotation.x = Math.PI / 2;
      face.position.set(0, 0, sleeveRadius * 0.94);

      watchGroup.add(strap, bezel, face);
      pivot.add(watchGroup);
    }

    return pivot;
  }

  private createDwarfById(id: DwarfId): ArticulatedRig {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const head = new THREE.Group();
    const hat = new THREE.Group();
    const eyeMat = this.mat(0x171412, 0.48);
    const beltMat = this.mat(0x261d17, 0.9);
    const woodPropMat = this.mat(0x614833, 0.88);
    const segs = this.isMobile ? 14 : 22;

    if (id === 'doc') {
      // DOC — Tall, upright, scholarly robe silhouette, twin-forked neat beard, domed beret, gold spectacles & lantern
      const tunicMat = this.mat(0x732837, 0.85);
      const hatMat = this.mat(0x8c3944, 0.84);
      const skinMat = this.mat(0xedc9af, 0.82);
      const beardMat = this.mat(0xebe5da, 0.9);
      const specMat = this.mat(0xd7b160, 0.52);

      // Tall slender hovering robe (no legs)
      const robePts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.18, 0.06),
        new THREE.Vector2(0.28, 0.34),
        new THREE.Vector2(0.26, 0.62),
        new THREE.Vector2(0.2, 0.78),
        new THREE.Vector2(0, 0.78),
      ];
      body.add(this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.LatheGeometry(robePts, segs)), tunicMat)));

      // Scholarly vest sash + gold pin buckle & high rim collar
      const sash = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.275, 0.282, 0.075, segs)), beltMat);
      sash.position.y = 0.44;
      const docBuckle = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.082, 0.068, 0.028)), specMat);
      docBuckle.position.set(0, 0.44, 0.28);
      const collar = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.178, 0.032, 8, 18)), beardMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.755;
      body.add(sash, docBuckle, collar);

      const leftArm = this.createSimpleArm(-1, [0.24, 0.7, 0], tunicMat, skinMat, 0.066, 0.3);
      const rightArm = this.createSimpleArm(1, [0.24, 0.7, 0], tunicMat, skinMat, 0.066, 0.3);
      // Warm glowing octagonal lantern with brass roof cap & base trim
      const lamp = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.055, 0.062, 0.13, 6)),
        this.mat(0xffdf7d, 0.45, { emissive: 0xffc64d, emissiveIntensity: 0.42 })
      );
      lamp.position.set(0.075, -0.355, 0.08);
      const lampCap = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.072, 0.046, 6)), specMat);
      lampCap.position.set(0.075, -0.275, 0.08);
      const lampBase = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.068, 0.07, 0.018, 6)), specMat);
      lampBase.position.set(0.075, -0.422, 0.08);
      const docTool = new THREE.Group();
      docTool.add(lamp, lampCap, lampBase);
      rightArm.add(docTool);
      root.userData.toolGroup = docTool;
      root.userData.toolArm = rightArm;
      body.add(leftArm, rightArm);

      // Oval dignified head
      head.position.set(0, 0.8, 0);
      const face = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.215, 16, 14)), skinMat));
      face.scale.set(0.92, 1.08, 0.96);
      face.position.y = 0.17;
      head.add(face);

      const nose = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.058, 10, 8)), this.mat(0xd99f89, 0.82));
      nose.scale.set(0.9, 1.0, 1.25);
      nose.position.set(0, 0.16, 0.21);
      head.add(nose);

      // Double connected gold-rimmed spectacles + wise white eyebrows above rims
      const rimGeo = this.trackGeo(new THREE.TorusGeometry(0.046, 0.009, 6, 16));
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.023, 8, 8)), eyeMat);
        eye.position.set(s * 0.074, 0.23, 0.192);
        const rim = new THREE.Mesh(rimGeo, specMat);
        rim.position.set(s * 0.074, 0.23, 0.218);
        const brow = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.072, 0.02, 0.02)), beardMat);
        brow.position.set(s * 0.076, 0.295, 0.198);
        brow.rotation.z = s * -0.1;
        head.add(eye, rim, brow);
      }
      const bridge = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.06, 0.01, 0.01)), specMat);
      bridge.position.set(0, 0.235, 0.224);
      head.add(bridge);

      // Sculpted forked twin-pointed beard draped cleanly in front of collar (zero collar clipping)
      for (const s of [-1, 1]) {
        const tuft = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.088, 0.25, 8)), beardMat));
        tuft.rotation.set(Math.PI - 0.34, 0, s * -0.14);
        tuft.scale.set(1.0, 1.0, 0.62);
        tuft.position.set(s * 0.055, 0.038, 0.242);
        head.add(tuft);
        const stache = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.058, 8, 8)), beardMat);
        stache.scale.set(1.2, 0.55, 0.6);
        stache.position.set(s * 0.06, 0.115, 0.218);
        head.add(stache);
      }

      // Silver-white side & back scholarly hair fringe tucked cleanly inside beret
      const docHairBack = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.185, 12, 10)), beardMat);
      docHairBack.scale.set(0.95, 0.72, 0.85);
      docHairBack.position.set(0, 0.24, -0.05);
      head.add(docHairBack);
      for (const s of [-1, 1]) {
        const tuft = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.082, 8, 8)), beardMat);
        tuft.scale.set(0.75, 0.95, 1.0);
        tuft.position.set(s * 0.155, 0.23, -0.035);
        head.add(tuft);
      }

      // Rounded scholar velvet beret cap cleanly seated above the skull
      hat.position.set(0, 0.35, -0.015);
      hat.rotation.z = 0.11;
      const brim = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.212, 0.036, 8, 18)), hatMat);
      brim.rotation.x = Math.PI / 2;
      const dome = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.246, 16, 12)), hatMat));
      dome.scale.set(1.04, 0.6, 1.0);
      dome.position.y = 0.09;
      hat.add(brim, dome);
      head.add(hat);
      body.add(head);

      return { root, body, head, leftArm, rightArm, hat, homePos: new THREE.Vector3(), homeRotY: 0 };
    }

    if (id === 'grumpy') {
      // GRUMPY — Broad, chunky, square-shouldered barrel robe, massive jagged beard, heavy V-brows, flat-creased cap & pickaxe
      const tunicMat = this.mat(0x913226, 0.88);
      const hatMat = this.mat(0x5a251f, 0.88);
      const skinMat = this.mat(0xe7bca2, 0.85);
      const beardMat = this.mat(0xd7d1c7, 0.94);

      // Broad squat barrel hovering robe
      const robePts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.27, 0.05),
        new THREE.Vector2(0.37, 0.28),
        new THREE.Vector2(0.35, 0.56),
        new THREE.Vector2(0.28, 0.66),
        new THREE.Vector2(0, 0.66),
      ];
      body.add(this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.LatheGeometry(robePts, segs)), tunicMat)));

      // Heavy squared leather apron, wide belt & forged brass buckle
      const belt = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.365, 0.372, 0.1, segs)), beltMat);
      belt.position.y = 0.32;
      const gBuckle = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.115, 0.088, 0.032)), this.watchBrassMat);
      gBuckle.position.set(0, 0.32, 0.372);
      body.add(belt, gBuckle);

      const leftArm = this.createSimpleArm(-1, [0.33, 0.58, 0], tunicMat, skinMat, 0.088, 0.29);
      const rightArm = this.createSimpleArm(1, [0.33, 0.58, 0], tunicMat, skinMat, 0.088, 0.29);
      // Signature carved pickaxe with forged steel tapered spikes on both ends
      const steelMat = this.mat(0x61666e, 0.72);
      const shaft = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 8)), woodPropMat);
      shaft.position.set(0.09, -0.1, 0.15);
      shaft.rotation.x = 0.62;
      const headBar = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.24, 0.052, 0.055)), steelMat);
      headBar.position.set(0.09, 0.125, 0.312);
      headBar.rotation.x = 0.62;
      const grumpyTool = new THREE.Group();
      const spikeGeo = this.trackGeo(new THREE.ConeGeometry(0.032, 0.11, 6));
      for (const s of [-1, 1]) {
        const spike = new THREE.Mesh(spikeGeo, steelMat);
        spike.position.set(0.09 + s * 0.165, 0.125, 0.312);
        spike.rotation.set(0.62, 0, s * -Math.PI * 0.5);
        grumpyTool.add(spike);
      }
      grumpyTool.add(shaft, headBar);
      rightArm.add(grumpyTool);
      root.userData.toolGroup = grumpyTool;
      root.userData.toolArm = rightArm;
      body.add(leftArm, rightArm);

      // Broad stubborn head
      head.position.set(0, 0.68, 0);
      const face = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.235, 16, 12)), skinMat));
      face.scale.set(1.06, 0.96, 1.0);
      face.position.y = 0.16;
      head.add(face);

      const nose = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.075, 10, 8)), this.mat(0xd38f7c, 0.84));
      nose.scale.set(1.12, 0.9, 1.15);
      nose.position.set(0, 0.15, 0.23);
      head.add(nose);

      // Fierce thick V-angled brows sitting clearly outside face surface
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.026, 8, 8)), eyeMat);
        eye.position.set(s * 0.082, 0.215, 0.218);
        const brow = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.11, 0.036, 0.04)), beardMat);
        brow.position.set(s * 0.082, 0.262, 0.228);
        brow.rotation.z = s * -0.36;
        head.add(eye, brow);
      }

      // Massive multi-lobe bushy beard tilted cleanly forward clear of barrel chest & shoulders
      const mainBeard = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.25, 0.36, 10)), beardMat));
      mainBeard.rotation.x = Math.PI - 0.5;
      mainBeard.scale.set(1.06, 0.96, 0.52);
      mainBeard.position.set(0, 0.04, 0.3);
      head.add(mainBeard);
      for (const s of [-1, 1]) {
        const sideTuft = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.105, 0.21, 7)), beardMat);
        sideTuft.rotation.set(Math.PI - 0.42, 0, s * 0.32);
        sideTuft.scale.set(0.95, 0.95, 0.55);
        sideTuft.position.set(s * 0.165, 0.065, 0.235);
        head.add(sideTuft);
      }

      // Rugged short-cropped iron-grey hair hidden cleanly under miner cap until lifted
      const grumpyHairMat = this.mat(0x6a6660, 0.94);
      const grumpyHair = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.205, 14, 10)), grumpyHairMat);
      grumpyHair.scale.set(1.06, 0.72, 0.96);
      grumpyHair.position.set(0, 0.268, -0.025);
      head.add(grumpyHair);

      // Squat miner cap raised and widened so the skull never clips the brim or cone
      hat.position.set(0, 0.325, -0.015);
      hat.rotation.z = -0.08;
      hat.rotation.x = 0.03;
      const brim = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.255, 0.052, 8, 20)), hatMat);
      brim.rotation.x = Math.PI / 2;
      const cone = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.252, 0.35, 14)), hatMat));
      cone.position.y = 0.175;
      hat.add(brim, cone);
      head.add(hat);
      body.add(head);

      return { root, body, head, leftArm, rightArm, hat, homePos: new THREE.Vector3(), homeRotY: 0 };
    }

    if (id === 'happy') {
      // HAPPY — Round plump pear-shaped silhouette, rosy smiling cheeks, cloud-puff scalloped beard & curled mustache, jaunty pom cap
      const tunicMat = this.mat(0xb2822c, 0.84);
      const hatMat = this.mat(0x825e21, 0.84);
      const skinMat = this.mat(0xf2ccb0, 0.82);
      const beardMat = this.mat(0xf2ede4, 0.9);
      const cheekMat = this.mat(0xe3847f, 0.86);

      // Jolly spherical pot-bellied hovering robe
      const robePts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.22, 0.06),
        new THREE.Vector2(0.39, 0.32),
        new THREE.Vector2(0.36, 0.52),
        new THREE.Vector2(0.22, 0.68),
        new THREE.Vector2(0, 0.68),
      ];
      body.add(this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.LatheGeometry(robePts, segs)), tunicMat)));

      const belt = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.382, 0.382, 0.075, segs)), beltMat);
      belt.position.y = 0.33;
      const hBuckle = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.105, 0.08, 0.03)), this.watchBrassMat);
      hBuckle.position.set(0, 0.33, 0.386);
      const btnGeo = this.trackGeo(new THREE.SphereGeometry(0.026, 8, 8));
      const hBtn1 = new THREE.Mesh(btnGeo, beardMat);
      hBtn1.position.set(0, 0.45, 0.352);
      const hBtn2 = new THREE.Mesh(btnGeo, beardMat);
      hBtn2.position.set(0, 0.55, 0.318);
      body.add(belt, hBuckle, hBtn1, hBtn2);

      const leftArm = this.createSimpleArm(-1, [0.32, 0.6, 0], tunicMat, skinMat, 0.078, 0.27);
      const rightArm = this.createSimpleArm(1, [0.32, 0.6, 0], tunicMat, skinMat, 0.078, 0.27);
      body.add(leftArm, rightArm);

      head.position.set(0, 0.7, 0);
      const face = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.23, 18, 14)), skinMat));
      face.scale.set(1.04, 1.0, 1.0);
      face.position.y = 0.17;
      head.add(face);

      // Bright plump button nose & joyful rosy cheeks
      const nose = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.072, 10, 8)), this.mat(0xe09184, 0.8));
      nose.position.set(0, 0.165, 0.225);
      head.add(nose);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.025, 8, 8)), eyeMat);
        eye.position.set(s * 0.078, 0.225, 0.215);
        const cheek = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.055, 8, 8)), cheekMat);
        cheek.position.set(s * 0.135, 0.16, 0.18);
        cheek.scale.set(1.0, 0.8, 0.55);
        head.add(eye, cheek);
      }

      // Cloud-puff rounded triple-lobe beard proudly forward of the pot-belly & vest buttons
      const centerPuff = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.145, 10, 8)), beardMat);
      centerPuff.position.set(0, 0.032, 0.238);
      centerPuff.scale.set(1.18, 0.86, 0.64);
      head.add(centerPuff);
      for (const s of [-1, 1]) {
        const sidePuff = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.105, 10, 8)), beardMat);
        sidePuff.position.set(s * 0.132, 0.062, 0.205);
        sidePuff.scale.set(1.0, 0.9, 0.72);
        const stache = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.06, 8, 8)), beardMat);
        stache.position.set(s * 0.075, 0.122, 0.228);
        stache.rotation.z = s * 0.35;
        stache.scale.set(1.25, 0.55, 0.6);
        head.add(sidePuff, stache);
      }

      // Cheery fluffy snowy-white hair cap hidden cleanly under jaunty cap until lifted
      const happyHair = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.2, 14, 10)), beardMat);
      happyHair.scale.set(1.04, 0.74, 0.96);
      happyHair.position.set(0, 0.275, -0.025);
      head.add(happyHair);

      // Short jaunty peaked cap widened & raised cleanly above skull with centered pom-pom
      hat.position.set(0, 0.335, -0.015);
      hat.rotation.z = 0.09;
      const brim = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.244, 0.048, 8, 20)), hatMat);
      brim.rotation.x = Math.PI / 2;
      const cone = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.236, 0.36, 14)), hatMat));
      cone.position.y = 0.18;
      const pom = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.078, 10, 8)), beardMat);
      pom.position.set(0, 0.365, 0);
      hat.add(brim, cone, pom);
      head.add(hat);
      body.add(head);

      return { root, body, head, leftArm, rightArm, hat, homePos: new THREE.Vector3(), homeRotY: 0 };
    }

    if (id === 'bashful') {
      // BASHFUL — Slender shy teardrop silhouette, swept-side soft beard, curved modest hood cap, rosy cheeks & tiny wildflower!
      const tunicMat = this.mat(0x567048, 0.86);
      const hatMat = this.mat(0x3e5434, 0.86);
      const skinMat = this.mat(0xf2d1b8, 0.84);
      const beardMat = this.mat(0xe7e0d6, 0.92);

      // Slender hovering teardrop robe (smallest dwarf)
      const robePts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.14, 0.04),
        new THREE.Vector2(0.26, 0.28),
        new THREE.Vector2(0.23, 0.52),
        new THREE.Vector2(0.16, 0.64),
        new THREE.Vector2(0, 0.64),
      ];
      body.add(this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.LatheGeometry(robePts, segs)), tunicMat)));

      const belt = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.245, 0.252, 0.065, segs)), beltMat);
      belt.position.y = 0.3;
      const bBuckle = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.032, 0.008, 6, 12)), this.watchBrassMat);
      bBuckle.position.set(0, 0.3, 0.255);
      body.add(belt, bBuckle);

      const leftArm = this.createSimpleArm(-1, [0.22, 0.56, 0], tunicMat, skinMat, 0.06, 0.25);
      const rightArm = this.createSimpleArm(1, [0.22, 0.56, 0], tunicMat, skinMat, 0.06, 0.25);
      // Tiny carved daisy wildflower (5 cream petals + golden heart) held cleanly in left hand
      const stem = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 6)), this.mat(0x4f783b, 0.85));
      stem.position.set(-0.072, -0.19, 0.095);
      stem.rotation.x = 0.45;
      const center = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.034, 8, 8)), this.mat(0xf3d46b, 0.72));
      center.position.set(-0.072, -0.09, 0.143);
      const petalWhiteMat = this.mat(0xfbf7ee, 0.82);
      const petalGeo = this.trackGeo(new THREE.SphereGeometry(0.024, 6, 6));
      const bashfulTool = new THREE.Group();
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const pMesh = new THREE.Mesh(petalGeo, petalWhiteMat);
        pMesh.position.set(
          -0.072 + Math.cos(ang) * 0.04,
          -0.09 + Math.sin(ang) * 0.04,
          0.143
        );
        pMesh.scale.set(1.0, 1.0, 0.45);
        bashfulTool.add(pMesh);
      }
      bashfulTool.add(stem, center);
      leftArm.add(bashfulTool);
      root.userData.toolGroup = bashfulTool;
      root.userData.toolArm = leftArm;
      body.add(leftArm, rightArm);

      head.position.set(0, 0.66, 0);
      const face = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.2, 16, 12)), skinMat));
      face.scale.set(0.95, 1.0, 0.96);
      face.position.y = 0.15;
      head.add(face);

      const nose = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.056, 10, 8)), this.mat(0xe09f8e, 0.84));
      nose.position.set(0, 0.145, 0.195);
      head.add(nose);

      const blushMat = this.mat(0xe6888a, 0.86);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.023, 8, 8)), eyeMat);
        eye.position.set(s * 0.068, 0.195, 0.181);
        const brow = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.052, 0.015, 0.018)), beardMat);
        brow.position.set(s * 0.068, 0.246, 0.182);
        brow.rotation.z = s * 0.22;
        const blush = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.048, 8, 8)), blushMat);
        blush.position.set(s * 0.11, 0.14, 0.16);
        blush.scale.set(1.1, 0.72, 0.42);
        head.add(eye, brow, blush);
      }

      // Billowing soft beard centered squarely along the face axis, tilted forward cleanly clear of chest
      const beard = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.18, 0.28, 10)), beardMat));
      beard.rotation.set(Math.PI - 0.34, 0, 0);
      beard.scale.set(0.98, 0.96, 0.56);
      beard.position.set(0, 0.025, 0.215);
      head.add(beard);

      // Soft warm chestnut-auburn hair tucked neatly beneath Bashful's drooping cap
      const bashfulHairMat = this.mat(0x7c4e30, 0.92);
      const bashfulHair = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.178, 12, 10)), bashfulHairMat);
      bashfulHair.scale.set(0.95, 0.72, 0.94);
      bashfulHair.position.set(0, 0.24, -0.02);
      head.add(bashfulHair);

      // Soft curved drooping hood cap with closed crown dome & rounded tail tip
      hat.position.set(0, 0.288, -0.01);
      hat.rotation.set(0.08, 0, -0.09);
      const brim = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.212, 0.044, 8, 18)), hatMat);
      brim.rotation.x = Math.PI / 2;
      const capDome = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.2, 14, 10)), hatMat));
      capDome.scale.set(1.0, 0.72, 1.0);
      capDome.position.y = 0.02;
      const capCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.04, 0),
        new THREE.Vector3(-0.05, 0.22, -0.03),
        new THREE.Vector3(-0.18, 0.34, -0.08),
        new THREE.Vector3(-0.28, 0.28, -0.1),
      ]);
      const capTube = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.TubeGeometry(capCurve, 14, 0.122, 10, false)), hatMat));
      const capTip = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.12, 10, 8)), hatMat);
      capTip.position.set(-0.28, 0.28, -0.1);
      hat.add(brim, capDome, capTube, capTip);
      head.add(hat);
      body.add(head);

      return { root, body, head, leftArm, rightArm, hat, homePos: new THREE.Vector3(), homeRotY: 0 };
    }

    if (id === 'sleepy') {
      // SLEEPY — Slouched melting bell robe, cozy shawl, drooping half-closed eyelids, long trailing nightcap + fluffy pillow!
      const tunicMat = this.mat(0x3a6370, 0.88);
      const hatMat = this.mat(0x2a4b55, 0.88);
      const skinMat = this.mat(0xe7c3aa, 0.86);
      const beardMat = this.mat(0xddd7cc, 0.94);

      // Relaxed wide melting bell hovering robe
      const robePts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.26, 0.05),
        new THREE.Vector2(0.35, 0.22),
        new THREE.Vector2(0.29, 0.48),
        new THREE.Vector2(0.21, 0.65),
        new THREE.Vector2(0, 0.65),
      ];
      body.add(this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.LatheGeometry(robePts, segs)), tunicMat)));

      // Cozy draped shawl slimmed slightly around neck so the long beard cascades cleanly over it
      const shawl = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.205, 0.046, 8, 16)), this.mat(0x4c7c8c, 0.9));
      shawl.rotation.x = Math.PI / 2;
      shawl.position.y = 0.625;
      const robeHem = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.295, 0.018, 8, segs)), this.mat(0x4c7c8c, 0.9));
      robeHem.rotation.x = Math.PI / 2;
      robeHem.position.y = 0.095;
      body.add(shawl, robeHem);

      const leftArm = this.createSimpleArm(-1, [0.27, 0.56, 0], tunicMat, skinMat, 0.072, 0.27);
      const rightArm = this.createSimpleArm(1, [0.27, 0.56, 0], tunicMat, skinMat, 0.072, 0.27);
      // Tiny fluffy bedtime pillow with blue piping seam tucked cleanly under left arm
      const pillow = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.24, 0.16, 0.12)), this.mat(0xf2ede3, 0.95));
      pillow.position.set(-0.175, -0.18, 0.09);
      pillow.rotation.z = 0.22;
      const pillowPatch = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.11, 0.06, 0.008)), this.mat(0x4c7c8c, 0.9));
      pillowPatch.position.set(-0.175, -0.18, 0.152);
      pillowPatch.rotation.z = 0.22;
      const sleepyTool = new THREE.Group();
      sleepyTool.add(pillow, pillowPatch);
      leftArm.add(sleepyTool);
      root.userData.toolGroup = sleepyTool;
      root.userData.toolArm = leftArm;
      body.add(leftArm, rightArm);

      head.position.set(0, 0.67, 0);
      const face = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.215, 16, 12)), skinMat));
      face.scale.set(0.98, 1.0, 0.96);
      face.position.y = 0.15;
      head.add(face);

      const nose = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.064, 10, 8)), this.mat(0xd59784, 0.84));
      nose.position.set(0, 0.14, 0.205);
      head.add(nose);

      // Half-closed sleepy eyelids with crisp lash lines outside lid curvature
      for (const s of [-1, 1]) {
        const lid = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.036, 8, 8)), skinMat);
        lid.position.set(s * 0.072, 0.202, 0.19);
        lid.scale.set(1.1, 0.55, 0.6);
        const line = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.056, 0.012, 0.012)), eyeMat);
        line.position.set(s * 0.072, 0.19, 0.213);
        head.add(lid, line);
      }

      // Extra-long drooping ribbon beard draped cleanly in front of shawl & robe (zero shawl clipping)
      const beard = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.185, 0.42, 10)), beardMat));
      beard.rotation.x = Math.PI - 0.42;
      beard.scale.set(0.98, 0.96, 0.52);
      beard.position.set(0, -0.015, 0.3);
      head.add(beard);

      // Tousled ash-brown bedhead hair tucked cleanly inside Sleepy's nightcap
      const sleepyHairMat = this.mat(0x8e8072, 0.94);
      const sleepyHair = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.19, 12, 10)), sleepyHairMat);
      sleepyHair.scale.set(0.97, 0.72, 0.94);
      sleepyHair.position.set(0, 0.252, -0.025);
      head.add(sleepyHair);

      // Long trailing curling nightcap with enclosed dome crown & snug pom-pom
      hat.position.set(0, 0.308, -0.015);
      hat.rotation.z = 0.11;
      const brim = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.228, 0.048, 8, 18)), hatMat);
      brim.rotation.x = Math.PI / 2;
      const capDome = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.212, 14, 10)), hatMat));
      capDome.scale.set(1.0, 0.72, 1.0);
      capDome.position.y = 0.02;
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.03, 0),
        new THREE.Vector3(0.1, 0.18, -0.02),
        new THREE.Vector3(0.28, 0.22, -0.06),
        new THREE.Vector3(0.4, 0.06, -0.08),
      ]);
      const tail = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.TubeGeometry(tailCurve, 16, 0.1, 10, false)), hatMat));
      const pom = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.095, 10, 8)), beardMat);
      pom.position.set(0.405, 0.048, -0.08);
      hat.add(brim, capDome, tail, pom);
      head.add(hat);
      body.add(head);

      return { root, body, head, leftArm, rightArm, hat, homePos: new THREE.Vector3(), homeRotY: 0 };
    }

    if (id === 'sneezy') {
      // SNEEZY — Lean flared triangle cloak-robe, neck scarf, bright sniffly red nose, ruffled swept-back beard, handkerchief & twig broom
      const tunicMat = this.mat(0x6b4770, 0.86);
      const hatMat = this.mat(0x4e3353, 0.86);
      const skinMat = this.mat(0xefcab1, 0.84);
      const beardMat = this.mat(0xeae4db, 0.92);

      // Crisp flared triangular cloak hovering robe
      const robePts = [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.19, 0.05),
        new THREE.Vector2(0.32, 0.18),
        new THREE.Vector2(0.25, 0.48),
        new THREE.Vector2(0.19, 0.69),
        new THREE.Vector2(0, 0.69),
      ];
      body.add(this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.LatheGeometry(robePts, segs)), tunicMat)));

      // Cozy wrapped scarf around neck + twin hanging front tails
      const scarfMat = this.mat(0xc9626b, 0.88);
      const scarf = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.192, 0.04, 8, 16)), scarfMat);
      scarf.rotation.x = Math.PI / 2;
      scarf.position.y = 0.665;
      const tailL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.055, 0.18, 0.025)), scarfMat);
      tailL.position.set(0.125, 0.555, 0.205);
      tailL.rotation.z = -0.14;
      const tailR = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.05, 0.14, 0.025)), scarfMat);
      tailR.position.set(0.165, 0.585, 0.188);
      tailR.rotation.z = -0.26;
      body.add(scarf, tailL, tailR);

      const leftArm = this.createSimpleArm(-1, [0.24, 0.6, 0], tunicMat, skinMat, 0.064, 0.27);
      // Tiny white handkerchief clutched cleanly in left hand
      const hanky = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.12, 0.12, 0.025)), this.mat(0xf5f2eb, 0.92));
      hanky.position.set(-0.075, -0.245, 0.085);
      hanky.rotation.set(0.3, 0.2, 0.4);
      leftArm.add(hanky);

      const rightArm = this.createSimpleArm(1, [0.24, 0.6, 0], tunicMat, skinMat, 0.064, 0.27);
      // Old-fashioned broad stitched hay/straw broom aligned cleanly on handle pivot
      const broomPivot = new THREE.Group();
      broomPivot.position.set(0.115, -0.15, 0.08);
      broomPivot.rotation.z = -0.16;

      const handle = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.021, 0.026, 0.74, 8)),
        woodPropMat
      );
      handle.position.set(0, 0.02, 0);

      // Cached procedural vertical hay/straw bristle texture for authentic stalk detail
      const hayCanvas = document.createElement('canvas');
      hayCanvas.width = 64;
      hayCanvas.height = 64;
      const hCtx = hayCanvas.getContext('2d');
      if (hCtx) {
        hCtx.fillStyle = '#c8a354';
        hCtx.fillRect(0, 0, 64, 64);
        for (let i = 0; i < 64; i += 2) {
          const shade = i % 6 === 0 ? '#a67f34' : i % 4 === 0 ? '#dfbe70' : '#bc9445';
          hCtx.fillStyle = shade;
          hCtx.fillRect(i, 0, 1.5, 64);
        }
        // Subtle darker wear near the sweeping bottom edge
        const wearGrad = hCtx.createLinearGradient(0, 38, 0, 64);
        wearGrad.addColorStop(0, 'rgba(72, 48, 22, 0)');
        wearGrad.addColorStop(1, 'rgba(72, 48, 22, 0.34)');
        hCtx.fillStyle = wearGrad;
        hCtx.fillRect(0, 38, 64, 26);
      }
      const hayTex = new THREE.CanvasTexture(hayCanvas);
      hayTex.colorSpace = THREE.SRGBColorSpace;
      this.textures.push(hayTex);
      const hayMainMat = this.isMobile
        ? new THREE.MeshStandardMaterial({ map: hayTex, roughness: 0.96, metalness: 0.0 })
        : new THREE.MeshPhysicalMaterial({ map: hayTex, roughness: 0.94, metalness: 0.0, sheen: 0.2, sheenColor: new THREE.Color(0xe6cf93) });
      this.materials.push(hayMainMat);
      const haySideMat = this.mat(0xb89042, 0.96);
      const hempMat = this.mat(0x6c4827, 0.95);

      // Double twine shoulder wraps binding the gathered hay onto the handle tip
      const neckWrapTop = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.056, 0.015, 7, 14)),
        hempMat
      );
      neckWrapTop.position.set(0, -0.255, 0);
      neckWrapTop.rotation.x = Math.PI * 0.5;
      neckWrapTop.scale.set(1.25, 0.72, 1.0);

      const neckWrapBot = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.068, 0.014, 7, 14)),
        hempMat
      );
      neckWrapBot.position.set(0, -0.285, 0);
      neckWrapBot.rotation.x = Math.PI * 0.5;
      neckWrapBot.scale.set(1.32, 0.68, 1.0);

      // Broad flattened main golden hay fan (~0.49m wide x ~0.14m thick)
      const bristles = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.052, 0.165, 0.28, 14)),
        hayMainMat
      );
      bristles.position.set(0, -0.40, 0);
      bristles.scale.set(1.48, 1.0, 0.44);

      // Flared outer left & right straw sheaves for an authentic hand-bundled antique fan silhouette
      const tuftGeo = this.trackGeo(new THREE.CylinderGeometry(0.022, 0.072, 0.26, 8));
      const tuftL = new THREE.Mesh(tuftGeo, haySideMat);
      tuftL.position.set(-0.145, -0.395, 0);
      tuftL.rotation.z = -0.26;
      tuftL.scale.set(1.12, 1.0, 0.48);

      const tuftR = new THREE.Mesh(tuftGeo, haySideMat);
      tuftR.position.set(0.145, -0.395, 0);
      tuftR.rotation.z = 0.26;
      tuftR.scale.set(1.12, 1.0, 0.48);

      // Two horizontal stitched cord rows holding the wide hay fan flat like a classic farm broom
      const stitchRowUpper = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.295, 0.016, 0.082)),
        hempMat
      );
      stitchRowUpper.position.set(0, -0.345, 0);

      const stitchRowLower = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.395, 0.016, 0.098)),
        hempMat
      );
      stitchRowLower.position.set(0, -0.425, 0);

      const broomVisual = new THREE.Group();
      broomVisual.add(
        handle,
        neckWrapTop,
        neckWrapBot,
        bristles,
        tuftL,
        tuftR,
        stitchRowUpper,
        stitchRowLower
      );

      // Detailed heirloom wooden-and-forged-iron garden rake (swapped in during flower/veggie modes)
      const rakeVisual = new THREE.Group();
      rakeVisual.visible = false;

      // Turned ash-wood shaft with ergonomic swell, tapered collar neck & rounded pommel knob
      const ashCanvas = document.createElement('canvas');
      ashCanvas.width = 64;
      ashCanvas.height = 128;
      const aCtx = ashCanvas.getContext('2d');
      if (aCtx) {
        aCtx.fillStyle = '#9b7448';
        aCtx.fillRect(0, 0, 64, 128);
        for (let x = 0; x < 64; x += 2) {
          const wave = Math.sin(x * 0.45) * 14;
          aCtx.fillStyle = x % 4 === 0 ? '#7d5932' : '#b28959';
          aCtx.globalAlpha = 0.34;
          aCtx.fillRect(x, 0, 1.5, 128);
          aCtx.fillStyle = '#5f4022';
          aCtx.globalAlpha = 0.14;
          aCtx.fillRect((x + wave + 64) % 64, 0, 1, 128);
        }
        aCtx.globalAlpha = 1.0;
        // Darker hand-worn patina mid-shaft
        const gripGrad = aCtx.createLinearGradient(0, 32, 0, 96);
        gripGrad.addColorStop(0, 'rgba(42,26,12,0)');
        gripGrad.addColorStop(0.5, 'rgba(42,26,12,0.18)');
        gripGrad.addColorStop(1, 'rgba(42,26,12,0)');
        aCtx.fillStyle = gripGrad;
        aCtx.fillRect(0, 32, 64, 64);
      }
      const ashTex = new THREE.CanvasTexture(ashCanvas);
      ashTex.colorSpace = THREE.SRGBColorSpace;
      ashTex.wrapS = THREE.RepeatWrapping;
      ashTex.wrapT = THREE.RepeatWrapping;
      this.textures.push(ashTex);
      const ashWoodMat = new THREE.MeshStandardMaterial({
        map: ashTex,
        roughness: 0.72,
        metalness: 0.02,
      });
      this.materials.push(ashWoodMat);

      const forgedIronMat = this.isMobile
        ? new THREE.MeshStandardMaterial({ color: 0x3b3e42, roughness: 0.52, metalness: 0.78 })
        : new THREE.MeshPhysicalMaterial({
            color: 0x3b3e42,
            roughness: 0.44,
            metalness: 0.84,
            clearcoat: 0.15,
            clearcoatRoughness: 0.55,
          });
      this.materials.push(forgedIronMat);
      const wornSteelTipMat = new THREE.MeshStandardMaterial({
        color: 0x8c9298,
        roughness: 0.34,
        metalness: 0.88,
      });
      const brassMat = new THREE.MeshStandardMaterial({
        color: 0xc99c46,
        roughness: 0.36,
        metalness: 0.85,
      });
      const leatherMat = new THREE.MeshStandardMaterial({
        color: 0x4f301b,
        roughness: 0.86,
        metalness: 0.04,
      });
      this.materials.push(wornSteelTipMat, brassMat, leatherMat);

      const shaftPts = [
        new THREE.Vector2(0.0, -0.34),
        new THREE.Vector2(0.024, -0.34),
        new THREE.Vector2(0.026, -0.22),
        new THREE.Vector2(0.024, 0.05),
        new THREE.Vector2(0.028, 0.24),
        new THREE.Vector2(0.025, 0.36),
        new THREE.Vector2(0.032, 0.41),
        new THREE.Vector2(0.027, 0.445),
        new THREE.Vector2(0.0, 0.455),
      ];
      const rakeShaft = new THREE.Mesh(
        this.trackGeo(new THREE.LatheGeometry(shaftPts, 10)),
        ashWoodMat
      );
      rakeVisual.add(rakeShaft);

      // Upper brass grip ferrule + leather hanging loop at the pommel
      const gripBand = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.0285, 0.0285, 0.032, 10)),
        brassMat
      );
      gripBand.position.set(0, 0.34, 0);
      const loopCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.018, 0.425, 0),
        new THREE.Vector3(-0.046, 0.47, 0.012),
        new THREE.Vector3(0, 0.515, 0.018),
        new THREE.Vector3(0.046, 0.47, 0.012),
        new THREE.Vector3(0.018, 0.425, 0),
      ]);
      const hangLoop = new THREE.Mesh(
        this.trackGeo(new THREE.TubeGeometry(loopCurve, 12, 0.0045, 6, false)),
        leatherMat
      );
      rakeVisual.add(gripBand, hangLoop);

      // Stepped forged-iron socket ferrule + mounting collar + 4 brass/copper rivet studs
      const ferruleUpper = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.032, 0.035, 0.11, 10)),
        forgedIronMat
      );
      ferruleUpper.position.set(0, -0.34, 0);
      const ferruleLip = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.036, 0.0085, 7, 14)),
        forgedIronMat
      );
      ferruleLip.rotation.x = Math.PI / 2;
      ferruleLip.position.set(0, -0.285, 0);
      const collarRing = new THREE.Mesh(
        this.trackGeo(new THREE.TorusGeometry(0.038, 0.009, 7, 14)),
        forgedIronMat
      );
      collarRing.rotation.x = Math.PI / 2;
      collarRing.position.set(0, -0.388, 0);
      rakeVisual.add(ferruleUpper, ferruleLip, collarRing);

      const rivetGeo = this.trackGeo(new THREE.SphereGeometry(0.0072, 6, 5));
      for (const ry of [-0.31, -0.365]) {
        for (const side of [-1, 1]) {
          const rivet = new THREE.Mesh(rivetGeo, brassMat);
          rivet.position.set(side * 0.033, ry, 0);
          rakeVisual.add(rivet);
        }
      }

      // Twin forged-iron curved Y-brace swan-neck struts spanning collar -> crossbar shoulders
      for (const side of [-1, 1]) {
        const braceCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.025, -0.32, 0),
          new THREE.Vector3(side * 0.088, -0.348, 0.012),
          new THREE.Vector3(side * 0.165, -0.402, 0.022),
          new THREE.Vector3(side * 0.205, -0.432, 0.028),
        ]);
        const brace = new THREE.Mesh(
          this.trackGeo(new THREE.TubeGeometry(braceCurve, 10, 0.0095, 7, false)),
          forgedIronMat
        );
        rakeVisual.add(brace);

        // Small triangular gusset pin connecting brace to crossbar
        const pin = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.022, 6)),
          brassMat
        );
        pin.rotation.x = Math.PI / 2;
        pin.position.set(side * 0.205, -0.434, 0.036);
        rakeVisual.add(pin);
      }

      // Curved central swan-neck tang connecting socket to forged crossbar boss
      const neckCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.39, 0),
        new THREE.Vector3(0, -0.415, 0.015),
        new THREE.Vector3(0, -0.438, 0.032),
      ]);
      const neckTang = new THREE.Mesh(
        this.trackGeo(new THREE.TubeGeometry(neckCurve, 6, 0.014, 8, false)),
        forgedIronMat
      );
      rakeVisual.add(neckTang);

      // Heavy beveled forged-iron crossbar head (0.56m wide) + wooden stiffening spine + end caps
      const headWidth = 0.56;
      const headY = -0.438;
      const headZ = 0.034;
      const crossBar = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(headWidth, 0.034, 0.028)),
        forgedIronMat
      );
      crossBar.position.set(0, headY, headZ);

      const spineTrim = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(headWidth - 0.06, 0.014, 0.034)),
        ashWoodMat
      );
      spineTrim.position.set(0, headY + 0.012, headZ);

      const centerBoss = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.062, 0.044, 0.038)),
        forgedIronMat
      );
      centerBoss.position.set(0, headY, headZ);
      rakeVisual.add(crossBar, spineTrim, centerBoss);

      const capGeo = this.trackGeo(new THREE.CylinderGeometry(0.019, 0.019, 0.034, 8));
      for (const side of [-1, 1]) {
        const cap = new THREE.Mesh(capGeo, forgedIronMat);
        cap.rotation.z = Math.PI / 2;
        cap.position.set(side * (headWidth * 0.5), headY, headZ);
        const capBolt = new THREE.Mesh(rivetGeo, brassMat);
        capBolt.position.set(side * (headWidth * 0.5 + 0.014), headY, headZ);
        rakeVisual.add(cap, capBolt);
      }

      // 11 individually curved tapering forged-iron tines with worn steel ground tips!
      const tineCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, -0.042, 0.016),
        new THREE.Vector3(0, -0.088, 0.01),
        new THREE.Vector3(0, -0.118, -0.014),
      ]);
      const tineGeo = this.trackGeo(new THREE.TubeGeometry(tineCurve, 8, 0.0085, 6, false));
      const tineShoulderGeo = this.trackGeo(new THREE.BoxGeometry(0.02, 0.022, 0.024));
      const tineTipGeo = this.trackGeo(new THREE.ConeGeometry(0.0088, 0.026, 6));
      const tineCount = 11;
      for (let ti = 0; ti < tineCount; ti++) {
        const tx = ((ti / (tineCount - 1)) - 0.5) * (headWidth - 0.056);
        const tine = new THREE.Mesh(tineGeo, forgedIronMat);
        tine.position.set(tx, headY - 0.006, headZ + 0.004);
        const shoulder = new THREE.Mesh(tineShoulderGeo, forgedIronMat);
        shoulder.position.set(tx, headY - 0.012, headZ + 0.008);
        const tip = new THREE.Mesh(tineTipGeo, wornSteelTipMat);
        tip.position.set(tx, headY - 0.128, headZ - 0.018);
        tip.rotation.x = Math.PI + 0.52;
        rakeVisual.add(tine, shoulder, tip);
      }

      const rakeHeadTip = new THREE.Object3D();
      rakeHeadTip.position.set(0, headY - 0.12, headZ);
      rakeVisual.add(rakeHeadTip);

      broomPivot.add(broomVisual, rakeVisual);

      const sneezyBroom = new THREE.Group();
      sneezyBroom.add(broomPivot);
      rightArm.add(sneezyBroom);
      this.sneezyBroomGroup = sneezyBroom;
      this.sneezyBroomVisual = broomVisual;
      this.sneezyRakeVisual = rakeVisual;
      this.sneezyBroomBristles = bristles;
      this.sneezyRakeHeadTip = rakeHeadTip;
      root.userData.toolGroup = sneezyBroom;
      root.userData.toolArm = rightArm;
      body.add(leftArm, rightArm);

      head.position.set(0, 0.72, 0);
      const face = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.21, 16, 12)), skinMat));
      face.scale.set(0.95, 1.04, 0.96);
      face.position.y = 0.16;
      head.add(face);

      // Iconic prominent upturned red sniffly nose!
      const nose = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.082, 12, 10)), this.mat(0xc95652, 0.72));
      nose.position.set(0, 0.16, 0.218);
      nose.scale.set(0.95, 1.0, 1.25);
      head.add(nose);

      const sniffCheekMat = this.mat(0xe08e8a, 0.86);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.024, 8, 8)), eyeMat);
        eye.position.set(s * 0.072, 0.22, 0.188);
        const cheek = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.044, 8, 8)), sniffCheekMat);
        cheek.position.set(s * 0.115, 0.155, 0.172);
        cheek.scale.set(1.0, 0.68, 0.42);
        head.add(eye, cheek);
      }

      // Ruffled beard flared cleanly forward in front of neck scarf (zero scarf clipping)
      const beard = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.205, 0.26, 9)), beardMat));
      beard.rotation.set(Math.PI - 0.38, 0, 0);
      beard.scale.set(1.06, 0.98, 0.54);
      beard.position.set(0, 0.052, 0.248);
      head.add(beard);

      // Warm ginger-copper tousled hair hidden cleanly under Sneezy's pointed cap
      const sneezyHairMat = this.mat(0xaa5528, 0.9);
      const sneezyHair = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.188, 12, 10)), sneezyHairMat);
      sneezyHair.scale.set(0.95, 0.74, 0.94);
      sneezyHair.position.set(0, 0.266, -0.022);
      head.add(sneezyHair);

      // Jaunty angled pointed cap raised cleanly above skull so brim never clips back/side
      hat.position.set(0, 0.325, -0.015);
      hat.rotation.set(-0.12, 0, -0.1);
      const brim = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.222, 0.046, 8, 18)), hatMat);
      brim.rotation.x = Math.PI / 2;
      const cone = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.216, 0.48, 12)), hatMat));
      cone.position.y = 0.23;
      hat.add(brim, cone);
      head.add(hat);
      body.add(head);

      return { root, body, head, leftArm, rightArm, hat, homePos: new THREE.Vector3(), homeRotY: 0 };
    }

    // DOPEY — Oversized baggy bell tunic, beardless youthful face, HUGE flared ears, giant floppy S-curved cap & glowing gem!
    const tunicMat = this.mat(0x476f4a, 0.86);
    const hatMat = this.mat(0x735280, 0.85);
    const skinMat = this.mat(0xf2cfb4, 0.82);

    // Playful oversized billowing tunic robe
    const robePts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.24, 0.05),
      new THREE.Vector2(0.35, 0.2),
      new THREE.Vector2(0.2, 0.44),
      new THREE.Vector2(0.21, 0.66),
      new THREE.Vector2(0, 0.66),
    ];
    body.add(this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.LatheGeometry(robePts, segs)), tunicMat)));

    const belt = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.215, 0.218, 0.075, segs)), beltMat);
    belt.position.y = 0.43;
    const dBuckle = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.09, 0.072, 0.028)), this.watchBrassMat);
    dBuckle.position.set(0, 0.43, 0.222);
    const dBtnGeo = this.trackGeo(new THREE.SphereGeometry(0.025, 8, 8));
    const dBtn1 = new THREE.Mesh(dBtnGeo, woodPropMat);
    dBtn1.position.set(0, 0.52, 0.21);
    const dBtn2 = new THREE.Mesh(dBtnGeo, woodPropMat);
    dBtn2.position.set(0, 0.6, 0.208);
    body.add(belt, dBuckle, dBtn1, dBtn2);

    // Slightly oversized flapping sleeves
    const leftArm = this.createSimpleArm(-1, [0.23, 0.6, 0], tunicMat, skinMat, 0.082, 0.3);
    const rightArm = this.createSimpleArm(1, [0.23, 0.6, 0], tunicMat, skinMat, 0.082, 0.3);
    // Glowing little crystal gem cradled cleanly in right hand
    const gem = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.068, 0)),
      this.mat(0x7ee8fa, 0.3, { emissive: 0x4bc5e8, emissiveIntensity: 0.45 })
    );
    gem.position.set(0.078, -0.29, 0.095);
    const dopeyTool = new THREE.Group();
    dopeyTool.add(gem);
    rightArm.add(dopeyTool);
    root.userData.toolGroup = dopeyTool;
    root.userData.toolArm = rightArm;
    body.add(leftArm, rightArm);

    head.position.set(0, 0.68, 0);
    const face = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.215, 16, 14)), skinMat));
    face.scale.set(0.92, 1.05, 0.94);
    face.position.y = 0.16;
    head.add(face);

    const nose = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.056, 10, 8)), this.mat(0xe09f8d, 0.82));
    nose.position.set(0, 0.16, 0.205);
    head.add(nose);

    // Beardless joyful tiny grin clearing chin surface cleanly
    const grin = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.044, 0.01, 6, 12, Math.PI)),
      this.mat(0xb84c4c, 0.78)
    );
    grin.position.set(0, 0.095, 0.198);
    grin.rotation.z = Math.PI;
    head.add(grin);

    // HUGE adorable comical flared ears with soft inner hollows below the hat brim!
    const earInnerMat = this.mat(0xdc9d90, 0.88);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.028, 8, 8)), eyeMat);
      eye.position.set(s * 0.072, 0.215, 0.19);
      const earOuter = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.115, 12, 10)), skinMat));
      earOuter.position.set(s * 0.255, 0.14, -0.01);
      earOuter.scale.set(0.56, 0.96, 0.42);
      earOuter.rotation.z = s * -0.22;
      const earInner = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.068, 8, 8)), earInnerMat);
      earInner.position.set(s * 0.258, 0.135, 0.028);
      earInner.scale.set(0.45, 0.78, 0.25);
      earInner.rotation.z = s * -0.22;
      head.add(eye, earOuter, earInner);
    }

    // Extra-tall goofy S-curved floppy wizard-gnome cap with closed crown dome & cap tip
    hat.position.set(0, 0.325, -0.015);
    hat.rotation.z = 0.08;
    const brim = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.215, 0.046, 8, 18)), hatMat);
    brim.rotation.x = Math.PI / 2;
    const capDome = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.2, 14, 10)), hatMat));
    capDome.scale.set(1.0, 0.72, 1.0);
    capDome.position.y = 0.02;
    const capCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.03, 0),
      new THREE.Vector3(0.04, 0.28, -0.04),
      new THREE.Vector3(-0.08, 0.48, -0.14),
      new THREE.Vector3(0.08, 0.56, -0.28),
    ]);
    const capTube = this.addShadow(new THREE.Mesh(this.trackGeo(new THREE.TubeGeometry(capCurve, 18, 0.118, 10, false)), hatMat));
    const tip = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.112, 10, 8)), hatMat);
    tip.position.set(0.08, 0.56, -0.28);
    hat.add(brim, capDome, capTube, tip);
    head.add(hat);
    body.add(head);

    return { root, body, head, leftArm, rightArm, hat, homePos: new THREE.Vector3(), homeRotY: 0 };
  }

  private buildSparkPool(): void {
    const count = 24;
    for (let i = 0; i < 4; i++) {
      const posArr = new Float32Array(count * 3);
      const velArr = new Float32Array(count * 3);
      const geo = this.trackGeo(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      const points = new THREE.Points(geo, this.sparkMat);
      points.visible = false;
      this.group.add(points);
      this.sparks.push({
        points,
        geo,
        posArr,
        velArr,
        age: 0,
        life: 0.75,
        active: false,
      });
    }
  }

  private spawnSpark(origin: THREE.Vector3, count = 24): void {
    const burst = this.sparks.find((s) => !s.active) ?? this.sparks[0];
    burst.active = true;
    burst.age = 0;
    burst.life = 0.7;
    burst.points.visible = true;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 0.65 + Math.random() * 1.4;
      const b = i * 3;
      burst.posArr[b] = origin.x;
      burst.posArr[b + 1] = origin.y + 0.15;
      burst.posArr[b + 2] = origin.z;
      burst.velArr[b] = Math.cos(ang) * spd;
      burst.velArr[b + 1] = 1.2 + Math.random() * 1.9;
      burst.velArr[b + 2] = Math.sin(ang) * spd;
    }
    (burst.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  private buildDanceSparkPool(): void {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const cx = size * 0.5;
      const g = ctx.createRadialGradient(cx, cx, 1, cx, cx, cx * 0.92);
      g.addColorStop(0.0, 'rgba(255, 250, 224, 1.0)');
      g.addColorStop(0.28, 'rgba(255, 224, 128, 0.86)');
      g.addColorStop(0.65, 'rgba(255, 198, 86, 0.22)');
      g.addColorStop(1.0, 'rgba(255, 198, 86, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
      // Tiny crisp 4-point star flare
      ctx.fillStyle = 'rgba(255, 252, 236, 0.85)';
      ctx.beginPath();
      ctx.ellipse(cx, cx, cx * 0.72, cx * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx, cx, cx * 0.09, cx * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);

    const mat = new THREE.PointsMaterial({
      size: this.isMobile ? 0.068 : 0.088,
      sizeAttenuation: true,
      map: tex,
      color: 0xffe696,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.materials.push(mat);

    for (let i = 0; i < DANCE_SPARK_COUNT; i++) {
      this.danceSparkPosArr[i * 3 + 1] = -999;
      this.danceSparks.push({ age: 0, life: 0.9, vx: 0, vy: 0, vz: 0, active: false });
    }

    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(this.danceSparkPosArr, 3));
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 14;
    this.danceSparkGeo = geo;
    this.danceSparkPoints = pts;
    this.group.add(pts);
  }

  private spawnDanceSparkAround(origin: THREE.Vector3, radius = 0.62): void {
    const idx = this.danceSparks.findIndex((s) => !s.active);
    if (idx === -1) return;
    const s = this.danceSparks[idx];
    const ang = Math.random() * Math.PI * 2;
    const r = radius * (0.55 + Math.random() * 0.65);
    s.active = true;
    s.age = 0;
    s.life = 0.65 + Math.random() * 0.55;
    s.vx = -Math.sin(ang) * 0.28 + (Math.random() - 0.5) * 0.16;
    s.vy = 0.42 + Math.random() * 0.48;
    s.vz = Math.cos(ang) * 0.28 + (Math.random() - 0.5) * 0.16;
    const b = idx * 3;
    this.danceSparkPosArr[b] = origin.x + Math.cos(ang) * r;
    this.danceSparkPosArr[b + 1] = origin.y + 0.18 + Math.random() * 0.95;
    this.danceSparkPosArr[b + 2] = origin.z + Math.sin(ang) * r;
  }

  private updateDanceSparks(dt: number): void {
    if (!this.danceSparkGeo || !this.danceSparkPoints) return;

    let anyDancer = false;
    this.danceSparkCooldown -= dt;
    const shouldEmit = this.danceSparkCooldown <= 0;

    if ((this.snowWhiteDancing || this.boardDanceActive) && this.snowWhite) {
      anyDancer = true;
      if (shouldEmit) {
        this.spawnDanceSparkAround(this.snowWhite.root.position, 0.72);
        this.spawnDanceSparkAround(this.snowWhite.root.position, 0.58);
        if (this.boardDanceActive) {
          const picked = this.dwarfs[Math.floor(Math.random() * this.dwarfs.length)];
          if (picked && picked.root.visible) {
            this.spawnDanceSparkAround(picked.root.position, 0.48);
          }
        }
      }
    }

    const social = this.socialScene;
    if (social && social.kind === 'circle-dance' && social.dwarfB) {
      anyDancer = true;
      if (shouldEmit) {
        this.spawnDanceSparkAround(social.dwarfA.root.position, 0.5);
        this.spawnDanceSparkAround(social.dwarfB.root.position, 0.5);
      }
    } else if (social && social.kind === 'sw-dance' && this.snowWhite) {
      anyDancer = true;
      if (shouldEmit) {
        this.spawnDanceSparkAround(this.snowWhite.root.position, 0.68);
        this.spawnDanceSparkAround(social.dwarfA.root.position, 0.48);
      }
    }

    if (shouldEmit && anyDancer) {
      this.danceSparkCooldown = 0.085;
    }

    let changed = false;
    for (let i = 0; i < DANCE_SPARK_COUNT; i++) {
      const s = this.danceSparks[i];
      if (!s.active) continue;
      changed = true;
      s.age += dt;
      const b = i * 3;
      if (s.age >= s.life) {
        s.active = false;
        this.danceSparkPosArr[b + 1] = -999;
        continue;
      }
      const drag = 1 - Math.min(0.9, dt * 1.4);
      s.vx *= drag;
      s.vz *= drag;
      this.danceSparkPosArr[b] += s.vx * dt;
      this.danceSparkPosArr[b + 1] += s.vy * dt;
      this.danceSparkPosArr[b + 2] += s.vz * dt;
    }
    if (changed || shouldEmit) {
      (this.danceSparkGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private buildPipeSparkPool(): void {
    const mat = new THREE.PointsMaterial({
      size: this.isMobile ? 0.042 : 0.056,
      sizeAttenuation: true,
      color: 0xff9438,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.materials.push(mat);
    this.pipeSparkMat = mat;

    for (let i = 0; i < 12; i++) {
      this.pipeSparkPosArr[i * 3 + 1] = -999;
    }
    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(this.pipeSparkPosArr, 3));
    const pts = new THREE.Points(geo, mat);
    pts.visible = false;
    pts.frustumCulled = false;
    pts.renderOrder = 15;
    this.pipeSparkGeo = geo;
    this.pipeSparkPoints = pts;
    this.group.add(pts);
  }

  private spawnPipeFireSparks(origin: THREE.Vector3): void {
    if (!this.pipeSparkPoints || !this.pipeSparkGeo || !this.pipeSparkMat) return;
    this.pipeSparkAge = 0;
    this.pipeSparkLife = 0.48;
    this.pipeSparkPoints.visible = true;
    this.pipeSparkMat.opacity = 1;
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      const spd = 0.14 + Math.random() * 0.24;
      const b = i * 3;
      this.pipeSparkPosArr[b] = origin.x + (Math.random() - 0.5) * 0.018;
      this.pipeSparkPosArr[b + 1] = origin.y + 0.01;
      this.pipeSparkPosArr[b + 2] = origin.z + (Math.random() - 0.5) * 0.018;
      this.pipeSparkVelArr[b] = Math.cos(ang) * spd;
      this.pipeSparkVelArr[b + 1] = 0.34 + Math.random() * 0.46;
      this.pipeSparkVelArr[b + 2] = Math.sin(ang) * spd;
    }
    (this.pipeSparkGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  private updatePipeFireSparks(dt: number): void {
    if (!this.pipeSparkPoints || !this.pipeSparkGeo || !this.pipeSparkMat) return;
    if (this.pipeSparkAge >= this.pipeSparkLife) return;
    this.pipeSparkAge += dt;
    if (this.pipeSparkAge >= this.pipeSparkLife) {
      this.pipeSparkPoints.visible = false;
      this.pipeSparkMat.opacity = 0;
      return;
    }
    const u = this.pipeSparkAge / this.pipeSparkLife;
    this.pipeSparkMat.opacity = Math.max(0, (1 - u) * (1 - u * 0.4));
    for (let i = 0; i < 12; i++) {
      const b = i * 3;
      this.pipeSparkVelArr[b + 1] -= 1.45 * dt;
      this.pipeSparkPosArr[b] += this.pipeSparkVelArr[b] * dt;
      this.pipeSparkPosArr[b + 1] += this.pipeSparkVelArr[b + 1] * dt;
      this.pipeSparkPosArr[b + 2] += this.pipeSparkVelArr[b + 2] * dt;
    }
    (this.pipeSparkGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  private buildDustMotePool(): void {
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const cx = size * 0.5;
      const g = ctx.createRadialGradient(cx, cx, 1, cx, cx, cx * 0.9);
      g.addColorStop(0.0, 'rgba(232, 212, 174, 0.92)');
      g.addColorStop(0.55, 'rgba(214, 194, 156, 0.48)');
      g.addColorStop(1.0, 'rgba(214, 194, 156, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);

    const mat = new THREE.PointsMaterial({
      size: this.isMobile ? 0.068 : 0.086,
      sizeAttenuation: true,
      map: tex,
      color: 0xead8b5,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    this.materials.push(mat);

    for (let i = 0; i < DUST_MOTE_COUNT; i++) {
      this.dustMotePosArr[i * 3 + 1] = -999;
      this.dustMotes.push({ age: 0, life: 1.0, vx: 0, vy: 0, vz: 0, active: false });
    }
    const geo = this.trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(this.dustMotePosArr, 3));
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 13;
    this.dustMoteGeo = geo;
    this.dustMotePoints = pts;
    this.group.add(pts);
  }

  private spawnDustMotes(origin: THREE.Vector3, count = 2, burst = false): void {
    let spawned = 0;
    for (let i = 0; i < DUST_MOTE_COUNT && spawned < count; i++) {
      const m = this.dustMotes[i];
      if (m.active) continue;
      m.active = true;
      m.age = 0;
      m.life = burst ? 1.0 + Math.random() * 0.75 : 0.95 + Math.random() * 0.6;
      const ang = Math.random() * Math.PI * 2;
      const spd = burst ? 0.45 + Math.random() * 0.8 : 0.16 + Math.random() * 0.28;
      m.vx = Math.cos(ang) * spd;
      m.vy = burst ? 0.25 + Math.random() * 0.9 : 0.22 + Math.random() * 0.34;
      m.vz = Math.sin(ang) * spd;
      const spread = burst ? 0.22 : 0.18;
      const b = i * 3;
      this.dustMotePosArr[b] = origin.x + (Math.random() - 0.5) * spread;
      this.dustMotePosArr[b + 1] = origin.y + (Math.random() - 0.2) * (burst ? 0.16 : 0.05);
      this.dustMotePosArr[b + 2] = origin.z + (Math.random() - 0.5) * spread;
      spawned++;
    }
  }

  private updateDustMotes(dt: number): void {
    if (!this.dustMoteGeo || !this.dustMotePoints) return;
    let changed = false;
    for (let i = 0; i < DUST_MOTE_COUNT; i++) {
      const m = this.dustMotes[i];
      if (!m.active) continue;
      changed = true;
      m.age += dt;
      const b = i * 3;
      if (m.age >= m.life) {
        m.active = false;
        this.dustMotePosArr[b + 1] = -999;
        continue;
      }
      const drag = 1 - Math.min(0.9, dt * 1.85);
      m.vx *= drag;
      m.vz *= drag;
      m.vy -= 0.42 * dt;
      m.vy *= 1 - Math.min(0.5, dt * 0.6);
      this.dustMotePosArr[b] += m.vx * dt;
      this.dustMotePosArr[b + 1] = Math.max(0.02, this.dustMotePosArr[b + 1] + m.vy * dt);
      this.dustMotePosArr[b + 2] += m.vz * dt;
    }
    if (changed) {
      (this.dustMoteGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private buildCrackResources(): void {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const cx = size * 0.5;
      const cy = size * 0.5;

      // Soft warm bruised halo around the gouge
      const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46);
      halo.addColorStop(0, 'rgba(30, 18, 10, 0.72)');
      halo.addColorStop(0.45, 'rgba(58, 36, 20, 0.34)');
      halo.addColorStop(1, 'rgba(58, 36, 20, 0.0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, 46, 0, Math.PI * 2);
      ctx.fill();

      // Radiating jagged wood cracks with faint pale splinter rims
      const branches = [
        { ang: 0.18, len: 108, w: 3.4 },
        { ang: 1.04, len: 86, w: 2.8 },
        { ang: 1.92, len: 102, w: 3.2 },
        { ang: 2.88, len: 74, w: 2.5 },
        { ang: 3.74, len: 112, w: 3.6 },
        { ang: 4.62, len: 82, w: 2.6 },
        { ang: 5.42, len: 96, w: 3.0 },
      ];
      for (let i = 0; i < branches.length; i++) {
        const b = branches[i];
        const pts: Array<[number, number]> = [[cx, cy]];
        let rx = cx;
        let ry = cy;
        let curAng = b.ang;
        const steps = 6;
        for (let s = 1; s <= steps; s++) {
          const stepLen = b.len / steps;
          curAng += (Math.sin(i * 4.1 + s * 2.7) * 0.32);
          rx += Math.cos(curAng) * stepLen;
          ry += Math.sin(curAng) * stepLen;
          pts.push([rx, ry]);
        }

        // Subtle lighter torn-wood rim for readability on both light & dark wood
        ctx.strokeStyle = 'rgba(218, 190, 146, 0.42)';
        ctx.lineWidth = b.w + 2.2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s][0], pts[s][1]);
        ctx.stroke();

        // Deep dark split crack line
        ctx.strokeStyle = 'rgba(20, 11, 6, 0.94)';
        ctx.lineWidth = b.w;
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let s = 1; s < pts.length; s++) ctx.lineTo(pts[s][0], pts[s][1]);
        ctx.stroke();

        // Fine offshoot hairline crack
        if (i % 2 === 0 && pts.length > 3) {
          const fork = pts[3];
          const fAng = curAng + (i % 4 === 0 ? 0.65 : -0.65);
          ctx.strokeStyle = 'rgba(24, 14, 8, 0.78)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(fork[0], fork[1]);
          ctx.lineTo(fork[0] + Math.cos(fAng) * 26, fork[1] + Math.sin(fAng) * 26);
          ctx.stroke();
        }
      }

      // Sharp central chisel-shaped pickaxe impact dent
      ctx.fillStyle = 'rgba(14, 7, 3, 0.96)';
      ctx.beginPath();
      ctx.moveTo(cx - 19, cy - 3);
      ctx.lineTo(cx, cy - 9);
      ctx.lineTo(cx + 19, cy + 2);
      ctx.lineTo(cx + 2, cy + 9);
      ctx.closePath();
      ctx.fill();

      // Tiny scattered wood splinter chips
      const chips: Array<[number, number, number, number]> = [
        [cx + 34, cy - 22, 6, 3],
        [cx - 38, cy + 16, 7, 3],
        [cx + 18, cy + 36, 5, 2.5],
        [cx - 24, cy - 38, 6, 2.5],
      ];
      ctx.fillStyle = 'rgba(38, 22, 12, 0.85)';
      for (const [mx, my, mw, mh] of chips) {
        ctx.fillRect(mx, my, mw, mh);
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);
    this.crackTex = tex;
    this.crackGeo = this.trackGeo(new THREE.PlaneGeometry(1.0, 1.0));
    this.crackGroup.name = 'PickaxeCracks';
    this.group.add(this.crackGroup);
  }

  private spawnBoardCrackCluster(x: number, z: number): void {
    if (!this.crackGeo || !this.crackTex) return;
    const makeMark = (mx: number, mz: number, scale: number, baseOpacity: number) => {
      // Keep active crack count bounded during long matches
      if (this.boardCracks.length >= 24) {
        const oldest = this.boardCracks.shift();
        if (oldest) {
          this.crackGroup.remove(oldest.mesh);
          oldest.mat.dispose();
        }
      }
      const mat = new THREE.MeshBasicMaterial({
        map: this.crackTex,
        transparent: true,
        opacity: baseOpacity,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const mesh = new THREE.Mesh(this.crackGeo!, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = Math.random() * Math.PI * 2;
      mesh.position.set(mx, BOARD_SURFACE_Y + 0.008, mz);
      mesh.scale.set(scale, scale, 1);
      mesh.renderOrder = 4;
      this.crackGroup.add(mesh);
      this.boardCracks.push({
        mesh,
        mat,
        age: 0,
        life: 60.0, // Fades away cleanly after exactly 1 minute
        baseOpacity,
      });
    };

    // Primary sharp pickaxe impact mark + 2 nearby smaller splinter cracks
    makeMark(x, z, 0.96 + Math.random() * 0.16, 0.92);
    for (let i = 0; i < 2; i++) {
      const a = Math.random() * Math.PI * 2;
      const dist = 0.3 + Math.random() * 0.24;
      const sx = THREE.MathUtils.clamp(x + Math.cos(a) * dist, -3.75, 3.75);
      const sz = THREE.MathUtils.clamp(z + Math.sin(a) * dist, -3.75, 3.75);
      makeMark(sx, sz, 0.38 + Math.random() * 0.18, 0.78);
    }
  }

  private updateBoardCracks(dt: number): void {
    for (let i = this.boardCracks.length - 1; i >= 0; i--) {
      const c = this.boardCracks[i];
      c.age += dt;
      if (c.age >= c.life) {
        this.crackGroup.remove(c.mesh);
        c.mat.dispose();
        this.boardCracks.splice(i, 1);
        continue;
      }
      // Hold crisp for 40s, then fade gently to invisible over the last 20s (60s total)
      if (c.age > 40.0) {
        const fade = 1 - (c.age - 40.0) / 20.0;
        c.mat.opacity = Math.max(0, c.baseOpacity * fade * fade);
      } else {
        c.mat.opacity = c.baseOpacity;
      }
    }
  }

  private clearBoardCracks(): void {
    for (let i = 0; i < this.boardCracks.length; i++) {
      const c = this.boardCracks[i];
      this.crackGroup.remove(c.mesh);
      c.mat.dispose();
    }
    this.boardCracks.length = 0;
  }

  private pickRandomOpenBoardSpot(): [number, number] {
    let bestX = -1.1;
    let bestZ = -0.8;
    let bestDist = -1;
    for (let attempt = 0; attempt < 26; attempt++) {
      const rx = (Math.random() * 2 - 1) * 3.15;
      const rz = (Math.random() * 2 - 1) * 3.15;
      let minD = 99;
      for (let i = 0; i < this.occupiedNodes.length; i++) {
        const occ = this.occupiedNodes[i];
        const d = Math.hypot(rx - occ.x, rz - occ.z);
        if (d < minD) minD = d;
      }
      if (minD >= 0.78) {
        return [rx, rz];
      }
      if (minD > bestDist) {
        bestDist = minD;
        bestX = rx;
        bestZ = rz;
      }
    }
    return [bestX, bestZ];
  }

  private dispatchPickaxeStrike(): boolean {
    if (this.gameEndState !== 'none') return false;
    const grumpy = this.dwarfs.find((d) => d.id === 'grumpy');
    if (!grumpy || grumpy.task || !grumpy.root.visible) return false;
    if (this.isDwarfInSocialScene(grumpy)) {
      this.cancelSocialScene();
    }
    if (grumpy.idleAct === 'pee') this.releasePeeOccupant(grumpy.id);
    if (grumpy.idleAct === 'tea') this.releaseTeaOccupant(grumpy.id);
    if (grumpy.idleAct === 'read') this.hideReadingBook(grumpy, true);
    grumpy.teaCup.visible = false;
    this.resetDwarfHat(grumpy);
    this.resetDwarfArmScales(grumpy);
    if (grumpy.toolIsDown) this.resetDwarfTool(grumpy);

    const [tx, tz] = this.pickRandomOpenBoardSpot();
    this.pickaxeTargetX = tx;
    this.pickaxeTargetZ = tz;
    this.pickaxeStrikeDone = false;

    grumpy.stillUntil = 0;
    grumpy.reactionKind = 'none';
    grumpy.reactionTimer = 0;
    grumpy.idleAct = 'pickaxe-strike';
    grumpy.lastIdleAct = 'pickaxe-strike';
    grumpy.idleActStart = this.lastAnimTime;
    grumpy.idleActDuration = 2.65;
    return true;
  }

  private buildSteamPool(): void {
    // Soft multi-lobe volumetric smoke puff texture (cached once for all sprites)
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const lobes: Array<[number, number, number, number]> = [
        [64, 64, 44, 0.42],
        [46, 54, 30, 0.28],
        [82, 58, 28, 0.26],
        [56, 78, 30, 0.24],
        [76, 76, 26, 0.22],
      ];
      for (const [cx, cy, r, a] of lobes) {
        const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
        g.addColorStop(0.0, `rgba(255, 252, 246, ${a})`);
        g.addColorStop(0.5, `rgba(226, 224, 222, ${a * 0.48})`);
        g.addColorStop(1.0, 'rgba(216, 214, 212, 0.0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);

    for (let i = 0; i < STEAM_COUNT; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        color: 0xf4f2ee,
      });
      this.materials.push(mat);
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 12;
      this.group.add(sprite);
      this.steamParticles.push({
        sprite,
        mat,
        kind: 'tea',
        age: 0,
        life: 1.8,
        phase: Math.random() * Math.PI * 2,
        driftX: 0,
        driftZ: 0,
        rotSpeed: 0,
        startScale: 0.08,
        endScale: 0.46,
        peakOpacity: 0.48,
        active: false,
      });
    }
  }

  private clearSteam(): void {
    for (let i = 0; i < this.steamParticles.length; i++) {
      const p = this.steamParticles[i];
      p.active = false;
      p.sprite.visible = false;
      p.mat.opacity = 0;
    }
  }

  private spawnSteamWisp(origin: THREE.Vector3, kind: SmokeKind = 'tea'): void {
    const p = this.steamParticles.find((s) => !s.active);
    if (!p) return;
    p.active = true;
    p.kind = kind;
    p.age = 0;
    p.phase = Math.random() * Math.PI * 2;
    p.rotSpeed = (Math.random() - 0.5) * 1.65;
    p.sprite.visible = true;
    p.sprite.position.set(
      origin.x + (Math.random() - 0.5) * (kind === 'pipe' ? 0.025 : 0.045),
      origin.y,
      origin.z + (Math.random() - 0.5) * (kind === 'pipe' ? 0.025 : 0.045)
    );
    p.mat.rotation = Math.random() * Math.PI * 2;

    if (kind === 'pipe') {
      // Rich curling blue-cream tobacco smoke expanding naturally into translucent plumes
      p.life = 2.0 + Math.random() * 0.9;
      p.driftX = (Math.random() - 0.5) * 0.22;
      p.driftZ = (Math.random() - 0.5) * 0.22;
      p.startScale = 0.075;
      p.endScale = 0.58 + Math.random() * 0.16;
      p.peakOpacity = 0.56;
      p.mat.color.setHex(0xd8dee6);
    } else if (kind === 'dust') {
      // Visible warm wood/hay dust clouds under Sneezy's broom and around broom bonks
      p.life = 1.05 + Math.random() * 0.55;
      p.driftX = (Math.random() - 0.5) * 0.36;
      p.driftZ = (Math.random() - 0.5) * 0.36;
      p.startScale = 0.11;
      p.endScale = 0.44 + Math.random() * 0.1;
      p.peakOpacity = 0.44;
      p.mat.color.setHex(0xe2cfad);
    } else {
      // Delicate misty warm tea steam rising smoothly
      p.life = 1.6 + Math.random() * 0.7;
      p.driftX = (Math.random() - 0.5) * 0.15;
      p.driftZ = (Math.random() - 0.5) * 0.15;
      p.startScale = 0.065;
      p.endScale = 0.44 + Math.random() * 0.1;
      p.peakOpacity = 0.42;
      p.mat.color.setHex(0xfbf6ee);
    }
    p.sprite.scale.set(p.startScale, p.startScale, 1);
    p.mat.opacity = 0;
  }

  private updateSteam(t: number, dt: number): void {
    if (this.steamParticles.length === 0) return;

    // Emit rising delicate steam wisps from the active tea cup rim
    const teaDwarf = this.teaOccupiedBy
      ? this.dwarfs.find(
          (d) =>
            d.id === this.teaOccupiedBy &&
            d.teaCup.visible &&
            d.teaLiquid.visible &&
            d.root.visible
        )
      : undefined;

    if (teaDwarf) {
      this.steamSpawnCooldown -= dt;
      if (this.steamSpawnCooldown <= 0) {
        this.steamSpawnCooldown = 0.14;
        teaDwarf.teaCup.localToWorld(_cupRimWorld.set(0, 0.068, 0));
        this.spawnSteamWisp(_cupRimWorld, 'tea');
      }
    }

    // Emit lush curling smoke puffs from Doc's pipe bowl while lit & puffing
    if (this.pipeGroup?.visible && this.pipeEmberMat && this.pipeEmberMat.emissiveIntensity > 0.15) {
      this.pipeSmokeCooldown -= dt;
      if (this.pipeSmokeCooldown <= 0) {
        const puffBoost = this.pipeEmberMat.emissiveIntensity > 1.25;
        this.pipeSmokeCooldown = puffBoost ? 0.1 : 0.24;
        this.pipeGroup.localToWorld(_pipeBowlWorld.set(0, 0.065, 0.185));
        this.spawnSteamWisp(_pipeBowlWorld, 'pipe');
      }
    }

    for (let i = 0; i < this.steamParticles.length; i++) {
      const p = this.steamParticles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        p.sprite.visible = false;
        p.mat.opacity = 0;
        continue;
      }
      const u = p.age / p.life;
      const curlAmp = p.kind === 'pipe' ? 0.24 : p.kind === 'dust' ? 0.12 : 0.18;
      const riseSpd = p.kind === 'dust' ? 0.16 * (1 - u * 0.6) : 0.42 + u * 0.22;

      p.sprite.position.x += (p.driftX + Math.sin(t * 2.3 + p.phase + u * 3.0) * curlAmp) * dt;
      p.sprite.position.y += riseSpd * dt;
      p.sprite.position.z += (p.driftZ + Math.cos(t * 1.9 + p.phase + u * 2.6) * (curlAmp * 0.8)) * dt;

      // Smooth volumetric expansion & gentle curl rotation
      const easeOut = 1 - (1 - u) * (1 - u);
      const sc = THREE.MathUtils.lerp(p.startScale, p.endScale, easeOut);
      p.sprite.scale.set(sc, sc * (p.kind === 'dust' ? 0.72 : 1.0), 1);
      p.mat.rotation += p.rotSpeed * dt;

      // Natural bell-curve opacity (quick soft fade-in, long airy fade-out)
      const fadeIn = Math.min(1, u / 0.18);
      const fadeOut = Math.pow(1 - u, 1.55);
      p.mat.opacity = p.peakOpacity * fadeIn * fadeOut;
    }
  }

  public setVisible(show: boolean): void {
    this.visible = show;
    this.group.visible = show;
    this.forageDirector.setVisible(show);
    this.gardenToolsDirector.setVisible(show);
    if (!show) {
      this.stopBoardDance(this.lastAnimTime);
    }
  }

  public triggerGiantBootWarning(
    bootX: number,
    bootZ: number,
    dangerRadius = 4.35,
    holdSec = 4.4
  ): void {
    this.setMood('surprised', Math.min(holdSec, 3.4));
    this.bootDangerTimer = Math.max(this.bootDangerTimer, holdSec);
    this.swFleeActive = false;
    this.dwarfFleeMap.clear();

    const escapeFrom = (
      px: number,
      pz: number,
      fallbackAngle: number,
      safeDist: number
    ): { x: number; z: number } => {
      let dx = px - bootX;
      let dz = pz - bootZ;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.08) {
        dx = Math.cos(fallbackAngle);
        dz = Math.sin(fallbackAngle);
      } else {
        dx /= dist;
        dz /= dist;
      }
      const targetX = THREE.MathUtils.clamp(bootX + dx * safeDist, -6.4, 6.4);
      const targetZ = THREE.MathUtils.clamp(
        Math.min(pz - 0.45, bootZ + dz * safeDist),
        -7.35,
        -4.95
      );
      return { x: targetX, z: targetZ };
    };

    if (this.snowWhite) {
      const sw = this.snowWhite;
      const dNow = Math.hypot(sw.root.position.x - bootX, sw.root.position.z - bootZ);
      const dHome = Math.hypot(sw.homePos.x - bootX, sw.homePos.z - bootZ);
      if (dNow < dangerRadius || dHome < dangerRadius) {
        const esc = escapeFrom(
          sw.root.position.x,
          sw.root.position.z,
          -Math.PI * 0.5,
          dangerRadius + 1.8
        );
        this.swFleeX = esc.x;
        this.swFleeZ = esc.z;
        this.swFleeActive = true;
        this.snowWhiteDancing = false;
        this.stopBoardDance(this.lastAnimTime);
      }
    }

    for (let i = 0; i < this.dwarfs.length; i++) {
      const d = this.dwarfs[i];
      const dNow = Math.hypot(d.root.position.x - bootX, d.root.position.z - bootZ);
      const dHome = Math.hypot(d.homePos.x - bootX, d.homePos.z - bootZ);
      if (dNow < dangerRadius || dHome < dangerRadius) {
        const angle = (i / Math.max(1, this.dwarfs.length) - 0.5) * 1.9 - Math.PI * 0.5;
        const esc = escapeFrom(
          d.root.position.x,
          d.root.position.z,
          angle,
          dangerRadius + 1.65 + (i % 3) * 0.45
        );
        this.dwarfFleeMap.set(d.id, esc);
        d.reactionKind = 'surprised';
        d.reactionTimer = Math.max(d.reactionTimer, holdSec);
      }
    }
  }

  public setMood(mood: SnowWhiteMood, duration = 2.6): void {
    this.snowWhiteReaction = mood;
    this.snowWhiteReactionTimer = duration;
    if (mood !== 'welcome' && this.socialScene?.kind === 'sw-dance') {
      this.cancelSocialScene();
    }
    // When Snow White ponders a move, 1–2 idle dwarfs pull off their hats & scratch their heads
    if (mood === 'thinking' && this.gameEndState === 'none' && this.dwarfs.length > 0) {
      let triggered = 0;
      const count = this.dwarfs.length;
      for (let i = 0; i < count && triggered < 1; i++) {
        const d = this.dwarfs[(this.scratchCursor + i) % count];
        if (
          !d.task &&
          !this.isDwarfInSocialScene(d) &&
          d.idleAct === 'signature' &&
          d.reactionKind === 'none' &&
          d.hat &&
          this.lastAnimTime >= d.stillUntil
        ) {
          d.idleAct = 'scratch';
          d.lastIdleAct = 'scratch';
          d.idleActStart = this.lastAnimTime;
          d.idleActDuration = 3.2;
          triggered++;
        }
      }
      this.scratchCursor = (this.scratchCursor + 1) % count;
    }
  }

  public setDesperate(active: boolean): void {
    this.desperate = active;
    if (active) {
      this.snowWhiteDancing = false;
      if (this.boardDanceActive) {
        this.stopBoardDance(this.lastAnimTime);
      }
      if (this.socialScene?.kind === 'sw-dance') {
        this.socialScene = null;
      }
    }
  }

  public setWaitingForFirstMove(waiting: boolean): void {
    const changed = this.waitingForFirstMove !== waiting;
    this.waitingForFirstMove = waiting;
    this.forageDirector.setContinuousMode(waiting);
    this.gardenToolsDirector.setContinuousMode(waiting);
    if (!changed) return;
    if (waiting) {
      this.swNextCottageAt = this.lastAnimTime + 8.5 + Math.random() * 4.0;
      this.swStrollNextAt = this.lastAnimTime + 2.0;
      this.pieceHopNextAt = this.lastAnimTime + 2.4;
      this.pieceHopDwarfId = null;
      this.pieceHopPhase = 'idle';
      for (const d of this.dwarfs) {
        d.roamInitialized = false;
        d.roamWaitUntil = 0;
        d.roamStuckTime = 0;
        d.roamSector = -1;
      }
    } else {
      // Starting a match smoothly stops any active board dance
      if (this.boardDanceActive) {
        this.stopBoardDance(this.lastAnimTime, 0.75);
      }
      // Cancel any in-progress resting-piece hopping cleanly
      this.pieceHopDwarfId = null;
      this.pieceHopPhase = 'idle';
      // Return dwarfs to classic lineup & gracefully bring Snow White back out of the cottage
      for (const d of this.dwarfs) {
        d.roamActive = false;
        d.roamWaypoints.length = 0;
        d.roamWpIdx = 0;
        d.roamStuckTime = 0;
        d.roamX = d.homePos.x;
        d.roamZ = d.homePos.z;
      }
      if (
        this.swCottagePhase === 'walk-to-door' ||
        this.swCottagePhase === 'open-door' ||
        this.swCottagePhase === 'enter' ||
        this.swCottagePhase === 'inside'
      ) {
        this.swCottagePhase = this.swCottagePhase === 'walk-to-door' ? 'walk-home' : 'exit-open';
        this.swCottagePhaseStart = this.lastAnimTime;
        if (this.swCottagePhase === 'walk-home' && this.snowWhite) {
          this.swCottageStartX = this.snowWhite.root.position.x;
          this.swCottageStartZ = this.snowWhite.root.position.z;
          this.cottageController?.setDoorOpen(0);
        }
      }
      this.swStrollTargetX = this.snowWhite?.homePos.x ?? 0.1;
      this.swStrollTargetZ = this.snowWhite?.homePos.z ?? -5.88;
    }
  }

  public setGameEnd(state: 'none' | 'win' | 'lose' | 'draw'): void {
    this.stopBoardDance(this.lastAnimTime);
    this.gameEndState = state;
    if (state !== 'none') {
      this.postMatchDispersed = false;
      this.docRockingActive = false;
      this.docPreMatchChairUntil = 0;
      this.releaseGardenBench(this.lastAnimTime + 12.0);
      this.cancelSocialScene();
      this.releasePeeOccupant();
      this.releaseTeaOccupant();
      this.hideDocPipe();
      this.hideReadingBook();
      this.resetSneezyBroomOffset();
      this.pieceHopDwarfId = null;
      this.pieceHopPhase = 'idle';
      for (const d of this.dwarfs) {
        this.forageDirector.cancelDwarf(d.id);
        this.gardenToolsDirector.cancelDwarf(d.id);
        if (d.idleAct !== 'signature' && d.idleAct !== 'pickaxe-strike') {
          if (d.toolIsDown) this.resetDwarfTool(d);
          d.teaCup.visible = false;
          this.resetDwarfHat(d);
          this.resetDwarfArmScales(d);
          d.idleAct = 'signature';
        }
        d.root.visible = true;
        d.roamActive = false;
        d.roamInitialized = false;
        d.roamWaypoints.length = 0;
        d.roamWpIdx = 0;
        d.roamStuckTime = 0;
        d.stillUntil = 0;
      }
    }
    if (state === 'win') {
      this.setMood('win', 999);
      this.applauseStartTime = this.lastAnimTime;
      this.dwarfs.forEach((d) => {
        d.reactionKind = 'cheer';
        d.reactionTimer = 999;
        d.postMatchDisperseAt = this.applauseStartTime + 5.8 + d.index * 0.2;
        d.postMatchActive = false;
        d.postMatchStart = 0;
      });
      if (this.snowWhite) {
        this.spawnSpark(new THREE.Vector3(this.snowWhite.homePos.x, 1.5, this.snowWhite.homePos.z));
      }
    } else if (state === 'lose') {
      this.setMood('lose', 999);
      this.applauseStartTime = this.lastAnimTime;
      this.dwarfs.forEach((d) => {
        d.reactionKind = 'applaud';
        d.reactionTimer = 999;
        d.postMatchDisperseAt = this.applauseStartTime + 5.0 + d.index * 0.14;
        d.postMatchActive = false;
        d.postMatchStart = 0;
      });
    } else if (state === 'draw') {
      this.setMood('draw', 999);
      this.applauseStartTime = this.lastAnimTime;
      this.dwarfs.forEach((d) => {
        d.reactionKind = 'applaud';
        d.reactionTimer = 999;
        d.postMatchDisperseAt = this.applauseStartTime + 5.0 + d.index * 0.14;
        d.postMatchActive = false;
        d.postMatchStart = 0;
      });
    } else {
      this.setMood('welcome', 2.0);
      this.resetSocialArmScales();
      this.postMatchDispersed = false;
      this.docRockingActive = false;
      this.docRockingSeated = false;
      this.releaseGardenBench(this.lastAnimTime + 9.0);
      this.docPreMatchChairUntil = 0;
      this.docPreMatchChairNextAt = this.lastAnimTime + 14.0 + Math.random() * 8.0;
      this.docRockingAngle = 0;
      if (this.rockingChairPivot) this.rockingChairPivot.rotation.x = 0;
      if (this.docRockingToolHidden) {
        const docDwarf = this.dwarfs.find((dw) => dw.id === 'doc');
        if (docDwarf && docDwarf.toolGroup && !docDwarf.toolIsDown) {
          docDwarf.toolGroup.visible = true;
        }
        this.docRockingToolHidden = false;
      }
      this.hideDocPipe();
      this.dwarfs.forEach((d) => {
        d.reactionKind = 'none';
        d.reactionTimer = 0;
        d.postMatchDisperseAt = 0;
        d.postMatchActive = false;
        d.postMatchStart = 0;
      });
    }
  }

  public lookAtBoardPos(pos: THREE.Vector3): void {
    this.lookTarget.copy(pos);
  }

  public pickNextDwarfId(): DwarfId {
    const d = this.dwarfs[this.dwarfRotationCursor % this.dwarfs.length];
    this.dwarfRotationCursor++;
    return d.id;
  }

  private resetDwarfHat(d: DwarfEntity): void {
    if (!d.hat) return;
    d.hat.position.copy(d.hatHomePos);
    d.hat.rotation.copy(d.hatHomeRot);
  }

  private isDwarfInSocialScene(d: DwarfEntity): boolean {
    const s = this.socialScene;
    return s !== null && (s.dwarfA.id === d.id || s.dwarfB?.id === d.id);
  }

  private resetSocialArmScales(): void {
    if (this.snowWhite) {
      this.snowWhite.leftArm.scale.set(1, 1, 1);
      this.snowWhite.rightArm.scale.set(1, 1, 1);
    }
    for (const d of this.dwarfs) {
      d.leftArm.scale.set(1, 1, 1);
      d.rightArm.scale.set(1, 1, 1);
    }
  }

  private aimArmToWorldPoint(
    arm: THREE.Group,
    targetWorld: THREE.Vector3,
    handLocal: THREE.Vector3,
    blend: number
  ): void {
    const parent = arm.parent;
    if (!parent || blend <= 0.001) return;
    parent.updateMatrixWorld(true);
    _armTargetLocal.copy(targetWorld);
    parent.worldToLocal(_armTargetLocal);
    _armVecLocal.copy(_armTargetLocal).sub(arm.position);
    const dist = _armVecLocal.length();
    const restLen = Math.max(0.05, handLocal.length());
    if (dist < 0.001) return;
    _armDirTarget.copy(_armVecLocal).divideScalar(dist);
    _armDirRest.copy(handLocal).divideScalar(restLen);
    _armAimQuat.setFromUnitVectors(_armDirRest, _armDirTarget);
    const targetScale = THREE.MathUtils.clamp(dist / restLen, 0.92, 1.85);
    if (blend >= 0.999) {
      arm.quaternion.copy(_armAimQuat);
      arm.scale.set(1, targetScale, 1);
    } else {
      arm.quaternion.slerp(_armAimQuat, blend);
      const s = THREE.MathUtils.lerp(1, targetScale, blend);
      arm.scale.set(1, s, 1);
    }
  }

  private cancelSocialScene(): void {
    if (!this.socialScene) return;
    if (this.socialScene.dwarfB) {
      this.resetDwarfHat(this.socialScene.dwarfB);
    }
    this.resetSocialArmScales();
    this.socialScene = null;
    this.nextSocialSceneAt = this.lastAnimTime + 28.0 + Math.random() * 24.0;
  }

  public setOccupiedNodes(board: ReadonlyArray<Player | null>): void {
    this.occupiedNodes.length = 0;
    for (let i = 0; i < board.length && i < NODE_WORLD_POS.length; i++) {
      if (board[i] !== null) {
        this.occupiedNodes.push({ x: NODE_WORLD_POS[i][0], z: NODE_WORLD_POS[i][1] });
      }
    }
  }

  private resetSneezyBroomOffset(): void {
    if (this.sneezyBroomGroup && this.sneezyBroomGroup.parent !== this.group) {
      this.sneezyBroomGroup.position.y = 0;
    }
    this.sweepStarted = false;
    this.sweepScrubbingSpot = false;
    this.sweepLastStrokeSign = 0;
    this.sweepAudioCooldown = 0;
  }

  private resetDwarfTool(d: DwarfEntity): void {
    if (!d.toolGroup || !d.toolArm) return;
    if (d.toolGroup.parent !== d.toolArm) {
      d.toolArm.add(d.toolGroup);
    }
    d.toolGroup.position.copy(d.toolHomePos);
    d.toolGroup.rotation.copy(d.toolHomeRot);
    d.toolGroup.visible = true;
    d.toolIsDown = false;
    if (d.id === 'sneezy') {
      this.resetSneezyBroomOffset();
    }
  }

  private getBoardEdgeToolX(d: DwarfEntity): number {
    let x = THREE.MathUtils.clamp(d.homePos.x, -3.95, 3.95);
    if (this.bookOnBoardEdge && Math.abs(x - this.bookRestPos.x) < 0.48) {
      const shiftDir = x <= this.bookRestPos.x ? -1 : 1;
      x = THREE.MathUtils.clamp(this.bookRestPos.x + shiftDir * 0.54, -3.95, 3.95);
    }
    return x;
  }

  private getBoardEdgeCompanionX(toolX: number, d: DwarfEntity): number {
    const gap = d.id === 'sneezy' ? 0.46 : 0.34;
    const preferredDir = toolX > 3.35 ? -1 : 1;
    let cx = THREE.MathUtils.clamp(toolX + preferredDir * gap, -4.05, 4.05);
    if (this.bookOnBoardEdge && Math.abs(cx - this.bookRestPos.x) < 0.36) {
      const alt = THREE.MathUtils.clamp(toolX - preferredDir * gap, -4.05, 4.05);
      if (Math.abs(alt - this.bookRestPos.x) >= Math.abs(cx - this.bookRestPos.x)) {
        cx = alt;
      }
    }
    return cx;
  }

  private placeToolFlushOnBoardSide(d: DwarfEntity): void {
    if (!d.toolGroup) return;
    if (d.id === 'sneezy') {
      this.resetSneezyBroomOffset();
    }
    const edgeX = this.getBoardEdgeToolX(d);
    d.toolGroundPos.set(edgeX, BOARD_EDGE_RAIL_TOP_Y, BOARD_EDGE_RAIL_Z);
    this.group.add(d.toolGroup);
    d.toolGroup.rotation.copy(d.toolGroundRot);
    d.toolGroup.position.set(edgeX, BOARD_EDGE_RAIL_TOP_Y + 0.25, BOARD_EDGE_RAIL_Z);
    d.toolGroup.updateMatrixWorld(true);
    _toolGroundBox.setFromObject(d.toolGroup);
    if (Number.isFinite(_toolGroundBox.min.y)) {
      const cx = (_toolGroundBox.min.x + _toolGroundBox.max.x) * 0.5;
      const cz = (_toolGroundBox.min.z + _toolGroundBox.max.z) * 0.5;
      d.toolGroup.position.x += edgeX - cx;
      d.toolGroup.position.z += BOARD_EDGE_RAIL_Z - cz;
      d.toolGroup.position.y += BOARD_EDGE_RAIL_TOP_Y - _toolGroundBox.min.y;
    } else {
      d.toolGroup.position.y = BOARD_EDGE_RAIL_TOP_Y + 0.05;
    }
  }

  private resetDwarfArmScales(d: DwarfEntity): void {
    d.leftArm.scale.set(1, 1, 1);
    d.rightArm.scale.set(1, 1, 1);
  }

  public setCottageDoorController(controller: CottageDoorController | null): void {
    this.cottageController = controller;
  }

  public setOuthouseDoorController(controller: CottageDoorController | null): void {
    this.outhouseController = controller;
  }

  private releaseTeaOccupant(dwarfId?: DwarfId): void {
    if (dwarfId === undefined || this.teaOccupiedBy === dwarfId) {
      this.teaOccupiedBy = null;
      this.cottageController?.setDoorOpen(0);
    }
  }

  private releasePeeOccupant(dwarfId?: DwarfId): void {
    if (dwarfId === undefined || this.peeOccupiedBy === dwarfId) {
      this.peeOccupiedBy = null;
      this.outhouseController?.setDoorOpen(0);
    }
  }

  public cancelAllTasks(): void {
    this.releasePeeOccupant();
    this.releaseTeaOccupant();
    this.snowWhiteDancing = false;
    this.stopBoardDance(this.lastAnimTime);
    this.cancelSocialScene();
    this.hideDocPipe();
    this.hideReadingBook();
    this.clearSteam();
    this.clearBoardCracks();
    this.resetSneezyBroomOffset();
    for (const d of this.dwarfs) {
      d.task = null;
      d.taskQueue.length = 0;
      d.teaCup.visible = false;
      this.resetDwarfHat(d);
      this.resetDwarfTool(d);
      this.resetDwarfArmScales(d);
      d.idleAct = 'signature';
      const initAct = [11, 19, 27, 68, 105, 6, 15][d.index % 7];
      const initStill = [0, 0, 0, 68, 105, 0, 0][d.index % 7];
      d.stillUntil = initStill > 0 ? this.lastAnimTime + initStill : 0;
      d.idleNextActAt = this.lastAnimTime + initAct;
      d.coughSoundPlayed = false;
      d.root.visible = true;
      d.root.position.copy(d.homePos);
      d.root.rotation.set(0, d.homeRotY, 0);
      d.body.rotation.set(0, 0, 0);
      d.body.position.set(0, 0, 0);
    }
  }

  /**
   * Cooperative New Game choreography: all 7 dwarfs work simultaneously to
   * carry every starting piece (White & Black) into its side reserve position.
   * Returns total setup duration in milliseconds so piece sync can wait cleanly.
   */
  /**
   * Dispatches up to 4 dwarfs (prioritizing Sneezy with his broom/rake) to rush
   * to giant muddy footprints, sweep/scrub away mud clods, tap/repair boards,
   * and restore the clearing and gameboard.
   */
  public dispatchGiantCleanup(
    targets: Array<{ id: number; x: number; z: number; surfaceY: number; onBoard: boolean }>,
    onProgress: (id: number, progress: number) => void
  ): void {
    if (targets.length === 0 || this.dwarfs.length === 0) return;
    const now = performance.now() / 1000;
    this.cancelSocialScene();
    this.setMood('surprised', 2.8);

    // Put Sneezy first so he leads the sweeping crew with his broom/rake!
    const preferredOrder = ['sneezy', 'dopey', 'happy', 'grumpy', 'doc', 'bashful', 'sleepy'];
    const pool = [...this.dwarfs].sort(
      (a, b) => preferredOrder.indexOf(a.id) - preferredOrder.indexOf(b.id)
    );

    const isSingleColossal = targets.length === 1;
    const perTargetSlots = isSingleColossal
      ? Math.min(6, pool.length)
      : Math.max(1, Math.floor(Math.min(6, pool.length) / targets.length));
    const assignedTargets: Array<{
      target: (typeof targets)[number];
      slotIdx: number;
      totalSlots: number;
    }> = [];
    for (let t = 0; t < targets.length; t++) {
      for (let s = 0; s < perTargetSlots; s++) {
        assignedTargets.push({
          target: targets[t],
          slotIdx: s,
          totalSlots: perTargetSlots,
        });
      }
    }

    const usedIds = new Set<DwarfId>();
    assignedTargets.forEach(({ target, slotIdx, totalSlots }, idx) => {
      const worker =
        pool.find((d) => !usedIds.has(d.id) && !d.task && d.idleAct !== 'pee') ??
        pool.find((d) => !usedIds.has(d.id));
      if (!worker) return;
      usedIds.add(worker.id);

      // Clear current idle/tea/read/pee cleanly so the whole crew jumps into action!
      if (worker.idleAct === 'tea') {
        if (this.teaOccupiedBy === worker.id) this.teaOccupiedBy = null;
        worker.teaCup.visible = false;
      }
      if (worker.idleAct === 'read') this.readerOccupiedBy = null;
      if (worker.idleAct === 'pee' && this.peeOccupiedBy === worker.id) {
        this.releasePeeOccupant();
      }
      worker.idleAct = 'signature';
      worker.taskQueue.length = 0;
      worker.root.visible = true;
      if (worker.hat) {
        worker.hat.position.copy(worker.hatHomePos);
        worker.hat.rotation.copy(worker.hatHomeRot);
      }

      const ang = (slotIdx / totalSlots) * Math.PI * 2;
      const spreadX = totalSlots > 1 ? Math.cos(ang) * 1.1 : 0;
      const spreadZ = totalSlots > 1 ? Math.sin(ang) * 1.85 : 0;
      const workPos = new THREE.Vector3(
        target.x + spreadX,
        target.surfaceY,
        target.z + spreadZ
      );
      const task: DwarfTask = {
        kind: 'cleanup',
        startTime: now + idx * 0.12,
        duration: 7.2 + (idx % 2) * 0.85,
        startPos: worker.root.position.clone(),
        pickPos: new THREE.Vector3(target.x, target.surfaceY, target.z),
        dropPos: workPos,
        pieceObj: null,
        pieceBaseY: target.surfaceY,
        cleanupId: target.id,
        cleanupOnProgress: onProgress,
        cleanupSoundStep: 0,
      };
      worker.task = task;
    });
  }

  /**
   * Sends Sneezy (the dwarf with the broom) to rush onto the gameboard and sweep
   * away a freshly dug molehill once the mole scurries off.
   */
  public dispatchMolehillCleanup(
    target: { x: number; z: number; surfaceY: number },
    onProgress: (progress: number) => void
  ): boolean {
    if (!this.visible || this.dwarfs.length === 0) return false;
    const preferredOrder: DwarfId[] = ['sneezy', 'dopey', 'happy', 'grumpy', 'doc', 'bashful', 'sleepy'];
    const pool = [...this.dwarfs].sort(
      (a, b) => preferredOrder.indexOf(a.id) - preferredOrder.indexOf(b.id)
    );
    // Strongly prefer Sneezy (with his broom) as long as he isn't inside the outhouse
    const worker =
      pool.find((d) => d.id === 'sneezy' && !d.task && d.idleAct !== 'pee') ??
      pool.find((d) => !d.task && d.idleAct !== 'pee');
    if (!worker) return false;

    if (this.socialScene?.dwarfA.id === worker.id || this.socialScene?.dwarfB?.id === worker.id) {
      this.cancelSocialScene();
    }
    if (worker.idleAct === 'tea') {
      if (this.teaOccupiedBy === worker.id) this.teaOccupiedBy = null;
      worker.teaCup.visible = false;
    }
    if (worker.idleAct === 'read') this.readerOccupiedBy = null;
    worker.idleAct = 'signature';
    worker.taskQueue.length = 0;
    worker.root.visible = true;
    if (worker.hat) {
      worker.hat.position.copy(worker.hatHomePos);
      worker.hat.rotation.copy(worker.hatHomeRot);
    }

    const now = performance.now() / 1000;
    worker.task = {
      kind: 'cleanup',
      startTime: now,
      duration: 4.4,
      startPos: worker.root.position.clone(),
      pickPos: new THREE.Vector3(target.x, target.surfaceY, target.z),
      dropPos: new THREE.Vector3(target.x, target.surfaceY, target.z),
      pieceObj: null,
      pieceBaseY: target.surfaceY,
      cleanupId: 0,
      cleanupOnProgress: (_id, p) => onProgress(p),
      cleanupSoundStep: 0,
    };
    return true;
  }

  /**
   * Sends one idle dwarf (preferring Sneezy/Dopey/Happy/Bashful) to hop onto the
   * gameboard, pick up a fallen tree leaf, carry it to the nearest edge, and toss
   * it gently off into the grass. Returns false if no dwarf is currently free.
   */
  public dispatchLeafPickup(
    target: { id: number; x: number; z: number; surfaceY: number },
    callbacks: {
      onPickup: (id: number) => void;
      onCarry: (id: number, x: number, y: number, z: number, yaw: number) => void;
      onRelease: (id: number, vx: number, vy: number, vz: number) => void;
    }
  ): boolean {
    if (!this.visible || this.dwarfs.length === 0) return false;
    const preferredOrder: DwarfId[] = ['sneezy', 'dopey', 'happy', 'bashful', 'doc', 'grumpy', 'sleepy'];
    const pool = [...this.dwarfs].sort(
      (a, b) => preferredOrder.indexOf(a.id) - preferredOrder.indexOf(b.id)
    );
    const worker = pool.find(
      (d) =>
        !d.task &&
        d.idleAct !== 'pee' &&
        this.socialScene?.dwarfA.id !== d.id &&
        this.socialScene?.dwarfB?.id !== d.id
    );
    if (!worker) return false;

    if (worker.idleAct === 'tea') {
      if (this.teaOccupiedBy === worker.id) this.teaOccupiedBy = null;
      worker.teaCup.visible = false;
    }
    if (worker.idleAct === 'read') this.readerOccupiedBy = null;
    worker.idleAct = 'signature';
    worker.root.visible = true;
    if (worker.hat) {
      worker.hat.position.copy(worker.hatHomePos);
      worker.hat.rotation.copy(worker.hatHomeRot);
    }

    // Carry toward whichever edge of the board is closest to the fallen leaf
    const edgeOffset = 4.55;
    let dropX = target.x;
    let dropZ = target.z;
    if (Math.abs(target.x) >= Math.abs(target.z)) {
      dropX = (target.x >= 0 ? 1 : -1) * edgeOffset;
    } else {
      dropZ = (target.z >= 0 ? 1 : -1) * edgeOffset;
    }

    const now = performance.now() / 1000;
    worker.task = {
      kind: 'leaf',
      startTime: now,
      duration: 3.9,
      startPos: worker.root.position.clone(),
      pickPos: new THREE.Vector3(target.x, target.surfaceY, target.z),
      dropPos: new THREE.Vector3(dropX, target.surfaceY, dropZ),
      pieceObj: null,
      pieceBaseY: target.surfaceY,
      leafId: target.id,
      leafPicked: false,
      leafReleased: false,
      leafOnPickup: callbacks.onPickup,
      leafOnCarry: callbacks.onCarry,
      leafOnRelease: callbacks.onRelease,
    };
    return true;
  }

  public dispatchNewGameSetup(
    pieces: Array<{ obj: THREE.Object3D; dropPos: THREE.Vector3; baseY: number }>
  ): number {
    if (!this.visible || pieces.length === 0) return 0;

    this.cancelAllTasks();
    this.setMood('mill', 2.8);

    const now = performance.now() / 1000;
    const perDwarfDuration = 1.08;
    let maxEnd = now;

    pieces.forEach((entry, idx) => {
      const dwarf = this.dwarfs[idx % this.dwarfs.length];
      const wave = Math.floor(idx / this.dwarfs.length);
      const startTime = now + wave * perDwarfDuration + (dwarf.index * 0.04);
      const pickPos = new THREE.Vector3(
        (dwarf.index - 3) * 0.62,
        BOARD_SURFACE_Y + 0.14,
        -5.65
      );
      // Park piece right at the gathering point until this dwarf carries it out
      entry.obj.position.set(pickPos.x, pickPos.y + 0.12, pickPos.z);

      const task: DwarfTask = {
        kind: 'place',
        startTime,
        duration: perDwarfDuration,
        startPos: wave === 0 ? dwarf.homePos.clone() : pickPos.clone(),
        pickPos,
        dropPos: entry.dropPos.clone(),
        pieceObj: entry.obj,
        pieceBaseY: entry.baseY,
      };
      if (!dwarf.task) {
        dwarf.task = task;
      } else {
        dwarf.taskQueue.push(task);
      }
      maxEnd = Math.max(maxEnd, startTime + perDwarfDuration);
    });

    // Brief joyous team cheer once all pieces are placed
    this.dwarfs.forEach((d) => {
      d.reactionKind = 'cheer';
      d.reactionTimer = 1.25;
    });

    return Math.ceil((maxEnd - now) * 1000);
  }

  public triggerMillCelebration(isDouble: boolean, centerPos: THREE.Vector3): void {
    const dur = isDouble ? 2.5 : 1.7;
    this.setMood('mill', dur);
    for (const d of this.dwarfs) {
      if (!d.task) {
        d.reactionKind = 'cheer';
        d.reactionTimer = dur;
      }
    }
    this.spawnSpark(centerPos);
    if (isDouble && this.snowWhite) {
      this.spawnSpark(new THREE.Vector3(this.snowWhite.homePos.x, 1.6, this.snowWhite.homePos.z));
    }
  }

  public triggerOpponentReaction(kind: 'mill' | 'capture'): boolean {
    this.stopBoardDance(this.lastAnimTime);
    this.setMood('surprised', 2.2);
    let grumpyStrikes = false;
    if (kind === 'capture') {
      grumpyStrikes = this.dispatchPickaxeStrike();
    }
    for (const d of this.dwarfs) {
      if (!d.task && d.idleAct !== 'pickaxe-strike') {
        d.reactionKind = kind === 'capture' ? 'surprised' : 'applaud';
        d.reactionTimer = 1.8;
      }
    }
    return grumpyStrikes;
  }

  public dispatchBlackMoveChoreography(
    kind: 'place' | 'move' | 'fly' | 'capture',
    pieceObj: THREE.Object3D | null,
    pickPos: THREE.Vector3,
    dropPos: THREE.Vector3,
    pieceBaseY: number,
    primaryId?: DwarfId,
    durationOverrideSec?: number
  ): { dwarfId: DwarfId; catcherId?: DwarfId; usedPieceSync: boolean; durationSec: number } {
    const now = performance.now() / 1000;
    this.stopBoardDance(this.lastAnimTime);
    this.cancelSocialScene();
    const primary =
      this.dwarfs.find((d) => d.id === primaryId && !d.task && d.idleAct !== 'pee') ??
      this.dwarfs.find((d) => !d.task && d.idleAct !== 'pee') ??
      this.dwarfs.find((d) => !d.task) ??
      this.dwarfs[0];

    // If a dwarf was away on a pee/tea break or mid-idle act when called for a move, reset cleanly
    if (primary.idleAct === 'pee' || primary.idleAct === 'tea') {
      this.releasePeeOccupant(primary.id);
      this.releaseTeaOccupant(primary.id);
      primary.teaCup.visible = false;
      primary.idleAct = 'signature';
      primary.root.visible = true;
      primary.root.position.copy(primary.homePos);
    } else if (primary.idleAct !== 'signature') {
      if (primary.idleAct === 'pipe') this.hideDocPipe();
      if (primary.idleAct === 'read') this.hideReadingBook(primary, true);
      if (primary.idleAct === 'sweep') this.resetSneezyBroomOffset();
      if (
        (primary.idleAct === 'broom-air-guitar' ||
          primary.idleAct === 'broom-twirl' ||
          primary.idleAct === 'gem-gaze') &&
        !primary.toolIsDown
      ) {
        this.resetDwarfTool(primary);
      }
      primary.idleAct = 'signature';
    }
    this.resetDwarfHat(primary);
    this.resetDwarfArmScales(primary);
    if (primary.toolIsDown) this.resetDwarfTool(primary);
    this.forageDirector.cancelDwarf(primary.id);
    this.gardenToolsDirector.cancelDwarf(primary.id);
    primary.taskQueue.length = 0;
    this.snowWhiteDancing = false;

    this.lookAtBoardPos(dropPos);

    if (!this.visible) {
      return { dwarfId: primary.id, usedPieceSync: false, durationSec: 0 };
    }

    if (kind === 'place') {
      const durationSec = durationOverrideSec ?? 1.55;
      this.setMood('placing', durationSec + 0.25);
      primary.task = {
        kind: 'place',
        startTime: now,
        duration: durationSec,
        startPos: primary.root.position.clone(),
        pickPos: pickPos.clone(),
        dropPos: dropPos.clone(),
        pieceObj,
        pieceBaseY,
      };
      return { dwarfId: primary.id, usedPieceSync: pieceObj !== null, durationSec };
    }

    if (kind === 'move') {
      const moveMoodSec = (durationOverrideSec ?? 1.65) + 0.2;
      this.setMood('moving', moveMoodSec);
      const styles: Array<'push' | 'carry' | 'escort'> = ['push', 'carry', 'escort'];
      const style = styles[this.slideStyleCursor % styles.length];
      this.slideStyleCursor++;

      const useCoopPush = style === 'push' && Math.random() < 0.6;
      const prepHelper = (d: DwarfEntity) => {
        if (d.idleAct === 'pee' || d.idleAct === 'tea') {
          this.releasePeeOccupant(d.id);
          this.releaseTeaOccupant(d.id);
          d.teaCup.visible = false;
          d.idleAct = 'signature';
          d.root.visible = true;
          d.root.position.copy(d.homePos);
        } else if (d.idleAct !== 'signature') {
          if (d.idleAct === 'pipe') this.hideDocPipe();
          if (d.idleAct === 'read') this.hideReadingBook(d, true);
          if (d.idleAct === 'sweep') this.resetSneezyBroomOffset();
          if (
            (d.idleAct === 'broom-air-guitar' ||
              d.idleAct === 'broom-twirl' ||
              d.idleAct === 'gem-gaze') &&
            !d.toolIsDown
          ) {
            this.resetDwarfTool(d);
          }
          d.idleAct = 'signature';
        }
        this.resetDwarfHat(d);
        this.resetDwarfArmScales(d);
        if (d.toolIsDown) this.resetDwarfTool(d);
        d.taskQueue.length = 0;
      };

      if (useCoopPush) {
        const helper =
          this.dwarfs.find((d) => d.id !== primary.id && !d.task && d.idleAct !== 'pee') ??
          this.dwarfs.find((d) => d.id !== primary.id && !d.task);
        if (helper) {
          const coopDur = durationOverrideSec ?? 1.65;
          prepHelper(helper);
          primary.task = {
            kind: 'push',
            startTime: now,
            duration: coopDur,
            startPos: primary.root.position.clone(),
            pickPos: pickPos.clone(),
            dropPos: dropPos.clone(),
            pieceObj,
            pieceBaseY,
            coopSide: -1,
          };
          helper.task = {
            kind: 'push',
            startTime: now,
            duration: coopDur,
            startPos: helper.root.position.clone(),
            pickPos: pickPos.clone(),
            dropPos: dropPos.clone(),
            pieceObj: null,
            pieceBaseY,
            coopSide: 1,
          };
          return { dwarfId: primary.id, catcherId: helper.id, usedPieceSync: pieceObj !== null, durationSec: coopDur };
        }
      }

      const soloDur = durationOverrideSec ?? (style === 'push' ? 1.55 : 1.4);
      primary.task = {
        kind: style,
        startTime: now,
        duration: soloDur,
        startPos: primary.root.position.clone(),
        pickPos: pickPos.clone(),
        dropPos: dropPos.clone(),
        pieceObj,
        pieceBaseY,
      };
      return { dwarfId: primary.id, usedPieceSync: pieceObj !== null, durationSec: soloDur };
    }

    if (kind === 'fly') {
      const flyDur = durationOverrideSec ?? 1.9;
      this.setMood('throwing', flyDur + 0.3);
      const usedIds = new Set<DwarfId>([primary.id]);
      const takeFreeDwarf = (): DwarfEntity | null => {
        const found =
          this.dwarfs.find((d) => !usedIds.has(d.id) && !d.task && d.idleAct !== 'pee') ??
          this.dwarfs.find((d) => !usedIds.has(d.id) && !d.task) ??
          null;
        if (!found) return null;
        usedIds.add(found.id);
        if (found.idleAct === 'pee' || found.idleAct === 'tea') {
          this.releasePeeOccupant(found.id);
          this.releaseTeaOccupant(found.id);
          found.teaCup.visible = false;
          found.idleAct = 'signature';
          found.root.visible = true;
          found.root.position.copy(found.homePos);
        } else if (found.idleAct !== 'signature') {
          if (found.idleAct === 'pipe') this.hideDocPipe();
          if (found.idleAct === 'read') this.hideReadingBook(found, true);
          if (found.idleAct === 'sweep') this.resetSneezyBroomOffset();
          if (
            (found.idleAct === 'broom-air-guitar' ||
              found.idleAct === 'broom-twirl' ||
              found.idleAct === 'gem-gaze') &&
            !found.toolIsDown
          ) {
            this.resetDwarfTool(found);
          }
          found.idleAct = 'signature';
        }
        this.resetDwarfHat(found);
        this.resetDwarfArmScales(found);
        if (found.toolIsDown) this.resetDwarfTool(found);
        found.taskQueue.length = 0;
        return found;
      };

      const throwHelper = takeFreeDwarf();
      const catcherA = takeFreeDwarf() ?? this.dwarfs[(primary.index + 1) % this.dwarfs.length];
      const catcherB = takeFreeDwarf();

      primary.task = {
        kind: 'throw',
        startTime: now,
        duration: flyDur,
        startPos: primary.root.position.clone(),
        pickPos: pickPos.clone(),
        dropPos: dropPos.clone(),
        pieceObj,
        pieceBaseY,
        sparkAtLaunchDone: false,
        sparkAtLandDone: false,
        coopSide: throwHelper ? -1 : undefined,
      };
      if (throwHelper) {
        throwHelper.task = {
          kind: 'throw',
          startTime: now,
          duration: flyDur,
          startPos: throwHelper.root.position.clone(),
          pickPos: pickPos.clone(),
          dropPos: dropPos.clone(),
          pieceObj: null,
          pieceBaseY,
          sparkAtLaunchDone: true,
          sparkAtLandDone: true,
          coopSide: 1,
        };
      }
      catcherA.task = {
        kind: 'catch',
        startTime: now,
        duration: flyDur,
        startPos: catcherA.root.position.clone(),
        pickPos: pickPos.clone(),
        dropPos: dropPos.clone(),
        pieceObj: null,
        pieceBaseY,
        coopSide: catcherB ? -1 : undefined,
      };
      if (catcherB) {
        catcherB.task = {
          kind: 'catch',
          startTime: now,
          duration: flyDur,
          startPos: catcherB.root.position.clone(),
          pickPos: pickPos.clone(),
          dropPos: dropPos.clone(),
          pieceObj: null,
          pieceBaseY,
          coopSide: 1,
        };
      }
      return { dwarfId: primary.id, catcherId: catcherA.id, usedPieceSync: pieceObj !== null, durationSec: flyDur };
    }

    const capDur = durationOverrideSec ?? 1.6;
    this.setMood('capture', capDur + 0.15);
    const capturer =
      this.dwarfs.find((d) => (d.id === 'grumpy' || d.id === 'dopey') && !d.task) ?? primary;
    capturer.task = {
      kind: 'capture',
      startTime: now,
      duration: capDur,
      startPos: capturer.root.position.clone(),
      pickPos: pickPos.clone(),
      dropPos: dropPos.clone(),
      pieceObj,
      pieceBaseY,
    };
    return { dwarfId: capturer.id, usedPieceSync: pieceObj !== null, durationSec: capDur };
  }

  private readonly _pickCenter = new THREE.Vector3();
  private readonly _pickSphere = new THREE.Sphere(new THREE.Vector3(), 0.66);

  /** Fast zero-allocation hover hit-test against the seven visible dwarfs. */
  public pickDwarfAtRay(raycaster: THREE.Raycaster): DwarfId | null {
    if (!this.visible) return null;
    let closestId: DwarfId | null = null;
    let closestDistSq = Infinity;
    for (let i = 0; i < this.dwarfs.length; i++) {
      const d = this.dwarfs[i];
      if (!d.root.visible) continue;
      this._pickCenter.set(d.root.position.x, d.root.position.y + 0.68, d.root.position.z);
      this._pickSphere.center.copy(this._pickCenter);
      if (raycaster.ray.intersectsSphere(this._pickSphere)) {
        const distSq = raycaster.ray.origin.distanceToSquared(this._pickCenter);
        if (distSq < closestDistSq) {
          closestDistSq = distSq;
          closestId = d.id;
        }
      }
    }
    return closestId;
  }

  public update(t: number, dt: number): void {
    this.lastAnimTime = t;
    if (!this.visible) return;
    const now = performance.now() / 1000;

    this.tryStartBoardDance(t);
    this.tryStartSocialScene(t);
    if (this.bootDangerTimer > 0) {
      this.bootDangerTimer = Math.max(0, this.bootDangerTimer - dt);
      if (this.bootDangerTimer === 0) {
        this.swFleeActive = false;
        this.dwarfFleeMap.clear();
      }
    }
    this.updateGardenBench(t, dt);
    this.updateSnowWhite(t, dt);

    for (let i = 0; i < this.dwarfs.length; i++) {
      const d = this.dwarfs[i];
      if (this.pieceHopDwarfId === d.id && !d.task) continue;
      if (d.task) {
        this.updateDwarfTask(d, now, t, dt);
      } else {
        this.updateDwarfIdle(d, t, dt);
      }
    }

    if (
      (this.gameEndState !== 'none' || this.waitingForFirstMove) &&
      !this.boardDanceActive &&
      this.bootDangerTimer === 0
    ) {
      this.resolvePostMatchSeparation(dt);
    }

    this.updatePieceHop(t, dt);
    this.updateSocialScene(t, dt);
    this.forageDirector.update(t, dt, (id) => {
      if (
        !this.visible ||
        this.gameEndState !== 'none' ||
        this.boardDanceActive ||
        this.bootDangerTimer > 0 ||
        this.pieceHopDwarfId === id
      ) {
        return false;
      }
      if (id === 'doc' && (this.docRockingActive || this.docRockingSeated)) return false;
      if (this.benchCompanionId === id && this.benchCompanionPhase !== 'none') return false;
      const d = this.dwarfs.find((dw) => dw.id === id);
      if (!d) return false;
      return (
        !d.task &&
        d.idleAct === 'signature' &&
        d.reactionKind === 'none' &&
        !this.gardenToolsDirector.isDwarfActive(id) &&
        !this.isDwarfInSocialScene(d) &&
        d.root.visible
      );
    });
    this.gardenToolsDirector.update(t, dt, (id) => {
      if (
        !this.visible ||
        this.gameEndState !== 'none' ||
        this.boardDanceActive ||
        this.bootDangerTimer > 0 ||
        this.pieceHopDwarfId === id
      ) {
        return false;
      }
      if (id === 'doc' && (this.docRockingActive || this.docRockingSeated)) return false;
      if (this.benchCompanionId === id && this.benchCompanionPhase !== 'none') return false;
      if (this.forageDirector.isDwarfActive(id)) return false;
      const d = this.dwarfs.find((dw) => dw.id === id);
      if (!d) return false;
      return (
        !d.task &&
        d.idleAct === 'signature' &&
        d.reactionKind === 'none' &&
        !this.isDwarfInSocialScene(d) &&
        d.root.visible
      );
    });
    // Always keep Snow White and every dwarf cleanly separated (even during active play, carrying, roaming & butterfly chases)
    this.resolveSnowWhiteDwarfSeparation();
    this.updateSteam(t, dt);
    if (this.rockingChairPivot && (!this.docRockingSeated || this.boardDanceActive || this.bootDangerTimer > 0)) {
      this.docRockingAngle = THREE.MathUtils.damp(this.docRockingAngle, 0, 5.0, dt);
      this.rockingChairPivot.rotation.x = this.docRockingAngle;
    }
    this.updateDanceSparks(dt);
    this.updatePipeFireSparks(dt);
    this.updateDustMotes(dt);
    this.updateBoardCracks(dt);

    for (let i = 0; i < this.sparks.length; i++) {
      const s = this.sparks[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        s.points.visible = false;
        continue;
      }
      const count = s.posArr.length / 3;
      for (let k = 0; k < count; k++) {
        const b = k * 3;
        s.velArr[b + 1] -= 3.8 * dt;
        s.posArr[b] += s.velArr[b] * dt;
        s.posArr[b + 1] += s.velArr[b + 1] * dt;
        s.posArr[b + 2] += s.velArr[b + 2] * dt;
      }
      (s.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  /**
   * Zero-allocation soft collision separation keeping post-match roaming dwarfs from
   * clipping into each other, Doc's rocking chair, Snow White, or the board rail.
   */
  private resolveSnowWhiteDwarfSeparation(): void {
    const sw = this.snowWhite;
    if (!sw || !sw.root.visible) return;
    const roamMode = this.waitingForFirstMove && this.gameEndState === 'none';

    for (let i = 0; i < this.dwarfs.length; i++) {
      const d = this.dwarfs[i];
      if (!d.root.visible) continue;
      if (this.pieceHopDwarfId === d.id) continue;
      if (d.id === 'doc' && (this.docRockingSeated || this.docRockingActive)) continue;
      if (this.benchCompanionId === d.id && this.benchCompanionPhase !== 'none') continue;
      if (this.benchPhase === 'seated' || this.benchPhase === 'sw-walk-to') continue;
      if (this.boardDanceActive && this.boardDancePartners.includes(d.id)) continue;

      const atHome =
        !roamMode &&
        !d.task &&
        !d.postMatchActive &&
        Math.hypot(d.root.position.x - d.homePos.x, d.root.position.z - d.homePos.z) < 0.25;
      const minSwDist = atHome ? 1.0 : 1.24;

      let dx = d.root.position.x - sw.root.position.x;
      let dz = d.root.position.z - sw.root.position.z;
      let dist = Math.hypot(dx, dz);
      if (dist >= minSwDist) continue;
      if (dist < 0.001) {
        dx = d.root.position.x < 0 ? -1 : 1;
        dz = -0.35;
        dist = Math.hypot(dx, dz);
      }
      const push = (minSwDist - dist) * 0.45;
      const nx = dx / dist;
      const nz = dz / dist;
      d.root.position.x += nx * push;
      d.root.position.z += nz * push;
      if (roamMode && !d.task && d.idleAct === 'signature') {
        d.roamX = d.root.position.x;
        d.roamZ = d.root.position.z;
      }
    }
  }

  private resolvePostMatchSeparation(dt: number): void {
    const minDwarfDist = 1.12;
    const minSwDist = 1.28;
    const minChairDist = 1.08;
    // Gentle steering cap so separation never overpowers the dwarfs' calm walking pace or pins them shaking in place
    const maxStep = Math.min(0.14, Math.max(0.02, dt * 0.58));
    const sw = this.snowWhite;

    const roamMode = this.waitingForFirstMove && this.gameEndState === 'none';

    for (let i = 0; i < this.dwarfs.length; i++) {
      const a = this.dwarfs[i];
      if ((!a.postMatchActive && !roamMode) || !a.root.visible) continue;
      if (this.pieceHopDwarfId === a.id) continue;
      const aFixed =
        (a.id === 'doc' && (this.docRockingSeated || this.docRockingActive)) ||
        (this.benchCompanionId === a.id && this.benchCompanionPhase !== 'none');

      for (let j = i + 1; j < this.dwarfs.length; j++) {
        const b = this.dwarfs[j];
        if ((!b.postMatchActive && !roamMode) || !b.root.visible) continue;
        if (this.pieceHopDwarfId === b.id) continue;
        const bFixed =
          (b.id === 'doc' && (this.docRockingSeated || this.docRockingActive)) ||
          (this.benchCompanionId === b.id && this.benchCompanionPhase !== 'none');
        if (aFixed && bFixed) continue;

        let dx = b.root.position.x - a.root.position.x;
        let dz = b.root.position.z - a.root.position.z;
        let dist = Math.hypot(dx, dz);
        if (dist >= minDwarfDist) continue;
        if (dist < 0.001) {
          dx = (j - i) % 2 === 0 ? 1 : -1;
          dz = 0.25;
          dist = Math.hypot(dx, dz);
        }
        const push = Math.min(maxStep, (minDwarfDist - dist) * 0.42);
        const nx = dx / dist;
        const nz = dz / dist;
        if (aFixed) {
          b.root.position.x += nx * push * 1.4;
          b.root.position.z += nz * push * 1.4;
        } else if (bFixed) {
          a.root.position.x -= nx * push * 1.4;
          a.root.position.z -= nz * push * 1.4;
        } else {
          a.root.position.x -= nx * push;
          a.root.position.z -= nz * push;
          b.root.position.x += nx * push;
          b.root.position.z += nz * push;
        }
      }

      if (aFixed) continue;

      // Keep roaming dwarfs gently clear of Snow White
      if (sw && sw.root.visible) {
        let dx = a.root.position.x - sw.root.position.x;
        let dz = a.root.position.z - sw.root.position.z;
        let dist = Math.hypot(dx, dz);
        if (dist < minSwDist) {
          if (dist < 0.001) {
            dx = a.root.position.x < 0 ? -1 : 1;
            dz = -0.35;
            dist = Math.hypot(dx, dz);
          }
          const push = Math.min(maxStep * 1.2, (minSwDist - dist) * 0.5);
          a.root.position.x += (dx / dist) * push;
          a.root.position.z += (dz / dist) * push;
        }
      }

      // Keep other dwarfs clear of the wooden rocking chair (Doc is excluded via aFixed when walking to/in it!)
      if (this.rockingChairBase) {
        const dx = a.root.position.x - this.rockingChairX;
        const dz = a.root.position.z - this.rockingChairZ;
        const dist = Math.hypot(dx, dz);
        if (dist < minChairDist && dist > 0.001) {
          const push = Math.min(maxStep * 1.3, (minChairDist - dist) * 0.55);
          a.root.position.x += (dx / dist) * push;
          a.root.position.z += (dz / dist) * push;
        }
      }

      // Keep wandering dwarfs cleanly clear of the wooden garden bench behind the board
      if (this.gardenBenchGroup) {
        const bx = a.root.position.x - this.gardenBenchX;
        const bz = a.root.position.z - this.gardenBenchZ;
        if (Math.abs(bx) < 1.54 && Math.abs(bz) < 0.84) {
          const pushZ = bz >= 0 ? 0.84 - bz : -0.84 - bz;
          a.root.position.z += THREE.MathUtils.clamp(pushZ * 0.5, -maxStep * 1.3, maxStep * 1.3);
        }
      }

      // Keep post-match dwarfs strolling around the finished board rectangle rather than through its pieces
      if (!roamMode && Math.abs(a.root.position.x) < 4.82 && Math.abs(a.root.position.z) < 4.82) {
        const pushBack = -4.82 - a.root.position.z;
        const pushFront = 4.82 - a.root.position.z;
        const pushSide = (a.root.position.x < 0 ? -4.82 : 4.82) - a.root.position.x;
        const dBack = Math.abs(pushBack);
        const dFront = Math.abs(pushFront);
        const dSide = Math.abs(pushSide);
        if (dBack <= dSide && dBack <= dFront) {
          a.root.position.z = -4.82;
        } else if (dFront <= dSide) {
          a.root.position.z = 4.82;
        } else {
          a.root.position.x = a.root.position.x < 0 ? -4.82 : 4.82;
        }
      }
      a.root.position.x = THREE.MathUtils.clamp(a.root.position.x, -6.65, 6.65);
      a.root.position.z = THREE.MathUtils.clamp(a.root.position.z, -8.55, 5.75);
    }
  }

  private getRoamSurfaceY(x: number, z: number, groundY: number): number {
    const cheb = Math.max(Math.abs(x), Math.abs(z));
    if (cheb <= BOARD_HALF_SIZE) {
      return BOARD_SURFACE_Y + 0.06;
    }
    if (cheb <= BOARD_OUTER_HALF_SIZE + 0.14) {
      return BOARD_EDGE_RAIL_TOP_Y + 0.06;
    }
    return groundY;
  }

  private getReservePieceTop(player: Player, index: number): { x: number; y: number; z: number } {
    const side = player === 'light' ? -1 : 1;
    const col = index % 2;
    const row = Math.floor(index / 2);
    return {
      x: side * 5.55 + (col === 0 ? -0.5 : 0.5),
      y: 0.36 + 0.275 + 0.06, // SIDE_HOVER_Y (0.36) + carved wood disc height (0.275) + foot offset (0.06)
      z: 0.28 + row * 0.9,
    };
  }

  private updatePieceHop(t: number, dt: number): void {
    if (
      !this.waitingForFirstMove ||
      this.gameEndState !== 'none' ||
      this.boardDanceActive ||
      this.bootDangerTimer > 0
    ) {
      if (this.pieceHopDwarfId !== null) {
        this.pieceHopDwarfId = null;
        this.pieceHopPhase = 'idle';
      }
      return;
    }

    if (this.pieceHopDwarfId === null) {
      if (t < this.pieceHopNextAt) return;
      const hopperOrder: DwarfId[] = ['dopey', 'happy', 'bashful', 'sneezy', 'grumpy', 'doc', 'sleepy'];
      const lockedActs = new Set<DwarfIdleAct>(['pee', 'tea', 'read', 'pipe', 'sweep', 'pickaxe-strike']);
      let chosen: DwarfEntity | undefined;
      let chosenCursor = this.pieceHopCursor;
      // Pass 1: prefer a completely free dwarf not currently foraging or in a social scene
      for (let i = 0; i < hopperOrder.length; i++) {
        const candidateId = hopperOrder[(this.pieceHopCursor + i) % hopperOrder.length];
        const cand = this.dwarfs.find((dw) => dw.id === candidateId);
        if (
          cand &&
          cand.root.visible &&
          !cand.task &&
          cand.idleAct === 'signature' &&
          cand.reactionKind === 'none' &&
          !this.forageDirector.isDwarfActive(cand.id) &&
          !this.gardenToolsDirector.isDwarfActive(cand.id) &&
          !this.isDwarfInSocialScene(cand)
        ) {
          chosen = cand;
          chosenCursor = (this.pieceHopCursor + i + 1) % hopperOrder.length;
          break;
        }
      }
      // Pass 2: if everyone is busy with light idle acts or foraging, borrow one cleanly so the hop sequence always shows!
      if (!chosen) {
        for (let i = 0; i < hopperOrder.length; i++) {
          const candidateId = hopperOrder[(this.pieceHopCursor + i) % hopperOrder.length];
          const cand = this.dwarfs.find((dw) => dw.id === candidateId);
          if (
            cand &&
            cand.root.visible &&
            !cand.task &&
            !lockedActs.has(cand.idleAct) &&
            cand.reactionKind === 'none' &&
            !this.isDwarfInSocialScene(cand)
          ) {
            chosen = cand;
            chosenCursor = (this.pieceHopCursor + i + 1) % hopperOrder.length;
            break;
          }
        }
      }
      if (!chosen) {
        this.pieceHopNextAt = t + 1.5;
        return;
      }
      if (this.forageDirector.isDwarfActive(chosen.id)) {
        this.forageDirector.cancelDwarf(chosen.id);
      }
      if (this.gardenToolsDirector.isDwarfActive(chosen.id)) {
        this.gardenToolsDirector.cancelDwarf(chosen.id);
      }
      if (chosen.idleAct !== 'signature') {
        this.resetDwarfHat(chosen);
        this.resetDwarfArmScales(chosen);
        chosen.idleAct = 'signature';
      }
      this.pieceHopCursor = chosenCursor;
      this.pieceHopDwarfId = chosen.id;
      this.pieceHopPlayer = this.pieceHopCursor % 2 === 1 ? 'light' : 'dark';
      this.pieceHopIndex = 0;
      const slot0 = this.getReservePieceTop(this.pieceHopPlayer, 0);
      this.pieceHopFromX = chosen.root.position.x;
      this.pieceHopFromY = chosen.root.position.y;
      this.pieceHopFromZ = chosen.root.position.z;
      this.pieceHopToX = slot0.x;
      this.pieceHopToY = chosen.homePos.y;
      this.pieceHopToZ = -0.58; // clear takeoff spot just behind resting piece #0
      const dist = Math.hypot(this.pieceHopToX - this.pieceHopFromX, this.pieceHopToZ - this.pieceHopFromZ);
      this.pieceHopPhase = 'approach';
      this.pieceHopPhaseStart = t;
      this.pieceHopPhaseDur = THREE.MathUtils.clamp(dist / 1.15, 0.95, 4.5);
      return;
    }

    const d = this.dwarfs.find((dw) => dw.id === this.pieceHopDwarfId);
    if (!d || d.task || !d.root.visible) {
      this.pieceHopDwarfId = null;
      this.pieceHopPhase = 'idle';
      this.pieceHopNextAt = t + 5.0;
      return;
    }

    const elapsed = t - this.pieceHopPhaseStart;
    const u = Math.min(1, elapsed / Math.max(0.001, this.pieceHopPhaseDur));

    if (this.pieceHopPhase === 'approach') {
      const ease = u * u * (3 - 2 * u);
      const px = THREE.MathUtils.lerp(this.pieceHopFromX, this.pieceHopToX, ease);
      const pz = THREE.MathUtils.lerp(this.pieceHopFromZ, this.pieceHopToZ, ease);
      const baseY = this.getRoamSurfaceY(px, pz, d.homePos.y);
      const stride = t * 7.8 + d.index;
      d.root.position.x = px;
      d.root.position.z = pz;
      d.root.position.y = THREE.MathUtils.damp(d.root.position.y, baseY + Math.abs(Math.sin(stride)) * 0.12, 14, dt);
      const dx = this.pieceHopToX - this.pieceHopFromX;
      const dz = this.pieceHopToZ - this.pieceHopFromZ;
      if (Math.hypot(dx, dz) > 0.05) {
        d.root.rotation.y = THREE.MathUtils.damp(d.root.rotation.y, Math.atan2(dx, dz), 10, dt);
      }
      d.body.rotation.x = THREE.MathUtils.damp(d.body.rotation.x, 0.12, 10, dt);
      d.body.rotation.z = THREE.MathUtils.damp(d.body.rotation.z, Math.sin(stride) * 0.09, 10, dt);
      d.leftArm.rotation.x = THREE.MathUtils.damp(d.leftArm.rotation.x, Math.sin(stride) * 0.5, 12, dt);
      d.rightArm.rotation.x = THREE.MathUtils.damp(d.rightArm.rotation.x, -Math.sin(stride) * 0.5, 12, dt);
      d.leftArm.rotation.z = THREE.MathUtils.damp(d.leftArm.rotation.z, -0.15, 10, dt);
      d.rightArm.rotation.z = THREE.MathUtils.damp(d.rightArm.rotation.z, 0.15, 10, dt);
      d.roamX = px;
      d.roamZ = pz;

      if (u >= 1) {
        const target = this.getReservePieceTop(this.pieceHopPlayer, 0);
        this.pieceHopFromX = d.root.position.x;
        this.pieceHopFromY = d.root.position.y;
        this.pieceHopFromZ = d.root.position.z;
        this.pieceHopToX = target.x;
        this.pieceHopToY = target.y;
        this.pieceHopToZ = target.z;
        this.pieceHopPhase = 'jump';
        this.pieceHopPhaseStart = t;
        this.pieceHopPhaseDur = 0.44;
      }
      return;
    }

    if (this.pieceHopPhase === 'jump') {
      const arc = Math.sin(u * Math.PI) * 0.82;
      d.root.position.x = THREE.MathUtils.lerp(this.pieceHopFromX, this.pieceHopToX, u);
      d.root.position.z = THREE.MathUtils.lerp(this.pieceHopFromZ, this.pieceHopToZ, u);
      d.root.position.y = THREE.MathUtils.lerp(this.pieceHopFromY, this.pieceHopToY, u) + arc;
      const dx = this.pieceHopToX - this.pieceHopFromX;
      const dz = this.pieceHopToZ - this.pieceHopFromZ;
      if (Math.hypot(dx, dz) > 0.04) {
        d.root.rotation.y = THREE.MathUtils.damp(d.root.rotation.y, Math.atan2(dx, dz), 12, dt);
      }
      // Joyful mid-air tuck & balance arms
      d.body.rotation.x = THREE.MathUtils.damp(d.body.rotation.x, (0.5 - u) * 0.36, 12, dt);
      d.body.rotation.z = THREE.MathUtils.damp(d.body.rotation.z, 0, 10, dt);
      d.leftArm.rotation.x = THREE.MathUtils.damp(d.leftArm.rotation.x, -0.75, 14, dt);
      d.rightArm.rotation.x = THREE.MathUtils.damp(d.rightArm.rotation.x, -0.75, 14, dt);
      d.leftArm.rotation.z = THREE.MathUtils.damp(d.leftArm.rotation.z, -0.82, 14, dt);
      d.rightArm.rotation.z = THREE.MathUtils.damp(d.rightArm.rotation.z, 0.82, 14, dt);
      d.roamX = d.root.position.x;
      d.roamZ = d.root.position.z;

      if (u >= 1) {
        this.onPieceHopLand?.(this.pieceHopPlayer, this.pieceHopIndex);
        this.spawnDustMotes(_pos.set(this.pieceHopToX, this.pieceHopToY - 0.02, this.pieceHopToZ), 5, false);
        if (this.pieceHopIndex === 0 || this.pieceHopIndex === 4 || this.pieceHopIndex === 8) {
          this.spawnSpark(_pos.set(this.pieceHopToX, this.pieceHopToY + 0.35, this.pieceHopToZ));
        }
        this.pieceHopPhase = 'land';
        this.pieceHopPhaseStart = t;
        this.pieceHopPhaseDur = this.pieceHopIndex >= 8 ? 0.44 : 0.24;
      }
      return;
    }

    if (this.pieceHopPhase === 'land') {
      // Quick springy balance dip right on top of the wooden game piece
      const dip = Math.sin(u * Math.PI) * 0.07;
      d.root.position.x = this.pieceHopToX;
      d.root.position.z = this.pieceHopToZ;
      d.root.position.y = this.pieceHopToY - dip;
      d.body.rotation.x = THREE.MathUtils.damp(d.body.rotation.x, Math.sin(u * Math.PI) * 0.22, 14, dt);
      d.leftArm.rotation.z = THREE.MathUtils.damp(d.leftArm.rotation.z, -0.68, 12, dt);
      d.rightArm.rotation.z = THREE.MathUtils.damp(d.rightArm.rotation.z, 0.68, 12, dt);
      if (this.pieceHopIndex >= 8) {
        d.root.rotation.y += dt * Math.PI * 2.2;
      }

      if (u >= 1) {
        if (this.pieceHopIndex < 8) {
          this.pieceHopIndex++;
          const next = this.getReservePieceTop(this.pieceHopPlayer, this.pieceHopIndex);
          this.pieceHopFromX = d.root.position.x;
          this.pieceHopFromY = this.pieceHopToY;
          this.pieceHopFromZ = d.root.position.z;
          this.pieceHopToX = next.x;
          this.pieceHopToY = next.y;
          this.pieceHopToZ = next.z;
          this.pieceHopPhase = 'jump';
          this.pieceHopPhaseStart = t;
          this.pieceHopPhaseDur = 0.44;
        } else {
          // Cheerful final hop off the 9th resting piece onto the front clearing!
          const side = this.pieceHopPlayer === 'light' ? -1 : 1;
          this.pieceHopFromX = d.root.position.x;
          this.pieceHopFromY = this.pieceHopToY;
          this.pieceHopFromZ = d.root.position.z;
          this.pieceHopToX = side * 4.85;
          this.pieceHopToY = d.homePos.y;
          this.pieceHopToZ = 4.95;
          this.pieceHopPhase = 'exit';
          this.pieceHopPhaseStart = t;
          this.pieceHopPhaseDur = 0.56;
          this.spawnSpark(_pos.set(this.pieceHopFromX, this.pieceHopFromY + 0.5, this.pieceHopFromZ));
        }
      }
      return;
    }

    // exit: leap down cleanly onto the meadow and resume free roaming
    const arc = Math.sin(u * Math.PI) * 0.78;
    d.root.position.x = THREE.MathUtils.lerp(this.pieceHopFromX, this.pieceHopToX, u);
    d.root.position.z = THREE.MathUtils.lerp(this.pieceHopFromZ, this.pieceHopToZ, u);
    d.root.position.y = THREE.MathUtils.lerp(this.pieceHopFromY, this.pieceHopToY, u) + arc;
    d.roamX = d.root.position.x;
    d.roamZ = d.root.position.z;
    d.leftArm.rotation.x = THREE.MathUtils.damp(d.leftArm.rotation.x, -1.65, 12, dt);
    d.rightArm.rotation.x = THREE.MathUtils.damp(d.rightArm.rotation.x, -1.65, 12, dt);

    if (u >= 1) {
      d.roamWaitUntil = t + 0.9 + Math.random() * 1.1;
      d.roamWaypoints.length = 0;
      d.roamWpIdx = 0;
      d.roamFaceYaw = d.root.rotation.y;
      d.roamStuckTime = 0;
      this.pieceHopDwarfId = null;
      this.pieceHopPhase = 'idle';
      this.pieceHopNextAt = t + 9.0 + Math.random() * 6.0;
    }
  }

  private releaseBenchCompanion(resumeAt?: number): void {
    if (this.benchCompanionId) {
      const comp = this.dwarfs.find((dw) => dw.id === this.benchCompanionId);
      if (comp && this.benchCompanionToolHidden && comp.toolGroup && !comp.toolIsDown) {
        comp.toolGroup.visible = true;
      }
      if (comp) {
        comp.roamX = comp.root.position.x;
        comp.roamZ = comp.root.position.z;
      }
    }
    this.benchCompanionId = null;
    this.benchCompanionPhase = 'none';
    this.benchCompanionToolHidden = false;
    if (resumeAt !== undefined) this.benchNextAt = Math.max(this.benchNextAt, resumeAt);
  }

  private releaseGardenBench(resumeAt: number): void {
    this.releaseBenchCompanion();
    this.benchPhase = 'idle';
    this.benchNextAt = Math.max(this.benchNextAt, resumeAt);
  }

  /**
   * Manages the wooden garden bench behind the upper board edge:
   * during off-match life, Snow White periodically strolls over to sit alone
   * or side-by-side with a companion dwarf for a relaxing woodland chat.
   */
  private updateGardenBench(t: number, dt: number): void {
    const sw = this.snowWhite;
    if (!sw || !this.gardenBenchGroup) return;

    const postMatchOffActive = this.gameEndState !== 'none' && this.postMatchDispersed;
    const isOffMatch = (this.waitingForFirstMove && this.gameEndState === 'none') || postMatchOffActive;
    const effectiveMood = postMatchOffActive ? 'welcome' : this.snowWhiteReaction;
    const eligible =
      this.visible &&
      isOffMatch &&
      !this.boardDanceActive &&
      !this.desperate &&
      !this.swFleeActive &&
      this.bootDangerTimer === 0 &&
      this.swCottagePhase === 'idle' &&
      !this.socialScene &&
      effectiveMood === 'welcome';

    if (!eligible) {
      if (this.benchPhase !== 'idle' || this.benchCompanionId !== null) {
        this.releaseGardenBench(t + 10.0);
      }
      return;
    }

    // Release companion immediately if called for a match move/task
    if (this.benchCompanionId) {
      const compCheck = this.dwarfs.find((dw) => dw.id === this.benchCompanionId);
      if (!compCheck || compCheck.task || this.pieceHopDwarfId === compCheck.id || compCheck.reactionKind !== 'none') {
        this.releaseBenchCompanion();
      }
    }

    if (this.benchPhase === 'idle') {
      if (t >= this.benchNextAt && !this.snowWhiteDancing) {
        this.benchSwAlone = Math.random() < 0.42;
        this.benchSwStartX = sw.root.position.x;
        this.benchSwStartZ = sw.root.position.z;
        this.benchStayDur = 13.0 + Math.random() * 6.5;
        this.benchPhase = 'sw-walk-to';
        this.benchPhaseStart = t;
        this.benchCompanionId = null;
        this.benchCompanionPhase = 'none';

        if (!this.benchSwAlone) {
          const candidates = this.dwarfs.filter(
            (dw) =>
              dw.root.visible &&
              !dw.task &&
              dw.idleAct === 'signature' &&
              dw.reactionKind === 'none' &&
              !this.forageDirector.isDwarfActive(dw.id) &&
              !this.gardenToolsDirector.isDwarfActive(dw.id) &&
              !(dw.id === 'doc' && (this.docRockingActive || this.docRockingSeated)) &&
              this.pieceHopDwarfId !== dw.id
          );
          if (candidates.length > 0) {
            const pick = candidates[Math.floor(Math.random() * candidates.length)];
            this.benchCompanionId = pick.id;
            this.benchCompanionPhase = 'walk-to';
            this.benchCompanionStart = t;
            if (pick.toolGroup && !pick.toolIsDown) {
              pick.toolGroup.visible = false;
              this.benchCompanionToolHidden = true;
            }
          } else {
            this.benchSwAlone = true;
          }
        }
      }
      return;
    }

    const swSeatX = this.gardenBenchX + (this.benchCompanionId ? this.benchSeatLeftX : 0.0);
    const swSeatZ = this.gardenBenchZ + 0.10;
    const swFrontZ = this.gardenBenchZ + 0.72;

    if (this.benchPhase === 'sw-walk-to') {
      const dx = swSeatX - sw.root.position.x;
      const dz = swFrontZ - sw.root.position.z;
      const dist = Math.hypot(dx, dz);
      sw.root.visible = true;
      if (dist > 0.14) {
        const step = Math.min(dist, 0.92 * dt);
        sw.root.position.x += (dx / dist) * step;
        sw.root.position.z += (dz / dist) * step;
        sw.root.position.y = THREE.MathUtils.damp(sw.root.position.y, sw.homePos.y + Math.sin(t * 2.6) * 0.045, 8, dt);
        const yaw = Math.atan2(dx, dz);
        let diff = yaw - sw.body.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        sw.body.rotation.y += diff * Math.min(1, dt * 6);
        sw.body.rotation.x = THREE.MathUtils.damp(sw.body.rotation.x, 0.04, 6, dt);
        sw.body.rotation.z = Math.sin(t * 2.1) * 0.025;
        sw.leftArm.rotation.x = THREE.MathUtils.damp(sw.leftArm.rotation.x, -0.14 + Math.sin(t * 2.6) * 0.07, 8, dt);
        sw.rightArm.rotation.x = THREE.MathUtils.damp(sw.rightArm.rotation.x, -0.14 - Math.sin(t * 2.6) * 0.07, 8, dt);
      } else {
        this.benchPhase = 'seated';
        this.benchPhaseStart = t;
      }
    } else if (this.benchPhase === 'seated') {
      sw.root.visible = true;
      sw.root.position.x = THREE.MathUtils.damp(sw.root.position.x, swSeatX, 5.5, dt);
      sw.root.position.z = THREE.MathUtils.damp(sw.root.position.z, swSeatZ, 5.5, dt);
      sw.root.position.y = THREE.MathUtils.damp(sw.root.position.y, this.benchSeatY + 0.06, 6.0, dt);

      // Gently turn toward companion dwarf occasionally while seated, otherwise look warmly over the board
      const chatLook = this.benchCompanionId && this.benchCompanionPhase === 'seated'
        ? Math.sin(t * 0.72) * 0.28 + 0.18
        : Math.sin(t * 0.42) * 0.16;
      let diff = chatLook - sw.body.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      sw.body.rotation.y += diff * Math.min(1, dt * 3.8);
      sw.body.rotation.x = THREE.MathUtils.damp(sw.body.rotation.x, -0.05 + Math.sin(t * 1.1) * 0.015, 5, dt);
      sw.body.rotation.z = THREE.MathUtils.damp(sw.body.rotation.z, Math.sin(t * 0.9) * 0.018, 5, dt);
      sw.leftArm.rotation.x = THREE.MathUtils.damp(sw.leftArm.rotation.x, -0.45, 5, dt);
      sw.leftArm.rotation.z = THREE.MathUtils.damp(sw.leftArm.rotation.z, -0.22, 5, dt);
      sw.rightArm.rotation.x = THREE.MathUtils.damp(sw.rightArm.rotation.x, -0.45 + (this.benchCompanionId ? Math.sin(t * 1.6) * 0.08 : 0), 5, dt);
      sw.rightArm.rotation.z = THREE.MathUtils.damp(sw.rightArm.rotation.z, 0.22, 5, dt);

      if (t - this.benchPhaseStart >= this.benchStayDur) {
        this.benchPhase = 'sw-stand-up';
        this.benchPhaseStart = t;
        if (this.benchCompanionId && this.benchCompanionPhase !== 'stand-up') {
          this.benchCompanionPhase = 'stand-up';
          this.benchCompanionStart = t;
        }
      }
    } else if (this.benchPhase === 'sw-stand-up') {
      const k = Math.min(1, (t - this.benchPhaseStart) / 0.75);
      sw.root.position.z = THREE.MathUtils.damp(sw.root.position.z, swFrontZ, 6, dt);
      sw.root.position.y = THREE.MathUtils.damp(sw.root.position.y, sw.homePos.y, 6, dt);
      sw.body.rotation.x = THREE.MathUtils.damp(sw.body.rotation.x, 0.0, 6, dt);
      if (k >= 1) {
        this.swStrollTargetX = sw.root.position.x;
        this.swStrollTargetZ = swFrontZ + 0.12;
        this.swStrollNextAt = t + 3.5 + Math.random() * 2.5;
        this.benchPhase = 'idle';
        this.benchNextAt = t + 19.0 + Math.random() * 14.0;
      }
    }

    // Companion dwarf choreography (walks calmly over, hops onto right seat, chats, stands up gracefully)
    if (this.benchCompanionId) {
      const comp = this.dwarfs.find((dw) => dw.id === this.benchCompanionId);
      if (!comp) {
        this.releaseBenchCompanion();
        return;
      }
      const dSeatX = this.gardenBenchX + this.benchSeatRightX;
      const dSeatZ = this.gardenBenchZ + 0.11;
      const dFrontZ = this.gardenBenchZ + 0.74;

      if (this.benchCompanionPhase === 'walk-to') {
        const dx = dSeatX - comp.root.position.x;
        const dz = dFrontZ - comp.root.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.16) {
          const step = Math.min(dist, 0.88 * dt);
          comp.root.position.x += (dx / dist) * step;
          comp.root.position.z += (dz / dist) * step;
          const yaw = Math.atan2(dx, dz);
          let diff = yaw - comp.root.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          comp.root.rotation.y += diff * Math.min(1, dt * 7);
          const waddle = t * 7.0;
          comp.root.position.y = THREE.MathUtils.damp(comp.root.position.y, comp.homePos.y + Math.abs(Math.sin(waddle)) * 0.09, 12, dt);
          comp.body.rotation.x = THREE.MathUtils.damp(comp.body.rotation.x, 0.08, 8, dt);
          comp.body.rotation.z = Math.sin(waddle) * 0.07;
          comp.leftArm.rotation.x = Math.sin(waddle) * 0.42;
          comp.rightArm.rotation.x = -Math.sin(waddle) * 0.42;
        } else {
          this.benchCompanionPhase = 'seated';
          this.benchCompanionStart = t;
        }
      } else if (this.benchCompanionPhase === 'seated') {
        comp.root.position.x = THREE.MathUtils.damp(comp.root.position.x, dSeatX, 5.5, dt);
        comp.root.position.z = THREE.MathUtils.damp(comp.root.position.z, dSeatZ, 5.5, dt);
        comp.root.position.y = THREE.MathUtils.damp(comp.root.position.y, this.benchSeatY + 0.03, 6.0, dt);

        let diff = -0.18 - comp.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        comp.root.rotation.y += diff * Math.min(1, dt * 4.5);
        comp.body.rotation.x = THREE.MathUtils.damp(comp.body.rotation.x, -0.04, 6, dt);
        comp.body.rotation.z = THREE.MathUtils.damp(comp.body.rotation.z, Math.sin(t * 1.4 + comp.idlePhase) * 0.04, 6, dt);
        comp.head.rotation.y = Math.sin(t * 0.95 + comp.idlePhase) * 0.34 - 0.16;
        comp.head.rotation.x = Math.sin(t * 2.2 + comp.idlePhase) * 0.06;
        comp.leftArm.rotation.x = THREE.MathUtils.damp(comp.leftArm.rotation.x, -0.52, 6, dt);
        comp.rightArm.rotation.x = THREE.MathUtils.damp(comp.rightArm.rotation.x, -0.44 + Math.sin(t * 1.9 + comp.idlePhase) * 0.12, 6, dt);
      } else if (this.benchCompanionPhase === 'stand-up') {
        const k = Math.min(1, (t - this.benchCompanionStart) / 0.65);
        comp.root.position.z = THREE.MathUtils.damp(comp.root.position.z, dFrontZ, 6, dt);
        comp.root.position.y = THREE.MathUtils.damp(comp.root.position.y, comp.homePos.y, 6, dt);
        comp.body.rotation.x = THREE.MathUtils.damp(comp.body.rotation.x, 0, 6, dt);
        comp.head.rotation.y = THREE.MathUtils.damp(comp.head.rotation.y, 0, 6, dt);
        if (k >= 1) {
          this.releaseBenchCompanion();
        }
      }
    }
  }

  private updateSnowWhite(t: number, dt: number): void {
    const sw = this.snowWhite;
    if (!sw) return;

    if (this.snowWhiteReactionTimer > 0 && this.gameEndState === 'none') {
      this.snowWhiteReactionTimer = Math.max(0, this.snowWhiteReactionTimer - dt);
      if (this.snowWhiteReactionTimer === 0) this.snowWhiteReaction = 'welcome';
    }

    if (this.benchPhase !== 'idle') {
      return;
    }

    const mood = this.snowWhiteReaction;
    if (this.socialScene?.kind === 'sw-dance') {
      return;
    }
    const postMatchOffActive = this.gameEndState !== 'none' && this.postMatchDispersed;
    const isOffMatch = (this.waitingForFirstMove && this.gameEndState === 'none') || postMatchOffActive;
    const effectiveMood = postMatchOffActive ? 'welcome' : mood;
    const canCottageVisit =
      isOffMatch &&
      !this.boardDanceActive &&
      !this.desperate &&
      !this.swFleeActive &&
      effectiveMood === 'welcome';

    if (
      canCottageVisit &&
      this.swCottagePhase === 'idle' &&
      t >= this.swNextCottageAt &&
      this.cottageController?.isAvailable() &&
      this.teaOccupiedBy === null
    ) {
      this.snowWhiteDancing = false;
      this.swCottageStartX = sw.root.position.x;
      this.swCottageStartZ = sw.root.position.z;
      this.swCottagePhase = 'walk-to-door';
      this.swCottagePhaseStart = t;
    }

    if (this.swCottagePhase !== 'idle' && this.cottageController) {
      const route = this.cottageController.getDoorRoute();
      const elapsed = t - this.swCottagePhaseStart;
      const enterFaceY = route.doorFacingY + Math.PI;
      const exitFaceY = route.doorFacingY;
      let swPosX = sw.root.position.x;
      let swPosZ = sw.root.position.z;
      let swRotY = sw.body.rotation.y;

      if (this.swCottagePhase === 'walk-to-door') {
        const dur = 3.2;
        const k = Math.min(1, elapsed / dur);
        const ease = k * k * (3 - 2 * k);
        // Smooth gentle arc across the meadow behind the board toward the cottage doorstep
        const ctrlX = (this.swCottageStartX + route.thresholdPos.x) * 0.5;
        const ctrlZ = Math.min(this.swCottageStartZ, route.thresholdPos.z) - 0.55;
        const inv = 1 - ease;
        swPosX = inv * inv * this.swCottageStartX + 2 * inv * ease * ctrlX + ease * ease * route.thresholdPos.x;
        swPosZ = inv * inv * this.swCottageStartZ + 2 * inv * ease * ctrlZ + ease * ease * route.thresholdPos.z;
        const ddx = 2 * inv * (ctrlX - this.swCottageStartX) + 2 * ease * (route.thresholdPos.x - ctrlX);
        const ddz = 2 * inv * (ctrlZ - this.swCottageStartZ) + 2 * ease * (route.thresholdPos.z - ctrlZ);
        swRotY = Math.atan2(ddx, ddz);
        sw.root.visible = true;
        this.cottageController.setDoorOpen(0);
        if (k >= 1) {
          this.swCottagePhase = 'open-door';
          this.swCottagePhaseStart = t;
        }
      } else if (this.swCottagePhase === 'open-door') {
        const k = Math.min(1, elapsed / 0.8);
        swPosX = route.thresholdPos.x;
        swPosZ = route.thresholdPos.z;
        swRotY = enterFaceY;
        sw.root.visible = true;
        if (k >= 0.28) this.cottageController.setDoorOpen(1);
        if (k >= 1) {
          this.swCottagePhase = 'enter';
          this.swCottagePhaseStart = t;
        }
      } else if (this.swCottagePhase === 'enter') {
        const k = Math.min(1, elapsed / 1.0);
        swPosX = THREE.MathUtils.lerp(route.thresholdPos.x, route.insidePos.x, k);
        swPosZ = THREE.MathUtils.lerp(route.thresholdPos.z, route.insidePos.z, k);
        swRotY = enterFaceY;
        sw.root.visible = k < 0.72;
        this.cottageController.setDoorOpen(k < 0.82 ? 1 : 0);
        if (k >= 1) {
          this.swCottagePhase = 'inside';
          this.swCottagePhaseStart = t;
        }
      } else if (this.swCottagePhase === 'inside') {
        sw.root.visible = false;
        swPosX = route.insidePos.x;
        swPosZ = route.insidePos.z;
        this.cottageController.setDoorOpen(0);
        if (elapsed >= 8.5) {
          this.swCottagePhase = 'exit-open';
          this.swCottagePhaseStart = t;
        }
      } else if (this.swCottagePhase === 'exit-open') {
        sw.root.visible = false;
        swPosX = route.insidePos.x;
        swPosZ = route.insidePos.z;
        this.cottageController.setDoorOpen(1);
        if (elapsed >= 0.75) {
          this.swCottagePhase = 'exit';
          this.swCottagePhaseStart = t;
        }
      } else if (this.swCottagePhase === 'exit') {
        const k = Math.min(1, elapsed / 1.0);
        sw.root.visible = k > 0.14;
        swPosX = THREE.MathUtils.lerp(route.insidePos.x, route.thresholdPos.x, k);
        swPosZ = THREE.MathUtils.lerp(route.insidePos.z, route.thresholdPos.z, k);
        swRotY = exitFaceY;
        this.cottageController.setDoorOpen(1);
        if (k >= 1) {
          this.swCottagePhase = 'close-door';
          this.swCottagePhaseStart = t;
        }
      } else if (this.swCottagePhase === 'close-door') {
        const k = Math.min(1, elapsed / 0.65);
        sw.root.visible = true;
        swPosX = route.thresholdPos.x;
        swPosZ = route.thresholdPos.z;
        swRotY = exitFaceY + 0.35 * Math.sin(k * Math.PI);
        if (k >= 0.35) this.cottageController.setDoorOpen(0);
        if (k >= 1) {
          this.swCottageStartX = route.thresholdPos.x;
          this.swCottageStartZ = route.thresholdPos.z;
          this.swCottagePhase = 'walk-home';
          this.swCottagePhaseStart = t;
        }
      } else {
        const dur = 3.0;
        const k = Math.min(1, elapsed / dur);
        const ease = k * k * (3 - 2 * k);
        const targetX = isOffMatch ? this.swStrollTargetX : sw.homePos.x;
        const targetZ = isOffMatch ? this.swStrollTargetZ : sw.homePos.z;
        const ctrlX = (this.swCottageStartX + targetX) * 0.5;
        const ctrlZ = Math.min(this.swCottageStartZ, targetZ) - 0.55;
        const inv = 1 - ease;
        swPosX = inv * inv * this.swCottageStartX + 2 * inv * ease * ctrlX + ease * ease * targetX;
        swPosZ = inv * inv * this.swCottageStartZ + 2 * inv * ease * ctrlZ + ease * ease * targetZ;
        const ddx = 2 * inv * (ctrlX - this.swCottageStartX) + 2 * ease * (targetX - ctrlX);
        const ddz = 2 * inv * (ctrlZ - this.swCottageStartZ) + 2 * ease * (targetZ - ctrlZ);
        swRotY = k > 0.88 ? THREE.MathUtils.lerp(Math.atan2(ddx, ddz), 0, (k - 0.88) / 0.12) : Math.atan2(ddx, ddz);
        sw.root.visible = true;
        this.cottageController.setDoorOpen(0);
        if (k >= 1) {
          this.swCottagePhase = 'idle';
          this.swNextCottageAt = t + 16.0 + Math.random() * 14.0;
          this.swStrollNextAt = t + 3.5 + Math.random() * 3.0;
        }
      }

      sw.root.position.x = swPosX;
      sw.root.position.y = sw.homePos.y + Math.sin(t * 2.4) * 0.06;
      sw.root.position.z = swPosZ;
      sw.body.rotation.y = THREE.MathUtils.damp(sw.body.rotation.y, swRotY, 7, dt);
      sw.body.rotation.z = Math.sin(t * 1.4) * 0.03;
      sw.body.rotation.x = 0.04;
      sw.leftArm.rotation.x = -0.18 + Math.sin(t * 2.6) * 0.08;
      sw.rightArm.rotation.x = -0.18 - Math.sin(t * 2.6) * 0.08;
      sw.leftArm.rotation.z = -0.16;
      sw.rightArm.rotation.z = 0.16;
      return;
    }

    if (!sw.root.visible) sw.root.visible = true;

    // Gentle back-meadow strolling when waiting for the player's first move
    if (canCottageVisit && !this.snowWhiteDancing && t >= this.swStrollNextAt) {
      this.swStrollTargetX = (Math.random() - 0.5) * 4.6;
      this.swStrollTargetZ = -5.75 - Math.random() * 1.15;
      this.swStrollNextAt = t + 6.5 + Math.random() * 5.0;
    }

    const canDance =
      !this.desperate && !this.boardDanceActive && effectiveMood === 'welcome' && (this.gameEndState === 'none' || postMatchOffActive);

    if (!canDance && this.snowWhiteDancing) {
      this.snowWhiteDancing = false;
      this.snowWhiteNextDanceAt = t + 9 + Math.random() * 8;
    }

    if (canDance) {
      if (!this.snowWhiteDancing && t >= this.snowWhiteNextDanceAt) {
        this.snowWhiteDancing = true;
        this.snowWhiteDanceStart = t;
        this.snowWhiteDanceDuration = 5.6 + Math.random() * 2.2;
        this.snowWhiteDanceStyle = this.snowWhiteDanceStyle === 0 ? 1 : 0;
      } else if (this.snowWhiteDancing && t - this.snowWhiteDanceStart >= this.snowWhiteDanceDuration) {
        this.snowWhiteDancing = false;
        this.snowWhiteNextDanceAt = t + 11 + Math.random() * 10;
      }
    }

    const swBaseX = isOffMatch ? this.swStrollTargetX : sw.homePos.x;
    const swBaseZ = isOffMatch ? this.swStrollTargetZ : sw.homePos.z;
    let posX = swBaseX;
    let posY = sw.homePos.y + Math.sin(t * 1.35) * 0.065;
    let posZ = swBaseZ;
    let bodyY = 0;
    let bodyZ = Math.sin(t * 0.85) * 0.025;
    let lArmX = 0.04;
    let lArmZ = -0.14;
    let rArmX = 0.04;
    let rArmZ = 0.14;
    let headX = 0.02;
    let bodyX = 0;

    this.boardDanceHeadYTarget = null;
    if (this.boardDanceActive && !isOffMatch) {
      this.stopBoardDance(t, 0.6);
    }
    if (this.boardDanceActive) {
      const e = t - this.boardDanceStart;
      const liveSongT = themeSongs.getDanceWaltzTime();
      const songT = liveSongT !== null ? liveSongT : this.boardDanceSongOffsetSec + e;
      const songEnded = this.boardDanceFullSong && songT >= SNOW_WHITE_WALTZ_DURATION_SEC - 0.15;
      const clipEnded = !this.boardDanceFullSong && e >= this.boardDanceDuration;
      const waltzTimedOut = this.boardDanceFullSong && e >= this.boardDanceDuration + 6.0;
      if (songEnded || clipEnded || waltzTimedOut) {
        this.stopBoardDance(t, 0.9);
      } else {
        const enterWindow = this.boardDanceFullSong ? 2.4 : 1.05;
        const exitWindow = this.boardDanceFullSong ? 2.6 : 1.1;
        const remaining = this.boardDanceFullSong
          ? Math.max(0, SNOW_WHITE_WALTZ_DURATION_SEC - songT)
          : Math.max(0, this.boardDanceDuration - e);
        const edge = Math.min(1, e / enterWindow, remaining / exitWindow);
        const s = edge * edge * (3 - 2 * edge);
        const hopArc = e < enterWindow || remaining < exitWindow ? Math.sin(edge * Math.PI) * 0.30 : 0;

        const waltz = this.evaluateSnowWhiteWaltz(songT, s);
        posX = THREE.MathUtils.lerp(sw.homePos.x, waltz.posX, s);
        posZ = THREE.MathUtils.lerp(sw.homePos.z, waltz.posZ, s);
        posY = THREE.MathUtils.lerp(sw.homePos.y, BOARD_SURFACE_Y + 0.08, s) + hopArc + waltz.posYOff;
        bodyX = waltz.bodyX;
        bodyY = waltz.bodyY;
        bodyZ = waltz.bodyZ;
        lArmX = waltz.lArmX;
        lArmZ = waltz.lArmZ;
        rArmX = waltz.rArmX;
        rArmZ = waltz.rArmZ;
        headX = waltz.headX;
        this.boardDanceSwTargetX = waltz.posX;
        this.boardDanceSwTargetZ = waltz.posZ;
        this.boardDanceEnv = s;
        this.boardDanceHopArc = hopArc;
        this.boardDanceHeadYTarget = waltz.headY;
      }
    } else if (this.snowWhiteDancing) {
      const dtDance = t - this.snowWhiteDanceStart;
      const u = dtDance / this.snowWhiteDanceDuration;
      // Smooth fade envelope in and out of the dance
      const env = Math.sin(Math.min(1, u) * Math.PI);

      if (this.snowWhiteDanceStyle === 0) {
        // Waltz twirl: gentle step back clear of board edge & neighbors while staying well in frame
        posX = sw.homePos.x + Math.sin(dtDance * 2.1) * 0.28 * env;
        posZ = sw.homePos.z - 0.28 * env + (Math.cos(dtDance * 2.1) - 1) * 0.08 * env;
        posY = sw.homePos.y + (0.06 + Math.abs(Math.sin(dtDance * 4.2)) * 0.14) * env;
        bodyY = Math.sin(dtDance * 1.55) * Math.PI * 1.25 * env;
        bodyZ = Math.sin(dtDance * 4.2) * 0.08 * env;
        lArmX = -1.25 + Math.sin(dtDance * 3.2) * 0.25;
        lArmZ = -0.58;
        rArmX = -0.95 - Math.sin(dtDance * 3.2) * 0.25;
        rArmZ = 0.58;
        headX = -0.06 + Math.sin(dtDance * 2.8) * 0.06;
      } else {
        // Curtain-call glide sway: stay comfortably framed behind the board edge
        posX = sw.homePos.x + Math.sin(dtDance * 2.6) * 0.32 * env;
        posZ = sw.homePos.z - 0.26 * env;
        posY = sw.homePos.y + (0.05 + Math.abs(Math.sin(dtDance * 5.2)) * 0.12) * env;
        bodyZ = Math.sin(dtDance * 2.6) * 0.11 * env;
        bodyY = Math.sin(dtDance * 2.6) * 0.42 * env;
        lArmX = -1.35 + Math.sin(dtDance * 3.8) * 0.5;
        rArmX = -1.35 - Math.sin(dtDance * 3.8) * 0.5;
        lArmZ = -0.64;
        rArmZ = 0.64;
        headX = -0.05;
      }
    } else if (effectiveMood === 'thinking') {
      headX = 0.14 + Math.sin(t * 2.1) * 0.04;
      rArmX = -1.05;
      rArmZ = -0.18;
      lArmX = -0.25;
    } else if (effectiveMood === 'mill' || effectiveMood === 'win') {
      const clap = Math.sin(t * 10.5);
      lArmX = -1.02;
      lArmZ = 0.22 + clap * 0.16;
      rArmX = -1.02;
      rArmZ = -0.22 - clap * 0.16;
      posY += Math.abs(Math.sin(t * 4.5)) * 0.08;
    } else if (effectiveMood === 'throwing' || effectiveMood === 'placing' || effectiveMood === 'moving') {
      rArmX = -0.95 + Math.sin(t * 5.2) * 0.15;
      rArmZ = 0.22;
      lArmX = -0.22;
    } else if (effectiveMood === 'surprised') {
      lArmX = -1.32;
      lArmZ = 0.22;
      rArmX = -1.32;
      rArmZ = -0.22;
      headX = -0.12;
    } else if (effectiveMood === 'desperate') {
      // Worried hand-wringing posture with anxious gentle head shake
      const sway = Math.sin(t * 4.4);
      lArmX = -1.08 + sway * 0.08;
      lArmZ = 0.34;
      rArmX = -1.08 - sway * 0.08;
      rArmZ = -0.34;
      bodyX = 0.12;
      headX = 0.1;
    } else if (effectiveMood === 'lose' || effectiveMood === 'draw') {
      bodyX = 0.18 + Math.sin(t * 1.8) * 0.05;
      lArmX = -0.35;
      lArmZ = -0.45;
      rArmX = -0.35;
      rArmZ = 0.45;
    } else {
      // Diverse graceful off-match routines for Snow White while waiting between matches
      if (canCottageVisit && !this.snowWhiteDancing && this.swCottagePhase === 'idle') {
        if (this.swIdleAct !== 'gentle' && t - this.swIdleActStart >= this.swIdleActDuration) {
          this.swIdleAct = 'gentle';
          this.swIdleNextAt = t + 2.4 + Math.random() * 2.8;
        } else if (this.swIdleAct === 'gentle' && t >= this.swIdleNextAt) {
          const swPool: SwIdleAct[] = [
            'curtsy',
            'wave-clearing',
            'conduct-hum',
            'peek-shy',
            'heart-sigh',
            'canopy-stretch',
            'admire-board',
          ];
          this.swIdleAct = swPool[Math.floor(Math.random() * swPool.length)];
          this.swIdleActStart = t;
          this.swIdleActDuration = 3.8 + Math.random() * 1.8;
        }
      } else {
        this.swIdleAct = 'gentle';
      }

      if (this.swIdleAct !== 'gentle') {
        const uSw = Math.min(
          1,
          (t - this.swIdleActStart) / Math.max(0.001, this.swIdleActDuration)
        );
        const envSw = Math.sin(uSw * Math.PI);
        switch (this.swIdleAct) {
          case 'curtsy':
            posY -= 0.14 * envSw;
            bodyX = 0.2 * envSw;
            headX = 0.12 * envSw;
            bodyZ = Math.sin(uSw * Math.PI * 2) * 0.05 * envSw;
            lArmX = -0.35 * envSw;
            rArmX = -0.35 * envSw;
            lArmZ = -0.14 - 0.56 * envSw;
            rArmZ = 0.14 + 0.56 * envSw;
            break;
          case 'wave-clearing':
            bodyY = Math.sin(uSw * Math.PI * 2) * 0.34 * envSw;
            rArmX = (-2.15 + Math.sin(t * 5.8) * 0.22) * envSw;
            rArmZ = 0.14 + 0.38 * envSw;
            lArmX = -0.25 * envSw;
            lArmZ = -0.18;
            headX = -0.06 * envSw;
            break;
          case 'conduct-hum':
            bodyZ = Math.sin(t * 2.4) * 0.07 * envSw;
            bodyY = Math.sin(t * 1.8) * 0.2 * envSw;
            lArmX = (-1.15 + Math.sin(t * 3.6) * 0.34) * envSw;
            rArmX = (-1.25 + Math.cos(t * 3.6) * 0.34) * envSw;
            lArmZ = -0.14 - (0.34 + Math.cos(t * 2.4) * 0.14) * envSw;
            rArmZ = 0.14 + (0.34 + Math.sin(t * 2.4) * 0.14) * envSw;
            headX = -0.05 * envSw + Math.sin(t * 2.4) * 0.05 * envSw;
            break;
          case 'peek-shy':
            headX = 0.08 * envSw;
            bodyZ = Math.sin(t * 3.1) * 0.09 * envSw;
            lArmX = -1.65 * envSw;
            rArmX = -1.65 * envSw;
            lArmZ = -0.14 + 0.44 * envSw;
            rArmZ = 0.14 - 0.44 * envSw;
            posY += Math.abs(Math.sin(t * 3.1)) * 0.045 * envSw;
            break;
          case 'heart-sigh':
            bodyX = -0.06 * envSw;
            headX = -0.16 * envSw;
            lArmX = -1.18 * envSw;
            rArmX = -1.18 * envSw;
            lArmZ = -0.14 + 0.56 * envSw;
            rArmZ = 0.14 - 0.56 * envSw;
            posY += Math.sin(uSw * Math.PI) * 0.05;
            break;
          case 'canopy-stretch':
            bodyX = -0.14 * envSw;
            bodyY = Math.sin(uSw * Math.PI * 2) * 0.25 * envSw;
            headX = -0.26 * envSw;
            lArmX = -2.3 * envSw;
            rArmX = -2.3 * envSw;
            lArmZ = -0.14 - 0.28 * envSw;
            rArmZ = 0.14 + 0.28 * envSw;
            break;
          case 'admire-board':
            bodyX = 0.24 * envSw;
            headX = 0.22 * envSw;
            rArmX = -1.1 * envSw;
            rArmZ = 0.14 - 0.34 * envSw;
            lArmX = -0.42 * envSw;
            lArmZ = -0.18;
            break;
        }
      } else {
        lArmZ = -0.12 - Math.sin(t * 1.2) * 0.045;
        rArmZ = 0.12 + Math.sin(t * 1.2) * 0.045;
      }
    }

    let swDampSpeed = 5.5;
    if (this.swFleeActive && this.bootDangerTimer > 0) {
      posX = this.swFleeX;
      posZ = this.swFleeZ;
      posY = sw.homePos.y + Math.abs(Math.sin(t * 15.0)) * 0.22;
      bodyX = 0.14;
      bodyZ = Math.sin(t * 15.0) * 0.08;
      lArmX = -1.1 + Math.sin(t * 15.0) * 0.3;
      rArmX = -1.1 - Math.sin(t * 15.0) * 0.3;
      lArmZ = -0.42;
      rArmZ = 0.42;
      swDampSpeed = 10.5;
    }

    const dx = this.lookTarget.x - sw.root.position.x;
    const dz = this.lookTarget.z - sw.root.position.z;
    const desiredHeadY = this.boardDanceActive && this.boardDanceHeadYTarget !== null
      ? this.boardDanceHeadYTarget
      : this.snowWhiteDancing || this.boardDanceActive
        ? Math.sin(t * 2.4) * 0.28
        : mood === 'desperate'
          ? Math.sin(t * 4.4) * 0.18
          : THREE.MathUtils.clamp(Math.atan2(dx, dz), -0.58, 0.58);

    sw.root.position.x = THREE.MathUtils.damp(sw.root.position.x, posX, swDampSpeed, dt);
    sw.root.position.y = THREE.MathUtils.damp(sw.root.position.y, posY, 8.5, dt);
    sw.root.position.z = THREE.MathUtils.damp(sw.root.position.z, posZ, swDampSpeed, dt);
    sw.body.rotation.y = THREE.MathUtils.damp(sw.body.rotation.y, bodyY, 5.5, dt);
    sw.body.rotation.z = THREE.MathUtils.damp(sw.body.rotation.z, bodyZ, 6.5, dt);
    sw.body.rotation.x = THREE.MathUtils.damp(sw.body.rotation.x, bodyX, 6, dt);
    sw.head.rotation.y = THREE.MathUtils.damp(sw.head.rotation.y, desiredHeadY, 4.5, dt);
    sw.head.rotation.x = THREE.MathUtils.damp(sw.head.rotation.x, headX, 7, dt);
    sw.leftArm.rotation.x = THREE.MathUtils.damp(sw.leftArm.rotation.x, lArmX, 8, dt);
    sw.leftArm.rotation.z = THREE.MathUtils.damp(sw.leftArm.rotation.z, lArmZ, 8, dt);
    sw.rightArm.rotation.x = THREE.MathUtils.damp(sw.rightArm.rotation.x, rArmX, 8, dt);
    sw.rightArm.rotation.z = THREE.MathUtils.damp(sw.rightArm.rotation.z, rArmZ, 8, dt);

    // Subtle natural fairy-tale blink pulse (~every 4.6 seconds)
    if (this.swBlinkLidL && this.swBlinkLidR) {
      const bPhase = (t + 1.3) % 4.6;
      const blink = bPhase < 0.18 ? Math.sin((bPhase / 0.18) * Math.PI) : 0;
      const lidRot = 0.28 + blink * 0.92;
      this.swBlinkLidL.rotation.x = lidRot;
      this.swBlinkLidR.rotation.x = lidRot;
    }
  }

  private pickNextIdleAct(d: DwarfEntity): DwarfIdleAct {
    const pool: DwarfIdleAct[] = ['watch', 'cough', 'yawn', 'scratch', 'hat-tip', 'hat-tip'];
    if (!d.toolIsDown) {
      pool.push('tool');
    }
    if (d.id !== 'dopey') {
      pool.push('beard', 'beard-braid', 'beard-braid');
    }
    if (d.id === 'doc') {
      pool.push('pipe', 'pipe');
      if (!d.toolIsDown) pool.push('lantern-inspect', 'lantern-inspect', 'lantern-inspect');
    }
    if (d.id === 'grumpy' && !d.toolIsDown) {
      pool.push('pickaxe-lean-rest', 'pickaxe-lean-rest', 'pickaxe-lean-rest');
    }
    if (d.id === 'sleepy' && !d.toolIsDown) {
      pool.push('pillow-hug-nap', 'pillow-hug-nap', 'pillow-hug-nap');
    }
    if (d.id === 'bashful' && !d.toolIsDown) {
      pool.push('flower-sniff', 'flower-sniff', 'flower-sniff');
    }
    if (d.id === 'dopey' && !d.toolIsDown) {
      pool.push('gem-gaze', 'gem-gaze', 'gem-gaze');
    }
    if (d.id === 'sneezy' && !d.toolIsDown) {
      pool.push('sweep', 'broom-air-guitar', 'broom-air-guitar', 'broom-twirl', 'broom-twirl');
    }
    // Safe toast with the existing porcelain tea cup when right hand is free of tools
    if (d.toolArm !== d.rightArm || d.toolIsDown) {
      pool.push('cup-toast', 'cup-toast');
    }
    if (d.toolGroup && !d.toolIsDown) {
      pool.push('settool');
    }
    if (!this.waitingForFirstMove && this.peeOccupiedBy === null && performance.now() >= this.peeNextAllowedAtMs) {
      pool.push('pee');
    }
    if (!this.waitingForFirstMove && this.teaOccupiedBy === null && this.swCottagePhase === 'idle') pool.push('tea');
    if (this.readerOccupiedBy === null && !d.toolIsDown) {
      pool.push('read');
      if (d.id === 'doc' || d.id === 'sleepy') pool.push('read');
    }
    // Bias slightly so every dwarf smoothly rotates across all routines without repeating back-to-back
    const filtered = pool.filter((a) => a !== d.lastIdleAct);
    const choices = filtered.length > 0 ? filtered : pool;
    return choices[Math.floor(Math.random() * choices.length)];
  }

  private countHoldingStill(nowT: number, excludeId?: DwarfId): number {
    let n = 0;
    for (let i = 0; i < this.dwarfs.length; i++) {
      const other = this.dwarfs[i];
      if (other.id !== excludeId && nowT < other.stillUntil) {
        n++;
      }
    }
    return n;
  }

  private nextHoldStillDuration(): number {
    // Rotating ~1 to 1.8 minute rest for the 1–2 resting dwarfs
    return 60 + Math.random() * 50;
  }

  private scheduleAfterAct(d: DwarfEntity, t: number): void {
    if (this.countHoldingStill(t, d.id) < 2) {
      d.stillUntil = t + this.nextHoldStillDuration();
      d.idleNextActAt = d.stillUntil;
    } else {
      d.stillUntil = 0;
      d.idleNextActAt = t + 7.0 + Math.random() * 10.0;
    }
  }

  private countActiveIdleActs(excludeId: DwarfId): number {
    let n = 0;
    for (let i = 0; i < this.dwarfs.length; i++) {
      const other = this.dwarfs[i];
      // Exclude quiet seated readers so they never block the rest of the lineup for 3 minutes
      if (other.id !== excludeId && other.idleAct !== 'signature' && other.idleAct !== 'read') {
        n++;
      }
    }
    return n;
  }

  public setGardenActive(
    active: boolean,
    mode: 'flowers' | 'pond' | 'veggies' | 'trunks'
  ): void {
    const useRake = active && mode !== 'trunks';
    const wasRake = this.gardenActive && this.gardenMode !== 'trunks';
    this.gardenActive = active;
    this.gardenMode = mode;

    if (this.sneezyBroomVisual) this.sneezyBroomVisual.visible = !useRake;
    if (this.sneezyRakeVisual) this.sneezyRakeVisual.visible = useRake;

    // When entering flower/veggie/pond garden mode, send Sneezy out to rake the beds!
    if (useRake && !wasRake) {
      this.gardenWorkQueued = true;
    }
    if (!useRake) {
      this.gardenWorkQueued = false;
    }
  }

  private buildSweepSpots(): Array<{ x: number; z: number }> {
    const rawSpots: Array<[number, number]> =
      this.gardenActive && this.gardenMode !== 'trunks'
        ? [
            [2.75, -2.75],
            [1.68, 2.75],
            [-2.75, -1.7],
            [-1.72, 2.78],
          ]
        : [
            [3.35, -3.35],
            [1.05, -3.45],
            [-2.85, -3.15],
            [3.25, 1.35],
          ];
    return rawSpots.map(([rx, rz]) => {
      let x = rx;
      let z = rz;
      for (let pass = 0; pass < 2; pass++) {
        // Keep Sneezy dry outside the central water basin during pond episodes
        if (this.gardenActive && this.gardenMode === 'pond') {
          const pondDist = Math.hypot(x, z);
          if (pondDist < 1.35) {
            const nx = pondDist > 0.01 ? x / pondDist : 1;
            const nz = pondDist > 0.01 ? z / pondDist : 0;
            x = nx * 1.45;
            z = nz * 1.45;
          }
        }
        for (let i = 0; i < this.occupiedNodes.length; i++) {
          const occ = this.occupiedNodes[i];
          const dx = x - occ.x;
          const dz = z - occ.z;
          const dist = Math.hypot(dx, dz);
          const repulseR = 1.05;
          if (dist < repulseR) {
            const nx = dist > 0.001 ? dx / dist : 1;
            const nz = dist > 0.001 ? dz / dist : 0;
            const push = (repulseR - dist) * 1.15;
            x += nx * push;
            z += nz * push;
          }
        }
        x = THREE.MathUtils.clamp(x, -3.82, 3.82);
        z = THREE.MathUtils.clamp(z, -3.82, 3.82);
      }
      return { x, z };
    });
  }

  private updateDwarfIdle(d: DwarfEntity, t: number, dt: number): void {
    const p = t + d.idlePhase;

    if (d.reactionTimer > 0 && this.gameEndState === 'none') {
      d.reactionTimer = Math.max(0, d.reactionTimer - dt);
      if (d.reactionTimer === 0) d.reactionKind = 'none';
    }

    // After cheering/clapping for ~5–6 seconds at match end, each dwarf breaks formation & begins full independent off-match life
    if (
      this.gameEndState !== 'none' &&
      !d.postMatchActive &&
      d.postMatchDisperseAt > 0 &&
      t >= d.postMatchDisperseAt
    ) {
      d.reactionKind = 'none';
      d.reactionTimer = 0;
      d.postMatchActive = true;
      d.postMatchStart = t;
      d.roamX = d.root.position.x;
      d.roamZ = d.root.position.z;
      d.roamFaceYaw = d.root.rotation.y;
      d.stillUntil = 0;
      d.idleNextActAt = t + 4.5 + d.index * 1.4;
      if (!this.postMatchDispersed) {
        this.postMatchDispersed = true;
        this.swNextCottageAt = t + 8.0 + Math.random() * 5.0;
        this.swStrollNextAt = t + 2.2;
        this.swIdleNextAt = t + 2.8;
        this.snowWhiteNextDanceAt = t + 10.0 + Math.random() * 6.0;
        this.nextSocialSceneAt = t + 9.0 + Math.random() * 5.0;
      }
      if (d.id === 'doc') {
        this.docRockingActive = true;
      }
      this.resetDwarfArmScales(d);
    }

    if (this.forageDirector.isDwarfActive(d.id)) {
      if (
        d.reactionKind !== 'none' ||
        this.bootDangerTimer > 0 ||
        this.gameEndState !== 'none' ||
        this.boardDanceActive ||
        d.idleAct !== 'signature'
      ) {
        this.forageDirector.cancelDwarf(d.id);
      } else {
        return;
      }
    }

    if (this.gardenToolsDirector.isDwarfActive(d.id)) {
      if (
        d.reactionKind !== 'none' ||
        this.bootDangerTimer > 0 ||
        this.gameEndState !== 'none' ||
        this.boardDanceActive ||
        d.idleAct !== 'signature'
      ) {
        this.gardenToolsDirector.cancelDwarf(d.id);
      } else {
        return;
      }
    }

    if (this.isDwarfInSocialScene(d)) {
      if (d.reactionKind !== 'none') {
        this.cancelSocialScene();
      } else {
        return;
      }
    }

    // Active game reactions interrupt ambient idle acts immediately (keep Grumpy's pickaxe strike!)
    if (d.reactionKind !== 'none' && d.idleAct !== 'signature' && d.idleAct !== 'pickaxe-strike') {
      if (d.idleAct === 'pee') {
        this.releasePeeOccupant(d.id);
      }
      if (d.idleAct === 'tea') {
        this.releaseTeaOccupant(d.id);
      }
      if (d.idleAct === 'pipe') {
        this.hideDocPipe();
      }
      if (d.idleAct === 'read') {
        this.hideReadingBook(d, true);
      }
      if (d.idleAct === 'sweep') {
        this.resetSneezyBroomOffset();
      }
      if (
        d.idleAct === 'settool' ||
        d.idleAct === 'picktool' ||
        ((d.idleAct === 'tea' || d.idleAct === 'pipe') && d.toolIsDown) ||
        ((d.idleAct === 'broom-air-guitar' ||
          d.idleAct === 'broom-twirl' ||
          d.idleAct === 'gem-gaze') &&
          !d.toolIsDown)
      ) {
        this.resetDwarfTool(d);
      }
      d.teaCup.visible = false;
      this.resetDwarfHat(d);
      this.resetDwarfArmScales(d);
      d.idleAct = 'signature';
      d.root.visible = true;
    }

    // Schedule next varied idle act when quiet (works both during play/pre-match and during independent post-match life!)
    const docInChair = d.id === 'doc' && (this.docRockingActive || this.docRockingSeated);
    const onBench = this.benchCompanionId === d.id && this.benchCompanionPhase !== 'none';
    if (onBench) return;
    const canSchedulePostMatchIdle =
      this.gameEndState !== 'none' &&
      d.postMatchActive &&
      !docInChair;
    const isFreeOffMatch = this.waitingForFirstMove || canSchedulePostMatchIdle;
    if (
      d.reactionKind === 'none' &&
      !docInChair &&
      (this.gameEndState === 'none' || canSchedulePostMatchIdle) &&
      d.idleAct === 'signature'
    ) {
      if (
        d.toolIsDown &&
        d.toolGroup &&
        t >= d.toolPickUpAt &&
        t >= d.stillUntil &&
        this.socialScene === null &&
        this.countActiveIdleActs(d.id) < 2
      ) {
        d.idleAct = 'picktool';
        d.lastIdleAct = 'picktool';
        d.idleActStart = t;
        d.idleActDuration = 2.8;
      } else if (t >= d.idleNextActAt && (isFreeOffMatch || t >= d.stillUntil)) {
        const maxIdleConcurrent = isFreeOffMatch ? 3 : 2;
        if (
          this.socialScene !== null ||
          this.countActiveIdleActs(d.id) >= maxIdleConcurrent
        ) {
          d.idleNextActAt = t + 4.0 + Math.random() * 4.5;
        } else {
          let nextAct = this.pickNextIdleAct(d);
          if (
            isFreeOffMatch &&
            (nextAct === 'settool' || nextAct === 'sweep' || nextAct === 'read' || nextAct === 'pipe')
          ) {
            nextAct = d.toolIsDown ? 'scratch' : 'tool';
          }
          if (
            this.gardenWorkQueued &&
            d.id === 'sneezy' &&
            this.gardenActive &&
            this.gardenMode !== 'trunks' &&
            !d.toolIsDown
          ) {
            nextAct = 'sweep';
            this.gardenWorkQueued = false;
          } else if (
            !this.waitingForFirstMove &&
            !this.initialReadDone &&
            d.id === 'doc' &&
            this.readerOccupiedBy === null &&
            !d.toolIsDown
          ) {
            nextAct = 'read';
            this.initialReadDone = true;
          }
          d.idleAct = nextAct;
          d.lastIdleAct = nextAct;
          d.idleActStart = t;
          d.coughSoundPlayed = false;
          if (nextAct === 'watch') d.idleActDuration = 3.5;
          else if (nextAct === 'cough') d.idleActDuration = 2.15;
          else if (nextAct === 'yawn') d.idleActDuration = 3.9;
          else if (nextAct === 'tool') d.idleActDuration = 4.4;
          else if (nextAct === 'scratch') d.idleActDuration = 3.8;
          else if (nextAct === 'beard') d.idleActDuration = 3.6;
          else if (nextAct === 'settool' || nextAct === 'picktool') d.idleActDuration = 2.8;
          else if (nextAct === 'lantern-inspect') d.idleActDuration = 4.8;
          else if (nextAct === 'pickaxe-lean-rest') d.idleActDuration = 4.6;
          else if (nextAct === 'broom-air-guitar') d.idleActDuration = 5.2;
          else if (nextAct === 'broom-twirl') d.idleActDuration = 4.4;
          else if (nextAct === 'pillow-hug-nap') d.idleActDuration = 5.0;
          else if (nextAct === 'flower-sniff') d.idleActDuration = 4.4;
          else if (nextAct === 'gem-gaze') d.idleActDuration = 4.6;
          else if (nextAct === 'hat-tip') d.idleActDuration = 3.8;
          else if (nextAct === 'cup-toast') {
            d.idleActDuration = 4.5;
            d.teaLiquid.visible = true;
            d.teaCup.visible = true;
          } else if (nextAct === 'beard-braid') d.idleActDuration = 4.4;
          else if (nextAct === 'read') {
            this.bookPickedFromEdge = this.bookOnBoardEdge;
            d.idleActDuration = this.bookPickedFromEdge ? 185.6 : 183.6; // full 3 min reading + put book down on board edge!
            this.readerOccupiedBy = d.id;
            this.initialReadDone = true;
            if (d.toolGroup && !d.toolIsDown) d.toolGroup.visible = false;
          } else if (nextAct === 'sweep') {
            // 22.2s sweeping + calm 5.4s walk back to the lineup (was only 1.8s)
            d.idleActDuration = 27.6;
            this.sweepDustCooldown = 0;
            this.sweepMoteCooldown = 0;
            this.sweepLastStrokeSign = 0;
            this.sweepAudioCooldown = 0;
            this.sweepSpots = this.buildSweepSpots();
            const first = this.sweepSpots[0] ?? { x: 3.35, z: -3.35 };
            this.sweepSafeX = first.x;
            this.sweepSafeZ = first.z;
            this.sweepSafeY = BOARD_SURFACE_Y + 0.06;
            this.sweepStarted = true;
            this.sweepScrubbingSpot = false;
          } else if (nextAct === 'pipe') {
            d.pipePutToolAtStart = Boolean(d.toolGroup && !d.toolIsDown);
            const putDur = d.pipePutToolAtStart ? 2.4 : 0;
            const pickDur = d.toolGroup ? 2.8 : 0;
            const edgeX = d.toolIsDown ? d.toolGroundPos.x : this.getBoardEdgeToolX(d);
            if (!d.toolIsDown) d.toolGroundPos.set(edgeX, BOARD_EDGE_RAIL_TOP_Y, BOARD_EDGE_RAIL_Z);
            this.pipeEdgePos.set(this.getBoardEdgeCompanionX(edgeX, d), BOARD_EDGE_RAIL_TOP_Y + 0.036, BOARD_EDGE_RAIL_Z);
            d.idleActDuration = putDur + (pickDur > 0 ? 13.4 : 10.6);
            this.pipeSparkDone = false;
            this.pipeSmokeCooldown = 0;
          } else if (nextAct === 'pee') {
            d.peeUseOuthouse = Boolean(this.outhouseController?.isAvailable());
            d.idleActDuration = d.peeUseOuthouse ? 13.4 : 10.6;
            this.peeOccupiedBy = d.id;
            this.peeNextAllowedAtMs = performance.now() + CharacterDirector.PEE_COOLDOWN_MS;
          } else {
            d.teaPutToolAtStart = Boolean(d.toolGroup && !d.toolIsDown);
            d.teaPickToolAtEnd = Boolean(d.toolGroup);
            d.teaUseCottage = Boolean(this.cottageController?.isAvailable());
            const putDur = d.teaPutToolAtStart ? 2.4 : 0;
            const cottageExtra = d.teaUseCottage ? 3.2 : 0;
            const edgeX = d.toolIsDown ? d.toolGroundPos.x : this.getBoardEdgeToolX(d);
            if (!d.toolIsDown) d.toolGroundPos.set(edgeX, BOARD_EDGE_RAIL_TOP_Y, BOARD_EDGE_RAIL_Z);
            d.teaCupEdgePos.set(
              this.getBoardEdgeCompanionX(edgeX, d),
              BOARD_EDGE_RAIL_TOP_Y + 0.058,
              BOARD_EDGE_RAIL_Z
            );
            d.idleActDuration = putDur + cottageExtra + (d.teaPickToolAtEnd ? 13.5 : 13.6);
            d.teaLiquid.visible = true;
            this.teaOccupiedBy = d.id;
          }
        }
      }
    }

    const keepRoamAnchor =
      !this.boardDanceActive &&
      ((this.waitingForFirstMove && this.gameEndState === 'none') ||
        (d.postMatchActive && this.gameEndState !== 'none'));
    let posX = keepRoamAnchor ? d.roamX : d.homePos.x;
    let posZ = keepRoamAnchor ? d.roamZ : d.homePos.z;
    let rootRotY = keepRoamAnchor ? d.roamFaceYaw : d.homeRotY;
    let yOff = Math.sin(p * 1.6) * 0.048;
    let bodyZ = 0;
    let bodyX = 0;
    let headX = 0;
    let headY = 0;
    let headZ = 0;
    let lArmX = 0;
    let rArmX = 0;
    let lArmZ = -0.1;
    let rArmZ = 0.1;
    let snapTransform = false;

    if (d.reactionKind === 'cheer') {
      yOff = Math.abs(Math.sin(p * 7.5)) * 0.34;
      lArmX = -2.45 + Math.sin(p * 11) * 0.25;
      rArmX = -2.45 - Math.sin(p * 11) * 0.25;
      bodyZ = Math.sin(p * 7.5) * 0.14;
      rootRotY += Math.sin(p * 4.5) * 0.08;
    } else if (d.reactionKind === 'applaud') {
      if (this.boardDanceActive) {
        // Keep dwarfs engaged throughout the entire waltz song (even if audio buffers slightly)
        d.reactionTimer = Math.max(d.reactionTimer, 0.6);
        const e = Math.max(0, t - this.boardDanceStart);
        const liveSongT = themeSongs.getDanceWaltzTime();
        const songT = liveSongT !== null ? liveSongT : this.boardDanceSongOffsetSec + e;
        const dw = this.evaluateDwarfWaltz(d, songT, t);
        const partnerIdx = this.boardDancePartners.indexOf(d.id);
        if (partnerIdx >= 0) {
          // Invited dwarf partner hops onto the middle of the board to waltz with Snow White!
          const partnerCount = this.boardDancePartners.length;
          const s = this.boardDanceEnv;
          const hopArc = this.boardDanceHopArc;
          const beat = songT * 3.15;
          const orbitSpeed = partnerCount === 1 ? 1.15 : 0.92;
          const orbitRadius = (partnerCount === 1 ? 1.04 : 1.14) + Math.sin(beat) * 0.10;
          const baseAngle = songT * orbitSpeed + partnerIdx * Math.PI;
          const swX = this.boardDanceSwTargetX;
          const swZ = this.boardDanceSwTargetZ;
          const partnerX = swX + Math.sin(baseAngle) * orbitRadius;
          const partnerZ = swZ + Math.cos(baseAngle) * orbitRadius;
          const faceSw = Math.atan2(swX - partnerX, swZ - partnerZ);

          const isOutroBow = songT >= 236.2;
          const isGiantCurtsy = songT >= 51.5 && songT <= 58.5;
          const waltzBounce = 0.03 + Math.abs(Math.sin(beat + partnerIdx * 0.8)) * 0.13;

          posX = THREE.MathUtils.lerp(d.homePos.x, partnerX, s);
          posZ = THREE.MathUtils.lerp(d.homePos.z, partnerZ, s);
          rootRotY = isOutroBow || isGiantCurtsy ? faceSw : faceSw + Math.sin(beat * 0.5) * 0.18;
          yOff = (BOARD_SURFACE_Y + 0.04 - d.homePos.y) * s + hopArc + (isOutroBow || isGiantCurtsy ? 0 : waltzBounce * s);
          bodyX = isOutroBow ? 0.28 : isGiantCurtsy ? 0.22 : 0.04 + Math.sin(beat) * 0.05;
          bodyZ = Math.sin(beat * 0.5 + partnerIdx * Math.PI) * 0.14 * s;
          headX = isOutroBow ? 0.20 : isGiantCurtsy ? 0.14 : -0.04 + Math.sin(beat) * 0.05;
          // Reach arms warmly forward/outward like dancing partners holding hands
          lArmX = isOutroBow ? -0.45 : -1.32 + Math.sin(beat * 0.5) * 0.20;
          rArmX = isOutroBow ? -0.45 : -1.24 - Math.sin(beat * 0.5) * 0.20;
          lArmZ = -0.34;
          rArmZ = 0.34;
        } else {
          posX = d.homePos.x + dw.xOff;
          posZ = d.homePos.z + dw.zOff;
          rootRotY = dw.rotY;
          bodyX = dw.bodyX;
          bodyZ = dw.bodyZ;
          yOff = dw.yOff;
          lArmX = dw.lArmX;
          lArmZ = dw.lArmZ;
          rArmX = dw.rArmX;
          rArmZ = dw.rArmZ;
          headX = dw.headX;
        }
      } else {
        const clapElapsed = Math.max(0, t - this.applauseStartTime);
        const isWhistling =
          this.gameEndState === 'lose' &&
          d.id === 'happy' &&
          ((clapElapsed >= 1.0 && clapElapsed <= 2.02) ||
            (clapElapsed >= 3.7 && clapElapsed <= 4.72));
        if (isWhistling) {
          yOff = Math.max(yOff, 0.08 + Math.abs(Math.sin(t * 9.0)) * 0.11);
          headX = -0.34 + Math.sin(t * 14.0) * 0.03;
          bodyX = -0.08;
          lArmX = -2.25 + Math.sin(t * 10.0) * 0.14;
          lArmZ = -0.36;
          rArmX = -1.75;
          rArmZ = 0.18;
        } else {
          const clapFreq = 19.5 + (d.index % 3) * 2.2;
          const clapPhase = d.index * 0.91;
          const clapClose = Math.pow(0.5 + 0.5 * Math.sin(t * clapFreq + clapPhase), 0.72);
          yOff = Math.abs(Math.sin(p * 4.5)) * 0.055 + clapClose * 0.018;
          lArmX = -1.18;
          rArmX = -1.18;
          lArmZ = 0.28 + clapClose * 0.18;
          rArmZ = -0.28 - clapClose * 0.18;
          headX = 0.08 + Math.sin(p * 5.2) * 0.05;
        }
      }
    } else if (d.reactionKind === 'surprised') {
      yOff = Math.abs(Math.sin(p * 9.0)) * 0.16;
      lArmX = -1.9;
      rArmX = -1.9;
      headX = -0.18;
    } else if (d.idleAct !== 'signature') {
      const u = (t - d.idleActStart) / Math.max(0.001, d.idleActDuration);

      if (u >= 1.0) {
        if (d.idleAct === 'pee') {
          this.releasePeeOccupant(d.id);
        }
        if (d.idleAct === 'tea') {
          this.releaseTeaOccupant(d.id);
        }
        if (d.idleAct === 'pipe') {
          this.hideDocPipe();
        }
        if (d.idleAct === 'read') {
          this.placeReadingBookOnBoardEdge(d);
        }
        if (d.idleAct === 'sweep') {
          this.resetSneezyBroomOffset();
        }
        if (
          ((d.idleAct === 'tea' || d.idleAct === 'pipe') && d.toolIsDown) ||
          ((d.idleAct === 'broom-air-guitar' ||
            d.idleAct === 'broom-twirl' ||
            d.idleAct === 'gem-gaze') &&
            !d.toolIsDown)
        ) {
          this.resetDwarfTool(d);
        }
        d.teaCup.visible = false;
        this.resetDwarfHat(d);
        this.resetDwarfArmScales(d);
        d.idleAct = 'signature';
        d.root.visible = true;
        this.scheduleAfterAct(d, t);
      } else if (d.idleAct === 'watch') {
        // SEQUENCE 1: Raises left arm wristwatch, leans head in to inspect, sighs/shakes head
        const raise = Math.min(1, u / 0.18);
        const drop = u > 0.82 ? (u - 0.82) / 0.18 : 0;
        const hold = raise * (1 - drop);
        lArmX = -1.68 * hold;
        lArmZ = (0.76 + Math.sin(t * 6) * 0.03) * hold - 0.1 * (1 - hold);
        rArmX = (-0.36 + Math.sin(t * 8.5) * 0.14) * hold;
        headX = 0.36 * hold;
        headY = (u > 0.62 && u < 0.82 ? Math.sin(t * 10) * 0.24 : 0.28) * hold;
        bodyX = 0.11 * hold;
      } else if (d.idleAct === 'cough') {
        // SEQUENCE 2: Hand to mouth double-cough jerk + fitting mini dwarf cough sound!
        if (!d.coughSoundPlayed && u >= 0.2) {
          d.coughSoundPlayed = true;
          woodAudio.playDwarfCough(DWARF_COUGH_PITCH[d.id]);
        }
        const cover = u < 0.16 ? u / 0.16 : u > 0.72 ? 1 - (u - 0.72) / 0.28 : 1;
        rArmX = -1.78 * cover;
        rArmZ = -0.62 * cover + 0.1 * (1 - cover);
        lArmX = -0.35 * cover;
        // Tightly synced to the two sharp bursts inside dwarf_cough.wav (0.0s & 0.32s)
        const puff1 = u >= 0.2 && u <= 0.32 ? Math.sin(((u - 0.2) / 0.12) * Math.PI) : 0;
        const puff2 = u >= 0.35 && u <= 0.48 ? Math.sin(((u - 0.35) / 0.13) * Math.PI) : 0;
        const jerk = Math.max(puff1, puff2);
        bodyX = 0.5 * jerk;
        headX = 0.52 * jerk - 0.08 * cover;
        yOff += 0.13 * jerk;
      } else if (d.idleAct === 'yawn') {
        // SEQUENCE 3: Boring huge stretch & yawn, then heavy tired exhale droop
        if (u < 0.25) {
          const k = u / 0.25;
          lArmX = -2.42 * k;
          lArmZ = -0.62 * k - 0.1 * (1 - k);
          rArmX = -2.42 * k;
          rArmZ = 0.62 * k + 0.1 * (1 - k);
          headX = -0.52 * k;
          bodyX = -0.22 * k;
          yOff += 0.13 * k;
        } else if (u < 0.68) {
          const shimmer = Math.sin(t * 5.2) * 0.08;
          lArmX = -2.42 + shimmer;
          lArmZ = -0.62;
          rArmX = -2.42 - shimmer;
          rArmZ = 0.62;
          headX = -0.52 + Math.sin(t * 3.0) * 0.05;
          bodyX = -0.22;
          yOff += 0.14;
        } else {
          const k = (u - 0.68) / 0.32;
          lArmX = THREE.MathUtils.lerp(-2.42, 0.06, k);
          lArmZ = THREE.MathUtils.lerp(-0.62, -0.06, k);
          rArmX = THREE.MathUtils.lerp(-2.42, 0.06, k);
          rArmZ = THREE.MathUtils.lerp(0.62, 0.06, k);
          headX = THREE.MathUtils.lerp(-0.52, 0.28, Math.min(1, k * 1.4));
          bodyX = THREE.MathUtils.lerp(-0.22, 0.16, Math.min(1, k * 1.4));
          yOff += 0.14 * (1 - k);
        }
      } else if (d.idleAct === 'pee') {
        // SEQUENCE 4: Urgent wiggle, scurries into the wooden outhouse with heart-cutout door (or void if woods off), returns relieved!
        if (d.peeUseOuthouse && this.outhouseController) {
          const route = this.outhouseController.getDoorRoute();
          const elapsed = t - d.idleActStart;
          const startX = d.homePos.x;
          const startZ = d.homePos.z;
          const enterFaceY = route.doorFacingY + Math.PI;
          const exitFaceY = route.doorFacingY;

          // Smooth quadratic arc keeping path cleanly behind the dwarf lineup and Snow White
          const ctrlX = THREE.MathUtils.lerp(startX, route.approachPos.x, 0.42);
          const ctrlZ = Math.min(startZ, -7.25);
          const evalArc = (uArc: number, reverse = false) => {
            const k = reverse ? 1 - uArc : uArc;
            const inv = 1 - k;
            const x = inv * inv * startX + 2 * inv * k * ctrlX + k * k * route.thresholdPos.x;
            const z = inv * inv * startZ + 2 * inv * k * ctrlZ + k * k * route.thresholdPos.z;
            const tx = 2 * inv * (ctrlX - startX) + 2 * k * (route.thresholdPos.x - ctrlX);
            const tz = 2 * inv * (ctrlZ - startZ) + 2 * k * (route.thresholdPos.z - ctrlZ);
            return { x, z, dirX: reverse ? -tx : tx, dirZ: reverse ? -tz : tz };
          };

          if (elapsed < 1.2) {
            // 1. Urgent wiggle dance
            d.root.visible = true;
            this.outhouseController.setDoorOpen(0);
            bodyZ = Math.sin(t * 24) * 0.19;
            yOff = Math.abs(Math.sin(t * 18)) * 0.14;
            lArmX = -0.72;
            lArmZ = 0.36;
            rArmX = -0.72;
            rArmZ = -0.36;
            headY = Math.sin(t * 11) * 0.42;
          } else if (elapsed < 3.1) {
            // 2. Scurry behind lineup to outhouse doorstep
            d.root.visible = true;
            this.outhouseController.setDoorOpen(0);
            const k = (elapsed - 1.2) / 1.9;
            const pt = evalArc(k, false);
            posX = pt.x;
            posZ = pt.z;
            rootRotY = Math.atan2(pt.dirX, pt.dirZ);
            yOff = Math.abs(Math.sin(k * Math.PI * 6)) * 0.18;
            lArmX = Math.sin(t * 20) * 0.85;
            rArmX = -Math.sin(t * 20) * 0.85;
            bodyX = 0.22;
            snapTransform = true;
          } else if (elapsed < 3.8) {
            // 3. Open heart-cutout wooden door
            d.root.visible = true;
            const k = (elapsed - 3.1) / 0.7;
            const reach = Math.sin(k * Math.PI);
            posX = route.thresholdPos.x;
            posZ = route.thresholdPos.z;
            rootRotY = enterFaceY;
            lArmX = -0.95 * reach;
            lArmZ = 0.18 * reach;
            bodyX = 0.12 * reach;
            if (k >= 0.26) this.outhouseController.setDoorOpen(1);
            snapTransform = true;
          } else if (elapsed < 4.55) {
            // 4. Step inside wooden shed & close door behind him
            const k = (elapsed - 3.8) / 0.75;
            posX = THREE.MathUtils.lerp(route.thresholdPos.x, route.insidePos.x, k);
            posZ = THREE.MathUtils.lerp(route.thresholdPos.z, route.insidePos.z, k);
            rootRotY = enterFaceY;
            yOff = Math.abs(Math.sin(k * Math.PI * 2)) * 0.07;
            d.root.visible = k < 0.68;
            this.outhouseController.setDoorOpen(k < 0.82 ? 1 : 0);
            snapTransform = true;
          } else if (elapsed < 8.15) {
            // 5. Privacy inside with door shut
            d.root.visible = false;
            posX = route.insidePos.x;
            posZ = route.insidePos.z;
            this.outhouseController.setDoorOpen(0);
            snapTransform = true;
          } else if (elapsed < 8.85) {
            // 6. Open door from inside
            d.root.visible = false;
            posX = route.insidePos.x;
            posZ = route.insidePos.z;
            this.outhouseController.setDoorOpen(1);
            snapTransform = true;
          } else if (elapsed < 9.6) {
            // 7. Come out relieved onto doorstep
            const k = (elapsed - 8.85) / 0.75;
            d.root.visible = k > 0.14;
            posX = THREE.MathUtils.lerp(route.insidePos.x, route.thresholdPos.x, k);
            posZ = THREE.MathUtils.lerp(route.insidePos.z, route.thresholdPos.z, k);
            rootRotY = exitFaceY;
            yOff = Math.abs(Math.sin(k * Math.PI * 2)) * 0.08;
            this.outhouseController.setDoorOpen(1);
            snapTransform = true;
          } else if (elapsed < 10.2) {
            // 8. Pull heart-cutout door gently shut behind him
            const k = (elapsed - 9.6) / 0.6;
            const reach = Math.sin(k * Math.PI);
            d.root.visible = true;
            posX = route.thresholdPos.x;
            posZ = route.thresholdPos.z;
            rootRotY = exitFaceY - 0.42 * reach;
            rArmX = -0.92 * reach;
            rArmZ = -0.2 * reach;
            if (k >= 0.35) this.outhouseController.setDoorOpen(0);
            snapTransform = true;
          } else if (elapsed < 12.2) {
            // 9. Trot briskly back along path behind Snow White to initial spot
            d.root.visible = true;
            this.outhouseController.setDoorOpen(0);
            const k = (elapsed - 10.2) / 2.0;
            const ease = k * k * (3 - 2 * k);
            const pt = evalArc(ease, true);
            posX = pt.x;
            posZ = pt.z;
            const walkRot = Math.atan2(pt.dirX, pt.dirZ);
            rootRotY = k > 0.8 ? THREE.MathUtils.lerp(walkRot, d.homeRotY, (k - 0.8) / 0.2) : walkRot;
            yOff = Math.abs(Math.sin(k * Math.PI * 4)) * 0.14;
            lArmX = Math.sin(t * 12) * 0.52;
            rArmX = -Math.sin(t * 12) * 0.52;
            snapTransform = true;
          } else {
            // 10. Relieved bounce back at home!
            d.root.visible = true;
            const k = Math.min(1, (elapsed - 12.2) / 1.2);
            bodyZ = Math.sin(t * 24) * 0.15 * (1 - k);
            yOff = Math.abs(Math.sin(k * Math.PI * 2)) * 0.18;
            lArmX = -0.35;
            rArmX = -0.35;
          }
        } else {
          const exitX = d.homePos.x < 0 ? -9.8 : 9.8;
          const exitZ = d.homePos.z - 1.3;
          const dirSign = exitX < d.homePos.x ? -1 : 1;

          if (u < 0.14) {
            bodyZ = Math.sin(t * 24) * 0.19;
            yOff = Math.abs(Math.sin(t * 18)) * 0.14;
            lArmX = -0.72;
            lArmZ = 0.36;
            rArmX = -0.72;
            rArmZ = -0.36;
            headY = Math.sin(t * 11) * 0.42;
          } else if (u < 0.34) {
            const k = (u - 0.14) / 0.2;
            posX = THREE.MathUtils.lerp(d.homePos.x, exitX, k * k);
            posZ = THREE.MathUtils.lerp(d.homePos.z, exitZ, k);
            yOff = Math.abs(Math.sin(k * Math.PI * 5)) * 0.2;
            rootRotY = dirSign * (Math.PI * 0.48);
            lArmX = Math.sin(t * 20) * 0.85;
            rArmX = -Math.sin(t * 20) * 0.85;
            bodyX = 0.24;
            snapTransform = true;
          } else if (u < 0.7) {
            d.root.visible = false;
            posX = exitX;
            posZ = exitZ;
            snapTransform = true;
          } else if (u < 0.9) {
            d.root.visible = true;
            const k = (u - 0.7) / 0.2;
            posX = THREE.MathUtils.lerp(exitX, d.homePos.x, 1 - Math.pow(1 - k, 2));
            posZ = THREE.MathUtils.lerp(exitZ, d.homePos.z, k);
            yOff = Math.abs(Math.sin(k * Math.PI * 4)) * 0.14;
            rootRotY = -dirSign * (Math.PI * 0.48);
            lArmX = Math.sin(t * 12) * 0.52;
            rArmX = -Math.sin(t * 12) * 0.52;
            snapTransform = true;
          } else {
            d.root.visible = true;
            const k = (u - 0.9) / 0.1;
            bodyZ = Math.sin(t * 24) * 0.16 * (1 - k);
            yOff = Math.abs(Math.sin(k * Math.PI * 2)) * 0.19;
            lArmX = -0.35;
            rArmX = -0.35;
          }
        }
      } else if (d.idleAct === 'tea') {
        // SEQUENCE 5: Sets specific tool on board edge, brews tea off-stage, drinks for 2.0s, sets empty cup down, then takes tool back!
        const exitX = d.homePos.x < 0 ? -9.8 : 9.8;
        const exitZ = d.homePos.z - 1.3;
        const dirSign = exitX < d.homePos.x ? -1 : 1;
        const elapsed = t - d.idleActStart;
        const putDur = d.teaPutToolAtStart ? 2.4 : 0;
        const cottageExtra = d.teaUseCottage && this.cottageController ? 3.2 : 0;
        const edgeX = d.toolGroundPos.x;
        const cupEdgeX = d.teaCupEdgePos.x;
        const sRaw = elapsed - putDur;
        const s = sRaw - cottageExtra;

        if (putDur > 0 && elapsed < putDur) {
          d.teaCup.visible = false;
          d.teaLiquid.visible = true;
          if (elapsed < 0.9) {
            const k = elapsed / 0.9;
            const ease = k * k * (3 - 2 * k);
            posX = THREE.MathUtils.lerp(d.homePos.x, edgeX, ease);
            posZ = THREE.MathUtils.lerp(d.homePos.z, BOARD_EDGE_STAND_Z, ease);
            bodyX = 0.28 * ease;
            headX = 0.18 * ease;
            if (d.toolArm === d.leftArm) {
              lArmX = -0.65 * ease;
              lArmZ = 0.1 * ease;
            } else {
              rArmX = -0.65 * ease;
              rArmZ = -0.1 * ease;
            }
          } else if (elapsed < 1.55) {
            const k = (elapsed - 0.9) / 0.65;
            const reach = Math.sin(k * Math.PI);
            posX = edgeX;
            posZ = BOARD_EDGE_STAND_Z;
            bodyX = 0.36;
            headX = 0.24;
            yOff = -0.04 * reach;
            if (d.toolArm === d.leftArm) {
              lArmX = -0.92 - 0.12 * reach;
              lArmZ = 0.1;
            } else {
              rArmX = -0.92 - 0.12 * reach;
              rArmZ = -0.1;
            }
            if (!d.toolIsDown && elapsed >= 1.25) {
              this.placeToolFlushOnBoardSide(d);
              d.toolIsDown = true;
              d.toolPickUpAt = t + 30;
            }
          } else {
            const k = (elapsed - 1.55) / 0.85;
            const ease = k * k * (3 - 2 * k);
            posX = edgeX;
            posZ = BOARD_EDGE_STAND_Z;
            bodyX = 0.36 * (1 - ease);
            headX = 0.24 * (1 - ease);
            if (d.toolArm === d.leftArm) {
              lArmX = -0.92 * (1 - ease);
              lArmZ = 0.1 * (1 - ease) - 0.1 * ease;
            } else {
              rArmX = -0.92 * (1 - ease);
              rArmZ = -0.1 * (1 - ease) + 0.1 * ease;
            }
          }
        } else if (d.teaUseCottage && this.cottageController && sRaw < 9.0) {
          // Walk along the cobble path behind Snow White to the fairy-tale cottage, open the door,
          // step inside to brew tea, come back out holding the steaming cup, close the door, and return!
          const route = this.cottageController.getDoorRoute();
          const startX = putDur > 0 ? edgeX : d.homePos.x;
          const startZ = putDur > 0 ? BOARD_EDGE_STAND_Z : d.homePos.z;
          const enterFaceY = route.doorFacingY + Math.PI;
          const exitFaceY = route.doorFacingY;

          // Smooth quadratic arc staying behind the dwarf lineup and Snow White
          const ctrlX = THREE.MathUtils.lerp(startX, route.approachPos.x, 0.38);
          const ctrlZ = Math.min(startZ, -7.35);

          const evalArc = (uArc: number, reverse = false) => {
            const k = reverse ? 1 - uArc : uArc;
            const inv = 1 - k;
            const x = inv * inv * startX + 2 * inv * k * ctrlX + k * k * route.thresholdPos.x;
            const z = inv * inv * startZ + 2 * inv * k * ctrlZ + k * k * route.thresholdPos.z;
            const tx = 2 * inv * (ctrlX - startX) + 2 * k * (route.thresholdPos.x - ctrlX);
            const tz = 2 * inv * (ctrlZ - startZ) + 2 * k * (route.thresholdPos.z - ctrlZ);
            return { x, z, dirX: reverse ? -tx : tx, dirZ: reverse ? -tz : tz };
          };

          if (sRaw < 2.0) {
            // 1. Trot from board edge / lineup along cobble path to cottage doorstep
            d.root.visible = true;
            d.teaCup.visible = false;
            d.teaLiquid.visible = true;
            this.cottageController.setDoorOpen(0);
            const k = sRaw / 2.0;
            const pt = evalArc(k, false);
            posX = pt.x;
            posZ = pt.z;
            rootRotY = Math.atan2(pt.dirX, pt.dirZ);
            yOff = Math.abs(Math.sin(k * Math.PI * 5)) * 0.14;
            lArmX = Math.sin(t * 15) * 0.55;
            rArmX = -Math.sin(t * 15) * 0.55;
            snapTransform = true;
          } else if (sRaw < 2.75) {
            // 2. Reach brass knob & swing cottage door open
            d.root.visible = true;
            d.teaCup.visible = false;
            const k = (sRaw - 2.0) / 0.75;
            const reach = Math.sin(Math.min(1, k) * Math.PI);
            posX = route.thresholdPos.x;
            posZ = route.thresholdPos.z;
            rootRotY = enterFaceY;
            rArmX = -0.95 * reach;
            rArmZ = -0.18 * reach;
            bodyX = 0.12 * reach;
            if (k >= 0.28) this.cottageController.setDoorOpen(1);
            snapTransform = true;
          } else if (sRaw < 3.65) {
            // 3. Step inside through the glowing doorway; close door behind him
            const k = (sRaw - 2.75) / 0.9;
            posX = THREE.MathUtils.lerp(route.thresholdPos.x, route.insidePos.x, k);
            posZ = THREE.MathUtils.lerp(route.thresholdPos.z, route.insidePos.z, k);
            rootRotY = enterFaceY;
            yOff = Math.abs(Math.sin(k * Math.PI * 2)) * 0.08;
            d.teaCup.visible = false;
            d.root.visible = k < 0.72;
            this.cottageController.setDoorOpen(k < 0.85 ? 1 : 0);
            snapTransform = true;
          } else if (sRaw < 5.15) {
            // 4. Inside brewing cozy hot tea with door closed
            d.root.visible = false;
            d.teaCup.visible = false;
            posX = route.insidePos.x;
            posZ = route.insidePos.z;
            this.cottageController.setDoorOpen(0);
            snapTransform = true;
          } else if (sRaw < 5.85) {
            // 5. Door swings open warmly from inside
            d.root.visible = false;
            d.teaCup.visible = false;
            posX = route.insidePos.x;
            posZ = route.insidePos.z;
            this.cottageController.setDoorOpen(1);
            snapTransform = true;
          } else if (sRaw < 6.75) {
            // 6. Emerge carrying the steaming porcelain cup of tea!
            const k = (sRaw - 5.85) / 0.9;
            d.root.visible = k > 0.12;
            d.teaCup.visible = d.root.visible;
            d.teaLiquid.visible = true;
            posX = THREE.MathUtils.lerp(route.insidePos.x, route.thresholdPos.x, k);
            posZ = THREE.MathUtils.lerp(route.insidePos.z, route.thresholdPos.z, k);
            rootRotY = exitFaceY;
            yOff = Math.abs(Math.sin(k * Math.PI * 2)) * 0.06;
            rArmX = -1.05;
            rArmZ = 0.08;
            lArmX = Math.sin(t * 9) * 0.18;
            this.cottageController.setDoorOpen(1);
            snapTransform = true;
          } else if (sRaw < 7.35) {
            // 7. Pause on doorstep & gently pull the cottage door shut with left hand
            const k = (sRaw - 6.75) / 0.6;
            const reach = Math.sin(k * Math.PI);
            d.root.visible = true;
            d.teaCup.visible = true;
            d.teaLiquid.visible = true;
            posX = route.thresholdPos.x;
            posZ = route.thresholdPos.z;
            rootRotY = exitFaceY + 0.45 * reach;
            rArmX = -1.05;
            rArmZ = 0.08;
            lArmX = -0.95 * reach;
            lArmZ = 0.25 * reach;
            if (k >= 0.35) this.cottageController.setDoorOpen(0);
            snapTransform = true;
          } else {
            // 8. Walk back along cobble path behind Snow White to initial position with steaming cup
            d.root.visible = true;
            d.teaCup.visible = true;
            d.teaLiquid.visible = true;
            this.cottageController.setDoorOpen(0);
            const k = (sRaw - 7.35) / 1.65;
            const ease = k * k * (3 - 2 * k);
            const pt = evalArc(ease, true);
            posX = pt.x;
            posZ = pt.z;
            const walkRot = Math.atan2(pt.dirX, pt.dirZ);
            rootRotY = k > 0.8 ? THREE.MathUtils.lerp(walkRot, d.homeRotY, (k - 0.8) / 0.2) : walkRot;
            yOff = Math.abs(Math.sin(k * Math.PI * 4)) * 0.07;
            rArmX = -1.05;
            rArmZ = 0.08;
            lArmX = Math.sin(t * 10) * 0.22;
            snapTransform = true;
          }
        } else if (!d.teaUseCottage && s < 2.0) {
          d.teaCup.visible = false;
          d.teaLiquid.visible = true;
          const k = s / 2.0;
          const startX = putDur > 0 ? edgeX : d.homePos.x;
          const startZ = putDur > 0 ? BOARD_EDGE_STAND_Z : d.homePos.z;
          posX = THREE.MathUtils.lerp(startX, exitX, k * k);
          posZ = THREE.MathUtils.lerp(startZ, exitZ, k);
          yOff = Math.abs(Math.sin(k * Math.PI * 4)) * 0.16;
          rootRotY = dirSign * (Math.PI * 0.48);
          lArmX = Math.sin(t * 16) * 0.65;
          rArmX = -Math.sin(t * 16) * 0.65;
          snapTransform = true;
        } else if (!d.teaUseCottage && s < 3.8) {
          d.teaCup.visible = false;
          d.root.visible = false;
          posX = exitX;
          posZ = exitZ;
          snapTransform = true;
        } else if (!d.teaUseCottage && s < 5.8) {
          d.root.visible = true;
          d.teaCup.visible = true;
          d.teaLiquid.visible = true;
          const k = (s - 3.8) / 2.0;
          posX = THREE.MathUtils.lerp(exitX, d.homePos.x, 1 - Math.pow(1 - k, 2));
          posZ = THREE.MathUtils.lerp(exitZ, d.homePos.z, k);
          yOff = Math.abs(Math.sin(k * Math.PI * 3)) * 0.08;
          rootRotY = -dirSign * (Math.PI * 0.48);
          rArmX = -1.05;
          rArmZ = 0.08;
          lArmX = Math.sin(t * 10) * 0.25;
          snapTransform = true;
        } else if (s < 6.5) {
          // Raise cup from right hand cleanly up close to the dwarf's mouth
          d.root.visible = true;
          d.teaCup.visible = true;
          d.teaLiquid.visible = true;
          const k = (s - 5.8) / 0.7;
          const ease = k * k * (3 - 2 * k);
          rArmX = THREE.MathUtils.lerp(-1.05, -2.02, ease);
          rArmZ = THREE.MathUtils.lerp(0.08, -0.68, ease);
          headX = THREE.MathUtils.lerp(0.04, -0.18, ease);
          bodyX = -0.04 * ease;
        } else if (s < 8.5) {
          // Hold cup right at the mouth for a full 2.0 seconds while sipping warmly
          d.root.visible = true;
          d.teaCup.visible = true;
          d.teaLiquid.visible = true;
          const sipWave = Math.sin(((s - 6.5) / 2.0) * Math.PI);
          rArmX = -2.02;
          rArmZ = -0.68;
          headX = -0.22 - sipWave * 0.08;
          bodyX = -0.05 - sipWave * 0.03;
          yOff += 0.03 * sipWave;
        } else if (d.teaPickToolAtEnd) {
          // Dwarf has a tool resting on the board edge: set empty cup down on the edge, then pick tool back up!
          d.root.visible = true;
          d.teaCup.visible = true;
          d.teaLiquid.visible = false;
          if (s < 9.5) {
            const k = (s - 8.5) / 1.0;
            const ease = k * k * (3 - 2 * k);
            posX = THREE.MathUtils.lerp(d.homePos.x, cupEdgeX, ease);
            posZ = THREE.MathUtils.lerp(d.homePos.z, BOARD_EDGE_STAND_Z, ease);
            rArmX = THREE.MathUtils.lerp(-2.02, -0.88, ease);
            rArmZ = THREE.MathUtils.lerp(-0.68, -0.08, ease);
            headX = THREE.MathUtils.lerp(-0.22, 0.24, ease);
            bodyX = THREE.MathUtils.lerp(-0.05, 0.34, ease);
          } else if (s < 10.7) {
            const k = (s - 9.5) / 1.2;
            const ease = k * k * (3 - 2 * k);
            const reach = Math.sin(k * Math.PI);
            posX = THREE.MathUtils.lerp(cupEdgeX, edgeX, ease);
            posZ = BOARD_EDGE_STAND_Z;
            bodyX = 0.34;
            headX = 0.24;
            yOff = -0.04 * reach;
            if (d.toolArm === d.leftArm) {
              lArmX = -0.92 - 0.1 * reach;
              lArmZ = 0.1;
              rArmX = THREE.MathUtils.lerp(-0.88, 0, ease);
            } else {
              rArmX = -0.92 - 0.1 * reach;
              rArmZ = -0.1;
            }
            if (d.toolIsDown && s >= 10.2) {
              this.resetDwarfTool(d);
            }
          } else if (s < 11.7) {
            const k = (s - 10.7) / 1.0;
            const ease = k * k * (3 - 2 * k);
            posX = THREE.MathUtils.lerp(edgeX, d.homePos.x, ease);
            posZ = THREE.MathUtils.lerp(BOARD_EDGE_STAND_Z, d.homePos.z, ease);
            bodyX = 0.34 * (1 - ease);
            headX = 0.24 * (1 - ease);
            if (d.toolArm === d.leftArm) {
              lArmX = -0.92 * (1 - ease);
              lArmZ = 0.1 * (1 - ease) - 0.1 * ease;
            } else {
              rArmX = -0.92 * (1 - ease);
              rArmZ = -0.1 * (1 - ease) + 0.1 * ease;
            }
          } else {
            headX = Math.sin(t * 2.1) * 0.04;
          }
        } else if (s < 9.35) {
          // Happy (no handheld tool): lean forward & lower empty cup smoothly down onto the ground
          d.root.visible = true;
          d.teaCup.visible = true;
          d.teaLiquid.visible = false;
          const k = (s - 8.5) / 0.85;
          const ease = k * k * (3 - 2 * k);
          rArmX = THREE.MathUtils.lerp(-2.02, -0.58, ease);
          rArmZ = THREE.MathUtils.lerp(-0.68, -0.08, ease);
          headX = THREE.MathUtils.lerp(-0.22, 0.24, ease);
          bodyX = THREE.MathUtils.lerp(-0.05, 0.36, ease);
          yOff = THREE.MathUtils.lerp(0.03, -0.08, ease);
        } else if (s < 10.0) {
          // Stand back up satisfied while the empty cup stays resting flat on the ground
          d.root.visible = true;
          d.teaCup.visible = true;
          d.teaLiquid.visible = false;
          const k = (s - 9.35) / 0.65;
          const ease = k * k * (3 - 2 * k);
          rArmX = THREE.MathUtils.lerp(-0.58, 0, ease);
          rArmZ = THREE.MathUtils.lerp(-0.08, 0.1, ease);
          headX = THREE.MathUtils.lerp(0.24, 0, ease);
          bodyX = THREE.MathUtils.lerp(0.36, 0, ease);
          yOff = THREE.MathUtils.lerp(-0.08, 0, ease);
        } else {
          // Finished cup sits quietly on the ground in front of the dwarf
          d.root.visible = true;
          d.teaCup.visible = true;
          d.teaLiquid.visible = false;
          headX = Math.sin(t * 2.1) * 0.04;
        }
      } else if (d.idleAct === 'tool') {
        // SEQUENCE 6: Each dwarf actively uses his signature handheld item in its typical manner!
        const env = Math.sin(Math.min(1, u) * Math.PI);
        switch (d.id) {
          case 'doc': {
            // Raises glowing lantern high & sweeps it side-to-side peering around
            rArmX = -2.1 * env;
            rArmZ = (0.35 + Math.sin(u * Math.PI * 4) * 0.42) * env;
            headY = Math.sin(u * Math.PI * 4) * 0.45 * env;
            headX = -0.08 * env;
            bodyX = 0.08 * env;
            break;
          }
          case 'grumpy': {
            // Swings carved pickaxe overhead & strikes firmly downward in mining swings
            const swingPhase = (u * 3) % 1;
            const strike = swingPhase < 0.45
              ? Math.sin((swingPhase / 0.45) * Math.PI * 0.5)
              : 1 - (swingPhase - 0.45) / 0.55;
            rArmX = THREE.MathUtils.lerp(-2.55, -0.35, strike) * env;
            rArmZ = 0.12 * env;
            bodyX = THREE.MathUtils.lerp(-0.18, 0.36, strike) * env;
            headX = 0.18 * strike * env;
            yOff += Math.abs(Math.sin(u * Math.PI * 3)) * 0.12 * env;
            break;
          }
          case 'happy': {
            // Joyful rhythmic clapping jig with lively bounce
            const clap = Math.sin(t * 14);
            lArmX = -1.25 * env;
            rArmX = -1.25 * env;
            lArmZ = (0.28 + clap * 0.2) * env;
            rArmZ = (-0.28 - clap * 0.2) * env;
            yOff += Math.abs(Math.sin(t * 7)) * 0.18 * env;
            bodyZ = Math.sin(t * 3.5) * 0.12 * env;
            break;
          }
          case 'bashful': {
            // Shyly lifts golden wildflower right up to his nose to sniff it
            lArmX = -1.82 * env;
            lArmZ = 0.56 * env;
            headX = (0.22 + Math.sin(t * 6) * 0.06) * env;
            headY = Math.sin(t * 2.2) * 0.2 * env;
            bodyZ = Math.sin(t * 2.2) * 0.09 * env;
            break;
          }
          case 'sleepy': {
            // Hugs fluffy bedtime pillow snugly against his cheek & sways dreamily
            lArmX = -1.55 * env;
            lArmZ = 0.62 * env;
            headX = 0.18 * env;
            bodyZ = (0.2 + Math.sin(t * 2.0) * 0.08) * env;
            yOff = Math.sin(t * 2.0) * 0.04;
            break;
          }
          case 'sneezy': {
            // Sweeps cleanly left & right with twig broom, then dabs nose with handkerchief
            if (u < 0.72) {
              const sweep = Math.sin(u * Math.PI * 8);
              rArmX = -0.85 * env;
              rArmZ = (0.22 + sweep * 0.42) * env;
              bodyZ = sweep * 0.14 * env;
              headY = sweep * 0.24 * env;
              const sSign = sweep >= 0 ? 1 : -1;
              this.sweepAudioCooldown = Math.max(0, this.sweepAudioCooldown - dt);
              if (sSign !== this.sweepLastStrokeSign && this.sweepAudioCooldown <= 0 && Math.abs(sweep) < 0.75) {
                this.sweepLastStrokeSign = sSign;
                this.sweepAudioCooldown = 0.24;
                woodAudio.playBroomSwipe(0.68, sSign < 0);
                if (this.sneezyBroomBristles) {
                  d.root.updateMatrixWorld(true);
                  this.sneezyBroomBristles.localToWorld(_broomTipWorld.set(0, -0.14, 0));
                  _broomTipWorld.y = Math.max(0.08, _broomTipWorld.y);
                  this.spawnDustMotes(_broomTipWorld, 4, false);
                  this.spawnSteamWisp(_broomTipWorld, 'dust');
                }
              }
            } else {
              const dab = Math.sin(((u - 0.72) / 0.28) * Math.PI);
              lArmX = -1.82 * dab;
              lArmZ = 0.58 * dab;
              headX = 0.22 * dab;
            }
            break;
          }
          case 'dopey': {
            // Holds sparkling cyan crystal gem up close, tilting head delightedly left & right
            rArmX = -1.68 * env;
            rArmZ = -0.36 * env;
            headY = Math.sin(t * 4.5) * 0.44 * env;
            headX = -0.14 * env;
            bodyZ = Math.sin(t * 3.8) * 0.14 * env;
            if (d.hat) d.hat.rotation.z = 0.08 + Math.sin(t * 6) * 0.08;
            yOff += Math.abs(Math.sin(t * 5.2)) * 0.12 * env;
            break;
          }
        }
      } else if (d.idleAct === 'scratch') {
        // SEQUENCE 7: Left hand tilts head to meet hat brim, firmly holds hat locked in palm while right hand scratches bare head, then sets hat back on
        if (u < 0.14) {
          const k = Math.min(1, Math.max(0, u / 0.14));
          const ease = k * k * (3 - 2 * k);
          lArmX = THREE.MathUtils.lerp(-0.1, -2.85, ease);
          lArmZ = THREE.MathUtils.lerp(-0.1, 0.04, ease);
          headZ = 0.25 * ease;
          headX = 0.08 * ease;
          bodyZ = 0.1 * ease;
        } else if (u < 0.24) {
          const k = (u - 0.14) / 0.1;
          const ease = k * k * (3 - 2 * k);
          lArmX = THREE.MathUtils.lerp(-2.85, -1.78, ease);
          lArmZ = THREE.MathUtils.lerp(0.04, -0.44, ease);
          headZ = THREE.MathUtils.lerp(0.25, -0.04, ease);
          bodyZ = THREE.MathUtils.lerp(0.1, -0.06, ease);
          headX = 0.12;
        } else if (u < 0.78) {
          const scratchOsc = Math.sin(t * 21);
          lArmX = -1.78 + Math.sin(t * 3.8) * 0.06;
          lArmZ = -0.44;
          rArmX = -2.55;
          rArmZ = -0.32 + scratchOsc * 0.24;
          headX = 0.16 + Math.abs(scratchOsc) * 0.03;
          headY = Math.sin(t * 2.4) * 0.24;
          headZ = -0.05;
          bodyZ = -0.06 + Math.sin(t * 2.4) * 0.035;
        } else if (u < 0.88) {
          const k = (u - 0.78) / 0.1;
          const ease = k * k * (3 - 2 * k);
          rArmX = THREE.MathUtils.lerp(-2.55, 0, ease);
          rArmZ = THREE.MathUtils.lerp(-0.32, 0.1, ease);
          lArmX = THREE.MathUtils.lerp(-1.78, -2.76, ease);
          lArmZ = THREE.MathUtils.lerp(-0.44, 0.04, ease);
          headZ = THREE.MathUtils.lerp(-0.05, 0.24, ease);
          bodyZ = THREE.MathUtils.lerp(-0.06, 0.09, ease);
          headX = THREE.MathUtils.lerp(0.16, 0.06, ease);
        } else {
          const k = Math.min(1, (u - 0.88) / 0.12);
          const ease = k * k * (3 - 2 * k);
          lArmX = THREE.MathUtils.lerp(-2.76, 0, ease);
          lArmZ = THREE.MathUtils.lerp(0.04, -0.1, ease);
          headZ = THREE.MathUtils.lerp(0.24, 0, ease);
          bodyZ = THREE.MathUtils.lerp(0.09, 0, ease);
          headX = THREE.MathUtils.lerp(0.06, 0, ease);
        }
      } else if (d.idleAct === 'pipe' && d.id === 'doc') {
        // SEQUENCE 8: Doc sets lantern on board edge, lights & puffs pipe, sets pipe on board edge, then takes lantern back!
        const elapsed = t - d.idleActStart;
        const putDur = d.pipePutToolAtStart ? 2.4 : 0;
        const edgeX = d.toolGroundPos.x;
        const pipeX = this.pipeEdgePos.x;
        const s = elapsed - putDur;

        if (putDur > 0 && elapsed < putDur) {
          if (elapsed < 0.9) {
            const k = elapsed / 0.9;
            const ease = k * k * (3 - 2 * k);
            posX = THREE.MathUtils.lerp(d.homePos.x, edgeX, ease);
            posZ = THREE.MathUtils.lerp(d.homePos.z, BOARD_EDGE_STAND_Z, ease);
            bodyX = 0.28 * ease;
            headX = 0.18 * ease;
            rArmX = -0.65 * ease;
            rArmZ = -0.1 * ease;
          } else if (elapsed < 1.55) {
            const k = (elapsed - 0.9) / 0.65;
            const reach = Math.sin(k * Math.PI);
            posX = edgeX;
            posZ = BOARD_EDGE_STAND_Z;
            bodyX = 0.36;
            headX = 0.24;
            yOff = -0.04 * reach;
            rArmX = -0.92 - 0.12 * reach;
            rArmZ = -0.1;
            if (!d.toolIsDown && elapsed >= 1.25) {
              this.placeToolFlushOnBoardSide(d);
              d.toolIsDown = true;
              d.toolPickUpAt = t + 30;
            }
          } else {
            const k = (elapsed - 1.55) / 0.85;
            const ease = k * k * (3 - 2 * k);
            posX = THREE.MathUtils.lerp(edgeX, d.homePos.x, ease);
            posZ = THREE.MathUtils.lerp(BOARD_EDGE_STAND_Z, d.homePos.z, ease);
            bodyX = 0.36 * (1 - ease);
            headX = 0.24 * (1 - ease);
            rArmX = -0.92 * (1 - ease);
            rArmZ = -0.1 * (1 - ease) + 0.1 * ease;
          }
        } else if (s < 0.9) {
          const k = s / 0.9;
          const ease = k * k * (3 - 2 * k);
          lArmX = THREE.MathUtils.lerp(0, -1.96, ease);
          lArmZ = THREE.MathUtils.lerp(-0.1, 0.54, ease);
          headX = 0.06 * ease;
        } else if (s < 2.25) {
          // Lights the pipe bowl with right hand & flickering match flame
          lArmX = -1.92;
          lArmZ = 0.52;
          rArmX = -1.98;
          rArmZ = -0.58;
          headX = 0.12;
          bodyX = 0.08;
        } else if (s < 9.2) {
          // Cozy rhythmic pipe puffs!
          const puffCycle = ((s - 2.25) / 2.2) % 1;
          const inhale = puffCycle < 0.4 ? Math.sin((puffCycle / 0.4) * Math.PI) : 0;
          lArmX = -1.86 - inhale * 0.08;
          lArmZ = 0.5;
          rArmX = -0.45;
          headX = 0.04 - inhale * 0.1;
          headY = Math.sin(t * 0.9) * 0.16;
          yOff += 0.02 * inhale;
        } else if (s < 10.2) {
          // Walk to edge of board and lower pipe gently onto the dark wooden rail beside the lantern
          const k = (s - 9.2) / 1.0;
          const ease = k * k * (3 - 2 * k);
          posX = THREE.MathUtils.lerp(d.homePos.x, pipeX, ease);
          posZ = THREE.MathUtils.lerp(d.homePos.z, BOARD_EDGE_STAND_Z, ease);
          lArmX = THREE.MathUtils.lerp(-1.86, -0.88, ease);
          lArmZ = THREE.MathUtils.lerp(0.5, 0.08, ease);
          rArmX = THREE.MathUtils.lerp(-0.45, 0, ease);
          bodyX = 0.34 * ease;
          headX = 0.24 * ease;
        } else if (s < 11.4) {
          // Slide beside the lantern and pick it cleanly back up from the board edge
          const k = (s - 10.2) / 1.2;
          const ease = k * k * (3 - 2 * k);
          const reach = Math.sin(k * Math.PI);
          posX = THREE.MathUtils.lerp(pipeX, edgeX, ease);
          posZ = BOARD_EDGE_STAND_Z;
          bodyX = 0.34;
          headX = 0.24;
          yOff = -0.04 * reach;
          lArmX = THREE.MathUtils.lerp(-0.88, 0, ease);
          rArmX = -0.92 - 0.1 * reach;
          rArmZ = -0.1;
          if (d.toolIsDown && s >= 10.9) {
            this.resetDwarfTool(d);
          }
        } else if (s < 12.6) {
          // Stand up holding his lantern and glide peacefully back home
          const k = (s - 11.4) / 1.2;
          const ease = k * k * (3 - 2 * k);
          posX = THREE.MathUtils.lerp(edgeX, d.homePos.x, ease);
          posZ = THREE.MathUtils.lerp(BOARD_EDGE_STAND_Z, d.homePos.z, ease);
          bodyX = 0.34 * (1 - ease);
          headX = 0.24 * (1 - ease);
          rArmX = -0.92 * (1 - ease);
          rArmZ = -0.1 * (1 - ease) + 0.1 * ease;
        } else {
          headX = Math.sin(t * 1.6) * 0.04;
        }
      } else if (d.idleAct === 'beard' && d.id !== 'dopey') {
        // SEQUENCE 9: Thoughtfully scratches/strokes outer beard surface (exact aim in post-damp)
        const env = Math.sin(Math.min(1, u) * Math.PI);
        headX = -0.1 * env;
        headY = Math.sin(t * 2.1) * 0.14 * env;
        bodyZ = Math.sin(t * 2.1) * 0.04 * env;
      } else if (d.idleAct === 'settool' && d.toolGroup) {
        // SEQUENCE 10: Glides to the board edge, leans down, rests handheld tool flush on the rail, stands back up
        const standX = d.toolGroundPos.x;
        const standZ = BOARD_EDGE_STAND_Z;
        if (u < 0.35) {
          const k = u / 0.35;
          const ease = k * k * (3 - 2 * k);
          posX = THREE.MathUtils.lerp(d.homePos.x, standX, ease);
          posZ = THREE.MathUtils.lerp(d.homePos.z, standZ, ease);
          bodyX = 0.3 * ease;
          headX = 0.18 * ease;
        } else if (u < 0.6) {
          const k = (u - 0.35) / 0.25;
          const ease = k * k * (3 - 2 * k);
          posX = standX;
          posZ = standZ;
          bodyX = 0.36;
          headX = 0.24;
          yOff = -0.06 * Math.sin(k * Math.PI);
          if (d.toolArm === d.leftArm) {
            lArmX = -0.78 * ease;
            lArmZ = 0.12 * ease;
          } else {
            rArmX = -0.78 * ease;
            rArmZ = -0.12 * ease;
          }
          if (!d.toolIsDown && u >= 0.52) {
            this.placeToolFlushOnBoardSide(d);
            d.toolIsDown = true;
            d.toolPickUpAt = t + 14 + Math.random() * 10;
          }
        } else {
          const k = (u - 0.6) / 0.4;
          const ease = k * k * (3 - 2 * k);
          posX = THREE.MathUtils.lerp(standX, d.homePos.x, ease);
          posZ = THREE.MathUtils.lerp(standZ, d.homePos.z, ease);
          bodyX = 0.36 * (1 - ease);
          headX = 0.24 * (1 - ease);
        }
      } else if (d.idleAct === 'picktool' && d.toolGroup) {
        // SEQUENCE 11: Glides back to the rested tool on the board edge, leans down, and picks it cleanly up
        const standX = d.toolGroundPos.x;
        const standZ = BOARD_EDGE_STAND_Z;
        if (u < 0.35) {
          const k = u / 0.35;
          const ease = k * k * (3 - 2 * k);
          posX = THREE.MathUtils.lerp(d.homePos.x, standX, ease);
          posZ = THREE.MathUtils.lerp(d.homePos.z, standZ, ease);
          bodyX = 0.3 * ease;
          headX = 0.2 * ease;
        } else if (u < 0.6) {
          const k = (u - 0.35) / 0.25;
          const ease = k * k * (3 - 2 * k);
          posX = standX;
          posZ = standZ;
          bodyX = 0.36;
          headX = 0.24;
          yOff = -0.06 * Math.sin(k * Math.PI);
          if (d.toolArm === d.leftArm) {
            lArmX = -0.78 * ease;
            lArmZ = 0.12 * ease;
          } else {
            rArmX = -0.78 * ease;
            rArmZ = -0.12 * ease;
          }
          if (d.toolIsDown && u >= 0.52) {
            this.resetDwarfTool(d);
          }
        } else {
          const k = (u - 0.6) / 0.4;
          const ease = k * k * (3 - 2 * k);
          posX = THREE.MathUtils.lerp(standX, d.homePos.x, ease);
          posZ = THREE.MathUtils.lerp(standZ, d.homePos.z, ease);
          bodyX = 0.36 * (1 - ease);
          headX = 0.24 * (1 - ease);
        }
      } else if (d.idleAct === 'read') {
        // SEQUENCE 13: Optionally picks book up off board edge, sits on oak stump reading for 3 min, then sets book flat on board edge!
        const elapsed = t - d.idleActStart;
        const pickEnd = this.bookPickedFromEdge ? 2.0 : 0.0;
        const sitEnd = pickEnd + 1.4;
        const putStart = Math.max(sitEnd + 1.0, d.idleActDuration - 3.6);
        const standEnd = putStart + 1.1;
        const placeEnd = putStart + 2.5;
        const edgeX = THREE.MathUtils.clamp(d.homePos.x, -3.75, 3.75);
        const edgeStandZ = -4.96;
        const edgeBookZ = -4.356;

        if (this.bookPickedFromEdge && elapsed < pickEnd) {
          // Walk to rested book on the board edge, lean down, pick it up, return to home spot
          const pickX = this.bookRestPos.x;
          if (this.readingStoolGroup) this.readingStoolGroup.visible = false;
          if (elapsed < 0.85) {
            const k = elapsed / 0.85;
            const ease = k * k * (3 - 2 * k);
            posX = THREE.MathUtils.lerp(d.homePos.x, pickX, ease);
            posZ = THREE.MathUtils.lerp(d.homePos.z, edgeStandZ, ease);
            bodyX = 0.24 * ease;
            headX = 0.2 * ease;
            lArmX = -0.8 * ease;
            rArmX = -0.8 * ease;
          } else if (elapsed < 1.25) {
            const k = (elapsed - 0.85) / 0.4;
            posX = pickX;
            posZ = edgeStandZ;
            bodyX = 0.34;
            headX = 0.28;
            lArmX = -1.05;
            rArmX = -1.05;
            if (this.readingBookGroup && k > 0.45) {
              this.bookOnBoardEdge = false;
            }
          } else {
            const k = (elapsed - 1.25) / 0.75;
            const ease = k * k * (3 - 2 * k);
            posX = THREE.MathUtils.lerp(pickX, d.homePos.x, ease);
            posZ = THREE.MathUtils.lerp(edgeStandZ, d.homePos.z, ease);
            bodyX = 0.14 * (1 - ease);
            lArmX = -1.05;
            rArmX = -1.05;
            if (this.readingBookGroup) {
              this.readingBookGroup.visible = true;
              this.readingBookGroup.scale.setScalar(1);
              this.readingBookGroup.position.set(
                THREE.MathUtils.lerp(pickX, d.homePos.x, ease),
                THREE.MathUtils.lerp(0.45, 0.94, ease),
                THREE.MathUtils.lerp(edgeBookZ, d.homePos.z + 0.44, ease)
              );
              this.readingBookGroup.rotation.set(
                THREE.MathUtils.lerp(0, 0.42, ease),
                THREE.MathUtils.lerp(0.16, 0, ease),
                0
              );
              if (this.readingLeftWing) this.readingLeftWing.rotation.z = THREE.MathUtils.lerp(-0.035, -0.26, ease);
              if (this.readingRightWing) this.readingRightWing.rotation.z = THREE.MathUtils.lerp(0.035, 0.26, ease);
            }
          }
        } else if (elapsed < putStart) {
          // Sit down smoothly onto oak stump and read peacefully for 3 full minutes
          let sitBlend = 1;
          if (elapsed < sitEnd) {
            const k = (elapsed - pickEnd) / 1.4;
            sitBlend = k * k * (3 - 2 * k);
          }
          const seatedYOff = (0.16 - d.homePos.y) * sitBlend;
          const readTime = Math.max(0, elapsed - sitEnd);
          const pageCycleLen = 11.0;
          const pagePhase = (readTime % pageCycleLen) / pageCycleLen;
          const scan = Math.sin(readTime * 1.15) * 0.14 * sitBlend;
          const lineDrop = pagePhase * 0.055 * sitBlend;
          const gentleNod = Math.sin(readTime * 0.42) * 0.025 * sitBlend;
          yOff = seatedYOff + Math.sin(p * 0.72) * 0.006;
          bodyX = 0.08 * sitBlend + gentleNod;
          headX = (0.34 + lineDrop) * sitBlend + gentleNod;
          headY = scan;
          lArmX = -1.05 * sitBlend;
          rArmX = -1.05 * sitBlend;
          lArmZ = 0.18 * sitBlend;
          rArmZ = -0.18 * sitBlend;

          if (this.readingStoolGroup) {
            this.readingStoolGroup.visible = sitBlend > 0.04;
            this.readingStoolGroup.position.set(d.homePos.x, 0, d.homePos.z);
            this.readingStoolGroup.scale.setScalar(0.35 + 0.65 * sitBlend);
          }
          if (this.readingBookGroup && this.readingPagePivot) {
            this.readingBookGroup.visible = sitBlend > 0.2;
            const bookY = THREE.MathUtils.lerp(0.95, 0.78, sitBlend);
            this.readingBookGroup.position.set(d.homePos.x, bookY, d.homePos.z + 0.44);
            this.readingBookGroup.rotation.set(0.42, 0, Math.sin(readTime * 0.45) * 0.015);
            const bookScale = this.bookPickedFromEdge ? 1 : Math.min(1, Math.max(0.01, (sitBlend - 0.15) / 0.85));
            this.readingBookGroup.scale.setScalar(bookScale);
            if (this.readingLeftWing) this.readingLeftWing.rotation.z = -0.26;
            if (this.readingRightWing) this.readingRightWing.rotation.z = 0.26;
            if (pagePhase > 0.88) {
              const flipK = (pagePhase - 0.88) / 0.12;
              const flipEase = flipK * flipK * (3 - 2 * flipK);
              this.readingPagePivot.rotation.z = THREE.MathUtils.lerp(0.18, Math.PI - 0.18, flipEase);
            } else {
              this.readingPagePivot.rotation.z = 0.18 + Math.sin(readTime * 1.4) * 0.025;
            }
          }
        } else if (elapsed < standEnd) {
          // Stand back up cleanly from the oak stump holding the book
          const k = (elapsed - putStart) / Math.max(0.001, standEnd - putStart);
          const sitBlend = 1 - k * k * (3 - 2 * k);
          yOff = (0.16 - d.homePos.y) * sitBlend;
          bodyX = 0.08 * sitBlend;
          headX = 0.28 * sitBlend + 0.1 * (1 - sitBlend);
          lArmX = -1.05;
          rArmX = -1.05;
          lArmZ = 0.18;
          rArmZ = -0.18;
          if (this.readingStoolGroup) {
            this.readingStoolGroup.visible = sitBlend > 0.04;
            this.readingStoolGroup.position.set(d.homePos.x, 0, d.homePos.z);
            this.readingStoolGroup.scale.setScalar(0.35 + 0.65 * sitBlend);
          }
          if (this.readingBookGroup) {
            this.readingBookGroup.visible = true;
            this.readingBookGroup.scale.setScalar(1);
            this.readingBookGroup.position.set(d.homePos.x, THREE.MathUtils.lerp(0.92, 0.78, sitBlend), d.homePos.z + 0.44);
            this.readingBookGroup.rotation.set(THREE.MathUtils.lerp(0.28, 0.42, sitBlend), 0, 0);
          }
        } else if (elapsed < placeEnd) {
          // Step forward to the back outer rail and gently set the book flat on the edge of the board!
          if (this.readingStoolGroup) this.readingStoolGroup.visible = false;
          const k = (elapsed - standEnd) / Math.max(0.001, placeEnd - standEnd);
          const ease = k * k * (3 - 2 * k);
          posX = THREE.MathUtils.lerp(d.homePos.x, edgeX, ease);
          posZ = THREE.MathUtils.lerp(d.homePos.z, edgeStandZ, ease);
          bodyX = 0.34 * Math.sin(k * Math.PI * 0.65);
          headX = 0.28 * ease;
          lArmX = -1.05;
          rArmX = -1.05;
          if (this.readingBookGroup) {
            this.readingBookGroup.visible = true;
            this.readingBookGroup.scale.setScalar(1);
            this.readingBookGroup.position.set(
              THREE.MathUtils.lerp(d.homePos.x, edgeX, ease),
              THREE.MathUtils.lerp(0.92, 0.432, ease),
              THREE.MathUtils.lerp(d.homePos.z + 0.44, edgeBookZ, ease)
            );
            this.readingBookGroup.rotation.set(
              THREE.MathUtils.lerp(0.28, 0, ease),
              THREE.MathUtils.lerp(0, 0.16, ease),
              0
            );
            if (this.readingLeftWing) this.readingLeftWing.rotation.z = THREE.MathUtils.lerp(-0.26, -0.035, ease);
            if (this.readingRightWing) this.readingRightWing.rotation.z = THREE.MathUtils.lerp(0.26, 0.035, ease);
            if (this.readingPagePivot) this.readingPagePivot.rotation.z = THREE.MathUtils.lerp(0.18, 0.06, ease);
          }
        } else {
          // Leave the book resting flush on the back edge of the board and walk calmly back to homePos
          if (this.readingStoolGroup) this.readingStoolGroup.visible = false;
          const k = Math.min(1, (elapsed - placeEnd) / Math.max(0.001, d.idleActDuration - placeEnd));
          const ease = k * k * (3 - 2 * k);
          posX = THREE.MathUtils.lerp(edgeX, d.homePos.x, ease);
          posZ = THREE.MathUtils.lerp(edgeStandZ, d.homePos.z, ease);
          bodyX = 0.28 * (1 - ease);
          headX = 0.22 * (1 - ease);
          if (this.readingBookGroup) {
            this.readingBookGroup.visible = true;
            this.readingBookGroup.position.set(edgeX, 0.432, edgeBookZ);
            this.readingBookGroup.rotation.set(0, 0.16, 0);
            if (this.readingLeftWing) this.readingLeftWing.rotation.z = -0.035;
            if (this.readingRightWing) this.readingRightWing.rotation.z = 0.035;
            if (this.readingPagePivot) this.readingPagePivot.rotation.z = 0.06;
          }
        }
      } else if (d.idleAct === 'sweep' && d.id === 'sneezy' && !d.toolIsDown) {
        // SEQUENCE 12: Sneezy stops on each open spot for intensive scrubbing with rising dust, then walks to the next spot!
        const elapsed = t - d.idleActStart;
        const entryEnd = 1.8;
        const sweepEnd = 22.2;
        const totalDur = d.idleActDuration;
        const spots = this.sweepSpots.length > 0 ? this.sweepSpots : [{ x: 3.35, z: -3.35 }];
        if (elapsed < entryEnd) {
          this.sweepScrubbingSpot = false;
          const spot0 = spots[0];
          const k = elapsed / entryEnd;
          const ease = k * k * (3 - 2 * k);
          const tx = THREE.MathUtils.lerp(d.homePos.x, spot0.x, ease);
          const tz = THREE.MathUtils.lerp(d.homePos.z, spot0.z, ease);
          const railArc = Math.sin(k * Math.PI) * 0.42;
          posX = tx;
          posZ = tz;
          yOff = THREE.MathUtils.lerp(0, BOARD_SURFACE_Y + 0.06 - d.homePos.y, ease) + railArc;
          rootRotY = THREE.MathUtils.lerp(d.homeRotY, 0, ease);
          rArmX = THREE.MathUtils.lerp(0, -0.42, ease);
          rArmZ = THREE.MathUtils.lerp(0.1, 0.22, ease);
          bodyX = 0.14 * ease;
          this.sweepSafeX = tx;
          this.sweepSafeZ = tz;
          this.sweepSafeY = d.homePos.y + yOff;
        } else if (elapsed < sweepEnd) {
          const spotCount = spots.length;
          const spotDur = (sweepEnd - entryEnd) / spotCount;
          const localT = elapsed - entryEnd;
          const spotIdx = Math.min(spotCount - 1, Math.floor(localT / spotDur));
          const spotElapsed = localT - spotIdx * spotDur;
          const currSpot = spots[spotIdx];
          const prevSpot = spotIdx === 0 ? currSpot : spots[spotIdx - 1];
          const travelDur = spotIdx === 0 ? 0.25 : 1.65;

          if (spotElapsed < travelDur) {
            // Calm, deliberate walk/glide to the next spot with broom lifted clear
            this.sweepScrubbingSpot = false;
            const tk = spotElapsed / travelDur;
            const ease = tk * tk * (3 - 2 * tk);
            const targetX = THREE.MathUtils.lerp(prevSpot.x, currSpot.x, ease);
            const targetZ = THREE.MathUtils.lerp(prevSpot.z, currSpot.z, ease);

            let closestNow = 99;
            for (let i = 0; i < this.occupiedNodes.length; i++) {
              const occ = this.occupiedNodes[i];
              const dNow = Math.hypot(targetX - occ.x, targetZ - occ.z);
              if (dNow < closestNow) closestNow = dNow;
            }
            const targetY =
              closestNow < 0.88
                ? BOARD_SURFACE_Y + 0.46
                : BOARD_SURFACE_Y + 0.06;

            this.sweepSafeX = targetX;
            this.sweepSafeZ = targetZ;
            this.sweepSafeY = THREE.MathUtils.damp(this.sweepSafeY, targetY, 6.0, dt);

            posX = targetX;
            posZ = targetZ;
            yOff =
              this.sweepSafeY -
              d.homePos.y +
              (spotIdx > 0 ? Math.abs(Math.sin(spotElapsed * 5.6)) * 0.028 : 0);
            snapTransform = true;

            const vx = currSpot.x - prevSpot.x;
            const vz = currSpot.z - prevSpot.z;
            if (Math.hypot(vx, vz) > 0.05) {
              const travelYaw = Math.atan2(vx, vz);
              rootRotY = THREE.MathUtils.damp(d.root.rotation.y, travelYaw, 5.5, dt);
            } else {
              rootRotY = THREE.MathUtils.damp(d.root.rotation.y, 0.25, 4.0, dt);
            }

            rArmX = -0.34;
            rArmZ = 0.22;
            lArmX = -0.18;
            bodyX = spotIdx > 0 ? 0.14 : 0.18;
            bodyZ = spotIdx > 0 ? Math.sin(spotElapsed * 5.6) * 0.05 : 0;
            headX = 0.18;
            headY = 0;
          } else {
            // Plant feet squarely on this single spot: calm pull-strokes when raking flower beds, brisk scrubs when sweeping wood!
            this.sweepScrubbingSpot = true;
            const isRaking = this.gardenActive && this.gardenMode !== 'trunks';
            const scrubT = spotElapsed - travelDur;
            const vigor = Math.min(1, scrubT / 0.22);
            const scrubPhase = scrubT * (isRaking ? 6.5 : 16.0);
            const swing = Math.sin(scrubPhase);
            const pushPull = Math.cos(scrubPhase);
            const strokeSign = swing >= 0 ? 1 : -1;
            this.sweepAudioCooldown = Math.max(0, this.sweepAudioCooldown - dt);
            if (strokeSign !== this.sweepLastStrokeSign && this.sweepAudioCooldown <= 0) {
              this.sweepLastStrokeSign = strokeSign;
              this.sweepAudioCooldown = isRaking ? 0.38 : 0.14;
              woodAudio.playBroomSwipe(isRaking ? 0.52 : 1.0, strokeSign < 0);
            }

            let closestNow = 99;
            for (let i = 0; i < this.occupiedNodes.length; i++) {
              const occ = this.occupiedNodes[i];
              const dNow = Math.hypot(currSpot.x - occ.x, currSpot.z - occ.z);
              if (dNow < closestNow) closestNow = dNow;
            }
            const targetY =
              closestNow < 0.88
                ? BOARD_SURFACE_Y + 0.46
                : BOARD_SURFACE_Y + 0.06;

            this.sweepSafeX = currSpot.x;
            this.sweepSafeZ = currSpot.z;
            this.sweepSafeY = THREE.MathUtils.damp(this.sweepSafeY, targetY, 6.0, dt);

            posX = currSpot.x;
            posZ = currSpot.z;
            yOff = this.sweepSafeY - d.homePos.y + Math.abs(swing) * (isRaking ? 0.015 : 0.028) * vigor;
            snapTransform = true;

            const baseFacingYaw = Math.atan2(-currSpot.x * 0.4, -currSpot.z + 0.2);
            rootRotY = baseFacingYaw + swing * (isRaking ? 0.12 : 0.15) * vigor;

            if (isRaking) {
              // Two-handed rhythmic forward-reach & pull-back garden raking
              rArmX = -0.68 + pushPull * 0.38 * vigor;
              rArmZ = 0.14 + swing * 0.18 * vigor;
              lArmX = -0.46 + pushPull * 0.26 * vigor;
              bodyX = (0.28 + pushPull * 0.12) * vigor;
              bodyZ = swing * 0.07 * vigor;
              headX = 0.36 * vigor;
              headY = swing * 0.16 * vigor;
            } else {
              rArmX = -0.58 + pushPull * 0.26 * vigor;
              rArmZ = 0.2 + swing * 0.64 * vigor;
              lArmX = -0.32 - swing * 0.14 * vigor;
              bodyX = (0.26 + Math.abs(pushPull) * 0.08) * vigor;
              bodyZ = swing * 0.18 * vigor;
              headX = 0.34 * vigor;
              headY = swing * 0.28 * vigor;
            }
          }
        } else {
          // Relaxed, slower return walk back over the dark outer rail to homePos (5.4s total)
          this.sweepScrubbingSpot = false;
          const k = Math.min(1, (elapsed - sweepEnd) / Math.max(0.001, totalDur - sweepEnd));
          const ease = k * k * (3 - 2 * k);
          const railArc = Math.sin(k * Math.PI) * 0.34;
          const walkWave = Math.sin(k * Math.PI * 10);
          posX = THREE.MathUtils.lerp(this.sweepSafeX, d.homePos.x, ease);
          posZ = THREE.MathUtils.lerp(this.sweepSafeZ, d.homePos.z, ease);
          yOff =
            THREE.MathUtils.lerp(this.sweepSafeY - d.homePos.y, 0, ease) +
            railArc +
            Math.abs(walkWave) * 0.06 * (1 - k * 0.35);
          const retDx = d.homePos.x - this.sweepSafeX;
          const retDz = d.homePos.z - this.sweepSafeZ;
          const walkYaw = Math.hypot(retDx, retDz) > 0.08 ? Math.atan2(retDx, retDz) : d.homeRotY;
          rootRotY = k < 0.78 ? walkYaw : THREE.MathUtils.lerp(walkYaw, d.homeRotY, (k - 0.78) / 0.22);
          rArmX = THREE.MathUtils.lerp(-0.46, 0, ease);
          rArmZ = THREE.MathUtils.lerp(0.2, 0.1, ease);
          lArmX = walkWave * 0.36 * (1 - k * 0.5);
          bodyX = 0.11 * (1 - ease);
          bodyZ = walkWave * 0.055 * (1 - k * 0.5);
        }
      } else if (d.idleAct === 'pickaxe-strike' && d.id === 'grumpy') {
        // Furious Grumpy storms onto the board when Snow White loses a piece and strikes once with his pickaxe!
        const elapsed = t - d.idleActStart;
        const standX = this.pickaxeTargetX - 0.09;
        const standZ = this.pickaxeTargetZ - 0.58;
        if (elapsed < 0.85) {
          const k = elapsed / 0.85;
          const ease = k * k * (3 - 2 * k);
          const railArc = Math.sin(k * Math.PI) * 0.45;
          posX = THREE.MathUtils.lerp(d.homePos.x, standX, ease);
          posZ = THREE.MathUtils.lerp(d.homePos.z, standZ, ease);
          yOff = THREE.MathUtils.lerp(0, BOARD_SURFACE_Y + 0.06 - d.homePos.y, ease) + railArc;
          rootRotY = THREE.MathUtils.lerp(d.homeRotY, 0, ease);
          rArmX = THREE.MathUtils.lerp(0, -2.65, ease);
          rArmZ = 0.12;
          lArmX = -0.55 * ease;
          bodyX = -0.22 * ease;
          headX = -0.14 * ease;
        } else if (elapsed < 1.48) {
          const k = (elapsed - 0.85) / 0.63;
          posX = standX;
          posZ = standZ;
          yOff = BOARD_SURFACE_Y + 0.06 - d.homePos.y;
          rootRotY = 0;
          if (k < 0.34) {
            // Fast forceful downward pickaxe slam!
            const sk = k / 0.34;
            const slam = sk * sk;
            rArmX = THREE.MathUtils.lerp(-2.65, -0.78, slam);
            bodyX = THREE.MathUtils.lerp(-0.22, 0.46, slam);
            headX = THREE.MathUtils.lerp(-0.14, 0.28, slam);
            lArmX = -0.6;
          } else if (k < 0.58) {
            // Stuck momentarily in the wooden board with sharp recoil tremor
            const vib = Math.sin(elapsed * 55) * 0.03;
            rArmX = -0.78 + vib;
            bodyX = 0.46 + vib;
            headX = 0.28;
            lArmX = -0.55;
          } else {
            // Yank pickaxe free cleanly
            const pull = (k - 0.58) / 0.42;
            const ease = pull * pull * (3 - 2 * pull);
            rArmX = THREE.MathUtils.lerp(-0.78, -1.35, ease);
            bodyX = THREE.MathUtils.lerp(0.46, 0.08, ease);
            headX = THREE.MathUtils.lerp(0.28, 0.06, ease);
            lArmX = -0.45 * (1 - ease);
          }
          if (!this.pickaxeStrikeDone && elapsed >= 1.06) {
            this.pickaxeStrikeDone = true;
            this.spawnBoardCrackCluster(this.pickaxeTargetX, this.pickaxeTargetZ);
            _pos.set(this.pickaxeTargetX, BOARD_SURFACE_Y + 0.04, this.pickaxeTargetZ);
            this.spawnDustMotes(_pos, 18, true);
            this.spawnSteamWisp(_pos, 'dust');
            _target.set(this.pickaxeTargetX + 0.14, BOARD_SURFACE_Y + 0.06, this.pickaxeTargetZ - 0.1);
            this.spawnSteamWisp(_target, 'dust');
            this.spawnSpark(_pos);
            woodAudio.playPickaxeStrike();
            this.onPickaxeStrike?.();
          }
        } else {
          // Stomp back over the rail to home spot shaking head grumpily
          const k = Math.min(1, (elapsed - 1.48) / Math.max(0.001, d.idleActDuration - 1.48));
          const ease = k * k * (3 - 2 * k);
          const railArc = Math.sin(k * Math.PI) * 0.45;
          posX = THREE.MathUtils.lerp(standX, d.homePos.x, ease);
          posZ = THREE.MathUtils.lerp(standZ, d.homePos.z, ease);
          yOff = THREE.MathUtils.lerp(BOARD_SURFACE_Y + 0.06 - d.homePos.y, 0, ease) + railArc;
          rootRotY = THREE.MathUtils.lerp(0, d.homeRotY, ease);
          rArmX = THREE.MathUtils.lerp(-1.35, 0, ease);
          rArmZ = 0.1;
          bodyX = 0.08 * (1 - ease);
          headY = Math.sin(k * Math.PI * 3) * 0.24 * (1 - ease);
        }
      } else if (d.idleAct === 'lantern-inspect' && d.id === 'doc' && !d.toolIsDown) {
        // Raises glowing octagonal brass lantern and sweeps it thoughtfully across the clearing floor
        const env = Math.sin(Math.min(1, u) * Math.PI);
        const sweep = Math.sin(u * Math.PI * 2.5);
        rArmX = -1.68 * env + Math.sin(u * Math.PI * 4) * 0.14 * env;
        rArmZ = 0.1 + (0.42 * sweep - 0.12) * env;
        lArmX = -0.35 * env;
        bodyX = 0.2 * env;
        headX = 0.24 * env;
        headY = sweep * 0.45 * env;
      } else if (d.idleAct === 'pickaxe-lean-rest' && d.id === 'grumpy' && !d.toolIsDown) {
        // Plants pickaxe down, leans forward with both hands on shaft, stretches back & grumbles around
        const env = Math.sin(Math.min(1, u) * Math.PI);
        rArmX = -0.82 * env;
        rArmZ = 0.1 - 0.34 * env;
        lArmX = -0.88 * env;
        lArmZ = -0.1 + 0.34 * env;
        bodyX = 0.26 * env;
        headX = -0.12 * env;
        headY = Math.sin(t * 2.1) * 0.32 * env;
        yOff = -0.05 * env;
      } else if (d.idleAct === 'broom-air-guitar' && d.id === 'sneezy' && !d.toolIsDown) {
        // Strums hay broom across waist like a wooden lute/guitar while bobbing & hopping cheerfully
        const env = Math.sin(Math.min(1, u) * Math.PI);
        const strum = Math.sin(t * 14.0);
        rArmX = -0.85 * env;
        rArmZ = 0.1 + 0.28 * env;
        lArmX = (-1.05 + strum * 0.28) * env;
        lArmZ = -0.1 + 0.46 * env;
        bodyZ = Math.sin(t * 4.5) * 0.11 * env;
        headX = 0.12 * Math.sin(t * 9.0) * env;
        yOff += Math.abs(Math.sin(t * 4.5)) * 0.08 * env;
        if (d.toolGroup) {
          d.toolGroup.rotation.set(
            d.toolHomeRot.x + 0.5 * env,
            d.toolHomeRot.y - 0.65 * env,
            d.toolHomeRot.z + 1.05 * env
          );
          d.toolGroup.position.set(
            d.toolHomePos.x - 0.06 * env,
            d.toolHomePos.y + 0.05 * env,
            d.toolHomePos.z + 0.06 * env
          );
        }
      } else if (d.idleAct === 'broom-twirl' && d.id === 'sneezy' && !d.toolIsDown) {
        // Twirls hay broom like a parade baton in front, ending with a proud little nod
        const env = Math.sin(Math.min(1, u) * Math.PI);
        rArmX = -1.25 * env;
        rArmZ = 0.1 + 0.24 * env;
        lArmX = -0.35 * env;
        bodyZ = Math.sin(u * Math.PI * 2) * 0.08 * env;
        headY = Math.sin(u * Math.PI * 2) * 0.18 * env;
        yOff += Math.abs(Math.sin(u * Math.PI * 3)) * 0.05 * env;
        if (d.toolGroup) {
          d.toolGroup.rotation.set(
            d.toolHomeRot.x + u * Math.PI * 4 * env,
            d.toolHomeRot.y,
            d.toolHomeRot.z + 0.35 * env
          );
        }
      } else if (d.idleAct === 'pillow-hug-nap' && d.id === 'sleepy' && !d.toolIsDown) {
        // Hugs fluffy bedtime pillow up to cheek for a cozy standing micro-nap, then startles awake
        const woke = u > 0.84;
        if (!woke) {
          const ease = Math.min(1, u / 0.2);
          lArmX = -1.32 * ease;
          lArmZ = -0.1 + 0.42 * ease;
          rArmX = -1.08 * ease;
          rArmZ = 0.1 - 0.42 * ease;
          headZ = -0.28 * ease + Math.sin(t * 1.4) * 0.04 * ease;
          headX = 0.16 * ease;
          bodyZ = Math.sin(t * 1.4) * 0.06 * ease;
        } else {
          const wakeU = (u - 0.84) / 0.16;
          const jump = Math.sin(wakeU * Math.PI);
          yOff += jump * 0.14;
          headX = -0.22 * jump;
          lArmX = -0.4 * (1 - wakeU);
          rArmX = -0.3 * (1 - wakeU);
        }
      } else if (d.idleAct === 'flower-sniff' && d.id === 'bashful' && !d.toolIsDown) {
        // Brings daisy wildflower to nose, inhales deeply, sways shyly & smiles
        const env = Math.sin(Math.min(1, u) * Math.PI);
        lArmX = -1.52 * env;
        lArmZ = -0.1 + 0.42 * env;
        rArmX = -0.42 * env;
        headX = (0.18 - Math.sin(u * Math.PI * 2) * 0.12) * env;
        headZ = Math.sin(t * 2.2) * 0.1 * env;
        bodyZ = Math.sin(t * 1.9) * 0.05 * env;
        yOff += Math.max(0, Math.sin(u * Math.PI * 2)) * 0.03 * env;
      } else if (d.idleAct === 'gem-gaze' && d.id === 'dopey' && !d.toolIsDown) {
        // Holds glowing cyan crystal gem before eyes, marveling with delighted hops
        const env = Math.sin(Math.min(1, u) * Math.PI);
        rArmX = -1.58 * env;
        rArmZ = 0.1 - 0.34 * env;
        lArmX = -0.55 * env;
        headX = 0.14 * env;
        headZ = Math.sin(t * 3.1) * 0.18 * env;
        yOff += Math.abs(Math.sin(t * 4.4)) * 0.075 * env;
        if (d.toolGroup) {
          d.toolGroup.rotation.set(
            d.toolHomeRot.x + Math.sin(t * 3.6) * 0.4 * env,
            d.toolHomeRot.y + u * Math.PI * 3,
            d.toolHomeRot.z
          );
        }
      } else if (d.idleAct === 'hat-tip' && d.hat) {
        // Polite hat-tip flourish toward Snow White / player (exact palm grip in post-damp)
        const env = Math.sin(Math.min(1, u) * Math.PI);
        lArmX = (-1.92 - Math.sin(t * 4.2) * 0.14) * env;
        lArmZ = -0.1 + 0.36 * env;
        rArmX = -0.25 * env;
        bodyX = 0.24 * env;
        headX = 0.16 * env;
      } else if (d.idleAct === 'cup-toast') {
        // Raises existing porcelain tea cup in a joyful toast, sips, and lowers cleanly (cup aim in post-damp)
        const env = Math.sin(Math.min(1, u) * Math.PI);
        rArmX = u < 0.48 ? -1.85 * env : u < 0.78 ? -1.48 : -1.0 * (1 - (u - 0.78) / 0.22);
        rArmZ = u < 0.48 ? 0.1 + 0.28 * env : 0.1 - 0.32 * env;
        lArmX = -0.28 * env;
        headX = u >= 0.48 && u < 0.78 ? -0.18 * env : 0.06 * env;
        yOff += u < 0.48 ? Math.abs(Math.sin(u * Math.PI * 4)) * 0.045 * env : 0;
      } else if (d.idleAct === 'beard-braid' && d.id !== 'dopey') {
        // Two-handed beard combing & playful twirl (exact outer-surface world-space aim in post-damp)
        const env = Math.sin(Math.min(1, u) * Math.PI);
        headX = -0.12 * env;
        headY = Math.sin(t * 2.0) * 0.14 * env;
        bodyZ = Math.sin(t * 1.8) * 0.045 * env;
      }
    } else if (t < d.stillUntil && this.gameEndState === 'none') {
      // Calm hold-still stance (1–3+ min alternating rests) with only faint breathing
      yOff = Math.sin(p * 0.72) * 0.005;
      switch (d.id) {
        case 'grumpy':
          lArmX = -0.72;
          lArmZ = 0.36;
          rArmX = -0.72;
          rArmZ = -0.36;
          break;
        case 'sleepy':
          bodyX = 0.08;
          headX = 0.12;
          break;
        case 'doc':
          rArmX = -0.46;
          break;
        case 'bashful':
          lArmX = -0.44;
          rArmX = -0.44;
          lArmZ = 0.18;
          rArmZ = -0.18;
          break;
        case 'dopey':
          if (d.hat) d.hat.rotation.z = 0.08;
          break;
      }
    } else {
      // Lively signature personality idle for the active majority of dwarfs
      yOff = Math.sin(p * 1.5) * 0.042;
      switch (d.id) {
        case 'doc':
          headY = Math.sin(p * 1.1) * 0.24;
          headX = 0.08 + Math.sin(p * 2.0) * 0.06;
          rArmX = -0.56 + Math.sin(p * 1.6) * 0.1;
          break;
        case 'grumpy':
          lArmX = -0.82;
          lArmZ = 0.42;
          rArmX = -0.82;
          rArmZ = -0.42;
          headY = Math.sin(p * 2.6) * 0.16;
          if (Math.sin(p * 0.9) > 0.85) yOff += Math.abs(Math.sin(p * 10)) * 0.07;
          break;
        case 'happy':
          yOff = Math.abs(Math.sin(p * 3.1)) * 0.1;
          bodyZ = Math.sin(p * 3.1) * 0.07;
          lArmX = -0.34 + Math.sin(p * 3.1) * 0.2;
          rArmX = -0.34 - Math.sin(p * 3.1) * 0.2;
          break;
        case 'sleepy': {
          const cycle = (p * 0.32) % 1;
          if (cycle < 0.78) {
            bodyX = (cycle / 0.78) * 0.28;
            headX = (cycle / 0.78) * 0.3;
          } else {
            bodyX = -0.04;
            headX = -0.1;
            yOff = 0.09;
          }
          break;
        }
        case 'bashful':
          headY = Math.sin(p * 1.2) * 0.32;
          bodyZ = Math.sin(p * 1.2) * 0.08;
          lArmX = -0.56;
          rArmX = -0.56;
          lArmZ = 0.22;
          rArmZ = -0.22;
          break;
        case 'sneezy': {
          const cycle = (p * 0.25) % 1;
          if (cycle > 0.74 && cycle < 0.88) {
            headX = -0.32;
            bodyX = -0.14;
          } else if (cycle >= 0.88 && cycle < 0.96) {
            headX = 0.44;
            bodyX = 0.24;
            yOff = 0.14;
          }
          break;
        }
        case 'dopey':
          yOff = Math.abs(Math.sin(p * 2.5)) * 0.11;
          bodyZ = Math.sin(p * 2.5) * 0.1;
          headY = Math.sin(p * 1.6) * 0.26;
          if (d.hat) d.hat.rotation.z = 0.08 + Math.sin(p * 3.0) * 0.05;
          lArmX = -0.32 - Math.sin(p * 2.5) * 0.28;
          rArmX = -0.32 + Math.sin(p * 2.5) * 0.28;
          break;
      }
    }

    const fleeSpot = this.bootDangerTimer > 0 ? this.dwarfFleeMap.get(d.id) : undefined;
    let moveDamp = 7;
    let roamDirectMove = false;
    const isForageControlled =
      !fleeSpot &&
      this.gameEndState === 'none' &&
      ((this.waitingForFirstMove && this.forageDirector.isDwarfActive(d.id)) ||
        this.gardenToolsDirector.isDwarfActive(d.id));

    if (isForageControlled) {
      d.roamX = d.root.position.x;
      d.roamZ = d.root.position.z;
      d.roamLastCheckX = d.root.position.x;
      d.roamLastCheckZ = d.root.position.z;
      d.roamStuckTime = 0;
      d.roamFaceYaw = d.root.rotation.y;
      return;
    }

    // Pre-match free clearing roaming: all 7 dwarfs disperse across ALL 8 clearing sectors & board with diverse pause activities
    if (
      !fleeSpot &&
      this.pieceHopDwarfId !== d.id &&
      this.waitingForFirstMove &&
      this.gameEndState === 'none' &&
      !this.boardDanceActive &&
      d.idleAct === 'signature' &&
      d.reactionKind === 'none' &&
      !docInChair &&
      !(d.id === 'doc' && (this.docRockingActive || this.docRockingSeated)) &&
      !(this.benchCompanionId === d.id && this.benchCompanionPhase !== 'none')
    ) {
      const getSector = (sx: number, sz: number): number => {
        if (sz < -4.6) return sx < 0 ? 0 : 1; // back-left / back-right meadow
        if (sz > 3.65) return sx < 0 ? 6 : 7; // front-left / front-right apron & rail
        if (sx < -3.95) return 2; // left flank & rail
        if (sx > 3.95) return 3; // right flank & rail
        return sz < -0.5 ? 4 : 5; // upper board / lower board
      };

      const pickDiverseSpot = (preferredSector: number | null): { x: number; z: number; sector: number } => {
        let bestX = d.homePos.x;
        let bestZ = d.homePos.z;
        let bestSector = 0;
        let bestScore = -1e9;
        for (let attempt = 0; attempt < 26; attempt++) {
          const spot = CLEARING_ROAM_SPOTS[Math.floor(Math.random() * CLEARING_ROAM_SPOTS.length)];
          const sx = spot[0] + (Math.random() - 0.5) * 0.35;
          const sz = spot[1] + (Math.random() - 0.5) * 0.35;
          const sec = getSector(sx, sz);
          if (preferredSector !== null && sec !== preferredSector && attempt < 18) continue;
          const fromSelf = Math.hypot(sx - d.root.position.x, sz - d.root.position.z);
          if (preferredSector === null && fromSelf < 2.1 && attempt < 20) continue;
          let minOther = 99;
          let sectorOccupied = false;
          for (let oi = 0; oi < this.dwarfs.length; oi++) {
            const other = this.dwarfs[oi];
            if (other.id === d.id) continue;
            const od = Math.hypot(sx - other.roamTargetX, sz - other.roamTargetZ);
            if (od < minOther) minOther = od;
            if (other.roamSector === sec) sectorOccupied = true;
          }
          const sameSectorPenalty = sec === d.roamSector ? -2.4 : 0;
          const occupiedPenalty = sectorOccupied ? -2.1 : 1.6;
          const score =
            Math.min(minOther, 4.8) * 1.45 +
            Math.min(fromSelf, 8.0) * 0.28 +
            occupiedPenalty +
            sameSectorPenalty +
            Math.random() * 0.7;
          if (score > bestScore) {
            bestScore = score;
            bestX = sx;
            bestZ = sz;
            bestSector = sec;
          }
        }
        return { x: bestX, z: bestZ, sector: bestSector };
      };

      if (!d.roamInitialized) {
        d.roamInitialized = true;
        d.roamX = d.root.position.x;
        d.roamZ = d.root.position.z;
        d.roamLastCheckX = d.root.position.x;
        d.roamLastCheckZ = d.root.position.z;
        d.roamStuckTime = 0;
        // Immediately fan all 7 dwarfs out across distinct sectors covering the total clearing & board
        const initialSectorOrder = [2, 5, 4, 6, 0, 3, 7];
        const firstPick = pickDiverseSpot(initialSectorOrder[d.index % initialSectorOrder.length]);
        d.roamTargetX = firstPick.x;
        d.roamTargetZ = firstPick.z;
        d.roamSector = firstPick.sector;
        d.roamWaypoints.length = 0;
        d.roamWaypoints.push({ x: firstPick.x, z: firstPick.z });
        d.roamWpIdx = 0;
        d.roamWaitUntil = 0;
        d.roamActive = true;
      }

      if (d.roamWaypoints.length > 0 && d.roamWpIdx < d.roamWaypoints.length) {
        const wp = d.roamWaypoints[d.roamWpIdx];
        const rdx = wp.x - d.root.position.x;
        const rdz = wp.z - d.root.position.z;
        const rDist = Math.hypot(rdx, rdz);
        // Stuck detector: if blocked on any side by another dwarf, chair, or boundary, immediately change walking direction!
        const moved = Math.hypot(d.root.position.x - d.roamLastCheckX, d.root.position.z - d.roamLastCheckZ);
        if (moved > 0.2) {
          d.roamLastCheckX = d.root.position.x;
          d.roamLastCheckZ = d.root.position.z;
          d.roamStuckTime = 0;
        } else {
          d.roamStuckTime += dt;
        }

        if (d.roamStuckTime > 1.05) {
          d.roamStuckTime = 0;
          d.roamWaypoints.length = 0;
          d.roamWpIdx = 0;
          const forceOppositeSide = d.root.position.x > 2.5 ? -1 : d.root.position.x < -2.5 ? 1 : 0;
          let escX = -d.root.position.x * 0.6;
          let escZ = d.root.position.z > 0 ? -3.0 : 1.5;
          let escSector = getSector(escX, escZ);
          let bestEscScore = -1e9;
          for (let attempt = 0; attempt < 16; attempt++) {
            const spot = CLEARING_ROAM_SPOTS[Math.floor(Math.random() * CLEARING_ROAM_SPOTS.length)];
            const sx = spot[0] + (Math.random() - 0.5) * 0.35;
            const sz = spot[1] + (Math.random() - 0.5) * 0.35;
            if (forceOppositeSide === -1 && sx > 2.2) continue;
            if (forceOppositeSide === 1 && sx < -2.2) continue;
            const distSelf = Math.hypot(sx - d.root.position.x, sz - d.root.position.z);
            if (distSelf < 2.6) continue;
            const score = distSelf + Math.random() * 2.0;
            if (score > bestEscScore) {
              bestEscScore = score;
              escX = sx;
              escZ = sz;
              escSector = getSector(sx, sz);
            }
          }
          d.roamTargetX = escX;
          d.roamTargetZ = escZ;
          d.roamSector = escSector;
          d.roamWaypoints.push({ x: escX, z: escZ });
          d.roamLastCheckX = d.root.position.x;
          d.roamLastCheckZ = d.root.position.z;
          d.roamFaceYaw = Math.atan2(escX - d.root.position.x, escZ - d.root.position.z);
          d.roamActive = true;
        } else if (rDist <= 0.18) {
          d.roamWpIdx++;
          if (d.roamWpIdx >= d.roamWaypoints.length) {
            d.roamWaypoints.length = 0;
            d.roamWpIdx = 0;
            d.roamStuckTime = 0;
            d.roamX = d.root.position.x;
            d.roamZ = d.root.position.z;
            d.roamFaceYaw = Math.atan2(-d.roamX, -d.roamZ + 2.5) + (Math.random() - 0.5) * 1.1;
            d.roamPauseAct = (d.roamPauseAct + 1 + Math.floor(Math.random() * 2)) % 6;
            d.roamWaitUntil = t + 2.6 + Math.random() * 2.4;
          }
        } else {
          const walkSpeed = d.roamSpeed * 0.9;
          const step = Math.min(rDist, walkSpeed * dt);
          posX = d.root.position.x + (rdx / rDist) * step;
          posZ = d.root.position.z + (rdz / rDist) * step;
          d.roamX = posX;
          d.roamZ = posZ;
          rootRotY = Math.atan2(rdx, rdz);
          d.roamFaceYaw = rootRotY;
          const stride = t * (6.2 + walkSpeed * 1.8) + d.index * 1.3;
          yOff = Math.abs(Math.sin(stride)) * 0.085;
          bodyX = 0.06;
          bodyZ = Math.sin(stride) * 0.075;
          lArmX = Math.sin(stride) * 0.38;
          rArmX = -Math.sin(stride) * 0.38;
          headY = Math.sin(t * 1.2 + d.index) * 0.16;
          roamDirectMove = true;
          moveDamp = 8.0;
        }
      } else if (t < d.roamWaitUntil) {
        // Perform a diverse playful activity right where the dwarf stopped across the clearing or board!
        const lt = t + d.index * 1.37;
        switch (d.roamPauseAct) {
          case 0: // Joyful hop & two-handed wave
            yOff = Math.abs(Math.sin(lt * 5.6)) * 0.14;
            lArmX = -2.1 + Math.sin(lt * 8.0) * 0.25;
            rArmX = -2.1 - Math.sin(lt * 8.0) * 0.25;
            lArmZ = -0.35;
            rArmZ = 0.35;
            bodyZ = Math.sin(lt * 2.8) * 0.09;
            break;
          case 1: // Wide shoulder stretch & scenic look-around
            bodyX = -0.14;
            headY = Math.sin(lt * 1.9) * 0.48;
            headX = -0.18;
            lArmX = -1.25;
            rArmX = -1.25;
            lArmZ = -0.82 + Math.sin(lt * 2.4) * 0.12;
            rArmZ = 0.82 - Math.sin(lt * 2.4) * 0.12;
            break;
          case 2: // Curious crouching inspection of board wood / grass
            bodyX = 0.38 + Math.sin(lt * 4.0) * 0.06;
            headX = 0.34;
            headY = Math.sin(lt * 2.6) * 0.32;
            rArmX = -1.15 + Math.sin(lt * 4.8) * 0.32;
            lArmX = -0.58;
            yOff = -0.04;
            break;
          case 3: // Cheerful twirl & chuckle sway
            rootRotY = d.roamFaceYaw + Math.sin(lt * 1.8) * 1.25;
            yOff = Math.abs(Math.sin(lt * 4.5)) * 0.08;
            bodyZ = Math.sin(lt * 4.2) * 0.14;
            lArmZ = -0.55;
            rArmZ = 0.55;
            break;
          case 4: // Brisk knee-lift march in place
            yOff = Math.abs(Math.sin(lt * 7.8)) * 0.13;
            bodyZ = Math.sin(lt * 7.8) * 0.08;
            lArmX = Math.sin(lt * 7.8) * 0.72;
            rArmX = -Math.sin(lt * 7.8) * 0.72;
            headY = Math.sin(lt * 1.7) * 0.22;
            break;
          default: // Shy peek-a-boo / grinning bob
            bodyZ = Math.sin(lt * 2.5) * 0.12;
            headZ = Math.cos(lt * 2.5) * 0.18;
            headY = Math.sin(lt * 2.1) * 0.35;
            lArmX = -0.65;
            rArmX = -0.65;
            lArmZ = 0.28;
            rArmZ = -0.28;
            yOff = Math.abs(Math.sin(lt * 2.5)) * 0.05;
            break;
        }
      } else {
        const nextPick = pickDiverseSpot(null);
        d.roamTargetX = nextPick.x;
        d.roamTargetZ = nextPick.z;
        d.roamSector = nextPick.sector;
        d.roamWaypoints.length = 0;
        d.roamWaypoints.push({ x: nextPick.x, z: nextPick.z });
        d.roamWpIdx = 0;
        d.roamLastCheckX = d.root.position.x;
        d.roamLastCheckZ = d.root.position.z;
        d.roamStuckTime = 0;
        d.roamActive = true;
      }
    }

    // Post-match independent multi-station activities (each dwarf cycles across 4 distinct positions & movements!)
    if (
      !fleeSpot &&
      d.postMatchActive &&
      this.gameEndState !== 'none' &&
      d.idleAct === 'signature' &&
      d.reactionKind === 'none'
    ) {
      type PostStation = { x: number; z: number; rotY: number; dur: number; act: number };
      const itineraries: Record<DwarfId, readonly PostStation[]> = {
        // Each dwarf has his own dedicated, non-overlapping territory (clear of Snow White & the wooden rocking chair)
        // Doc sits comfortably in the wooden rocking chair at (-5.18, -4.25) puffing his pipe
        doc: [
          { x: -5.18, z: -4.25, rotY: 0.72, dur: 8.5, act: 0 },
          { x: -5.18, z: -4.25, rotY: 0.72, dur: 7.5, act: 1 },
          { x: -5.18, z: -4.25, rotY: 0.72, dur: 8.0, act: 2 },
          { x: -5.18, z: -4.25, rotY: 0.72, dur: 7.5, act: 3 },
        ],
        // Far-west quarry corner (north-west of Doc's rocking chair)
        grumpy: [
          { x: -6.25, z: -7.05, rotY: 0.95, dur: 8.0, act: 0 },  // pickaxe chopping
          { x: -6.15, z: -5.75, rotY: 1.15, dur: 7.0, act: 1 },  // arms-crossed grumble
          { x: -5.20, z: -6.95, rotY: 0.45, dur: 8.5, act: 2 },  // shoulder stretch patrol
          { x: -5.15, z: -5.90, rotY: 0.68, dur: 7.5, act: 3 },  // heave-ho boulder shove
        ],
        // North-west meadow nook
        bashful: [
          { x: -3.65, z: -7.15, rotY: 0.42, dur: 8.0, act: 0 },  // shy peek-a-boo
          { x: -3.55, z: -5.40, rotY: 0.18, dur: 8.5, act: 1 },  // tending blooms
          { x: -3.75, z: -6.25, rotY: 0.55, dur: 7.5, act: 2 },  // tiptoe flower sniff
          { x: -2.95, z: -7.05, rotY: 0.25, dur: 7.5, act: 3 },  // gentle meadow wave
        ],
        // Center-west playful zone (comfortably clear of Snow White's stroll area)
        dopey: [
          { x: -1.75, z: -7.10, rotY: 0.32, dur: 7.0, act: 0 },  // ground poke + surprise hop
          { x: -1.75, z: -5.35, rotY: 0.08, dur: 7.5, act: 1 },  // silly windmill arms & frog-hop
          { x: -1.95, z: -6.25, rotY: 0.48, dur: 7.5, act: 2 },  // playful tiptoe bounce
          { x: -1.25, z: -7.25, rotY: -0.15, dur: 8.0, act: 3 }, // dizzy twirl & wobble
        ],
        // Center-east sunlit clearing
        happy: [
          { x: 1.95, z: -5.40, rotY: -0.15, dur: 7.5, act: 0 },  // joyful jig & arm pumps
          { x: 2.35, z: -7.15, rotY: -0.25, dur: 8.0, act: 1 },  // full-circle spin & bow
          { x: 2.65, z: -5.85, rotY: -0.45, dur: 7.0, act: 2 },  // skipping claps
          { x: 1.95, z: -6.60, rotY: 0.12, dur: 8.0, act: 3 },   // chatty laugh & wave
        ],
        // North-east quiet corner
        sleepy: [
          { x: 4.15, z: -7.15, rotY: -0.48, dur: 9.0, act: 0 },  // standing snooze + jerk awake
          { x: 4.25, z: -5.45, rotY: -0.22, dur: 7.5, act: 1 },  // giant stretch & yawn
          { x: 4.70, z: -6.30, rotY: -0.78, dur: 8.5, act: 2 },  // lazy head-bob sway
          { x: 3.95, z: -6.25, rotY: -0.15, dur: 8.0, act: 3 },  // half-asleep board lean
        ],
        // Far-east clearing & outer flank
        sneezy: [
          { x: 6.20, z: -7.05, rotY: -0.98, dur: 8.0, act: 0 },  // wide sweeping twist
          { x: 6.25, z: -5.55, rotY: -1.18, dur: 7.0, act: 1 },  // pre-sneeze windup & achoo
          { x: 5.85, z: -3.85, rotY: -1.48, dur: 7.5, act: 2 },  // dusting off tunic
          { x: 6.05, z: -2.25, rotY: -1.55, dur: 8.0, act: 3 },  // brisk knee-lift march
        ],
      };

      const stations = itineraries[d.id];
      const elapsedWork = Math.max(0, t - d.postMatchStart);
      let cycleLen = 0;
      for (let i = 0; i < stations.length; i++) cycleLen += stations[i].dur;
      let cursor = (elapsedWork + d.index * 1.4) % cycleLen;
      let station = stations[0];
      let localT = 0;
      for (let i = 0; i < stations.length; i++) {
        if (cursor < stations[i].dur) {
          station = stations[i];
          localT = cursor;
          break;
        }
        cursor -= stations[i].dur;
      }

      // Steer cleanly around the board corners if crossing between a side flank and the back clearing
      const curX = d.root.position.x;
      const curZ = d.root.position.z;
      let navX = station.x;
      let navZ = station.z;
      const curOnFlank = curZ > -4.85;
      const dstOnFlank = station.z > -4.85;
      if (curOnFlank !== dstOnFlank) {
        const cornerSign = (curOnFlank ? curX : station.x) < 0 ? -1 : 1;
        const cornerX = cornerSign * 5.85;
        const cornerZ = -5.15;
        if (Math.hypot(cornerX - curX, cornerZ - curZ) > 0.35) {
          navX = cornerX;
          navZ = cornerZ;
        }
      }

      const wdx = navX - curX;
      const wdz = navZ - curZ;
      const navDist = Math.hypot(wdx, wdz);
      const finalDist = Math.hypot(station.x - curX, station.z - curZ);
      snapTransform = false;

      if (finalDist > 0.24) {
        // Distinct per-dwarf travel gait (skip, march, plod, waddle)
        const baseSpeed =
          d.id === 'dopey' || d.id === 'happy'
            ? 1.05
            : d.id === 'sleepy'
              ? 0.72
              : 0.9;
        const step = Math.min(navDist, baseSpeed * dt);
        if (navDist > 0.01) {
          posX = curX + (wdx / navDist) * step;
          posZ = curZ + (wdz / navDist) * step;
          d.roamX = posX;
          d.roamZ = posZ;
          rootRotY = Math.atan2(wdx, wdz);
          d.roamFaceYaw = rootRotY;
        }
        roamDirectMove = true;
        moveDamp = 8.5;
        const gaitFreq =
          d.id === 'dopey' || d.id === 'happy'
            ? 8.4
            : d.id === 'sleepy'
              ? 5.8
              : 7.2;
        const walkPhase = t * gaitFreq + d.index * 1.3;
        const bounceAmp = d.id === 'happy' || d.id === 'dopey' ? 0.2 : d.id === 'sleepy' ? 0.07 : 0.13;
        yOff = Math.abs(Math.sin(walkPhase)) * bounceAmp;
        bodyZ = Math.sin(walkPhase) * (d.id === 'sleepy' ? 0.14 : 0.1);
        bodyX = d.id === 'dopey' ? 0.16 : 0.08;
        lArmX = Math.sin(walkPhase) * (d.id === 'happy' ? 0.85 : 0.56);
        rArmX = -Math.sin(walkPhase) * (d.id === 'happy' ? 0.85 : 0.56);
        lArmZ = d.id === 'happy' ? -0.32 : -0.14;
        rArmZ = d.id === 'happy' ? 0.32 : 0.14;
        headY = Math.sin(t * 2.4 + d.index) * 0.24;
      } else {
        posX = station.x;
        posZ = station.z;
        d.roamX = posX;
        d.roamZ = posZ;
        rootRotY = station.rotY;
        d.roamFaceYaw = rootRotY;
        moveDamp = 6.0;
        const act = station.act;
        // 28 distinct personality-matched post-match movements across the 7 dwarfs
        switch (d.id) {
          case 'doc':
            if (act === 0) {
              // Studying notes & adjusting spectacles
              bodyX = 0.12;
              headX = 0.3 + Math.sin(t * 1.6) * 0.08;
              headY = Math.sin(t * 1.0) * 0.32;
              rArmX = -1.18 + Math.sin(t * 2.4) * 0.12;
              lArmX = -0.82;
            } else if (act === 1) {
              // Shading eyes & scanning the sunlit canopy
              bodyX = -0.06;
              headX = -0.16;
              headY = Math.sin(t * 1.15) * 0.55;
              rArmX = -1.85;
              rArmZ = 0.32;
              lArmX = -0.35;
            } else if (act === 2) {
              // Leaning over board analyzing the finished match
              bodyX = 0.3;
              headX = 0.24;
              headY = Math.sin(t * 1.4) * 0.38;
              rArmX = -1.25 + Math.sin(t * 3.2) * 0.14;
              lArmX = -0.5;
            } else {
              // Low botanical inspection of moss & pebbles
              bodyX = 0.42;
              yOff = -0.06 + Math.sin(t * 2.0) * 0.03;
              headX = 0.34;
              lArmX = -1.08 + Math.sin(t * 2.8) * 0.15;
              rArmX = -0.92 - Math.sin(t * 2.8) * 0.15;
            }
            break;
          case 'grumpy':
            if (act === 0) {
              // Energetic pickaxe swings
              const swing = Math.sin(t * 5.2);
              bodyX = 0.18 + Math.max(0, swing) * 0.26;
              rArmX = -1.7 + swing * 0.98;
              lArmX = -0.98 + swing * 0.42;
              headX = 0.2 + Math.max(0, swing) * 0.14;
              yOff = Math.abs(Math.sin(t * 5.2)) * 0.06;
            } else if (act === 1) {
              // Grumbling stomp & shaking fist
              const stomp = Math.sin(t * 6.5);
              yOff = Math.abs(stomp) * 0.08;
              headY = Math.sin(t * 5.0) * 0.34;
              lArmX = -0.78;
              lArmZ = 0.42;
              rArmX = -1.75 + Math.sin(t * 7.5) * 0.25;
              rArmZ = -0.18;
            } else if (act === 2) {
              // Wide shoulder stretch & side torso bend
              bodyZ = Math.sin(t * 1.8) * 0.22;
              headX = -0.14;
              lArmX = -1.25;
              rArmX = -1.25;
              lArmZ = -0.72;
              rArmZ = 0.72;
            } else {
              // Heave-ho boulder shove
              const push = (Math.sin(t * 3.8) + 1) * 0.5;
              bodyX = 0.28 + push * 0.22;
              lArmX = -1.35 - push * 0.32;
              rArmX = -1.35 - push * 0.32;
              headX = 0.12;
            }
            break;
          case 'happy':
            if (act === 0) {
              // Joyful bouncy jig
              yOff = Math.abs(Math.sin(t * 6.0)) * 0.16;
              bodyZ = Math.sin(t * 3.0) * 0.14;
              headY = Math.sin(t * 2.4) * 0.32;
              lArmX = -1.35 + Math.sin(t * 6.0) * 0.45;
              rArmX = -1.35 - Math.sin(t * 6.0) * 0.45;
              lArmZ = -0.35;
              rArmZ = 0.35;
            } else if (act === 1) {
              // Cheerful spin & sweeping courtly bow
              if (localT < 3.6) {
                rootRotY = station.rotY + localT * Math.PI * 1.35;
                yOff = Math.abs(Math.sin(t * 7.2)) * 0.12;
                lArmZ = -0.82;
                rArmZ = 0.82;
                lArmX = -0.5;
                rArmX = -0.5;
              } else {
                const bow = Math.sin(Math.min(1, (localT - 3.6) / 2.2) * Math.PI);
                bodyX = 0.55 * bow;
                headX = 0.2 * bow;
                rArmX = -1.05 * bow;
                rArmZ = 0.55 * bow;
                lArmZ = -0.5 * bow;
              }
            } else if (act === 2) {
              // Double-time clapping hops
              const clap = Math.sin(t * 11.0);
              yOff = Math.abs(Math.sin(t * 5.5)) * 0.14;
              lArmX = -1.15;
              rArmX = -1.15;
              lArmZ = 0.18 + clap * 0.22;
              rArmZ = -0.18 - clap * 0.22;
            } else {
              // Belly-laugh leaning back & friendly wave
              bodyX = -0.14 + Math.sin(t * 8.5) * 0.06;
              yOff = Math.abs(Math.sin(t * 8.5)) * 0.04;
              rArmX = -1.85;
              rArmZ = -0.35 + Math.sin(t * 7.2) * 0.28;
              lArmX = -0.55;
              lArmZ = 0.35;
            }
            break;
          case 'bashful':
            if (act === 0) {
              // Shy peek-a-boo behind raised hands
              const peek = Math.sin(t * 1.9);
              bodyX = 0.12;
              headY = peek * 0.48;
              lArmX = -1.45;
              rArmX = -1.45;
              lArmZ = 0.35 - Math.max(0, peek) * 0.22;
              rArmZ = -0.35 + Math.max(0, -peek) * 0.22;
            } else if (act === 1) {
              // Gently tending blooms near the basket
              bodyX = 0.34;
              yOff = -0.04 + Math.sin(t * 2.1) * 0.03;
              headX = 0.28;
              lArmX = -1.05 + Math.sin(t * 3.0) * 0.18;
              rArmX = -0.95 - Math.sin(t * 3.0) * 0.18;
            } else if (act === 2) {
              // Tiptoe sway sniffing wildflower
              const sway = Math.sin(t * 2.2);
              bodyZ = sway * 0.11;
              yOff = Math.abs(sway) * 0.06;
              lArmX = -1.55;
              lArmZ = 0.22;
              headX = 0.22 + Math.sin(t * 3.4) * 0.06;
            } else {
              // Gentle low shy wave to the woods
              bodyX = 0.08;
              headZ = 0.14;
              rArmX = -0.92;
              rArmZ = -0.25 + Math.sin(t * 4.6) * 0.22;
              lArmX = -0.35;
              lArmZ = 0.28;
            }
            break;
          case 'sleepy':
            if (act === 0) {
              // Nodding off deeply with comical startle-jerk awake!
              const cycle = localT % 4.5;
              if (cycle < 3.6) {
                const slump = cycle / 3.6;
                bodyX = 0.12 + slump * 0.28;
                headX = 0.22 + slump * 0.34;
                headZ = Math.sin(t * 1.1) * 0.18;
              } else {
                bodyX = -0.1;
                headX = -0.22;
                yOff = Math.sin(((cycle - 3.6) / 0.9) * Math.PI) * 0.12;
                lArmZ = -0.45;
                rArmZ = 0.45;
              }
            } else if (act === 1) {
              // Giant luxurious overhead stretch & yawn
              const stretch = Math.sin(Math.min(1, localT / 3.8) * Math.PI);
              bodyX = -0.24 * stretch;
              headX = -0.28 * stretch;
              lArmX = -2.45 * stretch;
              rArmX = -2.45 * stretch;
              lArmZ = -0.3 * stretch;
              rArmZ = 0.3 * stretch;
            } else if (act === 2) {
              // Lazy figure-8 standing sway
              bodyZ = Math.sin(t * 1.2) * 0.16;
              headZ = Math.sin(t * 1.2 + 0.6) * 0.2;
              headX = 0.26;
              lArmX = -0.18;
              rArmX = -0.18;
            } else {
              // Half-asleep sagging lean forward
              bodyX = 0.26;
              yOff = -0.05 + Math.sin(t * 1.4) * 0.02;
              headX = 0.36;
              lArmX = -0.78;
              rArmX = -0.78;
            }
            break;
          case 'sneezy':
            if (act === 0) {
              // Wide rhythmic sweeping twist
              const sweep = Math.sin(t * 4.4);
              bodyZ = sweep * 0.16;
              bodyX = 0.18;
              rootRotY = station.rotY + sweep * 0.36;
              lArmX = -0.95;
              rArmX = -1.12;
              lArmZ = -0.18 + sweep * 0.26;
              rArmZ = 0.18 + sweep * 0.26;
            } else if (act === 1) {
              // Pre-sneeze windup -> explosive forward achoo hop!
              const cyc = localT % 3.5;
              if (cyc < 2.2) {
                const wind = cyc / 2.2;
                bodyX = -0.24 * wind;
                headX = -0.38 * wind;
                lArmX = -0.8 * wind;
                rArmX = -0.8 * wind;
              } else if (cyc < 2.75) {
                const boom = Math.sin(((cyc - 2.2) / 0.55) * Math.PI);
                bodyX = 0.48 * boom;
                headX = 0.52 * boom;
                yOff = 0.22 * boom;
                lArmZ = -0.6 * boom;
                rArmZ = 0.6 * boom;
              } else {
                headY = Math.sin(t * 14) * 0.14;
              }
            } else if (act === 2) {
              // Brisk dusting off chest & shoulders
              const brush = Math.sin(t * 9.5);
              lArmX = -0.95 + brush * 0.32;
              rArmX = -0.95 - brush * 0.32;
              lArmZ = 0.34;
              rArmZ = -0.34;
              bodyZ = brush * 0.05;
            } else {
              // Tidy knee-lift march in place
              const march = Math.sin(t * 8.2);
              yOff = Math.abs(march) * 0.14;
              bodyZ = march * 0.08;
              lArmX = march * 0.85;
              rArmX = -march * 0.85;
              headY = Math.sin(t * 2.0) * 0.2;
            }
            break;
          case 'dopey':
            if (act === 0) {
              // Curious ground poke + startled little hop back
              const cyc = localT % 3.4;
              if (cyc < 2.3) {
                const poke = Math.sin(t * 4.5);
                bodyX = 0.34 + poke * 0.1;
                headX = 0.3;
                headY = Math.sin(t * 2.8) * 0.42;
                rArmX = -1.15 + poke * 0.38;
                lArmX = -0.55 - poke * 0.25;
              } else {
                const hop = Math.sin(((cyc - 2.3) / 1.1) * Math.PI);
                yOff = hop * 0.28;
                bodyX = -0.18 * hop;
                lArmX = -1.85 * hop;
                rArmX = -1.85 * hop;
              }
            } else if (act === 1) {
              // Silly windmill arms & bouncy frog hops (bounded angles so transitions stay silky smooth)
              const wm = t * 7.8;
              yOff = Math.abs(Math.sin(wm * 0.8)) * 0.22;
              lArmX = -1.25 + Math.sin(wm) * 1.55;
              rArmX = -1.25 - Math.sin(wm) * 1.55;
              lArmZ = -0.42 + Math.cos(wm) * 0.32;
              rArmZ = 0.42 - Math.cos(wm) * 0.32;
              bodyZ = Math.sin(wm * 0.4) * 0.14;
            } else if (act === 2) {
              // Playful tiptoe peeking over back board rail
              yOff = Math.abs(Math.sin(t * 4.2)) * 0.2;
              bodyX = 0.22;
              headY = Math.sin(t * 3.1) * 0.46;
              lArmX = -1.3;
              rArmX = -1.3;
              lArmZ = -0.25;
              rArmZ = 0.25;
            } else {
              // Dizzy playful twirl then giggle wobble
              if (localT < 3.2) {
                rootRotY = station.rotY + localT * Math.PI * 2.2;
                lArmZ = -0.95;
                rArmZ = 0.95;
                lArmX = -0.3;
                rArmX = -0.3;
                yOff = Math.abs(Math.sin(t * 7.5)) * 0.08;
              } else {
                bodyZ = Math.sin(t * 4.2) * 0.24;
                headZ = Math.cos(t * 3.6) * 0.22;
                lArmX = -0.7;
                rArmX = -0.7;
              }
            }
            break;
        }
      }
    }

    // Special cozy off-match scene: Doc walks calmly to the wooden rocking chair, sits down, rocks & smokes his pipe
    // Works both after every match AND periodically while waiting before the first move!
    if (d.id === 'doc' && this.rockingChairBase && this.rockingChairPivot) {
      const canPreMatchChair =
        this.waitingForFirstMove &&
        this.gameEndState === 'none' &&
        !this.boardDanceActive &&
        !fleeSpot &&
        d.idleAct === 'signature' &&
        d.reactionKind === 'none' &&
        !this.forageDirector.isDwarfActive('doc') &&
        !this.gardenToolsDirector.isDwarfActive('doc');

      if (canPreMatchChair) {
        if (!this.docRockingActive && t >= this.docPreMatchChairNextAt) {
          this.docRockingActive = true;
          this.docPreMatchChairUntil = t + 22.0 + Math.random() * 8.0;
        } else if (this.docRockingActive && this.docRockingSeated && t >= this.docPreMatchChairUntil) {
          this.docRockingActive = false;
          this.docRockingSeated = false;
          this.docPreMatchChairNextAt = t + 26.0 + Math.random() * 14.0;
          if (this.docRockingToolHidden && d.toolGroup && !d.toolIsDown) {
            d.toolGroup.visible = true;
          }
          this.docRockingToolHidden = false;
          if (d.idleAct !== 'pipe') this.hideDocPipe();
          d.roamX = this.rockingChairX + Math.sin(this.rockingChairYaw) * 0.65;
          d.roamZ = this.rockingChairZ + Math.cos(this.rockingChairYaw) * 0.65;
          d.roamWaitUntil = t + 0.6;
        }
      } else if (this.gameEndState === 'none' && this.docRockingActive) {
        this.docRockingActive = false;
      }

      const wantChair =
        !fleeSpot &&
        !this.boardDanceActive &&
        ((d.postMatchActive && this.gameEndState !== 'none') ||
          (this.docRockingActive && this.waitingForFirstMove && this.gameEndState === 'none'));

      if (wantChair) {
        this.docRockingActive = true;
        const standFrontX = this.rockingChairX + Math.sin(this.rockingChairYaw) * 0.56;
        const standFrontZ = this.rockingChairZ + Math.cos(this.rockingChairYaw) * 0.56;
        const distChair = Math.hypot(standFrontX - d.root.position.x, standFrontZ - d.root.position.z);

        if (!this.docRockingSeated && distChair > 0.28) {
          // Walk cleanly around upper-left corner right up to the chair cushion at a calm natural pace
          let navX = standFrontX;
          let navZ = standFrontZ;
          if (d.root.position.x > -4.96 && d.root.position.z < -4.45) {
            navX = -5.28;
            navZ = -5.1;
          } else if (d.root.position.x > -4.96 && d.root.position.z >= -4.45 && d.root.position.z < -3.95) {
            navX = -5.62;
            navZ = -4.08;
          }
          const wdx = navX - d.root.position.x;
          const wdz = navZ - d.root.position.z;
          const navDist = Math.hypot(wdx, wdz) || 0.001;
          const step = Math.min(navDist, 0.88 * dt);
          posX = d.root.position.x + (wdx / navDist) * step;
          posZ = d.root.position.z + (wdz / navDist) * step;
          d.roamX = posX;
          d.roamZ = posZ;
          rootRotY = Math.atan2(wdx, wdz);
          roamDirectMove = true;
          moveDamp = 8.5;
          const walkPhase = t * 7.2;
          yOff = Math.abs(Math.sin(walkPhase)) * 0.085;
          bodyZ = Math.sin(walkPhase) * 0.07;
          bodyX = 0.06;
          lArmX = Math.sin(walkPhase) * 0.38;
          rArmX = -Math.sin(walkPhase) * 0.38;
          snapTransform = false;
        } else {
          this.docRockingSeated = true;
          if (d.toolGroup && !d.toolIsDown && d.toolGroup.visible) {
            d.toolGroup.visible = false;
            this.docRockingToolHidden = true;
          }
          // Smooth gentle rocking motion rolling the curved rockers flush on the grass
          const rockAngle = Math.sin(t * 2.05) * 0.16;
          this.docRockingAngle = THREE.MathUtils.damp(this.docRockingAngle, rockAngle, 8.0, dt);
          this.rockingChairPivot.rotation.x = this.docRockingAngle;
          this.rockingChairBase.updateMatrixWorld(true);
          this.rockingChairSeatAnchor.getWorldPosition(_pos);

          posX = _pos.x;
          posZ = _pos.z;
          d.roamX = posX;
          d.roamZ = posZ;
          yOff = _pos.y - d.homePos.y;
          rootRotY = this.rockingChairYaw;
          moveDamp = 18;
          snapTransform = true;

          // Rhythmic pipe puffing cycle: lift to mouth for lush puffs, lower gently to rest between puffs
          const puffPhase = (t % 4.6) / 4.6;
          const puffLift = puffPhase < 0.45
            ? Math.sin((puffPhase / 0.45) * Math.PI)
            : 0;
          const puffing = puffPhase < 0.46;

          bodyX = -0.14 + this.docRockingAngle * 0.92;
          bodyZ = Math.sin(t * 0.85) * 0.025;
          headX = 0.08 + puffLift * 0.06 - this.docRockingAngle * 0.25;
          headY = Math.sin(t * 0.55) * 0.16;
          lArmX = -0.92;
          lArmZ = 0.16;
          rArmX = THREE.MathUtils.lerp(-0.98, -1.52, puffLift);
          rArmZ = THREE.MathUtils.lerp(-0.18, 0.26, puffLift);

          // Place Doc's briar pipe & glowing ember right between his lips & resting hand
          if (this.pipeGroup) {
            d.root.position.set(posX, d.homePos.y + yOff, posZ);
            d.root.rotation.y = rootRotY;
            d.body.rotation.x = bodyX;
            d.root.updateMatrixWorld(true);
            this.pipeGroup.visible = true;
            d.body.localToWorld(_mouthWorld.set(-0.04, d.head.position.y + 0.075, 0.23));
            d.body.localToWorld(_handWorld.set(0.14, d.head.position.y - 0.16, 0.34));
            this.pipeGroup.position.lerpVectors(_handWorld, _mouthWorld, puffLift);
            this.pipeGroup.rotation.set(this.docRockingAngle * 0.45, rootRotY - 0.22, 0);
            if (this.pipeFlameMesh) this.pipeFlameMesh.visible = false;
            if (this.pipeEmberMat) {
              this.pipeEmberMat.emissiveIntensity = puffing
                ? 1.55 + Math.sin(t * 14.0) * 0.22
                : 0.65 + Math.sin(t * 4.5) * 0.1;
            }
          }
        }
      } else if (this.docRockingSeated) {
        // Hop off chair cleanly if startled by giant boot or match resumes
        this.docRockingSeated = false;
        if (this.docRockingToolHidden && d.toolGroup && !d.toolIsDown) {
          d.toolGroup.visible = true;
        }
        this.docRockingToolHidden = false;
        if (d.idleAct !== 'pipe') this.hideDocPipe();
      }
    }

    if (fleeSpot) {
      const fdx = fleeSpot.x - d.root.position.x;
      const fdz = fleeSpot.z - d.root.position.z;
      posX = fleeSpot.x;
      posZ = fleeSpot.z;
      if (Math.hypot(fdx, fdz) > 0.16) {
        rootRotY = Math.atan2(fdx, fdz);
      }
      yOff = Math.abs(Math.sin(t * 16.5 + d.root.id)) * 0.24;
      bodyX = 0.24;
      bodyZ = Math.sin(t * 16.5 + d.root.id) * 0.14;
      lArmX = -2.25 + Math.sin(t * 18.0) * 0.35;
      rArmX = -2.25 - Math.sin(t * 18.0) * 0.35;
      lArmZ = -0.35;
      rArmZ = 0.35;
      snapTransform = false;
      moveDamp = 11.5;
    }

    if (snapTransform) {
      d.root.position.x = posX;
      d.root.position.z = posZ;
      d.root.rotation.y = rootRotY;
    } else if (roamDirectMove) {
      d.root.position.x = posX;
      d.root.position.z = posZ;
      d.root.rotation.y = THREE.MathUtils.damp(d.root.rotation.y, rootRotY, moveDamp, dt);
    } else {
      d.root.position.x = THREE.MathUtils.damp(d.root.position.x, posX, moveDamp, dt);
      d.root.position.z = THREE.MathUtils.damp(d.root.position.z, posZ, moveDamp, dt);
      d.root.rotation.y = THREE.MathUtils.damp(d.root.rotation.y, rootRotY, moveDamp, dt);
    }

    const baseSurfaceY =
      this.waitingForFirstMove &&
      this.gameEndState === 'none' &&
      !this.boardDanceActive &&
      d.idleAct !== 'pee' &&
      d.idleAct !== 'tea' &&
      d.idleAct !== 'sweep' &&
      d.idleAct !== 'picktool' &&
      d.idleAct !== 'settool' &&
      d.idleAct !== 'pickaxe-strike' &&
      d.idleAct !== 'read' &&
      d.idleAct !== 'pipe'
        ? this.getRoamSurfaceY(d.root.position.x, d.root.position.z, d.homePos.y)
        : d.homePos.y;
    d.root.position.y = THREE.MathUtils.damp(d.root.position.y, baseSurfaceY + yOff, 12, dt);
    d.body.rotation.x = THREE.MathUtils.damp(d.body.rotation.x, bodyX, 9, dt);
    d.body.rotation.z = THREE.MathUtils.damp(d.body.rotation.z, bodyZ, 9, dt);
    d.head.rotation.x = THREE.MathUtils.damp(d.head.rotation.x, headX, 9, dt);
    d.head.rotation.y = THREE.MathUtils.damp(d.head.rotation.y, headY, 9, dt);
    d.head.rotation.z = THREE.MathUtils.damp(d.head.rotation.z, headZ, 9, dt);
    d.leftArm.rotation.x = THREE.MathUtils.damp(d.leftArm.rotation.x, lArmX, 10, dt);
    d.rightArm.rotation.x = THREE.MathUtils.damp(d.rightArm.rotation.x, rArmX, 10, dt);
    d.leftArm.rotation.z = THREE.MathUtils.damp(d.leftArm.rotation.z, lArmZ, 10, dt);
    d.rightArm.rotation.z = THREE.MathUtils.damp(d.rightArm.rotation.z, rArmZ, 10, dt);

    // Zero-lag world-space placement of the porcelain tea cup: back drinking rim kisses exact per-dwarf mouth!
    if (d.idleAct === 'tea' && d.teaCup.visible) {
      d.root.updateMatrixWorld(true);
      const putDur = d.teaPutToolAtStart ? 2.4 : 0;
      const cottageExtra = d.teaUseCottage && this.cottageController ? 3.2 : 0;
      const s = t - d.idleActStart - putDur - cottageExtra;
      // Resting spot on board edge next to the dwarf's tool (or floor in front-right for Happy who has no tool)
      if (d.teaPickToolAtEnd) {
        _groundCupWorld.copy(d.teaCupEdgePos);
      } else {
        _groundCupWorld.set(d.homePos.x + 0.34, 0.058, d.homePos.z + 0.38);
      }

      const getCupCenterAtMouth = (tiltX: number) => {
        d.head.localToWorld(_mouthWorld.copy(DWARF_MOUTH_LOCAL[d.id]));
        _cupDrinkQuat.setFromEuler(_cupDrinkEuler.set(tiltX, d.root.rotation.y, 0));
        _cupLipWorldOffset.copy(_cupLipLocal).applyQuaternion(_cupDrinkQuat);
        return _cupCenterDrink.copy(_mouthWorld).sub(_cupLipWorldOffset);
      };

      if (s < 5.8) {
        d.rightArm.localToWorld(_handWorld.set(0.068, -0.24, 0.11));
        d.teaCup.position.copy(_handWorld);
        d.teaCup.rotation.set(0, d.root.rotation.y, 0);
      } else if (s < 6.5) {
        const k = (s - 5.8) / 0.7;
        const ease = k * k * (3 - 2 * k);
        const tilt = -0.44 * ease;
        d.rightArm.localToWorld(_handWorld.set(0.068, -0.24, 0.11));
        d.teaCup.position.lerpVectors(_handWorld, getCupCenterAtMouth(tilt), ease);
        d.teaCup.rotation.set(tilt, d.root.rotation.y, 0);
      } else if (s < 8.5) {
        const sipWave = Math.sin(((s - 6.5) / 2.0) * Math.PI);
        const tilt = -0.44 - sipWave * 0.14;
        d.teaCup.position.copy(getCupCenterAtMouth(tilt));
        d.teaCup.rotation.set(tilt, d.root.rotation.y, 0);
      } else if (s < (d.teaPickToolAtEnd ? 9.5 : 9.35)) {
        const dur = d.teaPickToolAtEnd ? 1.0 : 0.85;
        const k = (s - 8.5) / dur;
        const ease = k * k * (3 - 2 * k);
        const tilt = THREE.MathUtils.lerp(-0.44, 0, ease);
        d.teaCup.position.lerpVectors(getCupCenterAtMouth(-0.44), _groundCupWorld, ease);
        d.teaCup.rotation.set(tilt, d.root.rotation.y, 0);
      } else {
        d.teaCup.position.copy(_groundCupWorld);
        d.teaCup.rotation.set(0, d.root.rotation.y, 0);
      }
    }

    // Zero-lag world-space placement of the porcelain tea cup during a cheerful pocket toast
    if (d.idleAct === 'cup-toast' && d.teaCup.visible) {
      d.root.updateMatrixWorld(true);
      const uToast = (t - d.idleActStart) / Math.max(0.001, d.idleActDuration);
      d.rightArm.localToWorld(_handWorld.set(0.068, -0.24, 0.11));
      if (uToast < 0.46 || uToast >= 0.78) {
        d.teaCup.position.copy(_handWorld);
        d.teaCup.rotation.set(0, d.root.rotation.y, 0);
      } else {
        const sipU = (uToast - 0.46) / 0.32;
        const sipWave = Math.sin(sipU * Math.PI);
        const tilt = -0.44 * sipWave;
        d.head.localToWorld(_mouthWorld.copy(DWARF_MOUTH_LOCAL[d.id]));
        _cupDrinkQuat.setFromEuler(_cupDrinkEuler.set(tilt, d.root.rotation.y, 0));
        _cupLipWorldOffset.copy(_cupLipLocal).applyQuaternion(_cupDrinkQuat);
        _cupCenterDrink.copy(_mouthWorld).sub(_cupLipWorldOffset);
        d.teaCup.position.lerpVectors(_handWorld, _cupCenterDrink, sipWave);
        d.teaCup.rotation.set(tilt, d.root.rotation.y, 0);
      }
    }

    // Zero-lag world-space grip: locks the hat brim squarely inside the dwarf's left palm!
    if ((d.idleAct === 'scratch' || d.idleAct === 'hat-tip') && d.hat) {
      d.root.updateMatrixWorld(true);
      const uScratch = (t - d.idleActStart) / Math.max(0.001, d.idleActDuration);

      d.leftArm.localToWorld(_handWorld.copy(d.leftHandLocal));
      d.leftArm.getWorldQuaternion(_armWorldQuat);
      _hatHeldQuat.copy(_armWorldQuat).multiply(_hatGripLocalQuat);

      // Offset so the hat's right brim edge rests directly inside the left hand sphere
      _hatGripOffset.set(-0.19, 0.01, 0.0).applyQuaternion(_hatHeldQuat);
      _hatHeldWorldPos.copy(_handWorld).add(_hatGripOffset);

      let gripWeight = 0;
      if (uScratch >= 0.14 && uScratch < 0.24) {
        const k = (uScratch - 0.14) / 0.1;
        gripWeight = k * k * (3 - 2 * k);
      } else if (uScratch >= 0.24 && uScratch < 0.78) {
        gripWeight = 1;
      } else if (uScratch >= 0.78 && uScratch < 0.88) {
        const k = 1 - (uScratch - 0.78) / 0.1;
        gripWeight = k * k * (3 - 2 * k);
      }

      if (gripWeight > 0) {
        d.head.worldToLocal(_hatTargetLocalPos.copy(_hatHeldWorldPos));
        d.head.getWorldQuaternion(_headWorldQuat).invert();
        _hatTargetLocalQuat.copy(_headWorldQuat).multiply(_hatHeldQuat);
        _hatHomeQuat.setFromEuler(d.hatHomeRot);
        d.hat.position.lerpVectors(d.hatHomePos, _hatTargetLocalPos, gripWeight);
        d.hat.quaternion.slerpQuaternions(_hatHomeQuat, _hatTargetLocalQuat, gripWeight);
      } else {
        d.hat.position.copy(d.hatHomePos);
        d.hat.rotation.copy(d.hatHomeRot);
      }
    }

    // Zero-lag world-space placement of Doc's briar pipe, ember glow & matchstick flame
    if (d.idleAct === 'pipe' && d.id === 'doc' && this.pipeGroup) {
      d.root.updateMatrixWorld(true);
      const putDur = d.pipePutToolAtStart ? 2.4 : 0;
      const s = t - d.idleActStart - putDur;

      if (s < 0) {
        this.pipeGroup.visible = false;
        if (this.pipeFlameMesh) this.pipeFlameMesh.visible = false;
        if (this.pipeEmberMat) this.pipeEmberMat.emissiveIntensity = 0;
      } else {
        this.pipeGroup.visible = true;
        d.body.localToWorld(_mouthWorld.set(-0.04, d.head.position.y + 0.075, 0.23));

        if (s < 0.9) {
          const k = s / 0.9;
          const ease = k * k * (3 - 2 * k);
          d.leftArm.localToWorld(_handWorld.copy(d.leftHandLocal));
          this.pipeGroup.position.lerpVectors(_handWorld, _mouthWorld, ease);
          this.pipeGroup.rotation.set(0, d.root.rotation.y - 0.22, 0);
          if (this.pipeFlameMesh) this.pipeFlameMesh.visible = false;
          if (this.pipeEmberMat) this.pipeEmberMat.emissiveIntensity = 0;
        } else if (s < 2.25) {
          this.pipeGroup.position.copy(_mouthWorld);
          this.pipeGroup.rotation.set(0, d.root.rotation.y - 0.22, 0);
          const lit = s >= 1.2;
          if (this.pipeFlameMesh) {
            this.pipeFlameMesh.visible = lit && s < 2.15;
            const flicker = 0.85 + Math.sin(t * 36) * 0.22;
            this.pipeFlameMesh.scale.set(1, flicker, 1);
          }
          if (this.pipeEmberMat) {
            this.pipeEmberMat.emissiveIntensity = lit ? 1.8 : 0;
          }
          if (!this.pipeSparkDone && s >= 1.35) {
            this.pipeSparkDone = true;
            this.pipeGroup.localToWorld(_pipeBowlWorld.set(0, 0.068, 0.185));
            this.spawnPipeFireSparks(_pipeBowlWorld);
          }
        } else if (s < 9.2) {
          this.pipeGroup.position.copy(_mouthWorld);
          this.pipeGroup.rotation.set(0, d.root.rotation.y - 0.22, 0);
          if (this.pipeFlameMesh) this.pipeFlameMesh.visible = false;
          if (this.pipeEmberMat) {
            const puffCycle = ((s - 2.25) / 2.2) % 1;
            const inhale = puffCycle < 0.4 ? Math.sin((puffCycle / 0.4) * Math.PI) : 0;
            this.pipeEmberMat.emissiveIntensity = 0.65 + inhale * 1.6;
          }
        } else if (s < 10.2) {
          const k = Math.min(1, (s - 9.2) / 1.0);
          const ease = k * k * (3 - 2 * k);
          this.pipeGroup.position.lerpVectors(_mouthWorld, this.pipeEdgePos, ease);
          this.pipeGroup.rotation.set(
            0,
            THREE.MathUtils.lerp(d.root.rotation.y - 0.22, Math.PI * 0.5 - 0.18, ease),
            0
          );
          if (this.pipeFlameMesh) this.pipeFlameMesh.visible = false;
          if (this.pipeEmberMat) this.pipeEmberMat.emissiveIntensity = THREE.MathUtils.lerp(0.65, 0.24, ease);
          if (s >= 10.12) {
            this.placeDocPipeOnBoardEdge(this.pipeEdgePos.x);
          }
        } else {
          // Rest flush on the board edge with a faint dying ember curl while Doc picks up his lantern
          this.placeDocPipeOnBoardEdge(this.pipeEdgePos.x);
          if (this.pipeFlameMesh) this.pipeFlameMesh.visible = false;
          if (this.pipeEmberMat) {
            const cool = Math.min(1, (s - 10.2) / 2.8);
            this.pipeEmberMat.emissiveIntensity = Math.max(0, 0.24 * (1 - cool));
          }
        }
      }
    }

    // World-space clapping IK so both hands physically touch on every clap beat (plus Happy's whistling pose!)
    if (d.reactionKind === 'applaud' && !this.boardDanceActive) {
      const clapElapsed = Math.max(0, t - this.applauseStartTime);
      const isWhistling =
        this.gameEndState === 'lose' &&
        d.id === 'happy' &&
        ((clapElapsed >= 1.0 && clapElapsed <= 2.02) ||
          (clapElapsed >= 3.7 && clapElapsed <= 4.72));
      d.root.updateMatrixWorld(true);
      _dRightHandLocalFallback.set(-d.leftHandLocal.x, d.leftHandLocal.y, d.leftHandLocal.z);
      if (isWhistling) {
        // Happy raises his right fingers right to his puckered lips to blow a cheering whistle
        d.head.localToWorld(_clasp2.set(0.035, 0.015, 0.24));
        this.aimArmToWorldPoint(d.rightArm, _clasp2, _dRightHandLocalFallback, 1);
        d.leftArm.scale.set(1, 1, 1);
      } else {
        const handR =
          typeof d.leftArm.userData.handRadius === 'number'
            ? d.leftArm.userData.handRadius
            : 0.062;
        const clapFreq = 19.5 + (d.index % 3) * 2.2;
        const clapPhase = d.index * 0.91;
        const rawWave = 0.5 + 0.5 * Math.sin(t * clapFreq + clapPhase);
        // Snappy impact curve so palms close rapidly, press/touch firmly together, and bounce open cleanly
        const clapClose = Math.min(1, Math.pow(rawWave, 0.65) * 1.06);
        const sep = THREE.MathUtils.lerp(handR + 0.145, handR * 0.86, clapClose);
        const meetY = d.leftArm.position.y - 0.065 + clapClose * 0.035;
        const meetZ = 0.315;
        _clasp1.set(-sep, meetY, meetZ);
        d.root.localToWorld(_clasp1);
        _clasp2.set(sep, meetY, meetZ);
        d.root.localToWorld(_clasp2);
        this.aimArmToWorldPoint(d.leftArm, _clasp1, d.leftHandLocal, 1);
        this.aimArmToWorldPoint(d.rightArm, _clasp2, _dRightHandLocalFallback, 1);
      }
    } else if (
      d.idleAct !== 'read' &&
      d.idleAct !== 'beard' &&
      !this.isDwarfInSocialScene(d)
    ) {
      d.leftArm.scale.set(1, 1, 1);
      d.rightArm.scale.set(1, 1, 1);
    }

    // Zero-lag world-space beard scratching (aims free hand strictly along outer beard surface — zero clipping)
    if (d.idleAct === 'beard' && d.id !== 'dopey') {
      const anchor = DWARF_BEARD_LOCAL[d.id];
      const armSide = DWARF_BEARD_ARM[d.id];
      if (anchor && armSide) {
        const uBeard = (t - d.idleActStart) / Math.max(0.001, d.idleActDuration);
        const reach =
          uBeard < 0.18
            ? uBeard / 0.18
            : uBeard > 0.82
              ? (1 - uBeard) / 0.18
              : 1;
        const ease = reach * reach * (3 - 2 * reach);
        const arm = armSide === 'left' ? d.leftArm : d.rightArm;
        if (armSide === 'left') {
          _beardHandLocal.copy(d.leftHandLocal);
        } else {
          _beardHandLocal.set(-d.leftHandLocal.x, d.leftHandLocal.y, d.leftHandLocal.z);
        }
        d.root.updateMatrixWorld(true);
        const scratchX = Math.sin(t * 9.5) * 0.036;
        const scratchY = Math.cos(t * 11.2) * 0.032;
        const outwardPush = 0.015 + Math.abs(scratchX) * 0.15;
        _beardTargetLocal.set(
          anchor.x + scratchX,
          anchor.y + scratchY,
          anchor.z + outwardPush
        );
        d.head.localToWorld(_beardTargetWorld.copy(_beardTargetLocal));
        this.aimArmToWorldPoint(arm, _beardTargetWorld, _beardHandLocal, ease);
      }
    }

    // Zero-lag two-handed outer-beard combing & tip twirl
    if (d.idleAct === 'beard-braid' && d.id !== 'dopey') {
      const anchor = DWARF_BEARD_LOCAL[d.id];
      if (anchor) {
        const uBraid = (t - d.idleActStart) / Math.max(0.001, d.idleActDuration);
        const reach =
          uBraid < 0.18
            ? uBraid / 0.18
            : uBraid > 0.82
              ? (1 - uBraid) / 0.18
              : 1;
        const ease = reach * reach * (3 - 2 * reach);
        d.root.updateMatrixWorld(true);
        const combY = Math.sin(t * 5.2) * 0.04;
        const twist = Math.cos(t * 6.8) * 0.025;
        _dRightHandLocalFallback.set(-d.leftHandLocal.x, d.leftHandLocal.y, d.leftHandLocal.z);
        _beardTargetLocal.set(anchor.x - 0.055 + twist, anchor.y + combY, anchor.z + 0.026);
        d.head.localToWorld(_beardTargetWorld.copy(_beardTargetLocal));
        this.aimArmToWorldPoint(d.leftArm, _beardTargetWorld, d.leftHandLocal, ease);
        _beardTargetLocal.set(anchor.x + 0.055 - twist, anchor.y - combY, anchor.z + 0.026);
        d.head.localToWorld(_beardTargetWorld.copy(_beardTargetLocal));
        this.aimArmToWorldPoint(d.rightArm, _beardTargetWorld, _dRightHandLocalFallback, ease);
      }
    }

    // Lock both hands cleanly onto the open leather book covers while carrying, reading & setting it down
    if (d.idleAct === 'read' && this.readingBookGroup && this.readingBookGroup.visible) {
      const elapsed = t - d.idleActStart;
      const pickEnd = this.bookPickedFromEdge ? 2.0 : 0.0;
      const sitEnd = pickEnd + 1.4;
      const putStart = Math.max(sitEnd + 1.0, d.idleActDuration - 3.6);
      const placeEnd = putStart + 2.5;
      let holdBlend = 1;
      if (this.bookPickedFromEdge && elapsed < 1.05) {
        holdBlend = 0;
      } else if (this.bookPickedFromEdge && elapsed < 1.35) {
        holdBlend = (elapsed - 1.05) / 0.3;
      } else if (!this.bookPickedFromEdge && elapsed < sitEnd) {
        holdBlend = Math.max(0, (elapsed - 0.45) / Math.max(0.001, sitEnd - 0.45));
      } else if (elapsed > placeEnd) {
        holdBlend = 0;
      } else if (elapsed > placeEnd - 0.35) {
        holdBlend = Math.max(0, (placeEnd - elapsed) / 0.35);
      }
      if (holdBlend > 0.01) {
        d.root.updateMatrixWorld(true);
        this.readingBookGroup.updateMatrixWorld(true);
        _clasp1.set(-0.205, 0.03, 0.02);
        this.readingBookGroup.localToWorld(_clasp1);
        _clasp2.set(0.205, 0.03, 0.02);
        this.readingBookGroup.localToWorld(_clasp2);
        _dRightHandLocalFallback.set(-d.leftHandLocal.x, d.leftHandLocal.y, d.leftHandLocal.z);
        this.aimArmToWorldPoint(d.leftArm, _clasp1, d.leftHandLocal, holdBlend);
        this.aimArmToWorldPoint(d.rightArm, _clasp2, _dRightHandLocalFallback, holdBlend);
      }
    }

    // Dynamic bristle-height locking & dust puffs while Sneezy intensively scrubs each spot (lifts cleanly when walking between spots)
    if (
      d.idleAct === 'sweep' &&
      d.id === 'sneezy' &&
      this.sneezyBroomGroup &&
      this.sneezyBroomBristles
    ) {
      const elapsed = t - d.idleActStart;
      if (elapsed >= 1.8 && elapsed < 22.2 && this.sweepScrubbingSpot) {
        d.root.updateMatrixWorld(true);
        const isRaking = this.gardenActive && this.gardenMode !== 'trunks';
        if (isRaking && this.sneezyRakeHeadTip) {
          this.sneezyRakeHeadTip.localToWorld(_broomTipWorld.set(0, 0, 0));
        } else {
          this.sneezyBroomBristles.localToWorld(_broomTipWorld.set(0, -0.14, 0));
        }
        // Raise broom bristles / rake tines cleanly above piece tops if the arc nears any placed piece
        let targetTipY = BOARD_SURFACE_Y + (isRaking ? 0.032 : 0.016);
        let nearPiece = false;
        for (let i = 0; i < this.occupiedNodes.length; i++) {
          const occ = this.occupiedNodes[i];
          if (Math.hypot(_broomTipWorld.x - occ.x, _broomTipWorld.z - occ.z) < 0.65) {
            targetTipY = BOARD_SURFACE_Y + 0.36;
            nearPiece = true;
            break;
          }
        }
        const deltaY = (targetTipY - _broomTipWorld.y) / 0.85;
        const desiredOffset = THREE.MathUtils.clamp(
          this.sneezyBroomGroup.position.y + deltaY,
          -0.28,
          0.2
        );
        this.sneezyBroomGroup.position.y = THREE.MathUtils.damp(
          this.sneezyBroomGroup.position.y,
          desiredOffset,
          14,
          dt
        );
        if (this.sweepStarted) {
          this.sweepMoteCooldown -= dt;
          if (this.sweepMoteCooldown <= 0) {
            this.sweepMoteCooldown = isRaking ? 0.12 : nearPiece ? 0.085 : 0.042;
            _broomTipWorld.y = Math.max(BOARD_SURFACE_Y + 0.03, _broomTipWorld.y);
            this.spawnDustMotes(_broomTipWorld, isRaking ? 2 : nearPiece ? 2 : 4, false);
          }
          if (!isRaking) {
            this.sweepDustCooldown -= dt;
            if (this.sweepDustCooldown <= 0) {
              this.sweepDustCooldown = nearPiece ? 0.36 : 0.2;
              _broomTipWorld.y = Math.max(BOARD_SURFACE_Y + 0.05, _broomTipWorld.y);
              this.spawnSteamWisp(_broomTipWorld, 'dust');
            }
          }
        }
      } else {
        const liftTarget = elapsed >= 1.8 && elapsed < 22.2 ? 0.06 : 0;
        this.sneezyBroomGroup.position.y = THREE.MathUtils.damp(
          this.sneezyBroomGroup.position.y,
          liftTarget,
          10,
          dt
        );
      }
    }
  }

  /**
   * Computes Snow White's lyric-synced 3/4 Forest Waltz choreography from the
   * exact timestamp inside Snow_White_Forest_Waltz_2f67d1d6.mp3 (~245.94s).
   */
  private evaluateSnowWhiteWaltz(
    songT: number,
    s: number
  ): {
    posX: number;
    posZ: number;
    posYOff: number;
    bodyX: number;
    bodyY: number;
    bodyZ: number;
    headX: number;
    headY: number;
    lArmX: number;
    lArmZ: number;
    rArmX: number;
    rArmZ: number;
  } {
    // 3/4 waltz pulse (~1.72 rad/s per measure feel)
    const beat = songT * 3.15;
    const sway = Math.sin(beat * 0.5);
    const pulse = Math.abs(Math.sin(beat));
    let posX = sway * 0.36;
    let posZ = Math.sin(beat) * 0.18;
    let posYOff = pulse * 0.10 * s;
    let bodyX = 0;
    let bodyY = sway * 0.42;
    let bodyZ = sway * 0.09 * s;
    let headX = -0.05 + Math.sin(beat * 0.5) * 0.04;
    let headY = Math.sin(beat * 0.45) * 0.22;
    let lArmX = -1.25 + Math.sin(beat * 0.5) * 0.22;
    let rArmX = -1.25 - Math.sin(beat * 0.5) * 0.22;
    let lArmZ = -0.58;
    let rArmZ = 0.58;

    const smoothWindow = (a: number, b: number, edge = 0.65) => {
      if (songT <= a || songT >= b) return 0;
      const uIn = Math.min(1, (songT - a) / edge);
      const uOut = Math.min(1, (b - songT) / edge);
      const u = Math.min(uIn, uOut);
      return u * u * (3 - 2 * u);
    };

    // Helper for the signature Chorus blocks (Chorus 1: 65.4-91.5s, Chorus 2: 171.9-200.0s)
    const applyChorus = (cStart: number, cEnd: number) => {
      const c = songT - cStart;
      if (songT < cStart || songT > cEnd) return false;
      if (c < 6.6) {
        // "Spin in the clearing, spin in the light / One for the morning and two for the night"
        const u = c / 6.6;
        posX = Math.sin(u * Math.PI * 2) * 0.34;
        posZ = Math.cos(u * Math.PI * 2) * 0.22 - 0.06;
        posYOff = (0.04 + pulse * 0.17) * s;
        bodyY = u * Math.PI * 4.0 * s;
        bodyZ = Math.sin(beat) * 0.12 * s;
        lArmX = -1.55 + Math.sin(beat) * 0.25;
        rArmX = -1.55 - Math.sin(beat) * 0.25;
        lArmZ = -0.78 + Math.sin(beat * 0.5) * 0.14;
        rArmZ = 0.78 - Math.sin(beat * 0.5) * 0.14;
        headX = -0.10;
        headY = Math.sin(u * Math.PI * 2) * 0.24;
      } else if (c < 13.1) {
        // "Step to the left, now a turn to the right / Dance in the clearing, dance in the light"
        const phase = c - 6.6;
        if (phase < 3.1) {
          // Unmistakable graceful step to the left (-X)
          const u = phase / 3.1;
          const ease = Math.sin(u * Math.PI);
          posX = -0.78 * ease;
          posZ = 0.12 * ease;
          posYOff = (0.03 + pulse * 0.12) * s;
          bodyY = -0.45 * ease * s;
          bodyZ = -0.14 * ease * s;
          lArmX = -1.18;
          lArmZ = -0.82 * ease - 0.35 * (1 - ease);
          rArmX = -1.38;
          rArmZ = 0.48;
          headY = -0.28 * ease;
        } else {
          // Now a graceful turn to the right (+X spin)
          const u = (phase - 3.1) / 3.4;
          const ease = Math.sin(u * Math.PI);
          posX = 0.72 * ease;
          posZ = -0.06 * ease;
          posYOff = (0.04 + pulse * 0.16) * s;
          bodyY = u * Math.PI * 2.0 * s;
          bodyZ = 0.13 * ease * s;
          lArmX = -1.48;
          lArmZ = -0.68;
          rArmX = -1.62;
          rArmZ = 0.84;
          headY = 0.30 * ease;
        }
      } else if (c < 19.8) {
        // "Spin in the clearing, spin in the light / Seven little partners, a beautiful sight"
        const u = (c - 13.1) / 6.7;
        posX = Math.sin(u * Math.PI * 2) * 0.46;
        posZ = Math.sin(u * Math.PI * 4) * 0.18;
        posYOff = (0.05 + pulse * 0.19) * s;
        bodyY = -u * Math.PI * 4.0 * s;
        bodyZ = Math.sin(beat) * 0.14 * s;
        lArmX = -1.72 + Math.sin(beat) * 0.32;
        rArmX = -1.72 - Math.sin(beat) * 0.32;
        lArmZ = -0.82;
        rArmZ = 0.82;
        headX = -0.11;
        headY = Math.sin(beat * 0.7) * 0.34;
      } else {
        // "Step to the left, now a turn to the right / Dance in the clearing"
        const phase = c - 19.8;
        const dur = Math.max(1, cEnd - (cStart + 19.8));
        const u = phase / dur;
        if (u < 0.45) {
          const e = Math.sin((u / 0.45) * Math.PI);
          posX = -0.68 * e;
          bodyY = -0.5 * e * s;
          bodyZ = -0.12 * e * s;
          lArmX = -1.35;
          rArmX = -1.15;
          lArmZ = -0.78;
          rArmZ = 0.56;
        } else {
          const e = (u - 0.45) / 0.55;
          posX = 0.55 * Math.sin(e * Math.PI);
          bodyY = e * Math.PI * 2.0 * s;
          bodyZ = 0.10 * Math.sin(e * Math.PI) * s;
          lArmX = -1.62;
          rArmX = -1.62;
          lArmZ = -0.76;
          rArmZ = 0.76;
        }
        posYOff = (0.04 + pulse * 0.15) * s;
      }
      return true;
    };

    if (applyChorus(65.4, 91.5) || applyChorus(171.9, 200.0)) {
      // Chorus choreography applied directly above
    } else if (songT < 25.0) {
      // Acoustic guitar & flute intro: gentle graceful sway inviting everyone in
      const introProgress = songT / 25.0;
      posX = Math.sin(songT * 0.9) * 0.32 * introProgress;
      posZ = Math.cos(songT * 0.6) * 0.16 * introProgress;
      posYOff = pulse * 0.06 * s;
      bodyY = Math.sin(songT * 0.95) * 0.48 * s;
      bodyZ = Math.sin(songT * 1.45) * 0.06 * s;
      lArmX = -0.82 - introProgress * 0.42;
      rArmX = -0.82 - introProgress * 0.42;
      lArmZ = -0.42 - Math.sin(songT * 1.1) * 0.16;
      rArmZ = 0.42 + Math.sin(songT * 1.1) * 0.16;
      headX = -0.04;
    } else if (songT < 51.5) {
      // Verse 1: "Steps light as a feather... canopy hides us... seven small shadows"
      posX = Math.sin(songT * 1.15) * 0.48;
      posZ = Math.sin(songT * 2.3) * 0.22;
      posYOff = pulse * 0.11 * s;
      bodyY = Math.sin(songT * 1.15) * 0.65 * s;
      bodyZ = Math.sin(songT * 2.3) * 0.08 * s;
      // Look gently upward at the green canopy (39-45s)
      const canopyW = smoothWindow(38.5, 45.2, 0.8);
      headX = -0.04 - 0.22 * canopyW;
      lArmX = -1.18 - 0.45 * canopyW + Math.sin(beat) * 0.18;
      rArmX = -1.18 - 0.45 * canopyW - Math.sin(beat) * 0.18;
      lArmZ = -0.58;
      rArmZ = 0.58;
    } else if (songT < 58.5) {
      // Pre-Chorus 1a: "I'll curtsy to giants who stand three feet tall"
      const curtsyW = smoothWindow(51.8, 58.1, 1.1);
      posX = Math.sin(songT * 0.8) * 0.16 * (1 - curtsyW);
      posZ = 0.18 * curtsyW;
      posYOff = -0.22 * curtsyW * s; // Graceful low dip!
      bodyX = 0.34 * curtsyW * s;
      bodyY = Math.sin((songT - 51.8) * 0.6) * 0.32 * curtsyW;
      bodyZ = 0;
      headX = 0.16 * curtsyW;
      // Arms gently holding dress skirt out to the sides
      lArmX = THREE.MathUtils.lerp(-1.1, -0.42, curtsyW);
      rArmX = THREE.MathUtils.lerp(-1.1, -0.42, curtsyW);
      lArmZ = THREE.MathUtils.lerp(-0.55, -0.88, curtsyW);
      rArmZ = THREE.MathUtils.lerp(0.55, 0.88, curtsyW);
    } else if (songT < 65.4) {
      // Pre-Chorus 1b: "The smallest of kingdoms, the best one of all" — joyful rise
      const riseU = (songT - 58.5) / 6.9;
      posX = Math.sin(riseU * Math.PI) * 0.28;
      posZ = -0.10 * riseU;
      posYOff = pulse * (0.08 + riseU * 0.08) * s;
      bodyY = Math.sin(riseU * Math.PI * 2) * 0.72 * s;
      lArmX = -0.95 - riseU * 0.65;
      rArmX = -0.95 - riseU * 0.65;
      lArmZ = -0.68;
      rArmZ = 0.68;
      headX = -0.08 - riseU * 0.06;
    } else if (songT < 132.0) {
      // Instrumental waltz interlude 1: graceful 3/4 clearing figure-eight
      const solo = songT - 91.5;
      posX = Math.sin(solo * 0.72) * 0.62;
      posZ = Math.sin(solo * 1.44) * 0.34;
      posYOff = pulse * 0.13 * s;
      bodyY = solo * 0.95 * s;
      bodyZ = Math.sin(solo * 1.44) * 0.10 * s;
      lArmX = -1.32 + Math.sin(solo * 1.8) * 0.24;
      rArmX = -1.32 - Math.sin(solo * 1.8) * 0.24;
      lArmZ = -0.66;
      rArmZ = 0.66;
    } else if (songT < 144.8) {
      // Verse 2a: "The lantern is swinging from branches above / A house full of laughter"
      const lanternW = smoothWindow(132.2, 138.8, 0.9);
      posX = Math.sin(songT * 1.1) * 0.36;
      posZ = Math.cos(songT * 1.1) * 0.16;
      posYOff = pulse * 0.09 * s;
      headX = -0.04 - 0.24 * lanternW;
      bodyY = Math.sin(songT * 0.95) * 0.45 * s;
      lArmX = -1.12 - 0.35 * lanternW;
      rArmX = -1.28 + Math.sin(beat) * 0.2;
      lArmZ = -0.56;
      rArmZ = 0.62;
    } else if (songT < 151.4) {
      // Verse 2b: "Old Grumpy is humming a tune in his chest" — turns warmly toward Grumpy
      const grumpyW = smoothWindow(144.8, 151.4, 0.7);
      const grumpy = this.dwarfs.find((dw) => dw.id === 'grumpy');
      const gx = grumpy ? grumpy.homePos.x : -2.6;
      const gz = grumpy ? grumpy.homePos.z : -5.0;
      const yawToGrumpy = Math.atan2(gx, gz);
      posX = THREE.MathUtils.lerp(0, -0.35, grumpyW) + Math.sin(beat * 0.5) * 0.12;
      posZ = -0.18 * grumpyW;
      posYOff = pulse * 0.09 * s;
      bodyY = yawToGrumpy * grumpyW * 0.85 * s;
      headY = yawToGrumpy * grumpyW * 0.32;
      // Gentle playful clap in time
      const clap = Math.pow(0.5 + 0.5 * Math.sin(beat * 2.0), 0.7);
      lArmX = -1.15;
      rArmX = -1.15;
      lArmZ = -0.18 + clap * 0.36;
      rArmZ = 0.18 - clap * 0.36;
    } else if (songT < 158.5) {
      // Verse 2c: "While Dopey is trying his clumsy best" — playful delighted bounce toward Dopey
      const dopeyW = smoothWindow(151.4, 158.5, 0.7);
      const dopey = this.dwarfs.find((dw) => dw.id === 'dopey');
      const dx = dopey ? dopey.homePos.x : 3.2;
      const dz = dopey ? dopey.homePos.z : -5.0;
      const yawToDopey = Math.atan2(dx, dz);
      posX = THREE.MathUtils.lerp(0, 0.38, dopeyW) + Math.sin(beat * 0.7) * 0.14;
      posZ = -0.16 * dopeyW;
      posYOff = pulse * 0.14 * s;
      bodyY = yawToDopey * dopeyW * 0.85 * s;
      headY = yawToDopey * dopeyW * 0.30;
      bodyZ = Math.sin(beat * 1.1) * 0.11 * dopeyW;
      lArmX = -1.55 + Math.sin(beat * 2.0) * 0.28;
      rArmX = -1.55 - Math.sin(beat * 2.0) * 0.28;
      lArmZ = -0.62;
      rArmZ = 0.62;
    } else if (songT < 171.9) {
      // Pre-Chorus 2: "Forget all the apples... magic and music and dust in the air"
      const u = (songT - 158.5) / 13.4;
      posX = Math.sin(u * Math.PI * 2) * 0.44;
      posZ = Math.cos(u * Math.PI * 2) * 0.18;
      posYOff = pulse * (0.10 + u * 0.06) * s;
      bodyY = u * Math.PI * 2.0 * s;
      lArmX = -1.25 - u * 0.55;
      rArmX = -1.25 - u * 0.55;
      lArmZ = -0.72;
      rArmZ = 0.72;
      headX = -0.12;
    } else if (songT < 222.0) {
      // Instrumental waltz solo 2: soaring clearing glide
      const solo = songT - 200.0;
      posX = Math.sin(solo * 0.68) * 0.56;
      posZ = Math.cos(solo * 1.36) * 0.28;
      posYOff = pulse * 0.12 * s;
      bodyY = -solo * 0.88 * s;
      bodyZ = Math.sin(solo * 1.36) * 0.10 * s;
      lArmX = -1.42 + Math.sin(solo * 1.6) * 0.22;
      rArmX = -1.42 - Math.sin(solo * 1.6) * 0.22;
      lArmZ = -0.70;
      rArmZ = 0.70;
    } else if (songT < 236.0) {
      // Outro vocals: "Dance in the light / Spin in the light / Just one more turn before the night"
      const u = (songT - 222.0) / 14.0;
      const slowDown = 1 - u * 0.55;
      posX = Math.sin(u * Math.PI * 2) * 0.34 * slowDown;
      posZ = Math.cos(u * Math.PI * 2) * 0.18 * slowDown;
      posYOff = pulse * 0.09 * slowDown * s;
      // One slow luminous final turn
      bodyY = (u * u * (3 - 2 * u)) * Math.PI * 2.0 * s;
      bodyZ = Math.sin(u * Math.PI * 2) * 0.06 * slowDown * s;
      lArmX = THREE.MathUtils.lerp(-1.55, -0.82, u);
      rArmX = THREE.MathUtils.lerp(-1.55, -0.82, u);
      lArmZ = -0.68;
      rArmZ = 0.68;
      headX = -0.09 + u * 0.08;
    } else {
      // Final gentle guitar chords & fade out (236.0-245.94s): deep graceful closing curtsy
      const curtsyW = smoothWindow(236.2, 243.5, 1.8);
      posX = 0;
      posZ = 0.16 * curtsyW;
      posYOff = -0.24 * curtsyW * s;
      bodyX = 0.36 * curtsyW * s;
      bodyY = 0;
      bodyZ = 0;
      headX = 0.18 * curtsyW;
      lArmX = -0.40;
      rArmX = -0.40;
      lArmZ = -0.86 * curtsyW - 0.18 * (1 - curtsyW);
      rArmZ = 0.86 * curtsyW + 0.18 * (1 - curtsyW);
    }

    return {
      posX,
      posZ,
      posYOff,
      bodyX,
      bodyY,
      bodyZ,
      headX,
      headY,
      lArmX,
      lArmZ,
      rArmX,
      rArmZ,
    };
  }

  /**
   * Computes each dwarf's waltz partner dance synced to the lyrics:
   * proud nod on "curtsy to giants", lively partner bobbing on "seven little
   * partners", Grumpy humming warmly on 144.8-151.4s, Dopey's clumsy hop-spin
   * on 151.4-158.5s, and a gentle closing bow on the final chords.
   */
  private evaluateDwarfWaltz(
    d: DwarfEntity,
    songT: number,
    t: number
  ): {
    xOff: number;
    zOff: number;
    rotY: number;
    bodyX: number;
    bodyZ: number;
    yOff: number;
    lArmX: number;
    lArmZ: number;
    rArmX: number;
    rArmZ: number;
    headX: number;
  } {
    const faceCenter = Math.atan2(-d.homePos.x, -d.homePos.z);
    const beat = songT * 3.15 + d.index * 0.48;
    const isChorus =
      (songT >= 65.4 && songT <= 91.5) || (songT >= 171.9 && songT <= 200.0);
    const isSevenPartners =
      (songT >= 78.5 && songT <= 85.4) || (songT >= 185.0 && songT <= 192.0);
    const isGiantCurtsy = songT >= 51.5 && songT <= 58.5;
    const isOutroBow = songT >= 236.2;

    let xOff = Math.sin(beat * 0.5) * (isChorus ? 0.20 : 0.11);
    let zOff = Math.cos(beat * 0.5) * (isChorus ? 0.10 : 0.05);
    let rotY = faceCenter + Math.sin(beat * 0.5) * (isChorus ? 0.28 : 0.14);
    let bodyX = 0;
    let bodyZ = Math.sin(beat * 0.5) * (isChorus ? 0.13 : 0.07);
    let yOff = 0.02 + Math.abs(Math.sin(beat)) * (isChorus ? 0.14 : 0.06);
    let lArmX = -0.82 + Math.sin(beat) * 0.16;
    let lArmZ = -0.28;
    let rArmX = -0.82 - Math.sin(beat) * 0.16;
    let rArmZ = 0.28;
    let headX = 0.04 + Math.sin(beat) * 0.04;

    if (isSevenPartners) {
      // "Seven little partners, a beautiful sight" — bright synchronized waltz hop & raised hands
      yOff = 0.05 + Math.abs(Math.sin(beat)) * 0.19;
      lArmX = -1.68 + Math.sin(beat) * 0.28;
      rArmX = -1.68 - Math.sin(beat) * 0.28;
      lArmZ = -0.45;
      rArmZ = 0.45;
      xOff = Math.sin(beat * 0.6) * 0.26;
    } else if (isChorus) {
      // Gentle alternating chorus clap/sway that keeps rhythm with the acoustic guitar
      const clap = Math.pow(0.5 + 0.5 * Math.sin(beat * 2.0), 0.8);
      lArmX = -1.08;
      rArmX = -1.08;
      lArmZ = -0.14 + clap * 0.34;
      rArmZ = 0.14 - clap * 0.34;
    } else if (isGiantCurtsy) {
      // Proud warm bow back when Snow White curtsies to "giants who stand three feet tall"
      bodyX = 0.24;
      headX = 0.16;
      yOff = 0;
      lArmX = -0.55;
      rArmX = -0.55;
    } else if (isOutroBow) {
      bodyX = 0.28;
      headX = 0.20;
      yOff = 0;
      xOff = 0;
      zOff = 0;
      lArmX = -0.45;
      rArmX = -0.45;
    }

    // Verse 2 feature: "Old Grumpy is humming a tune in his chest" (144.8-151.4s)
    if (d.id === 'grumpy' && songT >= 144.5 && songT <= 151.8) {
      yOff = 0.04 + Math.abs(Math.sin(beat * 1.1)) * 0.12;
      bodyZ = Math.sin(beat * 0.7) * 0.15;
      headX = 0.06 + Math.sin(beat * 2.0) * 0.12;
      lArmX = -1.15;
      lArmZ = 0.26;
      rArmX = -1.18;
      rArmZ = -0.22;
      rotY = faceCenter + Math.sin(t * 2.6) * 0.22;
    }

    // Verse 2 feature: "While Dopey is trying his clumsy best" (151.4-158.5s)
    if (d.id === 'dopey' && songT >= 151.2 && songT <= 158.8) {
      const u = (songT - 151.2) / 7.6;
      yOff = 0.06 + Math.abs(Math.sin(beat * 1.5)) * 0.26;
      bodyZ = Math.sin(beat * 1.6) * 0.26;
      bodyX = Math.sin(beat * 0.9) * 0.12;
      rotY = faceCenter + u * Math.PI * 4.0;
      lArmX = -1.85 + Math.sin(beat * 2.4) * 0.45;
      rArmX = -1.85 - Math.sin(beat * 2.4) * 0.45;
      lArmZ = -0.58;
      rArmZ = 0.58;
      xOff = Math.sin(beat * 1.1) * 0.34;
    }

    return { xOff, zOff, rotY, bodyX, bodyZ, yOff, lArmX, lArmZ, rArmX, rArmZ, headX };
  }

  private tryStartBoardDance(t: number): void {
    const isIdleNoMatch =
      (this.waitingForFirstMove && this.gameEndState === 'none') ||
      (this.gameEndState !== 'none' && this.postMatchDispersed);
    if (
      !isIdleNoMatch ||
      this.desperate ||
      this.boardDanceActive ||
      themeSongs.hasWaltzPlayed() ||
      this.bootDangerTimer > 0 ||
      this.socialScene ||
      !this.snowWhite ||
      !this.snowWhite.root.visible ||
      this.swCottagePhase !== 'idle' ||
      t < this.nextBoardDanceAt
    ) {
      return;
    }
    if (this.dwarfs.some((d) => d.task !== null || d.idleAct === 'pickaxe-strike')) {
      return;
    }
    this.releasePeeOccupant();
    this.releaseTeaOccupant();
    this.hideDocPipe();
    this.hideReadingBook();
    this.resetSneezyBroomOffset();
    this.snowWhiteDancing = false;
    this.boardDanceFullSong = isIdleNoMatch;
    this.boardDanceDuration = isIdleNoMatch
      ? SNOW_WHITE_WALTZ_DURATION_SEC
      : this.boardDanceMatchDuration;
    this.boardDanceActive = true;
    this.boardDanceStart = t;
    this.applauseStartTime = t;

    const startOffset = themeSongs.startDanceWaltz({
      fullSong: isIdleNoMatch,
      durationSec: this.boardDanceDuration,
      fadeInSec: isIdleNoMatch ? 1.0 : 0.8,
      fadeOutSec: isIdleNoMatch ? 1.6 : 1.05,
    });
    this.boardDanceSongOffsetSec = startOffset;

    // Occasionally invite 1 or 2 dwarfs onto the middle of the board to dance with Snow White
    const roll = Math.random();
    const partnerCount = roll < 0.32 ? 0 : roll < 0.68 ? 1 : 2;
    this.boardDancePartners = [];
    if (partnerCount > 0 && this.dwarfs.length > 0) {
      const pool = this.dwarfs.map((d) => d.id);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = pool[i];
        pool[i] = pool[j];
        pool[j] = tmp;
      }
      this.boardDancePartners = pool.slice(0, Math.min(partnerCount, pool.length));
    }

    for (const d of this.dwarfs) {
      d.teaCup.visible = false;
      this.resetDwarfHat(d);
      if (d.toolIsDown) this.resetDwarfTool(d);
      this.resetDwarfArmScales(d);
      d.root.visible = true;
      d.idleAct = 'signature';
      d.stillUntil = 0;
      d.reactionKind = 'applaud';
      d.reactionTimer = this.boardDanceDuration + 1.0;
    }
  }

  private stopBoardDance(t: number, fadeOutSec = 0.75): void {
    if (!this.boardDanceActive) return;
    const wasFullSong = this.boardDanceFullSong;
    this.boardDanceActive = false;
    this.boardDanceFullSong = false;
    this.boardDanceHeadYTarget = null;
    this.boardDancePartners = [];
    this.boardDanceEnv = 0;
    this.boardDanceHopArc = 0;
    this.nextBoardDanceAt = themeSongs.hasWaltzPlayed()
      ? Number.POSITIVE_INFINITY
      : t + (wasFullSong ? 68 + Math.random() * 28 : 55 + Math.random() * 30);
    themeSongs.stopDanceWaltz(fadeOutSec);
    if (this.gameEndState === 'none' || this.postMatchDispersed) {
      for (const d of this.dwarfs) {
        if (d.reactionKind === 'applaud') {
          d.reactionKind = 'none';
          d.reactionTimer = 0;
        }
        this.resetDwarfArmScales(d);
      }
    }
  }

  private tryStartSocialScene(t: number): void {
    const canPostMatchSocial = this.gameEndState !== 'none' && this.postMatchDispersed;
    if (
      this.boardDanceActive ||
      this.socialScene ||
      (this.gameEndState !== 'none' && !canPostMatchSocial) ||
      t < this.nextSocialSceneAt
    ) {
      return;
    }
    const isAvailable = (d: DwarfEntity) =>
      !d.task &&
      d.idleAct === 'signature' &&
      d.reactionKind === 'none' &&
      !this.forageDirector.isDwarfActive(d.id) &&
      !this.gardenToolsDirector.isDwarfActive(d.id) &&
      !(d.id === 'doc' && (this.docRockingSeated || this.docRockingActive)) &&
      d.root.visible;

    const kinds: SocialSceneKind[] = [
      'broom-bonk',
      'beard-chase',
      'highfive',
      'circle-dance',
      'sw-dance',
    ];
    let kind = kinds[this.socialKindCursor % kinds.length];

    if (kind === 'sw-dance') {
      if (
        this.desperate ||
        !this.snowWhite ||
        this.snowWhiteReaction !== 'welcome' ||
        this.snowWhiteDancing
      ) {
        this.nextSocialSceneAt = t + 2.5;
        return;
      }
      const candidates = this.dwarfs.filter(isAvailable);
      if (candidates.length === 0) {
        this.nextSocialSceneAt = t + 2.5;
        return;
      }
      const partner = candidates[this.socialPairCursor % candidates.length];
      this.socialPairCursor++;
      this.socialKindCursor++;
      this.socialScene = {
        kind: 'sw-dance',
        dwarfA: partner,
        dwarfB: null,
        startTime: t,
        duration: 7.0,
        centerX: this.snowWhite.homePos.x,
        centerZ: -6.32,
        sparkDone: false,
      };
      return;
    }

    if (kind === 'broom-bonk') {
      const sneezy = this.dwarfs[5];
      const neighbors = [this.dwarfs[4], this.dwarfs[6]].filter(
        (nb): nb is DwarfEntity => Boolean(nb && isAvailable(nb))
      );
      if (sneezy && isAvailable(sneezy) && !sneezy.toolIsDown && neighbors.length > 0) {
        const victim = neighbors[this.socialPairCursor % neighbors.length];
        this.socialPairCursor++;
        this.socialKindCursor++;
        this.chaseDustCooldown = 0;
        this.socialScene = {
          kind: 'broom-bonk',
          dwarfA: sneezy,
          dwarfB: victim,
          startTime: t,
          duration: 10.2,
          centerX: (sneezy.homePos.x + victim.homePos.x) * 0.5,
          centerZ: Math.min(sneezy.homePos.z, victim.homePos.z) + 0.16,
          sparkDone: false,
        };
        return;
      }
      // Fall back smoothly to beard-chase if Sneezy or both neighbors are busy
      kind = 'beard-chase';
    }

    // Neighboring dwarf pairs so interactions are short, clear, and playful
    const neighborPairs: Array<[number, number]> =
      kind === 'beard-chase'
        ? [
            [6, 5], // dopey pulls sneezy's beard!
            [0, 1], // doc & grumpy
            [1, 2], // grumpy & happy
            [2, 3], // happy & bashful
            [4, 5], // sleepy & sneezy
          ]
        : [
            [0, 1], // doc & grumpy
            [2, 3], // happy & bashful
            [4, 5], // sleepy & sneezy
            [5, 6], // sneezy & dopey
            [1, 2], // grumpy & happy
          ];
    let picked: [DwarfEntity, DwarfEntity] | null = null;
    for (let i = 0; i < neighborPairs.length; i++) {
      const [ia, ib] = neighborPairs[(this.socialPairCursor + i) % neighborPairs.length];
      const da = this.dwarfs[ia];
      const db = this.dwarfs[ib];
      if (!da || !db || !isAvailable(da) || !isAvailable(db)) continue;
      if (kind === 'beard-chase') {
        // Ensure victim (dwarfB) always has a beard (Dopey is beardless!)
        if (db.id === 'dopey' && da.id !== 'dopey') {
          picked = [db, da];
        } else if (db.id !== 'dopey') {
          const swap = da.id !== 'dopey' && Math.random() < 0.5;
          picked = swap ? [db, da] : [da, db];
        }
        if (picked) break;
      } else {
        picked = [da, db];
        break;
      }
    }
    if (!picked) {
      this.nextSocialSceneAt = t + 2.5;
      return;
    }
    const [dwarfA, dwarfB] = picked;
    this.socialPairCursor++;
    this.socialKindCursor++;
    this.chaseDustCooldown = 0;
    const centerX = (dwarfA.homePos.x + dwarfB.homePos.x) * 0.5;
    const centerZ = Math.min(dwarfA.homePos.z, dwarfB.homePos.z) + (kind === 'highfive' ? 0.16 : 0.28);
    this.socialScene = {
      kind,
      dwarfA,
      dwarfB,
      startTime: t,
      duration: kind === 'beard-chase' ? 9.6 : kind === 'highfive' ? 3.4 : 5.8,
      centerX,
      centerZ,
      sparkDone: false,
    };
  }

  private dampDwarfPose(
    d: DwarfEntity,
    posX: number,
    posY: number,
    posZ: number,
    rotY: number,
    bodyX: number,
    bodyZ: number,
    headX: number,
    headY: number,
    lArmX: number,
    lArmZ: number,
    rArmX: number,
    rArmZ: number,
    dt: number
  ): void {
    d.root.position.x = THREE.MathUtils.damp(d.root.position.x, posX, 7, dt);
    d.root.position.y = THREE.MathUtils.damp(d.root.position.y, posY, 10, dt);
    d.root.position.z = THREE.MathUtils.damp(d.root.position.z, posZ, 7, dt);
    let diff = rotY - d.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    d.root.rotation.y += diff * Math.min(1, dt * 8.5);
    d.body.rotation.x = THREE.MathUtils.damp(d.body.rotation.x, bodyX, 9, dt);
    d.body.rotation.z = THREE.MathUtils.damp(d.body.rotation.z, bodyZ, 9, dt);
    d.head.rotation.x = THREE.MathUtils.damp(d.head.rotation.x, headX, 9, dt);
    d.head.rotation.y = THREE.MathUtils.damp(d.head.rotation.y, headY, 9, dt);
    d.leftArm.rotation.x = THREE.MathUtils.damp(d.leftArm.rotation.x, lArmX, 11, dt);
    d.leftArm.rotation.z = THREE.MathUtils.damp(d.leftArm.rotation.z, lArmZ, 11, dt);
    d.rightArm.rotation.x = THREE.MathUtils.damp(d.rightArm.rotation.x, rArmX, 11, dt);
    d.rightArm.rotation.z = THREE.MathUtils.damp(d.rightArm.rotation.z, rArmZ, 11, dt);
  }

  private updateSocialScene(t: number, dt: number): void {
    const s = this.socialScene;
    if (!s) return;
    const elapsed = t - s.startTime;
    if (elapsed >= s.duration) {
      if (s.dwarfB) {
        this.resetDwarfHat(s.dwarfB);
      }
      this.resetSocialArmScales();
      this.scheduleAfterAct(s.dwarfA, t);
      if (s.dwarfB) {
        this.scheduleAfterAct(s.dwarfB, t);
      }
      this.socialScene = null;
      this.nextSocialSceneAt = t + 30.0 + Math.random() * 24.0;
      return;
    }

    if (s.kind === 'broom-bonk' && s.dwarfB) {
      const sneezy = s.dwarfA;
      const victim = s.dwarfB;
      const side = sneezy.homePos.x <= victim.homePos.x ? -1 : 1; // -1: Sneezy on victim's left (-X)
      const sneakX = victim.homePos.x + side * 0.68;
      const sneakZ = victim.homePos.z + 0.08;
      const faceYaw = side < 0 ? Math.PI * 0.46 : -Math.PI * 0.46;

      const raceCenterZ = -6.48;
      const raceRx = 3.45;
      const raceRz = 0.52;
      const runDir = side < 0 ? 1 : -1;
      const thetaStart = Math.atan2(
        (sneezy.homePos.z - raceCenterZ) / raceRz,
        THREE.MathUtils.clamp(sneezy.homePos.x / raceRx, -0.98, 0.98)
      );
      const racePos = (theta: number): [number, number] => [
        Math.cos(theta) * raceRx,
        raceCenterZ + Math.sin(theta) * raceRz,
      ];
      const raceYaw = (theta: number): number => {
        const vx = -Math.sin(theta) * raceRx * runDir;
        const vz = Math.cos(theta) * raceRz * runDir;
        return Math.atan2(vx, vz);
      };

      if (elapsed < 0.95) {
        // Beat 1: Sneezy sneaks beside his neighbor and winds his broad hay broom high overhead!
        const k = elapsed / 0.95;
        const ease = k * k * (3 - 2 * k);
        this.dampDwarfPose(
          sneezy,
          THREE.MathUtils.lerp(sneezy.homePos.x, sneakX, ease),
          sneezy.homePos.y + Math.abs(Math.sin(k * Math.PI * 3)) * 0.04,
          THREE.MathUtils.lerp(sneezy.homePos.z, sneakZ, ease),
          THREE.MathUtils.lerp(sneezy.homeRotY, faceYaw, ease),
          -0.18 * ease,
          0,
          -0.08 * ease,
          0,
          -0.3 * ease,
          -0.14,
          -2.62 * ease,
          0.18,
          dt
        );
        this.dampDwarfPose(
          victim,
          victim.homePos.x,
          victim.homePos.y + Math.sin(t * 0.9) * 0.008,
          victim.homePos.z,
          victim.homeRotY,
          0,
          0,
          0,
          0,
          0,
          -0.1,
          0,
          0.1,
          dt
        );
      } else if (elapsed < 1.55) {
        // Beat 2: WHACK! Sneezy swings the broom onto the neighbor's head, sending dust particles flying!
        const whackU = (elapsed - 0.95) / 0.6;
        const strike =
          whackU < 0.35
            ? Math.sin((whackU / 0.35) * Math.PI * 0.5)
            : 1 - (whackU - 0.35) / 0.65;
        const impact = Math.max(0, Math.sin(Math.min(1, Math.max(0, (whackU - 0.18) / 0.72)) * Math.PI));

        this.dampDwarfPose(
          sneezy,
          sneakX - side * strike * 0.12,
          sneezy.homePos.y + strike * 0.05,
          sneakZ,
          faceYaw,
          THREE.MathUtils.lerp(-0.18, 0.38, strike),
          -side * 0.14 * strike,
          0.12 * strike,
          0,
          -0.55,
          -0.18,
          THREE.MathUtils.lerp(-2.62, -1.08, strike),
          side * 0.22 * strike,
          dt
        );
        this.dampDwarfPose(
          victim,
          victim.homePos.x - side * impact * 0.08,
          victim.homePos.y - 0.14 * impact,
          victim.homePos.z,
          victim.homeRotY,
          0.26 * impact,
          side * 0.2 * impact,
          0.44 * impact,
          0,
          -1.8 * impact,
          -0.25,
          -1.8 * impact,
          0.25,
          dt
        );
        if (victim.hat) {
          victim.hat.rotation.z = victim.hatHomeRot.z + side * 0.34 * Math.min(1, whackU * 2.2);
        }

        if (!s.sparkDone && elapsed >= 1.15) {
          s.sparkDone = true;
          victim.root.updateMatrixWorld(true);
          victim.head.localToWorld(_pos.set(0, 0.34, 0));
          // Big burst of flying dust particles + billowing dust clouds + impact spark + hay-broom bonk sound
          this.spawnDustMotes(_pos, 28, true);
          for (let i = 0; i < 4; i++) {
            _target.set(
              _pos.x + (Math.random() - 0.5) * 0.28,
              _pos.y + (Math.random() - 0.3) * 0.18,
              _pos.z + (Math.random() - 0.5) * 0.28
            );
            this.spawnSteamWisp(_target, 'dust');
          }
          this.spawnSpark(_pos);
          woodAudio.playBroomBonk();
        }
      } else if (elapsed < 2.45) {
        // Beat 3: Sneezy bolts laughing with his broom; victim shakes dust off his hat & winds up the chase!
        const k = (elapsed - 1.55) / 0.9;
        const ease = k * k * (3 - 2 * k);
        const [entryX, entryZ] = racePos(thetaStart);
        const entryYaw = raceYaw(thetaStart);
        this.dampDwarfPose(
          sneezy,
          THREE.MathUtils.lerp(sneakX, entryX, ease),
          sneezy.homePos.y + Math.abs(Math.sin(k * Math.PI * 2.5)) * 0.13,
          THREE.MathUtils.lerp(sneakZ, entryZ, ease),
          THREE.MathUtils.lerp(faceYaw, entryYaw, ease),
          0.26 * ease,
          0,
          -0.08 * (1 - ease),
          Math.sin(elapsed * 14) * 0.22,
          -0.6 + Math.sin(elapsed * 18) * 0.7,
          -0.2,
          -1.85,
          0.25,
          dt
        );
        this.dampDwarfPose(
          victim,
          victim.homePos.x,
          victim.homePos.y + Math.abs(Math.sin(k * Math.PI * 3)) * 0.1,
          victim.homePos.z,
          THREE.MathUtils.lerp(victim.homeRotY, side < 0 ? -Math.PI * 0.55 : Math.PI * 0.55, ease),
          0.2,
          0,
          -0.12,
          Math.sin(elapsed * 20) * 0.28,
          -1.95 + Math.sin(elapsed * 22) * 0.4,
          -0.18,
          -1.95 - Math.sin(elapsed * 22) * 0.4,
          0.18,
          dt
        );
        if (victim.hat) {
          victim.hat.rotation.z = victim.hatHomeRot.z + side * 0.28 * (1 - k * 0.5);
        }
      } else if (elapsed < 8.2) {
        // Beat 4: Usual brisk oval chase cleanly behind Snow White & the lineup, trailing dust!
        const chaseU = (elapsed - 2.45) / 5.75;
        const sneezyTheta = thetaStart + runDir * chaseU * Math.PI * 1.35;
        const lagTheta = Math.min(0.56, 0.22 + chaseU * 0.34);
        const victimTheta = sneezyTheta - runDir * lagTheta;

        const [px, pz] = racePos(sneezyTheta);
        const [vx, vz] = racePos(victimTheta);
        const pYaw = raceYaw(sneezyTheta);
        const vYaw = raceYaw(victimTheta);

        const vStartBlend = Math.min(1, chaseU / 0.15);
        const vEase = vStartBlend * vStartBlend * (3 - 2 * vStartBlend);
        const vX = THREE.MathUtils.lerp(victim.homePos.x, vx, vEase);
        const vZ = THREE.MathUtils.lerp(victim.homePos.z, vz, vEase);

        const strideP = Math.sin(t * 10.6);
        const strideV = Math.sin(t * 11.2 + 0.7);
        this.dampDwarfPose(
          sneezy,
          px,
          sneezy.homePos.y + Math.abs(strideP) * 0.14,
          pz,
          pYaw,
          0.34,
          strideP * 0.12,
          0,
          Math.sin(t * 6.5) * 0.3,
          -0.55 + strideP * 0.95,
          -0.18,
          -1.65 + strideP * 0.35,
          0.22,
          dt
        );
        this.dampDwarfPose(
          victim,
          vX,
          victim.homePos.y + Math.abs(strideV) * 0.14,
          vZ,
          vYaw,
          0.38,
          strideV * 0.12,
          -0.08,
          0,
          -1.7 + strideV * 0.3,
          -0.16,
          -0.55 - strideV * 0.95,
          0.16,
          dt
        );

        this.chaseDustCooldown -= dt;
        if (this.chaseDustCooldown <= 0) {
          this.chaseDustCooldown = 0.085;
          _pos.set(px, 0.08, pz);
          this.spawnDustMotes(_pos, 2, false);
          _pos.set(vX, 0.08, vZ);
          this.spawnDustMotes(_pos, 2, false);
          if (chaseU < 0.3) {
            _pos.set(vX, victim.homePos.y + 1.05, vZ);
            this.spawnDustMotes(_pos, 2, false);
          }
        }
      } else {
        // Beat 5: Ease back to home spots panting lightly & straighten hat
        const k = (elapsed - 8.2) / 2.0;
        const ease = k * k * (3 - 2 * k);
        const endSneezyTheta = thetaStart + runDir * Math.PI * 2.45;
        const endVictimTheta = endSneezyTheta - runDir * 0.56;
        const [px0, pz0] = racePos(endSneezyTheta);
        const [vx0, vz0] = racePos(endVictimTheta);
        const pant = (1 - ease) * Math.sin(elapsed * 9.0) * 0.08;
        this.dampDwarfPose(
          sneezy,
          THREE.MathUtils.lerp(px0, sneezy.homePos.x, ease),
          sneezy.homePos.y + Math.abs(Math.sin(k * Math.PI * 2)) * 0.06 * (1 - ease),
          THREE.MathUtils.lerp(pz0, sneezy.homePos.z, ease),
          sneezy.homeRotY,
          0.22 * (1 - ease) + pant,
          0,
          0.12 * (1 - ease),
          0,
          0,
          -0.1,
          0,
          0.1,
          dt
        );
        this.dampDwarfPose(
          victim,
          THREE.MathUtils.lerp(vx0, victim.homePos.x, ease),
          victim.homePos.y + Math.abs(Math.sin(k * Math.PI * 2)) * 0.06 * (1 - ease),
          THREE.MathUtils.lerp(vz0, victim.homePos.z, ease),
          victim.homeRotY,
          0.24 * (1 - ease) - pant,
          0,
          0.14 * (1 - ease),
          0,
          0,
          -0.1,
          0,
          0.1,
          dt
        );
        if (victim.hat) {
          victim.hat.rotation.z = THREE.MathUtils.lerp(
            victim.hatHomeRot.z + side * 0.14,
            victim.hatHomeRot.z,
            ease
          );
        }
      }
      return;
    }

    if (s.kind === 'beard-chase' && s.dwarfB) {
      const puller = s.dwarfA;
      const victim = s.dwarfB;
      const side = puller.homePos.x <= victim.homePos.x ? -1 : 1; // -1: puller on victim's left (-X)
      const sneakX = victim.homePos.x + side * 0.62;
      const sneakZ = victim.homePos.z + 0.08;
      const pullerFaceYaw = side < 0 ? Math.PI * 0.44 : -Math.PI * 0.44;
      const pullArm = side < 0 ? puller.rightArm : puller.leftArm;
      const otherPullArm = side < 0 ? puller.leftArm : puller.rightArm;
      otherPullArm.scale.set(1, 1, 1);

      const raceCenterZ = -6.48;
      const raceRx = 3.45;
      const raceRz = 0.52;
      const runDir = side < 0 ? 1 : -1;
      const thetaStart = Math.atan2(
        (puller.homePos.z - raceCenterZ) / raceRz,
        THREE.MathUtils.clamp(puller.homePos.x / raceRx, -0.98, 0.98)
      );

      const racePos = (theta: number): [number, number] => [
        Math.cos(theta) * raceRx,
        raceCenterZ + Math.sin(theta) * raceRz,
      ];
      const raceYaw = (theta: number): number => {
        const vx = -Math.sin(theta) * raceRx * runDir;
        const vz = Math.cos(theta) * raceRz * runDir;
        return Math.atan2(vx, vz);
      };

      if (elapsed < 1.0) {
        // Beat 1: Puller sneaks up beside victim who stands innocently facing forward
        pullArm.scale.set(1, 1, 1);
        const k = elapsed / 1.0;
        const ease = k * k * (3 - 2 * k);
        this.dampDwarfPose(
          puller,
          THREE.MathUtils.lerp(puller.homePos.x, sneakX, ease),
          puller.homePos.y + Math.abs(Math.sin(k * Math.PI * 3)) * 0.04,
          THREE.MathUtils.lerp(puller.homePos.z, sneakZ, ease),
          THREE.MathUtils.lerp(puller.homeRotY, pullerFaceYaw, ease),
          0.16 * ease,
          0,
          0.08 * ease,
          0,
          -0.25 * ease,
          -0.12,
          -0.25 * ease,
          0.12,
          dt
        );
        this.dampDwarfPose(
          victim,
          victim.homePos.x,
          victim.homePos.y + Math.sin(t * 0.9) * 0.008,
          victim.homePos.z,
          victim.homeRotY,
          0,
          0,
          0,
          0,
          0,
          -0.1,
          0,
          0.1,
          dt
        );
      } else if (elapsed < 2.35) {
        // Beat 2: Physical beard tug! Hand locks onto victim's outer beard anchor and jolts head
        const tugU = (elapsed - 1.0) / 1.35;
        const env = Math.min(1, tugU / 0.16) * (tugU > 0.85 ? (1 - tugU) / 0.15 : 1);
        const tug = (Math.sin(tugU * Math.PI * 3) * 0.5 + 0.5) * env;

        this.dampDwarfPose(
          puller,
          sneakX + side * tug * 0.14,
          puller.homePos.y + tug * 0.03,
          sneakZ,
          pullerFaceYaw,
          -0.1 * tug,
          -side * 0.18 * tug,
          -0.08 * tug,
          0,
          -0.4,
          -0.14,
          -0.4,
          0.14,
          dt
        );
        this.dampDwarfPose(
          victim,
          victim.homePos.x + side * tug * 0.06,
          victim.homePos.y + tug * 0.09,
          victim.homePos.z,
          victim.homeRotY + side * 0.12 * tug,
          0.22 * tug,
          side * 0.18 * tug,
          0.32 * tug,
          side * (0.34 + 0.24 * tug),
          -2.1 * env,
          -0.25,
          -2.1 * env,
          0.25,
          dt
        );

        const beardLocal = DWARF_BEARD_LOCAL[victim.id];
        if (beardLocal) {
          victim.root.updateMatrixWorld(true);
          puller.root.updateMatrixWorld(true);
          _beardTargetWorld.copy(beardLocal);
          victim.head.localToWorld(_beardTargetWorld);
          if (side < 0) {
            _dRightHandLocalFallback.set(-puller.leftHandLocal.x, puller.leftHandLocal.y, puller.leftHandLocal.z);
            this.aimArmToWorldPoint(puller.rightArm, _beardTargetWorld, _dRightHandLocalFallback, env);
          } else {
            this.aimArmToWorldPoint(puller.leftArm, _beardTargetWorld, puller.leftHandLocal, env);
          }
          if (!s.sparkDone && elapsed >= 1.38) {
            s.sparkDone = true;
            this.spawnSpark(_beardTargetWorld);
          }
        }
      } else if (elapsed < 3.05) {
        // Beat 3: Puller lets go laughing; victim turns furious & winds up the chase!
        pullArm.scale.set(1, 1, 1);
        const k = (elapsed - 2.35) / 0.7;
        const ease = k * k * (3 - 2 * k);
        const [entryX, entryZ] = racePos(thetaStart);
        const entryYaw = raceYaw(thetaStart);
        this.dampDwarfPose(
          puller,
          THREE.MathUtils.lerp(sneakX, entryX, ease),
          puller.homePos.y + Math.abs(Math.sin(k * Math.PI * 2)) * 0.12,
          THREE.MathUtils.lerp(sneakZ, entryZ, ease),
          THREE.MathUtils.lerp(pullerFaceYaw, entryYaw, ease),
          0.24 * ease,
          0,
          -0.1 * (1 - ease),
          Math.sin(elapsed * 14) * 0.2,
          -0.6 + Math.sin(elapsed * 18) * 0.7,
          -0.2,
          -0.6 - Math.sin(elapsed * 18) * 0.7,
          0.2,
          dt
        );
        this.dampDwarfPose(
          victim,
          victim.homePos.x,
          victim.homePos.y + Math.abs(Math.sin(k * Math.PI * 3)) * 0.1,
          victim.homePos.z,
          THREE.MathUtils.lerp(victim.homeRotY, side < 0 ? -Math.PI * 0.55 : Math.PI * 0.55, ease),
          0.22,
          0,
          -0.14,
          Math.sin(elapsed * 18) * 0.24,
          -1.85 + Math.sin(elapsed * 22) * 0.4,
          -0.18,
          -1.85 - Math.sin(elapsed * 22) * 0.4,
          0.18,
          dt
        );
      } else if (elapsed < 7.8) {
        // Beat 4: Brisk playful chase along the open oval cleanly behind Snow White & the lineup!
        pullArm.scale.set(1, 1, 1);
        const chaseU = (elapsed - 3.05) / 4.75;
        const pullerTheta = thetaStart + runDir * chaseU * Math.PI * 1.35;
        const lagTheta = Math.min(0.56, 0.22 + chaseU * 0.34);
        const victimTheta = pullerTheta - runDir * lagTheta;

        const [px, pz] = racePos(pullerTheta);
        const [vx, vz] = racePos(victimTheta);
        const pYaw = raceYaw(pullerTheta);
        const vYaw = raceYaw(victimTheta);

        const vStartBlend = Math.min(1, chaseU / 0.16);
        const vEase = vStartBlend * vStartBlend * (3 - 2 * vStartBlend);
        const vX = THREE.MathUtils.lerp(victim.homePos.x, vx, vEase);
        const vZ = THREE.MathUtils.lerp(victim.homePos.z, vz, vEase);

        const strideP = Math.sin(t * 10.6);
        const strideV = Math.sin(t * 11.2 + 0.7);
        this.dampDwarfPose(
          puller,
          px,
          puller.homePos.y + Math.abs(strideP) * 0.14,
          pz,
          pYaw,
          0.34,
          strideP * 0.12,
          0,
          Math.sin(t * 6.5) * 0.32,
          -0.55 + strideP * 0.95,
          -0.18,
          -0.55 - strideP * 0.95,
          0.18,
          dt
        );
        this.dampDwarfPose(
          victim,
          vX,
          victim.homePos.y + Math.abs(strideV) * 0.14,
          vZ,
          vYaw,
          0.38,
          strideV * 0.12,
          -0.08,
          0,
          -1.65 + strideV * 0.28,
          -0.16,
          -0.55 - strideV * 0.95,
          0.16,
          dt
        );

        this.chaseDustCooldown -= dt;
        if (this.chaseDustCooldown <= 0) {
          this.chaseDustCooldown = 0.095;
          _pos.set(px, 0.08, pz);
          this.spawnDustMotes(_pos, 2);
          _pos.set(vx, 0.08, vz);
          this.spawnDustMotes(_pos, 2);
        }
      } else {
        // Beat 5: Ease back to home spots panting lightly, then settle still
        pullArm.scale.set(1, 1, 1);
        const k = (elapsed - 7.8) / 1.8;
        const ease = k * k * (3 - 2 * k);
        const endPullerTheta = thetaStart + runDir * Math.PI * 2.35;
        const endVictimTheta = endPullerTheta - runDir * 0.56;
        const [px0, pz0] = racePos(endPullerTheta);
        const [vx0, vz0] = racePos(endVictimTheta);
        const pant = (1 - ease) * Math.sin(elapsed * 9.0) * 0.08;
        this.dampDwarfPose(
          puller,
          THREE.MathUtils.lerp(px0, puller.homePos.x, ease),
          puller.homePos.y + Math.abs(Math.sin(k * Math.PI * 2)) * 0.06 * (1 - ease),
          THREE.MathUtils.lerp(pz0, puller.homePos.z, ease),
          puller.homeRotY,
          0.22 * (1 - ease) + pant,
          0,
          0.12 * (1 - ease),
          0,
          0,
          -0.1,
          0,
          0.1,
          dt
        );
        this.dampDwarfPose(
          victim,
          THREE.MathUtils.lerp(vx0, victim.homePos.x, ease),
          victim.homePos.y + Math.abs(Math.sin(k * Math.PI * 2)) * 0.06 * (1 - ease),
          THREE.MathUtils.lerp(vz0, victim.homePos.z, ease),
          victim.homeRotY,
          0.24 * (1 - ease) - pant,
          0,
          0.14 * (1 - ease),
          0,
          0,
          -0.1,
          0,
          0.1,
          dt
        );
      }
      return;
    }

    if (s.kind === 'highfive' && s.dwarfB) {
      // Arrange left/right so both raise their camera-facing inner hands clearly!
      const leftD = s.dwarfA.homePos.x <= s.dwarfB.homePos.x ? s.dwarfA : s.dwarfB;
      const rightD = leftD === s.dwarfA ? s.dwarfB : s.dwarfA;
      const meetXL = s.centerX - 0.44;
      const meetXR = s.centerX + 0.44;

      let lPosX = meetXL;
      let rPosX = meetXR;
      let lPosZ = s.centerZ;
      let rPosZ = s.centerZ;
      let lRotY = Math.PI * 0.5;
      let rRotY = -Math.PI * 0.5;
      let yJump = 0;
      let lHighArmX = -0.2;
      let lHighArmZ = 0.1;
      let rHighArmX = -0.2;
      let rHighArmZ = -0.1;
      let bodyX = 0;
      let headX = 0;

      if (elapsed < 0.85) {
        const k = elapsed / 0.85;
        const ease = k * k * (3 - 2 * k);
        lPosX = THREE.MathUtils.lerp(leftD.homePos.x, meetXL, ease);
        rPosX = THREE.MathUtils.lerp(rightD.homePos.x, meetXR, ease);
        lPosZ = THREE.MathUtils.lerp(leftD.homePos.z, s.centerZ, ease);
        rPosZ = THREE.MathUtils.lerp(rightD.homePos.z, s.centerZ, ease);
        yJump = Math.abs(Math.sin(k * Math.PI * 2)) * 0.1;
      } else if (elapsed < 1.25) {
        // Anticipation wind-up!
        const k = (elapsed - 0.85) / 0.4;
        yJump = -0.04 * k;
        lHighArmX = THREE.MathUtils.lerp(-0.2, -2.75, k);
        rHighArmX = THREE.MathUtils.lerp(-0.2, -2.75, k);
        lHighArmZ = 0.25 * k;
        rHighArmZ = -0.25 * k;
        bodyX = -0.14 * k;
        headX = -0.16 * k;
      } else if (elapsed < 1.62) {
        // Jump & slap high-five overhead!
        const k = (elapsed - 1.25) / 0.37;
        const arc = Math.sin(k * Math.PI);
        yJump = arc * 0.26;
        lHighArmX = THREE.MathUtils.lerp(-2.75, -2.05, Math.min(1, k * 1.8));
        rHighArmX = THREE.MathUtils.lerp(-2.75, -2.05, Math.min(1, k * 1.8));
        lHighArmZ = -0.14;
        rHighArmZ = 0.14;
        bodyX = 0.12 * arc;
        headX = -0.18;
        if (!s.sparkDone && elapsed >= 1.42) {
          s.sparkDone = true;
          this.spawnSpark(new THREE.Vector3(s.centerX, 1.12, s.centerZ + 0.24));
        }
      } else if (elapsed < 2.25) {
        // Happy celebratory double hop
        const k = (elapsed - 1.62) / 0.63;
        yJump = Math.abs(Math.sin(k * Math.PI * 2)) * 0.16;
        lHighArmX = THREE.MathUtils.lerp(-2.05, -0.5, k);
        rHighArmX = THREE.MathUtils.lerp(-2.05, -0.5, k);
        headX = -0.06;
      } else {
        const k = (elapsed - 2.25) / 1.15;
        const ease = k * k * (3 - 2 * k);
        lPosX = THREE.MathUtils.lerp(meetXL, leftD.homePos.x, ease);
        rPosX = THREE.MathUtils.lerp(meetXR, rightD.homePos.x, ease);
        lPosZ = THREE.MathUtils.lerp(s.centerZ, leftD.homePos.z, ease);
        rPosZ = THREE.MathUtils.lerp(s.centerZ, rightD.homePos.z, ease);
        lRotY = THREE.MathUtils.lerp(Math.PI * 0.5, leftD.homeRotY, ease);
        rRotY = THREE.MathUtils.lerp(-Math.PI * 0.5, rightD.homeRotY, ease);
        yJump = Math.abs(Math.sin(k * Math.PI * 2)) * 0.08;
      }

      // leftD faces +X so its RIGHT arm is camera-facing; rightD faces -X so its LEFT arm is camera-facing
      this.dampDwarfPose(
        leftD, lPosX, leftD.homePos.y + yJump, lPosZ, lRotY,
        bodyX, 0, headX, 0,
        0.1, -0.14, lHighArmX, lHighArmZ, dt
      );
      this.dampDwarfPose(
        rightD, rPosX, rightD.homePos.y + yJump, rPosZ, rRotY,
        bodyX, 0, headX, 0,
        rHighArmX, rHighArmZ, 0.1, 0.14, dt
      );
      // Physically lock both high-fiving palms together right at impact!
      if (elapsed >= 1.25 && elapsed < 1.62) {
        const slapK = Math.sin(((elapsed - 1.25) / 0.37) * Math.PI);
        _clasp1.set(s.centerX, 1.12 + yJump * 0.4, s.centerZ + 0.22);
        _dRightHandLocalFallback.set(-leftD.leftHandLocal.x, leftD.leftHandLocal.y, leftD.leftHandLocal.z);
        this.aimArmToWorldPoint(leftD.rightArm, _clasp1, _dRightHandLocalFallback, slapK);
        this.aimArmToWorldPoint(rightD.leftArm, _clasp1, rightD.leftHandLocal, slapK);
      } else {
        leftD.rightArm.scale.set(1, 1, 1);
        rightD.leftArm.scale.set(1, 1, 1);
      }
      return;
    }

    if (s.kind === 'circle-dance' && s.dwarfB) {
      const a = s.dwarfA;
      const b = s.dwarfB;
      const radius = 0.56;
      const startAngle = a.homePos.x <= b.homePos.x ? Math.PI : 0;

      if (elapsed < 0.9) {
        const k = elapsed / 0.9;
        const ease = k * k * (3 - 2 * k);
        const ax = s.centerX + Math.cos(startAngle) * radius;
        const az = s.centerZ + Math.sin(startAngle) * radius;
        const bx = s.centerX + Math.cos(startAngle + Math.PI) * radius;
        const bz = s.centerZ + Math.sin(startAngle + Math.PI) * radius;
        this.dampDwarfPose(
          a,
          THREE.MathUtils.lerp(a.homePos.x, ax, ease),
          a.homePos.y + Math.abs(Math.sin(k * Math.PI * 2)) * 0.09,
          THREE.MathUtils.lerp(a.homePos.z, az, ease),
          Math.atan2(s.centerX - ax, s.centerZ - az),
          0, 0, 0, 0,
          -1.2 * ease, 0.14, -1.2 * ease, -0.14, dt
        );
        this.dampDwarfPose(
          b,
          THREE.MathUtils.lerp(b.homePos.x, bx, ease),
          b.homePos.y + Math.abs(Math.sin(k * Math.PI * 2)) * 0.09,
          THREE.MathUtils.lerp(b.homePos.z, bz, ease),
          Math.atan2(s.centerX - bx, s.centerZ - bz),
          0, 0, 0, 0,
          -1.2 * ease, 0.14, -1.2 * ease, -0.14, dt
        );
      } else if (elapsed < 4.7) {
        const spinU = (elapsed - 0.9) / 3.8;
        const angle = startAngle + spinU * Math.PI * 4;
        const bounce = Math.abs(Math.sin(elapsed * 7.4)) * 0.15;
        const sway = Math.sin(elapsed * 7.4) * 0.09;
        const ax = s.centerX + Math.cos(angle) * radius;
        const az = s.centerZ + Math.sin(angle) * radius;
        const bx = s.centerX + Math.cos(angle + Math.PI) * radius;
        const bz = s.centerZ + Math.sin(angle + Math.PI) * radius;
        if (!s.sparkDone && elapsed >= 2.8) {
          s.sparkDone = true;
          this.spawnSpark(new THREE.Vector3(s.centerX, 1.15, s.centerZ));
        }
        this.dampDwarfPose(
          a, ax, a.homePos.y + bounce, az,
          Math.atan2(s.centerX - ax, s.centerZ - az),
          -0.06, sway, -0.06, Math.sin(elapsed * 4) * 0.15,
          -1.5, 0.1, -1.5, -0.1, dt
        );
        this.dampDwarfPose(
          b, bx, b.homePos.y + bounce, bz,
          Math.atan2(s.centerX - bx, s.centerZ - bz),
          -0.06, -sway, -0.06, -Math.sin(elapsed * 4) * 0.15,
          -1.5, 0.1, -1.5, -0.1, dt
        );
        // Physically clasp BOTH pairs of hands cleanly together between the spinning dwarfs!
        const dxU = b.root.position.x - a.root.position.x;
        const dzU = b.root.position.z - a.root.position.z;
        const lenU = Math.max(0.01, Math.hypot(dxU, dzU));
        const ux = dxU / lenU;
        const uz = dzU / lenU;
        const holdY = (a.root.position.y + b.root.position.y) * 0.5 + 0.58;
        const sideOff = 0.24;
        _clasp1.set(s.centerX - uz * sideOff, holdY, s.centerZ + ux * sideOff);
        _clasp2.set(s.centerX + uz * sideOff, holdY, s.centerZ - ux * sideOff);
        const holdBlend = Math.min(1, (elapsed - 0.9) / 0.35);
        _dRightHandLocalFallback.set(-a.leftHandLocal.x, a.leftHandLocal.y, a.leftHandLocal.z);
        this.aimArmToWorldPoint(a.leftArm, _clasp1, a.leftHandLocal, holdBlend);
        this.aimArmToWorldPoint(a.rightArm, _clasp2, _dRightHandLocalFallback, holdBlend);
        _dRightHandLocalFallback.set(-b.leftHandLocal.x, b.leftHandLocal.y, b.leftHandLocal.z);
        this.aimArmToWorldPoint(b.rightArm, _clasp1, _dRightHandLocalFallback, holdBlend);
        this.aimArmToWorldPoint(b.leftArm, _clasp2, b.leftHandLocal, holdBlend);
      } else {
        a.leftArm.scale.set(1, 1, 1);
        a.rightArm.scale.set(1, 1, 1);
        b.leftArm.scale.set(1, 1, 1);
        b.rightArm.scale.set(1, 1, 1);
        const k = (elapsed - 4.7) / 1.1;
        const ease = k * k * (3 - 2 * k);
        const ax0 = s.centerX + Math.cos(startAngle) * radius;
        const az0 = s.centerZ + Math.sin(startAngle) * radius;
        const bx0 = s.centerX + Math.cos(startAngle + Math.PI) * radius;
        const bz0 = s.centerZ + Math.sin(startAngle + Math.PI) * radius;
        this.dampDwarfPose(
          a,
          THREE.MathUtils.lerp(ax0, a.homePos.x, ease),
          a.homePos.y + Math.abs(Math.sin(k * Math.PI * 2)) * 0.08,
          THREE.MathUtils.lerp(az0, a.homePos.z, ease),
          a.homeRotY,
          0, 0, 0, 0,
          THREE.MathUtils.lerp(-1.5, 0, ease), -0.1,
          THREE.MathUtils.lerp(-1.5, 0, ease), 0.1, dt
        );
        this.dampDwarfPose(
          b,
          THREE.MathUtils.lerp(bx0, b.homePos.x, ease),
          b.homePos.y + Math.abs(Math.sin(k * Math.PI * 2)) * 0.08,
          THREE.MathUtils.lerp(bz0, b.homePos.z, ease),
          b.homeRotY,
          0, 0, 0, 0,
          THREE.MathUtils.lerp(-1.5, 0, ease), -0.1,
          THREE.MathUtils.lerp(-1.5, 0, ease), 0.1, dt
        );
      }
      return;
    }

    if (s.kind === 'sw-dance' && this.snowWhite) {
      const sw = this.snowWhite;
      const d = s.dwarfA;
      const radius = 0.72;
      const swStartAngle = -Math.PI * 0.5;
      const dStartAngle = Math.PI * 0.5;

      let swX = sw.homePos.x;
      let swY = sw.homePos.y;
      let swZ = sw.homePos.z;
      let swRotY = 0;
      let swBodyZ = 0;
      let swHeadX = 0.08;
      let swArmX = -0.78;
      let swArmZ = 0.16;

      let dX = d.homePos.x;
      let dY = d.homePos.y;
      let dZ = d.homePos.z;
      let dRotY = d.homeRotY;
      let dBodyZ = 0;
      let dHeadX = -0.18;
      let dArmX = -1.62;
      let dArmZ = 0.14;

      if (elapsed < 1.1) {
        const k = elapsed / 1.1;
        const ease = k * k * (3 - 2 * k);
        const sx = s.centerX + Math.cos(swStartAngle) * radius;
        const sz = s.centerZ + Math.sin(swStartAngle) * radius;
        const dx = s.centerX + Math.cos(dStartAngle) * radius;
        const dz = s.centerZ + Math.sin(dStartAngle) * radius;
        swX = THREE.MathUtils.lerp(sw.homePos.x, sx, ease);
        swZ = THREE.MathUtils.lerp(sw.homePos.z, sz, ease);
        swY = sw.homePos.y + Math.sin(k * Math.PI) * 0.08;
        swRotY = Math.atan2(s.centerX - sx, s.centerZ - sz) * ease;
        swArmX = -0.78 * ease;
        dX = THREE.MathUtils.lerp(d.homePos.x, dx, ease);
        dZ = THREE.MathUtils.lerp(d.homePos.z, dz, ease);
        dY = d.homePos.y + Math.abs(Math.sin(k * Math.PI * 2)) * 0.11;
        dRotY = Math.atan2(s.centerX - dx, s.centerZ - dz);
        dArmX = -1.62 * ease;
      } else if (elapsed < 5.8) {
        const waltzU = (elapsed - 1.1) / 4.7;
        const angle = waltzU * Math.PI * 3.5; // Graceful 1.75-turn waltz
        const bounce = Math.abs(Math.sin(elapsed * 5.2));
        swX = s.centerX + Math.cos(swStartAngle + angle) * radius;
        swZ = s.centerZ + Math.sin(swStartAngle + angle) * radius;
        swY = sw.homePos.y + 0.06 + bounce * 0.1;
        swRotY = Math.atan2(s.centerX - swX, s.centerZ - swZ);
        swBodyZ = Math.sin(elapsed * 5.2) * 0.08;
        swHeadX = 0.16;
        swArmX = -0.82;
        swArmZ = 0.16;

        dX = s.centerX + Math.cos(dStartAngle + angle) * radius;
        dZ = s.centerZ + Math.sin(dStartAngle + angle) * radius;
        dY = d.homePos.y + bounce * 0.17;
        dRotY = Math.atan2(s.centerX - dX, s.centerZ - dZ);
        dBodyZ = -Math.sin(elapsed * 5.2) * 0.12;
        dHeadX = -0.22;
        dArmX = -1.65;
        dArmZ = 0.14;

        if (!s.sparkDone && elapsed >= 3.4) {
          s.sparkDone = true;
          this.spawnSpark(new THREE.Vector3(s.centerX, 1.45, s.centerZ));
        }
      } else {
        const k = (elapsed - 5.8) / 1.2;
        const ease = k * k * (3 - 2 * k);
        const sx0 = s.centerX + Math.cos(swStartAngle + Math.PI * 3.5) * radius;
        const sz0 = s.centerZ + Math.sin(swStartAngle + Math.PI * 3.5) * radius;
        const dx0 = s.centerX + Math.cos(dStartAngle + Math.PI * 3.5) * radius;
        const dz0 = s.centerZ + Math.sin(dStartAngle + Math.PI * 3.5) * radius;
        swX = THREE.MathUtils.lerp(sx0, sw.homePos.x, ease);
        swZ = THREE.MathUtils.lerp(sz0, sw.homePos.z, ease);
        swY = sw.homePos.y + Math.sin(k * Math.PI) * 0.06;
        swRotY = 0;
        swHeadX = Math.sin(k * Math.PI) * 0.18;
        swArmX = THREE.MathUtils.lerp(-0.82, 0.04, ease);
        swArmZ = THREE.MathUtils.lerp(0.16, 0.14, ease);

        dX = THREE.MathUtils.lerp(dx0, d.homePos.x, ease);
        dZ = THREE.MathUtils.lerp(dz0, d.homePos.z, ease);
        dY = d.homePos.y + Math.abs(Math.sin(k * Math.PI * 2)) * 0.08;
        dRotY = d.homeRotY;
        dHeadX = THREE.MathUtils.lerp(-0.22, 0, ease);
        dArmX = THREE.MathUtils.lerp(-1.65, 0, ease);
      }

      // Smoothly steer Snow White
      sw.root.position.x = THREE.MathUtils.damp(sw.root.position.x, swX, 6.5, dt);
      sw.root.position.y = THREE.MathUtils.damp(sw.root.position.y, swY, 8.5, dt);
      sw.root.position.z = THREE.MathUtils.damp(sw.root.position.z, swZ, 6.5, dt);
      let swDiff = swRotY - sw.body.rotation.y;
      while (swDiff > Math.PI) swDiff -= Math.PI * 2;
      while (swDiff < -Math.PI) swDiff += Math.PI * 2;
      sw.body.rotation.y += swDiff * Math.min(1, dt * 8.0);
      sw.body.rotation.z = THREE.MathUtils.damp(sw.body.rotation.z, swBodyZ, 8, dt);
      sw.body.rotation.x = THREE.MathUtils.damp(sw.body.rotation.x, 0, 8, dt);
      sw.head.rotation.x = THREE.MathUtils.damp(sw.head.rotation.x, swHeadX, 8, dt);
      sw.head.rotation.y = THREE.MathUtils.damp(sw.head.rotation.y, 0, 8, dt);
      sw.leftArm.rotation.x = THREE.MathUtils.damp(sw.leftArm.rotation.x, swArmX, 9, dt);
      sw.leftArm.rotation.z = THREE.MathUtils.damp(sw.leftArm.rotation.z, -swArmZ, 9, dt);
      sw.rightArm.rotation.x = THREE.MathUtils.damp(sw.rightArm.rotation.x, swArmX, 9, dt);
      sw.rightArm.rotation.z = THREE.MathUtils.damp(sw.rightArm.rotation.z, swArmZ, 9, dt);

      // Smoothly steer partner dwarf
      this.dampDwarfPose(
        d, dX, dY, dZ, dRotY,
        -0.06, dBodyZ, dHeadX, 0,
        dArmX, dArmZ, dArmX, -dArmZ, dt
      );

      // Physically lock Snow White's hands directly to the dwarf's raised hands during the waltz!
      if (elapsed >= 1.1 && elapsed < 5.8) {
        const dxU = d.root.position.x - sw.root.position.x;
        const dzU = d.root.position.z - sw.root.position.z;
        const lenU = Math.max(0.01, Math.hypot(dxU, dzU));
        const ux = dxU / lenU;
        const uz = dzU / lenU;
        const holdY = 1.24 + Math.abs(Math.sin(elapsed * 5.2)) * 0.09;
        const sideOff = 0.24;
        _clasp1.set(s.centerX - uz * sideOff, holdY, s.centerZ + ux * sideOff);
        _clasp2.set(s.centerX + uz * sideOff, holdY, s.centerZ - ux * sideOff);
        const holdBlend = Math.min(1, (elapsed - 1.1) / 0.4);
        this.aimArmToWorldPoint(sw.leftArm, _clasp1, _swHandLeftLocal, holdBlend);
        this.aimArmToWorldPoint(sw.rightArm, _clasp2, _swHandRightLocal, holdBlend);
        _dRightHandLocalFallback.set(-d.leftHandLocal.x, d.leftHandLocal.y, d.leftHandLocal.z);
        this.aimArmToWorldPoint(d.rightArm, _clasp1, _dRightHandLocalFallback, holdBlend);
        this.aimArmToWorldPoint(d.leftArm, _clasp2, d.leftHandLocal, holdBlend);
      } else {
        sw.leftArm.scale.set(1, 1, 1);
        sw.rightArm.scale.set(1, 1, 1);
        d.leftArm.scale.set(1, 1, 1);
        d.rightArm.scale.set(1, 1, 1);
      }
    }
  }

  private faceTowards(d: DwarfEntity, target: THREE.Vector3, dt: number): void {
    const dx = target.x - d.root.position.x;
    const dz = target.z - d.root.position.z;
    if (Math.hypot(dx, dz) > 0.05) {
      const yaw = Math.atan2(dx, dz);
      let diff = yaw - d.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      d.root.rotation.y += diff * Math.min(1, dt * 14);
    }
  }

  private updateDwarfTask(d: DwarfEntity, now: number, t: number, dt: number): void {
    const task = d.task!;
    const rawU = (now - task.startTime) / task.duration;
    if (rawU < 0) {
      d.root.position.copy(task.startPos);
      return;
    }
    const u = rawU;

    if (u >= 1.0) {
      if (task.pieceObj) task.pieceObj.position.copy(task.dropPos);
      if (task.kind === 'cleanup') {
        if (task.cleanupId !== undefined && task.cleanupOnProgress) {
          task.cleanupOnProgress(task.cleanupId, 1);
        }
        d.body.rotation.set(0, 0, 0);
        d.root.position.copy(d.homePos);
      } else if (task.kind === 'leaf') {
        if (task.leafId !== undefined && !task.leafReleased && task.leafOnRelease) {
          task.leafReleased = true;
          task.leafOnRelease(task.leafId, 1.2, 0.8, 0.6);
        }
        d.body.rotation.set(0, 0, 0);
        d.root.position.copy(d.homePos);
      }
      d.task = d.taskQueue.shift() ?? null;
      return;
    }

    const hoverFloorY = BOARD_SURFACE_Y + 0.1;

    if (task.kind === 'place' || task.kind === 'capture') {
      if (u < 0.28) {
        const k = u / 0.28;
        const ease = 1 - Math.pow(1 - k, 2);
        _pos.lerpVectors(task.startPos, task.pickPos, ease);
        d.root.position.set(_pos.x, hoverFloorY + Math.abs(Math.sin(k * Math.PI * 3)) * 0.22, _pos.z);
        this.faceTowards(d, task.pickPos, dt);
        d.leftArm.rotation.x = Math.sin(t * 18) * 0.8;
        d.rightArm.rotation.x = -Math.sin(t * 18) * 0.8;
        d.body.rotation.x = 0.22;
      } else if (u < 0.72) {
        const k = (u - 0.28) / 0.44;
        const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        _pos.lerpVectors(task.pickPos, task.dropPos, ease);
        d.root.position.set(_pos.x, hoverFloorY + Math.abs(Math.sin(k * Math.PI * 4)) * 0.24, _pos.z);
        this.faceTowards(d, task.dropPos, dt);
        d.leftArm.rotation.x = -2.55;
        d.rightArm.rotation.x = -2.55;
        d.body.rotation.x = 0.08;
        if (task.pieceObj) {
          task.pieceObj.position.set(_pos.x, d.root.position.y + 1.12, _pos.z);
        }
      } else if (u < 0.82) {
        const k = (u - 0.72) / 0.1;
        d.root.position.set(task.dropPos.x, hoverFloorY, task.dropPos.z - 0.36);
        this.faceTowards(d, task.dropPos, dt);
        d.body.rotation.x = Math.sin(k * Math.PI) * 0.42;
        d.leftArm.rotation.x = -1.6 + k * 0.8;
        d.rightArm.rotation.x = -1.6 + k * 0.8;
        if (task.pieceObj) {
          task.pieceObj.position.set(
            task.dropPos.x,
            THREE.MathUtils.lerp(hoverFloorY + 0.96, task.pieceBaseY, k),
            task.dropPos.z
          );
        }
        if (!task.sparkAtLandDone && k > 0.85) {
          task.sparkAtLandDone = true;
          this.spawnSpark(task.dropPos, 16);
        }
      } else {
        if (task.pieceObj) task.pieceObj.position.copy(task.dropPos);
        const k = (u - 0.82) / 0.18;
        _pos.lerpVectors(task.dropPos, d.homePos, k);
        d.root.position.set(_pos.x, Math.max(d.homePos.y, hoverFloorY) + Math.sin(k * Math.PI) * 0.45, _pos.z);
        this.faceTowards(d, d.homePos, dt);
        d.body.rotation.x = 0;
        d.leftArm.rotation.x = -2.2;
        d.rightArm.rotation.x = -2.2;
      }
      return;
    }

    if (task.kind === 'push' || task.kind === 'carry' || task.kind === 'escort') {
      const dxAll = task.dropPos.x - task.pickPos.x;
      const dzAll = task.dropPos.z - task.pickPos.z;
      const lenAll = Math.hypot(dxAll, dzAll) || 1;
      const dirX = dxAll / lenAll;
      const dirZ = dzAll / lenAll;
      const sideOff = task.coopSide ? task.coopSide * 0.31 : 0;
      const perpX = -dirZ * sideOff;
      const perpZ = dirX * sideOff;

      if (u < 0.28) {
        const k = u / 0.28;
        const targetStartX = task.pickPos.x - (task.kind === 'push' ? dirX * 0.5 : 0) + perpX;
        const targetStartZ = task.pickPos.z - (task.kind === 'push' ? dirZ * 0.5 : 0) + perpZ;
        _pos.set(
          THREE.MathUtils.lerp(task.startPos.x, targetStartX, k),
          0,
          THREE.MathUtils.lerp(task.startPos.z, targetStartZ, k)
        );
        d.root.position.set(_pos.x, hoverFloorY + Math.abs(Math.sin(k * Math.PI * 3)) * 0.2, _pos.z);
        this.faceTowards(d, task.pickPos, dt);
        d.leftArm.rotation.x = Math.sin(t * 16) * 0.7;
        d.rightArm.rotation.x = -Math.sin(t * 16) * 0.7;
      } else if (u < 0.76) {
        const k = (u - 0.28) / 0.48;
        const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        _pos.lerpVectors(task.pickPos, task.dropPos, ease);

        if (task.kind === 'push') {
          d.root.position.set(
            _pos.x - dirX * 0.5 + perpX,
            hoverFloorY + Math.abs(Math.sin(k * Math.PI * 5)) * 0.06,
            _pos.z - dirZ * 0.5 + perpZ
          );
          d.body.rotation.x = task.coopSide ? 0.5 : 0.46;
          d.leftArm.rotation.x = -1.45;
          d.rightArm.rotation.x = -1.45;
          if (task.pieceObj) task.pieceObj.position.set(_pos.x, task.pieceBaseY, _pos.z);
        } else if (task.kind === 'carry') {
          d.root.position.set(_pos.x, hoverFloorY + Math.abs(Math.sin(k * Math.PI * 4)) * 0.16, _pos.z);
          d.body.rotation.x = 0.1;
          d.leftArm.rotation.x = -2.45;
          d.rightArm.rotation.x = -2.45;
          if (task.pieceObj) task.pieceObj.position.set(_pos.x, d.root.position.y + 1.08, _pos.z);
        } else {
          d.root.position.set(
            _pos.x - dirZ * 0.52,
            hoverFloorY + Math.abs(Math.sin(k * Math.PI * 5)) * 0.22,
            _pos.z + dirX * 0.52
          );
          d.leftArm.rotation.x = -2.2 + Math.sin(t * 14) * 0.3;
          d.rightArm.rotation.x = -1.0;
          if (task.pieceObj) {
            task.pieceObj.position.set(_pos.x, task.pieceBaseY + Math.sin(k * Math.PI) * 0.3, _pos.z);
          }
        }
        this.faceTowards(d, task.dropPos, dt);
      } else {
        if (task.pieceObj) task.pieceObj.position.copy(task.dropPos);
        const k = (u - 0.76) / 0.24;
        d.root.position.set(
          THREE.MathUtils.lerp(task.dropPos.x - dirX * (task.coopSide ? 0.5 : 0) + perpX, d.homePos.x, k),
          Math.max(d.homePos.y, hoverFloorY) + Math.sin(k * Math.PI) * 0.35,
          THREE.MathUtils.lerp(task.dropPos.z - dirZ * (task.coopSide ? 0.5 : 0) + perpZ, d.homePos.z, k)
        );
        d.body.rotation.x = 0;
        this.faceTowards(d, d.homePos, dt);
        d.leftArm.rotation.x = 0;
        d.rightArm.rotation.x = 0;
      }
      return;
    }

    if (task.kind === 'throw') {
      const dxAll = task.dropPos.x - task.pickPos.x;
      const dzAll = task.dropPos.z - task.pickPos.z;
      const lenAll = Math.hypot(dxAll, dzAll) || 1;
      const sideOff = task.coopSide ? task.coopSide * 0.33 : 0;
      const perpX = (-dzAll / lenAll) * sideOff;
      const perpZ = (dxAll / lenAll) * sideOff;
      const standX = task.pickPos.x + perpX;
      const standZ = task.pickPos.z + perpZ;

      if (u < 0.26) {
        const k = u / 0.26;
        d.root.position.set(
          THREE.MathUtils.lerp(task.startPos.x, standX, k),
          hoverFloorY + Math.abs(Math.sin(k * Math.PI * 3)) * 0.26,
          THREE.MathUtils.lerp(task.startPos.z, standZ, k)
        );
        this.faceTowards(d, task.pickPos, dt);
        d.leftArm.rotation.x = Math.sin(t * 20) * 0.9;
        d.rightArm.rotation.x = -Math.sin(t * 20) * 0.9;
      } else if (u < 0.4) {
        const k = (u - 0.26) / 0.14;
        d.root.position.set(standX, hoverFloorY, standZ);
        this.faceTowards(d, task.dropPos, dt);
        d.body.rotation.x = -0.35 * Math.sin(k * Math.PI * 0.5);
        d.leftArm.rotation.x = -2.8;
        d.rightArm.rotation.x = -2.8;
        if (task.pieceObj) {
          task.pieceObj.position.set(task.pickPos.x, hoverFloorY + 1.18 + k * 0.25, task.pickPos.z);
        }
      } else if (u < 0.78) {
        const k = (u - 0.4) / 0.38;
        if (!task.sparkAtLaunchDone) {
          task.sparkAtLaunchDone = true;
          this.spawnSpark(task.pickPos, 24);
        }
        d.root.position.set(standX, hoverFloorY + Math.sin(Math.min(1, k * 2) * Math.PI) * 0.38, standZ);
        d.body.rotation.x = THREE.MathUtils.lerp(0.45, 0.0, Math.min(1, k * 2));
        d.leftArm.rotation.x = -1.6;
        d.rightArm.rotation.x = -1.6;
        if (task.pieceObj) {
          _target.lerpVectors(task.pickPos, task.dropPos, k);
          _target.y = task.pieceBaseY + Math.sin(k * Math.PI) * 3.05 + (1 - k) * 0.4;
          task.pieceObj.position.copy(_target);
        }
      } else {
        if (!task.sparkAtLandDone) {
          task.sparkAtLandDone = true;
          this.spawnSpark(task.dropPos, 24);
        }
        if (task.pieceObj) task.pieceObj.position.copy(task.dropPos);
        const k = (u - 0.78) / 0.22;
        d.root.position.set(
          THREE.MathUtils.lerp(standX, d.homePos.x, k),
          Math.max(d.homePos.y, hoverFloorY) + Math.sin(k * Math.PI) * 0.52,
          THREE.MathUtils.lerp(standZ, d.homePos.z, k)
        );
        d.body.rotation.x = 0;
        d.leftArm.rotation.x = -2.4;
        d.rightArm.rotation.x = -2.4;
        this.faceTowards(d, d.homePos, dt);
      }
      return;
    }

    if (task.kind === 'catch') {
      const dxAll = task.dropPos.x - task.pickPos.x;
      const dzAll = task.dropPos.z - task.pickPos.z;
      const lenAll = Math.hypot(dxAll, dzAll) || 1;
      const sideOff = task.coopSide ? task.coopSide * 0.33 : 0;
      const perpX = (-dzAll / lenAll) * sideOff;
      const perpZ = (dxAll / lenAll) * sideOff;
      const standX = task.dropPos.x + perpX;
      const standZ = task.dropPos.z + perpZ;

      if (u < 0.38) {
        const k = u / 0.38;
        d.root.position.set(
          THREE.MathUtils.lerp(task.startPos.x, standX, k),
          hoverFloorY + Math.abs(Math.sin(k * Math.PI * 3)) * 0.28,
          THREE.MathUtils.lerp(task.startPos.z, standZ, k)
        );
        this.faceTowards(d, task.pickPos, dt);
        d.leftArm.rotation.x = -2.3;
        d.rightArm.rotation.x = -2.3;
      } else if (u < 0.78) {
        const k = (u - 0.38) / 0.4;
        d.root.position.set(
          standX,
          hoverFloorY + (k > 0.8 ? Math.sin(((k - 0.8) / 0.2) * Math.PI) * 0.42 : Math.abs(Math.sin(t * 9)) * 0.08),
          standZ
        );
        this.faceTowards(d, task.pickPos, dt);
        d.leftArm.rotation.x = -2.75 + Math.sin(t * 14) * 0.16;
        d.rightArm.rotation.x = -2.75 - Math.sin(t * 14) * 0.16;
        d.head.rotation.x = -0.5;
      } else {
        const k = (u - 0.78) / 0.22;
        d.root.position.set(
          THREE.MathUtils.lerp(standX, d.homePos.x, k),
          Math.max(d.homePos.y, hoverFloorY) + Math.sin(k * Math.PI) * 0.55,
          THREE.MathUtils.lerp(standZ, d.homePos.z, k)
        );
        d.head.rotation.x = 0;
        d.leftArm.rotation.x = -2.5;
        d.rightArm.rotation.x = -2.5;
        this.faceTowards(d, d.homePos, dt);
      }
      return;
    }

    if (task.kind === 'cleanup') {
      const workFloor = task.pieceBaseY + 0.04;
      if (u < 0) {
        return;
      }
      if (u < 0.16) {
        // Hurry out with excited bouncing hop to reach the giant footprint
        const k = u / 0.16;
        const ease = k * k * (3 - 2 * k);
        d.root.position.set(
          THREE.MathUtils.lerp(task.startPos.x, task.dropPos.x, ease),
          Math.max(d.homePos.y, workFloor) + Math.abs(Math.sin(k * Math.PI * 2.5)) * 0.34,
          THREE.MathUtils.lerp(task.startPos.z, task.dropPos.z, ease)
        );
        d.leftArm.rotation.x = -1.6 + Math.sin(t * 14) * 0.35;
        d.rightArm.rotation.x = -1.6 - Math.sin(t * 14) * 0.35;
        this.faceTowards(d, task.dropPos, dt);
      } else if (u < 0.86) {
        // Orbit around the giant footprint scrubbing, sweeping, and tapping boards clean!
        const workU = (u - 0.16) / 0.7;
        const orbAng = workU * Math.PI * 3.0 + d.index * 1.1;
        const rad = 0.58 + Math.sin(workU * Math.PI * 6.0) * 0.16;
        const wx = task.dropPos.x + Math.cos(orbAng) * rad;
        const wz = task.dropPos.z + Math.sin(orbAng) * rad * 1.15;
        d.root.position.set(wx, workFloor + Math.abs(Math.sin(t * 11.5)) * 0.08, wz);
        this.faceTowards(d, task.dropPos, dt);

        // Brisk scrubbing/sweeping motion
        d.body.rotation.x = 0.28 + Math.sin(t * 13.0) * 0.08;
        d.body.rotation.z = Math.sin(t * 10.0) * 0.12;
        d.leftArm.rotation.x = -1.25 + Math.sin(t * 15.0) * 0.42;
        d.rightArm.rotation.x = -1.25 - Math.sin(t * 15.0) * 0.42;
        d.leftArm.rotation.z = -0.25;
        d.rightArm.rotation.z = 0.25;

        if (task.cleanupId !== undefined && task.cleanupOnProgress) {
          task.cleanupOnProgress(task.cleanupId, Math.min(1, workU));
        }

        // Periodic soft broom swishes & golden sparkle puffs while cleaning
        const soundStep = Math.floor(workU * 5);
        if (soundStep > (task.cleanupSoundStep ?? 0)) {
          task.cleanupSoundStep = soundStep;
          this.spawnSpark(
            new THREE.Vector3(task.dropPos.x, task.pieceBaseY + 0.12, task.dropPos.z),
            8
          );
          if (d.id === 'sneezy') {
            woodAudio.playBroomSwipe(0.65, soundStep % 2 === 1);
          }
        }
      } else {
        // Footprint completely spotless! Mark finished & hop happily back home
        if (task.cleanupId !== undefined && task.cleanupOnProgress) {
          task.cleanupOnProgress(task.cleanupId, 1);
        }
        const k = (u - 0.86) / 0.14;
        const ease = k * k * (3 - 2 * k);
        d.root.position.set(
          THREE.MathUtils.lerp(task.dropPos.x, d.homePos.x, ease),
          Math.max(d.homePos.y, workFloor) + Math.sin(k * Math.PI) * 0.46,
          THREE.MathUtils.lerp(task.dropPos.z, d.homePos.z, ease)
        );
        d.body.rotation.x = 0;
        d.body.rotation.z = 0;
        d.leftArm.rotation.x = -2.2;
        d.rightArm.rotation.x = -2.2;
        this.faceTowards(d, d.homePos, dt);
      }
      return;
    }

    if (task.kind === 'leaf') {
      const workFloor = task.pieceBaseY + 0.04;
      if (u < 0.28) {
        // Hop briskly to the fallen leaf
        const k = u / 0.28;
        const ease = k * k * (3 - 2 * k);
        d.root.position.set(
          THREE.MathUtils.lerp(task.startPos.x, task.pickPos.x, ease),
          Math.max(d.homePos.y, workFloor) + Math.abs(Math.sin(k * Math.PI * 2.5)) * 0.28,
          THREE.MathUtils.lerp(task.startPos.z, task.pickPos.z, ease)
        );
        d.body.rotation.x = 0.14;
        d.leftArm.rotation.x = -1.1 + Math.sin(t * 14) * 0.35;
        d.rightArm.rotation.x = -1.1 - Math.sin(t * 14) * 0.35;
        this.faceTowards(d, task.pickPos, dt);
      } else if (u < 0.42) {
        // Bend down and gently scoop the leaf off the gameboard
        const k = (u - 0.28) / 0.14;
        d.root.position.set(task.pickPos.x, workFloor, task.pickPos.z);
        this.faceTowards(d, task.dropPos, dt);
        d.body.rotation.x = Math.sin(k * Math.PI) * 0.58;
        d.leftArm.rotation.x = -1.9;
        d.rightArm.rotation.x = -1.9;
        if (!task.leafPicked && k >= 0.45 && task.leafId !== undefined) {
          task.leafPicked = true;
          task.leafOnPickup?.(task.leafId);
          woodAudio.playLeafRustle();
        }
        if (task.leafPicked && task.leafId !== undefined && task.leafOnCarry) {
          const ang = d.root.rotation.y;
          task.leafOnCarry(
            task.leafId,
            d.root.position.x + Math.sin(ang) * 0.42,
            workFloor + 0.38 + k * 0.22,
            d.root.position.z + Math.cos(ang) * 0.42,
            ang
          );
        }
      } else if (u < 0.74) {
        // Trot cheerfully toward the nearest board edge carrying the leaf
        const k = (u - 0.42) / 0.32;
        const ease = k * k * (3 - 2 * k);
        d.root.position.set(
          THREE.MathUtils.lerp(task.pickPos.x, task.dropPos.x, ease),
          workFloor + Math.abs(Math.sin(k * Math.PI * 3.0)) * 0.18,
          THREE.MathUtils.lerp(task.pickPos.z, task.dropPos.z, ease)
        );
        this.faceTowards(d, task.dropPos, dt);
        d.body.rotation.x = 0.08;
        d.leftArm.rotation.x = -2.25;
        d.rightArm.rotation.x = -2.25;
        if (task.leafId !== undefined && task.leafOnCarry) {
          const ang = d.root.rotation.y;
          task.leafOnCarry(
            task.leafId,
            d.root.position.x + Math.sin(ang) * 0.45,
            d.root.position.y + 0.62,
            d.root.position.z + Math.cos(ang) * 0.45,
            ang
          );
        }
      } else {
        // Toss the leaf gently off into the forest clearing and hop back home!
        if (!task.leafReleased && task.leafId !== undefined) {
          task.leafReleased = true;
          const outLen = Math.hypot(task.dropPos.x, task.dropPos.z) || 1;
          const ox = task.dropPos.x / outLen;
          const oz = task.dropPos.z / outLen;
          task.leafOnRelease?.(task.leafId, ox * 2.2, 1.35, oz * 2.2);
          woodAudio.playLeafRustle();
        }
        const k = (u - 0.74) / 0.26;
        const ease = k * k * (3 - 2 * k);
        d.root.position.set(
          THREE.MathUtils.lerp(task.dropPos.x, d.homePos.x, ease),
          Math.max(d.homePos.y, workFloor) + Math.sin(k * Math.PI) * 0.36,
          THREE.MathUtils.lerp(task.dropPos.z, d.homePos.z, ease)
        );
        d.body.rotation.x = 0;
        d.body.rotation.z = 0;
        d.leftArm.rotation.x = -0.35 + Math.sin(t * 12) * 0.25;
        d.rightArm.rotation.x = -0.35 - Math.sin(t * 12) * 0.25;
        this.faceTowards(d, d.homePos, dt);
      }
      return;
    }
  }

  public setOnlyCharacterVisible(target: 'snow-white' | DwarfId | null): void {
    if (!this.snowWhite) return;
    if (target !== null) {
      this.cancelSocialScene();
    }
    if (target === null) {
      this.snowWhite.root.visible = true;
      this.dwarfs.forEach((d) => {
        d.root.visible = d.idleAct !== 'pee' && d.idleAct !== 'tea';
      });
      return;
    }
    this.snowWhite.root.visible = target === 'snow-white';
    this.dwarfs.forEach((d) => {
      const match = d.id === target;
      if (
        match &&
        (d.idleAct === 'pee' ||
          d.idleAct === 'tea' ||
          d.idleAct === 'scratch' ||
          d.idleAct === 'pipe' ||
          d.idleAct === 'read' ||
          d.idleAct === 'beard' ||
          d.idleAct === 'sweep' ||
          d.idleAct === 'settool' ||
          d.idleAct === 'picktool' ||
          d.idleAct === 'hat-tip' ||
          d.idleAct === 'cup-toast' ||
          d.idleAct === 'beard-braid' ||
          d.idleAct === 'broom-air-guitar' ||
          d.idleAct === 'broom-twirl' ||
          d.idleAct === 'gem-gaze' ||
          d.idleAct === 'lantern-inspect' ||
          d.idleAct === 'pickaxe-lean-rest' ||
          d.idleAct === 'pillow-hug-nap' ||
          d.idleAct === 'flower-sniff' ||
          d.toolIsDown)
      ) {
        this.releasePeeOccupant(d.id);
        this.releaseTeaOccupant(d.id);
        if (d.idleAct === 'pipe') this.hideDocPipe();
        if (d.idleAct === 'read') this.hideReadingBook(d);
        if (d.idleAct === 'sweep') this.resetSneezyBroomOffset();
        d.teaCup.visible = false;
        this.resetDwarfHat(d);
        this.resetDwarfTool(d);
        this.resetDwarfArmScales(d);
        d.idleAct = 'signature';
        d.root.position.copy(d.homePos);
        d.root.rotation.set(0, d.homeRotY, 0);
      }
      d.root.visible = match;
    });
  }

  public getCharacterFocus(
    target: 'snow-white' | DwarfId
  ): { position: THREE.Vector3; target: THREE.Vector3; distance: number } | null {
    if (target === 'snow-white' && this.snowWhite) {
      const p = this.snowWhite.root.position;
      return {
        position: new THREE.Vector3(p.x + 0.5, p.y + 1.24, p.z + 3.15),
        target: new THREE.Vector3(p.x, p.y + 1.02, p.z),
        distance: 3.15,
      };
    }
    const dwarf = this.dwarfs.find((d) => d.id === target);
    if (!dwarf) return null;
    const p = dwarf.root.position;
    return {
      position: new THREE.Vector3(p.x + 0.45, p.y + 0.92, p.z + 2.75),
      target: new THREE.Vector3(p.x, p.y + 0.68, p.z),
      distance: 2.75,
    };
  }

  public dispose(): void {
    this.forageDirector.dispose();
    this.gardenToolsDirector.dispose();
    this.clearBoardCracks();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const tex of this.textures) tex.dispose();
    this.geometries.length = 0;
    this.materials.length = 0;
    this.textures.length = 0;
  }
}
