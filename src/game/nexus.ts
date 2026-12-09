import { getCombatRankProgress } from './combat';
import {
  CANONICAL_FACTIONS,
  getFactionSpec,
  getFactionStanding,
  getStationArchetypeLabel,
  type FactionStandingTier,
} from './factions';
import { CRUISE_SPEED_MULTIPLIER } from './flightMath';
import { distanceLY, type MultiHopRoutePlan } from './galaxy';
import { sanitizeCaptainName, sanitizeShipCustomName } from './identity';
import { getVisibleSystemPhenomena } from './phenomena';
import {
  getStationStructureSpec,
  isSecondaryStationStructure,
  resolveStationStructureId,
} from './stationServices';
import { hasSmugglerHideout, isStructureDiscovered } from './hideoutStructures';
import { hasCustomsOutpost } from './systemStructures';
import { formatStarTypeLabel } from './starCatalog';
import {
  SHIP_CLASSES,
  formatEconomyShortList,
  getShipClassSpec,
} from './ships';
import {
  BASE_COMMODITIES,
  CARGO_UPGRADE_INCREMENT,
  CARGO_UPGRADE_MAX_TIER,
  COMMODITY_DESCRIPTIONS,
  getBountyHeatStatus,
  getCargoUsed,
  getCommodityLegality,
} from './trading';
import type {
  CombatRank,
  CommodityLegality,
  EconomyType,
  FactionName,
  HudSnapshot,
  NavWaypointSummary,
  SecurityLevel,
  ShipClassId,
  StarSystem,
  StellarClass,
  TradingState,
} from './types';

export type NexusSectionId = 'overview' | 'ship' | 'cargo' | 'navigation' | 'database';

/**
 * Reserved extension identifiers for future NEXUS modules
 * (not rendered in NEXUS 1.0 until implemented).
 */
export type FutureNexusExtensionId =
  | 'sectornet'
  | 'market_exchange'
  | 'corporate_database'
  | 'communications';

export interface NexusSectionDefinition {
  id: NexusSectionId;
  code: string;
  label: string;
  shortLabel: string;
  subtitle: string;
}

export const NEXUS_SECTIONS: readonly NexusSectionDefinition[] = [
  {
    id: 'overview',
    code: 'NX-01',
    label: 'Overview',
    shortLabel: 'Overview',
    subtitle: 'Vessel, pilot & system command summary',
  },
  {
    id: 'ship',
    code: 'NX-02',
    label: 'Ship',
    shortLabel: 'Ship',
    subtitle: 'Hull, drives, weapons & module loadout',
  },
  {
    id: 'cargo',
    code: 'NX-03',
    label: 'Cargo',
    shortLabel: 'Cargo',
    subtitle: 'Live hold manifest & tonnage allocation',
  },
  {
    id: 'navigation',
    code: 'NX-04',
    label: 'Navigation',
    shortLabel: 'Nav',
    subtitle: 'Sector coordinates, nearby stars & route',
  },
  {
    id: 'database',
    code: 'NX-05',
    label: 'Database',
    shortLabel: 'Database',
    subtitle: 'Factions, 64-system archive & hull classes',
  },
] as const;

export interface NexusSelectorInput {
  hud: HudSnapshot;
  trading: TradingState;
  systems: readonly StarSystem[];
  currentSystem: StarSystem;
  selectedMapSystem: StarSystem | null;
  routeDestSystem: StarSystem | null;
  activeRoutePlan: MultiHopRoutePlan | null;
}

export interface NexusFactionStandingEntry {
  faction: FactionName;
  shortName: string;
  badgeColorCss: string;
  badgeBorderCss: string;
  badgeBgCss: string;
  standing: FactionStandingTier;
}

export interface NexusOverviewData {
  vesselInfo: {
    shipName: string;
    customShipName: string;
    captainName: string;
    shipClassName: string;
    shipRole: string;
    locationLabel: string;
    isDocked: boolean;
    controllingFaction: FactionName;
  };
  vesselStatus: {
    hull: number;
    maxHull: number;
    hullPct: number;
    shield: number;
    maxShield: number;
    shieldPct: number;
    weaponHeatPct: number;
    fuel: number;
    maxFuel: number;
    fuelPct: number;
    speedMps: number;
    maxSpeedMps: number;
    throttlePct: number;
    cruiseActive: boolean;
    canEngageCruise: boolean;
    massLockBodyName: string | null;
    distanceFlownKm: number;
    powerCapacitorSupported: false;
  };
  pilotInfo: {
    captainName: string;
    credits: number;
    combatRank: CombatRank;
    pirateKills: number;
    nextRank: CombatRank | null;
    nextRankKills: number | null;
    rankProgressPct: number;
    activeContractsCount: number;
    completedContractsCount: number;
    bountyHeat: number;
    bountyHeatLabel: 'Clean' | 'Flagged' | 'Wanted' | 'Most Wanted';
    factionStandings: NexusFactionStandingEntry[];
  };
  systemInfo: {
    systemId: string;
    systemName: string;
    coordinatesLabel: string;
    controllingFaction: FactionName;
    securityLevel: SecurityLevel;
    economy: EconomyType;
    techLevel: number;
    stellarClass: StellarClass;
    dockedStationName: string | null;
    dockedStationArchetype: string | null;
  };
  systemStatus: {
    nexusOnline: true;
    operationalLabel: string;
    links: ReadonlyArray<{
      label: string;
      status: string;
      tone: 'nominal' | 'cyan' | 'amber';
    }>;
  };
}

