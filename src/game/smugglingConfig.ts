import type { SecurityLevel } from './types';

export interface SmugglingBalanceConfig {
  readonly scan: {
    readonly durationSec: number;
    readonly triggerRangeM: number;
    readonly patrolCooldownSec: number;
    readonly systemCooldownSec: number;
    readonly arrivalCooldownSec: number;
    readonly newPilotGraceSec: number;
    readonly autoRunHeatThreshold: number;
    readonly maxProbabilityCap: number;
    readonly cleanBaseBySecurity: Readonly<Record<SecurityLevel, number>>;
    readonly contrabandBoost: number;
    readonly heatBoostPerPoint: number;
    readonly heatBoostMax: number;
    readonly standingTierScanDiscount: number;
    readonly hostilityPerPointScanBoost: number;
    readonly standingScanMinMult: number;
    readonly standingScanMaxMult: number;
    readonly routeRiskCleanBasePctBySecurity: Readonly<Record<SecurityLevel, number>>;
    readonly routeRiskContrabandPct: number;
    readonly routeRiskHeatPerPointPct: number;
    readonly routeRiskMinPct: number;
    readonly routeRiskMaxPct: number;
  };
  readonly fines: {
    readonly securityMultipliers: Readonly<Record<SecurityLevel, number>>;
    readonly contrabandValueRate: number;
    readonly contrabandPerTonCr: number;
    readonly minContrabandFineCr: number;
    readonly warrantPerHeatCr: number;
    readonly complyCleanWarrantDiscount: number;
    readonly complyContrabandCooperationRate: number;
    readonly complyContrabandMinFineCr: number;
    readonly standingTierFineDiscount: number;
    readonly hostilityPerPointFineBoost: number;
    readonly standingFineMinMult: number;
    readonly standingFineMaxMult: number;
  };
  readonly heat: {
    readonly min: number;
    readonly max: number;
    readonly flaggedThreshold: number;
    readonly wantedThreshold: number;
    readonly mostWantedThreshold: number;
    readonly complyCleanWarrantReduction: number;
    readonly complyContrabandHeatGain: number;
    readonly complyUnpaidFineExtraHeat: number;
    readonly dumpContrabandHeatGain: number;
    readonly payFineContrabandHeatDelta: number;
    readonly payFineCleanWarrantReduction: number;
    readonly runWithContrabandHeatGain: number;
    readonly runCleanHeatGain: number;
    readonly timedOutAutoRunExtraHeat: number;
    readonly patrolAttackHeatGain: number;
    readonly patrolDestroyHeatGain: number;
  };
  readonly heatDecay: {
    readonly flightPerMinute: number;
    readonly dockedPerMinute: number;
    readonly hyperspaceJumpFlat: number;
    readonly distressJumpFlat: number;
    readonly escapePodFlat: number;
  };
  readonly clearance: {
    readonly lawfulBaseCr: number;
    readonly lawfulPerHeatCr: number;
    readonly lawfulQuadraticCr: number;
    readonly lawfulMinCr: number;
    readonly freeportDiscountMult: number;
    readonly freeportMinCr: number;
    readonly lawfulHostilityRelief: number;
    readonly freeportHostilityRelief: number;
  };
  readonly reputationAndHostility: {
    readonly maxHostility: number;
    readonly complyCleanRepGain: number;
    readonly complyContrabandRepPenalty: number;
    readonly complyContrabandHostilityGain: number;
    readonly runRepPenalty: number;
    readonly runHostilityGain: number;
    readonly patrolAttackRepPenalty: number;
    readonly patrolAttackHostilityGain: number;
    readonly patrolDestroyRepPenalty: number;
    readonly patrolDestroyHostilityGain: number;
    readonly pirateKillHostilityRelief: number;
    readonly contractCompleteHostilityRelief: number;
  };
  readonly canisters: {
    readonly patrolInterceptDelaySec: number;
    readonly patrolInterceptRangeM: number;
    readonly scoopNearPatrolRangeM: number;
  };
  readonly market: {
    readonly contrabandStockSurplusBase: number;
    readonly contrabandStockStandardBase: number;
    readonly unalignedSupplyBlackMarketMult: number;
    readonly unalignedDemandBlackMarketMult: number;
  };
}

