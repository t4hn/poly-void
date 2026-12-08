import {
  DEFAULT_SHIP_ID,
  computeShipCapacities,
  getShipClassSpec,
  getShipTradeInQuote,
  isShipSoldAtSystem,
} from '../ships';
import type {
  ShipClassId,
  ShipUpgrades,
  StarSystem,
  TradingState,
} from '../types';
import {
  CARGO_UPGRADE_BASE_COST,
  CARGO_UPGRADE_MAX_TIER,
  CARGO_UPGRADE_STEP_COST,
  FUEL_COST_PER_LY,
  FUEL_SCOOP_COST,
  HULL_REPAIR_COST_PER_POINT,
  PULSE_LASER_MK2_COST,
  SHIELD_BOOSTER_COST,
} from './balanceConfig';
import { getCargoUsed } from './commodities';

export function getEffectiveOutfittingCost(baseCost: number, rebateRate = 0): number {
  const clamped = Math.max(0, Math.min(0.35, rebateRate));
  return Math.round(baseCost * (1 - clamped) * 10) / 10;
}

export function getCargoUpgradeCost(currentTier: number, rebateRate = 0): number {
  const base = CARGO_UPGRADE_BASE_COST + currentTier * CARGO_UPGRADE_STEP_COST;
  return getEffectiveOutfittingCost(base, rebateRate);
}

export function getMaxHullForUpgrades(
  upgrades: ShipUpgrades,
  shipId: ShipClassId = DEFAULT_SHIP_ID
): number {
  const spec = getShipClassSpec(shipId);
  return Math.round(spec.baseHull * (upgrades.shieldBooster ? 1.5 : 1));
}

export function getMaxShieldForUpgrades(
  upgrades: ShipUpgrades,
  shipId: ShipClassId = DEFAULT_SHIP_ID
): number {
  const spec = getShipClassSpec(shipId);
  return Math.round(spec.baseShield * (upgrades.shieldBooster ? 1.5 : 1));
}

export function getEffectiveFuelCostPerLy(discountRate = 0): number {
  const clamped = Math.max(0, Math.min(0.5, discountRate));
  return Math.round(FUEL_COST_PER_LY * (1 - clamped) * 100) / 100;
}

export function getEffectiveRepairCostPerPoint(discountRate = 0): number {
  const clamped = Math.max(0, Math.min(0.5, discountRate));
  return Math.round(HULL_REPAIR_COST_PER_POINT * (1 - clamped) * 100) / 100;
}

export function refuelShip(
  state: TradingState,
  discountRate = 0
): { state: TradingState; ok: boolean; addedLY: number; cost: number } {
  const missingLY = Math.max(0, Math.round((state.maxFuel - state.fuel) * 10) / 10);
  if (missingLY <= 0.05) {
    return { state, ok: false, addedLY: 0, cost: 0 };
  }
  const unitCost = getEffectiveFuelCostPerLy(discountRate);
  const affordableLY = Math.floor((state.credits / unitCost) * 10) / 10;
  const addedLY = Math.min(missingLY, affordableLY);
  if (addedLY <= 0.05) {
    return { state, ok: false, addedLY: 0, cost: 0 };
  }
  const cost = Math.round(addedLY * unitCost * 10) / 10;
  return {
    ok: true,
    addedLY,
    cost,
    state: {
      ...state,
      credits: Math.max(0, Math.round((state.credits - cost) * 10) / 10),
      fuel: Math.min(state.maxFuel, Math.round((state.fuel + addedLY) * 10) / 10),
    },
  };
}

export function repairHull(
  state: TradingState,
  discountRate = 0
): { state: TradingState; ok: boolean; cost: number } {
  const missing = Math.max(0, state.maxHull - Math.round(state.hull));
  if (missing === 0) return { state, ok: false, cost: 0 };

  const unitCost = getEffectiveRepairCostPerPoint(discountRate);
  const affordablePoints = Math.min(
    missing,
    Math.floor((state.credits + 0.001) / unitCost)
  );
  if (affordablePoints <= 0) return { state, ok: false, cost: 0 };

  const cost = Math.round(affordablePoints * unitCost * 10) / 10;
  return {
    ok: true,
    cost,
    state: {
      ...state,
      credits: Math.max(0, Math.round((state.credits - cost) * 10) / 10),
      hull: Math.min(state.maxHull, Math.round(state.hull) + affordablePoints),
    },
  };
}

export function purchaseCargoExtension(
  state: TradingState,
  rebateRate = 0
): { state: TradingState; ok: boolean; cost: number; error?: string } {
  if (state.upgrades.cargoBayTier >= CARGO_UPGRADE_MAX_TIER) {
    return { state, ok: false, cost: 0, error: 'Cargo Bay at maximum tier' };
  }
  const cost = getCargoUpgradeCost(state.upgrades.cargoBayTier, rebateRate);
  if (state.credits + 0.001 < cost) {
    return { state, ok: false, cost, error: 'Insufficient credits' };
  }
  const nextUpgrades: ShipUpgrades = {
    ...state.upgrades,
    cargoBayTier: state.upgrades.cargoBayTier + 1,
  };
  const nextCap = computeShipCapacities(state.shipId, nextUpgrades).cargoCapacity;
  return {
    ok: true,
    cost,
    state: {
      ...state,
      credits: Math.max(0, Math.round((state.credits - cost) * 10) / 10),
      cargoCapacity: nextCap,
      upgrades: nextUpgrades,
    },
  };
}

