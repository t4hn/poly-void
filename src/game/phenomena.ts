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

const BLACK_HOLE_INDICES = new Set([4, 13, 37, 55]); // 4 / 64 systems
const PULSAR_INDICES = new Set([6, 19, 44]); // 3 / 64 systems

// Exact anomaly placements across indices 1..63 (disjoint sets):
// 10 Comets, 18 Nebulae, 10 Ancient Derelicts
const COMET_INDICES = [6, 10, 16, 22, 24, 31, 40, 47, 51, 58];
const NEBULA_INDICES = [3, 8, 11, 14, 18, 23, 26, 29, 33, 37, 41, 45, 48, 52, 56, 59, 61, 63];
const DERELICT_INDICES = [4, 9, 15, 21, 28, 34, 44, 49, 54, 60];

/**
 * Deterministically distributes exotic star classes (4 Black Holes, 3 Pulsars)
 * and space anomalies (10 Ice Comets, 18 Nebulae, 10 Ancient Derelict Rings)
 * across the 64-system sector while keeping Lave (index 0) standard.
 */
export function assignSystemPhenomena(
  index: number,
  _economy: EconomyType,
  seed = 1984
): SystemPhenomenaAssignment {
  if (index === 0) {
    return { stellarClass: 'standard', anomalyType: null };
  }

  const stellarClass: StellarClass = BLACK_HOLE_INDICES.has(index)
    ? 'black_hole'
    : PULSAR_INDICES.has(index)
      ? 'pulsar'
      : 'standard';

  const cometSlot = COMET_INDICES.indexOf(index);
  if (cometSlot !== -1) {
    return {
      stellarClass,
      anomalyType: 'comet',
      anomalyName: COMET_NAMES[cometSlot === 0 ? 0 : (cometSlot + seed) % COMET_NAMES.length],
      anomalyPaletteHex: 0x67e8f9,
    };
  }

  const derelictSlot = DERELICT_INDICES.indexOf(index);
  if (derelictSlot !== -1) {
    const name =
      index === 4
        ? DERELICT_NAMES[0]
        : index === 44
          ? DERELICT_NAMES[2]
          : index === 60
            ? DERELICT_NAMES[1]
            : DERELICT_NAMES[(derelictSlot + seed) % DERELICT_NAMES.length];
    return {
      stellarClass,
      anomalyType: 'derelict',
      anomalyName: name,
      anomalyPaletteHex: 0xf59e0b,
    };
  }

  const nebulaSlot = NEBULA_INDICES.indexOf(index);
  if (nebulaSlot !== -1) {
    const spec =
      index === 3
        ? NEBULA_SPECS[0]
        : index === 29
          ? NEBULA_SPECS[1]
          : index === 37
            ? NEBULA_SPECS[2]
            : NEBULA_SPECS[(nebulaSlot + seed) % NEBULA_SPECS.length];
    return {
      stellarClass,
      anomalyType: 'nebula',
      anomalyName: spec.name,
      anomalyPaletteHex: spec.colorHex,
    };
  }

  return { stellarClass, anomalyType: null };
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
