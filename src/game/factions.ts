import { SMUGGLING_BALANCE_CONFIG } from './smugglingConfig';
import type {
  EconomyType,
  FactionName,
  SecurityLevel,
  StarSystem,
  StationArchetype,
  StellarClass,
} from './types';

export const CANONICAL_FACTIONS: readonly FactionName[] = [
  'The Terran Directorate',
  'The Auroran Assembly',
  'The Veil',
  'The Elysian Commonwealth',
  'The Corellian Bloc',
  'The Reach Federation',
  'The Unaligned',
] as const;

export interface FactionVisualPalette {
  hullHex: number;
  armorHex: number;
  trimHex: number;
  primaryGlowHex: number;
  secondaryGlowHex: number;
  windowHex: number;
  beaconCadence: number;
  spinMultiplier: number;
}

export interface FactionSpec {
  name: FactionName;
  shortName: string;
  lore: string;
  badgeColorCss: string;
  badgeBorderCss: string;
  badgeBgCss: string;
  palette: FactionVisualPalette;
  rankTitles: readonly [string, string, string, string, string];
  commsHail: {
    friendly: string;
    neutral: string;
    cautious: string;
  };
}

export const FACTION_SPECS: Record<FactionName, FactionSpec> = {
  'The Terran Directorate': {
    name: 'The Terran Directorate',
    shortName: 'Terran Directorate',
    lore: 'An established human power anchored in governance, orbital infrastructure, sector security, and long-settled colonial hubs.',
    badgeColorCss: '#7dd3fc',
    badgeBorderCss: 'rgba(56, 189, 248, 0.45)',
    badgeBgCss: 'rgba(56, 189, 248, 0.12)',
    palette: {
      hullHex: 0x475569,
      armorHex: 0x1e293b,
      trimHex: 0xcbd5e1,
      primaryGlowHex: 0x38bdf8,
      secondaryGlowHex: 0xfbbf24,
      windowHex: 0xfef3c7,
      beaconCadence: 4.5,
      spinMultiplier: 1.0,
    },
    rankTitles: [
      'Unlisted Transit',
      'Registered Citizen',
      'Chartered Courier',
      'Directorate Liaison',
      'High Envoy',
    ],
    commsHail: {
      friendly: 'DIRECTORATE CONTROL: PRIORITY CORRIDOR CLEARED — WELCOME BACK, ENVOY',
      neutral: 'TERRAN DIRECTORATE TRAFFIC CONTROL: MAINTAIN 85 M/S ON FINAL APPROACH',
      cautious: 'DIRECTORATE PATROL NET: IDENTIFY TRANSPONDER AND HOLD CORRIDOR',
    },
  },
  'The Auroran Assembly': {
    name: 'The Auroran Assembly',
    shortName: 'Auroran Assembly',
    lore: 'An industrial and resource-oriented power built around heavy manufacturing, deep-core extraction, and colossal orbital foundries.',
    badgeColorCss: '#fdba74',
    badgeBorderCss: 'rgba(249, 115, 22, 0.45)',
    badgeBgCss: 'rgba(249, 115, 22, 0.12)',
    palette: {
      hullHex: 0x57534e,
      armorHex: 0x292524,
      trimHex: 0xa8a29e,
      primaryGlowHex: 0xf97316,
      secondaryGlowHex: 0xfacc15,
      windowHex: 0xfed7aa,
      beaconCadence: 3.4,
      spinMultiplier: 0.65,
    },
    rankTitles: [
      'Unregistered Hauler',
      'Foundry Contractor',
      'Guild Factor',
      'Assembly Quartermaster',
      'Master Artificer',
    ],
    commsHail: {
      friendly: 'AURORAN DISPATCH: ORE GANTRIES LOCKED — DOCKING BAY OPEN FOR AFFILIATE',
      neutral: 'AURORAN ASSEMBLY TRAFFIC: WATCH HEAVY CRANES ALONG THE APPROACH LANE',
      cautious: 'ASSEMBLY FOUNDRY CONTROL: CLEAR INDUSTRIAL TUGS BEFORE BAY ENTRY',
    },
  },
  'The Veil': {
    name: 'The Veil',
    shortName: 'The Veil',
    lore: 'A secretive technological faction tied to advanced research, autonomous arrays, experimental drives, and inscrutable intelligence.',
    badgeColorCss: '#c084fc',
    badgeBorderCss: 'rgba(168, 85, 247, 0.48)',
    badgeBgCss: 'rgba(168, 85, 247, 0.13)',
    palette: {
      hullHex: 0x312e81,
      armorHex: 0x0f172a,
      trimHex: 0x94a3b8,
      primaryGlowHex: 0x2dd4bf,
      secondaryGlowHex: 0xa855f7,
      windowHex: 0xd8b4fe,
      beaconCadence: 6.2,
      spinMultiplier: 1.38,
    },
    rankTitles: [
      'Unindexed Signal',
      'Observed Vessel',
      'Resonant Courier',
      'Synchronized Agent',
      'Veil Ascendant',
    ],
    commsHail: {
      friendly: 'VEIL TELEMETRY HARMONIC: PHASE-LOCK CONFIRMED — CONCOURSE VECTOR ASSIGNED',
      neutral: 'THE VEIL // AUTOMATED BEACON: TELEMETRY LOGGED — FOLLOW GUIDANCE PULSE',
      cautious: 'VEIL PERIMETER ARRAY: NON-INDEXED HULL DETECTED — DEVIATION PROHIBITED',
    },
  },
  'The Elysian Commonwealth': {
    name: 'The Elysian Commonwealth',
    shortName: 'Elysian Commonwealth',
    lore: 'A prosperous colonial association dedicated to sustainable biospheres, terraforming, agricultural abundance, and civic trade.',
    badgeColorCss: '#6ee7b7',
    badgeBorderCss: 'rgba(52, 211, 153, 0.45)',
    badgeBgCss: 'rgba(52, 211, 153, 0.12)',
    palette: {
      hullHex: 0x64748b,
      armorHex: 0x334155,
      trimHex: 0xe2e8f0,
      primaryGlowHex: 0x34d399,
      secondaryGlowHex: 0xfde68a,
      windowHex: 0xfef9c3,
      beaconCadence: 3.8,
      spinMultiplier: 0.85,
    },
    rankTitles: [
      'Outer Traveler',
      'Freeholder Guest',
      'Commonwealth Friend',
      'Biosphere Patron',
      'Elysian Steward',
    ],
    commsHail: {
      friendly: 'ELYSIAN HARBOR MASTER: WARM GREETINGS, PATRON — GREENHOUSE LANES CLEAR',
      neutral: 'ELYSIAN COMMONWEALTH ORBITAL: AGRICULTURAL LANES OPEN FOR DOCKING',
      cautious: 'COMMONWEALTH BIO-CHECK: REDUCE THRUST NEAR HABITAT DOMES',
    },
  },
  'The Corellian Bloc': {
    name: 'The Corellian Bloc',
    shortName: 'Corellian Bloc',
    lore: 'A tightly organized commercial and political bloc wielding merchant cartels, banking charters, and regional trade influence.',
    badgeColorCss: '#fcd34d',
    badgeBorderCss: 'rgba(245, 158, 11, 0.45)',
    badgeBgCss: 'rgba(245, 158, 11, 0.12)',
    palette: {
      hullHex: 0x52525b,
      armorHex: 0x27272a,
      trimHex: 0xd4d4d8,
      primaryGlowHex: 0xf59e0b,
      secondaryGlowHex: 0x60a5fa,
      windowHex: 0xfef3c7,
      beaconCadence: 4.9,
      spinMultiplier: 1.12,
    },
    rankTitles: [
      'Unbonded Trader',
      'Trade Affiliate',
      'Bloc Factor',
      'Syndic Partner',
      'Corellian Sovereign',
    ],
    commsHail: {
      friendly: 'CORELLIAN EXCHANGE CONTROL: PRIORITY BERTH RESERVED — WELCOME, FACTOR',
      neutral: 'CORELLIAN BLOC PORT AUTHORITY: DOCKING SLOTS ACTIVE FOR COMMERCIAL VESSELS',
      cautious: 'BLOC CUSTOMS NOTICE: CARGO MANIFESTS SUBJECT TO ORBITAL AUDIT',
    },
  },
  'The Reach Federation': {
    name: 'The Reach Federation',
    shortName: 'Reach Federation',
    lore: 'An established galactic power with deep civic roots, frontier marshals, and proud interstellar treaties across the outer arm.',
    badgeColorCss: '#93c5fd',
    badgeBorderCss: 'rgba(59, 130, 246, 0.45)',
    badgeBgCss: 'rgba(59, 130, 246, 0.14)',
    palette: {
      hullHex: 0x3b4d6b,
      armorHex: 0x172554,
      trimHex: 0xbfdbfe,
      primaryGlowHex: 0x60a5fa,
      secondaryGlowHex: 0xe0f2fe,
      windowHex: 0xe0f2fe,
      beaconCadence: 4.2,
      spinMultiplier: 0.96,
    },
    rankTitles: [
      'Transit Pilot',
      'Federal Auxiliary',
      'Reach Charter',
      'Federal Commander',
      'Federation Laureate',
    ],
    commsHail: {
      friendly: 'REACH FEDERAL DISPATCH: CLEARANCE GRANTED — HONORED TO HOST YOUR HULL',
      neutral: 'REACH FEDERATION APPROACH CONTROL: PROCEED ALONG BEACON VECTOR',
      cautious: 'FEDERAL MARSHAL NET: MAINTAIN STEADY COURSE WITHIN STATION PERIMETER',
    },
  },
  'The Unaligned': {
    name: 'The Unaligned',
    shortName: 'The Unaligned',
    lore: 'Independent frontier worlds, isolated waystations, and lawless freeports operating beyond major galactic jurisdiction.',
    badgeColorCss: '#fda4af',
    badgeBorderCss: 'rgba(244, 63, 94, 0.48)',
    badgeBgCss: 'rgba(244, 63, 94, 0.12)',
    palette: {
      hullHex: 0x3f3f46,
      armorHex: 0x18181b,
      trimHex: 0x71717a,
      primaryGlowHex: 0xf43f5e,
      secondaryGlowHex: 0xfb923c,
      windowHex: 0xfdba74,
      beaconCadence: 5.5,
      spinMultiplier: 0.52,
    },
    rankTitles: [
      'Unknown Drifter',
      'Border Runner',
      'Known Face',
      'Freeport Regular',
      'Legend of the Rim',
    ],
    commsHail: {
      friendly: 'FREEPORT DECK BOSS: BAY LIGHTS ARE ON — WATCH YOUR SIX ON THE WAY IN',
      neutral: 'UNALIGNED STATION: NO PORT GUARANTEES — DOCK AT YOUR OWN DISCRETION',
      cautious: 'FRONTIER FREEPORT WARNING: UNREGULATED AIRSPACE — KEEP SHIELDS HOT',
    },
  },
};

