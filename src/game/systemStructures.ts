import type { FactionName, StarSystem, StationStructureId, Vec3Like } from './types';
import type { SystemLayoutPlan } from './systemLayout';
import {
  getSmugglerHideoutDisplayName,
  hasSmugglerHideout,
  isStructureDiscovered,
} from './hideoutStructures';
import { isFreeportStation } from './trading/legality';

/**
 * Single centralized configuration for Customs Outpost eligibility, placement,
 * docking geometry, warrant clearance pricing, and patrol integration.
 */
export const OUTPOST_CONFIG = {
  /** Probability that a lawful Medium Security system hosts a Customs Outpost. */
  mediumSecuritySpawnChance: 0.5,

  /** Orbit distance range from the main orbital station (meters). */
  orbitDistanceFromStationMinM: 5800,
  orbitDistanceFromStationMaxM: 7400,

  /** Vertical offset relative to the main station orbital plane (meters). */
  orbitVerticalOffsetMinM: -620,
  orbitVerticalOffsetMaxM: 620,

  /** Minimum clearance radii from every major system obstacle (meters). */
  mainStationMinClearanceM: 5200,
  arrivalMinClearanceM: 4200,
  starMinClearanceM: 6500,
  planetMinClearanceM: 2200,
  planetRingExtraClearanceM: 1400,
  moonExtraClearanceM: 1400,
  asteroidClusterClearanceM: 2600,
  anomalyClearanceM: 2200,

  /** Candidate angular offsets evaluated to guarantee zero overlap. */
  placementAngleAttempts: 18,

  /** Outpost physical hull collision & docking geometry constants. */
  collisionRadiusM: 205,
  bayFrontZ: 96,
  bayCollarRadius: 68,
  dockApproachHailRangeM: 3600,
  massLockClearanceM: 3000,
  autoDockMaxRangeM: 2000,
  undockClearanceM: 122,

  /**
   * Warrant settlement rate multiplier at a Customs Outpost vs the main-station
   * reference multiplier (2.2 vs 3.0 -> ~73.3% of main station lawful fee).
   */
  outpostWarrantClearMultiplier: 2.2,
  mainStationWarrantReferenceMultiplier: 3.0,
  outpostWarrantMinCr: 60,

  /** Patrol integration: Customs Zone scan pressure & outpost-anchored spawns. */
  customsZoneRadiusM: 4500,
  customsZoneScanMultiplier: 1.25,
  patrolOutpostSpawnMinDistM: 650,
  patrolOutpostSpawnMaxDistM: 1350,
  patrolOutpostAnchorMaxRangeM: 6800,
} as const;

export interface SystemStructureSummary {
  id: StationStructureId;
  label: string;
  name: string;
  faction: FactionName;
}

export interface OutpostPlacement {
  structureId: 'customs_outpost';
  name: string;
  hudName: string;
  faction: FactionName;
  position: Vec3Like;
  bayFacingTarget: Vec3Like;
  collisionRadius: number;
}

/** Deterministic PRNG seeded independently of galaxy.ts and systemLayout.ts. */
function createOutpostRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSystemOutpostSeed(system: Pick<StarSystem, 'id' | 'sectorSeed' | 'x' | 'y'>): number {
  let h = (system.sectorSeed ?? 1984) ^ 0x9e3779b9;
  for (let i = 0; i < system.id.length; i++) {
    h = Math.imul(h ^ system.id.charCodeAt(i), 16777619);
  }
  h = Math.imul(h ^ Math.round(system.x * 100), 2246822519);
  h = Math.imul(h ^ Math.round(system.y * 100), 3266489917);
  return h >>> 0;
}

function dist3(a: Vec3Like, b: Vec3Like): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/**
 * Pure, deterministic check for whether a system hosts a Customs Outpost.
 * - Lawful factions only (excludes The Unaligned and Freeport stations).
 * - High Security: always present.
 * - Medium Security: deterministic ~50% roll (independent of galaxy RNG).
 * - Low Security & Anarchy: never present.
 */
export function hasCustomsOutpost(
  system: Pick<
    StarSystem,
    'id' | 'sectorSeed' | 'x' | 'y' | 'faction' | 'securityLevel' | 'stationArchetype'
  >,
  rng?: () => number
): boolean {
  if (system.faction === 'The Unaligned' || isFreeportStation(system)) {
    return false;
  }
  if (system.securityLevel === 'High Security') {
    return true;
  }
  if (system.securityLevel === 'Medium Security') {
    const roll = rng ? rng() : createOutpostRng(hashSystemOutpostSeed(system))();
    return roll < OUTPOST_CONFIG.mediumSecuritySpawnChance;
  }
  return false;
}

