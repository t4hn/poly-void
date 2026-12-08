import {
  addFactionHostility,
  addFactionReputation,
  getFactionStanding,
} from '../factions';
import { getFactionCustomsModifiers } from '../patrols';
import type {
  CargoManifest,
  FactionName,
  SecurityLevel,
  TradingState,
} from '../types';
import { SMUGGLING_BALANCE_CONFIG } from './balanceConfig';
import { clampBountyHeat } from './bountyHeat';
import { getInFlightPatrolContraband } from './legality';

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
