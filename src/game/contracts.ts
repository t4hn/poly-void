import { MAX_JUMP_RANGE_LY, distanceLY } from './galaxy';
import { createStationMarket, getSystemTradeHints } from './trading';
import type { CargoManifest, Contract, FactionName, StarSystem, TradingState } from './types';

export const MAX_ACTIVE_CONTRACTS = 3;

export function computeEffectiveContractPayout(
  baseReward: number,
  payoutBonusRate = 0
): { totalPayout: number; bonusCredits: number } {
  const clamped = Math.max(0, Math.min(0.5, payoutBonusRate));
  const totalPayout = Math.round(baseReward * (1 + clamped) * 10) / 10;
  const bonusCredits = Math.round((totalPayout - baseReward) * 10) / 10;
  return { totalPayout, bonusCredits };
}

const OUTLAW_CALLSIGNS = [
  'Dread Pirate Vex',
  "Kael 'Redline' Vance",
  'Baroness Nyx',
  'Corsair Thorne',
  "Ronan 'Ash' Drake",
  'Vespera Kaine',
  'Captain Malakor',
  'Jaxx the Marauder',
];

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function pickReachableTarget(
  candidates: Array<{ system: StarSystem; dist: number }>,
  seed: number,
  predicate?: (sys: StarSystem) => boolean
): { system: StarSystem; dist: number } | null {
  if (candidates.length === 0) return null;
  const preferred = predicate ? candidates.filter((c) => predicate(c.system)) : [];
  const pool = preferred.length > 0 ? preferred : candidates;
  const idx = Math.floor(seededUnit(seed) * Math.min(pool.length, 5));
  return pool[idx] ?? pool[0] ?? null;
}

function describePhenomenonForSurvey(sys: StarSystem): string {
  if (sys.stellarClass === 'black_hole') return 'Black Hole horizon';
  if (sys.stellarClass === 'pulsar') return 'Pulsar magnetosphere';
  if (sys.anomalyType === 'comet') return sys.anomalyName ?? 'ice comet coma';
  if (sys.anomalyType === 'nebula') return sys.anomalyName ?? 'emission nebula';
  if (sys.anomalyType === 'derelict') return sys.anomalyName ?? 'derelict signal beacon';
  return `${sys.securityLevel} frontier beacon`;
}

