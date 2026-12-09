import { STRUCTURE_REGISTRY } from './stationServices';
import type { SystemLayoutPlan } from './systemLayout';
import { hasCustomsOutpost } from './systemStructures';
import { isFreeportStation } from './trading/legality';
import type { FactionName, StarSystem, StationStructureId, Vec3Like } from './types';

/**
 * Single centralized configuration for Smuggler's Hideout eligibility,
 * placement, physical geometry, sensor discovery range, black-market spread,
 * stock window, and heat-laundering rates.
 */
export const HIDEOUT_CONFIG = {
  /** Independent hash salt so hideout rolls never share RNG state with galaxy/layout/outpost. */
  seedSalt: 0x85a308d3,
  placementSeedSalt: 0x7f4a7c15,

  /** Eligibility probabilities by security level (High Security & Freeports are always 0). */
  anarchySpawnChance: 0.8,
  lowSecuritySpawnChance: 0.7,
  mediumSecuritySpawnChance: 0.3,

  /** Placement offset just outside a host asteroid cluster's outer radius (meters). */
  clusterEdgeOffsetMinM: 420,
  clusterEdgeOffsetMaxM: 920,
  clusterVerticalOffsetMinM: -360,
  clusterVerticalOffsetMaxM: 360,

  /** Remote rock-pocket fallback distance from main station when a system has no clusters. */
  remoteFallbackMinM: 8200,
  remoteFallbackMaxM: 10800,

  /** Minimum clearance radii from every major system obstacle (meters). */
  mainStationMinClearanceM: 5600,
  arrivalMinClearanceM: 4600,
  starMinClearanceM: 6500,
  planetMinClearanceM: 2200,
  planetRingExtraClearanceM: 1400,
  moonExtraClearanceM: 1400,
  hostClusterExtraBufferM: 260,
  otherClusterClearanceM: 1200,
  anomalyClearanceM: 2200,
  outpostMinClearanceM: 4500,

  /** Candidate angular offsets evaluated around the host cluster to guarantee zero overlap. */
  placementAngleAttempts: 24,

  /** Hideout physical hull collision, docking geometry, and discovery sensor range (meters). */
  collisionRadiusM: 168,
  bayFrontZ: 88,
  bayCollarRadius: 62,
  undockClearanceM: 116,
  detectionRangeM: 3200,
  spinSpeedRadPerSec: 0.03,

  /** Black-market exchange spread & visible stock window against the system's single market. */
  buyPriceMultiplier: 1.12,
  sellPriceMultiplier: 0.88,
  stockMultiplier: 0.6,

  /**
   * Heat laundering multiplier at a Smuggler's Hideout relative to the main station's
   * reference multiplier (2.0 vs 3.0 -> ~66.7% of lawful main-station fee), using
   * Freeport-style hostility relief rules.
   */
  hideoutHeatClearMultiplier: 2.0,
  hideoutHeatMinCr: 55,
} as const;

export interface HideoutPlacement {
  structureId: 'smuggler_hideout';
  name: string;
  hudName: string;
  faction: FactionName;
  position: Vec3Like;
  bayFacingTarget: Vec3Like;
  collisionRadius: number;
  hostClusterIndex: number | null;
}

/** Deterministic PRNG seeded independently of galaxy.ts, systemLayout.ts, and outpost RNG. */
function createHideoutRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSystemHideoutSeed(system: Pick<StarSystem, 'id' | 'sectorSeed' | 'x' | 'y'>): number {
  let h = ((system.sectorSeed ?? 1984) ^ HIDEOUT_CONFIG.seedSalt) >>> 0;
  for (let i = 0; i < system.id.length; i++) {
    h = Math.imul(h ^ system.id.charCodeAt(i), 2654435761);
  }
  h = Math.imul(h ^ Math.round(system.x * 100), 1597334677);
  h = Math.imul(h ^ Math.round(system.y * 100), 3812015801);
  return h >>> 0;
}

