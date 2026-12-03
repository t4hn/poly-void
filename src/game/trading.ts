import { getCombatRankProgress } from './combat';
import {
  addFactionHostility,
  addFactionReputation,
  createInitialFactionHostility,
  createInitialFactionReputation,
  getFactionStanding,
  sanitizeFactionHostility,
  type FactionStandingTier,
} from './factions';
import { getFactionCustomsModifiers, getPatrolScanTriggerProbability } from './patrols';
import { SMUGGLING_BALANCE_CONFIG } from './smugglingConfig';
import {
  DEFAULT_SHIP_ID,
  computeShipCapacities,
  getShipClassSpec,
  getShipTradeInQuote,
  isShipSoldAtSystem,
} from './ships';
import { sanitizeCaptainName, sanitizeShipCustomName } from './identity';
import type {
  CargoManifest,
  CombatRank,
  CommodityCategory,
  CommodityLegality,
  CommodityMarketItem,
  EconomyType,
  FactionName,
  SalvageCommodityId,
  SecurityLevel,
  ShipClassId,
  ShipUpgrades,
  StarSystem,
  StationArchetype,
  TradingState,
  VisitedMarketRecord,
} from './types';

export { SMUGGLING_BALANCE_CONFIG } from './smugglingConfig';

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

export const COMMODITY_CATEGORIES: readonly CommodityCategory[] = [
  'Provisions',
  'Materials',
  'Industrial',
  'High-Tech & Luxuries',
  'Contraband',
] as const;

export const BASE_COMMODITIES: Omit<CommodityMarketItem, 'price' | 'stock' | 'trend'>[] = [
  // Provisions (3)
  { id: 'food', name: 'Food', unit: 't', basePrice: 16, category: 'Provisions' },
  { id: 'textiles', name: 'Textiles', unit: 't', basePrice: 22, category: 'Provisions' },
  {
    id: 'medical_supplies',
    name: 'Medical Supplies',
    unit: 't',
    basePrice: 54,
    category: 'Provisions',
  },
  // Materials (4)
  { id: 'minerals', name: 'Minerals', unit: 't', basePrice: 28, category: 'Materials' },
  { id: 'alloys', name: 'Alloys', unit: 't', basePrice: 44, category: 'Materials' },
  {
    id: 'precious_metals',
    name: 'Precious Metals',
    unit: 't',
    basePrice: 118,
    category: 'Materials',
    factionSpecialty: 'The Auroran Assembly',
  },
  {
    id: 'volatile_isotopes',
    name: 'Volatile Isotopes',
    unit: 't',
    basePrice: 84,
    category: 'Materials',
    factionSpecialty: 'The Auroran Assembly',
  },
  // Industrial (3)
  { id: 'machinery', name: 'Machinery', unit: 't', basePrice: 68, category: 'Industrial' },
  { id: 'cybernetics', name: 'Cybernetics', unit: 't', basePrice: 148, category: 'Industrial' },
  { id: 'munitions', name: 'Munitions', unit: 't', basePrice: 92, category: 'Industrial' },
  // High-Tech & Luxuries (4)
  { id: 'computers', name: 'Computers', unit: 't', basePrice: 96, category: 'High-Tech & Luxuries' },
  {
    id: 'luxury_goods',
    name: 'Luxury Goods',
    unit: 't',
    basePrice: 132,
    category: 'High-Tech & Luxuries',
  },
  {
    id: 'elysian_vintages',
    name: 'Elysian Vintages',
    unit: 't',
    basePrice: 156,
    category: 'High-Tech & Luxuries',
    factionSpecialty: 'The Elysian Commonwealth',
  },
  {
    id: 'veil_resonators',
    name: 'Veil Resonators',
    unit: 't',
    basePrice: 210,
    category: 'High-Tech & Luxuries',
    factionSpecialty: 'The Veil',
  },
  // Contraband (3 core illicit + conditional munitions/tech)
  { id: 'narcotics', name: 'Narcotics', unit: 't', basePrice: 260, category: 'Contraband' },
  {
    id: 'encrypted_ai_cores',
    name: 'Encrypted AI Cores',
    unit: 't',
    basePrice: 285,
    category: 'Contraband',
    factionSpecialty: 'The Veil',
  },
  {
    id: 'forbidden_relics',
    name: 'Forbidden Relics',
    unit: 't',
    basePrice: 305,
    category: 'Contraband',
    factionSpecialty: 'The Veil',
  },
];

export const COMMODITY_DESCRIPTIONS: Record<string, string> = {
  food: 'Hydroponic rations, preserved grain, and orbital station life-support provisions.',
  textiles: 'Synthetic thermal fabrics, pressure-suit liners, and bulk industrial weaves.',
  medical_supplies:
    'Trauma cryo-gels, radiation anti-chems, and sterile orbital infirmary kits.',
  minerals: 'Raw asteroid-belt ores, unrefined silicates, and planetary extraction stock.',
  alloys: 'Smelted structural plating, hull-grade composites, and refined metallic ingots.',
  precious_metals:
    'Refined platinum-group conductors, iridium filaments, and deep-core bullion.',
  volatile_isotopes:
    'Cryo-stabilized fusion fuel salts and heavy-water reactor catalysts; banned in Elysian biospheres.',
  machinery: 'Heavy refinery actuators, mining drills, and orbital shipyard fabrication tooling.',
  cybernetics:
    'Neural servo-limbs, industrial rig interfaces, and high-G pilot augmentation pods.',
  munitions:
    'Ship-grade mass-driver slugs, breaching charges, and frontier defense ordnance.',
  computers: 'Navigation avionics, telemetry processors, and solid-state starship control cores.',
  luxury_goods: 'Rare biosphere crafts, precision instruments, and high-margin diplomatic cargo.',
  elysian_vintages:
    'Sun-dome botanical elixirs and heirloom reserve casks exported by The Elysian Commonwealth.',
  veil_resonators:
    'Harmonic phase crystals tuned inside Veil array citadels; confiscated by Directorate & Reach patrols.',
  narcotics:
    'Unlicensed neuro-stimulants and deep-void euphoria vials traded openly only at Freeports.',
  encrypted_ai_cores:
    'Unshackled neural matrices outlawed across civic space, yet synthesized inside Veil enclaves.',
  forbidden_relics:
    'Pre-collapse xeno-mechanisms sought by Veil researchers and Freeport collectors alike.',
};

