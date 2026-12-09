import { deriveSystemSecurityLevel, getCombatRankProgress } from './combat';
import {
  MAX_ACTIVE_CONTRACTS,
  canClaimContractAtStation,
  computeEffectiveContractPayout,
} from './contracts';
import { CANONICAL_FACTIONS, getFactionSpec, getFactionStanding } from './factions';
import {
  SHIP_CLASSES,
  computeShipCapacities,
  formatEconomyShortList,
  getShipClassSpec,
  getShipTradeInQuote,
  isShipSoldAtSystem,
} from './ships';
import {
  DEFAULT_STATION_STRUCTURE_ID,
  getStationStructureSpec,
  hasStationService,
  isSecondaryStationStructure,
  structureHasBlackMarket,
  structureHasMarket,
} from './stationServices';
import {
  CARGO_UPGRADE_INCREMENT,
  CARGO_UPGRADE_MAX_TIER,
  COMMODITY_CATEGORIES,
  COMMODITY_DESCRIPTIONS,
  FUEL_COST_PER_LY,
  FUEL_SCOOP_COST,
  HULL_REPAIR_COST_PER_POINT,
  PULSE_LASER_MK2_COST,
  SHIELD_BOOSTER_COST,
  getBountyHeatStatus,
  getCargoUpgradeCost,
  getCargoUsed,
  getCommodityLegality,
  getEffectiveFuelCostPerLy,
  getEffectiveOutfittingCost,
  getEffectiveRepairCostPerPoint,
  getHideoutExchangeQuote,
  getMaxBuyableQuantity,
  isBlackMarketExchangeCommodity,
  isFreeportStation,
} from './trading';
import type {
  CargoManifest,
  CombatRank,
  CommodityCategory,
  CommodityLegality,
  CommodityMarketItem,
  Contract,
  EconomyType,
  FactionName,
  SecurityLevel,
  ServiceId,
  ShipClassId,
  ShipClassSpec,
  ShipUpgrades,
  StarSystem,
  StationArchetype,
  StationStructureId,
  StationStructureSpec,
  TradingState,
} from './types';

export type StationTab =
  | 'market'
  | 'blackMarket'
  | 'customs'
  | 'contracts'
  | 'shipyard'
  | 'refuel'
  | 'status';

export type ConcourseCategoryFilter = 'All' | CommodityCategory;

export type MarketLegalityBadgeKind = 'black_market' | 'contraband' | 'legal';

export interface ConcourseTabDef {
  id: StationTab;
  label: string;
}

export function deriveConcourseTabs(params: {
  services: readonly ServiceId[];
  activeContractsCount: number;
  claimableCount: number;
  structureId?: StationStructureId;
  structureSpec?: Pick<StationStructureSpec, 'concourseTabLabel'>;
}): ConcourseTabDef[] {
  const { services, activeContractsCount, claimableCount, structureId, structureSpec } = params;
  const spec = structureSpec ?? (structureId ? getStationStructureSpec(structureId) : undefined);
  const tabs: ConcourseTabDef[] = [];

  if (hasStationService(services, 'market')) {
    tabs.push({ id: 'market', label: 'Commodity Market' });
  } else if (hasStationService(services, 'blackMarket')) {
    tabs.push({ id: 'blackMarket', label: spec?.concourseTabLabel ?? 'Black Market' });
  } else if (hasStationService(services, 'security')) {
    tabs.push({ id: 'customs', label: spec?.concourseTabLabel ?? 'Customs' });
  }

  if (hasStationService(services, 'contracts')) {
    tabs.push({
      id: 'contracts',
      label:
        claimableCount > 0
          ? `Contracts (${activeContractsCount} · ${claimableCount} Ready)`
          : activeContractsCount > 0
            ? `Contracts (${activeContractsCount})`
            : 'Contracts',
    });
  }

  if (hasStationService(services, 'shipyard') || hasStationService(services, 'outfitting')) {
    tabs.push({ id: 'shipyard', label: 'Shipyard / Outfitting' });
  }

  if (hasStationService(services, 'refuel') || hasStationService(services, 'repair')) {
    tabs.push({ id: 'refuel', label: 'Fuel / Refuel' });
  }

  tabs.push({ id: 'status', label: 'Status' });
  return tabs;
}