export function generateBulletinBoard(
  currentSystem: StarSystem,
  sector: StarSystem[],
  boardTick = 1,
  cargoCapacity = 20
): Contract[] {
  const contracts: Contract[] = [];
  const faction: FactionName = currentSystem.faction;
  const seedBase = (currentSystem.index + 1) * 31 + boardTick * 17;
  const currentHints = getSystemTradeHints(currentSystem);
  const currentMarket = createStationMarket(currentSystem, 1);

  const reachable = sector
    .filter((s) => s.id !== currentSystem.id)
    .map((s) => ({
      system: s,
      dist: Math.round(distanceLY(currentSystem, s) * 10) / 10,
    }))
    .filter((e) => e.dist <= MAX_JUMP_RANGE_LY && e.dist >= 0.5)
    .sort((a, b) => a.dist - b.dist);

  const allOtherByDist = sector
    .filter((s) => s.id !== currentSystem.id)
    .map((s) => ({
      system: s,
      dist: Math.round(distanceLY(currentSystem, s) * 10) / 10,
    }))
    .sort((a, b) => a.dist - b.dist);

  const makeHaulageContract = (params: {
    slotKey: string;
    dest: { system: StarSystem; dist: number };
    commodityId: string;
    commodityName: string;
    fallbackUnitPrice: number;
    title: string;
    description: string;
    qty: number;
    bonusMultiplier?: number;
    signatureTag?: string;
  }): Contract => {
    const destMarket = createStationMarket(params.dest.system, 1);
    const destEntry = destMarket.find((m) => m.id === params.commodityId);
    const destUnitPrice = destEntry?.price ?? params.fallbackUnitPrice * 1.25;
    const baseBonus = Math.round((58 + params.dest.dist * 15) * (params.bonusMultiplier ?? 1));
    const rewardCredits = Math.round((destUnitPrice * params.qty + baseBonus) * 10) / 10;

    return {
      id: `ctr-haul-${currentSystem.id}-${params.dest.system.id}-${boardTick}-${params.slotKey}`,
      type: 'haulage',
      title: params.title,
      description: params.description,
      issuerSystemId: currentSystem.id,
      issuerSystemName: currentSystem.name,
      issuerFaction: faction,
      signatureTag: params.signatureTag,
      targetSystemId: params.dest.system.id,
      targetSystemName: params.dest.system.name,
      distanceLY: params.dest.dist,
      commodityId: params.commodityId,
      commodityName: params.commodityName,
      targetCount: params.qty,
      progress: 0,
      rewardCredits,
      status: 'active',
    };
  };

  // 1. Faction Signature Survey (The Veil Anomaly Survey / Reach Frontier Recon)
  if (faction === 'The Veil' || faction === 'The Reach Federation') {
    const isVeil = faction === 'The Veil';
    const surveyPool = isVeil
      ? allOtherByDist.filter(
          (e) =>
            e.system.stellarClass === 'black_hole' ||
            e.system.stellarClass === 'pulsar' ||
            e.system.anomalyType !== null
        )
      : allOtherByDist.filter(
          (e) =>
            e.system.securityLevel === 'Anarchy' ||
            e.system.faction === 'The Unaligned' ||
            e.system.stellarClass !== 'standard' ||
            e.system.anomalyType !== null
        );

    const nearbySurvey = surveyPool.filter((e) => e.dist <= MAX_JUMP_RANGE_LY);
    const mediumSurvey = surveyPool.filter((e) => e.dist <= 13.5);
    const chosenPool =
      nearbySurvey.length > 0
        ? nearbySurvey
        : mediumSurvey.length > 0
          ? mediumSurvey
          : surveyPool.length > 0
            ? surveyPool
            : reachable;

    const surveyTarget =
      chosenPool[Math.floor(seededUnit(seedBase + 11) * Math.min(chosenPool.length, 3))] ??
      chosenPool[0];

    if (surveyTarget) {
      const phenomDesc = describePhenomenonForSurvey(surveyTarget.system);
      const rewardCredits = isVeil
        ? Math.round(215 + surveyTarget.dist * 18)
        : Math.round(175 + surveyTarget.dist * 16);

      contracts.push({
        id: `ctr-survey-${currentSystem.id}-${surveyTarget.system.id}-${boardTick}`,
        type: 'survey',
        title: isVeil
          ? `Veil Anomaly Survey: ${surveyTarget.system.name}`
          : `Reach Frontier Recon: ${surveyTarget.system.name}`,
        description: isVeil
          ? `Jump to ${surveyTarget.system.name} (${surveyTarget.dist.toFixed(1)} LY) to capture ${phenomDesc} telemetry, then dock at any station to upload harmonic logs.`
          : `Conduct frontier patrol reconnaissance in ${surveyTarget.system.name} (${phenomDesc}, ${surveyTarget.dist.toFixed(1)} LY), then dock to file marshal telemetry.`,
        issuerSystemId: currentSystem.id,
        issuerSystemName: currentSystem.name,
        issuerFaction: faction,
        signatureTag: isVeil ? 'Veil Anomaly Survey' : 'Federal Recon Order',
        targetSystemId: surveyTarget.system.id,
        targetSystemName: surveyTarget.system.name,
        distanceLY: surveyTarget.dist,
        targetCount: 1,
        progress: 0,
        rewardCredits,
        status: 'active',
      });
    }
  }

  // 2. Haulage Contracts (Faction-Signature Slot A + Secondary Slot B)
  if (reachable.length > 0) {
    const maxSafeQty = Math.max(4, Math.min(10, Math.floor(cargoCapacity * 0.5)));
    const bulkSafeQty = Math.max(4, Math.min(14, Math.floor(cargoCapacity * 0.65)));

    let destA = pickReachableTarget(reachable, seedBase + 1);
    let commA =
      currentHints.bestExports[0] ??
      currentHints.highDemand[0] ?? {
        id: 'food',
        name: 'Food',
        estimatedPrice: 16,
        factor: 1,
        legality: 'legal' as const,
      };
    let qtyA = 4 + Math.floor(seededUnit(seedBase + 2) * Math.max(1, maxSafeQty - 3));
    let titleA = `Freight Charter: ${commA.name} → ${destA?.system.name ?? ''}`;
    let descA = '';
    let bonusMultA = 1.0;
    let sigTagA: string | undefined;

    if (faction === 'The Auroran Assembly') {
      const preciousItem = currentMarket.find((m) => m.id === 'precious_metals');
      const isoItem = currentMarket.find((m) => m.id === 'volatile_isotopes');
      const alloyItem = currentMarket.find((m) => m.id === 'alloys')!;
      const mineralItem = currentMarket.find((m) => m.id === 'minerals')!;
      const rollA = seededUnit(seedBase + 12);
      const chosen =
        rollA > 0.72 && preciousItem
          ? preciousItem
          : rollA > 0.48 && isoItem
            ? isoItem
            : rollA > 0.25
              ? alloyItem
              : mineralItem;
      destA =
        pickReachableTarget(
          reachable,
          seedBase + 1,
          (s) =>
            (s.economy === 'Rich Industrial' || s.economy === 'High-Tech' || s.economy === 'Poor Industrial') &&
            (chosen.id !== 'volatile_isotopes' || s.faction !== 'The Elysian Commonwealth')
        ) ?? destA;
      commA = {
        id: chosen.id,
        name: chosen.name,
        estimatedPrice: chosen.price,
        factor: 1,
        legality: chosen.legality ?? 'legal',
      };
      qtyA = Math.min(
        bulkSafeQty,
        Math.max(5, Math.floor(bulkSafeQty * (0.75 + seededUnit(seedBase + 2) * 0.25)))
      );
      bonusMultA = 1.2;
      sigTagA = 'Foundry Bulk Order';
      if (destA) {
        titleA = `Auroran Bulk ${commA.name} Run → ${destA.system.name}`;
        descA = `Haul ${qtyA}t of foundry-grade ${commA.name} to ${destA.system.name} (${destA.dist.toFixed(1)} LY) for orbital assembly.`;
      }
    } else if (faction === 'The Elysian Commonwealth') {
      const vintageItem = currentMarket.find((m) => m.id === 'elysian_vintages');
      const medItem = currentMarket.find((m) => m.id === 'medical_supplies');
      const foodItem = currentMarket.find((m) => m.id === 'food')!;
      const textileItem = currentMarket.find((m) => m.id === 'textiles')!;
      const rollE = seededUnit(seedBase + 13);
      const chosen =
        rollE > 0.68 && vintageItem
          ? vintageItem
          : rollE > 0.45 && medItem
            ? medItem
            : rollE > 0.2
              ? foodItem
              : textileItem;
      destA =
        pickReachableTarget(
          reachable,
          seedBase + 1,
          (s) => s.economy !== 'Rich Agricultural'
        ) ?? destA;
      commA = {
        id: chosen.id,
        name: chosen.name,
        estimatedPrice: chosen.price,
        factor: 1,
        legality: chosen.legality ?? 'legal',
      };
      bonusMultA = 1.18;
      sigTagA = chosen.id === 'elysian_vintages' ? 'Reserve Export' : 'Commonwealth Relief';
      if (destA) {
        titleA = `Elysian Charter: ${commA.name} → ${destA.system.name}`;
        descA = `Deliver ${qtyA}t of biosphere ${commA.name} to ${destA.system.name} (${destA.system.economy}, ${destA.dist.toFixed(1)} LY).`;
      }
    } else if (faction === 'The Corellian Bloc') {
      const vintageItem = currentMarket.find((m) => m.id === 'elysian_vintages');
      const luxItem = currentMarket.find((m) => m.id === 'luxury_goods')!;
      const compItem = currentMarket.find((m) => m.id === 'computers')!;
      const rollC = seededUnit(seedBase + 14);
      const chosen =
        rollC > 0.65 && vintageItem ? vintageItem : rollC > 0.35 ? luxItem : compItem;
      destA =
        pickReachableTarget(
          reachable,
          seedBase + 1,
          (s) => s.economy === 'Rich Agricultural' || s.economy === 'Mining' || s.economy === 'Rich Industrial'
        ) ?? destA;
      commA = {
        id: chosen.id,
        name: chosen.name,
        estimatedPrice: chosen.price,
        factor: 1,
        legality: chosen.legality ?? 'legal',
      };
      bonusMultA = 1.22;
      sigTagA = 'Bloc Trade Charter';
      if (destA) {
        titleA = `Corellian Arbitrage: ${commA.name} → ${destA.system.name}`;
        descA = `Execute a bonded ${commA.name} consortium transfer (${qtyA}t) to ${destA.system.name} Exchange (${destA.dist.toFixed(1)} LY).`;
      }
    } else if (faction === 'The Terran Directorate') {
      const medItem = currentMarket.find((m) => m.id === 'medical_supplies');
      const machItem = currentMarket.find((m) => m.id === 'machinery')!;
      const compItem = currentMarket.find((m) => m.id === 'computers')!;
      const rollT = seededUnit(seedBase + 15);
      const pickedItem =
        rollT > 0.6 && medItem ? medItem : rollT > 0.3 ? machItem : compItem;
      const chosen =
        currentHints.bestExports[0] ?? {
          id: pickedItem.id,
          name: pickedItem.name,
          estimatedPrice: pickedItem.price,
          factor: 1,
          legality: pickedItem.legality ?? 'legal',
        };
      destA =
        pickReachableTarget(
          reachable,
          seedBase + 1,
          (s) => s.faction === 'The Terran Directorate' || s.securityLevel === 'High Security'
        ) ?? destA;
      commA = chosen;
      bonusMultA = 1.14;
      sigTagA = 'Directorate Charter';
      if (destA) {
        titleA = `Directorate Charter: ${commA.name} → ${destA.system.name}`;
        descA = `Deliver ${qtyA}t of ${commA.name} to ${destA.system.name} Orbital under Directorate seal (${destA.dist.toFixed(1)} LY).`;
      }
    } else if (faction === 'The Veil') {
      const resItem = currentMarket.find((m) => m.id === 'veil_resonators');
      const compItem = currentMarket.find((m) => m.id === 'computers')!;
      const machItem = currentMarket.find((m) => m.id === 'machinery')!;
      const rollV = seededUnit(seedBase + 16);
      const chosen = rollV > 0.48 && resItem ? resItem : rollV > 0.2 ? compItem : machItem;
      destA =
        pickReachableTarget(
          reachable,
          seedBase + 1,
          (s) =>
            chosen.id !== 'veil_resonators' ||
            (s.faction !== 'The Terran Directorate' && s.faction !== 'The Reach Federation')
        ) ?? destA;
      commA = {
        id: chosen.id,
        name: chosen.name,
        estimatedPrice: chosen.price,
        factor: 1,
        legality: chosen.legality ?? 'legal',
      };
      bonusMultA = 1.18;
      if (destA) {
        titleA = `Veil Instrument Transfer: ${commA.name} → ${destA.system.name}`;
        descA = `Transport ${qtyA}t of calibrated ${commA.name} modules to ${destA.system.name} (${destA.dist.toFixed(1)} LY).`;
      }
    } else if (faction === 'The Reach Federation') {
      bonusMultA = 1.12;
      if (destA) {
        titleA = `Reach Auxiliary Supply: ${commA.name} → ${destA.system.name}`;
        descA = `Deliver ${qtyA}t of ${commA.name} to ${destA.system.name} Orbital (${destA.dist.toFixed(1)} LY).`;
      }
    } else {
      // The Unaligned Freeports — Contraband & Blockade Smuggling Runs
      const narcItem = currentMarket.find((m) => m.id === 'narcotics');
      const aiItem = currentMarket.find((m) => m.id === 'encrypted_ai_cores');
      const relicItem = currentMarket.find((m) => m.id === 'forbidden_relics');
      const munItem = currentMarket.find((m) => m.id === 'munitions');
      const luxItem = currentMarket.find((m) => m.id === 'luxury_goods')!;
      const pool = [narcItem, aiItem, relicItem, munItem, luxItem].filter(
        (x): x is NonNullable<typeof x> => Boolean(x)
      );
      const chosen = pool[Math.floor(seededUnit(seedBase + 17) * pool.length)] ?? luxItem;
      commA = {
        id: chosen.id,
        name: chosen.name,
        estimatedPrice: chosen.price,
        factor: 1,
        legality: chosen.legality ?? 'legal',
      };
      bonusMultA = 1.32;
      sigTagA = 'Freeport Hustle';
      if (destA) {
        titleA = `Freeport Blockade Run: ${commA.name} → ${destA.system.name}`;
        descA = `Run ${qtyA}t of ${commA.name} to ${destA.system.name} (${destA.dist.toFixed(1)} LY) — watch out for customs patrols in flight.`;
      }
    }

    if (destA) {
      contracts.push(
        makeHaulageContract({
          slotKey: 'a',
          dest: destA,
          commodityId: commA.id,
          commodityName: commA.name,
          fallbackUnitPrice: commA.estimatedPrice,
          title: titleA,
          description:
            descA ||
            `Deliver ${qtyA}t of ${commA.name} to ${destA.system.name} Orbital (${destA.dist.toFixed(1)} LY). Purchase locally or source en route.`,
          qty: qtyA,
          bonusMultiplier: bonusMultA,
          signatureTag: sigTagA,
        })
      );
    }

    // Secondary Haulage Contract for non-survey factions so every station maintains a rich 4-card board
    if (
      reachable.length > 1 &&
      faction !== 'The Veil' &&
      faction !== 'The Reach Federation' &&
      destA
    ) {
      const otherReachable = reachable.filter((e) => e.system.id !== destA!.system.id);
      const destB =
        otherReachable[
          Math.floor(seededUnit(seedBase + 3) * Math.min(otherReachable.length, 4))
        ] ?? reachable[0];
      const destHintsB = getSystemTradeHints(destB.system);
      const demandItemB = destHintsB.highDemand[0] ?? commA;
      const qtyB = 4 + Math.floor(seededUnit(seedBase + 4) * Math.max(1, maxSafeQty - 4));

      contracts.push(
        makeHaulageContract({
          slotKey: 'b',
          dest: destB,
          commodityId: demandItemB.id,
          commodityName: demandItemB.name,
          fallbackUnitPrice: demandItemB.estimatedPrice,
          title: `Priority Supply: ${demandItemB.name} → ${destB.system.name}`,
          description: `Rush ${qtyB}t of ${demandItemB.name} to ${destB.system.name} (${destB.system.economy}, ${destB.dist.toFixed(1)} LY).`,
          qty: qtyB,
          bonusMultiplier: 1.05,
        })
      );
    }
  }

  // 3. Faction-Flavored Bounty Warrant
  const hostileNeighbors = reachable.filter(
    (e) =>
      e.system.securityLevel === 'Anarchy' ||
      e.system.securityLevel === 'Low Security' ||
      e.system.securityLevel === 'Medium Security'
  );
  const fallbackHostile =
    hostileNeighbors.length > 0
      ? hostileNeighbors
      : sector
          .filter(
            (s) =>
              s.id !== currentSystem.id &&
              (s.securityLevel === 'Anarchy' ||
                s.securityLevel === 'Low Security' ||
                s.securityLevel === 'Medium Security')
          )
          .map((s) => ({
            system: s,
            dist: Math.round(distanceLY(currentSystem, s) * 10) / 10,
          }))
          .sort((a, b) => a.dist - b.dist);

  if (fallbackHostile.length > 0) {
    const bIdx = Math.floor(seededUnit(seedBase + 5) * Math.min(fallbackHostile.length, 4));
    const targetSys = fallbackHostile[bIdx];
    const callsign =
      OUTLAW_CALLSIGNS[(currentSystem.index + boardTick + bIdx) % OUTLAW_CALLSIGNS.length];
    const archIdx = Math.min(2, Math.floor(seededUnit(seedBase + 6) * 3));
    const targetCount = archIdx === 0 && seededUnit(seedBase + 7) > 0.55 ? 2 : 1;

    const bountyKicker =
      faction === 'The Unaligned'
        ? 45
        : faction === 'The Reach Federation'
          ? 40
          : faction === 'The Corellian Bloc'
            ? 35
            : faction === 'The Terran Directorate'
              ? 20
              : 0;
    const rewardCredits = 165 + archIdx * 55 + (targetCount > 1 ? 85 : 0) + bountyKicker;

    const bountyTitle =
      faction === 'The Reach Federation'
        ? `Reach Marshal Warrant: ${callsign}`
        : faction === 'The Corellian Bloc'
          ? `Corellian Cartel Bounty: ${callsign}`
          : faction === 'The Unaligned'
            ? `Freeport Contract: ${callsign}`
            : faction === 'The Terran Directorate'
              ? `Directorate Warrant: ${callsign}`
              : faction === 'The Veil'
                ? `Veil Signal Purge: ${callsign}`
                : `Bounty Warrant: ${callsign}`;

    const bountyTag =
      faction === 'The Reach Federation'
        ? 'Federal Marshal Warrant'
        : faction === 'The Unaligned'
          ? 'Freeport Hustle'
          : undefined;

    contracts.push({
      id: `ctr-bounty-${currentSystem.id}-${targetSys.system.id}-${boardTick}`,
      type: 'bounty',
      title: bountyTitle,
      description:
        targetCount > 1
          ? `Intercept ${callsign} and their wingman in ${targetSys.system.name} (${targetSys.system.securityLevel}, ${targetSys.dist.toFixed(1)} LY).`
          : `Track down and destroy outlaw ${callsign} in ${targetSys.system.name} (${targetSys.system.securityLevel}, ${targetSys.dist.toFixed(1)} LY).`,
      issuerSystemId: currentSystem.id,
      issuerSystemName: currentSystem.name,
      issuerFaction: faction,
      signatureTag: bountyTag,
      targetSystemId: targetSys.system.id,
      targetSystemName: targetSys.system.name,
      distanceLY: targetSys.dist,
      bountyTargetName: callsign,
      bountyArchetypeIndex: archIdx,
      targetCount,
      progress: 0,
      rewardCredits,
      status: 'active',
    });
  }

  // 4. Local Asteroid Assay / Mining Order
  const isAuroran = faction === 'The Auroran Assembly';
  const oreQuota = isAuroran
    ? 4 + Math.floor(seededUnit(seedBase + 8) * 2) // 4 or 5 canisters
    : 3 + Math.floor(seededUnit(seedBase + 8) * 2); // 3 or 4 canisters
  const miningReward = isAuroran ? oreQuota * 52 + 85 : oreQuota * 45 + 65;
  const miningTitle = isAuroran
    ? `Auroran Foundry Assay: ${currentSystem.name} Belts`
    : faction === 'The Elysian Commonwealth'
      ? `Elysian Mineral Assay: ${currentSystem.name} Belts`
      : faction === 'The Veil'
        ? `Veil Core Sample: ${currentSystem.name} Belts`
        : `Asteroid Assay: ${currentSystem.name} Belts`;

  contracts.push({
    id: `ctr-mining-${currentSystem.id}-${boardTick}`,
    type: 'mining',
    title: miningTitle,
    description: `Fracture asteroids in ${currentSystem.name}'s orbital belts and scoop ${oreQuota} ore canisters, then dock to turn in the assay.`,
    issuerSystemId: currentSystem.id,
    issuerSystemName: currentSystem.name,
    issuerFaction: faction,
    signatureTag: isAuroran ? 'Foundry Bulk Order' : undefined,
    targetSystemId: currentSystem.id,
    targetSystemName: currentSystem.name,
    distanceLY: 0,
    targetCount: oreQuota,
    progress: 0,
    rewardCredits: miningReward,
    status: 'active',
  });

  return contracts;
}

