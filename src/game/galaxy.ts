import { deriveSystemSecurityLevel } from './combat';
import { assignRegionalFactionAndStation } from './factions';
import { assignSystemPhenomena } from './phenomena';
import { deriveStarProfile } from './starCatalog';
import type { EconomyType, StarSystem } from './types';

export const MAX_JUMP_RANGE_LY = 7.0;
export const SECTOR_SYSTEM_COUNT = 64;
export const DEFAULT_SECTOR_SEED = 1984;

const SYSTEM_NAMES = [
  'Lave', 'Leesti', 'Zaonce', 'Diso', 'Riedquat', 'Tionisla', 'Orerve', 'Uszaa',
  'Quator', 'Orrere', 'Reorte', 'Teorge', 'Ceesxe', 'Xexedi', 'Isinor', 'Biarge',
  'Arque', 'Esuseku', 'Quphi', 'CD-51 102', 'Aona', 'Bemaera', 'Errius', 'Tibedied',
  'Atriso', 'Gerege', 'Zaatxe', 'Diusreza', 'Veis', 'Onrira', 'Anle', 'Rareri',
  'Ensoreus', 'Inera', 'Aronar', 'Larat', 'Esesla', 'Maesin', 'Sori', 'Cebetela',
  'Teraed', 'Uscela', 'Vebege', 'Xeaqu', 'Zediso', 'Azaqu', 'Isleta', 'Quince',
  'Solis', 'Vespera', 'Kestrel', 'Hyperion', 'Cygnus IX', 'Draconis', 'Ceres', 'Valhalla',
  'Meridian', 'Nautilus', 'Altair Prime', 'Lyra Gate', 'Ophiuchi', 'Kaelen', 'Vela Reach', 'Terminus',
];

const ECONOMIES: EconomyType[] = [
  'Rich Agricultural',
  'Rich Industrial',
  'High-Tech',
  'Mining',
  'Poor Agricultural',
  'Poor Industrial',
];

const SUN_PALETTES = [
  { core: 0xfff3d1, corona: 0xffd188, light: 0xffe7c2, css: '#ffd97d' }, // Yellow-Gold G-type
  { core: 0xe0f2fe, corona: 0x7dd3fc, light: 0xdbeafe, css: '#7dd3fc' }, // Blue-White A-type
  { core: 0xffedd5, corona: 0xfb923c, light: 0xfed7aa, css: '#fb923c' }, // Amber K-type
  { core: 0xfee2e2, corona: 0xf87171, light: 0xfecaca, css: '#f87171' }, // Crimson M-type
  { core: 0xfef9c3, corona: 0xfde047, light: 0xfef08a, css: '#fde047' }, // Bright F-type
  { core: 0xd1fae5, corona: 0x5eead4, light: 0xccfbf1, css: '#5eead4' }, // Teal White Dwarf
];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rollRandomSectorSeed(excludeSeed?: number): number {
  const min = 100000;
  const max = 999999;
  const span = max - min + 1;

  for (let attempt = 0; attempt < 16; attempt++) {
    let unit = Math.random();
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
      const buf = new Uint32Array(1);
      globalThis.crypto.getRandomValues(buf);
      unit = buf[0] / 4294967296;
    }
    const candidate = min + Math.floor(unit * span);
    if (candidate !== DEFAULT_SECTOR_SEED && candidate !== excludeSeed) {
      return candidate;
    }
  }
  return excludeSeed === 482910 ? 739104 : 482910;
}