export type NexusLiveAlertSeverity = 'critical' | 'warning' | 'info';

export interface NexusLiveAlert {
  severity: NexusLiveAlertSeverity;
  glyph: '✖' | '▲' | '●';
  title: string;
  detail: string;
  hostileCount: number;
  nearestHostileMeters: number | null;
}

export interface NexusEquipmentModuleStatus {
  id: string;
  slotLabel: string;
  moduleName: string;
  installed: boolean;
  capacityNote: string;
}

export interface NexusShipDetailsData {
  identification: {
    shipId: ShipClassId;
    shipName: string;
    customShipName: string;
    captainName: string;
    role: string;
    description: string;
    basePrice: number;
    tradeInValue: number;
  };
  hullAndDefense: {
    hull: number;
    maxHull: number;
    baseHull: number;
    hullPct: number;
    shield: number;
    maxShield: number;
    baseShield: number;
    shieldPct: number;
    shieldBoosterInstalled: boolean;
  };
  propulsionAndFuel: {
    maxSpeedMps: number;
    cruiseMaxSpeedMps: number;
    turnRateMultiplier: number;
    fuel: number;
    maxFuel: number;
    fuelScoopInstalled: boolean;
  };
  weaponSystems: {
    cannonCount: number;
    cannonOffsets: readonly number[];
    pulseLaserMk2: boolean;
    laserDamageMultiplier: number;
    heatPerShotMultiplier: number;
    weaponHeatPct: number;
  };
  equipmentSlots: {
    installedCount: number;
    availableCount: number;
    totalSlots: number;
    cargoBayTier: number;
    cargoBayMaxTier: number;
    modules: NexusEquipmentModuleStatus[];
  };
  cargoCapacity: {
    used: number;
    capacity: number;
    remaining: number;
    baseCapacity: number;
    bonusCapacity: number;
  };
}

export interface NexusCargoItem {
  id: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  unitWeightTons: number;
  totalWeightTons: number;
  avgCostBasis: number | null;
  totalCostBasis: number | null;
  legality: CommodityLegality;
  description: string;
}

export interface NexusCargoManifestData {
  items: NexusCargoItem[];
  summary: {
    cargoUsed: number;
    cargoCapacity: number;
    cargoRemaining: number;
    utilizationPct: number;
    totalWeightTons: number;
    unitWeightLabel: string;
    distinctItemCount: number;
  };
}

export interface NexusNearbySystemEntry {
  id: string;
  name: string;
  x: number;
  y: number;
  distanceLY: number;
  withinMaxRange: boolean;
  withinCurrentFuel: boolean;
  faction: FactionName;
  securityLevel: SecurityLevel;
  economy: EconomyType;
  techLevel: number;
  discovered: boolean;
  isSelectedDestination: boolean;
}

export interface NexusNavigationData {
  sectorSummary: {
    totalSystems: number;
    discoveredCount: number;
    maxJumpRangeLY: number;
    currentFuelLY: number;
  };
  currentSystem: {
    id: string;
    name: string;
    x: number;
    y: number;
    faction: FactionName;
    securityLevel: SecurityLevel;
    economy: EconomyType;
    techLevel: number;
    stationName: string;
    stationArchetypeLabel: string;
    stellarClass: StellarClass;
  };
  activeWaypoint: NavWaypointSummary | null;
  selectedJump: {
    name: string;
    distanceLY: number;
    canJump: boolean;
  } | null;
  destinationSystem: {
    id: string;
    name: string;
    distanceLY: number;
    faction: FactionName;
    securityLevel: SecurityLevel;
  } | null;
  routePlan: {
    reachable: boolean;
    totalJumps: number;
    totalDistanceLY: number;
    refuelStopsRequired: number;
    nextHopName: string | null;
    reason?: string;
    legs: ReadonlyArray<{
      hopIndex: number;
      fromName: string;
      toName: string;
      distanceLY: number;
      needsRefuelAtFrom: boolean;
    }>;
  } | null;
  nearbySystems: NexusNearbySystemEntry[];
}

export interface NexusDatabaseFactionEntry {
  name: FactionName;
  shortName: string;
  lore: string;
  badgeColorCss: string;
  badgeBorderCss: string;
  badgeBgCss: string;
  controlledSystemCount: number;
  standing: FactionStandingTier;
}

export interface NexusDatabaseMarketQuote {
  id: string;
  name: string;
  price: number;
  stock: number;
  legality: CommodityLegality;
}

