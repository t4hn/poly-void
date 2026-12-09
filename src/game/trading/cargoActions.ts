import { HIDEOUT_CONFIG } from '../hideoutStructures';
import { isDedicatedBlackMarketDock } from '../stationServices';
import type {
  CargoManifest,
  CommodityMarketItem,
  FactionName,
  SalvageCommodityId,
  StationArchetype,
  TradingState,
} from '../types';
import { getCargoUsed } from './commodities';
import {
  getCommodityLegality,
  isCoreBlackMarketCommodity,
  isFreeportStation,
} from './legality';

/**
 * Returns true if `commodityId` is traded at a contraband-only black-market
 * exchange (such as a Smuggler's Hideout): either a core black-market good
 * (`category === 'Contraband'`) or illegal under the system's controlling faction.
 */
export function isBlackMarketExchangeCommodity(
  commodityId: string,
  faction?: FactionName,
  stationArchetype?: StationArchetype
): boolean {
  if (isCoreBlackMarketCommodity(commodityId)) {
    return true;
  }
  return getCommodityLegality(commodityId, faction, stationArchetype) === 'contraband';
}

export interface HideoutExchangeQuote {
  buyPrice: number;
  sellPrice: number;
  visibleStock: number;
}

/**
 * Computes the black-market hideout buy/sell spread and visible stock window
 * against a main-market item from the system's single shared market.
 */
export function getHideoutExchangeQuote(
  item: Pick<CommodityMarketItem, 'price' | 'stock'>
): HideoutExchangeQuote {
  return {
    buyPrice: Math.round(item.price * HIDEOUT_CONFIG.buyPriceMultiplier * 10) / 10,
    sellPrice: Math.round(item.price * HIDEOUT_CONFIG.sellPriceMultiplier * 10) / 10,
    visibleStock: Math.max(0, Math.floor(item.stock * HIDEOUT_CONFIG.stockMultiplier)),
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

  const dedicatedBlackMarket = isDedicatedBlackMarketDock(state.structureId);
  let unitPrice = item.price;
  let availableStock = item.stock;

  if (dedicatedBlackMarket) {
    if (!isBlackMarketExchangeCommodity(commodityId, state.faction, state.stationArchetype)) {
      return {
        state,
        ok: false,
        error: `${item.name} is not traded at this black market`,
      };
    }
    const quote = getHideoutExchangeQuote(item);
    unitPrice = quote.buyPrice;
    availableStock = quote.visibleStock;
  } else {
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
  }

  if (availableStock < quantity) return { state, ok: false, error: 'Insufficient station stock' };

  const freeSpace = state.cargoCapacity - getCargoUsed(state.cargo);
  if (freeSpace < quantity) return { state, ok: false, error: 'Cargo hold full' };

  const totalCost = Math.round(unitPrice * quantity * 10) / 10;
  if (state.credits + 0.001 < totalCost) {
    return { state, ok: false, error: 'Insufficient credits' };
  }

  const prevOwned = state.cargo[commodityId] ?? 0;
  const prevAvg = state.avgCostBasis[commodityId] ?? unitPrice;
  const newQty = prevOwned + quantity;
  const weightedAvg =
    Math.round(((prevOwned * prevAvg + quantity * unitPrice) / newQty) * 10) / 10;

  const nextCargo: CargoManifest = {
    ...state.cargo,
    [commodityId]: newQty,
  };
  const nextBasis = {
    ...state.avgCostBasis,
    [commodityId]: weightedAvg,
  };
  const nextMarket = state.market.map((m) =>
    m.id === commodityId ? { ...m, stock: Math.max(0, m.stock - quantity) } : m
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

  let unitPrice = item.price;
  let availableStock = item.stock;

  if (isDedicatedBlackMarketDock(state.structureId)) {
    if (!isBlackMarketExchangeCommodity(commodityId, state.faction, state.stationArchetype)) {
      return 0;
    }
    const quote = getHideoutExchangeQuote(item);
    unitPrice = quote.buyPrice;
    availableStock = quote.visibleStock;
  }

  if (unitPrice <= 0) return 0;
  const freeSpace = Math.max(0, state.cargoCapacity - getCargoUsed(state.cargo));
  const affordable = Math.floor((state.credits + 0.001) / unitPrice);
  return Math.max(0, Math.min(availableStock, freeSpace, affordable));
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

  const dedicatedBlackMarket = isDedicatedBlackMarketDock(state.structureId);
  let unitPrice = item.price;

  if (dedicatedBlackMarket) {
    if (!isBlackMarketExchangeCommodity(commodityId, state.faction, state.stationArchetype)) {
      return {
        state,
        ok: false,
        revenue: 0,
        netProfit: 0,
        error: `${item.name} is not traded at this black market`,
      };
    }
    unitPrice = getHideoutExchangeQuote(item).sellPrice;
  } else {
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
  }

  const revenue = Math.round(unitPrice * quantity * 10) / 10;
  const costBasis = state.avgCostBasis[commodityId] ?? unitPrice;
  const netProfit = Math.round((unitPrice - costBasis) * quantity * 10) / 10;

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