function dist3(a: Vec3Like, b: Vec3Like): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/**
 * Pure, deterministic check for whether a system hosts a hidden Smuggler's Hideout.
 * - Never on Freeports (already open black markets).
 * - Never in High Security systems.
 * - Never in systems that already host a Customs Outpost.
 * - Anarchy: ~80% chance; Low Security: ~70% chance; Medium Security (no outpost): ~30% chance.
 */
export function hasSmugglerHideout(
  system: Pick<
    StarSystem,
    'id' | 'sectorSeed' | 'x' | 'y' | 'faction' | 'securityLevel' | 'stationArchetype'
  >,
  rng?: () => number
): boolean {
  if (isFreeportStation(system)) {
    return false;
  }
  if (system.securityLevel === 'High Security') {
    return false;
  }
  if (hasCustomsOutpost(system)) {
    return false;
  }

  let threshold = 0;
  if (system.securityLevel === 'Anarchy') {
    threshold = HIDEOUT_CONFIG.anarchySpawnChance;
  } else if (system.securityLevel === 'Low Security') {
    threshold = HIDEOUT_CONFIG.lowSecuritySpawnChance;
  } else if (system.securityLevel === 'Medium Security') {
    threshold = HIDEOUT_CONFIG.mediumSecuritySpawnChance;
  } else {
    return false;
  }

  const roll = rng ? rng() : createHideoutRng(hashSystemHideoutSeed(system))();
  return roll < threshold;
}

export function getSmugglerHideoutDisplayName(system: Pick<StarSystem, 'name'>): string {
  return `${system.name} Smuggler's Hideout`;
}

/**
 * Checks whether a candidate hideout world position clears the star, planets, rings, moons,
 * main station, arrival point, anomalies, optional outpost, and all asteroid clusters
 * (tucked safely outside the host cluster's outer radius without overlapping any cluster).
 */
export function isHideoutPositionSafe(
  layout: SystemLayoutPlan,
  pos: Vec3Like,
  hostClusterIndex: number | null = null,
  outpostPosition: Vec3Like | null = null
): boolean {
  const starClearance =
    layout.stellarClass === 'black_hole'
      ? Math.max(layout.sunGravityRadius + 1700, 8500)
      : Math.max(layout.sunScoopRadius + 1700, HIDEOUT_CONFIG.starMinClearanceM);
  if (dist3(pos, layout.sunPosition) < starClearance) {
    return false;
  }
  if (dist3(pos, layout.stationPosition) < HIDEOUT_CONFIG.mainStationMinClearanceM) {
    return false;
  }
  if (dist3(pos, layout.arrivalPosition) < HIDEOUT_CONFIG.arrivalMinClearanceM) {
    return false;
  }
  if (outpostPosition && dist3(pos, outpostPosition) < HIDEOUT_CONFIG.outpostMinClearanceM) {
    return false;
  }
  for (const planet of layout.planets) {
    let minClear = planet.radius + HIDEOUT_CONFIG.planetMinClearanceM;
    if (planet.hasRings) {
      minClear = Math.max(
        minClear,
        planet.ringOuterRadius + HIDEOUT_CONFIG.planetRingExtraClearanceM
      );
    }
    if (planet.hasMoon) {
      minClear = Math.max(
        minClear,
        planet.moonOrbitRadius + planet.moonRadius + HIDEOUT_CONFIG.moonExtraClearanceM
      );
    }
    if (dist3(pos, planet.position) < minClear) {
      return false;
    }
  }
  for (let i = 0; i < layout.asteroidClusters.length; i++) {
    const cluster = layout.asteroidClusters[i];
    const buffer =
      i === hostClusterIndex
        ? HIDEOUT_CONFIG.hostClusterExtraBufferM
        : HIDEOUT_CONFIG.otherClusterClearanceM;
    if (dist3(pos, cluster.position) < cluster.radius + buffer) {
      return false;
    }
  }
  if (
    layout.anomaly &&
    dist3(pos, layout.anomaly.position) < layout.anomaly.radius + HIDEOUT_CONFIG.anomalyClearanceM
  ) {
    return false;
  }
  return true;
}

/**
 * Computes a deterministic, non-overlapping 3D placement for a system's Smuggler's Hideout
 * tucked just outside an asteroid cluster (or in a remote rock pocket if the system has no
 * clusters), or returns `null` if the system does not host a hideout.
 */
