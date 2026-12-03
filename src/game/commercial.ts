import type { SystemLayoutPlan } from './systemLayout';
import type {
  EconomyType,
  FactionName,
  SalvageCommodityId,
  SecurityLevel,
  Vec3Like,
} from './types';

export type CommercialBehavior = 'transit' | 'arrival' | 'departure';
export type CommercialRadarKind = 'commercial' | 'unknown';

export interface CommercialSpawnRateConfig {
  checkIntervalSec: number;
  spawnProbabilityPerCheck: number;
  maxActiveCommercial: number;
}

export interface CommercialSpawnEvaluation {
  shouldSpawn: boolean;
}

export interface FactionCommercialRoster {
  radarKind: CommercialRadarKind;
  callsignPrefix: string;
  classifications: readonly string[];
  vesselNames: readonly string[];
  cargoPool: readonly SalvageCommodityId[];
}

export interface CommercialPoiDestination {
  id: string;
  label: string;
  position: Vec3Like;
  standoffRadius: number;
}

export const COMMERCIAL_SPAWN_MIN_DIST_M = 1950;
export const COMMERCIAL_SPAWN_MAX_DIST_M = 3150;
export const COMMERCIAL_DESPAWN_DISTANCE_M = 8600;
export const COMMERCIAL_MIN_LIFESPAN_SEC = 75;
export const COMMERCIAL_MAX_LIFESPAN_SEC = 115;
export const COMMERCIAL_TRANSIT_TURN_MIN_SEC = 15;
export const COMMERCIAL_TRANSIT_TURN_MAX_SEC = 24;
export const COMMERCIAL_TRANSIT_SPEED_MPS = 104;
export const COMMERCIAL_ARRIVAL_APPROACH_SPEED_MPS = 74;
export const COMMERCIAL_DEPARTURE_SPEED_MPS = 172;
export const COMMERCIAL_DESTRUCTION_REP_PENALTY = 20;

export function getCommercialSpawnConfig(
  economy: EconomyType,
  securityLevel: SecurityLevel
): CommercialSpawnRateConfig {
  if (
    economy === 'Rich Industrial' ||
    economy === 'Rich Agricultural' ||
    economy === 'High-Tech' ||
    securityLevel === 'High Security'
  ) {
    return {
      checkIntervalSec: 15,
      spawnProbabilityPerCheck: 0.68,
      maxActiveCommercial: 3,
    };
  }
  if (securityLevel === 'Medium Security' || economy === 'Mining') {
    return {
      checkIntervalSec: 20,
      spawnProbabilityPerCheck: 0.52,
      maxActiveCommercial: 2,
    };
  }
  // Low Security & Anarchy / frontier worlds still see independent freighters & civilian craft
  return {
    checkIntervalSec: 25,
    spawnProbabilityPerCheck: 0.36,
    maxActiveCommercial: 2,
  };
}

export function evaluateCommercialSpawn(params: {
  economy: EconomyType;
  securityLevel: SecurityLevel;
  activeCommercialCount: number;
  stationDistanceMeters: number;
  randomRoll: number;
}): CommercialSpawnEvaluation {
  const {
    economy,
    securityLevel,
    activeCommercialCount,
    stationDistanceMeters,
    randomRoll,
  } = params;

  const cfg = getCommercialSpawnConfig(economy, securityLevel);
  if (activeCommercialCount >= cfg.maxActiveCommercial) {
    return { shouldSpawn: false };
  }

  // Keep immediate docking slot bay mouth clear while allowing outer orbital approaches
  if (stationDistanceMeters < 700) {
    return { shouldSpawn: false };
  }

  if (randomRoll >= cfg.spawnProbabilityPerCheck) {
    return { shouldSpawn: false };
  }

  return { shouldSpawn: true };
}