export function isHighlightedFreeportBlackMarketItem(
  item: CommodityMarketItem,
  isFreeport: boolean
): boolean {
  if (!isFreeport) return false;
  const factionCheck = getCommodityLegality(item.id, 'The Terran Directorate', 'coriolis');
  return (
    item.category === 'Contraband' ||
    item.legality === 'contraband' ||
    factionCheck === 'contraband'
  );
}

export interface MarketRowViewModel {
  item: CommodityMarketItem;
  owned: number;
  avgCost: number | undefined;
  localLegality: CommodityLegality;
  isBannedHere: boolean;
  inBlackMarketSection: boolean;
  badgeKind: MarketLegalityBadgeKind;
  badgeLabel: 'BLACK MARKET' | 'CONTRABAND' | 'LEGAL';
  isBannedAtDest: boolean;
  destBannedLabel: string | null;
  trendLabel: '▲ HIGH' | '▼ LOW' | '— AVG';
  stockLabel: string;
  description: string | undefined;
  maxBuyable: number;
  canBuyOne: boolean;
  canSell: boolean;
  buyPrice?: number;
  sellPrice?: number;
}

export interface BuildMarketRowParams {
  item: CommodityMarketItem;
  owned: number;
  avgCost: number | undefined;
  credits: number;
  cargoFree: number;
  maxBuyable: number;
  currentFaction: FactionName;
  currentArchetype: StationArchetype;
  isFreeport: boolean;
  selectedRouteDestSystem?: Pick<StarSystem, 'id' | 'name' | 'faction' | 'stationArchetype'> | null;
  currentSystemId: string;
  inBlackMarketSection: boolean;
}

export function buildMarketRowViewModel(params: BuildMarketRowParams): MarketRowViewModel {
  const {
    item,
    owned,
    avgCost,
    credits,
    cargoFree,
    maxBuyable,
    currentFaction,
    currentArchetype,
    isFreeport,
    selectedRouteDestSystem,
    currentSystemId,
    inBlackMarketSection,
  } = params;

  const localLegality =
    item.legality ?? getCommodityLegality(item.id, currentFaction, currentArchetype);
  const isBannedHere = !isFreeport && localLegality === 'contraband';

  const destLegality =
    selectedRouteDestSystem && selectedRouteDestSystem.id !== currentSystemId
      ? getCommodityLegality(
          item.id,
          selectedRouteDestSystem.faction,
          selectedRouteDestSystem.stationArchetype
        )
      : null;
  const isBannedAtDest = destLegality === 'contraband';
  const destBannedLabel =
    isBannedAtDest && selectedRouteDestSystem
      ? `BANNED AT ${selectedRouteDestSystem.name.toUpperCase()}`
      : null;

  const badgeKind: MarketLegalityBadgeKind = inBlackMarketSection
    ? 'black_market'
    : isBannedHere
      ? 'contraband'
      : 'legal';
  const badgeLabel =
    badgeKind === 'black_market'
      ? 'BLACK MARKET'
      : badgeKind === 'contraband'
        ? 'CONTRABAND'
        : 'LEGAL';

  const effectiveMaxBuyable = isBannedHere ? 0 : maxBuyable;
  const canBuyOne =
    !isBannedHere && item.stock > 0 && cargoFree > 0 && credits + 0.001 >= item.price;
  const canSell = !isBannedHere && owned > 0;

  const trendLabel =
    item.trend === 'up' ? '▲ HIGH' : item.trend === 'down' ? '▼ LOW' : '— AVG';

  return {
    item,
    owned,
    avgCost,
    localLegality,
    isBannedHere,
    inBlackMarketSection,
    badgeKind,
    badgeLabel,
    isBannedAtDest,
    destBannedLabel,
    trendLabel,
    stockLabel: isBannedHere ? '0t (Restricted)' : `${item.stock}t`,
    description: COMMODITY_DESCRIPTIONS[item.id],
    maxBuyable: effectiveMaxBuyable,
    canBuyOne,
    canSell,
  };
}