export interface NexusDatabaseSystemEntry {
  id: string;
  index: number;
  name: string;
  x: number;
  y: number;
  distanceFromCurrentLY: number;
  faction: FactionName;
  securityLevel: SecurityLevel;
  economy: EconomyType;
  techLevel: number;
  stationName: string;
  stationArchetypeLabel: string;
  hasCustomsOutpost: boolean;
  hasDiscoveredSmugglerHideout: boolean;
  isCurrentSystem: boolean;
  discovered: boolean;
  marketLogged: boolean;
  stellarClassLabel: string | null;
  anomalyStatusLabel: string;
  anomalyMasked: boolean;
  marketRecordedAt: number | null;
  marketQuotes: NexusDatabaseMarketQuote[] | null;
}

export interface NexusDatabaseShipEntry {
  id: ShipClassId;
  name: string;
  role: string;
  description: string;
  price: number;
  tradeInValue: number;
  baseCargoCapacity: number;
  maxFuelLY: number;
  baseHull: number;
  baseShield: number;
  maxSpeedMps: number;
  turnRateMultiplier: number;
  laserDamageMultiplier: number;
  cannonCount: number;
  minTechLevel: number;
  allowedEconomiesLabel: string;
  isCurrentShip: boolean;
}

export interface NexusDatabaseData {
  factions: NexusDatabaseFactionEntry[];
  systems: NexusDatabaseSystemEntry[];
  shipClasses: NexusDatabaseShipEntry[];
  summary: {
    totalSystems: number;
    discoveredSystems: number;
    loggedMarkets: number;
    totalFactions: number;
    totalShipClasses: number;
  };
}

function formatStellarClassLabel(
  sys: Pick<StarSystem, 'index' | 'stellarClass' | 'starType' | 'binaryCompanion'>
): string {
  return formatStarTypeLabel(sys);
}