export function getActiveContracts(state: Pick<TradingState, 'activeContracts'>): Contract[] {
  return state.activeContracts ?? [];
}

export function getAvailableContracts(
  state: Pick<TradingState, 'availableContracts'>
): Contract[] {
  return state.availableContracts ?? [];
}

export function acceptContract(
  state: TradingState,
  contractId: string
): { state: TradingState; ok: boolean; contract?: Contract; error?: string } {
  const active = getActiveContracts(state);
  if (active.length >= MAX_ACTIVE_CONTRACTS) {
    return {
      state,
      ok: false,
      error: `Maximum ${MAX_ACTIVE_CONTRACTS} active contracts reached`,
    };
  }
  const available = getAvailableContracts(state);
  const found = available.find((c) => c.id === contractId);
  if (!found) {
    return { state, ok: false, error: 'Contract no longer posted' };
  }
  if (active.some((c) => c.id === contractId)) {
    return { state, ok: false, error: 'Contract already active' };
  }

  const accepted: Contract = { ...found, progress: 0, status: 'active' };
  return {
    ok: true,
    contract: accepted,
    state: {
      ...state,
      activeContracts: [...active, accepted],
      availableContracts: available.filter((c) => c.id !== contractId),
    },
  };
}

export function abandonContract(
  state: TradingState,
  contractId: string
): { state: TradingState; ok: boolean } {
  const active = getActiveContracts(state);
  if (!active.some((c) => c.id === contractId)) {
    return { state, ok: false };
  }
  return {
    ok: true,
    state: {
      ...state,
      activeContracts: active.filter((c) => c.id !== contractId),
    },
  };
}

