import { generateGalaxySector, MAX_JUMP_RANGE_LY, distanceLY } from './galaxy';
import { getPatrolScanTriggerProbability, PATROL_PURSUIT_SPEED_MPS } from './patrols';
import {
  computePatrolScanFine,
  createInitialTradingState,
  createStationMarket,
  getBountyHeatStatus,
  getCommodityLegality,
  getInFlightPatrolContraband,
  isFreeportStation,
  resolvePatrolScanAction,
} from './trading';
import type { FactionName, SecurityLevel, StarSystem, TradingState } from './types';

export interface MeasuredTradeRoute {
  commodityId: string;
  commodityName: string;
  originName: string;
  originFaction: FactionName;
  originSecurity: SecurityLevel;
  destinationName: string;
  destinationFaction: FactionName;
  destinationSecurity: SecurityLevel;
  buyPrice: number;
  sellPrice: number;
  profitPerTon: number;
  originStock: number;
  holdTons: number;
  grossProfit20t: number;
  contrabandAtOrigin: boolean;
  contrabandAtDestination: boolean;
}

export interface ScanOutcomeMetrics {
  choice: 'comply' | 'dump' | 'pay_fine' | 'run';
  finePaidCr: number;
  cargoLostValueCr: number;
  cargoKeptValueCr: number;
  heatDelta: number;
  heatClearFreeportCr: number;
  heatClearLawfulCr: number;
  factionRepDelta: number;
  hostile: boolean;
  /** Marginal pursuit hull damage risk when running in a ship slower than patrols. */
  pursuitRiskCr: number;
  /** Direct economic cost = finePaidCr + cargoLostValueCr + heatClearFreeportCr (+ pursuitRiskCr). */
  directCostCr: number;
}

export interface SecurityBalanceSnapshot {
  securityLevel: Exclude<SecurityLevel, 'Anarchy'>;
  bestLegalRoute: MeasuredTradeRoute;
  bestContrabandRoute: MeasuredTradeRoute;
  /** Contraband route specifically flagged by patrols in this security tier (or typical contraband cargo). */
  flaggedContrabandSample: {
    commodityId: string;
    commodityName: string;
    patrolFaction: FactionName;
    buyPrice: number;
    sellPrice: number;
    profitPerTon: number;
    grossProfit20t: number;
    scanChanceHeat0: number;
    outcomes: ScanOutcomeMetrics[];
    bestOption: ScanOutcomeMetrics;
    expectedScanCostPerJumpCr: number;
    netExpectedProfit20t: number;
    contrabandToLegalNetRatio: number;
  };
}

export function findBestRouteForSecurity(
  sector: StarSystem[],
  securityLevel: Exclude<SecurityLevel, 'Anarchy'>,
  kind: 'legal' | 'contraband',
  holdTons = 20
): MeasuredTradeRoute {
  let best: MeasuredTradeRoute | null = null;
  const markets = new Map(sector.map((s) => [s.id, createStationMarket(s, 1)]));

  for (const origin of sector) {
    const mOrigin = markets.get(origin.id)!;
    for (const dest of sector) {
      if (origin.id === dest.id || dest.securityLevel !== securityLevel) continue;
      if (distanceLY(origin, dest) > MAX_JUMP_RANGE_LY) continue;
      const mDest = markets.get(dest.id)!;

      for (const itemA of mOrigin) {
        if (itemA.stock <= 0) continue;
        const itemB = mDest.find((m) => m.id === itemA.id);
        if (!itemB) continue;

        const legA = getCommodityLegality(itemA.id, origin.faction, origin.stationArchetype);
        const legB = getCommodityLegality(itemA.id, dest.faction, dest.stationArchetype);
        const canSellAtDest = isFreeportStation(dest) || legB === 'legal';
        if (!canSellAtDest) continue;

        if (kind === 'legal') {
          if (itemA.category === 'Contraband' || legA !== 'legal' || legB !== 'legal') continue;
        } else {
          if (itemA.category !== 'Contraband' && legA !== 'contraband' && legB !== 'contraband') {
            continue;
          }
        }

        const profitPerTon = Math.round((itemB.price - itemA.price) * 10) / 10;
        if (!best || profitPerTon > best.profitPerTon) {
          best = {
            commodityId: itemA.id,
            commodityName: itemA.name,
            originName: origin.name,
            originFaction: origin.faction,
            originSecurity: origin.securityLevel,
            destinationName: dest.name,
            destinationFaction: dest.faction,
            destinationSecurity: dest.securityLevel,
            buyPrice: itemA.price,
            sellPrice: itemB.price,
            profitPerTon,
            originStock: itemA.stock,
            holdTons,
            grossProfit20t: Math.round(profitPerTon * holdTons * 10) / 10,
            contrabandAtOrigin: legA === 'contraband',
            contrabandAtDestination: legB === 'contraband',
          };
        }
      }
    }
  }

  if (!best) {
    throw new Error(`No ${kind} route found for ${securityLevel}`);
  }
  return best;
}