export function selectNexusOverview(input: NexusSelectorInput): NexusOverviewData {
  const { hud, trading, systems, currentSystem } = input;
  const spec = getShipClassSpec(hud.shipId);
  const rankProgress = getCombatRankProgress(trading.pirateKills);
  const discoveredCount = Math.max(1, (trading.discoveredSystemIds ?? [currentSystem.id]).length);
  const cargoUsed = getCargoUsed(trading.cargo);
  const stationArchetypeLabel = getStationArchetypeLabel(currentSystem.stationArchetype);

  const hull = Math.round(hud.isDocked ? trading.hull : hud.hull);
  const maxHull = Math.max(1, Math.round(hud.isDocked ? trading.maxHull : hud.maxHull));
  const shield = Math.round(hud.isDocked ? hud.maxShield : hud.shield);
  const maxShield = Math.max(1, Math.round(hud.maxShield));
  const fuel = Math.round(trading.fuel * 10) / 10;
  const maxFuel = Math.max(0.1, Math.round(trading.maxFuel * 10) / 10);

  const factionStandings: NexusFactionStandingEntry[] = CANONICAL_FACTIONS.map((faction) => {
    const fSpec = getFactionSpec(faction);
    const standing = getFactionStanding(faction, trading.factionReputation?.[faction] ?? 0);
    return {
      faction,
      shortName: fSpec.shortName,
      badgeColorCss: fSpec.badgeColorCss,
      badgeBorderCss: fSpec.badgeBorderCss,
      badgeBgCss: fSpec.badgeBgCss,
      standing,
    };
  });

  const resolvedCaptainName = sanitizeCaptainName(trading.captainName ?? hud.captainName);
  const resolvedCustomShipName = sanitizeShipCustomName(
    trading.customShipName ?? hud.customShipName
  );

  const resolvedDockedStructureId = resolveStationStructureId({
    structureId: hud.dockedStructureId ?? trading.structureId,
  });
  const dockedAtSecondary = hud.isDocked && isSecondaryStationStructure(resolvedDockedStructureId);
  const dockedStructureSpec = getStationStructureSpec(resolvedDockedStructureId);

  return {
    vesselInfo: {
      shipName: hud.shipName,
      customShipName: resolvedCustomShipName,
      captainName: resolvedCaptainName,
      shipClassName: spec.name,
      shipRole: spec.role,
      locationLabel: hud.isDocked
        ? dockedAtSecondary
          ? `Docked · ${currentSystem.name} ${dockedStructureSpec.label}`
          : `Docked · ${currentSystem.name} Orbital`
        : `In Flight · ${currentSystem.name} Sector`,
      isDocked: hud.isDocked,
      controllingFaction: currentSystem.faction,
    },
    vesselStatus: {
      hull,
      maxHull,
      hullPct: Math.min(100, Math.max(0, Math.round((hull / maxHull) * 100))),
      shield,
      maxShield,
      shieldPct: Math.min(100, Math.max(0, Math.round((shield / maxShield) * 100))),
      weaponHeatPct: Math.min(100, Math.max(0, Math.round(hud.weaponHeat * 100))),
      fuel,
      maxFuel,
      fuelPct: Math.min(100, Math.max(0, Math.round((fuel / maxFuel) * 100))),
      speedMps: hud.isDocked ? 0 : Math.round(hud.speedMps),
      maxSpeedMps: Math.round(spec.maxSpeedMps),
      throttlePct: hud.isDocked ? 0 : Math.round(hud.throttle * 100),
      cruiseActive: hud.cruiseActive,
      canEngageCruise: hud.canEngageCruise,
      massLockBodyName: hud.massLockBodyName,
      distanceFlownKm: Math.round(hud.distanceFlownKm * 10) / 10,
      powerCapacitorSupported: false,
    },
    pilotInfo: {
      captainName: resolvedCaptainName,
      credits: Math.round(trading.credits * 10) / 10,
      combatRank: rankProgress.rank,
      pirateKills: rankProgress.kills,
      nextRank: rankProgress.nextRank,
      nextRankKills: rankProgress.nextThreshold,
      rankProgressPct: rankProgress.progressPct,
      activeContractsCount: (trading.activeContracts ?? []).length,
      completedContractsCount: trading.completedContractsCount ?? 0,
      bountyHeat: getBountyHeatStatus(trading.bountyHeat ?? hud.bountyHeat ?? 0).heat,
      bountyHeatLabel: getBountyHeatStatus(trading.bountyHeat ?? hud.bountyHeat ?? 0).label,
      factionStandings,
    },
    systemInfo: {
      systemId: currentSystem.id,
      systemName: currentSystem.name,
      coordinatesLabel: `(${currentSystem.x.toFixed(1)}, ${currentSystem.y.toFixed(1)}) LY`,
      controllingFaction: currentSystem.faction,
      securityLevel: currentSystem.securityLevel,
      economy: currentSystem.economy,
      techLevel: currentSystem.techLevel,
      stellarClass: currentSystem.stellarClass,
      dockedStationName: hud.isDocked
        ? dockedAtSecondary
          ? `${currentSystem.name} ${dockedStructureSpec.label}`
          : currentSystem.stationName
        : null,
      dockedStationArchetype: hud.isDocked
        ? dockedAtSecondary
          ? dockedStructureSpec.label
          : stationArchetypeLabel
        : null,
    },
    systemStatus: {
      nexusOnline: true,
      operationalLabel: hud.isDocked
        ? 'NEXUS KERNEL ONLINE · CONCOURSE UPLINK'
        : hud.autoDockActive
          ? 'NEXUS KERNEL ONLINE · AUTODOCK LIVE'
          : hud.cruiseActive
            ? 'NEXUS KERNEL ONLINE · SUPERCRUISE LIVE'
            : 'NEXUS KERNEL ONLINE · LIVE FLIGHT TELEMETRY',
      links: [
        {
          label: 'Flight Sim',
          status: hud.isDocked
            ? 'DOCKED'
            : hud.autoDockActive
              ? 'AUTODOCK LIVE'
              : hud.cruiseActive
                ? 'CRUISE LIVE'
                : 'LIVE COURSE',
          tone:
            hud.isDocked || hud.autoDockActive || hud.cruiseActive ? 'cyan' : 'nominal',
        },
        {
          label: 'Cargo Bus',
          status: `${cargoUsed}/${trading.cargoCapacity}t SYNCED`,
          tone: 'nominal',
        },
        {
          label: 'Astrogation',
          status: `${systems.length} SYSTEMS`,
          tone: 'cyan',
        },
        {
          label: 'Sector DB',
          status: `${discoveredCount}/${systems.length} SURVEYED`,
          tone: 'nominal',
        },
      ],
    },
  };
}