export interface FactionStandingTier {
  tierIndex: 0 | 1 | 2 | 3 | 4;
  title: string;
  reputation: number;
  nextThreshold: number | null;
  progressPct: number;
  discountRate: number; // 0 to 0.20 (fuel & repair discount)
  contractBonusRate: number; // 0, 0, 0, 0.10, 0.20 (Tier 3-4 contract payout bonus)
  shipyardRebateRate: number; // 0, 0, 0, 0.06, 0.12 (Tier 3-4 shipyard & outfitting rebate)
}

export const STANDING_THRESHOLDS = [0, 25, 75, 150, 250] as const;
export const STANDING_DISCOUNTS = [0, 0.05, 0.1, 0.15, 0.2] as const;
export const STANDING_CONTRACT_BONUSES = [0, 0, 0, 0.1, 0.2] as const;
export const STANDING_SHIPYARD_REBATES = [0, 0, 0, 0.06, 0.12] as const;

export function getFactionSpec(faction: FactionName | string | undefined): FactionSpec {
  if (faction && faction in FACTION_SPECS) {
    return FACTION_SPECS[faction as FactionName];
  }
  return FACTION_SPECS['The Unaligned'];
}

export function createInitialFactionReputation(): Record<FactionName, number> {
  return {
    'The Terran Directorate': 0,
    'The Auroran Assembly': 0,
    'The Veil': 0,
    'The Elysian Commonwealth': 0,
    'The Corellian Bloc': 0,
    'The Reach Federation': 0,
    'The Unaligned': 0,
  };
}