export interface CategoryFilterChip {
  category: ConcourseCategoryFilter;
  count: number;
}

export interface MarketExchangeViewModel {
  categoryCounts: CategoryFilterChip[];
  standardRows: MarketRowViewModel[];
  blackMarketRows: MarketRowViewModel[];
}

export function buildMarketExchangeView(params: {
  trading: Pick<TradingState, 'market' | 'cargo' | 'avgCostBasis' | 'credits' | 'cargoCapacity'>;
  currentSystem: Pick<StarSystem, 'id' | 'faction' | 'stationArchetype'>;
  selectedRouteDestSystem?: Pick<StarSystem, 'id' | 'name' | 'faction' | 'stationArchetype'> | null;
  categoryFilter: ConcourseCategoryFilter;
  isFreeport: boolean;
  blackMarketEnabled: boolean;
}): MarketExchangeViewModel {
  const {
    trading,
    currentSystem,
    selectedRouteDestSystem,
    categoryFilter,
    isFreeport,
    blackMarketEnabled,
  } = params;

  const cargoFree = trading.cargoCapacity - getCargoUsed(trading.cargo);
  const categoryCounts: CategoryFilterChip[] = (
    ['All', ...COMMODITY_CATEGORIES] as const
  ).map((category) => ({
    category,
    count:
      category === 'All'
        ? trading.market.length
        : trading.market.filter((m) => m.category === category).length,
  }));

  const filteredItems = trading.market.filter(
    (item) => categoryFilter === 'All' || item.category === categoryFilter
  );

  const splitBlackMarket = isFreeport && blackMarketEnabled;
  const standardItems = splitBlackMarket
    ? filteredItems.filter((item) => !isHighlightedFreeportBlackMarketItem(item, isFreeport))
    : filteredItems;
  const blackMarketItems = splitBlackMarket
    ? filteredItems.filter((item) => isHighlightedFreeportBlackMarketItem(item, isFreeport))
    : [];

  const toRow = (item: CommodityMarketItem, inBlackMarketSection: boolean): MarketRowViewModel =>
    buildMarketRowViewModel({
      item,
      owned: trading.cargo[item.id] ?? 0,
      avgCost: trading.avgCostBasis[item.id],
      credits: trading.credits,
      cargoFree,
      maxBuyable: getMaxBuyableQuantity(
        trading as TradingState,
        item.id
      ),
      currentFaction: currentSystem.faction,
      currentArchetype: currentSystem.stationArchetype,
      isFreeport,
      selectedRouteDestSystem,
      currentSystemId: currentSystem.id,
      inBlackMarketSection,
    });

  return {
    categoryCounts,
    standardRows: standardItems.map((item) => toRow(item, false)),
    blackMarketRows: blackMarketItems.map((item) => toRow(item, true)),
  };
}

export interface BlackMarketExchangeViewModel {
  rows: MarketRowViewModel[];
  totalContrabandListed: number;
}

/**
 * Pure view builder for a contraband-only black-market window onto the system's
 * single market (e.g., Smuggler's Hideout). Applies hideout buy/sell spread and
 * visible stock cap without creating a second market.
 */
