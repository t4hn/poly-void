import { sanitizeFactionReputation } from './factions';
import {
  CARGO_UPGRADE_MAX_TIER,
  createDefaultUpgrades,
  createStationMarket,
} from './trading';
import { DEFAULT_SHIP_ID, computeShipCapacities, isShipClassId } from './ships';
import { isHudThemeId } from './themes';
import type {
  CameraMode,
  CargoManifest,
  Contract,
  FactionName,
  HudThemeId,
  ShipClassId,
  ShipUpgrades,
  StarSystem,
  TradingState,
  VisitedMarketRecord,
} from './types';

export const SAVE_STORAGE_KEY = 'coriolis_frontier_save_v1';
export const SETTINGS_STORAGE_KEY = 'coriolis_frontier_settings_v1';

export interface PilotSettings {
  muted: boolean;
  volume: number;
  voiceEnabled: boolean;
  mouseSteerEnabled: boolean;
  invertPitch: boolean;
  cameraMode: CameraMode;
  hudTheme: HudThemeId;
}

export const DEFAULT_PILOT_SETTINGS: PilotSettings = {
  muted: false,
  volume: 0.75,
  voiceEnabled: true,
  mouseSteerEnabled: true,
  invertPitch: false,
  cameraMode: 'cockpit',
  hudTheme: 'cobalt',
};

export interface SaveGameData {
  version: 1;
  savedAt: number;
  credits: number;
  cargoCapacity: number;
  cargo: CargoManifest;
  avgCostBasis: Record<string, number>;
  fuel: number;
  maxFuel: number;
  hull: number;
  maxHull: number;
  pirateKills?: number;
  shipId?: ShipClassId;
  upgrades: ShipUpgrades;
  systemId: string;
  systemCoords: { x: number; y: number };
  activeContracts?: Contract[];
  availableContracts?: Contract[];
  contractsSystemId?: string;
  completedContractsCount?: number;
  discoveredSystemIds?: string[];
  visitedMarkets?: Record<string, VisitedMarketRecord>;
  factionReputation?: Partial<Record<FactionName, number>>;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function serializeSaveState(
  trading: TradingState,
  system: StarSystem,
  now = Date.now()
): SaveGameData {
  return {
    version: 1,
    savedAt: now,
    credits: Math.round(trading.credits * 10) / 10,
    cargoCapacity: trading.cargoCapacity,
    cargo: { ...trading.cargo },
    avgCostBasis: { ...trading.avgCostBasis },
    fuel: Math.round(trading.fuel * 10) / 10,
    maxFuel: trading.maxFuel,
    hull: Math.round(trading.hull),
    maxHull: trading.maxHull,
    pirateKills: Math.max(0, Math.floor(trading.pirateKills)),
    shipId: trading.shipId ?? DEFAULT_SHIP_ID,
    upgrades: { ...trading.upgrades },
    systemId: system.id,
    systemCoords: { x: system.x, y: system.y },
    activeContracts: trading.activeContracts ? [...trading.activeContracts] : [],
    availableContracts: trading.availableContracts ? [...trading.availableContracts] : [],
    contractsSystemId: trading.contractsSystemId ?? system.id,
    completedContractsCount: Math.max(0, Math.floor(trading.completedContractsCount ?? 0)),
    discoveredSystemIds:
      trading.discoveredSystemIds && trading.discoveredSystemIds.length > 0
        ? Array.from(new Set([...trading.discoveredSystemIds, system.id]))
        : Array.from(new Set(['sys-0', system.id])),
    visitedMarkets: trading.visitedMarkets ? { ...trading.visitedMarkets } : {},
    factionReputation: sanitizeFactionReputation(trading.factionReputation),
  };
}

function resolveSavedSystem(save: SaveGameData, sector: StarSystem[]): StarSystem {
  const byId = sector.find((s) => s.id === save.systemId);
  if (byId) return byId;

  if (
    save.systemCoords &&
    typeof save.systemCoords.x === 'number' &&
    typeof save.systemCoords.y === 'number'
  ) {
    let best = sector[0];
    let bestDist = Infinity;
    for (const s of sector) {
      const d = Math.hypot(s.x - save.systemCoords.x, s.y - save.systemCoords.y);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  }
  return sector[0];
}

export function restoreTradingStateFromSave(
  raw: unknown,
  sector: StarSystem[]
): { trading: TradingState; system: StarSystem; savedAt: number } | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Partial<SaveGameData>;
  if (data.version !== 1 || typeof data.credits !== 'number' || !Number.isFinite(data.credits)) {
    return null;
  }

  const system = resolveSavedSystem(data as SaveGameData, sector);
  const rawUpgrades = (data.upgrades ?? {}) as Partial<ShipUpgrades>;
  const cargoBayTier = Math.max(
    0,
    Math.min(
      CARGO_UPGRADE_MAX_TIER,
      typeof rawUpgrades.cargoBayTier === 'number' ? Math.floor(rawUpgrades.cargoBayTier) : 0
    )
  );
  const upgrades: ShipUpgrades = {
    ...createDefaultUpgrades(),
    cargoBayTier,
    pulseLaserMk2: Boolean(rawUpgrades.pulseLaserMk2),
    shieldBooster: Boolean(rawUpgrades.shieldBooster),
    fuelScoop: Boolean(rawUpgrades.fuelScoop),
  };

  const shipId: ShipClassId = isShipClassId(data.shipId) ? data.shipId : DEFAULT_SHIP_ID;
  const capacities = computeShipCapacities(shipId, upgrades);
  const cargoCapacity = capacities.cargoCapacity;

  const cargo: CargoManifest = {};
  if (data.cargo && typeof data.cargo === 'object') {
    for (const [k, v] of Object.entries(data.cargo)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        cargo[k] = Math.floor(v);
      }
    }
  }

