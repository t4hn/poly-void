import { isFreeportStation } from './trading/legality';
import type {
  FactionName,
  ServiceId,
  StarSystem,
  StationArchetype,
  StationStructureId,
  StationStructureSpec,
} from './types';

export const DEFAULT_STATION_STRUCTURE_ID: StationStructureId = 'orbital_station';

export const ALL_SERVICE_IDS: readonly ServiceId[] = [
  'market',
  'blackMarket',
  'contracts',
  'shipyard',
  'outfitting',
  'refuel',
  'repair',
  'security',
] as const;

export const STATION_STRUCTURES: Readonly<Record<'orbital_station', StationStructureSpec>> = {
  orbital_station: {
    id: 'orbital_station',
    label: 'Orbital Main Station',
    headerLabel: 'Station Concourse',
    concourseTabLabel: 'Commodity Market',
    services: [
      'market',
      'blackMarket',
      'contracts',
      'shipyard',
      'outfitting',
      'refuel',
      'repair',
      'security',
    ],
    dockStyle: 'coriolis_bay',
    meshVariant: 'archetype',
  },
};

export const SECONDARY_STATION_STRUCTURES: Readonly<
  Record<'customs_outpost' | 'smuggler_hideout', StationStructureSpec>
> = {
  customs_outpost: {
    id: 'customs_outpost',
    label: 'Customs Outpost',
    headerLabel: 'Customs Outpost',
    concourseTabLabel: 'Customs',
    hudServicesLabel: 'WARRANT DESK',
    services: ['security'],
    dockStyle: 'outpost_bay',
    meshVariant: 'customs_outpost',
  },
  smuggler_hideout: {
    id: 'smuggler_hideout',
    label: "Smuggler's Hideout",
    headerLabel: "Smuggler's Hideout",
    concourseTabLabel: 'Black Market',
    hudServicesLabel: 'BLACK MARKET · SCRUB ID',
    services: ['blackMarket', 'security'],
    dockStyle: 'smuggler_hideout',
    meshVariant: 'smuggler_hideout',
  },
};

export const STRUCTURE_REGISTRY: Readonly<Record<StationStructureId, StationStructureSpec>> = {
  ...STATION_STRUCTURES,
  ...SECONDARY_STATION_STRUCTURES,
};

export interface StationServiceSubject {
  structureId?: StationStructureId | string;
  stationArchetype?: StationArchetype;
  faction?: FactionName;
}

export type SystemServiceContext = Partial<Pick<StarSystem, 'faction' | 'stationArchetype'>>;

export function resolveStationStructureId(
  station?: Pick<StationServiceSubject, 'structureId'> | null
): StationStructureId {
  const candidate = station?.structureId;
  if (candidate && candidate in STRUCTURE_REGISTRY) {
    return candidate as StationStructureId;
  }
  return DEFAULT_STATION_STRUCTURE_ID;
}

export function getStationStructureSpec(
  structureId?: StationStructureId | string | null
): StationStructureSpec {
  if (structureId && structureId in STRUCTURE_REGISTRY) {
    return STRUCTURE_REGISTRY[structureId as StationStructureId];
  }
  return STRUCTURE_REGISTRY[DEFAULT_STATION_STRUCTURE_ID];
}

export function isSecondaryStationStructure(
  structureId?: StationStructureId | string | null
): boolean {
  return resolveStationStructureId({ structureId: structureId ?? undefined }) !== DEFAULT_STATION_STRUCTURE_ID;
}

export function structureHasMarket(spec: Pick<StationStructureSpec, 'services'>): boolean {
  return spec.services.includes('market');
}

export function structureHasBlackMarket(spec: Pick<StationStructureSpec, 'services'>): boolean {
  return spec.services.includes('blackMarket');
}

export function isDedicatedBlackMarketDock(
  structureId?: StationStructureId | string | null
): boolean {
  const spec = getStationStructureSpec(structureId);
  return !structureHasMarket(spec) && structureHasBlackMarket(spec);
}

export function structureNeedsMarketSync(spec: Pick<StationStructureSpec, 'services'>): boolean {
  return spec.services.includes('market') || spec.services.includes('blackMarket');
}

export function structureRefreshesContracts(spec: Pick<StationStructureSpec, 'services'>): boolean {
  return spec.services.includes('contracts');
}

export interface DockingActionPlan {
  structureId: StationStructureId;
  syncMarket: boolean;
  recordVisited: boolean;
  refreshContracts: boolean;
}

/**
 * Pure, service-driven docking policy describing which state updates should run
 * when docking at a structure:
 * - Structures with `market` or `blackMarket` sync the system market and record visited prices.
 * - Only structures with `contracts` regenerate the bulletin board.
 * - Security-only outposts skip both market regeneration and contract refreshes.
 */
export function getDockingActionPlan(
  structureId?: StationStructureId | string | null
): DockingActionPlan {
  const resolvedId = resolveStationStructureId({ structureId: structureId ?? undefined });
  const spec = getStationStructureSpec(resolvedId);
  const syncMarket = structureNeedsMarketSync(spec);
  return {
    structureId: resolvedId,
    syncMarket,
    recordVisited: syncMarket,
    refreshContracts: structureRefreshesContracts(spec),
  };
}

/**
 * Pure, deterministic resolver deciding which services a station offers.
 * Matches current main-station behavior exactly: lawful stations provide
 * market (with banned contraband indicators), contracts, shipyard, outfitting,
 * refuel, repair, and security warrant settlement; Freeports additionally
 * unlock the highlighted blackMarket service. Structures that offer blackMarket
 * without a main market always enable their blackMarket service.
 */
export function getStationServices(
  station?: StationServiceSubject | null,
  system?: SystemServiceContext | null
): ServiceId[] {
  const structure = getStationStructureSpec(resolveStationStructureId(station));
  const resolvedContext: SystemServiceContext = {
    stationArchetype: system?.stationArchetype ?? station?.stationArchetype,
    faction: system?.faction ?? station?.faction,
  };
  const freeport = isFreeportStation(resolvedContext);

  return structure.services.filter((serviceId) => {
    if (serviceId === 'blackMarket') {
      return freeport || !structureHasMarket(structure);
    }
    return true;
  });
}

export function hasStationService(
  services: readonly ServiceId[],
  serviceId: ServiceId
): boolean {
  return services.includes(serviceId);
}
