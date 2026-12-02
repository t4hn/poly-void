import { formatStarTypeLabel } from './starCatalog';
import type {
  EconomyType,
  SpaceAnomalyType,
  StarSystem,
  StellarClass,
  Vec3Like,
} from './types';

export const BLACK_HOLE_PULL_RADIUS_M = 6800;
export const BLACK_HOLE_EVENT_HORIZON_M = 1750;
export const BLACK_HOLE_GRAVITY_MAX_ACCEL = 285;

export interface SystemPhenomenaAssignment {
  stellarClass: StellarClass;
  anomalyType: SpaceAnomalyType | null;
  anomalyName?: string;
  anomalyPaletteHex?: number;
}

const COMET_NAMES = [
  'Halley-9 Cryo-Comet',
  'Vespera Ice Vagrant',
  'Borealis Tail-Runner',
  'Glacier-7 Frostbody',
  'Calypso Ice Drifter',
  'Hyperion Rime-Tail',
];

const NEBULA_SPECS: Array<{ name: string; colorHex: number }> = [
  { name: 'Crimson Veil Nebula', colorHex: 0xf43f5e },
  { name: 'Aether Drift Cloud', colorHex: 0x2dd4bf },
  { name: 'Helios Violet Expanse', colorHex: 0xa855f7 },
  { name: 'Azure Ion Filament', colorHex: 0x38bdf8 },
  { name: 'Amber Dust Shroud', colorHex: 0xf59e0b },
  { name: 'Emerald Lagoon Cloud', colorHex: 0x10b981 },
  { name: 'Magenta Rift Mist', colorHex: 0xe879f9 },
];

const DERELICT_NAMES = [
  'Kestrel Halo Ruin',
  'Precursor Ring Fragment',
  'Shattered Gate Relic',
  'Bastion Orbital Wreck',
  'Valkyrie Spine Hull',
  'Monolith Crown Debris',
];

const BLACK_HOLE_COUNT = 4; // 4 / 64 systems
const PULSAR_COUNT = 3; // 3 / 64 systems
const COMET_COUNT = 10;
const NEBULA_COUNT = 18;
const DERELICT_COUNT = 10;

interface SectorPhenomenaTable {
  seed: number;
  stellarClasses: Map<number, StellarClass>;
  anomalies: Map<
    number,
    {
      type: SpaceAnomalyType;
      slot: number;
    }
  >;
}

let cachedPhenomenaTable: SectorPhenomenaTable | null = null;