export function buildBlackMarketExchangeView(params: {
  trading: Pick<
    TradingState,
    'market' | 'cargo' | 'avgCostBasis' | 'credits' | 'cargoCapacity' | 'structureId' | 'faction' | 'stationArchetype'
  >;
  currentSystem: Pick<StarSystem, 'id' | 'faction' | 'stationArchetype'>;
  selectedRouteDestSystem?: Pick<StarSystem, 'id' | 'name' | 'faction' | 'stationArchetype'> | null;
}): BlackMarketExchangeViewModel {
  const { trading, currentSystem, selectedRouteDestSystem } = params;
  const cargoFree = trading.cargoCapacity - getCargoUsed(trading.cargo);
  const contrabandItems = trading.market.filter((item) =>
    isBlackMarketExchangeCommodity(item.id, currentSystem.faction, currentSystem.stationArchetype)
  );

  const rows: MarketRowViewModel[] = contrabandItems.map((item) => {
    const quote = getHideoutExchangeQuote(item);
    const owned = trading.cargo[item.id] ?? 0;
    const baseRow = buildMarketRowViewModel({
      item: { ...item, price: quote.buyPrice, stock: quote.visibleStock },
      owned,
      avgCost: trading.avgCostBasis[item.id],
      credits: trading.credits,
      cargoFree,
      maxBuyable: getMaxBuyableQuantity(
        {
          ...(trading as TradingState),
          faction: trading.faction ?? currentSystem.faction,
          stationArchetype: trading.stationArchetype ?? currentSystem.stationArchetype,
        },
        item.id
      ),
      currentFaction: currentSystem.faction,
      currentArchetype: currentSystem.stationArchetype,
      isFreeport: true,
      selectedRouteDestSystem,
      currentSystemId: currentSystem.id,
      inBlackMarketSection: true,
    });

    return {
      ...baseRow,
      buyPrice: quote.buyPrice,
      sellPrice: quote.sellPrice,
      stockLabel: `${quote.visibleStock}t`,
      canBuyOne:
        quote.visibleStock > 0 && cargoFree > 0 && trading.credits + 0.001 >= quote.buyPrice,
      canSell: owned > 0,
    };
  });

  return {
    rows,
    totalContrabandListed: rows.length,
  };
}

export interface SecurityClearanceViewModel {
  heat: number;
  label: 'Clean' | 'Flagged' | 'Wanted' | 'Most Wanted';
  clearanceCost: number;
  canAfford: boolean;
  buttonLabel: string;
  isOutpost: boolean;
  mainStationCost: number;
}

export function buildSecurityClearanceView(
  bountyHeat: number,
  credits: number,
  isFreeport: boolean,
  structureId?: StationStructureId
): SecurityClearanceViewModel {
  const spec = getStationStructureSpec(structureId);
  const isSecondary = isSecondaryStationStructure(structureId);
  const isDedicatedBlackMarket = !structureHasMarket(spec) && structureHasBlackMarket(spec);
  const isOutpost = isSecondary && !isDedicatedBlackMarket;
  const effectiveFreeport = isDedicatedBlackMarket || (!isSecondary && isFreeport);
  const status = getBountyHeatStatus(bountyHeat, effectiveFreeport, structureId);
  const mainStationStatus = getBountyHeatStatus(bountyHeat, false, DEFAULT_STATION_STRUCTURE_ID);
  return {
    heat: status.heat,
    label: status.label,
    clearanceCost: status.clearanceCost,
    canAfford: credits + 0.001 >= status.clearanceCost,
    buttonLabel: effectiveFreeport
      ? `Scrub ID (${status.clearanceCost} Cr)`
      : `Settle Warrant (${status.clearanceCost} Cr)`,
    isOutpost,
    mainStationCost: mainStationStatus.clearanceCost,
  };
}

export interface ActiveContractCardViewModel {
  contract: Contract;
  ready: boolean;
  holdQty: number;
  currentProgress: number;
  progressPct: number;
  payout: { totalPayout: number; bonusCredits: number };
}

export interface AvailableContractCardViewModel {
  contract: Contract;
  payout: { totalPayout: number; bonusCredits: number };
  atLimit: boolean;
}