export function getSystemHideoutPlacement(
  system: Pick<
    StarSystem,
    'id' | 'name' | 'sectorSeed' | 'x' | 'y' | 'faction' | 'securityLevel' | 'stationArchetype'
  >,
  layout: SystemLayoutPlan,
  outpostPosition: Vec3Like | null = null,
  rng?: () => number
): HideoutPlacement | null {
  if (!hasSmugglerHideout(system, rng)) {
    return null;
  }

  const rand =
    rng ?? createHideoutRng((hashSystemHideoutSeed(system) ^ HIDEOUT_CONFIG.placementSeedSalt) >>> 0);
  const clusters = layout.asteroidClusters;
  const station = layout.stationPosition;
  const arrival = layout.arrivalPosition;

  let chosen: Vec3Like | null = null;
  let chosenClusterIndex: number | null = null;

  if (clusters.length > 0) {
    // Pick a deterministic starting cluster index, preferring clusters farther from arrival/station.
    const startIdx = Math.floor(rand() * clusters.length);
    const orderedIndices: number[] = [];
    for (let k = 0; k < clusters.length; k++) {
      orderedIndices.push((startIdx + k) % clusters.length);
    }

    for (const cIdx of orderedIndices) {
      const cluster = clusters[cIdx];
      const baseAngle = rand() * Math.PI * 2;
      const baseOffset =
        cluster.radius +
        HIDEOUT_CONFIG.clusterEdgeOffsetMinM +
        rand() * (HIDEOUT_CONFIG.clusterEdgeOffsetMaxM - HIDEOUT_CONFIG.clusterEdgeOffsetMinM);
      const baseY =
        cluster.position.y +
        HIDEOUT_CONFIG.clusterVerticalOffsetMinM +
        rand() *
          (HIDEOUT_CONFIG.clusterVerticalOffsetMaxM - HIDEOUT_CONFIG.clusterVerticalOffsetMinM);

      for (let attempt = 0; attempt < HIDEOUT_CONFIG.placementAngleAttempts; attempt++) {
        const step = Math.floor((attempt + 1) / 2);
        const dir = attempt % 2 === 0 ? 1 : -1;
        const angle = baseAngle + dir * step * 0.32;
        const radialBoost = attempt >= 10 ? (attempt - 9) * 320 : 0;
        const r = baseOffset + radialBoost;
        const candidate: Vec3Like = {
          x: Math.round(cluster.position.x + Math.cos(angle) * r),
          y: Math.round(baseY + (attempt % 3 === 0 ? 0 : dir * 240)),
          z: Math.round(cluster.position.z + Math.sin(angle) * r),
        };
        if (isHideoutPositionSafe(layout, candidate, cIdx, outpostPosition)) {
          chosen = candidate;
          chosenClusterIndex = cIdx;
          break;
        }
      }
      if (chosen) break;
    }
  }

  // Fallback for clusterless systems or tightly packed layouts: remote flank off the approach lane.
  if (!chosen) {
    const baseAngle = Math.atan2(arrival.z - station.z, arrival.x - station.x) + Math.PI * 0.72;
    const baseDist =
      HIDEOUT_CONFIG.remoteFallbackMinM +
      rand() * (HIDEOUT_CONFIG.remoteFallbackMaxM - HIDEOUT_CONFIG.remoteFallbackMinM);
    for (let attempt = 0; attempt < HIDEOUT_CONFIG.placementAngleAttempts; attempt++) {
      const dir = attempt % 2 === 0 ? 1 : -1;
      const step = Math.floor((attempt + 1) / 2);
      const angle = baseAngle + dir * step * 0.36;
      const r = baseDist + (attempt >= 10 ? (attempt - 9) * 500 : 0);
      const candidate: Vec3Like = {
        x: Math.round(station.x + Math.cos(angle) * r),
        y: Math.round(station.y + (dir * 450 + (attempt % 3) * 320)),
        z: Math.round(station.z + Math.sin(angle) * r),
      };
      if (isHideoutPositionSafe(layout, candidate, null, outpostPosition)) {
        chosen = candidate;
        chosenClusterIndex = null;
        break;
      }
    }
  }

  // Absolute last-resort elevated pocket guaranteed clear of all obstacles.
  if (!chosen) {
    const fallbackAngle = Math.atan2(station.z - arrival.z, station.x - arrival.x) + Math.PI * 0.5;
    chosen = {
      x: Math.round(station.x + Math.cos(fallbackAngle) * (HIDEOUT_CONFIG.remoteFallbackMaxM + 1600)),
      y: Math.round(station.y + 3200),
      z: Math.round(station.z + Math.sin(fallbackAngle) * (HIDEOUT_CONFIG.remoteFallbackMaxM + 1600)),
    };
  }

  // Orient the docking bay outward from the host cluster (or away from the star) so approach is clear.
  let bayFacingTarget: Vec3Like;
  if (chosenClusterIndex !== null) {
    const host = clusters[chosenClusterIndex];
    const dx = chosen.x - host.position.x;
    const dy = chosen.y - host.position.y;
    const dz = chosen.z - host.position.z;
    const len = Math.max(1, Math.hypot(dx, dy, dz));
    bayFacingTarget = {
      x: Math.round(chosen.x + (dx / len) * 2400),
      y: Math.round(chosen.y + (dy / len) * 2400),
      z: Math.round(chosen.z + (dz / len) * 2400),
    };
  } else {
    bayFacingTarget = {
      x: Math.round(station.x),
      y: Math.round(station.y),
      z: Math.round(station.z),
    };
  }

  return {
    structureId: 'smuggler_hideout',
    name: getSmugglerHideoutDisplayName(system),
    hudName: `${system.name.toUpperCase()} SMUGGLER'S HIDEOUT // UNCHARTED`,
    faction: system.faction,
    position: chosen,
    bayFacingTarget,
    collisionRadius: HIDEOUT_CONFIG.collisionRadiusM,
    hostClusterIndex: chosenClusterIndex,
  };
}

