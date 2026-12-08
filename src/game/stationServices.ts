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

export const SECONDARY_STATION_STRUCTURES: Readonly<Record<'customs_outpost', StationStructureSpec>> = {
  customs_outpost: {
    id: 'customs_outpost',
    label: 'Customs Outpost',
    services: ['security'],
    dockStyle: 'outpost_bay',
    meshVariant: 'customs_outpost',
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

/**
 * Pure, deterministic resolver deciding which services a station offers.
 * Matches current main-station behavior exactly: lawful stations provide
 * market (with banned contraband indicators), contracts, shipyard, outfitting,
 * refuel, repair, and security warrant settlement; Freeports additionally
 * unlock the highlighted blackMarket service.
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
      return freeport;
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
