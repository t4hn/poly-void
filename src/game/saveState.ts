import { sanitizeFactionHostility, sanitizeFactionReputation } from './factions';
import { DEFAULT_SECTOR_SEED } from './galaxy';
import { SMUGGLING_BALANCE_CONFIG } from './smugglingConfig';
import {
  CARGO_UPGRADE_MAX_TIER,
  clampBountyHeat,
  createDefaultUpgrades,
  createStationMarket,
} from './trading';
import { DEFAULT_SHIP_ID, computeShipCapacities, isShipClassId } from './ships';
import { sanitizeCaptainName, sanitizeShipCustomName } from './identity';
import { isHudThemeId } from './themes';
import { resolveStationStructureId } from './stationServices';
import {
  markStructureDiscovered,
  sanitizeDiscoveredStructures,
} from './hideoutStructures';
import { resolveDockedStructureForSystem } from './systemStructures';
import { isVisualQuality } from './spaceDepth';
import type {
  CameraMode,
  CargoManifest,
  Contract,
  FactionName,
  HudThemeId,
  ShipClassId,
  ShipUpgrades,
  StarSystem,
  StationStructureId,
  TradingState,
  VisitedMarketRecord,
  VisualQuality,
} from './types';

export const LEGACY_SAVE_STORAGE_KEY = 'coriolis_frontier_save_v1';
export const LEGACY_SETTINGS_STORAGE_KEY = 'coriolis_frontier_settings_v1';
export const SAVE_STORAGE_KEY = 'poly_void_save_v1';
export const SAVE_BACKUP_STORAGE_KEY = 'poly_void_save_backup_v1';
export const SETTINGS_STORAGE_KEY = 'poly_void_settings_v1';
export const CURRENT_SAVE_VERSION = 2;

export interface PilotSettings {
  muted: boolean;
  volume: number;
  voiceEnabled: boolean;
  mouseSteerEnabled: boolean;
  invertPitch: boolean;
  cameraMode: CameraMode;
  hudTheme: HudThemeId;
  visualQuality: VisualQuality;
}

export const DEFAULT_PILOT_SETTINGS: PilotSettings = {
  muted: false,
  volume: 0.75,
  voiceEnabled: true,
  mouseSteerEnabled: true,
  invertPitch: false,
  cameraMode: 'cockpit',
  hudTheme: 'cobalt',
  visualQuality: 'high',
};