function shuffleWithRand<T>(items: readonly T[], rand: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function distanceLY(a: Pick<StarSystem, 'x' | 'y'>, b: Pick<StarSystem, 'x' | 'y'>): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function canJumpToSystem(
  from: StarSystem,
  to: StarSystem,
  fuelLY: number,
  maxRangeLY = MAX_JUMP_RANGE_LY
): { ok: boolean; distance: number; reason?: string } {
  if (from.id === to.id) {
    return { ok: false, distance: 0, reason: 'CURRENT SYSTEM' };
  }
  const dist = Math.round(distanceLY(from, to) * 10) / 10;
  if (dist > maxRangeLY) {
    return { ok: false, distance: dist, reason: `OUT OF ${maxRangeLY.toFixed(1)} LY RANGE` };
  }
  if (dist > fuelLY + 0.001) {
    return { ok: false, distance: dist, reason: 'INSUFFICIENT FUEL' };
  }
  return { ok: true, distance: dist };
}

export function hasReachableNeighbor(
  current: StarSystem,
  systems: StarSystem[],
  fuelLY: number,
  maxRangeLY = MAX_JUMP_RANGE_LY
): boolean {
  return systems.some((s) => canJumpToSystem(current, s, fuelLY, maxRangeLY).ok);
}

export function findDistressRescueSystem(
  current: StarSystem,
  systems: StarSystem[],
  maxRangeLY = MAX_JUMP_RANGE_LY
): { system: StarSystem; distance: number } | null {
  const candidates = systems
    .filter((s) => s.id !== current.id)
    .map((s) => ({
      system: s,
      distance: Math.round(distanceLY(current, s) * 10) / 10,
    }))
    .filter((entry) => entry.distance <= maxRangeLY);

  if (candidates.length === 0) {
    const anyNeighbor = systems
      .filter((s) => s.id !== current.id)
      .map((s) => ({
        system: s,
        distance: Math.round(distanceLY(current, s) * 10) / 10,
      }))
      .sort((a, b) => a.distance - b.distance);
    return anyNeighbor[0] ?? null;
  }

  // Prefer a nearby low-tech / frontier agricultural or industrial world within range
  const lowTech = candidates
    .filter((c) => c.system.techLevel <= 6 || c.system.economy.startsWith('Poor'))
    .sort((a, b) => a.distance - b.distance);

  if (lowTech.length > 0) {
    return lowTech[0];
  }

  candidates.sort((a, b) => a.distance - b.distance);
  return candidates[0];
}

export interface RouteHopLeg {
  hopIndex: number;
  from: StarSystem;
  to: StarSystem;
  distanceLY: number;
  fuelBeforeLY: number;
  fuelAfterLY: number;
  needsRefuelAtFrom: boolean;
  fromIsBlackHole: boolean;
  fromCanSolarScoop: boolean;
  toIsAnarchy: boolean;
}

export interface MultiHopRoutePlan {
  reachable: boolean;
  startSystemId: string;
  destinationSystemId: string;
  systems: StarSystem[];
  legs: RouteHopLeg[];
  totalJumps: number;
  totalDistanceLY: number;
  nextHopSystem: StarSystem | null;
  refuelStopsRequired: number;
  hasBlackHoleStop: boolean;
  hasAnarchyStop: boolean;
  reason?: string;
}

function roundedDistanceLY(a: StarSystem, b: StarSystem): number {
  return Math.round(distanceLY(a, b) * 10) / 10;
}

export function planMultiHopRoute(
  start: StarSystem,
  destination: StarSystem,
  systems: StarSystem[],
  initialFuelLY: number,
  maxFuelLY = MAX_JUMP_RANGE_LY,
  discoveredSystemIds: string[] = ['sys-0'],
  hasFuelScoop = false
): MultiHopRoutePlan {
  if (start.id === destination.id) {
    return {
      reachable: false,
      startSystemId: start.id,
      destinationSystemId: destination.id,
      systems: [start],
      legs: [],
      totalJumps: 0,
      totalDistanceLY: 0,
      nextHopSystem: null,
      refuelStopsRequired: 0,
      hasBlackHoleStop: false,
      hasAnarchyStop: false,
      reason: 'CURRENT SYSTEM',
    };
  }

  const maxRange = Math.max(0.5, maxFuelLY);
  const byId = new Map<string, StarSystem>();
  for (const s of systems) byId.set(s.id, s);
  if (!byId.has(start.id)) byId.set(start.id, start);
  if (!byId.has(destination.id)) byId.set(destination.id, destination);

  const JUMP_WEIGHT = 100;
  const heuristic = (node: StarSystem): number => {
    const raw = distanceLY(node, destination);
    if (raw <= 0.001) return 0;
    const minExtraJumps = Math.floor(Math.max(0, raw - 0.05) / (maxRange + 0.05));
    return minExtraJumps * JUMP_WEIGHT + Math.max(0, raw - 0.4);
  };

  const openSet = new Set<string>([start.id]);
  const closedSet = new Set<string>();
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>([[start.id, 0]]);
  const fScore = new Map<string, number>([[start.id, heuristic(start)]]);

  let found = false;
  while (openSet.size > 0) {
    let currentId: string | null = null;
    let bestF = Infinity;
    for (const id of openSet) {
      const f = fScore.get(id) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        currentId = id;
      }
    }
    if (!currentId) break;
    if (currentId === destination.id) {
      found = true;
      break;
    }

    openSet.delete(currentId);
    closedSet.add(currentId);

    const currentNode = byId.get(currentId)!;
    const currentG = gScore.get(currentId) ?? Infinity;

    for (const neighbor of systems) {
      if (neighbor.id === currentId || closedSet.has(neighbor.id)) continue;
      const legDist = roundedDistanceLY(currentNode, neighbor);
      if (legDist > maxRange) continue;

      const tentativeG = currentG + JUMP_WEIGHT + legDist;
      const existingG = gScore.get(neighbor.id) ?? Infinity;
      if (tentativeG + 1e-6 < existingG) {
        cameFrom.set(neighbor.id, currentId);
        gScore.set(neighbor.id, tentativeG);
        fScore.set(neighbor.id, tentativeG + heuristic(neighbor));
        openSet.add(neighbor.id);
      }
    }
  }

  if (!found) {
    return {
      reachable: false,
      startSystemId: start.id,
      destinationSystemId: destination.id,
      systems: [start],
      legs: [],
      totalJumps: 0,
      totalDistanceLY: 0,
      nextHopSystem: null,
      refuelStopsRequired: 0,
      hasBlackHoleStop: false,
      hasAnarchyStop: false,
      reason: `NO ROUTE WITHIN ${maxRange.toFixed(1)} LY HOP LIMIT`,
    };
  }

  const path: StarSystem[] = [];
  let cursor: string | undefined = destination.id;
  while (cursor) {
    const node = byId.get(cursor);
    if (node) path.unshift(node);
    cursor = cameFrom.get(cursor);
  }

  const discoveredSet = new Set(discoveredSystemIds);
  const legs: RouteHopLeg[] = [];
  let simulatedFuel = Math.max(0, Math.min(maxRange, initialFuelLY));
  let totalDistance = 0;
  let refuelStopsRequired = 0;
  let hasBlackHoleStop = false;
  let hasAnarchyStop = false;

  for (let i = 0; i < path.length - 1; i++) {
    const from = path[i];
    const to = path[i + 1];
    const legDist = roundedDistanceLY(from, to);
    totalDistance += legDist;

    const fuelBeforeLY = Math.round(simulatedFuel * 10) / 10;
    const needsRefuelAtFrom = simulatedFuel + 0.001 < legDist;
    if (needsRefuelAtFrom) {
      refuelStopsRequired += 1;
      simulatedFuel = maxRange;
    }

    const fuelAfterLY = Math.max(0, Math.round((simulatedFuel - legDist) * 10) / 10);
    simulatedFuel = fuelAfterLY;

    const fromIsBlackHole = discoveredSet.has(from.id) && from.stellarClass === 'black_hole';
    if (fromIsBlackHole && (i > 0 || needsRefuelAtFrom)) {
      hasBlackHoleStop = true;
    }
    const toIsAnarchy = to.securityLevel === 'Anarchy';
    if (toIsAnarchy) {
      hasAnarchyStop = true;
    }

    legs.push({
      hopIndex: i + 1,
      from,
      to,
      distanceLY: legDist,
      fuelBeforeLY,
      fuelAfterLY,
      needsRefuelAtFrom,
      fromIsBlackHole,
      fromCanSolarScoop: hasFuelScoop && !fromIsBlackHole,
      toIsAnarchy,
    });
  }

  return {
    reachable: true,
    startSystemId: start.id,
    destinationSystemId: destination.id,
    systems: path,
    legs,
    totalJumps: legs.length,
    totalDistanceLY: Math.round(totalDistance * 10) / 10,
    nextHopSystem: legs[0]?.to ?? null,
    refuelStopsRequired,
    hasBlackHoleStop,
    hasAnarchyStop,
  };
}

