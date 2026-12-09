import { addFactionHostility } from '../factions';
import { HIDEOUT_CONFIG } from '../hideoutStructures';
import {
  isDedicatedBlackMarketDock,
  isSecondaryStationStructure,
} from '../stationServices';
import { OUTPOST_CONFIG } from '../systemStructures';
import type { StarSystem, StationStructureId, TradingState } from '../types';
import { SMUGGLING_BALANCE_CONFIG } from './balanceConfig';
import { isFreeportStation } from './legality';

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
  isFreeport = false,
  structureId?: StationStructureId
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
    if (isDedicatedBlackMarketDock(structureId)) {
      const hideoutRatio =
        HIDEOUT_CONFIG.hideoutHeatClearMultiplier /
        OUTPOST_CONFIG.mainStationWarrantReferenceMultiplier;
      clearanceCost = Math.max(
        HIDEOUT_CONFIG.hideoutHeatMinCr,
        Math.round(lawfulCost * hideoutRatio)
      );
    } else if (structureId === 'customs_outpost') {
      const outpostRatio =
        OUTPOST_CONFIG.outpostWarrantClearMultiplier /
        OUTPOST_CONFIG.mainStationWarrantReferenceMultiplier;
      clearanceCost = Math.max(
        OUTPOST_CONFIG.outpostWarrantMinCr,
        Math.round(lawfulCost * outpostRatio)
      );
    } else {
      clearanceCost = isFreeport
        ? Math.max(clrCfg.freeportMinCr, Math.round(lawfulCost * clrCfg.freeportDiscountMult))
        : lawfulCost;
    }
  }

  return { heat, label, clearanceCost };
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
  system?: Partial<Pick<StarSystem, 'faction' | 'stationArchetype' | 'structureId'>>
): { state: TradingState; ok: boolean; cost: number; error?: string } {
  const target = system ?? state;
  const structureId: StationStructureId | undefined = state.structureId ?? system?.structureId;
  const isDedicatedBlackMarket = isDedicatedBlackMarketDock(structureId);
  const isSecondary = isSecondaryStationStructure(structureId);
  const freeport = isDedicatedBlackMarket || (!isSecondary && isFreeportStation(target));
  const status = getBountyHeatStatus(state.bountyHeat ?? 0, freeport, structureId);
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