export interface ContractsBoardViewModel {
  activeCards: ActiveContractCardViewModel[];
  availableCards: AvailableContractCardViewModel[];
  claimableCount: number;
  atLimit: boolean;
}

export function buildContractsBoardView(params: {
  activeContracts: Contract[];
  availableContracts: Contract[];
  systemId: string;
  currentFaction: FactionName;
  cargo: CargoManifest;
  factionReputation?: Partial<Record<FactionName, number>>;
  contractBonusRate: number;
}): ContractsBoardViewModel {
  const {
    activeContracts,
    availableContracts,
    systemId,
    currentFaction,
    cargo,
    factionReputation,
    contractBonusRate,
  } = params;

  const activeCards: ActiveContractCardViewModel[] = activeContracts.map((c) => {
    const ready = canClaimContractAtStation(c, systemId, cargo);
    const holdQty = c.type === 'haulage' && c.commodityId ? cargo[c.commodityId] ?? 0 : 0;
    const currentProgress = c.type === 'haulage' ? Math.min(c.targetCount, holdQty) : c.progress;
    const progressPct = Math.min(
      100,
      Math.round((currentProgress / Math.max(1, c.targetCount)) * 100)
    );
    const issuerFaction = c.issuerFaction ?? currentFaction;
    const issuerBonusRate = getFactionStanding(
      issuerFaction,
      factionReputation?.[issuerFaction] ?? 0
    ).contractBonusRate;
    const payout = computeEffectiveContractPayout(c.rewardCredits, issuerBonusRate);

    return {
      contract: c,
      ready,
      holdQty,
      currentProgress,
      progressPct,
      payout,
    };
  });

  const atLimit = activeContracts.length >= MAX_ACTIVE_CONTRACTS;
  const availableCards: AvailableContractCardViewModel[] = availableContracts.map((c) => ({
    contract: c,
    payout: computeEffectiveContractPayout(c.rewardCredits, contractBonusRate),
    atLimit,
  }));

  return {
    activeCards,
    availableCards,
    claimableCount: activeCards.filter((card) => card.ready).length,
    atLimit,
  };
}

export interface ShipyardCardViewModel {
  ship: ShipClassSpec;
  isOwned: boolean;
  availability: { available: boolean; reason?: string };
  quote: ReturnType<typeof getShipTradeInQuote>;
  targetCapacities: ReturnType<typeof computeShipCapacities>;
  cargoExceedsHold: boolean;
  cargoExcessTons: number;
  canAfford: boolean;
  canCommission: boolean;
  economyShortList: string;
}

export function buildShipyardCardsView(params: {
  currentShipId: ShipClassId | undefined;
  upgrades: ShipUpgrades;
  credits: number;
  cargoUsed: number;
  system: Pick<StarSystem, 'techLevel' | 'economy'>;
  shipyardRebateRate: number;
}): ShipyardCardViewModel[] {
  const { currentShipId, upgrades, credits, cargoUsed, system, shipyardRebateRate } = params;
  const currentSpec = getShipClassSpec(currentShipId);

  return SHIP_CLASSES.map((ship) => {
    const isOwned = currentSpec.id === ship.id;
    const availability = isShipSoldAtSystem(ship, system);
    const quote = getShipTradeInQuote(currentSpec.id, ship.id, shipyardRebateRate);
    const targetCapacities = computeShipCapacities(ship.id, upgrades);
    const cargoExceedsHold = cargoUsed > targetCapacities.cargoCapacity;
    const canAfford = credits + 0.001 >= quote.netCost;
    const canCommission = !isOwned && availability.available && !cargoExceedsHold && canAfford;

    return {
      ship,
      isOwned,
      availability,
      quote,
      targetCapacities,
      cargoExceedsHold,
      cargoExcessTons: Math.max(0, cargoUsed - targetCapacities.cargoCapacity),
      canAfford,
      canCommission,
      economyShortList: formatEconomyShortList(ship.allowedEconomies),
    };
  });
}

