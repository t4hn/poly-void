import { getFactionStanding } from '../factions';
import { getPatrolScanTriggerProbability } from '../patrols';
import type {
  CargoManifest,
  CommodityLegality,
  FactionName,
  StarSystem,
  VisitedMarketRecord,
} from '../types';
import { SMUGGLING_BALANCE_CONFIG } from './balanceConfig';
import { BASE_COMMODITIES, getCommodityMetadata } from './commodities';
import {
  getCommodityLegality,
  getContrabandInCargo,
  getInFlightPatrolContraband,
  isFreeportStation,
} from './legality';
import { ECONOMY_PRICE_FACTORS, createStationMarket } from './market';
import { computePatrolScanFine } from './patrolScan';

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