  const avgCostBasis: Record<string, number> = {};
  if (data.avgCostBasis && typeof data.avgCostBasis === 'object') {
    for (const [k, v] of Object.entries(data.avgCostBasis)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        avgCostBasis[k] = Math.round(v * 10) / 10;
      }
    }
  }

  const maxHull = capacities.maxHull;
  const maxFuel = capacities.maxFuel;
  const fuel = Math.max(
    0,
    Math.min(maxFuel, typeof data.fuel === 'number' && Number.isFinite(data.fuel) ? data.fuel : maxFuel)
  );
  const hull = Math.max(
    1,
    Math.min(maxHull, typeof data.hull === 'number' && Number.isFinite(data.hull) ? data.hull : maxHull)
  );

  const pirateKills =
    typeof data.pirateKills === 'number' && Number.isFinite(data.pirateKills)
      ? Math.max(0, Math.floor(data.pirateKills))
      : 0;

  const sanitizeContracts = (list: unknown): Contract[] => {
    if (!Array.isArray(list)) return [];
    return list.filter((c): c is Contract => {
      if (!c || typeof c !== 'object') return false;
      const obj = c as Partial<Contract>;
      return (
        typeof obj.id === 'string' &&
        (obj.type === 'haulage' ||
          obj.type === 'bounty' ||
          obj.type === 'mining' ||
          obj.type === 'survey') &&
        typeof obj.title === 'string' &&
        typeof obj.targetSystemId === 'string' &&
        typeof obj.targetSystemName === 'string' &&
        typeof obj.targetCount === 'number' &&
        typeof obj.rewardCredits === 'number'
      );
    });
  };

  const activeContracts = sanitizeContracts(data.activeContracts);
  const availableContracts = sanitizeContracts(data.availableContracts);
  const contractsSystemId =
    typeof data.contractsSystemId === 'string' ? data.contractsSystemId : system.id;
  const completedContractsCount =
    typeof data.completedContractsCount === 'number' && Number.isFinite(data.completedContractsCount)
      ? Math.max(0, Math.floor(data.completedContractsCount))
      : 0;
  const discoveredRaw = Array.isArray(data.discoveredSystemIds)
    ? data.discoveredSystemIds.filter((id): id is string => typeof id === 'string')
    : ['sys-0'];
  const discoveredSystemIds = Array.from(new Set([...discoveredRaw, system.id]));

  const visitedMarkets: Record<string, VisitedMarketRecord> = {};
  if (data.visitedMarkets && typeof data.visitedMarkets === 'object') {
    for (const [sysId, rawRec] of Object.entries(data.visitedMarkets)) {
      if (!rawRec || typeof rawRec !== 'object') continue;
      const rec = rawRec as Partial<VisitedMarketRecord>;
      if (typeof rec.systemName !== 'string' || !rec.prices || typeof rec.prices !== 'object') {
        continue;
      }
      const cleanPrices: Record<string, number> = {};
      for (const [cId, val] of Object.entries(rec.prices)) {
        if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
          cleanPrices[cId] = Math.round(val * 10) / 10;
        }
      }
      const cleanStocks: Record<string, number> = {};
      if (rec.stocks && typeof rec.stocks === 'object') {
        for (const [cId, val] of Object.entries(rec.stocks)) {
          if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
            cleanStocks[cId] = Math.floor(val);
          }
        }
      }
      const resolvedSys = sector.find((s) => s.id === sysId);
      visitedMarkets[sysId] = {
        systemId: typeof rec.systemId === 'string' ? rec.systemId : sysId,
        systemName: rec.systemName,
        economy: resolvedSys?.economy ?? rec.economy ?? system.economy,
        recordedAt: typeof rec.recordedAt === 'number' ? rec.recordedAt : Date.now(),
        prices: cleanPrices,
        stocks: cleanStocks,
      };
    }
  }

  return {
    savedAt: typeof data.savedAt === 'number' ? data.savedAt : Date.now(),
    system,
    trading: {
      credits: Math.max(0, Math.round(data.credits * 10) / 10),
      cargoCapacity,
      cargo,
      avgCostBasis,
      fuel: Math.round(fuel * 10) / 10,
      maxFuel,
      hull: Math.round(hull),
      maxHull,
      pirateKills,
      shipId,
      upgrades,
      systemId: system.id,
      systemName: system.name,
      economy: system.economy,
      techLevel: system.techLevel,
      market: createStationMarket(system, 1),
      activeContracts,
      availableContracts,
      contractsSystemId,
      completedContractsCount,
      discoveredSystemIds,
      visitedMarkets,
      factionReputation: sanitizeFactionReputation(data.factionReputation),
    },
  };
}