export function getCustomsOutpostDisplayName(system: Pick<StarSystem, 'name'>): string {
  return `${system.name} Customs Outpost`;
}

/**
 * Returns the deterministic list of dockable structures present in a system.
 * The main `orbital_station` is always first; `customs_outpost` is appended when eligible.
 */
export function getSystemStructures(
  system: Pick<
    StarSystem,
    | 'id'
    | 'name'
    | 'sectorSeed'
    | 'x'
    | 'y'
    | 'faction'
    | 'securityLevel'
    | 'stationArchetype'
    | 'stationName'
  >,
  rng?: () => number,
  options?: { includeHidden?: boolean; discoveredStructures?: readonly string[] }
): SystemStructureSummary[] {
  const structures: SystemStructureSummary[] = [
    {
      id: 'orbital_station',
      label: 'Orbital Station',
      name: system.stationName,
      faction: system.faction,
    },
  ];

  if (hasCustomsOutpost(system, rng)) {
    structures.push({
      id: 'customs_outpost',
      label: 'Customs Outpost',
      name: getCustomsOutpostDisplayName(system),
      faction: system.faction,
    });
  }

  if (
    hasSmugglerHideout(system) &&
    (options?.includeHidden ||
      isStructureDiscovered(options?.discoveredStructures, system.id, 'smuggler_hideout'))
  ) {
    structures.push({
      id: 'smuggler_hideout',
      label: "Smuggler's Hideout",
      name: getSmugglerHideoutDisplayName(system),
      faction: system.faction,
    });
  }

  return structures;
}

/**
 * Validates a saved or requested docked structure against the structures that
 * actually exist in `system`, falling back to `orbital_station` if unavailable.
 */
export function resolveDockedStructureForSystem(
  system: Pick<
    StarSystem,
    'id' | 'sectorSeed' | 'x' | 'y' | 'faction' | 'securityLevel' | 'stationArchetype'
  >,
  candidateStructureId?: StationStructureId | null,
  rng?: () => number
): StationStructureId {
  if (candidateStructureId === 'customs_outpost' && hasCustomsOutpost(system, rng)) {
    return 'customs_outpost';
  }
  if (candidateStructureId === 'smuggler_hideout' && hasSmugglerHideout(system, rng)) {
    return 'smuggler_hideout';
  }
  return 'orbital_station';
}

/** Checks whether a candidate outpost world position clears every obstacle in `layout`. */
export function isOutpostPositionSafe(layout: SystemLayoutPlan, pos: Vec3Like): boolean {
  const starClearance =
    layout.stellarClass === 'black_hole'
      ? Math.max(layout.sunGravityRadius + 1700, 8500)
      : Math.max(layout.sunScoopRadius + 1700, OUTPOST_CONFIG.starMinClearanceM);
  if (dist3(pos, layout.sunPosition) < starClearance) {
    return false;
  }
  if (dist3(pos, layout.stationPosition) < OUTPOST_CONFIG.mainStationMinClearanceM) {
    return false;
  }
  if (dist3(pos, layout.arrivalPosition) < OUTPOST_CONFIG.arrivalMinClearanceM) {
    return false;
  }
  for (const planet of layout.planets) {
    let minClear = planet.radius + OUTPOST_CONFIG.planetMinClearanceM;
    if (planet.hasRings) {
      minClear = Math.max(
        minClear,
        planet.ringOuterRadius + OUTPOST_CONFIG.planetRingExtraClearanceM
      );
    }
    if (planet.hasMoon) {
      minClear = Math.max(
        minClear,
        planet.moonOrbitRadius + planet.moonRadius + OUTPOST_CONFIG.moonExtraClearanceM
      );
    }
    if (dist3(pos, planet.position) < minClear) {
      return false;
    }
  }
  for (const cluster of layout.asteroidClusters) {
    if (dist3(pos, cluster.position) < cluster.radius + OUTPOST_CONFIG.asteroidClusterClearanceM) {
      return false;
    }
  }
  if (
    layout.anomaly &&
    dist3(pos, layout.anomaly.position) <
      layout.anomaly.radius + OUTPOST_CONFIG.anomalyClearanceM
  ) {
    return false;
  }
  return true;
}