function phenomenaRand(seed: number): () => number {
  let a = (seed ^ 0x51f29a3b) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffledIndices(rand: () => number, totalSystems = 64): number[] {
  const pool: number[] = [];
  for (let i = 1; i < totalSystems; i++) {
    pool.push(i);
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool;
}

function getSectorPhenomenaTable(seed: number): SectorPhenomenaTable {
  if (cachedPhenomenaTable && cachedPhenomenaTable.seed === seed) {
    return cachedPhenomenaTable;
  }

  const rand = phenomenaRand(seed);
  const stellarPool = shuffledIndices(rand);
  const stellarClasses = new Map<number, StellarClass>();

  for (let i = 0; i < BLACK_HOLE_COUNT && i < stellarPool.length; i++) {
    stellarClasses.set(stellarPool[i], 'black_hole');
  }
  for (
    let i = BLACK_HOLE_COUNT;
    i < BLACK_HOLE_COUNT + PULSAR_COUNT && i < stellarPool.length;
    i++
  ) {
    stellarClasses.set(stellarPool[i], 'pulsar');
  }

  const anomalyPool = shuffledIndices(rand);
  const anomalies = new Map<number, { type: SpaceAnomalyType; slot: number }>();
  let cursor = 0;

  for (let slot = 0; slot < COMET_COUNT && cursor < anomalyPool.length; slot++, cursor++) {
    anomalies.set(anomalyPool[cursor], { type: 'comet', slot });
  }
  for (let slot = 0; slot < NEBULA_COUNT && cursor < anomalyPool.length; slot++, cursor++) {
    anomalies.set(anomalyPool[cursor], { type: 'nebula', slot });
  }
  for (let slot = 0; slot < DERELICT_COUNT && cursor < anomalyPool.length; slot++, cursor++) {
    anomalies.set(anomalyPool[cursor], { type: 'derelict', slot });
  }

  cachedPhenomenaTable = { seed, stellarClasses, anomalies };
  return cachedPhenomenaTable;
}

/**
 * Deterministically distributes exotic star classes (4 Black Holes, 3 Pulsars)
 * and space anomalies (10 Ice Comets, 18 Nebulae, 10 Ancient Derelict Rings)
 * across systems 1..63 per sector seed while keeping the starter system (index 0) safe.
 */
export function assignSystemPhenomena(
  index: number,
  _economy: EconomyType,
  seed = 1984
): SystemPhenomenaAssignment {
  if (index === 0) {
    return { stellarClass: 'standard', anomalyType: null };
  }

  const table = getSectorPhenomenaTable(seed);
  const stellarClass: StellarClass = table.stellarClasses.get(index) ?? 'standard';
  const anomaly = table.anomalies.get(index);

  if (!anomaly) {
    return { stellarClass, anomalyType: null };
  }

  if (anomaly.type === 'comet') {
    return {
      stellarClass,
      anomalyType: 'comet',
      anomalyName: COMET_NAMES[(anomaly.slot + seed) % COMET_NAMES.length],
      anomalyPaletteHex: 0x67e8f9,
    };
  }

  if (anomaly.type === 'derelict') {
    return {
      stellarClass,
      anomalyType: 'derelict',
      anomalyName: DERELICT_NAMES[(anomaly.slot + seed) % DERELICT_NAMES.length],
      anomalyPaletteHex: 0xf59e0b,
    };
  }

  const spec = NEBULA_SPECS[(anomaly.slot + seed) % NEBULA_SPECS.length];
  return {
    stellarClass,
    anomalyType: 'nebula',
    anomalyName: spec.name,
    anomalyPaletteHex: spec.colorHex,
  };
}

export interface GravityPullResult {
  active: boolean;
  distanceMeters: number;
  pullAccelMps2: number;
  pullStrengthPct: number;
  insideEventHorizon: boolean;
  deltaVel: Vec3Like;
}

export function computeBlackHoleGravityPull(params: {
  shipPos: Vec3Like;
  singularityPos: Vec3Like;
  stellarClass: StellarClass;
  dt: number;
  pullRadiusM?: number;
  eventHorizonRadiusM?: number;
  maxAccelMps2?: number;
}): GravityPullResult {
  const {
    shipPos,
    singularityPos,
    stellarClass,
    dt,
    pullRadiusM = BLACK_HOLE_PULL_RADIUS_M,
    eventHorizonRadiusM = BLACK_HOLE_EVENT_HORIZON_M,
    maxAccelMps2 = BLACK_HOLE_GRAVITY_MAX_ACCEL,
  } = params;

  const dx = singularityPos.x - shipPos.x;
  const dy = singularityPos.y - shipPos.y;
  const dz = singularityPos.z - shipPos.z;
  const dist = Math.hypot(dx, dy, dz);

  if (stellarClass !== 'black_hole' || dist > pullRadiusM || dist < 0.001) {
    return {
      active: false,
      distanceMeters: dist,
      pullAccelMps2: 0,
      pullStrengthPct: 0,
      insideEventHorizon: false,
      deltaVel: { x: 0, y: 0, z: 0 },
    };
  }

  const span = Math.max(100, pullRadiusM - eventHorizonRadiusM);
  const clamped = Math.max(0, Math.min(1, 1 - (dist - eventHorizonRadiusM) / span));
  const curve = clamped * clamped;
  const pullAccelMps2 = Math.round((22 + curve * maxAccelMps2) * 10) / 10;
  const invDist = 1 / dist;

  return {
    active: true,
    distanceMeters: dist,
    pullAccelMps2,
    pullStrengthPct: Math.min(1, Math.max(0.08, curve)),
    insideEventHorizon: dist <= eventHorizonRadiusM,
    deltaVel: {
      x: dx * invDist * pullAccelMps2 * dt,
      y: dy * invDist * pullAccelMps2 * dt,
      z: dz * invDist * pullAccelMps2 * dt,
    },
  };
}

export interface CometFractureResult {
  nextHp: number;
  shattered: boolean;
  spawnCanister: boolean;
  commodityId: 'platinum' | 'luxury_goods' | 'palladium';
  bountyCredits: number;
  nextMilestoneIndex: number;
}

export function evaluateCometFractureHit(params: {
  hp: number;
  maxHp: number;
  damage: number;
  milestoneIndex: number;
  systemSeed: number;
}): CometFractureResult {
  const { hp, maxHp, damage, milestoneIndex, systemSeed } = params;
  const nextHp = Math.max(0, hp - damage);
  const shattered = nextHp <= 0;
  const ratio = maxHp > 0 ? nextHp / maxHp : 0;

  // Release high-value cryo-ores at 70%, 35%, and final shatter
  const thresholds = [0.7, 0.35, 0];
  let nextMilestone = milestoneIndex;
  let spawnCanister = false;
  while (nextMilestone < thresholds.length && ratio <= thresholds[nextMilestone]) {
    spawnCanister = true;
    nextMilestone++;
  }

  const table: Array<'platinum' | 'luxury_goods' | 'palladium'> = [
    'platinum',
    'luxury_goods',
    'palladium',
  ];
  const commodityId = table[(systemSeed + nextMilestone) % table.length];
  const bountyCredits = shattered ? 95 : 42;

  return {
    nextHp,
    shattered,
    spawnCanister,
    commodityId,
    bountyCredits,
    nextMilestoneIndex: nextMilestone,
  };
}

export function markSystemDiscovered(
  discoveredIds: string[] | undefined,
  systemId: string
): { nextIds: string[]; isNewlyDiscovered: boolean } {
  const existing = discoveredIds && discoveredIds.length > 0 ? discoveredIds : ['sys-0'];
  if (existing.includes(systemId)) {
    return { nextIds: existing, isNewlyDiscovered: false };
  }
  return {
    nextIds: [...existing, systemId],
    isNewlyDiscovered: true,
  };
}

export interface VisiblePhenomenaInfo {
  isDiscovered: boolean;
  hasExoticFeature: boolean;
  stellarLabel: string;
  anomalyLabel: string | null;
  summaryLabel: string;
}

export function getVisibleSystemPhenomena(
  system: Pick<
    StarSystem,
    'id' | 'stellarClass' | 'anomalyType' | 'anomalyName' | 'starType' | 'binaryCompanion'
  > & { index?: number },
  discoveredIds: string[] | undefined
): VisiblePhenomenaInfo {
  const isDiscovered = (discoveredIds ?? ['sys-0']).includes(system.id);

  if (!isDiscovered) {
    return {
      isDiscovered: false,
      hasExoticFeature: false,
      stellarLabel: 'Uncharted',
      anomalyLabel: null,
      summaryLabel: 'Uncharted — Scan on Arrival',
    };
  }

  const stellarLabel =
    system.stellarClass === 'black_hole'
      ? 'Black Hole Singularity'
      : system.stellarClass === 'pulsar'
        ? 'Spinning Pulsar'
        : formatStarTypeLabel({
            index: system.index ?? 0,
            stellarClass: system.stellarClass,
            starType: system.starType,
            binaryCompanion: system.binaryCompanion,
          });

  const anomalyLabel =
    system.anomalyType === 'comet'
      ? system.anomalyName ?? 'Ice Comet'
      : system.anomalyType === 'nebula'
        ? system.anomalyName ?? 'Emission Nebula'
        : system.anomalyType === 'derelict'
          ? system.anomalyName ?? 'Ancient Derelict'
          : null;

  const hasExoticFeature =
    system.stellarClass !== 'standard' || system.anomalyType !== null;

  const summaryLabel = anomalyLabel
    ? system.stellarClass === 'standard'
      ? anomalyLabel
      : `${stellarLabel} · ${anomalyLabel}`
    : stellarLabel;

  return {
    isDiscovered: true,
    hasExoticFeature,
    stellarLabel,
    anomalyLabel,
    summaryLabel,
  };
}