export function isHaulageReadyToDeliver(
  contract: Contract,
  currentSystemId: string,
  cargo: CargoManifest
): boolean {
  if (contract.type !== 'haulage' || !contract.commodityId) return false;
  if (contract.targetSystemId !== currentSystemId) return false;
  return (cargo[contract.commodityId] ?? 0) >= contract.targetCount;
}

export function canClaimContractAtStation(
  contract: Contract,
  currentSystemId: string,
  cargo: CargoManifest
): boolean {
  if (contract.type === 'haulage') {
    return isHaulageReadyToDeliver(contract, currentSystemId, cargo);
  }
  if (contract.type === 'mining') {
    return contract.status === 'ready' || contract.progress >= contract.targetCount;
  }
  return contract.status === 'ready' || contract.progress >= contract.targetCount;
}

export function claimContractReward(
  state: TradingState,
  contractId: string,
  payoutBonusRate = 0
): {
  state: TradingState;
  ok: boolean;
  rewardCredits: number;
  bonusCredits: number;
  contract?: Contract;
  error?: string;
} {
  const active = getActiveContracts(state);
  const contract = active.find((c) => c.id === contractId);
  if (!contract) {
    return { state, ok: false, rewardCredits: 0, bonusCredits: 0, error: 'Contract not found' };
  }

  if (!canClaimContractAtStation(contract, state.systemId, state.cargo)) {
    return {
      state,
      ok: false,
      rewardCredits: 0,
      bonusCredits: 0,
      error:
        contract.type === 'haulage'
          ? `Deliver ${contract.targetCount}t ${contract.commodityName ?? 'cargo'} at ${contract.targetSystemName}`
          : contract.type === 'survey'
            ? `Jump to ${contract.targetSystemName} to capture telemetry first`
            : 'Contract objectives not yet complete',
    };
  }

  let nextCargo = { ...state.cargo };
  let nextBasis = { ...state.avgCostBasis };

  if (contract.type === 'haulage' && contract.commodityId) {
    const owned = nextCargo[contract.commodityId] ?? 0;
    const remaining = owned - contract.targetCount;
    if (remaining <= 0) {
      delete nextCargo[contract.commodityId];
      delete nextBasis[contract.commodityId];
    } else {
      nextCargo[contract.commodityId] = remaining;
    }
  }

  const { totalPayout, bonusCredits } = computeEffectiveContractPayout(
    contract.rewardCredits,
    payoutBonusRate
  );
  const nextCredits = Math.round((state.credits + totalPayout) * 10) / 10;
  return {
    ok: true,
    rewardCredits: totalPayout,
    bonusCredits,
    contract,
    state: {
      ...state,
      credits: nextCredits,
      cargo: nextCargo,
      avgCostBasis: nextBasis,
      activeContracts: active.filter((c) => c.id !== contractId),
      completedContractsCount: (state.completedContractsCount ?? 0) + 1,
    },
  };
}