export function measureScanOutcomesForCargo(params: {
  system: StarSystem;
  patrolFaction: FactionName;
  commodityId: string;
  commodityName: string;
  quantity: number;
  buyPricePerTon: number;
  initialHeat?: number;
  hostility?: number;
  credits?: number;
  shipSpeedMps?: number;
}): ScanOutcomeMetrics[] {
  const {
    system,
    patrolFaction,
    commodityId,
    quantity,
    buyPricePerTon,
    initialHeat = 0,
    hostility = 0,
    credits = 10000,
    shipSpeedMps = 240,
  } = params;
  const baseState: TradingState = {
    ...createInitialTradingState(system),
    credits,
    cargo: quantity > 0 ? { [commodityId]: quantity } : {},
    avgCostBasis: quantity > 0 ? { [commodityId]: buyPricePerTon } : {},
    bountyHeat: initialHeat,
    factionHostility: hostility > 0 ? { [patrolFaction]: hostility } : {},
  };

  const baseClearFreeport = initialHeat > 0 ? getBountyHeatStatus(initialHeat, true).clearanceCost : 0;
  const baseClearLawful = initialHeat > 0 ? getBountyHeatStatus(initialHeat, false).clearanceCost : 0;
  const speedDeficit = Math.max(0, PATROL_PURSUIT_SPEED_MPS - shipSpeedMps);
  const secPursuitMult =
    system.securityLevel === 'High Security' ? 1.4 : system.securityLevel === 'Medium Security' ? 1.0 : 0.7;

  const choices: Array<'comply' | 'dump' | 'pay_fine' | 'run'> = [
    'comply',
    'dump',
    'pay_fine',
    'run',
  ];

  return choices.map((choice) => {
    const res = resolvePatrolScanAction(
      baseState,
      choice,
      patrolFaction,
      system.securityLevel
    );
    const remainingQty = res.state.cargo[commodityId] ?? 0;
    const lostQty = Math.max(0, quantity - remainingQty);
    const cargoLostValueCr = Math.round(lostQty * buyPricePerTon * 10) / 10;
    const cargoKeptValueCr = Math.round(remainingQty * buyPricePerTon * 10) / 10;
    const newHeat = res.state.bountyHeat ?? 0;
    const newClearFreeport = newHeat > 0 ? getBountyHeatStatus(newHeat, true).clearanceCost : 0;
    const newClearLawful = newHeat > 0 ? getBountyHeatStatus(newHeat, false).clearanceCost : 0;
    const heatClearFreeportCr = Math.max(0, newClearFreeport - baseClearFreeport);
    const heatClearLawfulCr = Math.max(0, newClearLawful - baseClearLawful);
    const pursuitRiskCr =
      choice === 'run' && speedDeficit > 0
        ? Math.round((250 + speedDeficit * 35) * secPursuitMult)
        : 0;
    const directCostCr =
      Math.round((res.finePaid + cargoLostValueCr + heatClearFreeportCr + pursuitRiskCr) * 10) / 10;

    return {
      choice,
      finePaidCr: res.finePaid,
      cargoLostValueCr,
      cargoKeptValueCr,
      heatDelta: res.heatDelta,
      heatClearFreeportCr,
      heatClearLawfulCr,
      factionRepDelta: res.factionRepDelta,
      hostile: res.hostile,
      pursuitRiskCr,
      directCostCr,
    };
  });
}

