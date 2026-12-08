import type {
  CommodityMarketItem,
  EconomyType,
  FactionName,
  StarSystem,
  TradingState,
  VisitedMarketRecord,
} from '../types';
import { SMUGGLING_BALANCE_CONFIG } from './balanceConfig';
import { BASE_COMMODITIES } from './commodities';
import { getCommodityLegality, isFreeportStation } from './legality';

export const ECONOMY_PRICE_FACTORS: Record<EconomyType, Record<string, number>> = {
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
