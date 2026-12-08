import { SMUGGLING_BALANCE_CONFIG } from './smugglingConfig';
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
export const PATROL_PURSUIT_SPEED_MPS = 230;
export const PATROL_DESTRUCTION_REP_PENALTY =
  SMUGGLING_BALANCE_CONFIG.reputationAndHostility.patrolDestroyRepPenalty;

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

export const PATROL_SCAN_DURATION_SEC = SMUGGLING_BALANCE_CONFIG.scan.durationSec;
export const PATROL_SCAN_TRIGGER_RANGE_M = SMUGGLING_BALANCE_CONFIG.scan.triggerRangeM;
export const PATROL_SCAN_COOLDOWN_SEC = SMUGGLING_BALANCE_CONFIG.scan.systemCooldownSec;
export const PATROL_UNIT_SCAN_COOLDOWN_SEC = SMUGGLING_BALANCE_CONFIG.scan.patrolCooldownSec;
export const PATROL_ARRIVAL_COOLDOWN_SEC = SMUGGLING_BALANCE_CONFIG.scan.arrivalCooldownSec;
export const NEW_PILOT_GRACE_SEC = SMUGGLING_BALANCE_CONFIG.scan.newPilotGraceSec;
export const AUTO_RUN_HEAT_THRESHOLD = SMUGGLING_BALANCE_CONFIG.scan.autoRunHeatThreshold;

export interface FactionCustomsModifiers {
  standingTier: number;
  hostility: number;
  scanMultiplier: number;
  fineMultiplier: number;
}

export function getFactionCustomsModifiers(params?: {
  standingTier?: number;
  hostility?: number;
}): FactionCustomsModifiers {
  const standingTier = Math.max(0, Math.min(4, Math.floor(params?.standingTier ?? 0)));
  const hostility = Math.max(
    0,
    Math.min(
      SMUGGLING_BALANCE_CONFIG.reputationAndHostility.maxHostility,
      Math.round(params?.hostility ?? 0)
    )
  );
  const scanCfg = SMUGGLING_BALANCE_CONFIG.scan;
  const fineCfg = SMUGGLING_BALANCE_CONFIG.fines;

  const rawScanMult =
    1 +
    hostility * scanCfg.hostilityPerPointScanBoost -
    standingTier * scanCfg.standingTierScanDiscount;
  const scanMultiplier =
    Math.round(
      Math.max(scanCfg.standingScanMinMult, Math.min(scanCfg.standingScanMaxMult, rawScanMult)) *
        1000
    ) / 1000;

  const rawFineMult =
    1 +
    hostility * fineCfg.hostilityPerPointFineBoost -
    standingTier * fineCfg.standingTierFineDiscount;
  const fineMultiplier =
    Math.round(
      Math.max(fineCfg.standingFineMinMult, Math.min(fineCfg.standingFineMaxMult, rawFineMult)) *
        1000
    ) / 1000;

  return {
    standingTier,
    hostility,
    scanMultiplier,
    fineMultiplier,
  };
}

export function isNewPilotProtected(params: {
  systemId: string;
  careerFlightSec?: number;
  bountyHeat?: number;
}): boolean {
  const { systemId, careerFlightSec = 0, bountyHeat = 0 } = params;
  return (
    systemId === 'sys-0' &&
    careerFlightSec < SMUGGLING_BALANCE_CONFIG.scan.newPilotGraceSec &&
    bountyHeat <= 0
  );
}

export function getPatrolScanTriggerProbability(
  securityLevel: SecurityLevel,
  bountyHeat = 0,
  hasContraband = false,
  modifiers?: { standingTier?: number; hostility?: number; customsZoneMultiplier?: number }
): number {
  const cfg = SMUGGLING_BALANCE_CONFIG.scan;
  if (securityLevel === 'Anarchy') return 0;
  const base = cfg.cleanBaseBySecurity[securityLevel] ?? 0;
  if (base <= 0) return 0;

  const riskBoost =
    (hasContraband ? cfg.contrabandBoost : 0) +
    Math.min(cfg.heatBoostMax, Math.max(0, bountyHeat) * cfg.heatBoostPerPoint);
  const { scanMultiplier } = getFactionCustomsModifiers(modifiers);
  const zoneMult =
    typeof modifiers?.customsZoneMultiplier === 'number' &&
    Number.isFinite(modifiers.customsZoneMultiplier) &&
    modifiers.customsZoneMultiplier > 0
      ? modifiers.customsZoneMultiplier
      : 1;
  const scaled = (base + riskBoost) * scanMultiplier * zoneMult;
  return Math.round(Math.max(0, Math.min(cfg.maxProbabilityCap, scaled)) * 1000) / 1000;
}

