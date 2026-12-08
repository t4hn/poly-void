import type {
  CargoManifest,
  CommodityLegality,
  FactionName,
  StarSystem,
  StationArchetype,
} from '../types';
import { BASE_COMMODITIES, getCommodityMetadata } from './commodities';

export const FACTION_BANNED_COMMODITIES: Record<FactionName, ReadonlySet<string>> = {
  'The Terran Directorate': new Set([
    'munitions',
    'veil_resonators',
    'narcotics',
    'encrypted_ai_cores',
    'forbidden_relics',
  ]),
  'The Auroran Assembly': new Set([
    'narcotics',
    'encrypted_ai_cores',
    'forbidden_relics',
  ]),
  'The Veil': new Set(['narcotics']),
  'The Elysian Commonwealth': new Set([
    'volatile_isotopes',
    'cybernetics',
    'munitions',
    'narcotics',
    'encrypted_ai_cores',
    'forbidden_relics',
  ]),
  'The Corellian Bloc': new Set([
    'narcotics',
    'encrypted_ai_cores',
    'forbidden_relics',
  ]),
  'The Reach Federation': new Set([
    'munitions',
    'veil_resonators',
    'narcotics',
    'encrypted_ai_cores',
    'forbidden_relics',
  ]),
  'The Unaligned': new Set(),
};

export function isFreeportStation(
  system: Partial<Pick<StarSystem, 'faction' | 'stationArchetype'>> | undefined
): boolean {
  if (!system) return false;
  return system.stationArchetype === 'freeport' || system.faction === 'The Unaligned';
}

export function isCoreBlackMarketCommodity(commodityId: string): boolean {
  const item = BASE_COMMODITIES.find((c) => c.id === commodityId);
  return item?.category === 'Contraband';
}

export function getCommodityLegality(
  commodityId: string,
  faction?: FactionName,
  stationArchetype?: StationArchetype
): CommodityLegality {
  if (stationArchetype === 'freeport' || faction === 'The Unaligned') {
    return 'legal';
  }
  const effectiveFaction: FactionName = faction ?? 'The Terran Directorate';
  const banned = FACTION_BANNED_COMMODITIES[effectiveFaction];
  return banned && banned.has(commodityId) ? 'contraband' : 'legal';
}

export function getContrabandInCargo(
  cargo: CargoManifest,
  faction: FactionName,
  stationArchetype?: StationArchetype
): Array<{
  commodityId: string;
  commodityName: string;
  quantity: number;
  estimatedValue: number;
}> {
  const flagged: Array<{
    commodityId: string;
    commodityName: string;
    quantity: number;
    estimatedValue: number;
  }> = [];

  for (const [commodityId, rawQty] of Object.entries(cargo)) {
    const quantity = Math.floor(rawQty ?? 0);
    if (quantity <= 0) continue;
    const legality = getCommodityLegality(commodityId, faction, stationArchetype);
    if (legality !== 'contraband') continue;
    const meta = getCommodityMetadata(commodityId);
    const unitBase = meta?.basePrice ?? 80;
    flagged.push({
      commodityId,
      commodityName: meta?.name ?? commodityId,
      quantity,
      estimatedValue: Math.round(unitBase * quantity * 10) / 10,
    });
  }

  return flagged;
}

export function getInFlightPatrolContraband(
  cargo: CargoManifest,
  patrolFaction: FactionName
): Array<{
  commodityId: string;
  commodityName: string;
  quantity: number;
  estimatedValue: number;
}> {
  if (patrolFaction !== 'The Unaligned') {
    return getContrabandInCargo(cargo, patrolFaction);
  }
  const flagged: Array<{
    commodityId: string;
    commodityName: string;
    quantity: number;
    estimatedValue: number;
  }> = [];
  for (const [commodityId, rawQty] of Object.entries(cargo)) {
    const quantity = Math.floor(rawQty ?? 0);
    if (quantity <= 0) continue;
    if (!isCoreBlackMarketCommodity(commodityId)) continue;
    const meta = getCommodityMetadata(commodityId);
    const unitBase = meta?.basePrice ?? 80;
    flagged.push({
      commodityId,
      commodityName: meta?.name ?? commodityId,
      quantity,
      estimatedValue: Math.round(unitBase * quantity * 10) / 10,
    });
  }
  return flagged;
}