export function measureSmugglingBalance(
  seed = 1984,
  holdTons = 20,
  shipSpeedMps = 240
): SecurityBalanceSnapshot[] {
  const sector = generateGalaxySector(seed);
  const levels: Array<Exclude<SecurityLevel, 'Anarchy'>> = [
    'High Security',
    'Medium Security',
    'Low Security',
  ];

  return levels.map((securityLevel) => {
    const bestLegalRoute = findBestRouteForSecurity(sector, securityLevel, 'legal', holdTons);
    const bestContrabandRoute = findBestRouteForSecurity(
      sector,
      securityLevel,
      'contraband',
      holdTons
    );

    const destSystem = sector.find((s) => s.name === bestContrabandRoute.destinationName)!;
    const flaggedDirect = getInFlightPatrolContraband(
      { [bestContrabandRoute.commodityId]: holdTons },
      destSystem.faction
    );
    const patrolSys =
      flaggedDirect.length > 0
        ? destSystem
        : sector.find(
            (s) =>
              s.securityLevel === securityLevel &&
              getInFlightPatrolContraband(
                { [bestContrabandRoute.commodityId]: holdTons },
                s.faction
              ).length > 0
          ) ??
          sector.find(
            (s) => s.securityLevel === securityLevel && s.faction !== 'The Unaligned'
          )!;

    const flagged = getInFlightPatrolContraband(
      { [bestContrabandRoute.commodityId]: holdTons },
      patrolSys.faction
    );
    const sampleCommodityId =
      flagged.length > 0 ? bestContrabandRoute.commodityId : 'narcotics';
    const sampleName =
      flagged.length > 0 ? bestContrabandRoute.commodityName : 'Narcotics';
    const sampleBuy =
      flagged.length > 0 ? bestContrabandRoute.buyPrice : 152.2;
    const sampleSell =
      flagged.length > 0 ? bestContrabandRoute.sellPrice : 430;
    const sampleProfitPerTon = Math.round((sampleSell - sampleBuy) * 10) / 10;
    const sampleGross20t = Math.round(sampleProfitPerTon * holdTons * 10) / 10;

    const scanChanceHeat0 = getPatrolScanTriggerProbability(securityLevel, 0, true);
    const outcomes = measureScanOutcomesForCargo({
      system: patrolSys,
      patrolFaction: patrolSys.faction,
      commodityId: sampleCommodityId,
      commodityName: sampleName,
      quantity: holdTons,
      buyPricePerTon: sampleBuy,
      initialHeat: 0,
      credits: 10000,
      shipSpeedMps,
    });

    const bestOption = [...outcomes].sort((a, b) => a.directCostCr - b.directCostCr)[0];
    const expectedScanCostPerJumpCr =
      Math.round(scanChanceHeat0 * bestOption.directCostCr * 10) / 10;
    const netExpectedProfit20t =
      Math.round((sampleGross20t - expectedScanCostPerJumpCr) * 10) / 10;
    const contrabandToLegalNetRatio =
      bestLegalRoute.grossProfit20t > 0
        ? Math.round((netExpectedProfit20t / bestLegalRoute.grossProfit20t) * 100) / 100
        : 0;

    // Keep unused import check clean if computePatrolScanFine is referenced
    void computePatrolScanFine;

    return {
      securityLevel,
      bestLegalRoute,
      bestContrabandRoute,
      flaggedContrabandSample: {
        commodityId: sampleCommodityId,
        commodityName: sampleName,
        patrolFaction: patrolSys.faction,
        buyPrice: sampleBuy,
        sellPrice: sampleSell,
        profitPerTon: sampleProfitPerTon,
        grossProfit20t: sampleGross20t,
        scanChanceHeat0,
        outcomes,
        bestOption,
        expectedScanCostPerJumpCr,
        netExpectedProfit20t,
        contrabandToLegalNetRatio,
      },
    };
  });
}

export function formatSmugglingBalanceReport(snapshots: SecurityBalanceSnapshot[]): string {
  const lines: string[] = [];
  for (const snap of snapshots) {
    const leg = snap.bestLegalRoute;
    const con = snap.bestContrabandRoute;
    const flg = snap.flaggedContrabandSample;
    lines.push(`=== ${snap.securityLevel} ===`);
    lines.push(
      `  Best Legal Route     : ${leg.commodityName} (${leg.originName} -> ${leg.destinationName}) | buy ${leg.buyPrice} -> sell ${leg.sellPrice} | +${leg.profitPerTon} Cr/t | 20t: +${leg.grossProfit20t} Cr (stock ${leg.originStock})`
    );
    lines.push(
      `  Best Contraband Route: ${con.commodityName} (${con.originName} -> ${con.destinationName}) | buy ${con.buyPrice} -> sell ${con.sellPrice} | +${con.profitPerTon} Cr/t | 20t: +${con.grossProfit20t} Cr (stock ${con.originStock}, bannedAtDest=${con.contrabandAtDestination})`
    );
    lines.push(
      `  Flagged Scan Sample  : 20t ${flg.commodityName} vs ${flg.patrolFaction} patrol (scanChance=${(flg.scanChanceHeat0 * 100).toFixed(0)}%, gross20t=+${flg.grossProfit20t} Cr)`
    );
    for (const o of flg.outcomes) {
      lines.push(
        `    - ${o.choice.padEnd(8)} | fine=${o.finePaidCr.toFixed(1).padStart(7)} | cargoLost=${o.cargoLostValueCr.toFixed(1).padStart(7)} | cargoKept=${o.cargoKeptValueCr.toFixed(1).padStart(7)} | heatDelta=${String(o.heatDelta).padStart(3)} | clear(FP/Law)=${o.heatClearFreeportCr}/${o.heatClearLawfulCr} | rep=${o.factionRepDelta} | directCost=${o.directCostCr.toFixed(1)}`
      );
    }
    lines.push(
      `  Best Option: ${flg.bestOption.choice} (${flg.bestOption.directCostCr.toFixed(1)} Cr) -> Expected Cost/Jump: ${flg.expectedScanCostPerJumpCr.toFixed(1)} Cr | Net Expected 20t: ${flg.netExpectedProfit20t.toFixed(1)} Cr (${flg.contrabandToLegalNetRatio}x legal)`
    );
  }
  return lines.join('\n');
}