/**
 * Computes a deterministic, non-overlapping 3D orbital placement for the system's
 * Customs Outpost, or `null` if the system does not host one.
 */
export function getSystemOutpostPlacement(
  system: Pick<
    StarSystem,
    'id' | 'name' | 'sectorSeed' | 'x' | 'y' | 'faction' | 'securityLevel' | 'stationArchetype'
  >,
  layout: SystemLayoutPlan,
  rng?: () => number
): OutpostPlacement | null {
  if (!hasCustomsOutpost(system, rng)) {
    return null;
  }

  const rand = rng ?? createOutpostRng(hashSystemOutpostSeed(system) ^ 0x517cc1b7);
  const station = layout.stationPosition;
  const arrival = layout.arrivalPosition;

  // Base direction from station toward arrival lane, then rotated to a flanking arc
  // so the outpost sits visually prominent off the approach corridor without blocking it.
  const toArrivalX = arrival.x - station.x;
  const toArrivalZ = arrival.z - station.z;
  const baseAngle = Math.atan2(toArrivalZ, toArrivalX);
  const sideSign = rand() < 0.5 ? 1 : -1;
  const preferredOffset = sideSign * (0.95 + rand() * 0.45); // ~54°..80° off approach vector
  const baseRadius =
    OUTPOST_CONFIG.orbitDistanceFromStationMinM +
    rand() *
      (OUTPOST_CONFIG.orbitDistanceFromStationMaxM - OUTPOST_CONFIG.orbitDistanceFromStationMinM);
  const baseY =
    station.y +
    OUTPOST_CONFIG.orbitVerticalOffsetMinM +
    rand() * (OUTPOST_CONFIG.orbitVerticalOffsetMaxM - OUTPOST_CONFIG.orbitVerticalOffsetMinM);

  let chosen: Vec3Like | null = null;
  const attempts = OUTPOST_CONFIG.placementAngleAttempts;

  for (let i = 0; i < attempts; i++) {
    const step = Math.floor((i + 1) / 2);
    const dir = i % 2 === 0 ? 1 : -1;
    const angle = baseAngle + preferredOffset + dir * step * 0.34;
    const radiusBoost = i >= 8 ? (i - 7) * 450 : 0;
    const r = baseRadius + radiusBoost;
    const candidate: Vec3Like = {
      x: Math.round(station.x + Math.cos(angle) * r),
      y: Math.round(baseY + (i % 3 === 0 ? 0 : dir * 320)),
      z: Math.round(station.z + Math.sin(angle) * r),
    };
    if (isOutpostPositionSafe(layout, candidate)) {
      chosen = candidate;
      break;
    }
  }

  // Absolute fallback if a densely packed exotic layout blocked all close angles:
  // place cleanly elevated above the approach lane midpoint.
  if (!chosen) {
    const fallbackAngle = baseAngle + sideSign * (Math.PI * 0.5);
    chosen = {
      x: Math.round(
        station.x + Math.cos(fallbackAngle) * (OUTPOST_CONFIG.orbitDistanceFromStationMaxM + 1400)
      ),
      y: Math.round(station.y + 2400),
      z: Math.round(
        station.z + Math.sin(fallbackAngle) * (OUTPOST_CONFIG.orbitDistanceFromStationMaxM + 1400)
      ),
    };
  }

  // Face the outpost's docking bay toward the midpoint between the main station and arrival lane
  const bayFacingTarget: Vec3Like = {
    x: Math.round((station.x + arrival.x) * 0.5),
    y: Math.round((station.y + arrival.y) * 0.5),
    z: Math.round((station.z + arrival.z) * 0.5),
  };

  return {
    structureId: 'customs_outpost',
    name: getCustomsOutpostDisplayName(system),
    hudName: `${system.name.toUpperCase()} CUSTOMS OUTPOST // ${system.faction.toUpperCase()}`,
    faction: system.faction,
    position: chosen,
    bayFacingTarget,
    collisionRadius: OUTPOST_CONFIG.collisionRadiusM,
  };
}

/** Returns true when `point` is inside the Customs Zone patrol radius of `outpostPosition`. */
export function isInsideCustomsZone(
  point: Vec3Like,
  outpostPosition: Vec3Like | null | undefined
): boolean {
  if (!outpostPosition) return false;
  return dist3(point, outpostPosition) <= OUTPOST_CONFIG.customsZoneRadiusM;
}