export function purchasePulseLaserMk2(
  state: TradingState,
  rebateRate = 0
): { state: TradingState; ok: boolean; cost: number; error?: string } {
  const cost = getEffectiveOutfittingCost(PULSE_LASER_MK2_COST, rebateRate);
  if (state.upgrades.pulseLaserMk2) {
    return { state, ok: false, cost: 0, error: 'Already installed' };
  }
  if (state.credits + 0.001 < cost) {
    return { state, ok: false, cost, error: 'Insufficient credits' };
  }
  return {
    ok: true,
    cost,
    state: {
      ...state,
      credits: Math.max(0, Math.round((state.credits - cost) * 10) / 10),
      upgrades: {
        ...state.upgrades,
        pulseLaserMk2: true,
      },
    },
  };
}

export function purchaseShieldBooster(
  state: TradingState,
  rebateRate = 0
): { state: TradingState; ok: boolean; cost: number; error?: string } {
  const cost = getEffectiveOutfittingCost(SHIELD_BOOSTER_COST, rebateRate);
  if (state.upgrades.shieldBooster) {
    return { state, ok: false, cost: 0, error: 'Already installed' };
  }
  if (state.credits + 0.001 < cost) {
    return { state, ok: false, cost, error: 'Insufficient credits' };
  }
  const prevMaxHull = getMaxHullForUpgrades(state.upgrades, state.shipId);
  const nextUpgrades: ShipUpgrades = { ...state.upgrades, shieldBooster: true };
  const nextMaxHull = getMaxHullForUpgrades(nextUpgrades, state.shipId);
  const hullGain = Math.max(0, nextMaxHull - prevMaxHull);
  return {
    ok: true,
    cost,
    state: {
      ...state,
      credits: Math.max(0, Math.round((state.credits - cost) * 10) / 10),
      maxHull: nextMaxHull,
      hull: Math.min(nextMaxHull, Math.round(state.hull) + hullGain),
      upgrades: nextUpgrades,
    },
  };
}

export function purchaseFuelScoop(
  state: TradingState,
  rebateRate = 0
): { state: TradingState; ok: boolean; cost: number; error?: string } {
  const cost = getEffectiveOutfittingCost(FUEL_SCOOP_COST, rebateRate);
  if (state.upgrades.fuelScoop) {
    return { state, ok: false, cost: 0, error: 'Already installed' };
  }
  if (state.credits + 0.001 < cost) {
    return { state, ok: false, cost, error: 'Insufficient credits' };
  }
  return {
    ok: true,
    cost,
    state: {
      ...state,
      credits: Math.max(0, Math.round((state.credits - cost) * 10) / 10),
      upgrades: {
        ...state.upgrades,
        fuelScoop: true,
      },
    },
  };
}

export function purchaseShipClass(
  state: TradingState,
  targetShipId: ShipClassId,
  system: Pick<StarSystem, 'techLevel' | 'economy'>,
  rebateRate = 0
): {
  state: TradingState;
  ok: boolean;
  netCost: number;
  tradeInCredit: number;
  rebateSaved: number;
  shipName?: string;
  error?: string;
} {
  const currentShipId = state.shipId ?? DEFAULT_SHIP_ID;
  if (currentShipId === targetShipId) {
    return {
      state,
      ok: false,
      netCost: 0,
      tradeInCredit: 0,
      rebateSaved: 0,
      error: 'Already piloting this hull',
    };
  }

  const targetSpec = getShipClassSpec(targetShipId);
  const availability = isShipSoldAtSystem(targetSpec, system);
  if (!availability.available) {
    return {
      state,
      ok: false,
      netCost: 0,
      tradeInCredit: 0,
      rebateSaved: 0,
      error: availability.reason ?? 'Ship not stocked at this station',
    };
  }

  const newCapacities = computeShipCapacities(targetShipId, state.upgrades);
  const cargoUsed = getCargoUsed(state.cargo);
  if (cargoUsed > newCapacities.cargoCapacity) {
    return {
      state,
      ok: false,
      netCost: 0,
      tradeInCredit: 0,
      rebateSaved: 0,
      error: `Sell or unload ${cargoUsed - newCapacities.cargoCapacity}t cargo before switching to ${targetSpec.name}`,
    };
  }

  const quote = getShipTradeInQuote(currentShipId, targetShipId, rebateRate);
  if (quote.netCost > 0 && state.credits + 0.001 < quote.netCost) {
    return {
      state,
      ok: false,
      netCost: quote.netCost,
      tradeInCredit: quote.tradeInCredit,
      rebateSaved: quote.rebateSaved,
      error: 'Insufficient credits',
    };
  }

  return {
    ok: true,
    netCost: quote.netCost,
    tradeInCredit: quote.tradeInCredit,
    rebateSaved: quote.rebateSaved,
    shipName: targetSpec.name,
    state: {
      ...state,
      shipId: targetShipId,
      credits: Math.max(0, Math.round((state.credits - quote.netCost) * 10) / 10),
      cargoCapacity: newCapacities.cargoCapacity,
      maxFuel: newCapacities.maxFuel,
      fuel: newCapacities.maxFuel,
      maxHull: newCapacities.maxHull,
      hull: newCapacities.maxHull,
    },
  };
}