export interface SaveGameData {
  version: number;
  savedAt: number;
  sectorSeed?: number;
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
  captainName?: string;
  customShipName?: string;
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
  factionHostility?: Partial<Record<FactionName, number>>;
  bountyHeat?: number;
  careerFlightSec?: number;
  structureId?: StationStructureId;
  discoveredStructures?: string[];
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

export function migrateLegacyStorageKey(
  storage: StorageLike | null,
  legacyKey: string,
  newKey: string
): void {
  if (!storage) return;
  try {
    const existingNew = storage.getItem(newKey);
    if (existingNew !== null && existingNew !== '') {
      return;
    }
    const legacyValue = storage.getItem(legacyKey);
    if (legacyValue === null || legacyValue === '') {
      return;
    }
    storage.setItem(newKey, legacyValue);
    storage.removeItem(legacyKey);
  } catch {
    // ignore missing or blocked storage
  }
}

export type SaveMigrationFn = (data: Record<string, unknown>) => Record<string, unknown>;
export type SaveMigrationsMap = Record<number, SaveMigrationFn>;

export const SAVE_MIGRATIONS: SaveMigrationsMap = {
  1: (data) => ({
    ...data,
    version: 2,
    factionHostility:
      data.factionHostility && typeof data.factionHostility === 'object'
        ? data.factionHostility
        : {},
    careerFlightSec:
      typeof data.careerFlightSec === 'number' && Number.isFinite(data.careerFlightSec)
        ? Math.max(0, data.careerFlightSec)
        : SMUGGLING_BALANCE_CONFIG.scan.newPilotGraceSec,
  }),
};

export interface SaveMigrationOptions {
  targetVersion?: number;
  migrations?: SaveMigrationsMap;
}

export type SaveCorruptionReason =
  | 'invalid_json'
  | 'invalid_payload'
  | 'invalid_version'
  | 'missing_migration'
  | 'migration_failed';

export type RestoreSaveResult =
  | {
      status: 'ok';
      trading: TradingState;
      system: StarSystem;
      savedAt: number;
      sectorSeed: number;
      migratedFromVersion?: number;
    }
  | {
      status: 'too_new';
      savedVersion: number;
      currentVersion: number;
    }
  | {
      status: 'corrupt';
      reason: Exclude<SaveCorruptionReason, 'invalid_json'>;
    };

export type LoadSaveResult =
  | {
      status: 'ok';
      trading: TradingState;
      system: StarSystem;
      savedAt: number;
      sectorSeed: number;
      migratedFromVersion?: number;
    }
  | { status: 'empty' }
  | {
      status: 'too_new';
      savedVersion: number;
      currentVersion: number;
    }
  | {
      status: 'corrupt';
      reason: SaveCorruptionReason;
      backedUp: boolean;
    };

function backupCorruptSave(storage: StorageLike, raw: string): boolean {
  try {
    const existingBackup = storage.getItem(SAVE_BACKUP_STORAGE_KEY);
    if (existingBackup !== null && existingBackup !== '') {
      return false;
    }
    storage.setItem(SAVE_BACKUP_STORAGE_KEY, raw);
    return true;
  } catch {
    return false;
  }
}

export function serializeSaveState(
  trading: TradingState,
  system: StarSystem,
  now = Date.now()
): SaveGameData {
  return {
    version: CURRENT_SAVE_VERSION,
    savedAt: now,
    sectorSeed: system.sectorSeed ?? DEFAULT_SECTOR_SEED,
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
    captainName: sanitizeCaptainName(trading.captainName),
    customShipName: sanitizeShipCustomName(trading.customShipName),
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
    factionHostility: sanitizeFactionHostility(trading.factionHostility),
    bountyHeat: clampBountyHeat(trading.bountyHeat ?? 0),
    careerFlightSec: Math.max(
      0,
      Math.round((trading.careerFlightSec ?? SMUGGLING_BALANCE_CONFIG.scan.newPilotGraceSec) * 10) /
        10
    ),
    ...(trading.structureId ? { structureId: resolveStationStructureId({ structureId: trading.structureId }) } : {}),
    ...(trading.discoveredStructures && trading.discoveredStructures.length > 0
      ? { discoveredStructures: sanitizeDiscoveredStructures(trading.discoveredStructures) }
      : {}),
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

export function restoreSaveWithStatus(
  raw: unknown,
  sector: StarSystem[],
  options?: SaveMigrationOptions
): RestoreSaveResult {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { status: 'corrupt', reason: 'invalid_payload' };
  }

  const targetVersion = options?.targetVersion ?? CURRENT_SAVE_VERSION;
  const migrations = options?.migrations ?? SAVE_MIGRATIONS;
  const rawRecord = raw as Record<string, unknown>;
  const rawVersion = rawRecord.version;

  if (
    typeof rawVersion !== 'number' ||
    !Number.isFinite(rawVersion) ||
    !Number.isInteger(rawVersion) ||
    rawVersion < 1
  ) {
    return { status: 'corrupt', reason: 'invalid_version' };
  }

  if (rawVersion > targetVersion) {
    return {
      status: 'too_new',
      savedVersion: rawVersion,
      currentVersion: targetVersion,
    };
  }

  let working: Record<string, unknown> = { ...rawRecord };
  let currentVersion = rawVersion;
  while (currentVersion < targetVersion) {
    const migrate = migrations[currentVersion];
    if (typeof migrate !== 'function') {
      return { status: 'corrupt', reason: 'missing_migration' };
    }
    let nextObj: Record<string, unknown>;
    try {
      nextObj = migrate({ ...working });
    } catch {
      return { status: 'corrupt', reason: 'migration_failed' };
    }
    if (!nextObj || typeof nextObj !== 'object' || Array.isArray(nextObj)) {
      return { status: 'corrupt', reason: 'migration_failed' };
    }
    const nextVersion =
      typeof nextObj.version === 'number' &&
      Number.isFinite(nextObj.version) &&
      Number.isInteger(nextObj.version) &&
      nextObj.version > currentVersion
        ? nextObj.version
        : currentVersion + 1;
    working = { ...nextObj, version: nextVersion };
    currentVersion = nextVersion;
  }

  const data = working as Partial<SaveGameData>;
  if (typeof data.credits !== 'number' || !Number.isFinite(data.credits)) {
    return { status: 'corrupt', reason: 'invalid_payload' };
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

  const sectorSeed =
    typeof data.sectorSeed === 'number' &&
    Number.isFinite(data.sectorSeed) &&
    Number.isInteger(data.sectorSeed) &&
    data.sectorSeed > 0
      ? data.sectorSeed
      : (sector[0]?.sectorSeed ?? DEFAULT_SECTOR_SEED);

  const resolvedStructureId = resolveDockedStructureForSystem(
    system,
    typeof data.structureId === 'string'
      ? resolveStationStructureId({ structureId: data.structureId })
      : system.structureId
  );
  const sanitizedDiscoveredStructures = sanitizeDiscoveredStructures(
    data.discoveredStructures,
    sector
  );
  const discoveredStructures =
    resolvedStructureId === 'smuggler_hideout'
      ? markStructureDiscovered(sanitizedDiscoveredStructures, system.id, 'smuggler_hideout')
          .nextKeys
      : sanitizedDiscoveredStructures;

  return {
    status: 'ok',
    savedAt: typeof data.savedAt === 'number' ? data.savedAt : Date.now(),
    sectorSeed,
    system,
    ...(rawVersion < targetVersion ? { migratedFromVersion: rawVersion } : {}),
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
      captainName: sanitizeCaptainName(data.captainName),
      customShipName: sanitizeShipCustomName(data.customShipName),
      upgrades,
      systemId: system.id,
      systemName: system.name,
      economy: system.economy,
      techLevel: system.techLevel,
      faction: system.faction,
      stationArchetype: system.stationArchetype,
      structureId: resolvedStructureId,
      securityLevel: system.securityLevel,
      bountyHeat: clampBountyHeat(typeof data.bountyHeat === 'number' ? data.bountyHeat : 0),
      market: createStationMarket(system, 1),
      activeContracts,
      availableContracts,
      contractsSystemId,
      completedContractsCount,
      discoveredSystemIds,
      discoveredStructures,
      visitedMarkets,
      factionReputation: sanitizeFactionReputation(data.factionReputation),
      factionHostility: sanitizeFactionHostility(data.factionHostility),
      careerFlightSec:
        typeof data.careerFlightSec === 'number' && Number.isFinite(data.careerFlightSec)
          ? Math.max(0, Math.round(data.careerFlightSec * 10) / 10)
          : SMUGGLING_BALANCE_CONFIG.scan.newPilotGraceSec,
    },
  };
}

export function restoreTradingStateFromSave(
  raw: unknown,
  sector: StarSystem[],
  options?: SaveMigrationOptions
): { trading: TradingState; system: StarSystem; savedAt: number; sectorSeed: number } | null {
  const result = restoreSaveWithStatus(raw, sector, options);
  if (result.status === 'ok') {
    return {
      trading: result.trading,
      system: result.system,
      savedAt: result.savedAt,
      sectorSeed: result.sectorSeed,
    };
  }
  return null;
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
    storage.removeItem(LEGACY_SAVE_STORAGE_KEY);
    return payload;
  } catch {
    return null;
  }
}

export function loadGameResultFromStorage(
  sector: StarSystem[],
  storage: StorageLike | null = getDefaultStorage(),
  options?: SaveMigrationOptions
): LoadSaveResult {
  if (!storage) return { status: 'empty' };
  migrateLegacyStorageKey(storage, LEGACY_SAVE_STORAGE_KEY, SAVE_STORAGE_KEY);

  let raw: string | null = null;
  try {
    raw = storage.getItem(SAVE_STORAGE_KEY);
  } catch {
    return { status: 'empty' };
  }
  if (!raw) return { status: 'empty' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const backedUp = backupCorruptSave(storage, raw);
    return { status: 'corrupt', reason: 'invalid_json', backedUp };
  }

  const restored = restoreSaveWithStatus(parsed, sector, options);
  if (restored.status === 'ok') {
    return restored;
  }
  if (restored.status === 'too_new') {
    return restored;
  }

  const backedUp = backupCorruptSave(storage, raw);
  return {
    status: 'corrupt',
    reason: restored.reason,
    backedUp,
  };
}

export function readSavedSectorSeed(
  storage: StorageLike | null = getDefaultStorage()
): number | null {
  if (!storage) return null;
  migrateLegacyStorageKey(storage, LEGACY_SAVE_STORAGE_KEY, SAVE_STORAGE_KEY);

  let raw: string | null = null;
  try {
    raw = storage.getItem(SAVE_STORAGE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as Partial<SaveGameData> | null;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    if (
      typeof parsed.sectorSeed === 'number' &&
      Number.isFinite(parsed.sectorSeed) &&
      Number.isInteger(parsed.sectorSeed) &&
      parsed.sectorSeed > 0
    ) {
      return parsed.sectorSeed;
    }
    // Legacy save created prior to per-save sectorSeed support
    return DEFAULT_SECTOR_SEED;
  } catch {
    return null;
  }
}

export function loadGameFromStorage(
  sector: StarSystem[],
  storage: StorageLike | null = getDefaultStorage(),
  options?: SaveMigrationOptions
): { trading: TradingState; system: StarSystem; savedAt: number; sectorSeed: number } | null {
  const result = loadGameResultFromStorage(sector, storage, options);
  if (result.status === 'ok') {
    return {
      trading: result.trading,
      system: result.system,
      savedAt: result.savedAt,
      sectorSeed: result.sectorSeed,
    };
  }
  return null;
}

export function clearSavedGame(storage: StorageLike | null = getDefaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(SAVE_STORAGE_KEY);
    storage.removeItem(LEGACY_SAVE_STORAGE_KEY);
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
    visualQuality: isVisualQuality(data.visualQuality)
      ? data.visualQuality
      : DEFAULT_PILOT_SETTINGS.visualQuality,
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
    storage.removeItem(LEGACY_SETTINGS_STORAGE_KEY);
    return sanitized;
  } catch {
    return null;
  }
}

export function loadSettingsFromStorage(
  storage: StorageLike | null = getDefaultStorage()
): PilotSettings {
  if (!storage) return { ...DEFAULT_PILOT_SETTINGS };
  migrateLegacyStorageKey(storage, LEGACY_SETTINGS_STORAGE_KEY, SETTINGS_STORAGE_KEY);
  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PILOT_SETTINGS };
    return sanitizePilotSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_PILOT_SETTINGS };
  }
}