export function selectNexusShipDetails(
  hud: HudSnapshot,
  trading: TradingState
): NexusShipDetailsData {
  const shipId = trading.shipId ?? hud.shipId;
  const spec = getShipClassSpec(shipId);
  const upgrades = trading.upgrades ?? hud.upgrades;
  const cargoUsed = getCargoUsed(trading.cargo);
  const cargoCapacity = trading.cargoCapacity;
  const hull = Math.round(hud.isDocked ? trading.hull : hud.hull);
  const maxHull = Math.max(1, Math.round(hud.isDocked ? trading.maxHull : hud.maxHull));
  const shield = Math.round(hud.isDocked ? hud.maxShield : hud.shield);
  const maxShield = Math.max(1, Math.round(hud.maxShield));

  const cargoBayInstalled = upgrades.cargoBayTier > 0;
  const modules: NexusEquipmentModuleStatus[] = [
    {
      id: 'cargo_bay',
      slotLabel: 'Internal Bay Slot',
      moduleName: cargoBayInstalled
        ? `Expanded Cargo Racks (Tier ${upgrades.cargoBayTier}/${CARGO_UPGRADE_MAX_TIER})`
        : 'Standard Cargo Hold',
      installed: cargoBayInstalled,
      capacityNote: cargoBayInstalled
        ? `+${upgrades.cargoBayTier * CARGO_UPGRADE_INCREMENT}t installed (${CARGO_UPGRADE_MAX_TIER - upgrades.cargoBayTier} tier${CARGO_UPGRADE_MAX_TIER - upgrades.cargoBayTier === 1 ? '' : 's'} remaining)`
        : `0/${CARGO_UPGRADE_MAX_TIER} expansion tiers installed`,
    },
    {
      id: 'pulse_laser_mk2',
      slotLabel: 'Weapon Core Slot',
      moduleName: upgrades.pulseLaserMk2 ? 'Pulse Laser Mk II Array' : 'Standard Pulse Laser',
      installed: upgrades.pulseLaserMk2,
      capacityNote: upgrades.pulseLaserMk2
        ? 'High-output emitters & rapid capacitor cooling online'
        : 'Standard emitter fitted · Mk II upgrade slot open',
    },
    {
      id: 'shield_booster',
      slotLabel: 'Defensive Utility Slot',
      moduleName: upgrades.shieldBooster ? 'Deflector Shield & Hull Booster' : 'Empty Utility Slot',
      installed: upgrades.shieldBooster,
      capacityNote: upgrades.shieldBooster
        ? '+50% hull & deflector capacity active'
        : 'Available for Shield Booster module',
    },
    {
      id: 'fuel_scoop',
      slotLabel: 'Auxiliary Drive Slot',
      moduleName: upgrades.fuelScoop ? 'Solar Corona Fuel Scoop' : 'Empty Auxiliary Slot',
      installed: upgrades.fuelScoop,
      capacityNote: upgrades.fuelScoop
        ? 'Solar hydrogen skimming online near main-sequence stars'
        : 'Available for Solar Fuel Scoop module',
    },
  ];

  // Count distinct outfitting upgrade slots: 3 binary module slots + 3 cargo expansion tiers = 6 upgrade points,
  // or 4 module channels (with cargo bay counting as installed if tier >= 1, and upgrade slots tracked clearly).
  const installedBinaryModules =
    (upgrades.pulseLaserMk2 ? 1 : 0) +
    (upgrades.shieldBooster ? 1 : 0) +
    (upgrades.fuelScoop ? 1 : 0);
  const installedCount = installedBinaryModules + (cargoBayInstalled ? 1 : 0);
  const totalSlots = modules.length;

  return {
    identification: {
      shipId: spec.id,
      shipName: spec.name,
      customShipName: sanitizeShipCustomName(trading.customShipName ?? hud.customShipName),
      captainName: sanitizeCaptainName(trading.captainName ?? hud.captainName),
      role: spec.role,
      description: spec.description,
      basePrice: spec.price,
      tradeInValue: spec.tradeInValue,
    },
    hullAndDefense: {
      hull,
      maxHull,
      baseHull: spec.baseHull,
      hullPct: Math.min(100, Math.max(0, Math.round((hull / maxHull) * 100))),
      shield,
      maxShield,
      baseShield: spec.baseShield,
      shieldPct: Math.min(100, Math.max(0, Math.round((shield / maxShield) * 100))),
      shieldBoosterInstalled: upgrades.shieldBooster,
    },
    propulsionAndFuel: {
      maxSpeedMps: spec.maxSpeedMps,
      cruiseMaxSpeedMps: spec.maxSpeedMps * CRUISE_SPEED_MULTIPLIER,
      turnRateMultiplier: spec.turnRateMultiplier,
      fuel: Math.round(trading.fuel * 10) / 10,
      maxFuel: Math.round(trading.maxFuel * 10) / 10,
      fuelScoopInstalled: upgrades.fuelScoop,
    },
    weaponSystems: {
      cannonCount: spec.cannonOffsets.length,
      cannonOffsets: spec.cannonOffsets,
      pulseLaserMk2: upgrades.pulseLaserMk2,
      laserDamageMultiplier: spec.laserDamageMultiplier,
      heatPerShotMultiplier: spec.heatPerShotMultiplier,
      weaponHeatPct: Math.min(100, Math.max(0, Math.round(hud.weaponHeat * 100))),
    },
    equipmentSlots: {
      installedCount,
      availableCount: totalSlots - installedCount,
      totalSlots,
      cargoBayTier: upgrades.cargoBayTier,
      cargoBayMaxTier: CARGO_UPGRADE_MAX_TIER,
      modules,
    },
    cargoCapacity: {
      used: cargoUsed,
      capacity: cargoCapacity,
      remaining: Math.max(0, cargoCapacity - cargoUsed),
      baseCapacity: spec.baseCargoCapacity,
      bonusCapacity: Math.max(0, cargoCapacity - spec.baseCargoCapacity),
    },
  };
}