export function advanceSurveyContracts(
  state: TradingState,
  systemId: string
): {
  state: TradingState;
  newlyReadyContracts: Contract[];
} {
  const active = getActiveContracts(state);
  if (active.length === 0) {
    return { state, newlyReadyContracts: [] };
  }

  const newlyReadyContracts: Contract[] = [];
  const nextActive = active.map((c) => {
    if (c.type !== 'survey') return c;
    if (c.targetSystemId !== systemId) return c;
    if (c.status === 'ready' || c.progress >= c.targetCount) return c;

    const updated: Contract = {
      ...c,
      progress: c.targetCount,
      status: 'ready',
    };
    newlyReadyContracts.push(updated);
    return updated;
  });

  if (newlyReadyContracts.length === 0) {
    return { state, newlyReadyContracts };
  }

  return {
    newlyReadyContracts,
    state: {
      ...state,
      activeContracts: nextActive,
    },
  };
}

export function advanceMiningContracts(
  state: TradingState,
  systemId: string,
  unitsScooped = 1
): {
  state: TradingState;
  updatedContracts: Contract[];
  newlyReadyContracts: Contract[];
} {
  const active = getActiveContracts(state);
  if (active.length === 0) {
    return { state, updatedContracts: [], newlyReadyContracts: [] };
  }

  const updatedContracts: Contract[] = [];
  const newlyReadyContracts: Contract[] = [];

  const nextActive = active.map((c) => {
    if (c.type !== 'mining') return c;
    if (c.targetSystemId !== systemId) return c;
    if (c.progress >= c.targetCount) return c;

    const nextProgress = Math.min(c.targetCount, c.progress + Math.max(1, unitsScooped));
    const isReady = nextProgress >= c.targetCount;
    const updated: Contract = {
      ...c,
      progress: nextProgress,
      status: isReady ? 'ready' : 'active',
    };
    updatedContracts.push(updated);
    if (isReady) newlyReadyContracts.push(updated);
    return updated;
  });

  if (updatedContracts.length === 0) {
    return { state, updatedContracts, newlyReadyContracts };
  }

  return {
    updatedContracts,
    newlyReadyContracts,
    state: {
      ...state,
      activeContracts: nextActive,
    },
  };
}