export function sanitizeFactionReputation(
  raw?: Partial<Record<string, number>> | null
): Record<FactionName, number> {
  const base = createInitialFactionReputation();
  if (!raw || typeof raw !== 'object') return base;
  for (const faction of CANONICAL_FACTIONS) {
    const val = raw[faction];
    if (typeof val === 'number' && Number.isFinite(val)) {
      base[faction] = Math.max(0, Math.floor(val));
    }
  }
  return base;
}

export function getFactionStanding(
  faction: FactionName,
  reputationRaw = 0
): FactionStandingTier {
  const reputation = Math.max(0, Math.floor(reputationRaw));
  const spec = getFactionSpec(faction);

  let tierIndex: 0 | 1 | 2 | 3 | 4 = 0;
  for (let i = STANDING_THRESHOLDS.length - 1; i >= 0; i--) {
    if (reputation >= STANDING_THRESHOLDS[i]) {
      tierIndex = i as 0 | 1 | 2 | 3 | 4;
      break;
    }
  }

  const currentFloor = STANDING_THRESHOLDS[tierIndex];
  const nextThreshold =
    tierIndex < STANDING_THRESHOLDS.length - 1 ? STANDING_THRESHOLDS[tierIndex + 1] : null;
  const progressPct =
    nextThreshold === null
      ? 100
      : Math.min(
          100,
          Math.max(0, Math.round(((reputation - currentFloor) / (nextThreshold - currentFloor)) * 100))
        );

  return {
    tierIndex,
    title: spec.rankTitles[tierIndex],
    reputation,
    nextThreshold,
    progressPct,
    discountRate: STANDING_DISCOUNTS[tierIndex],
    contractBonusRate: STANDING_CONTRACT_BONUSES[tierIndex],
    shipyardRebateRate: STANDING_SHIPYARD_REBATES[tierIndex],
  };
}