export function selectNexusCargoManifest(trading: TradingState): NexusCargoManifestData {
  const items: NexusCargoItem[] = Object.entries(trading.cargo)
    .filter(([, qty]) => typeof qty === 'number' && qty > 0)
    .map(([id, rawQty]) => {
      const quantity = Math.floor(rawQty);
      const baseMeta = BASE_COMMODITIES.find((c) => c.id === id);
      const marketMeta = trading.market.find((m) => m.id === id);
      const name = marketMeta?.name ?? baseMeta?.name ?? id;
      const category = marketMeta?.category ?? baseMeta?.category ?? 'Cargo';
      const unit = marketMeta?.unit ?? baseMeta?.unit ?? 't';
      const rawBasis = trading.avgCostBasis[id];
      const avgCostBasis =
        typeof rawBasis === 'number' && Number.isFinite(rawBasis) && rawBasis > 0
          ? Math.round(rawBasis * 10) / 10
          : null;

      return {
        id,
        name,
        category,
        unit,
        quantity,
        unitWeightTons: 1,
        totalWeightTons: quantity,
        avgCostBasis,
        totalCostBasis:
          avgCostBasis !== null ? Math.round(avgCostBasis * quantity * 10) / 10 : null,
        legality:
          marketMeta?.legality ??
          getCommodityLegality(id, trading.faction, trading.stationArchetype),
        description:
          COMMODITY_DESCRIPTIONS[id] ?? 'Registered orbital cargo container stored in main hold.',
      };
    })
    .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name));

  const cargoUsed = getCargoUsed(trading.cargo);
  const cargoCapacity = Math.max(0, trading.cargoCapacity);
  const cargoRemaining = Math.max(0, cargoCapacity - cargoUsed);
  const utilizationPct =
    cargoCapacity > 0 ? Math.min(100, Math.round((cargoUsed / cargoCapacity) * 100)) : 0;

  return {
    items,
    summary: {
      cargoUsed,
      cargoCapacity,
      cargoRemaining,
      utilizationPct,
      totalWeightTons: cargoUsed,
      unitWeightLabel: '1.0 t / unit',
      distinctItemCount: items.length,
    },
  };
}

export function selectNexusNavigationIntel(
  input: NexusSelectorInput
): NexusNavigationData {
  const { hud, trading, systems, currentSystem, selectedMapSystem, routeDestSystem, activeRoutePlan } =
    input;
  const discoveredSet = new Set(trading.discoveredSystemIds ?? [currentSystem.id]);
  const activeWaypoint = hud.waypoints.find((w) => w.id === hud.lockedWaypointId) ?? null;
  const activeDest = routeDestSystem ?? selectedMapSystem;

  const nearbyCandidates = systems
    .filter((sys) => sys.id !== currentSystem.id)
    .map((sys) => {
      const dist = Math.round(distanceLY(currentSystem, sys) * 10) / 10;
      return {
        id: sys.id,
        name: sys.name,
        x: sys.x,
        y: sys.y,
        distanceLY: dist,
        withinMaxRange: dist <= trading.maxFuel + 0.001,
        withinCurrentFuel: dist <= trading.fuel + 0.001,
        faction: sys.faction,
        securityLevel: sys.securityLevel,
        economy: sys.economy,
        techLevel: sys.techLevel,
        discovered: discoveredSet.has(sys.id),
        isSelectedDestination: activeDest?.id === sys.id,
      };
    })
    .sort((a, b) => a.distanceLY - b.distanceLY);

  const inJumpRange = nearbyCandidates.filter((s) => s.withinMaxRange);
  const nearbySystems =
    inJumpRange.length >= 8 ? inJumpRange : nearbyCandidates.slice(0, Math.max(8, inJumpRange.length));

  return {
    sectorSummary: {
      totalSystems: systems.length,
      discoveredCount: discoveredSet.size,
      maxJumpRangeLY: Math.round(trading.maxFuel * 10) / 10,
      currentFuelLY: Math.round(trading.fuel * 10) / 10,
    },
    currentSystem: {
      id: currentSystem.id,
      name: currentSystem.name,
      x: currentSystem.x,
      y: currentSystem.y,
      faction: currentSystem.faction,
      securityLevel: currentSystem.securityLevel,
      economy: currentSystem.economy,
      techLevel: currentSystem.techLevel,
      stationName: currentSystem.stationName,
      stationArchetypeLabel: getStationArchetypeLabel(currentSystem.stationArchetype),
      stellarClass: currentSystem.stellarClass,
    },
    activeWaypoint,
    selectedJump:
      hud.selectedJumpSystemName && hud.selectedJumpDistanceLY !== null
        ? {
            name: hud.selectedJumpSystemName,
            distanceLY: Math.round(hud.selectedJumpDistanceLY * 10) / 10,
            canJump: hud.canJumpSelected,
          }
        : null,
    destinationSystem:
      activeDest && activeDest.id !== currentSystem.id
        ? {
            id: activeDest.id,
            name: activeDest.name,
            distanceLY: Math.round(distanceLY(currentSystem, activeDest) * 10) / 10,
            faction: activeDest.faction,
            securityLevel: activeDest.securityLevel,
          }
        : null,
    routePlan: activeRoutePlan
      ? {
          reachable: activeRoutePlan.reachable,
          totalJumps: activeRoutePlan.totalJumps,
          totalDistanceLY: activeRoutePlan.totalDistanceLY,
          refuelStopsRequired: activeRoutePlan.refuelStopsRequired,
          nextHopName: activeRoutePlan.nextHopSystem?.name ?? null,
          reason: activeRoutePlan.reason,
          legs: activeRoutePlan.legs.map((leg) => ({
            hopIndex: leg.hopIndex,
            fromName: leg.from.name,
            toName: leg.to.name,
            distanceLY: leg.distanceLY,
            needsRefuelAtFrom: leg.needsRefuelAtFrom,
          })),
        }
      : null,
    nearbySystems,
  };
}