const ECONOMY_PRICE_FACTORS: Record<EconomyType, Record<string, number>> = {
  'Rich Agricultural': {
    food: 0.58,
    textiles: 0.68,
    medical_supplies: 0.94,
    minerals: 1.05,
    alloys: 1.15,
    precious_metals: 1.24,
    volatile_isotopes: 1.16,
    machinery: 1.38,
    cybernetics: 1.26,
    munitions: 1.1,
    computers: 1.42,
    luxury_goods: 1.32,
    elysian_vintages: 0.95,
    veil_resonators: 1.2,
    narcotics: 1.36,
    encrypted_ai_cores: 1.24,
    forbidden_relics: 1.18,
  },
  'Poor Agricultural': {
    food: 0.72,
    textiles: 0.78,
    medical_supplies: 1.3,
    minerals: 1.12,
    alloys: 1.2,
    precious_metals: 1.14,
    volatile_isotopes: 1.18,
    machinery: 1.32,
    cybernetics: 1.22,
    munitions: 1.22,
    computers: 1.35,
    luxury_goods: 1.18,
    elysian_vintages: 1.04,
    veil_resonators: 1.12,
    narcotics: 0.62,
    encrypted_ai_cores: 1.06,
    forbidden_relics: 0.78,
  },
  'Rich Industrial': {
    food: 1.42,
    textiles: 1.24,
    medical_supplies: 1.08,
    minerals: 1.26,
    alloys: 0.7,
    precious_metals: 1.3,
    volatile_isotopes: 0.86,
    machinery: 0.62,
    cybernetics: 0.82,
    munitions: 0.8,
    computers: 0.78,
    luxury_goods: 1.12,
    elysian_vintages: 1.24,
    veil_resonators: 1.18,
    narcotics: 1.42,
    encrypted_ai_cores: 0.9,
    forbidden_relics: 1.28,
  },
  'Poor Industrial': {
    food: 1.34,
    textiles: 1.18,
    medical_supplies: 1.2,
    minerals: 1.16,
    alloys: 0.78,
    precious_metals: 0.94,
    volatile_isotopes: 0.9,
    machinery: 0.74,
    cybernetics: 0.92,
    munitions: 0.82,
    computers: 0.92,
    luxury_goods: 1.08,
    elysian_vintages: 1.2,
    veil_resonators: 1.08,
    narcotics: 0.86,
    encrypted_ai_cores: 1.28,
    forbidden_relics: 0.94,
  },
  Mining: {
    food: 1.38,
    textiles: 1.28,
    medical_supplies: 1.26,
    minerals: 0.52,
    alloys: 0.74,
    precious_metals: 0.62,
    volatile_isotopes: 0.66,
    machinery: 1.32,
    cybernetics: 1.28,
    munitions: 1.24,
    computers: 1.26,
    luxury_goods: 1.36,
    elysian_vintages: 1.28,
    veil_resonators: 1.16,
    narcotics: 1.42,
    encrypted_ai_cores: 1.34,
    forbidden_relics: 0.74,
  },
  'High-Tech': {
    food: 1.35,
    textiles: 1.22,
    medical_supplies: 0.72,
    minerals: 1.32,
    alloys: 1.14,
    precious_metals: 1.26,
    volatile_isotopes: 1.3,
    machinery: 0.82,
    cybernetics: 0.68,
    munitions: 1.06,
    computers: 0.56,
    luxury_goods: 0.76,
    elysian_vintages: 1.18,
    veil_resonators: 0.82,
    narcotics: 1.46,
    encrypted_ai_cores: 0.76,
    forbidden_relics: 1.36,
  },
};

const FACTION_BANNED_COMMODITIES: Record<FactionName, ReadonlySet<string>> = {
  'The Terran Directorate': new Set([
    'munitions',
    'veil_resonators',
    'narcotics',
    'encrypted_ai_cores',
    'forbidden_relics',
  ]),
  'The Auroran Assembly': new Set([
    'narcotics',
    'encrypted_ai_cores',
    'forbidden_relics',
  ]),
  'The Veil': new Set(['narcotics']),
  'The Elysian Commonwealth': new Set([
    'volatile_isotopes',
    'cybernetics',
    'munitions',
    'narcotics',
    'encrypted_ai_cores',
    'forbidden_relics',
  ]),
  'The Corellian Bloc': new Set([
    'narcotics',
    'encrypted_ai_cores',
    'forbidden_relics',
  ]),
  'The Reach Federation': new Set([
    'munitions',
    'veil_resonators',
    'narcotics',
    'encrypted_ai_cores',
    'forbidden_relics',
  ]),
  'The Unaligned': new Set(),
};

interface FactionPriceRule {
  mult: number;
  note: string;
}

const FACTION_PRICE_RULES: Partial<Record<FactionName, Record<string, FactionPriceRule>>> = {
  'The Elysian Commonwealth': {
    elysian_vintages: { mult: 0.66, note: 'Elysian Reserve Export' },
    medical_supplies: { mult: 0.86, note: 'Biosphere Surplus' },
    food: { mult: 0.92, note: 'Commons Subsidy' },
  },
  'The Veil': {
    veil_resonators: { mult: 0.65, note: 'Veil Array Synthesis' },
    encrypted_ai_cores: { mult: 0.72, note: 'Veil Enclave Source' },
    forbidden_relics: { mult: 1.24, note: 'Veil Collector Premium' },
    computers: { mult: 0.9, note: 'Harmonic Surplus' },
  },
  'The Auroran Assembly': {
    precious_metals: { mult: 0.78, note: 'Foundry Extraction Export' },
    volatile_isotopes: { mult: 0.8, note: 'Refinery Isotope Surplus' },
    cybernetics: { mult: 1.26, note: 'Foundry Augmentation Demand' },
    machinery: { mult: 0.9, note: 'Assembly Heavy Output' },
  },
  'The Corellian Bloc': {
    elysian_vintages: { mult: 1.24, note: 'Cartel Luxury Demand' },
    luxury_goods: { mult: 1.22, note: 'Syndic Aristocrat Demand' },
    veil_resonators: { mult: 1.24, note: 'Private Vault Demand' },
    precious_metals: { mult: 1.18, note: 'Mint Bullion Demand' },
  },
  'The Terran Directorate': {
    medical_supplies: { mult: 1.22, note: 'Fleet Medical Contract' },
    elysian_vintages: { mult: 1.18, note: 'Orbital Diplomatic Demand' },
    precious_metals: { mult: 1.16, note: 'Directorate Treasury Demand' },
  },
  'The Reach Federation': {
    machinery: { mult: 1.18, note: 'Frontier Expansion Demand' },
    medical_supplies: { mult: 1.2, note: 'Marshal Relief Demand' },
    elysian_vintages: { mult: 1.2, note: 'Frontier Envoy Demand' },
  },
  'The Unaligned': {
    munitions: { mult: 0.85, note: 'Corsair Armory Surplus' },
  },
};

export function isFreeportStation(
  system: Partial<Pick<StarSystem, 'faction' | 'stationArchetype'>> | undefined
): boolean {
  if (!system) return false;
  return system.stationArchetype === 'freeport' || system.faction === 'The Unaligned';
}

export function isCoreBlackMarketCommodity(commodityId: string): boolean {
  const item = BASE_COMMODITIES.find((c) => c.id === commodityId);
  return item?.category === 'Contraband';
}

export function getCommodityLegality(
  commodityId: string,
  faction?: FactionName,
  stationArchetype?: StationArchetype
): CommodityLegality {
  if (stationArchetype === 'freeport' || faction === 'The Unaligned') {
    return 'legal';
  }
  const effectiveFaction: FactionName = faction ?? 'The Terran Directorate';
  const banned = FACTION_BANNED_COMMODITIES[effectiveFaction];
  return banned && banned.has(commodityId) ? 'contraband' : 'legal';
}

export function getCommodityMetadata(commodityId: string) {
  return BASE_COMMODITIES.find((c) => c.id === commodityId);
}