export function addFactionReputation(
  currentMap: Partial<Record<FactionName, number>> | undefined,
  faction: FactionName,
  delta: number
): {
  nextMap: Record<FactionName, number>;
  previousStanding: FactionStandingTier;
  newStanding: FactionStandingTier;
  promoted: boolean;
} {
  const clean = sanitizeFactionReputation(currentMap);
  const prevRep = clean[faction] ?? 0;
  const nextRep = Math.max(0, prevRep + Math.round(delta));
  const previousStanding = getFactionStanding(faction, prevRep);
  const newStanding = getFactionStanding(faction, nextRep);
  return {
    nextMap: {
      ...clean,
      [faction]: nextRep,
    },
    previousStanding,
    newStanding,
    promoted: newStanding.tierIndex > previousStanding.tierIndex,
  };
}

export function createInitialFactionHostility(): Record<FactionName, number> {
  return {
    'The Terran Directorate': 0,
    'The Auroran Assembly': 0,
    'The Veil': 0,
    'The Elysian Commonwealth': 0,
    'The Corellian Bloc': 0,
    'The Reach Federation': 0,
    'The Unaligned': 0,
  };
}

export function sanitizeFactionHostility(
  raw?: Partial<Record<string, number>> | null
): Record<FactionName, number> {
  const base = createInitialFactionHostility();
  if (!raw || typeof raw !== 'object') return base;
  const maxHostility = SMUGGLING_BALANCE_CONFIG.reputationAndHostility.maxHostility;
  for (const faction of CANONICAL_FACTIONS) {
    const val = raw[faction];
    if (typeof val === 'number' && Number.isFinite(val)) {
      base[faction] = Math.max(0, Math.min(maxHostility, Math.round(val)));
    }
  }
  return base;
}

export function addFactionHostility(
  currentMap: Partial<Record<FactionName, number>> | undefined,
  faction: FactionName,
  delta: number
): {
  nextMap: Record<FactionName, number>;
  previousHostility: number;
  newHostility: number;
} {
  const clean = sanitizeFactionHostility(currentMap);
  const maxHostility = SMUGGLING_BALANCE_CONFIG.reputationAndHostility.maxHostility;
  const previousHostility = clean[faction] ?? 0;
  const newHostility = Math.max(0, Math.min(maxHostility, Math.round(previousHostility + delta)));
  return {
    nextMap: {
      ...clean,
      [faction]: newHostility,
    },
    previousHostility,
    newHostility,
  };
}

export function getStationArchetypeLabel(archetype: StationArchetype): string {
  switch (archetype) {
    case 'torus':
      return 'Torus Citadel';
    case 'refinery':
      return 'Orbital Refinery';
    case 'biosphere':
      return 'Agrarian Biosphere';
    case 'freeport':
      return 'Corsair Freeport';
    case 'coriolis':
    default:
      return 'Coriolis Trade Hub';
  }
}