export const SMUGGLING_BALANCE_CONFIG: SmugglingBalanceConfig = {
  scan: {
    durationSec: 8.0,
    triggerRangeM: 2350,
    patrolCooldownSec: 60.0,
    systemCooldownSec: 36.0,
    arrivalCooldownSec: 12.0,
    newPilotGraceSec: 180.0,
    autoRunHeatThreshold: 25,
    maxProbabilityCap: 0.78,
    cleanBaseBySecurity: {
      'High Security': 0.06,
      'Medium Security': 0.03,
      'Low Security': 0.015,
      Anarchy: 0,
    },
    contrabandBoost: 0.28,
    heatBoostPerPoint: 0.0045,
    heatBoostMax: 0.34,
    standingTierScanDiscount: 0.07,
    hostilityPerPointScanBoost: 0.006,
    standingScanMinMult: 0.65,
    standingScanMaxMult: 1.65,
    routeRiskCleanBasePctBySecurity: {
      'High Security': 6,
      'Medium Security': 3,
      'Low Security': 2,
      Anarchy: 0,
    },
    routeRiskContrabandPct: 28,
    routeRiskHeatPerPointPct: 0.45,
    routeRiskMinPct: 1,
    routeRiskMaxPct: 78,
  },
  fines: {
    securityMultipliers: {
      'High Security': 1.45,
      'Medium Security': 0.95,
      'Low Security': 0.65,
      Anarchy: 0.55,
    },
    contrabandValueRate: 0.28,
    contrabandPerTonCr: 10,
    minContrabandFineCr: 110,
    warrantPerHeatCr: 9.0,
    complyCleanWarrantDiscount: 0.75,
    complyContrabandCooperationRate: 0.16,
    complyContrabandMinFineCr: 18,
    standingTierFineDiscount: 0.06,
    hostilityPerPointFineBoost: 0.006,
    standingFineMinMult: 0.72,
    standingFineMaxMult: 1.65,
  },
  heat: {
    min: 0,
    max: 100,
    flaggedThreshold: 1,
    wantedThreshold: 25,
    mostWantedThreshold: 60,
    complyCleanWarrantReduction: 18,
    complyContrabandHeatGain: 2,
    complyUnpaidFineExtraHeat: 8,
    dumpContrabandHeatGain: 8,
    payFineContrabandHeatDelta: 0,
    payFineCleanWarrantReduction: 18,
    runWithContrabandHeatGain: 28,
    runCleanHeatGain: 20,
    timedOutAutoRunExtraHeat: 0,
    patrolAttackHeatGain: 18,
    patrolDestroyHeatGain: 28,
  },
  heatDecay: {
    flightPerMinute: 1.5,
    dockedPerMinute: 6.0,
    hyperspaceJumpFlat: 6,
    distressJumpFlat: 6,
    escapePodFlat: 15,
  },
  clearance: {
    lawfulBaseCr: 30,
    lawfulPerHeatCr: 28,
    lawfulQuadraticCr: 0.55,
    lawfulMinCr: 75,
    freeportDiscountMult: 0.72,
    freeportMinCr: 55,
    lawfulHostilityRelief: 25,
    freeportHostilityRelief: 10,
  },
  reputationAndHostility: {
    maxHostility: 100,
    complyCleanRepGain: 1,
    complyContrabandRepPenalty: 3,
    complyContrabandHostilityGain: 8,
    runRepPenalty: 8,
    runHostilityGain: 16,
    patrolAttackRepPenalty: 10,
    patrolAttackHostilityGain: 14,
    patrolDestroyRepPenalty: 25,
    patrolDestroyHostilityGain: 24,
    pirateKillHostilityRelief: 4,
    contractCompleteHostilityRelief: 12,
  },
  canisters: {
    patrolInterceptDelaySec: 3.0,
    patrolInterceptRangeM: 2350,
    scoopNearPatrolRangeM: 2350,
  },
  market: {
    contrabandStockSurplusBase: 19,
    contrabandStockStandardBase: 9,
    unalignedSupplyBlackMarketMult: 0.8,
    unalignedDemandBlackMarketMult: 1.25,
  },
};
