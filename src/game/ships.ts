import { BASE_MAX_SPEED_MPS } from './flightMath';
import type { EconomyType, ShipClassId, ShipClassSpec, ShipUpgrades, StarSystem } from './types';

export const DEFAULT_SHIP_ID: ShipClassId = 'courier';
export const TRADE_IN_RATE = 0.75;
export const CARGO_TIER_STEP_TONS = 15;

export const SHIP_CLASSES: readonly ShipClassSpec[] = [
  {
    id: 'courier',
    name: 'Kestrel Courier',
    role: 'Light Interceptor & Courier',
    description:
      'Nimble delta-wing starter hull with agile pitch authority, twin nose cannons, and standard 7.0 LY hyperspace drive.',
    price: 100,
    tradeInValue: 75,
    baseCargoCapacity: 20,
    maxFuelLY: 7.0,
    baseHull: 100,
    baseShield: 100,
    maxSpeedMps: BASE_MAX_SPEED_MPS,
    turnRateMultiplier: 1.0,
    laserDamageMultiplier: 1.0,
    heatPerShotMultiplier: 1.0,
    cannonOffsets: [-1.4, 1.4],
    chaseDistance: 22,
    chaseHeight: 6.2,
    minTechLevel: 1,
    allowedEconomies: null,
  },
  {
    id: 'cobra_mk3',
    name: 'Cobra Mk III',
    role: 'Multi-Role Trader-Fighter',
    description:
      'Broad-winged flying wedge balancing 35t base hold capacity, extended 8.5 LY jump tanks, and reinforced hull plating.',
    price: 650,
    tradeInValue: Math.round(650 * TRADE_IN_RATE * 10) / 10,
    baseCargoCapacity: 35,
    maxFuelLY: 8.5,
    baseHull: 140,
    baseShield: 140,
    maxSpeedMps: 255,
    turnRateMultiplier: 0.95,
    laserDamageMultiplier: 1.15,
    heatPerShotMultiplier: 0.95,
    cannonOffsets: [-2.3, 2.3],
    chaseDistance: 25,
    chaseHeight: 7.0,
    minTechLevel: 4,
    allowedEconomies: [
      'Rich Industrial',
      'Poor Industrial',
      'Rich Agricultural',
      'Mining',
      'High-Tech',
    ],
  },
  {
    id: 'asp_explorer',
    name: 'Asp Explorer',
    role: 'Long-Range Hyperspace Runner',
    description:
      'Twin-pod deep-space scout engineered around an oversized 11.5 LY jump core, 50t cargo hold, and panoramic bubble canopy.',
    price: 1450,
    tradeInValue: Math.round(1450 * TRADE_IN_RATE * 10) / 10,
    baseCargoCapacity: 50,
    maxFuelLY: 11.5,
    baseHull: 170,
    baseShield: 170,
    maxSpeedMps: 265,
    turnRateMultiplier: 1.05,
    laserDamageMultiplier: 1.2,
    heatPerShotMultiplier: 0.9,
    cannonOffsets: [-2.1, 2.1],
    chaseDistance: 27,
    chaseHeight: 7.6,
    minTechLevel: 7,
    allowedEconomies: ['High-Tech', 'Rich Industrial', 'Rich Agricultural'],
  },
  {
    id: 'python_corvette',
    name: 'Python Corvette',
    role: 'Heavy Freighter & Gunship',
    description:
      'Armored capital-wedge hull sporting 80t base freight capacity, quad pulse cannon array, and heavy 240% hull/shield resilience.',
    price: 2800,
    tradeInValue: Math.round(2800 * TRADE_IN_RATE * 10) / 10,
    baseCargoCapacity: 80,
    maxFuelLY: 9.5,
    baseHull: 240,
    baseShield: 240,
    maxSpeedMps: 220,
    turnRateMultiplier: 0.82,
    laserDamageMultiplier: 1.45,
    heatPerShotMultiplier: 0.82,
    cannonOffsets: [-2.8, -1.25, 1.25, 2.8],
    chaseDistance: 32,
    chaseHeight: 9.2,
    minTechLevel: 9,
    allowedEconomies: ['High-Tech', 'Rich Industrial'],
  },
];