export function deriveStationArchetype(params: {
  index: number;
  faction: FactionName;
  economy: EconomyType;
  securityLevel: SecurityLevel;
  techLevel: number;
}): StationArchetype {
  const { faction, economy, securityLevel, techLevel } = params;

  if (faction === 'The Unaligned') {
    return 'freeport';
  }
  if (faction === 'The Veil') {
    return 'torus';
  }
  if (faction === 'The Auroran Assembly') {
    if (economy === 'High-Tech' && techLevel >= 10) return 'torus';
    return 'refinery';
  }
  if (faction === 'The Elysian Commonwealth') {
    if (economy === 'High-Tech' && techLevel >= 11) return 'torus';
    return 'biosphere';
  }

  // Remaining major powers (Terran Directorate, Corellian Bloc, Reach Federation)
  // blend Coriolis trade hubs with economy-appropriate stations
  if (economy === 'High-Tech' && techLevel >= 9) {
    return 'torus';
  }
  if (economy === 'Mining' || economy === 'Poor Industrial') {
    return 'refinery';
  }
  if (economy === 'Rich Agricultural') {
    return 'biosphere';
  }
  if (securityLevel === 'Anarchy' && economy === 'Poor Agricultural') {
    return 'freeport';
  }
  return 'coriolis';
}

export function formatStationTitle(
  systemName: string,
  faction: FactionName,
  archetype: StationArchetype
): string {
  const archLabel = getStationArchetypeLabel(archetype).toUpperCase();
  const shortFaction = getFactionSpec(faction).shortName.toUpperCase();
  return `${systemName.toUpperCase()} ORBITAL // ${shortFaction} ${archLabel}`;
}

export function getApproachCommsHail(
  system: Pick<StarSystem, 'name' | 'faction' | 'stationArchetype' | 'securityLevel'>,
  reputation = 0
): { banner: string; spoken: string } {
  const spec = getFactionSpec(system.faction);
  const standing = getFactionStanding(system.faction, reputation);
  const archLabel = getStationArchetypeLabel(system.stationArchetype);

  let banner = spec.commsHail.neutral;
  if (standing.tierIndex >= 2) {
    banner = spec.commsHail.friendly;
  } else if (system.securityLevel === 'Anarchy' || system.faction === 'The Unaligned') {
    banner = spec.commsHail.cautious;
  }

  const spoken = `${system.name} Orbital, ${spec.name} ${archLabel}, approach corridor open.`;
  return { banner, spoken };
}

interface RegionalAnchor {
  faction: Exclude<FactionName, 'The Unaligned'>;
  x: number;
  y: number;
  radiusBias: number;
}

const ANCHOR_SLOTS: ReadonlyArray<{ x: number; y: number; radiusBias: number }> = [
  { x: 14.0, y: 11.2, radiusBias: 0.92 },
  { x: 6.4, y: 5.2, radiusBias: 0.96 },
  { x: 6.6, y: 16.6, radiusBias: 0.96 },
  { x: 21.6, y: 5.8, radiusBias: 0.96 },
  { x: 21.4, y: 16.6, radiusBias: 0.96 },
  { x: 14.6, y: 3.1, radiusBias: 0.95 },
];

const MAJOR_FACTIONS: ReadonlyArray<Exclude<FactionName, 'The Unaligned'>> = [
  'The Terran Directorate',
  'The Elysian Commonwealth',
  'The Auroran Assembly',
  'The Corellian Bloc',
  'The Reach Federation',
  'The Veil',
];

function deterministicHash(index: number, seed: number): number {
  const raw = Math.sin((index + 1) * 91.73 + seed * 0.37) * 43758.5453;
  return raw - Math.floor(raw);
}

function getSeededRegionalAnchors(seed: number): RegionalAnchor[] {
  const factions = [...MAJOR_FACTIONS];
  let a = (seed ^ 0x3c6ef372) >>> 0;
  const rand = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = factions.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = factions[i];
    factions[i] = factions[j];
    factions[j] = tmp;
  }
  return ANCHOR_SLOTS.map((slot, idx) => ({
    faction: factions[idx],
    x: slot.x,
    y: slot.y,
    radiusBias: slot.radiusBias,
  }));
}