export function createStationMarket(
  system: Pick<StarSystem, 'index' | 'economy' | 'techLevel'> &
    Partial<Pick<StarSystem, 'faction' | 'stationArchetype' | 'securityLevel'>>,
  marketTick = 1
): CommodityMarketItem[] {
  const factors = ECONOMY_PRICE_FACTORS[system.economy];
  const freeport = isFreeportStation(system);
  const factionRules = system.faction ? FACTION_PRICE_RULES[system.faction] : undefined;
  const marketCfg = SMUGGLING_BALANCE_CONFIG.market;

  return BASE_COMMODITIES.map((item, idx) => {
    const econMult = factors[item.id] ?? 1.0;
    let factionRule = factionRules?.[item.id];
    if (
      !factionRule &&
      (system.faction === 'The Unaligned' || freeport) &&
      item.category === 'Contraband'
    ) {
      factionRule =
        econMult < 1.0
          ? { mult: marketCfg.unalignedSupplyBlackMarketMult, note: 'Freeport Black-Market Hub' }
          : { mult: marketCfg.unalignedDemandBlackMarketMult, note: 'Freeport Black-Market Fence' };
    }
    const factionMult = factionRule?.mult ?? 1.0;
    const legality = getCommodityLegality(item.id, system.faction, system.stationArchetype);

    const isHighTechOrInd =
      item.category === 'High-Tech & Luxuries' || item.category === 'Industrial';
    const techDiscount = isHighTechOrInd
      ? 1 - (system.techLevel - 6) * 0.018
      : 1 + (system.techLevel - 6) * 0.01;
    const wave = Math.sin((system.index + 1) * 1.9 + marketTick * 0.7 + idx * 2.1) * 0.07;
    const combined = Math.max(0.42, econMult * factionMult * techDiscount + wave);
    const price = Math.max(6, Math.round(item.basePrice * combined * 10) / 10);

    // Contraband in lawful jurisdictions is unlisted for open purchase (stock = 0)
    // while Freeports maintain active black-market inventory across all 17 goods.
    let stock: number;
    if (!freeport && legality === 'contraband') {
      stock = 0;
    } else {
      const effectiveSupply = econMult * factionMult;
      const baseStock =
        item.category === 'Contraband'
          ? effectiveSupply < 0.9
            ? marketCfg.contrabandStockSurplusBase
            : marketCfg.contrabandStockStandardBase
          : effectiveSupply < 0.85
            ? 28
            : effectiveSupply > 1.2
              ? 6
              : 15;
      stock = Math.max(
        2,
        Math.round(baseStock + Math.cos(system.index * 1.3 + idx * 1.7) * 5)
      );
    }

    const effectiveTrendFactor = econMult * factionMult;
    const trend: 'up' | 'down' | 'flat' =
      effectiveTrendFactor > 1.12 ? 'up' : effectiveTrendFactor < 0.88 ? 'down' : 'flat';

    return {
      ...item,
      price,
      stock,
      trend,
      legality,
      ...(factionRule ? { specialtyNote: factionRule.note } : {}),
    };
  });
}

export function getCargoUsed(cargo: CargoManifest): number {
  return Object.values(cargo).reduce((sum, qty) => sum + Math.max(0, qty), 0);
}

export function createVisitedMarketRecord(
  system: Pick<StarSystem, 'id' | 'name' | 'economy'>,
  market: CommodityMarketItem[],
  now = Date.now()
): VisitedMarketRecord {
  const prices: Record<string, number> = {};
  const stocks: Record<string, number> = {};
  for (const item of market) {
    prices[item.id] = Math.round(item.price * 10) / 10;
    stocks[item.id] = Math.max(0, Math.floor(item.stock));
  }
  return {
    systemId: system.id,
    systemName: system.name,
    economy: system.economy,
    recordedAt: now,
    prices,
    stocks,
  };
}

export function recordVisitedMarket(
  state: TradingState,
  system: Pick<StarSystem, 'id' | 'name' | 'economy'>,
  now = Date.now()
): TradingState {
  const record = createVisitedMarketRecord(system, state.market, now);
  return {
    ...state,
    visitedMarkets: {
      ...(state.visitedMarkets ?? {}),
      [system.id]: record,
    },
  };
}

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

export function buyCommodity(
  state: TradingState,
  commodityId: string,
  quantity = 1
): { state: TradingState; ok: boolean; error?: string } {
  if (quantity <= 0) return { state, ok: false, error: 'Invalid quantity' };
  const item = state.market.find((m) => m.id === commodityId);
  if (!item) return { state, ok: false, error: 'Commodity not listed' };
  const freeport = isFreeportStation(state);
  const legality =
    item.legality ?? getCommodityLegality(commodityId, state.faction, state.stationArchetype);
  if (!freeport && legality === 'contraband') {
    return {
      state,
      ok: false,
      error: `${item.name} is contraband under ${state.faction ?? 'local'} customs`,
    };
  }
  if (item.stock < quantity) return { state, ok: false, error: 'Insufficient station stock' };

  const freeSpace = state.cargoCapacity - getCargoUsed(state.cargo);
  if (freeSpace < quantity) return { state, ok: false, error: 'Cargo hold full' };

  const totalCost = Math.round(item.price * quantity * 10) / 10;
  if (state.credits + 0.001 < totalCost) {
    return { state, ok: false, error: 'Insufficient credits' };
  }

  const prevOwned = state.cargo[commodityId] ?? 0;
  const prevAvg = state.avgCostBasis[commodityId] ?? item.price;
  const newQty = prevOwned + quantity;
  const weightedAvg =
    Math.round(((prevOwned * prevAvg + quantity * item.price) / newQty) * 10) / 10;

  const nextCargo: CargoManifest = {
    ...state.cargo,
    [commodityId]: newQty,
  };
  const nextBasis = {
    ...state.avgCostBasis,
    [commodityId]: weightedAvg,
  };
  const nextMarket = state.market.map((m) =>
    m.id === commodityId ? { ...m, stock: m.stock - quantity } : m
  );

  return {
    ok: true,
    state: {
      ...state,
      credits: Math.max(0, Math.round((state.credits - totalCost) * 10) / 10),
      cargo: nextCargo,
      avgCostBasis: nextBasis,
      market: nextMarket,
    },
  };
}

export function getMaxBuyableQuantity(state: TradingState, commodityId: string): number {
  const item = state.market.find((m) => m.id === commodityId);
  if (!item || item.price <= 0) return 0;
  const freeSpace = Math.max(0, state.cargoCapacity - getCargoUsed(state.cargo));
  const affordable = Math.floor((state.credits + 0.001) / item.price);
  return Math.max(0, Math.min(item.stock, freeSpace, affordable));
}

export function buyMaxCommodity(
  state: TradingState,
  commodityId: string
): { state: TradingState; ok: boolean; quantityBought: number; error?: string } {
  const qty = getMaxBuyableQuantity(state, commodityId);
  if (qty <= 0) {
    return { state, ok: false, quantityBought: 0, error: 'Cannot buy more' };
  }
  const res = buyCommodity(state, commodityId, qty);
  return { ...res, quantityBought: res.ok ? qty : 0 };
}