export function isShipClassId(val: unknown): val is ShipClassId {
  return (
    val === 'courier' ||
    val === 'cobra_mk3' ||
    val === 'asp_explorer' ||
    val === 'python_corvette'
  );
}

export function getShipClassSpec(shipId?: ShipClassId): ShipClassSpec {
  const resolved = shipId && isShipClassId(shipId) ? shipId : DEFAULT_SHIP_ID;
  return SHIP_CLASSES.find((s) => s.id === resolved) ?? SHIP_CLASSES[0];
}

export function computeShipCapacities(
  shipId: ShipClassId | undefined,
  upgrades: ShipUpgrades
): {
  cargoCapacity: number;
  maxFuel: number;
  maxHull: number;
  maxShield: number;
} {
  const spec = getShipClassSpec(shipId);
  const cargoCapacity = spec.baseCargoCapacity + upgrades.cargoBayTier * CARGO_TIER_STEP_TONS;
  const maxFuel = spec.maxFuelLY;
  const shieldMult = upgrades.shieldBooster ? 1.5 : 1;
  const maxHull = Math.round(spec.baseHull * shieldMult);
  const maxShield = Math.round(spec.baseShield * shieldMult);
  return { cargoCapacity, maxFuel, maxHull, maxShield };
}

export function isShipSoldAtSystem(
  ship: ShipClassSpec,
  system: Pick<StarSystem, 'techLevel' | 'economy'>
): { available: boolean; reason?: string } {
  if (system.techLevel < ship.minTechLevel) {
    return {
      available: false,
      reason: `Requires Tech Level ${ship.minTechLevel}+ (Station TL ${system.techLevel})`,
    };
  }
  if (ship.allowedEconomies && !ship.allowedEconomies.includes(system.economy)) {
    return {
      available: false,
      reason: `Sold in ${ship.allowedEconomies.join(' / ')} shipyards`,
    };
  }
  return { available: true };
}

export function getShipsSoldAtSystem(
  system: Pick<StarSystem, 'techLevel' | 'economy'>
): ShipClassSpec[] {
  return SHIP_CLASSES.filter((ship) => isShipSoldAtSystem(ship, system).available);
}

export function formatEconomyShortList(economies: EconomyType[] | null): string {
  if (!economies) return 'All Economies';
  return economies
    .map((e) =>
      e === 'Rich Industrial'
        ? 'Rich Ind'
        : e === 'Poor Industrial'
          ? 'Poor Ind'
          : e === 'Rich Agricultural'
            ? 'Rich Agri'
            : e === 'Poor Agricultural'
              ? 'Poor Agri'
              : e
    )
    .join(' / ');
}

export function getShipTradeInQuote(
  currentShipId: ShipClassId | undefined,
  targetShipId: ShipClassId,
  rebateRate = 0
): {
  currentSpec: ShipClassSpec;
  targetSpec: ShipClassSpec;
  effectivePrice: number;
  rebateSaved: number;
  tradeInCredit: number;
  netCost: number;
} {
  const currentSpec = getShipClassSpec(currentShipId);
  const targetSpec = getShipClassSpec(targetShipId);
  const clampedRebate = Math.max(0, Math.min(0.35, rebateRate));
  const effectivePrice = Math.round(targetSpec.price * (1 - clampedRebate) * 10) / 10;
  const rebateSaved = Math.round((targetSpec.price - effectivePrice) * 10) / 10;
  const tradeInCredit = currentSpec.tradeInValue;
  const netCost = Math.round((effectivePrice - tradeInCredit) * 10) / 10;
  return {
    currentSpec,
    targetSpec,
    effectivePrice,
    rebateSaved,
    tradeInCredit,
    netCost,
  };
}
