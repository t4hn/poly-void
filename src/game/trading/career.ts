import { getCombatRankProgress } from '../combat';
import {
  addFactionReputation,
  createInitialFactionHostility,
  createInitialFactionReputation,
  type FactionStandingTier,
} from '../factions';
import { sanitizeCaptainName, sanitizeShipCustomName } from '../identity';
import { DEFAULT_SHIP_ID, computeShipCapacities } from '../ships';
import type { CombatRank, FactionName, StarSystem, TradingState } from '../types';
import {
  DISTRESS_JUMP_FEE,
  INITIAL_CREDITS,
  SMUGGLING_BALANCE_CONFIG,
  createDefaultUpgrades,
} from './balanceConfig';
import { clampBountyHeat } from './bountyHeat';
import { getCargoUsed } from './commodities';
import { createStationMarket, createVisitedMarketRecord } from './market';

export function createInitialTradingState(
  system: StarSystem,
  identity?: { captainName?: string; customShipName?: string }
): TradingState {
  const upgrades = createDefaultUpgrades();
  const initialMarket = createStationMarket(system, 1);
  const capacities = computeShipCapacities(DEFAULT_SHIP_ID, upgrades);
  return {
    credits: INITIAL_CREDITS,
    cargoCapacity: capacities.cargoCapacity,
    cargo: {},
    avgCostBasis: {},
    fuel: capacities.maxFuel,
    maxFuel: capacities.maxFuel,
    hull: capacities.maxHull,
    maxHull: capacities.maxHull,
    pirateKills: 0,
    shipId: DEFAULT_SHIP_ID,
    captainName: sanitizeCaptainName(identity?.captainName),
    customShipName: sanitizeShipCustomName(identity?.customShipName),
    upgrades,
    systemId: system.id,
    systemName: system.name,
    economy: system.economy,
    techLevel: system.techLevel,
    faction: system.faction,
    stationArchetype: system.stationArchetype,
    securityLevel: system.securityLevel,
    bountyHeat: 0,
    market: initialMarket,
    availableContracts: [],
    activeContracts: [],
    contractsSystemId: system.id,
    completedContractsCount: 0,
    discoveredSystemIds: [system.id],
    visitedMarkets: {
      [system.id]: createVisitedMarketRecord(system, initialMarket),
    },
    factionReputation: createInitialFactionReputation(),
    factionHostility: createInitialFactionHostility(),
    careerFlightSec: 0,
  };
}

export function grantFactionReputation(
  state: TradingState,
  faction: FactionName,
  amount: number
): {
  state: TradingState;
  promoted: boolean;
  newStanding: FactionStandingTier;
} {
  const res = addFactionReputation(state.factionReputation, faction, amount);
  return {
    promoted: res.promoted,
    newStanding: res.newStanding,
    state: {
      ...state,
      factionReputation: res.nextMap,
    },
  };
}

export function applyEmergencyDistressJump(
  state: TradingState,
  rescueSystem: StarSystem
): { state: TradingState; feePaid: number; emergencyLoanUsed: boolean } {
  const canPayFee = state.credits >= DISTRESS_JUMP_FEE;
  const feePaid = canPayFee ? DISTRESS_JUMP_FEE : Math.round(state.credits * 10) / 10;
  const nextCredits = canPayFee ? Math.round((state.credits - feePaid) * 10) / 10 : 15.0;
  const nextHeat = clampBountyHeat(
    (state.bountyHeat ?? 0) - SMUGGLING_BALANCE_CONFIG.heatDecay.distressJumpFlat
  );

  return {
    feePaid,
    emergencyLoanUsed: !canPayFee,
    state: {
      ...state,
      credits: nextCredits,
      fuel: Math.max(state.fuel, 2.0),
      bountyHeat: nextHeat,
      systemId: rescueSystem.id,
      systemName: rescueSystem.name,
      economy: rescueSystem.economy,
      techLevel: rescueSystem.techLevel,
      faction: rescueSystem.faction,
      stationArchetype: rescueSystem.stationArchetype,
      securityLevel: rescueSystem.securityLevel,
      market: createStationMarket(rescueSystem, 1),
    },
  };
}

export function awardPirateBounty(
  state: TradingState,
  bountyCredits: number
): {
  state: TradingState;
  previousRank: CombatRank;
  newRank: CombatRank;
  promoted: boolean;
} {
  const prevProgress = getCombatRankProgress(state.pirateKills);
  const nextKills = state.pirateKills + 1;
  const nextProgress = getCombatRankProgress(nextKills);
  return {
    previousRank: prevProgress.rank,
    newRank: nextProgress.rank,
    promoted: nextProgress.rank !== prevProgress.rank,
    state: {
      ...state,
      credits: Math.round((state.credits + bountyCredits) * 10) / 10,
      pirateKills: nextKills,
    },
  };
}

export function applyEscapePodEjection(state: TradingState): {
  state: TradingState;
  lostCargoTons: number;
} {
  const lostCargoTons = getCargoUsed(state.cargo);
  const nextHeat = clampBountyHeat(
    (state.bountyHeat ?? 0) - SMUGGLING_BALANCE_CONFIG.heatDecay.escapePodFlat
  );
  return {
    lostCargoTons,
    state: {
      ...state,
      hull: state.maxHull,
      cargo: {},
      avgCostBasis: {},
      bountyHeat: nextHeat,
    },
  };
}