export function evaluatePatrolScanTrigger(params: {
  securityLevel: SecurityLevel;
  bountyHeat: number;
  hasContraband: boolean;
  distanceMeters: number;
  scanCooldownRemainingSec: number;
  patrolCooldownRemainingSec?: number;
  systemCooldownRemainingSec?: number;
  newPilotProtected?: boolean;
  factionStandingTier?: number;
  factionHostility?: number;
  customsZoneMultiplier?: number;
  activeHailPresent: boolean;
  isDocked: boolean;
  autoDockActive: boolean;
  isHyperspacing: boolean;
  randomRoll?: number;
  rng?: () => number;
}): { shouldTrigger: boolean; probability: number; roll: number } {
  const {
    securityLevel,
    bountyHeat,
    hasContraband,
    distanceMeters,
    scanCooldownRemainingSec,
    patrolCooldownRemainingSec = 0,
    systemCooldownRemainingSec = 0,
    newPilotProtected = false,
    factionStandingTier = 0,
    factionHostility = 0,
    customsZoneMultiplier = 1,
    activeHailPresent,
    isDocked,
    autoDockActive,
    isHyperspacing,
    randomRoll,
    rng = Math.random,
  } = params;

  if (
    isDocked ||
    autoDockActive ||
    isHyperspacing ||
    activeHailPresent ||
    newPilotProtected ||
    scanCooldownRemainingSec > 0 ||
    patrolCooldownRemainingSec > 0 ||
    systemCooldownRemainingSec > 0 ||
    distanceMeters > PATROL_SCAN_TRIGGER_RANGE_M
  ) {
    return { shouldTrigger: false, probability: 0, roll: 1 };
  }

  const probability = getPatrolScanTriggerProbability(securityLevel, bountyHeat, hasContraband, {
    standingTier: factionStandingTier,
    hostility: factionHostility,
    customsZoneMultiplier,
  });
  if (probability <= 0) {
    return { shouldTrigger: false, probability: 0, roll: 1 };
  }
  const roll = typeof randomRoll === 'number' ? randomRoll : rng();
  return {
    shouldTrigger: roll < probability,
    probability,
    roll,
  };
}

export function evaluatePatrolCanisterInterception(params: {
  canisterPos: Vec3Like;
  isIllegal: boolean;
  ageSec: number;
  patrolPos: Vec3Like;
  patrolDestroyed: boolean;
  patrolDeparting?: boolean;
}): { shouldIntercept: boolean; distanceMeters: number } {
  const {
    canisterPos,
    isIllegal,
    ageSec,
    patrolPos,
    patrolDestroyed,
    patrolDeparting = false,
  } = params;
  const dist = Math.hypot(
    canisterPos.x - patrolPos.x,
    canisterPos.y - patrolPos.y,
    canisterPos.z - patrolPos.z
  );
  if (patrolDestroyed || patrolDeparting || !isIllegal) {
    return { shouldIntercept: false, distanceMeters: dist };
  }
  const cfg = SMUGGLING_BALANCE_CONFIG.canisters;
  const shouldIntercept =
    ageSec >= cfg.patrolInterceptDelaySec && dist <= cfg.patrolInterceptRangeM;
  return { shouldIntercept, distanceMeters: dist };
}

export function evaluateIllegalCanisterScoop<
  T extends { id: string; position: Vec3Like; destroyed: boolean; departing?: boolean }
>(params: {
  isIllegal: boolean;
  playerPos: Vec3Like;
  patrols: readonly T[];
}): {
  witnessingPatrol: T | null;
  distanceMeters: number;
  shouldTriggerRescan: boolean;
} {
  const { isIllegal, playerPos, patrols } = params;
  const range = SMUGGLING_BALANCE_CONFIG.canisters.scoopNearPatrolRangeM;
  let nearest: T | null = null;
  let nearestDist = Infinity;
  for (const p of patrols) {
    if (p.destroyed || p.departing) continue;
    const d = Math.hypot(
      p.position.x - playerPos.x,
      p.position.y - playerPos.y,
      p.position.z - playerPos.z
    );
    if (d <= range && d < nearestDist) {
      nearest = p;
      nearestDist = d;
    }
  }
  return {
    witnessingPatrol: nearest,
    distanceMeters: nearestDist,
    shouldTriggerRescan: Boolean(isIllegal && nearest),
  };
}