export interface OutfittingViewModel {
  cargoTier: number;
  cargoMaxed: boolean;
  nextCargoCost: number;
  canAffordCargo: boolean;
  effectivePulseLaserCost: number;
  canAffordPulseLaser: boolean;
  effectiveShieldBoosterCost: number;
  canAffordShieldBooster: boolean;
  effectiveFuelScoopCost: number;
  canAffordFuelScoop: boolean;
  maxCargoWithUpgrades: number;
  boostedHullTarget: number;
}

export function buildOutfittingView(params: {
  shipId: ShipClassId | undefined;
  upgrades: ShipUpgrades;
  credits: number;
  shipyardRebateRate: number;
}): OutfittingViewModel {
  const { shipId, upgrades, credits, shipyardRebateRate } = params;
  const currentShip = getShipClassSpec(shipId);
  const cargoTier = upgrades.cargoBayTier;
  const cargoMaxed = cargoTier >= CARGO_UPGRADE_MAX_TIER;
  const nextCargoCost = getCargoUpgradeCost(cargoTier, shipyardRebateRate);
  const effectivePulseLaserCost = getEffectiveOutfittingCost(
    PULSE_LASER_MK2_COST,
    shipyardRebateRate
  );
  const effectiveShieldBoosterCost = getEffectiveOutfittingCost(
    SHIELD_BOOSTER_COST,
    shipyardRebateRate
  );
  const effectiveFuelScoopCost = getEffectiveOutfittingCost(FUEL_SCOOP_COST, shipyardRebateRate);

  return {
    cargoTier,
    cargoMaxed,
    nextCargoCost,
    canAffordCargo: credits + 0.001 >= nextCargoCost,
    effectivePulseLaserCost,
    canAffordPulseLaser: credits + 0.001 >= effectivePulseLaserCost,
    effectiveShieldBoosterCost,
    canAffordShieldBooster: credits + 0.001 >= effectiveShieldBoosterCost,
    effectiveFuelScoopCost,
    canAffordFuelScoop: credits + 0.001 >= effectiveFuelScoopCost,
    maxCargoWithUpgrades:
      currentShip.baseCargoCapacity + CARGO_UPGRADE_MAX_TIER * CARGO_UPGRADE_INCREMENT,
    boostedHullTarget: Math.round(currentShip.baseHull * 1.5),
  };
}

export interface RefuelRepairViewModel {
  effectiveFuelCostPerLy: number;
  effectiveRepairCostPerPoint: number;
  standardFuelCostPerLy: number;
  standardRepairCostPerPoint: number;
  discountPct: number;
  missingFuel: number;
  refuelFullCost: number;
  fuelPct: number;
  canRefuel: boolean;
  missingHull: number;
  repairFullCost: number;
  hullPct: number;
  canRepair: boolean;
}

export function buildRefuelRepairView(params: {
  fuel: number;
  maxFuel: number;
  hull: number;
  maxHull: number;
  credits: number;
  discountRate: number;
}): RefuelRepairViewModel {
  const { fuel, maxFuel, hull, maxHull, credits, discountRate } = params;
  const effectiveFuelCostPerLy = getEffectiveFuelCostPerLy(discountRate);
  const effectiveRepairCostPerPoint = getEffectiveRepairCostPerPoint(discountRate);
  const missingFuel = Math.max(0, Math.round((maxFuel - fuel) * 10) / 10);
  const refuelFullCost = Math.round(missingFuel * effectiveFuelCostPerLy * 10) / 10;
  const canRefuel = missingFuel > 0.05 && credits + 0.001 >= effectiveFuelCostPerLy * 0.1;

  const missingHull = Math.max(0, maxHull - Math.round(hull));
  const repairFullCost = Math.round(missingHull * effectiveRepairCostPerPoint * 10) / 10;
  const canRepair = missingHull > 0 && credits + 0.001 >= effectiveRepairCostPerPoint;

  return {
    effectiveFuelCostPerLy,
    effectiveRepairCostPerPoint,
    standardFuelCostPerLy: FUEL_COST_PER_LY,
    standardRepairCostPerPoint: HULL_REPAIR_COST_PER_POINT,
    discountPct: Math.round(discountRate * 100),
    missingFuel,
    refuelFullCost,
    fuelPct: Math.min(100, (fuel / maxFuel) * 100),
    canRefuel,
    missingHull,
    repairFullCost,
    hullPct: Math.min(100, (hull / maxHull) * 100),
    canRepair,
  };
}