export function generateGalaxySector(seed = DEFAULT_SECTOR_SEED): StarSystem[] {
  const rand = mulberry32(seed);
  const nameRand = mulberry32(seed ^ 0x2c1b3c6d);
  const shuffledNames = shuffleWithRand(SYSTEM_NAMES, nameRand);
  const systems: StarSystem[] = [];

  const starterEconomy: EconomyType = ECONOMIES[Math.floor(rand() * ECONOMIES.length)];
  const neighborEconomies = shuffleWithRand(
    ECONOMIES.filter((econ) => econ !== starterEconomy),
    rand
  );

  let centerX = 14.0;
  let centerY = 11.0;

  for (let i = 0; i < SECTOR_SYSTEM_COUNT; i++) {
    let x = 0;
    let y = 0;

    if (i === 0) {
      // Starter system sits near the center of the chart so jump routes fan out in every direction
      centerX = 14.0 + (rand() - 0.5) * 2.4;
      centerY = 11.0 + (rand() - 0.5) * 2.0;
      x = centerX;
      y = centerY;
    } else if (i <= 7) {
      // Guarantee a rich ring of reachable neighbors within 2.6 - 6.3 LY of the starter system
      const ang = ((i - 1) / 7) * Math.PI * 2 + (rand() - 0.5) * 0.35;
      const dist = 2.6 + rand() * 3.7;
      x = centerX + Math.cos(ang) * dist;
      y = centerY + Math.sin(ang) * dist;
    } else {
      // Spread remaining systems across a 28 x 22 LY sector with minimum spacing and jump-graph connectivity
      let placed = false;
      for (let attempt = 0; attempt < 40 && !placed; attempt++) {
        const cx = 1.4 + rand() * 25.2;
        const cy = 1.4 + rand() * 19.2;
        const tooClose = systems.some((s) => Math.hypot(s.x - cx, s.y - cy) < 1.65);
        const hasJumpNeighbor = systems.some(
          (s) => Math.hypot(s.x - cx, s.y - cy) <= MAX_JUMP_RANGE_LY - 0.3
        );
        if (!tooClose && hasJumpNeighbor) {
          x = cx;
          y = cy;
          placed = true;
        }
      }
      if (!placed) {
        const anchor = systems[Math.floor(rand() * systems.length)];
        const ang = rand() * Math.PI * 2;
        const dist = 2.4 + rand() * (MAX_JUMP_RANGE_LY - 3.0);
        x = Math.max(1.4, Math.min(26.6, anchor.x + Math.cos(ang) * dist));
        y = Math.max(1.4, Math.min(20.6, anchor.y + Math.sin(ang) * dist));
      }
    }

    const economy: EconomyType =
      i === 0
        ? starterEconomy
        : i <= 3
          ? neighborEconomies[i - 1]
          : ECONOMIES[Math.floor(rand() * ECONOMIES.length)];

    let techLevel = 2 + Math.floor(rand() * 9);
    if (economy === 'High-Tech') techLevel = 9 + Math.floor(rand() * 4);
    else if (economy === 'Rich Industrial') techLevel = 7 + Math.floor(rand() * 4);
    else if (economy === 'Poor Agricultural') techLevel = 1 + Math.floor(rand() * 4);

    if (i === 0) {
      // Keep starter system out of Anarchy so fresh launches never spawn directly into outlaw swarms
      if (economy === 'Mining') techLevel = Math.max(8, techLevel);
      else if (economy === 'Poor Industrial') techLevel = Math.max(6, techLevel);
      else if (economy === 'Poor Agricultural') techLevel = Math.max(4, techLevel);
      else techLevel = Math.max(5, techLevel);
    }

    const phenomena = assignSystemPhenomena(i, economy, seed);

    // Keep palette RNG advance deterministic
    const _legacySunRoll = Math.floor(rand() * SUN_PALETTES.length);
    void _legacySunRoll;

    const starProfile = deriveStarProfile(i, phenomena.stellarClass, seed);

    const clampedTech = Math.min(12, Math.max(1, techLevel));
    const securityLevel = deriveSystemSecurityLevel(economy, clampedTech);
    const roundedX = Math.round(x * 10) / 10;
    const roundedY = Math.round(y * 10) / 10;
    const sysName = shuffledNames[i] ?? `Sector-${i}`;
    const regional = assignRegionalFactionAndStation(
      {
        index: i,
        name: sysName,
        x: roundedX,
        y: roundedY,
        economy,
        techLevel: clampedTech,
        securityLevel,
        stellarClass: phenomena.stellarClass,
      },
      seed
    );

    systems.push({
      id: `sys-${i}`,
      index: i,
      name: sysName,
      x: roundedX,
      y: roundedY,
      sunColorHex: starProfile.primary.coreColorHex,
      sunCoronaHex: starProfile.primary.coronaColorHex,
      sunLightHex: starProfile.primary.lightColorHex,
      sunCssColor: starProfile.primary.cssColor,
      starType: starProfile.starType,
      binaryCompanion: starProfile.binaryCompanion,
      techLevel: clampedTech,
      economy,
      securityLevel,
      inhabitants: regional.faction,
      faction: regional.faction,
      stationArchetype: regional.stationArchetype,
      stationName: regional.stationName,
      stellarClass: phenomena.stellarClass,
      anomalyType: phenomena.anomalyType,
      anomalyName: phenomena.anomalyName,
      anomalyPaletteHex: phenomena.anomalyPaletteHex,
      sectorSeed: seed,
    });
  }

  return systems;
}