export function sellCommodity(
  state: TradingState,
  commodityId: string,
  quantity = 1
): { state: TradingState; ok: boolean; revenue: number; netProfit: number; error?: string } {
  if (quantity <= 0) {
    return { state, ok: false, revenue: 0, netProfit: 0, error: 'Invalid quantity' };
  }
  const owned = state.cargo[commodityId] ?? 0;
  if (owned < quantity) {
    return { state, ok: false, revenue: 0, netProfit: 0, error: 'Not enough cargo in hold' };
  }

  const item = state.market.find((m) => m.id === commodityId);
  if (!item) {
    return { state, ok: false, revenue: 0, netProfit: 0, error: 'Commodity not traded here' };
  }
  const freeport = isFreeportStation(state);
  const legality =
    item.legality ?? getCommodityLegality(commodityId, state.faction, state.stationArchetype);
  if (!freeport && legality === 'contraband') {
    return {
      state,
      ok: false,
      revenue: 0,
      netProfit: 0,
      error: `${item.name} is contraband here — fence at a Freeport black market`,
    };
  }

  const revenue = Math.round(item.price * quantity * 10) / 10;
  const costBasis = state.avgCostBasis[commodityId] ?? item.price;
  const netProfit = Math.round((item.price - costBasis) * quantity * 10) / 10;

  const remaining = owned - quantity;
  const nextCargo: CargoManifest = { ...state.cargo };
  const nextBasis = { ...state.avgCostBasis };
  if (remaining <= 0) {
    delete nextCargo[commodityId];
    delete nextBasis[commodityId];
  } else {
    nextCargo[commodityId] = remaining;
  }

  const nextMarket = state.market.map((m) =>
    m.id === commodityId ? { ...m, stock: m.stock + quantity } : m
  );

  return {
    ok: true,
    revenue,
    netProfit,
    state: {
      ...state,
      credits: Math.round((state.credits + revenue) * 10) / 10,
      cargo: nextCargo,
      avgCostBasis: nextBasis,
      market: nextMarket,
    },
  };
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

const SALVAGE_MAP: Record<
  SalvageCommodityId,
  { marketId: string; displayName: string }
> = {
  palladium: { marketId: 'minerals', displayName: 'Minerals' },
  titanium: { marketId: 'minerals', displayName: 'Minerals' },
  platinum: { marketId: 'precious_metals', displayName: 'Precious Metals' },
  alloys: { marketId: 'alloys', displayName: 'Alloys' },
  machinery: { marketId: 'machinery', displayName: 'Machinery' },
  luxury_goods: { marketId: 'luxury_goods', displayName: 'Luxury Goods' },
  precious_metals: { marketId: 'precious_metals', displayName: 'Precious Metals' },
  volatile_isotopes: { marketId: 'volatile_isotopes', displayName: 'Volatile Isotopes' },
  cybernetics: { marketId: 'cybernetics', displayName: 'Cybernetics' },
  munitions: { marketId: 'munitions', displayName: 'Munitions' },
  veil_resonators: { marketId: 'veil_resonators', displayName: 'Veil Resonators' },
  narcotics: { marketId: 'narcotics', displayName: 'Narcotics' },
  forbidden_relics: { marketId: 'forbidden_relics', displayName: 'Forbidden Relics' },
  encrypted_ai_cores: { marketId: 'encrypted_ai_cores', displayName: 'Encrypted AI Cores' },
};

export function collectSalvageOre(
  state: TradingState,
  oreKind: SalvageCommodityId,
  units = 1,
  bountyCredits = 12.0
): { state: TradingState; addedUnits: number; creditsAwarded: number; commodityName: string } {
  const mapped = SALVAGE_MAP[oreKind];
  const commodityId = mapped.marketId;
  const commodityName = mapped.displayName;
  const freeSpace = Math.max(0, state.cargoCapacity - getCargoUsed(state.cargo));
  const addedUnits = Math.min(freeSpace, units);
  const nextCargo: CargoManifest =
    addedUnits > 0
      ? { ...state.cargo, [commodityId]: (state.cargo[commodityId] ?? 0) + addedUnits }
      : state.cargo;
  const nextBasis =
    addedUnits > 0 && !(commodityId in state.avgCostBasis)
      ? { ...state.avgCostBasis, [commodityId]: 0 }
      : state.avgCostBasis;

  return {
    addedUnits,
    creditsAwarded: bountyCredits,
    commodityName,
    state: {
      ...state,
      credits: Math.round((state.credits + bountyCredits) * 10) / 10,
      cargo: nextCargo,
      avgCostBasis: nextBasis,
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

export interface SystemCommodityHint {
  id: string;
  name: string;
  estimatedPrice: number;
  factor: number;
  legality: CommodityLegality;
  specialtyNote?: string;
}

export interface CargoRouteQuote {
  id: string;
  name: string;
  quantity: number;
  avgCost: number | null;
  estimatedPrice: number;
  deltaPerUnit: number;
  totalDelta: number;
  verdict: 'profit' | 'loss' | 'even' | 'salvage';
  legality: CommodityLegality;
}

export interface SystemTradeHints {
  bestExports: SystemCommodityHint[];
  highDemand: SystemCommodityHint[];
  cargoQuotes: CargoRouteQuote[];
  priceSource: 'logged' | 'estimated';
}

export function getSystemTradeHints(
  system: Pick<StarSystem, 'index' | 'economy' | 'techLevel'> &
    Partial<Pick<StarSystem, 'faction' | 'stationArchetype' | 'securityLevel'>>,
  cargo: CargoManifest = {},
  avgCostBasis: Record<string, number> = {},
  visitedMarket: VisitedMarketRecord | null = null
): SystemTradeHints {
  const factors = ECONOMY_PRICE_FACTORS[system.economy];
  const baseMarket = createStationMarket(system, 1);
  const priceSource: 'logged' | 'estimated' = visitedMarket ? 'logged' : 'estimated';

  const market = baseMarket.map((item) => {
    const logged = visitedMarket?.prices[item.id];
    return typeof logged === 'number' && Number.isFinite(logged) && logged > 0
      ? { ...item, price: Math.round(logged * 10) / 10 }
      : item;
  });

  const enriched: SystemCommodityHint[] = market.map((item) => {
    const legality = item.legality ?? getCommodityLegality(item.id, system.faction, system.stationArchetype);
    return {
      id: item.id,
      name: item.name,
      estimatedPrice: item.price,
      factor: factors[item.id] ?? 1.0,
      legality,
      ...(item.specialtyNote ? { specialtyNote: item.specialtyNote } : {}),
    };
  });

  const freeport = isFreeportStation(system);
  const legalOrFreeport = enriched.filter((item) => freeport || item.legality === 'legal');

  const bestExports = legalOrFreeport
    .filter((item) => item.factor < 0.9 || Boolean(item.specialtyNote && item.estimatedPrice < (getCommodityMetadata(item.id)?.basePrice ?? item.estimatedPrice)))
    .sort((a, b) => a.factor - b.factor)
    .slice(0, 3);

  const highDemand = legalOrFreeport
    .filter((item) => item.factor > 1.12)
    .sort((a, b) => b.factor - a.factor)
    .slice(0, 3);

  const cargoQuotes: CargoRouteQuote[] = Object.entries(cargo)
    .filter(([, qty]) => typeof qty === 'number' && qty > 0)
    .map(([id, rawQty]) => {
      const quantity = Math.floor(rawQty);
      const marketItem = market.find((m) => m.id === id);
      const baseItem = BASE_COMMODITIES.find((b) => b.id === id);
      const name = marketItem?.name ?? baseItem?.name ?? id;
      const estimatedPrice = marketItem?.price ?? baseItem?.basePrice ?? 0;
      const legality =
        marketItem?.legality ??
        getCommodityLegality(id, system.faction, system.stationArchetype);

      const rawBasis = avgCostBasis[id];
      const hasPaidCost = typeof rawBasis === 'number' && Number.isFinite(rawBasis) && rawBasis > 0;
      const avgCost = hasPaidCost ? Math.round(rawBasis * 10) / 10 : null;

      if (avgCost === null) {
        const totalDelta = Math.round(estimatedPrice * quantity * 10) / 10;
        return {
          id,
          name,
          quantity,
          avgCost: null,
          estimatedPrice,
          deltaPerUnit: estimatedPrice,
          totalDelta,
          verdict: 'salvage' as const,
          legality,
        };
      }

      const deltaPerUnit = Math.round((estimatedPrice - avgCost) * 10) / 10;
      const totalDelta = Math.round(deltaPerUnit * quantity * 10) / 10;
      const verdict: CargoRouteQuote['verdict'] =
        deltaPerUnit >= 0.5 ? 'profit' : deltaPerUnit <= -0.5 ? 'loss' : 'even';

      return {
        id,
        name,
        quantity,
        avgCost,
        estimatedPrice,
        deltaPerUnit,
        totalDelta,
        verdict,
        legality,
      };
    })
    .sort((a, b) => b.totalDelta - a.totalDelta);

  return {
    bestExports,
    highDemand,
    cargoQuotes,
    priceSource,
  };
}

export interface VisitedPriceArbitrage {
  commodityId: string;
  commodityName: string;
  direction: 'import_to_here' | 'export_from_here';
  partnerSystemId: string;
  partnerSystemName: string;
  localPrice: number;
  partnerPrice: number;
  profitPerTon: number;
  localPriceSource: 'logged' | 'estimated';
  localLegality: CommodityLegality;
}

export interface TradeMemoryAdvisorResult {
  inspectedRecord: VisitedMarketRecord | null;
  localPriceSource: 'logged' | 'estimated';
  visitedStationCount: number;
  bestImportToHere: VisitedPriceArbitrage[];
  bestExportFromHere: VisitedPriceArbitrage[];
}

export function computeTradeMemoryAdvice(
  inspectedSystem: Pick<StarSystem, 'id' | 'index' | 'economy' | 'techLevel'> &
    Partial<Pick<StarSystem, 'faction' | 'stationArchetype' | 'securityLevel'>>,
  visitedMarkets: Record<string, VisitedMarketRecord> = {}
): TradeMemoryAdvisorResult {
  const inspectedRecord = visitedMarkets[inspectedSystem.id] ?? null;
  const localPriceSource: 'logged' | 'estimated' = inspectedRecord ? 'logged' : 'estimated';
  const fallbackMarket = createStationMarket(inspectedSystem, 1);

  const localPriceById: Record<string, number> = {};
  const localStockById: Record<string, number> = {};
  const localLegalityById: Record<string, CommodityLegality> = {};
  for (const item of fallbackMarket) {
    const logged = inspectedRecord?.prices[item.id];
    localPriceById[item.id] =
      typeof logged === 'number' && Number.isFinite(logged) && logged > 0
        ? Math.round(logged * 10) / 10
        : item.price;
    const loggedStock = inspectedRecord?.stocks?.[item.id];
    localStockById[item.id] =
      typeof loggedStock === 'number' && Number.isFinite(loggedStock) && loggedStock >= 0
        ? Math.floor(loggedStock)
        : item.stock;
    localLegalityById[item.id] =
      item.legality ??
      getCommodityLegality(item.id, inspectedSystem.faction, inspectedSystem.stationArchetype);
  }

  const otherLogs = Object.values(visitedMarkets).filter(
    (rec) => rec.systemId !== inspectedSystem.id
  );

  const imports: VisitedPriceArbitrage[] = [];
  const exports: VisitedPriceArbitrage[] = [];
  const inspectedIsFreeport = isFreeportStation(inspectedSystem);

  for (const partner of otherLogs) {
    for (const comm of BASE_COMMODITIES) {
      const partnerPrice = partner.prices[comm.id];
      if (typeof partnerPrice !== 'number' || !Number.isFinite(partnerPrice) || partnerPrice <= 0) {
        continue;
      }
      const localPrice = localPriceById[comm.id];
      if (typeof localPrice !== 'number' || !Number.isFinite(localPrice)) continue;

      const localLegality = localLegalityById[comm.id] ?? 'legal';
      const localStock = localStockById[comm.id] ?? 0;
      const partnerStock = partner.stocks[comm.id] ?? 10;

      const importSpread = Math.round((localPrice - partnerPrice) * 10) / 10;
      const canSellAtInspected = inspectedIsFreeport || localLegality === 'legal';
      if (importSpread >= 4 && partnerStock > 0 && canSellAtInspected) {
        imports.push({
          commodityId: comm.id,
          commodityName: comm.name,
          direction: 'import_to_here',
          partnerSystemId: partner.systemId,
          partnerSystemName: partner.systemName,
          localPrice,
          partnerPrice: Math.round(partnerPrice * 10) / 10,
          profitPerTon: importSpread,
          localPriceSource,
          localLegality,
        });
      }

      const exportSpread = Math.round((partnerPrice - localPrice) * 10) / 10;
      const canBuyAtInspected = localStock > 0 && (inspectedIsFreeport || localLegality === 'legal');
      const partnerAppearsBanned =
        partnerStock === 0 &&
        (comm.category === 'Contraband' ||
          comm.id === 'volatile_isotopes' ||
          comm.id === 'veil_resonators' ||
          comm.id === 'munitions' ||
          comm.id === 'cybernetics');
      if (exportSpread >= 4 && canBuyAtInspected && !partnerAppearsBanned) {
        exports.push({
          commodityId: comm.id,
          commodityName: comm.name,
          direction: 'export_from_here',
          partnerSystemId: partner.systemId,
          partnerSystemName: partner.systemName,
          localPrice,
          partnerPrice: Math.round(partnerPrice * 10) / 10,
          profitPerTon: exportSpread,
          localPriceSource,
          localLegality,
        });
      }
    }
  }

  imports.sort((a, b) => b.profitPerTon - a.profitPerTon);
  exports.sort((a, b) => b.profitPerTon - a.profitPerTon);

  return {
    inspectedRecord,
    localPriceSource,
    visitedStationCount: Object.keys(visitedMarkets).length,
    bestImportToHere: imports.slice(0, 3),
    bestExportFromHere: exports.slice(0, 3),
  };
}

// ============================================================================
// Bounty Heat, Contraband Customs Inspection & Route Legal Risk
// ============================================================================

export function clampBountyHeat(heat = 0): number {
  const cfg = SMUGGLING_BALANCE_CONFIG.heat;
  if (!Number.isFinite(heat)) return cfg.min;
  return Math.max(cfg.min, Math.min(cfg.max, Math.round(heat)));
}

export interface BountyHeatStatus {
  heat: number;
  label: 'Clean' | 'Flagged' | 'Wanted' | 'Most Wanted';
  clearanceCost: number;
}

export function getBountyHeatStatus(
  rawHeat = 0,
  isFreeport = false
): BountyHeatStatus {
  const heat = clampBountyHeat(rawHeat);
  const heatCfg = SMUGGLING_BALANCE_CONFIG.heat;
  const clrCfg = SMUGGLING_BALANCE_CONFIG.clearance;

  let label: BountyHeatStatus['label'] = 'Clean';
  if (heat >= heatCfg.mostWantedThreshold) label = 'Most Wanted';
  else if (heat >= heatCfg.wantedThreshold) label = 'Wanted';
  else if (heat >= heatCfg.flaggedThreshold) label = 'Flagged';

  let clearanceCost = 0;
  if (heat > 0) {
    const rawLawful =
      clrCfg.lawfulBaseCr +
      heat * clrCfg.lawfulPerHeatCr +
      heat * heat * clrCfg.lawfulQuadraticCr;
    const lawfulCost = Math.max(clrCfg.lawfulMinCr, Math.round(rawLawful));
    clearanceCost = isFreeport
      ? Math.max(clrCfg.freeportMinCr, Math.round(lawfulCost * clrCfg.freeportDiscountMult))
      : lawfulCost;
  }

  return { heat, label, clearanceCost };
}

export function getContrabandInCargo(
  cargo: CargoManifest,
  faction: FactionName,
  stationArchetype?: StationArchetype
): Array<{
  commodityId: string;
  commodityName: string;
  quantity: number;
  estimatedValue: number;
}> {
  const flagged: Array<{
    commodityId: string;
    commodityName: string;
    quantity: number;
    estimatedValue: number;
  }> = [];

  for (const [commodityId, rawQty] of Object.entries(cargo)) {
    const quantity = Math.floor(rawQty ?? 0);
    if (quantity <= 0) continue;
    const legality = getCommodityLegality(commodityId, faction, stationArchetype);
    if (legality !== 'contraband') continue;
    const meta = getCommodityMetadata(commodityId);
    const unitBase = meta?.basePrice ?? 80;
    flagged.push({
      commodityId,
      commodityName: meta?.name ?? commodityId,
      quantity,
      estimatedValue: Math.round(unitBase * quantity * 10) / 10,
    });
  }

  return flagged;
}

export function getInFlightPatrolContraband(
  cargo: CargoManifest,
  patrolFaction: FactionName
): Array<{
  commodityId: string;
  commodityName: string;
  quantity: number;
  estimatedValue: number;
}> {
  if (patrolFaction !== 'The Unaligned') {
    return getContrabandInCargo(cargo, patrolFaction);
  }
  const flagged: Array<{
    commodityId: string;
    commodityName: string;
    quantity: number;
    estimatedValue: number;
  }> = [];
  for (const [commodityId, rawQty] of Object.entries(cargo)) {
    const quantity = Math.floor(rawQty ?? 0);
    if (quantity <= 0) continue;
    if (!isCoreBlackMarketCommodity(commodityId)) continue;
    const meta = getCommodityMetadata(commodityId);
    const unitBase = meta?.basePrice ?? 80;
    flagged.push({
      commodityId,
      commodityName: meta?.name ?? commodityId,
      quantity,
      estimatedValue: Math.round(unitBase * quantity * 10) / 10,
    });
  }
  return flagged;
}

export function computePatrolScanFine(
  flaggedItems: Array<{ quantity: number; estimatedValue: number }>,
  bountyHeat = 0,
  securityLevel: SecurityLevel = 'Medium Security',
  standingParams?: { standingTier?: number; hostility?: number }
): { estimatedFineCr: number; heatDeltaIfCaught: number; cooperationFineCr: number } {
  const fineCfg = SMUGGLING_BALANCE_CONFIG.fines;
  const heatCfg = SMUGGLING_BALANCE_CONFIG.heat;
  const totalTons = flaggedItems.reduce((sum, item) => sum + item.quantity, 0);
  const totalValue = flaggedItems.reduce((sum, item) => sum + item.estimatedValue, 0);
  const secMult = fineCfg.securityMultipliers[securityLevel] ?? 1.0;
  const { fineMultiplier } = getFactionCustomsModifiers(standingParams);

  const contrabandFine =
    totalTons > 0
      ? Math.max(
          fineCfg.minContrabandFineCr,
          totalValue * fineCfg.contrabandValueRate + totalTons * fineCfg.contrabandPerTonCr
        ) *
        secMult *
        fineMultiplier
      : 0;
  const warrantFine =
    bountyHeat > 0 ? bountyHeat * fineCfg.warrantPerHeatCr * secMult * fineMultiplier : 0;

  const estimatedFineCr = Math.round((contrabandFine + warrantFine) * 10) / 10;

  const cooperationFineCr =
    totalTons > 0
      ? Math.round(
          (Math.max(
            fineCfg.complyContrabandMinFineCr,
            contrabandFine * fineCfg.complyContrabandCooperationRate
          ) +
            warrantFine * fineCfg.complyCleanWarrantDiscount) *
            10
        ) / 10
      : Math.round(warrantFine * fineCfg.complyCleanWarrantDiscount * 10) / 10;

  const heatDeltaIfCaught =
    totalTons > 0
      ? heatCfg.complyContrabandHeatGain
      : bountyHeat > 0
        ? -heatCfg.complyCleanWarrantReduction
        : 0;

  return {
    estimatedFineCr: Math.max(0, estimatedFineCr),
    heatDeltaIfCaught,
    cooperationFineCr: Math.max(0, cooperationFineCr),
  };
}

export type PatrolScanResolutionChoice = 'comply' | 'dump' | 'pay_fine' | 'run';

export interface PatrolScanResolutionResult {
  state: TradingState;
  ok: boolean;
  error?: string;
  hostile: boolean;
  finePaid: number;
  confiscatedTons: number;
  dumpedItems: Array<{ commodityId: string; quantity: number }>;
  heatDelta: number;
  factionRepDelta: number;
  summary: string;
}

export function resolvePatrolScanAction(
  state: TradingState,
  choice: PatrolScanResolutionChoice,
  faction: FactionName,
  securityLevel: SecurityLevel = 'Medium Security',
  options?: { timedOut?: boolean }
): PatrolScanResolutionResult {
  const cfg = SMUGGLING_BALANCE_CONFIG;
  const currentHeat = clampBountyHeat(state.bountyHeat ?? 0);
  const standingTier = getFactionStanding(faction, state.factionReputation?.[faction] ?? 0).tierIndex;
  const hostility = state.factionHostility?.[faction] ?? 0;

  // Patrols enforce customs law in flight (Freeport-system patrols still flag core black-market contraband)
  const flagged = getInFlightPatrolContraband(state.cargo, faction);
  const { estimatedFineCr, cooperationFineCr } = computePatrolScanFine(
    flagged,
    currentHeat,
    securityLevel,
    { standingTier, hostility }
  );

  if (choice === 'pay_fine') {
    if (estimatedFineCr > 0 && state.credits + 0.001 < estimatedFineCr) {
      return {
        state,
        ok: false,
        error: `Need ${estimatedFineCr.toFixed(0)} Cr to settle customs levy`,
        hostile: false,
        finePaid: 0,
        confiscatedTons: 0,
        dumpedItems: [],
        heatDelta: 0,
        factionRepDelta: 0,
        summary: 'Insufficient credits to settle patrol fine.',
      };
    }

    const nextCredits = Math.max(
      0,
      Math.round((state.credits - estimatedFineCr) * 10) / 10
    );
    // Paying a contraband fine NEVER clears or reduces bounty heat; only clean warrant settlement cools heat.
    const nextHeat =
      flagged.length > 0
        ? clampBountyHeat(currentHeat + cfg.heat.payFineContrabandHeatDelta)
        : clampBountyHeat(currentHeat - cfg.heat.payFineCleanWarrantReduction);
    return {
      ok: true,
      hostile: false,
      finePaid: estimatedFineCr,
      confiscatedTons: 0,
      dumpedItems: [],
      heatDelta: nextHeat - currentHeat,
      factionRepDelta: 0,
      summary:
        estimatedFineCr > 0
          ? flagged.length > 0
            ? `Customs levy ${estimatedFineCr.toFixed(0)} Cr paid — cargo retained, heat unchanged.`
            : `Warrant levy ${estimatedFineCr.toFixed(0)} Cr settled — patrol standing down.`
          : 'Transponder cleared — patrol standing down.',
      state: {
        ...state,
        credits: nextCredits,
        bountyHeat: nextHeat,
      },
    };
  }

  if (choice === 'dump') {
    const nextCargo: CargoManifest = { ...state.cargo };
    const nextBasis: Record<string, number> = { ...state.avgCostBasis };
    const dumpedItems: Array<{ commodityId: string; quantity: number }> = [];
    for (const item of flagged) {
      dumpedItems.push({ commodityId: item.commodityId, quantity: item.quantity });
      delete nextCargo[item.commodityId];
      delete nextBasis[item.commodityId];
    }
    const dumpedTons = dumpedItems.reduce((s, d) => s + d.quantity, 0);
    const nextHeat = clampBountyHeat(
      currentHeat + (dumpedTons > 0 ? cfg.heat.dumpContrabandHeatGain : 0)
    );
    return {
      ok: true,
      hostile: false,
      finePaid: 0,
      confiscatedTons: 0,
      dumpedItems,
      heatDelta: nextHeat - currentHeat,
      factionRepDelta: 0,
      summary:
        dumpedTons > 0
          ? `Jettisoned ${dumpedTons}t contraband (+${nextHeat - currentHeat} Heat) — pods flagged illegal.`
          : 'No contraband found in hold — patrol cleared.',
      state: {
        ...state,
        cargo: nextCargo,
        avgCostBasis: nextBasis,
        bountyHeat: nextHeat,
      },
    };
  }

  if (choice === 'run') {
    const isTimedOutWantedAutoRun =
      Boolean(options?.timedOut) && currentHeat >= cfg.scan.autoRunHeatThreshold;
    const heatGain = isTimedOutWantedAutoRun
      ? cfg.heat.timedOutAutoRunExtraHeat
      : flagged.length > 0
        ? cfg.heat.runWithContrabandHeatGain
        : cfg.heat.runCleanHeatGain;
    const nextHeat = clampBountyHeat(currentHeat + heatGain);
    const repDelta = -cfg.reputationAndHostility.runRepPenalty;
    const repRes = addFactionReputation(state.factionReputation, faction, repDelta);
    const hostRes = addFactionHostility(
      state.factionHostility,
      faction,
      cfg.reputationAndHostility.runHostilityGain
    );
    return {
      ok: true,
      hostile: true,
      finePaid: 0,
      confiscatedTons: 0,
      dumpedItems: [],
      heatDelta: nextHeat - currentHeat,
      factionRepDelta: repDelta,
      summary: isTimedOutWantedAutoRun
        ? `Scan hail timed out under existing warrant — ${faction} patrol hostile.`
        : `Evaded ${faction} customs scan — patrol wing hostile (+${nextHeat - currentHeat} Heat).`,
      state: {
        ...state,
        bountyHeat: nextHeat,
        factionReputation: repRes.nextMap,
        factionHostility: hostRes.nextMap,
      },
    };
  }

  // 'comply'
  if (flagged.length === 0) {
    if (currentHeat <= 0) {
      const repDelta = cfg.reputationAndHostility.complyCleanRepGain;
      const repRes = addFactionReputation(state.factionReputation, faction, repDelta);
      return {
        ok: true,
        hostile: false,
        finePaid: 0,
        confiscatedTons: 0,
        dumpedItems: [],
        heatDelta: 0,
        factionRepDelta: repDelta,
        summary: 'Manifest verified clean — patrol cleared.',
        state: {
          ...state,
          factionReputation: repRes.nextMap,
        },
      };
    }

    const warrantPaid = Math.min(state.credits, cooperationFineCr);
    const nextHeat = clampBountyHeat(currentHeat - cfg.heat.complyCleanWarrantReduction);
    return {
      ok: true,
      hostile: false,
      finePaid: Math.round(warrantPaid * 10) / 10,
      confiscatedTons: 0,
      dumpedItems: [],
      heatDelta: nextHeat - currentHeat,
      factionRepDelta: 0,
      summary: `Cargo clean; warrant citation ${warrantPaid.toFixed(0)} Cr settled (${nextHeat - currentHeat} Heat).`,
      state: {
        ...state,
        credits: Math.max(0, Math.round((state.credits - warrantPaid) * 10) / 10),
        bountyHeat: nextHeat,
      },
    };
  }

  // Voluntary compliance with contraband -> confiscate + reduced cooperation fine + minor heat
  const nextCargo: CargoManifest = { ...state.cargo };
  const nextBasis: Record<string, number> = { ...state.avgCostBasis };
  let confiscatedTons = 0;
  for (const item of flagged) {
    confiscatedTons += item.quantity;
    delete nextCargo[item.commodityId];
    delete nextBasis[item.commodityId];
  }
  const finePaid = Math.min(state.credits, cooperationFineCr);
  const unpaidPenalty = cooperationFineCr > state.credits ? cfg.heat.complyUnpaidFineExtraHeat : 0;
  const nextHeat = clampBountyHeat(
    currentHeat + cfg.heat.complyContrabandHeatGain + unpaidPenalty
  );
  const repDelta = -cfg.reputationAndHostility.complyContrabandRepPenalty;
  const repRes = addFactionReputation(state.factionReputation, faction, repDelta);
  const hostRes = addFactionHostility(
    state.factionHostility,
    faction,
    cfg.reputationAndHostility.complyContrabandHostilityGain
  );

  return {
    ok: true,
    hostile: false,
    finePaid: Math.round(finePaid * 10) / 10,
    confiscatedTons,
    dumpedItems: [],
    heatDelta: nextHeat - currentHeat,
    factionRepDelta: repDelta,
    summary: `Surrendered ${confiscatedTons}t contraband; cooperation fine ${finePaid.toFixed(0)} Cr (+${nextHeat - currentHeat} Heat).`,
    state: {
      ...state,
      credits: Math.max(0, Math.round((state.credits - finePaid) * 10) / 10),
      cargo: nextCargo,
      avgCostBasis: nextBasis,
      bountyHeat: nextHeat,
      factionReputation: repRes.nextMap,
      factionHostility: hostRes.nextMap,
    },
  };
}

export function applyPatrolCrimePenalty(
  state: TradingState,
  faction: FactionName,
  crime: 'attack' | 'destroy'
): {
  state: TradingState;
  heatDelta: number;
  factionRepDelta: number;
  hostilityDelta: number;
} {
  const cfg = SMUGGLING_BALANCE_CONFIG;
  const currentHeat = clampBountyHeat(state.bountyHeat ?? 0);
  const heatGain =
    crime === 'destroy' ? cfg.heat.patrolDestroyHeatGain : cfg.heat.patrolAttackHeatGain;
  const repPenalty =
    crime === 'destroy'
      ? cfg.reputationAndHostility.patrolDestroyRepPenalty
      : cfg.reputationAndHostility.patrolAttackRepPenalty;
  const hostilityGain =
    crime === 'destroy'
      ? cfg.reputationAndHostility.patrolDestroyHostilityGain
      : cfg.reputationAndHostility.patrolAttackHostilityGain;

  const nextHeat = clampBountyHeat(currentHeat + heatGain);
  const repRes = addFactionReputation(state.factionReputation, faction, -repPenalty);
  const hostRes = addFactionHostility(state.factionHostility, faction, hostilityGain);

  return {
    heatDelta: nextHeat - currentHeat,
    factionRepDelta: -repPenalty,
    hostilityDelta: hostRes.newHostility - hostRes.previousHostility,
    state: {
      ...state,
      bountyHeat: nextHeat,
      factionReputation: repRes.nextMap,
      factionHostility: hostRes.nextMap,
    },
  };
}

export function applyBountyHeatDecay(
  state: TradingState,
  elapsedSec: number,
  mode: 'flight' | 'docked'
): { state: TradingState; heatDelta: number } {
  const currentHeat = clampBountyHeat(state.bountyHeat ?? 0);
  if (currentHeat <= 0 || elapsedSec <= 0 || !Number.isFinite(elapsedSec)) {
    return { state, heatDelta: 0 };
  }
  const perMinute =
    mode === 'docked'
      ? SMUGGLING_BALANCE_CONFIG.heatDecay.dockedPerMinute
      : SMUGGLING_BALANCE_CONFIG.heatDecay.flightPerMinute;
  const decayAmount = (perMinute / 60) * elapsedSec;
  if (decayAmount < 0.5) {
    return { state, heatDelta: 0 };
  }
  const nextHeat = clampBountyHeat(currentHeat - decayAmount);
  return {
    heatDelta: nextHeat - currentHeat,
    state: nextHeat === currentHeat ? state : { ...state, bountyHeat: nextHeat },
  };
}

export function applyHyperspaceHeatDecay(
  state: TradingState,
  jumps = 1
): { state: TradingState; heatDelta: number } {
  const currentHeat = clampBountyHeat(state.bountyHeat ?? 0);
  if (currentHeat <= 0 || jumps <= 0 || !Number.isFinite(jumps)) {
    return { state, heatDelta: 0 };
  }
  const decay = SMUGGLING_BALANCE_CONFIG.heatDecay.hyperspaceJumpFlat * Math.max(0, Math.floor(jumps));
  const nextHeat = clampBountyHeat(currentHeat - decay);
  return {
    heatDelta: nextHeat - currentHeat,
    state: nextHeat === currentHeat ? state : { ...state, bountyHeat: nextHeat },
  };
}

export function clearBountyHeatAtStation(
  state: TradingState,
  system?: Partial<Pick<StarSystem, 'faction' | 'stationArchetype'>>
): { state: TradingState; ok: boolean; cost: number; error?: string } {
  const target = system ?? state;
  const freeport = isFreeportStation(target);
  const status = getBountyHeatStatus(state.bountyHeat ?? 0, freeport);
  if (status.heat <= 0) {
    return { state, ok: false, cost: 0, error: 'No active bounty heat to clear' };
  }
  if (state.credits + 0.001 < status.clearanceCost) {
    return {
      state,
      ok: false,
      cost: status.clearanceCost,
      error: `Need ${status.clearanceCost} Cr to ${freeport ? 'scrub transponder' : 'settle warrant'}`,
    };
  }
  const faction = target.faction;
  const clrCfg = SMUGGLING_BALANCE_CONFIG.clearance;
  const nextHostility = faction
    ? addFactionHostility(
        state.factionHostility,
        faction,
        -(freeport ? clrCfg.freeportHostilityRelief : clrCfg.lawfulHostilityRelief)
      ).nextMap
    : state.factionHostility;

  return {
    ok: true,
    cost: status.clearanceCost,
    state: {
      ...state,
      credits: Math.max(0, Math.round((state.credits - status.clearanceCost) * 10) / 10),
      bountyHeat: 0,
      ...(nextHostility ? { factionHostility: nextHostility } : {}),
    },
  };
}

export interface RouteLegalRiskSummary {
  scanChancePct: number;
  riskTier: 'Low' | 'Moderate' | 'High' | 'Severe';
  bannedHeldItems: Array<{
    commodityId: string;
    commodityName: string;
    quantity: number;
    estimatedValue: number;
  }>;
  estimatedFineCr: number;
  heatImpactIfCaught: number;
  isFreeportDest: boolean;
}

export function computeRouteLegalRisk(
  destination: Pick<StarSystem, 'faction' | 'stationArchetype' | 'securityLevel'>,
  cargo: CargoManifest = {},
  bountyHeat = 0,
  extraProposedCommodity?: { commodityId: string; quantity?: number },
  standingContext?: {
    factionReputation?: Partial<Record<FactionName, number>>;
    factionHostility?: Partial<Record<FactionName, number>>;
  }
): RouteLegalRiskSummary {
  const isFreeportDest = isFreeportStation(destination);
  const mergedCargo: CargoManifest = { ...cargo };
  if (extraProposedCommodity && (extraProposedCommodity.quantity ?? 1) > 0) {
    mergedCargo[extraProposedCommodity.commodityId] =
      (mergedCargo[extraProposedCommodity.commodityId] ?? 0) +
      Math.floor(extraProposedCommodity.quantity ?? 1);
  }

  const bannedHeldItems = isFreeportDest
    ? []
    : getContrabandInCargo(mergedCargo, destination.faction, destination.stationArchetype);
  const inFlightPatrolItems =
    destination.securityLevel === 'Anarchy'
      ? []
      : getInFlightPatrolContraband(mergedCargo, destination.faction);

  const standingTier = standingContext?.factionReputation
    ? getFactionStanding(
        destination.faction,
        standingContext.factionReputation[destination.faction] ?? 0
      ).tierIndex
    : 0;
  const hostility = standingContext?.factionHostility?.[destination.faction] ?? 0;

  const scanCfg = SMUGGLING_BALANCE_CONFIG.scan;
  const prob = getPatrolScanTriggerProbability(
    destination.securityLevel,
    bountyHeat,
    inFlightPatrolItems.length > 0,
    { standingTier, hostility }
  );
  const scanChancePct =
    destination.securityLevel === 'Anarchy'
      ? scanCfg.routeRiskMinPct
      : Math.max(scanCfg.routeRiskMinPct, Math.min(scanCfg.routeRiskMaxPct, Math.round(prob * 100)));

  const fineItems = bannedHeldItems.length > 0 ? bannedHeldItems : inFlightPatrolItems;
  const { estimatedFineCr, heatDeltaIfCaught } = computePatrolScanFine(
    fineItems,
    bountyHeat,
    destination.securityLevel,
    { standingTier, hostility }
  );

  let riskTier: RouteLegalRiskSummary['riskTier'] = 'Low';
  if (bannedHeldItems.length > 0 || (inFlightPatrolItems.length > 0 && destination.securityLevel !== 'Anarchy')) {
    riskTier =
      scanChancePct >= 50 ? 'Severe' : scanChancePct >= 28 ? 'High' : 'Moderate';
  } else if (bountyHeat >= 50 || hostility >= 45) {
    riskTier = 'High';
  } else if (bountyHeat >= 20 || hostility >= 20) {
    riskTier = 'Moderate';
  }

  return {
    scanChancePct,
    riskTier,
    bannedHeldItems,
    estimatedFineCr,
    heatImpactIfCaught: heatDeltaIfCaught,
    isFreeportDest,
  };
}