const FACTION_COMMERCIAL_ROSTERS: Record<FactionName, FactionCommercialRoster> = {
  'The Terran Directorate': {
    radarKind: 'commercial',
    callsignPrefix: 'TDL',
    classifications: ['Industrial Transport', 'Government Logistics Vessel'],
    vesselNames: [
      'Directorate Logistics',
      'Terran Bulk Carrier',
      'Directorate Supply',
      'Core Charter Hauler',
    ],
    cargoPool: ['machinery', 'alloys', 'titanium'],
  },
  'The Auroran Assembly': {
    radarKind: 'commercial',
    callsignPrefix: 'AUM',
    classifications: ['Heavy Industrial Hauler', 'Mineral Transport'],
    vesselNames: [
      'Auroran Ore Rig',
      'Assembly Heavy Hauler',
      'Foundry Mineral Barge',
      'Auroran Bulk Miner',
    ],
    cargoPool: ['titanium', 'palladium', 'alloys', 'precious_metals', 'volatile_isotopes'],
  },
  'The Veil': {
    radarKind: 'unknown',
    callsignPrefix: 'UNK',
    classifications: ['Unidentified Autonomous Craft', 'Autonomous Telemetry Probe'],
    vesselNames: [
      'Unidentified Contact',
      'Autonomous Drift',
      'Signal-Masked Craft',
      'Harmonic Probe',
    ],
    cargoPool: ['machinery', 'platinum', 'luxury_goods', 'cybernetics'],
  },
  'The Elysian Commonwealth': {
    radarKind: 'commercial',
    callsignPrefix: 'ELA',
    classifications: ['Agricultural Transport', 'Colonial Supply Ship'],
    vesselNames: [
      'Elysian Agri-Liner',
      'Commonwealth Supply',
      'Biosphere Freighter',
      'Elysian Harvest',
    ],
    cargoPool: ['luxury_goods', 'titanium', 'machinery'],
  },
  'The Reach Federation': {
    radarKind: 'commercial',
    callsignPrefix: 'RCF',
    classifications: ['Commercial Freighter', 'Regional Transport Vessel'],
    vesselNames: [
      'Reach Freighter',
      'Federal Trade Runner',
      'Reach Bulk Carrier',
      'Frontier Cargo Liner',
    ],
    cargoPool: ['alloys', 'machinery', 'titanium'],
  },
  'The Corellian Bloc': {
    radarKind: 'commercial',
    callsignPrefix: 'CBM',
    classifications: ['Merchant Vessel', 'Private Commercial Transport'],
    vesselNames: [
      'Corellian Merchant',
      'Bloc Trade Charter',
      'Corellian Venture',
      'Syndicate Freighter',
    ],
    cargoPool: ['luxury_goods', 'alloys', 'platinum', 'precious_metals'],
  },
  'The Unaligned': {
    radarKind: 'commercial',
    callsignPrefix: 'IND',
    classifications: ['Independent Freighter', 'Civilian Cargo Craft'],
    vesselNames: [
      'Independent Freighter',
      'Freeport Cargo Mule',
      'Rim Tramp Hauler',
      'Frontier Bulk Craft',
    ],
    cargoPool: ['titanium', 'alloys', 'machinery', 'forbidden_relics'],
  },
};

export function getFactionCommercialRoster(faction: FactionName): FactionCommercialRoster {
  return FACTION_COMMERCIAL_ROSTERS[faction] ?? FACTION_COMMERCIAL_ROSTERS['The Unaligned'];
}

export function getCommercialRadarKind(faction: FactionName): CommercialRadarKind {
  return getFactionCommercialRoster(faction).radarKind;
}

export function getCommercialRadarClassificationLabel(kind: CommercialRadarKind): string {
  return kind === 'unknown' ? 'Unknown Vessel' : 'Commercial Vessel';
}

export function buildCommercialVesselIdentity(
  faction: FactionName,
  serial: number,
  variantRoll = 0
): {
  name: string;
  classification: string;
  radarKind: CommercialRadarKind;
  cargoCommodityId: SalvageCommodityId;
} {
  const roster = getFactionCommercialRoster(faction);
  const clampedRoll = Math.max(0, Math.min(0.999999, variantRoll));
  const classIndex = Math.floor(clampedRoll * roster.classifications.length);
  const nameIndex = serial % roster.vesselNames.length;
  const cargoIndex = (serial + classIndex) % roster.cargoPool.length;
  const tagNum = String(((serial * 7) % 89) + 10);

  return {
    name: `${roster.vesselNames[nameIndex]} ${roster.callsignPrefix}-${tagNum}`,
    classification: roster.classifications[classIndex],
    radarKind: roster.radarKind,
    cargoCommodityId: roster.cargoPool[cargoIndex],
  };
}

export function selectCommercialPoiDestinations(
  layout: SystemLayoutPlan
): CommercialPoiDestination[] {
  const destinations: CommercialPoiDestination[] = [
    {
      id: 'station',
      label: 'Orbital Station',
      position: layout.stationPosition,
      standoffRadius: 760,
    },
  ];

  for (const planet of layout.planets) {
    destinations.push({
      id: planet.id,
      label: planet.name,
      position: planet.position,
      standoffRadius: planet.radius + 950,
    });
  }

  for (const cluster of layout.asteroidClusters) {
    destinations.push({
      id: cluster.id,
      label: cluster.name,
      position: cluster.position,
      standoffRadius: cluster.radius + 420,
    });
  }

  if (layout.anomaly) {
    destinations.push({
      id: 'anomaly',
      label: layout.anomaly.name,
      position: layout.anomaly.position,
      standoffRadius: Math.max(680, layout.anomaly.radius + 320),
    });
  }

  return destinations;
}

export function pickCommercialPoiDestination(
  layout: SystemLayoutPlan,
  roll: number
): CommercialPoiDestination {
  const destinations = selectCommercialPoiDestinations(layout);
  const clamped = Math.max(0, Math.min(0.999999, roll));
  const idx = Math.floor(clamped * destinations.length);
  return destinations[idx] ?? destinations[0];
}

export function formatCommercialBehaviorLabel(
  behavior: CommercialBehavior
): 'Transit' | 'Arrival' | 'Departure' {
  switch (behavior) {
    case 'arrival':
      return 'Arrival';
    case 'departure':
      return 'Departure';
    case 'transit':
    default:
      return 'Transit';
  }
}
