import type { ShipUpgrades } from '../types';

export { SMUGGLING_BALANCE_CONFIG } from '../smugglingConfig';

export const INITIAL_CREDITS = 100.0;
export const INITIAL_CARGO_CAPACITY = 20;
export const INITIAL_FUEL_LY = 7.0;
export const MAX_FUEL_LY = 7.0;
export const FUEL_COST_PER_LY = 2.0;
export const HULL_REPAIR_COST_PER_POINT = 1.5;

export const CARGO_UPGRADE_MAX_TIER = 3;
export const CARGO_UPGRADE_INCREMENT = 15;
export const CARGO_UPGRADE_BASE_COST = 140;
export const CARGO_UPGRADE_STEP_COST = 120;

export const PULSE_LASER_MK2_COST = 220;
export const SHIELD_BOOSTER_COST = 180;
export const FUEL_SCOOP_COST = 160;
export const DISTRESS_JUMP_FEE = 25;

export function createDefaultUpgrades(): ShipUpgrades {
  return {
    cargoBayTier: 0,
    pulseLaserMk2: false,
    shieldBooster: false,
    fuelScoop: false,
  };
}
