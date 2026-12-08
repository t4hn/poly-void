import type { CargoManifest, SalvageCommodityId, TradingState } from '../types';
import { getCargoUsed } from './commodities';
import { getCommodityLegality, isFreeportStation } from './legality';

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
