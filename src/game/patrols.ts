import type { FactionName, SecurityLevel, Vec3Like } from './types';

export interface PatrolSpawnRateConfig {
  frequencyLabel: 'Frequent' | 'Occasional' | 'Very rare' | 'None';
  checkIntervalSec: number;
  spawnProbabilityPerCheck: number;
  minFormationSize: number;
  maxFormationSize: number;
  maxActivePatrols: number;
}

export interface PatrolSpawnEvaluation {
  shouldSpawn: boolean;
  formationSize: number;
}

export interface FactionPatrolRoster {
  callsignPrefix: string;
  roleLabel: string;
  vesselNames: readonly string[];
}

export const PATROL_SPAWN_MIN_DIST_M = 1750;
export const PATROL_SPAWN_MAX_DIST_M = 2850;
export const PATROL_DESPAWN_DISTANCE_M = 8600;
export const PATROL_MIN_LIFESPAN_SEC = 75;
export const PATROL_MAX_LIFESPAN_SEC = 105;
export const PATROL_TURN_MIN_INTERVAL_SEC = 14;
export const PATROL_TURN_MAX_INTERVAL_SEC = 24;
export const PATROL_CRUISE_SPEED_MPS = 142;
export const PATROL_DESTRUCTION_REP_PENALTY = 25;

export function getPatrolSpawnConfig(securityLevel: SecurityLevel): PatrolSpawnRateConfig {
  switch (securityLevel) {
    case 'High Security':
      return {
        frequencyLabel: 'Frequent',
        checkIntervalSec: 16,
        spawnProbabilityPerCheck: 0.62,
        minFormationSize: 2,
        maxFormationSize: 3,
        maxActivePatrols: 3,
      };
    case 'Medium Security':
      return {
        frequencyLabel: 'Occasional',
        checkIntervalSec: 24,
        spawnProbabilityPerCheck: 0.36,
        minFormationSize: 1,
        maxFormationSize: 2,
        maxActivePatrols: 2,
      };
    case 'Low Security':
      return {
        frequencyLabel: 'Very rare',
        checkIntervalSec: 36,
        spawnProbabilityPerCheck: 0.14,
        minFormationSize: 1,
        maxFormationSize: 1,
        maxActivePatrols: 1,
      };
    case 'Anarchy':
    default:
      return {
        frequencyLabel: 'None',
        checkIntervalSec: 30,
        spawnProbabilityPerCheck: 0,
        minFormationSize: 0,
        maxFormationSize: 0,
        maxActivePatrols: 0,
      };
  }
}

export function evaluateSecurityPatrolSpawn(params: {
  securityLevel: SecurityLevel;
  activePatrolCount: number;
  stationDistanceMeters: number;
  randomRoll: number;
  formationRoll?: number;
}): PatrolSpawnEvaluation {
  const {
    securityLevel,
    activePatrolCount,
    stationDistanceMeters,
    randomRoll,
    formationRoll = 0.5,
  } = params;

  const cfg = getPatrolSpawnConfig(securityLevel);
  if (cfg.spawnProbabilityPerCheck <= 0 || cfg.maxActivePatrols <= 0) {
    return { shouldSpawn: false, formationSize: 0 };
  }

  // Keep immediate docking slot perimeter clear while patrolling open space & orbital lanes
  if (stationDistanceMeters < 900) {
    return { shouldSpawn: false, formationSize: 0 };
  }

  const remainingCapacity = cfg.maxActivePatrols - Math.max(0, Math.floor(activePatrolCount));
  if (remainingCapacity <= 0) {
    return { shouldSpawn: false, formationSize: 0 };
  }

  if (randomRoll >= cfg.spawnProbabilityPerCheck) {
    return { shouldSpawn: false, formationSize: 0 };
  }

  const span = Math.max(1, cfg.maxFormationSize - cfg.minFormationSize + 1);
  const clampedRoll = Math.max(0, Math.min(0.999999, formationRoll));
  const desiredSize = cfg.minFormationSize + Math.floor(clampedRoll * span);
  const formationSize = Math.max(1, Math.min(remainingCapacity, desiredSize));

  return { shouldSpawn: true, formationSize };
}

const FACTION_PATROL_ROSTERS: Record<FactionName, FactionPatrolRoster> = {
  'The Terran Directorate': {
    callsignPrefix: 'TDN',
    roleLabel: 'Directorate Security Patrol',
    vesselNames: [
      'Directorate Sentinel',
      'Directorate Aegis',
      'Directorate Halberd',
      'Directorate Bulwark',
    ],
  },
  'The Auroran Assembly': {
    callsignPrefix: 'AUR',
    roleLabel: 'Assembly Foundry Watch',
    vesselNames: [
      'Auroran Warden',
      'Auroran Bastion',
      'Auroran Forgeguard',
      'Auroran Anvil',
    ],
  },
  'The Veil': {
    callsignPrefix: 'VEL',
    roleLabel: 'Veil Autonomous Patrol',
    vesselNames: ['Veil Arbiter', 'Veil Vector', 'Veil Axiom', 'Veil Observer'],
  },
  'The Elysian Commonwealth': {
    callsignPrefix: 'ELY',
    roleLabel: 'Commonwealth Harbor Guard',
    vesselNames: [
      'Elysian Ranger',
      'Elysian Steadfast',
      'Elysian Meridian',
      'Elysian Keeper',
    ],
  },
  'The Corellian Bloc': {
    callsignPrefix: 'COR',
    roleLabel: 'Bloc Trade Security',
    vesselNames: [
      'Corellian Escort',
      'Corellian Sovereign',
      'Corellian Lancer',
      'Corellian Proctor',
    ],
  },
  'The Reach Federation': {
    callsignPrefix: 'RCH',
    roleLabel: 'Federal Marshal Wing',
    vesselNames: [
      'Reach Marshal',
      'Reach Vanguard',
      'Reach Trident',
      'Reach Outrider',
    ],
  },
  'The Unaligned': {
    callsignPrefix: 'IND',
    roleLabel: 'Independent Militia',
    vesselNames: [
      'Frontier Watchdog',
      'Freeport Enforcer',
      'Rim Interceptor',
      'Outpost Cutter',
    ],
  },
};

export function getFactionPatrolRoster(faction: FactionName): FactionPatrolRoster {
  return FACTION_PATROL_ROSTERS[faction] ?? FACTION_PATROL_ROSTERS['The Unaligned'];
}

export function buildPatrolVesselName(
  faction: FactionName,
  wingSerial: number,
  slotIndex: number,
  formationSize: number
): string {
  const roster = getFactionPatrolRoster(faction);
  const hullBase = roster.vesselNames[wingSerial % roster.vesselNames.length];
  const tag = `${roster.callsignPrefix}-${String((wingSerial % 89) + 10)}`;
  if (formationSize <= 1) {
    return `${hullBase} ${tag}`;
  }
  return `${hullBase} ${tag}-${slotIndex + 1}`;
}

export function getPatrolWingOffset(slotIndex: number): Vec3Like {
  if (slotIndex <= 0) {
    return { x: 0, y: 0, z: 0 };
  }
  const pairIndex = Math.ceil(slotIndex / 2);
  const side = slotIndex % 2 === 1 ? -1 : 1;
  return {
    x: side * 74 * pairIndex,
    y: side * -14 * pairIndex,
    z: 66 * pairIndex,
  };
}