export function saveGameToStorage(
  trading: TradingState,
  system: StarSystem,
  storage: StorageLike | null = getDefaultStorage()
): SaveGameData | null {
  if (!storage) return null;
  const payload = serializeSaveState(trading, system);
  try {
    storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
    return payload;
  } catch {
    return null;
  }
}

export function loadGameFromStorage(
  sector: StarSystem[],
  storage: StorageLike | null = getDefaultStorage()
): { trading: TradingState; system: StarSystem; savedAt: number } | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    return restoreTradingStateFromSave(JSON.parse(raw), sector);
  } catch {
    return null;
  }
}

export function clearSavedGame(storage: StorageLike | null = getDefaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function sanitizePilotSettings(raw: unknown): PilotSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_PILOT_SETTINGS };
  }
  const data = raw as Partial<PilotSettings>;
  const rawVolume =
    typeof data.volume === 'number' && Number.isFinite(data.volume)
      ? data.volume
      : DEFAULT_PILOT_SETTINGS.volume;
  const clampedVolume = Math.max(0, Math.min(1, Math.round(rawVolume * 20) / 20));
  return {
    muted: typeof data.muted === 'boolean' ? data.muted : DEFAULT_PILOT_SETTINGS.muted,
    volume: clampedVolume,
    voiceEnabled:
      typeof data.voiceEnabled === 'boolean'
        ? data.voiceEnabled
        : DEFAULT_PILOT_SETTINGS.voiceEnabled,
    mouseSteerEnabled:
      typeof data.mouseSteerEnabled === 'boolean'
        ? data.mouseSteerEnabled
        : DEFAULT_PILOT_SETTINGS.mouseSteerEnabled,
    invertPitch:
      typeof data.invertPitch === 'boolean'
        ? data.invertPitch
        : DEFAULT_PILOT_SETTINGS.invertPitch,
    cameraMode: data.cameraMode === 'chase' ? 'chase' : 'cockpit',
    hudTheme: isHudThemeId(data.hudTheme) ? data.hudTheme : DEFAULT_PILOT_SETTINGS.hudTheme,
  };
}

export function saveSettingsToStorage(
  settings: PilotSettings,
  storage: StorageLike | null = getDefaultStorage()
): PilotSettings | null {
  const sanitized = sanitizePilotSettings(settings);
  if (!storage) return null;
  try {
    storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(sanitized));
    return sanitized;
  } catch {
    return null;
  }
}

export function loadSettingsFromStorage(
  storage: StorageLike | null = getDefaultStorage()
): PilotSettings {
  if (!storage) return { ...DEFAULT_PILOT_SETTINGS };
  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PILOT_SETTINGS };
    return sanitizePilotSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_PILOT_SETTINGS };
  }
}