export function selectNexusDatabase(params: {
  systems: readonly StarSystem[];
  currentSystem: StarSystem;
  trading: TradingState;
}): NexusDatabaseData {
  const { systems, currentSystem, trading } = params;
  const discoveredIds = trading.discoveredSystemIds ?? [currentSystem.id];
  const discoveredSet = new Set(discoveredIds);
  const visitedMarkets = trading.visitedMarkets ?? {};
  const currentShipId = trading.shipId ?? 'courier';

  const factionCounts = new Map<FactionName, number>();
  for (const sys of systems) {
    factionCounts.set(sys.faction, (factionCounts.get(sys.faction) ?? 0) + 1);
  }

  const factions: NexusDatabaseFactionEntry[] = CANONICAL_FACTIONS.map((faction) => {
    const spec = getFactionSpec(faction);
    return {
      name: faction,
      shortName: spec.shortName,
      lore: spec.lore,
      badgeColorCss: spec.badgeColorCss,
      badgeBorderCss: spec.badgeBorderCss,
      badgeBgCss: spec.badgeBgCss,
      controlledSystemCount: factionCounts.get(faction) ?? 0,
      standing: getFactionStanding(faction, trading.factionReputation?.[faction] ?? 0),
    };
  });

  const dbSystems: NexusDatabaseSystemEntry[] = systems.map((sys) => {
    const discovered = discoveredSet.has(sys.id) || sys.id === currentSystem.id;
    const marketRecord = visitedMarkets[sys.id] ?? null;
    const marketLogged = Boolean(marketRecord);
    const phenomena = getVisibleSystemPhenomena(sys, discovered ? [...discoveredIds, sys.id] : discoveredIds);

    let anomalyStatusLabel = 'UNCHARTED — VISIT SYSTEM TO SCAN';
    if (discovered) {
      if (phenomena.anomalyLabel) {
        anomalyStatusLabel = phenomena.anomalyLabel;
      } else if (sys.stellarClass !== 'standard') {
        anomalyStatusLabel = phenomena.stellarLabel;
      } else {
        anomalyStatusLabel = 'No Anomaly Detected';
      }
    }

    const marketQuotes: NexusDatabaseMarketQuote[] | null = marketRecord
      ? BASE_COMMODITIES.map((base) => ({
          id: base.id,
          name: base.name,
          price: Math.round((marketRecord.prices[base.id] ?? base.basePrice) * 10) / 10,
          stock: Math.max(0, Math.floor(marketRecord.stocks[base.id] ?? 0)),
          legality: getCommodityLegality(base.id, sys.faction, sys.stationArchetype),
        }))
      : null;

    return {
      id: sys.id,
      index: sys.index,
      name: sys.name,
      x: sys.x,
      y: sys.y,
      distanceFromCurrentLY: Math.round(distanceLY(currentSystem, sys) * 10) / 10,
      faction: sys.faction,
      securityLevel: sys.securityLevel,
      economy: sys.economy,
      techLevel: sys.techLevel,
      stationName: sys.stationName,
      stationArchetypeLabel: getStationArchetypeLabel(sys.stationArchetype),
      hasCustomsOutpost: hasCustomsOutpost(sys),
      hasDiscoveredSmugglerHideout:
        hasSmugglerHideout(sys) &&
        isStructureDiscovered(trading.discoveredStructures, sys.id, 'smuggler_hideout'),
      isCurrentSystem: sys.id === currentSystem.id,
      discovered,
      marketLogged,
      stellarClassLabel: discovered ? formatStellarClassLabel(sys) : null,
      anomalyStatusLabel,
      anomalyMasked: !discovered,
      marketRecordedAt: marketRecord?.recordedAt ?? null,
      marketQuotes,
    };
  });

  const shipClasses: NexusDatabaseShipEntry[] = SHIP_CLASSES.map((spec) => ({
    id: spec.id,
    name: spec.name,
    role: spec.role,
    description: spec.description,
    price: spec.price,
    tradeInValue: spec.tradeInValue,
    baseCargoCapacity: spec.baseCargoCapacity,
    maxFuelLY: spec.maxFuelLY,
    baseHull: spec.baseHull,
    baseShield: spec.baseShield,
    maxSpeedMps: spec.maxSpeedMps,
    turnRateMultiplier: spec.turnRateMultiplier,
    laserDamageMultiplier: spec.laserDamageMultiplier,
    cannonCount: spec.cannonOffsets.length,
    minTechLevel: spec.minTechLevel,
    allowedEconomiesLabel: formatEconomyShortList(spec.allowedEconomies),
    isCurrentShip: spec.id === currentShipId,
  }));

  return {
    factions,
    systems: dbSystems,
    shipClasses,
    summary: {
      totalSystems: systems.length,
      discoveredSystems: dbSystems.filter((s) => s.discovered).length,
      loggedMarkets: dbSystems.filter((s) => s.marketLogged).length,
      totalFactions: factions.length,
      totalShipClasses: shipClasses.length,
    },
  };
}