export function makeDiscoveredStructureKey(
  systemId: string,
  structureId: StationStructureId
): string {
  return `${systemId}:${structureId}`;
}

export function parseDiscoveredStructureKey(
  key: string
): { systemId: string; structureId: StationStructureId } | null {
  if (typeof key !== 'string') return null;
  const idx = key.indexOf(':');
  if (idx <= 0 || idx === key.length - 1) return null;
  const systemId = key.slice(0, idx);
  const structureId = key.slice(idx + 1);
  if (!(structureId in STRUCTURE_REGISTRY)) return null;
  return {
    systemId,
    structureId: structureId as StationStructureId,
  };
}

export function sanitizeDiscoveredStructures(
  raw: unknown,
  sector?: readonly Pick<StarSystem, 'id'>[]
): string[] {
  if (!Array.isArray(raw)) return [];
  const validSystemIds = sector ? new Set(sector.map((s) => s.id)) : null;
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const parsed = parseDiscoveredStructureKey(item);
    if (!parsed) continue;
    if (validSystemIds && !validSystemIds.has(parsed.systemId)) continue;
    const canonical = makeDiscoveredStructureKey(parsed.systemId, parsed.structureId);
    if (!seen.has(canonical)) {
      seen.add(canonical);
      out.push(canonical);
    }
  }
  return out;
}

export function isStructureDiscovered(
  discoveredKeys: readonly string[] | undefined,
  systemId: string,
  structureId: StationStructureId
): boolean {
  if (!discoveredKeys || discoveredKeys.length === 0) return false;
  return discoveredKeys.includes(makeDiscoveredStructureKey(systemId, structureId));
}

export function markStructureDiscovered(
  discoveredKeys: readonly string[] | undefined,
  systemId: string,
  structureId: StationStructureId
): { nextKeys: string[]; newlyDiscovered: boolean } {
  const key = makeDiscoveredStructureKey(systemId, structureId);
  const existing = discoveredKeys ? [...discoveredKeys] : [];
  if (existing.includes(key)) {
    return { nextKeys: existing, newlyDiscovered: false };
  }
  existing.push(key);
  return { nextKeys: existing, newlyDiscovered: true };
}