export interface CargoManifestEntry {
  id: string;
  name: string;
  quantity: number;
  avgCost: number | undefined;
}

export interface StatusFactionStandingRow {
  factionName: FactionName;
  badgeColorCss: string;
  title: string;
  reputation: number;
  nextThreshold: number | null;
  progressPct: number;
  hasDiscount: boolean;
  discountLabel: string;
  isLocal: boolean;
}

export interface StatusPanelViewModel {
  systemSecurity: SecurityLevel;
  rankProgress: {
    rank: CombatRank;
    kills: number;
    nextRank: CombatRank | null;
    nextThreshold: number | null;
    progressPct: number;
  };
  cargoManifestRows: CargoManifestEntry[];
  factionRows: StatusFactionStandingRow[];
}

export function buildStatusPanelView(params: {
  economy: EconomyType;
  techLevel: number;
  pirateKills: number;
  cargo: CargoManifest;
  avgCostBasis: Record<string, number>;
  market: CommodityMarketItem[];
  currentFaction: FactionName;
  factionReputation?: Partial<Record<FactionName, number>>;
}): StatusPanelViewModel {
  const {
    economy,
    techLevel,
    pirateKills,
    cargo,
    avgCostBasis,
    market,
    currentFaction,
    factionReputation,
  } = params;

  const systemSecurity = deriveSystemSecurityLevel(economy, techLevel);
  const rankProgress = getCombatRankProgress(pirateKills);

  const cargoManifestRows: CargoManifestEntry[] = Object.entries(cargo)
    .filter(([, qty]) => qty > 0)
    .map(([id, quantity]) => {
      const item = market.find((m) => m.id === id);
      return {
        id,
        name: item?.name ?? id,
        quantity,
        avgCost: avgCostBasis[id],
      };
    });

  const factionRows: StatusFactionStandingRow[] = CANONICAL_FACTIONS.map((factionName) => {
    const spec = getFactionSpec(factionName);
    const standing = getFactionStanding(factionName, factionReputation?.[factionName] ?? 0);
    const perkParts: string[] = [];
    if (standing.discountRate > 0) {
      perkParts.push(`${Math.round(standing.discountRate * 100)}% Fuel/Repair`);
    }
    if (standing.contractBonusRate > 0) {
      perkParts.push(`+${Math.round(standing.contractBonusRate * 100)}% Contracts`);
    }
    if (standing.shipyardRebateRate > 0) {
      perkParts.push(`${Math.round(standing.shipyardRebateRate * 100)}% Yard`);
    }

    return {
      factionName,
      badgeColorCss: spec.badgeColorCss,
      title: standing.title,
      reputation: standing.reputation,
      nextThreshold: standing.nextThreshold,
      progressPct: standing.progressPct,
      hasDiscount: standing.discountRate > 0,
      discountLabel: perkParts.length > 0 ? perkParts.join(' · ') : 'Standard Rates',
      isLocal: currentFaction === factionName,
    };
  });

  return {
    systemSecurity,
    rankProgress,
    cargoManifestRows,
    factionRows,
  };
}

export function resolveConcourseFreeportFlag(
  system: Partial<Pick<StarSystem, 'faction' | 'stationArchetype'>>
): boolean {
  return isFreeportStation(system);
}