export function advanceBountyContractKill(
  state: TradingState,
  contractId: string,
  payoutBonusRate = 0
): {
  state: TradingState;
  completedContract: Contract | null;
  progressedContract: Contract | null;
  rewardCredits: number;
  bonusCredits: number;
} {
  const active = getActiveContracts(state);
  const target = active.find((c) => c.id === contractId && c.type === 'bounty');
  if (!target) {
    return {
      state,
      completedContract: null,
      progressedContract: null,
      rewardCredits: 0,
      bonusCredits: 0,
    };
  }

  const nextProgress = Math.min(target.targetCount, target.progress + 1);
  if (nextProgress >= target.targetCount) {
    const { totalPayout, bonusCredits } = computeEffectiveContractPayout(
      target.rewardCredits,
      payoutBonusRate
    );
    const completedContract: Contract = {
      ...target,
      progress: nextProgress,
      status: 'completed',
    };
    return {
      completedContract,
      progressedContract: completedContract,
      rewardCredits: totalPayout,
      bonusCredits,
      state: {
        ...state,
        credits: Math.round((state.credits + totalPayout) * 10) / 10,
        activeContracts: active.filter((c) => c.id !== contractId),
        completedContractsCount: (state.completedContractsCount ?? 0) + 1,
      },
    };
  }

  const progressedContract: Contract = {
    ...target,
    progress: nextProgress,
    status: 'active',
  };
  return {
    completedContract: null,
    progressedContract,
    rewardCredits: 0,
    bonusCredits: 0,
    state: {
      ...state,
      activeContracts: active.map((c) => (c.id === contractId ? progressedContract : c)),
    },
  };
}

export function refreshBulletinBoardForDocking(
  state: TradingState,
  currentSystem: StarSystem,
  sector: StarSystem[],
  boardTick: number
): TradingState {
  const available = generateBulletinBoard(
    currentSystem,
    sector,
    boardTick,
    state.cargoCapacity
  );
  const activeIds = new Set(getActiveContracts(state).map((c) => c.id));
  return {
    ...state,
    contractsSystemId: currentSystem.id,
    availableContracts: available.filter((c) => !activeIds.has(c.id)),
  };
}