const HAZARD_ALERT_PATTERN =
  /HULL IMPACT|SHIELD HIT|EVENT HORIZON|GRAVITY WELL|PROXIMITY|COLLISION|THERMAL|INTERDICTION|MASS-LOCK DROP|PIRATE/i;

const CRITICAL_ALERT_PATTERN =
  /HULL IMPACT|EVENT HORIZON|PROXIMITY|COLLISION|INTERDICTION|PIRATE/i;

/**
 * Pure selector evaluating live flight alerts and threats while NEXUS is open in space.
 * Returns null when docked, outside active flight, or when all flight conditions are nominal.
 */
export function selectNexusLiveAlert(hud: HudSnapshot): NexusLiveAlert | null {
  if (hud.isDocked || hud.phase !== 'playing') {
    return null;
  }

  const hullPct =
    hud.maxHull > 0 ? Math.min(100, Math.max(0, Math.round((hud.hull / hud.maxHull) * 100))) : 100;
  const shieldPct =
    hud.maxShield > 0
      ? Math.min(100, Math.max(0, Math.round((hud.shield / hud.maxShield) * 100)))
      : 100;

  const pirateDistances = [
    ...hud.waypoints.filter((w) => w.kind === 'pirate').map((w) => w.distanceMeters),
    ...hud.hostileMarkers.map((m) => m.distanceMeters),
  ];
  const hostileCount = Math.max(
    hud.activePirateCount,
    hud.waypoints.filter((w) => w.kind === 'pirate').length,
    hud.hostileMarkers.length
  );
  const nearestHostileMeters =
    pirateDistances.length > 0 ? Math.round(Math.min(...pirateDistances)) : null;

  const hostileSuffix =
    hostileCount > 0
      ? nearestHostileMeters !== null
        ? ` · ${hostileCount} hostile (${nearestHostileMeters} m)`
        : ` · ${hostileCount} hostile`
      : '';

  const alertMsg = hud.alertMessage?.trim() ?? '';

  if (hullPct <= 35) {
    return {
      severity: 'critical',
      glyph: '✖',
      title: 'HULL INTEGRITY CRITICAL',
      detail: alertMsg
        ? `${alertMsg} · Hull ${hullPct}%${hostileSuffix}`
        : `Hull integrity at ${hullPct}% (${Math.round(hud.hull)}/${Math.round(hud.maxHull)})${hostileSuffix}`,
      hostileCount,
      nearestHostileMeters,
    };
  }

  if (alertMsg && HAZARD_ALERT_PATTERN.test(alertMsg)) {
    const isCritical = CRITICAL_ALERT_PATTERN.test(alertMsg) || hud.gravityPullPct >= 0.45;
    return {
      severity: isCritical ? 'critical' : 'warning',
      glyph: isCritical ? '✖' : '▲',
      title: isCritical ? 'CRITICAL FLIGHT ALERT' : 'FLIGHT HAZARD ALERT',
      detail: `${alertMsg}${hostileSuffix}`,
      hostileCount,
      nearestHostileMeters,
    };
  }

  if (hostileCount > 0) {
    const closeCombat =
      (nearestHostileMeters !== null && nearestHostileMeters <= 1800) || shieldPct < 80;
    const rangeLabel =
      nearestHostileMeters !== null ? `Nearest at ${nearestHostileMeters} m` : 'In sector range';
    return {
      severity: closeCombat ? 'critical' : 'warning',
      glyph: closeCombat ? '✖' : '▲',
      title:
        hostileCount === 1 ? 'HOSTILE CONTACT DETECTED' : `${hostileCount} HOSTILE CONTACTS DETECTED`,
      detail: `${rangeLabel} · Shields ${shieldPct}% · Hull ${hullPct}%`,
      hostileCount,
      nearestHostileMeters,
    };
  }

  if (hud.gravityPullPct >= 0.16) {
    const severePull = hud.gravityPullPct >= 0.45;
    return {
      severity: severePull ? 'critical' : 'warning',
      glyph: severePull ? '✖' : '▲',
      title: 'SINGULARITY GRAVITY WELL',
      detail: `Gravity shear at ${Math.round(hud.gravityPullPct * 100)}% — thrust to maintain escape trajectory`,
      hostileCount: 0,
      nearestHostileMeters: null,
    };
  }

  if (hud.maxShield > 0 && shieldPct <= 25) {
    return {
      severity: 'warning',
      glyph: '▲',
      title: 'DEFLECTOR SHIELDS LOW',
      detail: `Shield charge at ${shieldPct}% (${Math.round(hud.shield)}/${Math.round(hud.maxShield)})`,
      hostileCount: 0,
      nearestHostileMeters: null,
    };
  }

  if (alertMsg) {
    return {
      severity: 'info',
      glyph: '●',
      title: 'LIVE TELEMETRY ALERT',
      detail: alertMsg,
      hostileCount: 0,
      nearestHostileMeters: null,
    };
  }

  return null;
}