/**
 * Assigns each of the 64 systems to one of the 7 canonical factions using
 * seed-rotated regional cluster anchors + economy/security affinity + occasional
 * border/independent pockets.
 */
export function assignRegionalFactionAndStation(
  sys: {
    index: number;
    name: string;
    x: number;
    y: number;
    economy: EconomyType;
    techLevel: number;
    securityLevel: SecurityLevel;
    stellarClass: StellarClass;
  },
  seed = 1984
): {
  faction: FactionName;
  stationArchetype: StationArchetype;
  stationName: string;
} {
  let faction: FactionName;
  const roll = deterministicHash(sys.index, seed);
  const distFromCenter = Math.hypot(sys.x - 14.0, sys.y - 11.0);

  // The Unaligned appear as independent systems: anarchy pockets, remote rim outposts,
  // or isolated freeports—never one monolithic contiguous empire. Keep starter system (index 0)
  // aligned with a major power for balanced starting trade/patrols.
  const isRimFrontier = sys.x < 3.0 || sys.x > 25.0 || sys.y < 2.6 || sys.y > 19.4;
  if (sys.index > 0 && sys.securityLevel === 'Anarchy' && roll < 0.24) {
    faction = 'The Unaligned';
  } else if (sys.index > 0 && isRimFrontier && distFromCenter > 11.0 && roll < 0.3) {
    faction = 'The Unaligned';
  } else if (sys.index > 7 && roll > 0.94) {
    // Occasional isolated independent system inside or between regional blocs
    faction = 'The Unaligned';
  } else if (
    sys.index > 0 &&
    (sys.stellarClass === 'black_hole' || sys.stellarClass === 'pulsar') &&
    sys.economy === 'High-Tech' &&
    roll < 0.7
  ) {
    // Occasional isolated Veil research enclave around exotic phenomena
    faction = 'The Veil';
  } else {
    // Score each of the 6 major regional powers by geographic distance + cultural/economic affinity
    const anchors = getSeededRegionalAnchors(seed);
    let bestFaction: FactionName = anchors[0].faction;
    let bestScore = Infinity;

    for (const anchor of anchors) {
      const geoDist = Math.hypot(sys.x - anchor.x, sys.y - anchor.y) * anchor.radiusBias;
      let affinityOffset = 0;

      if (anchor.faction === 'The Terran Directorate') {
        if (sys.securityLevel === 'High Security') affinityOffset -= 1.25;
        if (sys.economy === 'Rich Industrial' || sys.economy === 'Rich Agricultural') {
          affinityOffset -= 0.4;
        }
      } else if (anchor.faction === 'The Auroran Assembly') {
        if (sys.economy === 'Mining') affinityOffset -= 2.2;
        if (sys.economy === 'Rich Industrial' || sys.economy === 'Poor Industrial') {
          affinityOffset -= 1.3;
        }
      } else if (anchor.faction === 'The Elysian Commonwealth') {
        if (sys.economy === 'Rich Agricultural' || sys.economy === 'Poor Agricultural') {
          affinityOffset -= 2.1;
        }
      } else if (anchor.faction === 'The Veil') {
        if (sys.economy === 'High-Tech') affinityOffset -= 2.3;
        if (sys.stellarClass !== 'standard') affinityOffset -= 1.5;
        if (sys.economy === 'Poor Agricultural') affinityOffset += 1.8;
      } else if (anchor.faction === 'The Corellian Bloc') {
        if (sys.economy === 'Rich Industrial' || sys.economy === 'High-Tech') {
          affinityOffset -= 1.1;
        }
      } else if (anchor.faction === 'The Reach Federation') {
        if (sys.securityLevel === 'Medium Security') affinityOffset -= 0.95;
      }

      // Small border wobble for organic, non-geometric frontiers
      const borderJitter = (deterministicHash(sys.index + anchor.x * 7, seed) - 0.5) * 1.05;
      const score = geoDist + affinityOffset + borderJitter;

      if (score < bestScore) {
        bestScore = score;
        bestFaction = anchor.faction;
      }
    }

    faction = bestFaction;
  }

  const stationArchetype = deriveStationArchetype({
    index: sys.index,
    faction,
    economy: sys.economy,
    securityLevel: sys.securityLevel,
    techLevel: sys.techLevel,
  });

  const stationName = formatStationTitle(sys.name, faction, stationArchetype);
  return { faction, stationArchetype, stationName };
}
