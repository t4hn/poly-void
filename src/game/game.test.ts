import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyScrollThrottleStep,
  clampThrottle,
  stepThrottle,
  computePitchSign,
  evaluateDockingAlignment,
  evaluateProximityWarning,
  computeEngineAudioParams,
  evaluateMassLock,
  projectTargetIndicator,
  projectToRadarBlip,
  computeCollisionDamage,
  computeMouseSteerAxes,
  MASS_LOCK_CLEARANCE_M,
  MOUSE_DEADZONE_PX,
  MOUSE_MAX_RADIUS_PX,
  SCROLL_THROTTLE_STEP,
  THROTTLE_MIN,
  THROTTLE_MAX,
} from './flightMath';
import { computeSystemAsteroidStyle } from './AsteroidField';
import { AMBIENT_METEOR_POOL_SIZE } from './ParticleField';
import {
  BASE_CAMERA_FOV,
  DEBRIS_DAMAGE_TUNING,
  NEAR_DUST_TUNING,
  PLANET_VISUAL_QUALITY_CONFIGS,
  STAR_LAYER_PARALLAX,
  VISUAL_QUALITY_CONFIGS,
  computeHighSpeedCameraEffects,
  computeLandmarkCueOpacityAndScale,
  computeNearDustParams,
  computePlanetRotationRates,
  computePlanetTerminatorResponse,
  computeRingWobbleAndDrift,
  computeStarLayerOffset,
  computeSystemBackdropPalette,
  detectDefaultVisualQuality,
  evaluateDebrisContact,
} from './spaceDepth';
import {
  SYSTEM_ARRIVAL_MAX_RADIUS_M,
  SYSTEM_ARRIVAL_MAX_VERTICAL_M,
  SYSTEM_ARRIVAL_MIN_RADIUS_M,
  generateRandomHyperspaceArrival,
  generateSystemLayout,
  isArrivalPositionSafe,
} from './systemLayout';
import {
  DEFAULT_SECTOR_SEED,
  generateGalaxySector,
  rollRandomSectorSeed,
  canJumpToSystem,
  distanceLY,
  hasReachableNeighbor,
  findDistressRescueSystem,
  planMultiHopRoute,
  SECTOR_SYSTEM_COUNT,
  MAX_JUMP_RANGE_LY,
} from './galaxy';
import {
  STAR_CATALOG,
  computeBinaryCompanionPosition,
  computeStarRadii,
  computeStarSkyVoidHex,
  deriveStarProfile,
  formatStarTypeLabel,
} from './starCatalog';
import {
  DEFAULT_CAPTAIN_NAME,
  DEFAULT_SHIP_CUSTOM_NAME,
  MAX_IDENTITY_NAME_LENGTH,
  formatCommanderCallsign,
  parseSectorSeedInput,
  rollRandomCaptainName,
  rollRandomCareerIdentity,
  rollRandomShipName,
  sanitizeCaptainName,
  sanitizeShipCustomName,
} from './identity';
import {
  BASE_COMMODITIES,
  COMMODITY_CATEGORIES,
  SMUGGLING_BALANCE_CONFIG,
  createInitialTradingState,
  createStationMarket,
  createVisitedMarketRecord,
  buyCommodity,
  buyMaxCommodity,
  sellCommodity,
  refuelShip,
  repairHull,
  purchaseCargoExtension,
  purchasePulseLaserMk2,
  purchaseShieldBooster,
  purchaseFuelScoop,
  applyBountyHeatDecay,
  applyEmergencyDistressJump,
  applyHyperspaceHeatDecay,
  applyPatrolCrimePenalty,
  clampBountyHeat,
  collectSalvageOre,
  computePatrolScanFine,
  computeRouteLegalRisk,
  computeTradeMemoryAdvice,
  clearBountyHeatAtStation,
  getBountyHeatStatus,
  getCargoUsed,
  getCargoUpgradeCost,
  getCommodityLegality,
  getContrabandInCargo,
  getHideoutExchangeQuote,
  getInFlightPatrolContraband,
  getMaxBuyableQuantity,
  getSystemTradeHints,
  isBlackMarketExchangeCommodity,
  isFreeportStation,
  recordVisitedMarket,
  resolvePatrolScanAction,
  INITIAL_CREDITS,
  INITIAL_FUEL_LY,
  CARGO_UPGRADE_INCREMENT,
  PULSE_LASER_MK2_COST,
  SHIELD_BOOSTER_COST,
  FUEL_SCOOP_COST,
} from './trading';
import {
  CURRENT_SAVE_VERSION,
  DEFAULT_PILOT_SETTINGS,
  LEGACY_SAVE_STORAGE_KEY,
  LEGACY_SETTINGS_STORAGE_KEY,
  SAVE_BACKUP_STORAGE_KEY,
  SAVE_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
  saveGameToStorage,
  loadGameFromStorage,
  loadGameResultFromStorage,
  readSavedSectorSeed,
  restoreSaveWithStatus,
  serializeSaveState,
  clearSavedGame,
  saveSettingsToStorage,
  loadSettingsFromStorage,
  sanitizePilotSettings,
  type StorageLike,
} from './saveState';
import {
  deriveSystemSecurityLevel,
  getSecuritySpawnConfig,
  evaluateSecurityPirateSpawn,
  getCombatRankProgress,
  computeLeadInterceptPoint,
  computeGimbalAimDirection,
  computePostEncounterCooldownSec,
  PIRATE_COOLDOWN_MIN_SEC,
  PIRATE_COOLDOWN_MAX_SEC,
} from './combat';
import {
  SHIP_COMPUTER_LINES,
  ShipComputer,
  computeShipComputerVolume,
  evaluateShipDamageAlerts,
  type SpeechSynthLike,
  type SpeechUtteranceLike,
} from './ShipComputer';
import {
  MAX_ACTIVE_CONTRACTS,
  abandonContract,
  acceptContract,
  advanceBountyContractKill,
  advanceMiningContracts,
  advanceSurveyContracts,
  claimContractReward,
  computeEffectiveContractPayout,
  generateBulletinBoard,
  getActiveContracts,
  refreshBulletinBoardForDocking,
} from './contracts';
import {
  BLACK_HOLE_EVENT_HORIZON_M,
  BLACK_HOLE_PULL_RADIUS_M,
  assignSystemPhenomena,
  computeBlackHoleGravityPull,
  evaluateCometFractureHit,
  getVisibleSystemPhenomena,
  markSystemDiscovered,
} from './phenomena';
import {
  SHIP_CLASSES,
  computeShipCapacities,
  getShipClassSpec,
  getShipTradeInQuote,
  getShipsSoldAtSystem,
  isShipSoldAtSystem,
} from './ships';
import {
  awardPirateBounty,
  applyEscapePodEjection,
  getEffectiveFuelCostPerLy,
  getEffectiveOutfittingCost,
  getEffectiveRepairCostPerPoint,
  grantFactionReputation,
  purchaseShipClass,
} from './trading';
import {
  CANONICAL_FACTIONS,
  createInitialFactionHostility,
  getApproachCommsHail,
  getFactionStanding,
  getStationArchetypeLabel,
} from './factions';
import {
  computeSectorTerritoryLayout,
  DEFAULT_TERRITORY_BOUNDS,
} from './territoryMap';
import {
  DEFAULT_MAP_VIEWPORT,
  type LabelCandidate,
  MAP_MAX_ZOOM,
  MAP_MIN_ZOOM,
  clientToSvgWorld,
  computeFitRouteViewport,
  computeFocusViewportForSystem,
  filterAndRankSearchSystems,
  getMapViewBox,
  getZoomCompensatedScale,
  panMapByClientDelta,
  selectVisibleSystemLabels,
  toMapSvgX,
  toMapSvgY,
  zoomMapAtWorldPoint,
} from './mapViewport';
import {
  PATROL_DESTRUCTION_REP_PENALTY,
  PATROL_SCAN_TRIGGER_RANGE_M,
  buildPatrolVesselName,
  evaluateIllegalCanisterScoop,
  evaluatePatrolCanisterInterception,
  evaluatePatrolScanTrigger,
  evaluateSecurityPatrolSpawn,
  getFactionPatrolRoster,
  getPatrolScanTriggerProbability,
  getPatrolSpawnConfig,
  getPatrolWingOffset,
  isNewPilotProtected,
} from './patrols';
import {
  DEFAULT_STATION_STRUCTURE_ID,
  STATION_STRUCTURES,
  STRUCTURE_REGISTRY,
  getDockingActionPlan,
  getStationServices,
  getStationStructureSpec,
  hasStationService,
  isSecondaryStationStructure,
  resolveStationStructureId,
  structureHasBlackMarket,
  structureHasMarket,
  structureNeedsMarketSync,
  structureRefreshesContracts,
} from './stationServices';
import {
  HIDEOUT_CONFIG,
  getSmugglerHideoutDisplayName,
  getSystemHideoutPlacement,
  hasSmugglerHideout,
  isHideoutPositionSafe,
  isStructureDiscovered,
  makeDiscoveredStructureKey,
  markStructureDiscovered,
  parseDiscoveredStructureKey,
  sanitizeDiscoveredStructures,
} from './hideoutStructures';
import {
  OUTPOST_CONFIG,
  getCustomsOutpostDisplayName,
  getSystemOutpostPlacement,
  getSystemStructures,
  hasCustomsOutpost,
  isInsideCustomsZone,
  isOutpostPositionSafe,
  resolveDockedStructureForSystem,
} from './systemStructures';
import {
  buildBlackMarketExchangeView,
  buildContractsBoardView,
  buildMarketExchangeView,
  buildOutfittingView,
  buildRefuelRepairView,
  buildSecurityClearanceView,
  buildShipyardCardsView,
  buildStatusPanelView,
  deriveConcourseTabs,
} from './concourseView';
import type { FactionName, ServiceId, StationArchetype } from './types';
import {
  measureScanOutcomesForCargo,
  measureSmugglingBalance,
} from './smugglingMetrics';
import {
  COMMERCIAL_DESTRUCTION_REP_PENALTY,
  buildCommercialVesselIdentity,
  evaluateCommercialSpawn,
  formatCommercialBehaviorLabel,
  getCommercialRadarClassificationLabel,
  getCommercialRadarKind,
  getCommercialSpawnConfig,
  getFactionCommercialRoster,
  pickCommercialPoiDestination,
  selectCommercialPoiDestinations,
} from './commercial';
import {
  NEXUS_SECTIONS,
  selectNexusCargoManifest,
  selectNexusDatabase,
  selectNexusLiveAlert,
  selectNexusNavigationIntel,
  selectNexusOverview,
  selectNexusShipDetails,
} from './nexus';
import * as THREE from 'three';
import {
  STRUCTURE_BUILDERS,
  STRUCTURE_TYPE_ORDER,
  SystemStructureManager,
  buildStructureMassLockBodies,
  buildStructureRadarEntries,
  buildStructureWaypointEntries,
  planSystemStructures,
  selectNearestStructure,
  type StructureFactory,
  type StructureInstanceLike,
} from './SystemStructureManager';
import type { HudSnapshot, StationMeshVariant, TradingState } from './types';

test('throttle clamps cleanly between reverse limit and 100%', () => {
  assert.equal(clampThrottle(1.4), THROTTLE_MAX);
  assert.equal(clampThrottle(-0.8), THROTTLE_MIN);
  assert.equal(stepThrottle(0.5, 1, 1.0, 0.8), 1.0);
  assert.equal(stepThrottle(0.05, -1, 0.1, 0.8), 0);
});

test('pitch sign flips when invertPitch is toggled', () => {
  assert.equal(computePitchSign(false), -1);
  assert.equal(computePitchSign(true), 1);
});

test('docking alignment detects generous aligned corridor and bay capture vs unsafe speed', () => {
  const bayPos = { x: 0, y: 0, z: 0 };
  const bayOutwardNormal = { x: 0, y: 0, z: 1 };

  const aligned = evaluateDockingAlignment({
    shipPos: { x: 12, y: -6, z: 220 },
    shipForward: { x: 0, y: 0, z: -1 },
    shipSpeedMps: 50,
    bayPos,
    bayOutwardNormal,
  });
  assert.equal(aligned.isCorridorAligned, true);
  assert.equal(aligned.isOrientationAligned, true);
  assert.equal(aligned.isSpeedSafe, true);
  assert.equal(aligned.isReadyToDock, true);
  assert.equal(aligned.isInsideBay, false);

  const tooFast = evaluateDockingAlignment({
    shipPos: { x: 0, y: 0, z: 22 },
    shipForward: { x: 0, y: 0, z: -1 },
    shipSpeedMps: 140,
    bayPos,
    bayOutwardNormal,
  });
  assert.equal(tooFast.isInsideBay, true);
  assert.equal(tooFast.isSpeedSafe, false);
  assert.equal(tooFast.isReadyToDock, false);

  const captureReady = evaluateDockingAlignment({
    shipPos: { x: 4, y: 2, z: 28 },
    shipForward: { x: 0, y: 0, z: -1 },
    shipSpeedMps: 45,
    bayPos,
    bayOutwardNormal,
  });
  assert.equal(captureReady.isInsideBay, true);
  assert.equal(captureReady.isReadyToDock, true);
});

test('radar projects world offsets into ship-local coordinates with elevation stalk', () => {
  const blip = projectToRadarBlip({
    id: 'station',
    kind: 'station',
    worldOffset: { x: 100, y: 150, z: -200 },
    shipRight: { x: 1, y: 0, z: 0 },
    shipUp: { x: 0, y: 1, z: 0 },
    shipForward: { x: 0, y: 0, z: -1 },
    radarRange: 1000,
  });
  assert.ok(blip.rx > 0);
  assert.ok(blip.rz < 0);
  assert.ok(blip.ry > 0);
});

test('collision damage ignores gentle scrapes and scales with impact speed', () => {
  assert.equal(computeCollisionDamage(8), 0);
  assert.ok(computeCollisionDamage(90) > computeCollisionDamage(30));
});

test('galaxy generator produces 64 deterministic star systems with reachable neighbors & distress fallback', () => {
  const sectorA = generateGalaxySector(1984);
  const sectorB = generateGalaxySector(1984);
  assert.equal(sectorA.length, SECTOR_SYSTEM_COUNT);
  assert.ok(sectorA[0].name.length > 0);
  assert.deepEqual(sectorA[0], sectorB[0]);
  assert.deepEqual(sectorA[5], sectorB[5]);

  const reachable = sectorA.filter(
    (s) => canJumpToSystem(sectorA[0], s, MAX_JUMP_RANGE_LY).ok
  );
  assert.ok(reachable.length >= 4, 'Expected at least 4 reachable systems from starter hub');

  const firstJump = reachable[0];
  const lowFuel = canJumpToSystem(sectorA[0], firstJump, 0.5);
  assert.equal(lowFuel.ok, false);

  assert.equal(hasReachableNeighbor(sectorA[0], sectorA, 0.2), false);
  const rescue = findDistressRescueSystem(sectorA[0], sectorA);
  assert.ok(rescue !== null);
  assert.notEqual(rescue!.system.id, sectorA[0].id);
});

test('economy-reactive market pricing, Buy Max, Sell profit, Refuel, and Salvage work cleanly', () => {
  const sector = generateGalaxySector(1984);
  const agri = sector.find((s) => s.economy === 'Rich Agricultural')!;
  const ind = sector.find((s) => s.economy === 'Rich Industrial')!;

  const agriMarket = createStationMarket(agri, 1);
  const indMarket = createStationMarket(ind, 1);

  const agriFood = agriMarket.find((m) => m.id === 'food')!;
  const indFood = indMarket.find((m) => m.id === 'food')!;
  const agriComp = agriMarket.find((m) => m.id === 'computers')!;
  const indComp = indMarket.find((m) => m.id === 'computers')!;

  assert.ok(agriFood.price < indFood.price, 'Food should be cheaper in Agricultural world');
  assert.ok(indComp.price < agriComp.price, 'Computers should be cheaper in Industrial world');

  const initial = createInitialTradingState(agri);
  assert.equal(initial.credits, INITIAL_CREDITS);
  assert.equal(initial.fuel, INITIAL_FUEL_LY);
  assert.equal(getCargoUsed(initial.cargo), 0);

  const boughtMax = buyMaxCommodity(initial, 'food');
  assert.equal(boughtMax.ok, true);
  assert.ok(boughtMax.quantityBought >= 5);
  assert.equal(getCargoUsed(boughtMax.state.cargo), boughtMax.quantityBought);

  // Move market to Industrial prices and verify netProfit is positive
  const atInd = { ...boughtMax.state, market: indMarket };
  const sold = sellCommodity(atInd, 'food', boughtMax.quantityBought);
  assert.equal(sold.ok, true);
  assert.ok(sold.netProfit > 50, 'Selling Lave Food at Industrial world should yield profit');
  assert.equal(getCargoUsed(sold.state.cargo), 0);

  const lowFuelState = { ...initial, fuel: 2.5 };
  const refueled = refuelShip(lowFuelState);
  assert.equal(refueled.ok, true);
  assert.equal(refueled.state.fuel, 7.0);
  assert.ok(refueled.state.credits < initial.credits);

  const damaged = { ...initial, credits: 200, hull: 80 };
  const repaired = repairHull(damaged);
  assert.equal(repaired.ok, true);
  assert.equal(repaired.state.hull, 100);

  const salvaged = collectSalvageOre(initial, 'palladium', 2, 12);
  assert.equal(salvaged.addedUnits, 2);
  assert.equal(salvaged.state.cargo.minerals, 2);
});

test('shipyard outfitting upgrades, distress jump, and localStorage save/restore work cleanly', () => {
  const sector = generateGalaxySector(1984);
  let state = { ...createInitialTradingState(sector[0]), credits: 1200, fuel: 0.4 };

  const tierCost = getCargoUpgradeCost(0);
  const cargoUp = purchaseCargoExtension(state);
  assert.equal(cargoUp.ok, true);
  state = cargoUp.state;
  assert.equal(state.cargoCapacity, 20 + CARGO_UPGRADE_INCREMENT);
  assert.equal(state.upgrades.cargoBayTier, 1);
  assert.equal(state.credits, 1200 - tierCost);

  const laserUp = purchasePulseLaserMk2(state);
  assert.equal(laserUp.ok, true);
  state = laserUp.state;
  assert.equal(state.upgrades.pulseLaserMk2, true);
  assert.equal(state.credits, 1200 - tierCost - PULSE_LASER_MK2_COST);

  const shieldUp = purchaseShieldBooster(state);
  assert.equal(shieldUp.ok, true);
  state = shieldUp.state;
  assert.equal(state.upgrades.shieldBooster, true);
  assert.equal(state.maxHull, 150);
  assert.equal(state.hull, 150);
  assert.equal(state.credits, 1200 - tierCost - PULSE_LASER_MK2_COST - SHIELD_BOOSTER_COST);

  const scoopUp = purchaseFuelScoop(state);
  assert.equal(scoopUp.ok, true);
  state = scoopUp.state;
  assert.equal(state.upgrades.fuelScoop, true);
  assert.equal(
    state.credits,
    Math.round((1200 - tierCost - PULSE_LASER_MK2_COST - SHIELD_BOOSTER_COST - FUEL_SCOOP_COST) * 10) / 10
  );

  // Buy cargo & test distress rescue jump
  const bought = buyCommodity(state, 'food', 5);
  assert.equal(bought.ok, true);
  state = bought.state;

  const rescue = findDistressRescueSystem(sector[0], sector)!;
  const rescued = applyEmergencyDistressJump(state, rescue.system);
  state = rescued.state;
  assert.equal(state.systemId, rescue.system.id);
  assert.ok(state.fuel >= 2.0);

  // Save / Load / Clear persistence via in-memory mock StorageLike
  const mem = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
    removeItem: (k) => {
      mem.delete(k);
    },
  };

  state = { ...state, pirateKills: 7 };
  const saved = saveGameToStorage(state, rescue.system, mockStorage);
  assert.ok(saved !== null);
  const loaded = loadGameFromStorage(sector, mockStorage);
  assert.ok(loaded !== null);
  assert.equal(loaded!.system.id, rescue.system.id);
  assert.equal(loaded!.trading.credits, state.credits);
  assert.equal(loaded!.trading.cargo.food, 5);
  assert.equal(loaded!.trading.cargoCapacity, state.cargoCapacity);
  assert.equal(loaded!.trading.upgrades.pulseLaserMk2, true);
  assert.equal(loaded!.trading.upgrades.shieldBooster, true);
  assert.equal(loaded!.trading.upgrades.fuelScoop, true);
  assert.equal(loaded!.trading.maxHull, 150);
  assert.equal(loaded!.trading.pirateKills, 7);

  clearSavedGame(mockStorage);
  assert.equal(loadGameFromStorage(sector, mockStorage), null);
});

test('engine audio params scale pitch, filter, and volume with throttle and mute cleanly', () => {
  const idle = computeEngineAudioParams(0, true, false);
  const full = computeEngineAudioParams(1, true, false);
  const muted = computeEngineAudioParams(1, true, true);
  const paused = computeEngineAudioParams(1, false, false);

  assert.ok(full.oscFreqHz > idle.oscFreqHz);
  assert.ok(full.noiseFilterHz > idle.noiseFilterHz);
  assert.ok(full.gain > idle.gain);
  assert.ok(full.noiseGain > idle.noiseGain);
  assert.equal(muted.gain, 0);
  assert.equal(muted.noiseGain, 0);
  assert.equal(paused.gain, 0);
});

test('proximity warning flags close asteroids and unsafe docking bay approach speeds', () => {
  const safeDocking = evaluateDockingAlignment({
    shipPos: { x: 0, y: 0, z: 220 },
    shipForward: { x: 0, y: 0, z: -1 },
    shipSpeedMps: 50,
    bayPos: { x: 0, y: 0, z: 0 },
    bayOutwardNormal: { x: 0, y: 0, z: 1 },
  });
  const clear = evaluateProximityWarning({
    shipSpeedMps: 50,
    nearestAsteroidClearanceM: 180,
    nearestAsteroidClosingMps: 10,
    stationDistanceM: 400,
    stationCollisionRadiusM: 120,
    docking: safeDocking,
  });
  assert.equal(clear.active, false);

  const astWarn = evaluateProximityWarning({
    shipSpeedMps: 90,
    nearestAsteroidClearanceM: 32,
    nearestAsteroidClosingMps: 55,
    stationDistanceM: 700,
    stationCollisionRadiusM: 120,
    docking: safeDocking,
  });
  assert.equal(astWarn.active, true);
  assert.equal(astWarn.kind, 'asteroid');

  const fastBayDocking = evaluateDockingAlignment({
    shipPos: { x: 0, y: 0, z: 220 },
    shipForward: { x: 0, y: 0, z: -1 },
    shipSpeedMps: 165,
    bayPos: { x: 0, y: 0, z: 0 },
    bayOutwardNormal: { x: 0, y: 0, z: 1 },
  });
  const bayWarn = evaluateProximityWarning({
    shipSpeedMps: 165,
    nearestAsteroidClearanceM: 250,
    nearestAsteroidClosingMps: 0,
    stationDistanceM: 220,
    stationCollisionRadiusM: 120,
    docking: fastBayDocking,
  });
  assert.equal(bayWarn.active, true);
  assert.equal(bayWarn.kind, 'station-speed');
});

test('per-system asteroid style produces distinct tints and sizes across economies', () => {
  const agriRock = computeSystemAsteroidStyle(0, 'Rich Agricultural', 3, 0x5c6473);
  const miningRock = computeSystemAsteroidStyle(5, 'Mining', 3, 0x5c6473);
  assert.notEqual(agriRock.baseColorHex, miningRock.baseColorHex);
  assert.ok(miningRock.collisionRadius >= miningRock.radius);
});

test('procedural system layouts generate 1-3 planets, ~25km arrival distance, orbital station, and separated asteroid belts', () => {
  const sector = generateGalaxySector(1984);
  for (const sys of sector) {
    const layout = generateSystemLayout(sys);
    assert.ok(layout.planets.length >= 1 && layout.planets.length <= 3);

    const primary = layout.planets[0];
    assert.equal(primary.isPrimary, true);
    if (sys.economy === 'Rich Agricultural' || sys.economy === 'High-Tech') {
      assert.equal(primary.archetype, 'terrestrial');
      assert.equal(primary.hasMoon, true);
    }

    const arrivalToPlanet = Math.hypot(
      layout.arrivalPosition.x - primary.position.x,
      layout.arrivalPosition.y - primary.position.y,
      layout.arrivalPosition.z - primary.position.z
    );
    assert.ok(
      Math.abs(arrivalToPlanet - 25000) < 600,
      `Expected ~25km arrival distance, got ${arrivalToPlanet}`
    );

    const stationAltitude = Math.hypot(
      layout.stationPosition.x - primary.position.x,
      layout.stationPosition.y - primary.position.y,
      layout.stationPosition.z - primary.position.z
    ) - primary.radius;
    assert.ok(stationAltitude >= 1200 && stationAltitude <= 2400);

    const beaconDist = Math.hypot(
      layout.navBeaconPosition.x - layout.stationPosition.x,
      layout.navBeaconPosition.y - layout.stationPosition.y,
      layout.navBeaconPosition.z - layout.stationPosition.z
    );
    assert.ok(beaconDist >= 400 && beaconDist <= 800);

    // Arrival point must not be inside any mass-lock or asteroid belt
    assert.ok(layout.asteroidClusters.length >= 1);
    for (const cluster of layout.asteroidClusters) {
      const distFromArrival = Math.hypot(
        layout.arrivalPosition.x - cluster.position.x,
        layout.arrivalPosition.y - cluster.position.y,
        layout.arrivalPosition.z - cluster.position.z
      );
      assert.ok(distFromArrival > 8000, `Cluster too close to arrival: ${distFromArrival}`);
    }
  }
});

test('Mass-Lock safety engages within 3km of planets, stations, sun, and asteroid fields', () => {
  const bodies = [
    {
      id: 'station',
      name: 'Lave Orbital',
      kind: 'station' as const,
      position: { x: 0, y: 0, z: -20000 },
      surfaceRadius: 150,
    },
    {
      id: 'planet-0',
      name: 'Lave Prime',
      kind: 'planet' as const,
      position: { x: 0, y: 0, z: -23500 },
      surfaceRadius: 2100,
    },
  ];

  const openSpace = evaluateMassLock({ x: 0, y: 0, z: 0 }, bodies);
  assert.equal(openSpace.locked, false);

  const nearStation = evaluateMassLock({ x: 0, y: 0, z: -20000 + MASS_LOCK_CLEARANCE_M }, bodies);
  assert.equal(nearStation.locked, true);
  assert.equal(nearStation.blockingBodyName, 'Lave Orbital');

  const nearPlanet = evaluateMassLock({ x: 0, y: 0, z: -23500 - 2100 - 2500 }, bodies);
  assert.equal(nearPlanet.locked, true);
  assert.equal(nearPlanet.blockingBodyName, 'Lave Prime');
});

test('off-screen target indicator computes viewport perimeter arrow and angle even when behind ship', () => {
  const right = { x: 1, y: 0, z: 0 };
  const up = { x: 0, y: 1, z: 0 };
  const forward = { x: 0, y: 0, z: -1 };

  const ahead = projectTargetIndicator({
    worldOffset: { x: 0, y: 0, z: -10000 },
    shipRight: right,
    shipUp: up,
    shipForward: forward,
    ndcX: 0,
    ndcY: 0,
    ndcZ: 0.5,
  });
  assert.equal(ahead.onScreen, true);

  const farRight = projectTargetIndicator({
    worldOffset: { x: 5000, y: 0, z: 0 },
    shipRight: right,
    shipUp: up,
    shipForward: forward,
    ndcX: 3.5,
    ndcY: 0,
    ndcZ: 0.9,
  });
  assert.equal(farRight.onScreen, false);
  assert.ok(farRight.edgeX >= 74 && farRight.edgeX <= 78);
  assert.ok(Math.abs(farRight.edgeAngleDeg - 90) < 1);

  const behind = projectTargetIndicator({
    worldOffset: { x: 0, y: -100, z: 5000 },
    shipRight: right,
    shipUp: up,
    shipForward: forward,
    ndcX: 0,
    ndcY: 0,
    ndcZ: 1.5,
  });
  assert.equal(behind.onScreen, false);
  assert.ok(behind.edgeY >= 74 && behind.edgeY <= 80);
});

test('cruise drive intensifies engine audio pitch and filter cutoff', () => {
  const normal = computeEngineAudioParams(1, true, false, 0);
  const cruise = computeEngineAudioParams(1, true, false, 1);
  assert.ok(cruise.oscFreqHz > normal.oscFreqHz + 40);
  assert.ok(cruise.noiseFilterHz > normal.noiseFilterHz + 300);
  assert.ok(cruise.gain > normal.gain);
});

test('system security ratings and pirate spawn evaluation are strictly security-based with 0% in High Security', () => {
  assert.equal(deriveSystemSecurityLevel('High-Tech', 10), 'High Security');
  assert.equal(deriveSystemSecurityLevel('Rich Industrial', 9), 'High Security');
  assert.equal(deriveSystemSecurityLevel('Rich Agricultural', 7), 'Medium Security');
  assert.equal(deriveSystemSecurityLevel('Mining', 5), 'Anarchy');
  assert.equal(deriveSystemSecurityLevel('Poor Industrial', 4), 'Anarchy');

  const highCfg = getSecuritySpawnConfig('High Security');
  assert.equal(highCfg.spawnProbabilityPerCheck, 0);
  assert.equal(highCfg.maxActivePirates, 0);

  // Even with randomRoll=0 and cruising in open space, High Security never spawns pirates
  assert.equal(
    evaluateSecurityPirateSpawn({
      securityLevel: 'High Security',
      activePirateCount: 0,
      stationDistanceMeters: 15000,
      isCruising: true,
      randomRoll: 0,
    }),
    false
  );

  // Station safe zone (< 2.6 km) prevents spawns even in Anarchy
  assert.equal(
    evaluateSecurityPirateSpawn({
      securityLevel: 'Anarchy',
      activePirateCount: 0,
      stationDistanceMeters: 1800,
      isCruising: false,
      randomRoll: 0,
    }),
    false
  );

  // Anarchy has much higher spawn rate than Medium Security in open space
  assert.equal(
    evaluateSecurityPirateSpawn({
      securityLevel: 'Medium Security',
      activePirateCount: 0,
      stationDistanceMeters: 8000,
      isCruising: false,
      randomRoll: 0.45,
    }),
    false
  );
  assert.equal(
    evaluateSecurityPirateSpawn({
      securityLevel: 'Anarchy',
      activePirateCount: 0,
      stationDistanceMeters: 8000,
      isCruising: false,
      randomRoll: 0.45,
    }),
    true
  );
});

test('combat rank ladder, pirate bounties, cargo pod salvage, lead intercept, and Escape Pod ejection work cleanly', () => {
  assert.equal(getCombatRankProgress(0).rank, 'Harmless');
  assert.equal(getCombatRankProgress(1).rank, 'Mostly Harmless');
  assert.equal(getCombatRankProgress(3).rank, 'Poor');
  assert.equal(getCombatRankProgress(16).rank, 'Competent');
  assert.equal(getCombatRankProgress(50).rank, 'ELITE');
  assert.equal(getCombatRankProgress(50).progressPct, 100);

  const sector = generateGalaxySector(1984);
  let state = createInitialTradingState(sector[0]);
  const b1 = awardPirateBounty(state, 95);
  state = b1.state;
  assert.equal(state.credits, INITIAL_CREDITS + 95);
  assert.equal(state.pirateKills, 1);
  assert.equal(b1.promoted, true);
  assert.equal(b1.newRank, 'Mostly Harmless');

  // Scoop pirate luxury goods pod into cargo hold
  const loot = collectSalvageOre(state, 'luxury_goods', 2, 0);
  state = loot.state;
  assert.equal(loot.addedUnits, 2);
  assert.equal(state.cargo.luxury_goods, 2);

  // Upgrade ship then test Escape Pod ejection preserves upgrades, credits, and kills while losing unsold cargo
  const up = purchasePulseLaserMk2({ ...state, credits: 500, hull: 12 });
  assert.equal(up.ok, true);
  const ejected = applyEscapePodEjection(up.state);
  assert.equal(ejected.lostCargoTons, 2);
  assert.equal(getCargoUsed(ejected.state.cargo), 0);
  assert.equal(ejected.state.hull, ejected.state.maxHull);
  assert.equal(ejected.state.credits, up.state.credits);
  assert.equal(ejected.state.pirateKills, 1);
  assert.equal(ejected.state.upgrades.pulseLaserMk2, true);

  // Lead intercept projects target forward along velocity
  const lead = computeLeadInterceptPoint({
    shooterPos: { x: 0, y: 0, z: 0 },
    targetPos: { x: 0, y: 0, z: -720 },
    targetVel: { x: 100, y: 0, z: 0 },
    projectileSpeedMps: 720,
  });
  assert.ok(Math.abs(lead.x - 100) < 0.01);
  assert.equal(lead.z, -720);
});

test('virtual joystick mouse steering deadzone, proportionality, and directional signs', () => {
  // Inside deadzone produces zero pitch/yaw
  const center = computeMouseSteerAxes(10, -12);
  assert.equal(center.inDeadzone, true);
  assert.equal(center.pitch, 0);
  assert.equal(center.yaw, 0);

  // Cursor straight UP (offsetY < 0) -> positive pitch (nose up toward cursor)
  const midSpan = MOUSE_DEADZONE_PX + (MOUSE_MAX_RADIUS_PX - MOUSE_DEADZONE_PX) * 0.5;
  const up = computeMouseSteerAxes(0, -midSpan);
  assert.equal(up.inDeadzone, false);
  assert.ok(Math.abs(up.pitch - 0.5) < 0.01);
  assert.ok(Math.abs(up.yaw) < 0.001);

  // Cursor far RIGHT (offsetX > 0) -> negative yaw (nose right toward cursor), clamped to 1
  const right = computeMouseSteerAxes(MOUSE_MAX_RADIUS_PX * 2, 0);
  assert.equal(right.inDeadzone, false);
  assert.ok(Math.abs(right.yaw - -1) < 0.001);
  assert.ok(Math.abs(right.pitch) < 0.001);

  // Cursor LEFT (offsetX < 0) -> positive yaw (nose left toward cursor)
  const left = computeMouseSteerAxes(-midSpan, 0);
  assert.ok(Math.abs(left.yaw - 0.5) < 0.01);
});

test('gimbal assist tracks lead target within 5-degree cone and ignores targets outside cone', () => {
  // ~3 degrees off forward (-Z)
  const angle3Rad = (3 * Math.PI) / 180;
  const within = computeGimbalAimDirection({
    shooterPos: { x: 0, y: 0, z: 0 },
    shooterForward: { x: 0, y: 0, z: -1 },
    leadTargetPos: {
      x: Math.sin(angle3Rad) * 500,
      y: 0,
      z: -Math.cos(angle3Rad) * 500,
    },
  });
  assert.equal(within.gimbalActive, true);
  assert.ok(within.direction.x > 0.04);

  // ~10 degrees off forward (-Z) -> outside 5-degree cone
  const angle10Rad = (10 * Math.PI) / 180;
  const outside = computeGimbalAimDirection({
    shooterPos: { x: 0, y: 0, z: 0 },
    shooterForward: { x: 0, y: 0, z: -1 },
    leadTargetPos: {
      x: Math.sin(angle10Rad) * 500,
      y: 0,
      z: -Math.cos(angle10Rad) * 500,
    },
  });
  assert.equal(outside.gimbalActive, false);
  assert.equal(outside.direction.x, 0);
  assert.equal(outside.direction.z, -1);
});

test('pirate spawn cooldown enforces 45-60s breather and caps group sizes fairly', () => {
  assert.equal(computePostEncounterCooldownSec(0), PIRATE_COOLDOWN_MIN_SEC);
  assert.equal(computePostEncounterCooldownSec(1), PIRATE_COOLDOWN_MAX_SEC);
  const mid = computePostEncounterCooldownSec(0.5);
  assert.ok(mid >= 45 && mid <= 60);

  // Even in Anarchy with randomRoll=0, active cooldown blocks spawns
  assert.equal(
    evaluateSecurityPirateSpawn({
      securityLevel: 'Anarchy',
      activePirateCount: 0,
      stationDistanceMeters: 10000,
      isCruising: true,
      randomRoll: 0,
      spawnCooldownRemainingSec: 32,
    }),
    false
  );

  // Medium Security caps at 1 active pirate; Anarchy caps at 2
  assert.equal(getSecuritySpawnConfig('Medium Security').maxActivePirates, 1);
  assert.equal(getSecuritySpawnConfig('Anarchy').maxActivePirates, 2);
  assert.equal(
    evaluateSecurityPirateSpawn({
      securityLevel: 'Medium Security',
      activePirateCount: 1,
      stationDistanceMeters: 10000,
      isCruising: false,
      randomRoll: 0,
      spawnCooldownRemainingSec: 0,
    }),
    false
  );
  assert.equal(
    evaluateSecurityPirateSpawn({
      securityLevel: 'Anarchy',
      activePirateCount: 2,
      stationDistanceMeters: 10000,
      isCruising: false,
      randomRoll: 0,
      spawnCooldownRemainingSec: 0,
    }),
    false
  );
});

test('scroll wheel throttle steps cleanly, snaps at zero, and clamps between reverse and 100%', () => {
  // Scroll up (negative deltaY) increments throttle by SCROLL_THROTTLE_STEP (5%)
  assert.equal(applyScrollThrottleStep(0.2, -120), 0.2 + SCROLL_THROTTLE_STEP);
  assert.equal(applyScrollThrottleStep(0.98, -120), THROTTLE_MAX);

  // Scroll down (positive deltaY) decrements throttle and snaps cleanly to 0 before reverse
  assert.equal(applyScrollThrottleStep(0.03, 120), 0);
  assert.equal(applyScrollThrottleStep(0, 120), -SCROLL_THROTTLE_STEP);
  assert.equal(applyScrollThrottleStep(-0.33, 120), THROTTLE_MIN);
  assert.equal(applyScrollThrottleStep(-0.02, -120), 0);

  // Zero or non-finite deltaY leaves throttle unchanged
  assert.equal(applyScrollThrottleStep(0.4, 0), 0.4);
});

test('pilot settings save, load, and sanitize defaults across localStorage restarts', () => {
  const mem = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
    removeItem: (k) => {
      mem.delete(k);
    },
  };

  assert.deepEqual(loadSettingsFromStorage(mockStorage), DEFAULT_PILOT_SETTINGS);

  const custom = {
    muted: true,
    volume: 0.4,
    voiceEnabled: false,
    mouseSteerEnabled: false,
    invertPitch: true,
    cameraMode: 'chase' as const,
    hudTheme: 'amber' as const,
    visualQuality: 'medium' as const,
  };
  saveSettingsToStorage(custom, mockStorage);
  assert.deepEqual(loadSettingsFromStorage(mockStorage), custom);

  const sanitized = sanitizePilotSettings({
    muted: 'bad',
    volume: 1.9,
    voiceEnabled: 'bad',
    mouseSteerEnabled: false,
    invertPitch: true,
    cameraMode: 'invalid',
    hudTheme: 'unknown_theme',
    visualQuality: 'ultra_invalid',
  });
  assert.deepEqual(sanitized, {
    muted: DEFAULT_PILOT_SETTINGS.muted,
    volume: 1,
    voiceEnabled: DEFAULT_PILOT_SETTINGS.voiceEnabled,
    mouseSteerEnabled: false,
    invertPitch: true,
    cameraMode: 'cockpit',
    hudTheme: 'cobalt',
    visualQuality: 'high',
  });
});

test('ShipComputer speaks sci-fi cadence, cancels overlaps, and respects voiceEnabled/mute/volume', () => {
  const spoken: SpeechUtteranceLike[] = [];
  let cancelCount = 0;
  const fakeSynth: SpeechSynthLike = {
    cancel: () => {
      cancelCount++;
    },
    speak: (u) => {
      spoken.push(u);
    },
    getVoices: () => [],
  };

  const computer = new ShipComputer({
    synth: fakeSynth,
    createUtterance: (text) => ({
      text,
      pitch: 1,
      rate: 1,
      volume: 1,
      lang: 'en-US',
    }),
  });

  assert.equal(computeShipComputerVolume(true, false, 0.8), 0.8);
  assert.equal(computeShipComputerVolume(false, false, 0.8), 0);
  assert.equal(computeShipComputerVolume(true, true, 0.8), 0);

  computer.setAudioState(false, 0.65);
  assert.equal(computer.speak(SHIP_COMPUTER_LINES.supercruiseEngaged, 1000), true);
  assert.equal(cancelCount, 1);
  assert.equal(spoken.length, 1);
  assert.equal(spoken[0].text, 'Supercruise engaged');
  assert.ok(spoken[0].pitch < 0.9);
  assert.ok(spoken[0].rate > 1.0);
  assert.equal(spoken[0].volume, 0.65);

  // Rapid duplicate within 900ms is suppressed, distinct line cancels and speaks immediately
  assert.equal(computer.speak(SHIP_COMPUTER_LINES.supercruiseEngaged, 1200), false);
  assert.equal(computer.speak(SHIP_COMPUTER_LINES.targetDestroyed, 1250), true);
  assert.equal(cancelCount, 2);
  assert.equal(spoken.length, 2);

  // Muting or disabling Ship AI Voice cancels speech and blocks further lines
  computer.setAudioState(true, 0.65);
  assert.equal(cancelCount, 3);
  assert.equal(computer.speak(SHIP_COMPUTER_LINES.dockingComplete, 3000), false);

  computer.setAudioState(false, 0.65);
  computer.setEnabled(false);
  assert.equal(cancelCount, 4);
  assert.equal(computer.speak(SHIP_COMPUTER_LINES.dockingComplete, 4000), false);
});

test('evaluateShipDamageAlerts triggers Shields offline and Hull integrity critical without spam', () => {
  const shieldDrop = evaluateShipDamageAlerts({
    prevShield: 25,
    nextShield: 0,
    nextHull: 90,
    maxHull: 100,
    hullCriticalAlreadyAnnounced: false,
  });
  assert.equal(shieldDrop.shieldsJustOffline, true);
  assert.equal(shieldDrop.hullJustCritical, false);
  assert.equal(shieldDrop.spokenAlert, SHIP_COMPUTER_LINES.shieldsOffline);

  const hullCrit = evaluateShipDamageAlerts({
    prevShield: 0,
    nextShield: 0,
    nextHull: 22,
    maxHull: 100,
    hullCriticalAlreadyAnnounced: false,
  });
  assert.equal(hullCrit.hullJustCritical, true);
  assert.equal(hullCrit.nextHullCriticalAnnounced, true);
  assert.equal(hullCrit.spokenAlert, SHIP_COMPUTER_LINES.hullCritical);

  // Subsequent hull hit while still critical does not re-announce
  const repeatCrit = evaluateShipDamageAlerts({
    prevShield: 0,
    nextShield: 0,
    nextHull: 15,
    maxHull: 100,
    hullCriticalAlreadyAnnounced: hullCrit.nextHullCriticalAnnounced,
  });
  assert.equal(repeatCrit.hullJustCritical, false);
  assert.equal(repeatCrit.spokenAlert, null);

  // Repairing above 35% resets critical latch
  const repaired = evaluateShipDamageAlerts({
    prevShield: 100,
    nextShield: 100,
    nextHull: 100,
    maxHull: 100,
    hullCriticalAlreadyAnnounced: true,
  });
  assert.equal(repaired.nextHullCriticalAnnounced, false);
});

test('getSystemTradeHints surfaces best exports, high demand, and cargo profit/loss vs avgCostBasis', () => {
  const sector = generateGalaxySector(482910);
  const lave = sector.find((s) => s.economy === 'Rich Agricultural')!;
  const leesti = sector.find((s) => s.economy === 'Rich Industrial')!;

  const laveHints = getSystemTradeHints(lave);
  assert.deepEqual(
    laveHints.bestExports.slice(0, 2).map((e) => e.id),
    ['food', 'textiles']
  );
  assert.deepEqual(
    laveHints.highDemand.map((d) => d.id),
    ['computers', 'machinery', 'luxury_goods']
  );
  assert.equal(laveHints.cargoQuotes.length, 0);

  const leestiHintsEmpty = getSystemTradeHints(leesti);
  assert.deepEqual(
    leestiHintsEmpty.bestExports.map((e) => e.id),
    ['machinery', 'alloys', 'computers']
  );
  assert.equal(leestiHintsEmpty.highDemand[0].id, 'food');

  // Buy Food at Lave and salvage Minerals -> inspect Leesti (profit on Food) and Lave (loss/even)
  const initial = createInitialTradingState(lave);
  const boughtFood = buyCommodity(initial, 'food', 8).state;
  const withSalvage = collectSalvageOre(boughtFood, 'palladium', 2, 0).state;

  const leestiWithCargo = getSystemTradeHints(leesti, withSalvage.cargo, withSalvage.avgCostBasis);
  assert.equal(leestiWithCargo.cargoQuotes.length, 2);
  const foodAtLeesti = leestiWithCargo.cargoQuotes.find((q) => q.id === 'food')!;
  assert.equal(foodAtLeesti.verdict, 'profit');
  assert.ok(foodAtLeesti.deltaPerUnit > 8);
  assert.ok(foodAtLeesti.totalDelta > 64);

  const mineralsAtLeesti = leestiWithCargo.cargoQuotes.find((q) => q.id === 'minerals')!;
  assert.equal(mineralsAtLeesti.verdict, 'salvage');
  assert.ok(mineralsAtLeesti.totalDelta > 0);

  // Overpaid Computers compared to High-Tech price -> shows loss at High-Tech system
  const highTech = sector.find((s) => s.economy === 'High-Tech')!;
  const overpricedHints = getSystemTradeHints(highTech, { computers: 3 }, { computers: 130 });
  assert.equal(overpricedHints.cargoQuotes[0].verdict, 'loss');
  assert.ok(overpricedHints.cargoQuotes[0].deltaPerUnit < -50);
});

test('Station Bulletin Board generates haulage, bounty, and mining contracts with full completion & save persistence', () => {
  const sector = generateGalaxySector(1984);
  const lave = sector[0];
  let state = refreshBulletinBoardForDocking(createInitialTradingState(lave), lave, sector, 1);

  const board = state.availableContracts ?? [];
  assert.ok(board.length >= 3);
  const haul = board.find((c) => c.type === 'haulage')!;
  const bounty = board.find((c) => c.type === 'bounty')!;
  const mining = board.find((c) => c.type === 'mining')!;
  assert.ok(haul && haul.distanceLY <= MAX_JUMP_RANGE_LY);
  assert.ok(bounty && bounty.bountyTargetName);
  assert.ok(mining && mining.targetSystemId === lave.id);

  // Accept 3 contracts (up to MAX_ACTIVE_CONTRACTS), 4th fails
  state = acceptContract(state, haul.id).state;
  state = acceptContract(state, bounty.id).state;
  state = acceptContract(state, mining.id).state;
  assert.equal(getActiveContracts(state).length, MAX_ACTIVE_CONTRACTS);

  const extra = generateBulletinBoard(lave, sector, 2, 20)[0];
  state = { ...state, availableContracts: [extra] };
  const overLimit = acceptContract(state, extra.id);
  assert.equal(overLimit.ok, false);

  // Mining assay progression -> claim at station
  for (let i = 0; i < mining.targetCount; i++) {
    state = advanceMiningContracts(state, lave.id, 1).state;
  }
  const readyMining = getActiveContracts(state).find((c) => c.id === mining.id)!;
  assert.equal(readyMining.status, 'ready');
  const creditsBeforeMining = state.credits;
  const claimedMining = claimContractReward(state, mining.id);
  assert.equal(claimedMining.ok, true);
  state = claimedMining.state;
  assert.equal(state.credits, Math.round((creditsBeforeMining + mining.rewardCredits) * 10) / 10);
  assert.equal(state.completedContractsCount, 1);

  // Bounty contract kill progression -> automatic payout on final kill
  const creditsBeforeBounty = state.credits;
  for (let k = 0; k < bounty.targetCount; k++) {
    const bRes = advanceBountyContractKill(state, bounty.id);
    state = bRes.state;
    if (k === bounty.targetCount - 1) {
      assert.ok(bRes.completedContract !== null);
    }
  }
  assert.equal(state.credits, Math.round((creditsBeforeBounty + bounty.rewardCredits) * 10) / 10);
  assert.equal(state.completedContractsCount, 2);

  // Haulage contract: cannot claim at origin; deliver at destination system
  const cannotClaimOrigin = claimContractReward(state, haul.id);
  assert.equal(cannotClaimOrigin.ok, false);

  const destSys = sector.find((s) => s.id === haul.targetSystemId)!;
  state = {
    ...state,
    systemId: destSys.id,
    systemName: destSys.name,
    cargo: { [haul.commodityId!]: haul.targetCount + 2 },
  };
  const claimedHaul = claimContractReward(state, haul.id);
  assert.equal(claimedHaul.ok, true);
  state = claimedHaul.state;
  assert.equal(state.cargo[haul.commodityId!], 2);
  assert.equal(state.completedContractsCount, 3);

  // Re-accept one contract & test save/load + abandon
  const freshBoard = generateBulletinBoard(destSys, sector, 3, 20);
  state = { ...state, availableContracts: freshBoard };
  state = acceptContract(state, freshBoard[0].id).state;

  const mem = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
    removeItem: (k) => {
      mem.delete(k);
    },
  };
  saveGameToStorage(state, destSys, mockStorage);
  const loaded = loadGameFromStorage(sector, mockStorage)!;
  assert.equal(loaded.trading.activeContracts?.length, 1);
  assert.equal(loaded.trading.completedContractsCount, 3);

  const abandoned = abandonContract(loaded.trading, freshBoard[0].id);
  assert.equal(abandoned.ok, true);
  assert.equal(getActiveContracts(abandoned.state).length, 0);
});

test('exotic stellar classes and anomalies match configured sector counts with starter system safe and all 5 oddity types', () => {
  const sector = generateGalaxySector(482910);
  assert.equal(sector[0].stellarClass, 'standard');
  assert.equal(sector[0].anomalyType, null);

  const blackHoles = sector.filter((s) => s.stellarClass === 'black_hole');
  const pulsars = sector.filter((s) => s.stellarClass === 'pulsar');
  const comets = sector.filter((s) => s.anomalyType === 'comet');
  const nebulae = sector.filter((s) => s.anomalyType === 'nebula');
  const derelicts = sector.filter((s) => s.anomalyType === 'derelict');

  assert.equal(blackHoles.length, 4);
  assert.equal(pulsars.length, 3);
  assert.equal(comets.length, 10);
  assert.equal(nebulae.length, 18);
  assert.equal(derelicts.length, 10);

  // Exotic locations shift between different sector seeds
  const otherSector = generateGalaxySector(739104);
  const bhIndicesA = blackHoles.map((s) => s.index).sort((a, b) => a - b);
  const bhIndicesB = otherSector
    .filter((s) => s.stellarClass === 'black_hole')
    .map((s) => s.index)
    .sort((a, b) => a - b);
  assert.notDeepEqual(bhIndicesA, bhIndicesB);

  const checkDirect = assignSystemPhenomena(0, 'Rich Agricultural', 482910);
  assert.equal(checkDirect.stellarClass, 'standard');
  assert.equal(checkDirect.anomalyType, null);
});

test('black hole gravity pull only activates inside pull radius in black_hole systems and flags event horizon', () => {
  const origin = { x: 0, y: 0, z: 0 };

  const stdPull = computeBlackHoleGravityPull({
    shipPos: { x: 3000, y: 0, z: 0 },
    singularityPos: origin,
    stellarClass: 'standard',
    dt: 0.016,
  });
  assert.equal(stdPull.active, false);

  const farPull = computeBlackHoleGravityPull({
    shipPos: { x: BLACK_HOLE_PULL_RADIUS_M + 400, y: 0, z: 0 },
    singularityPos: origin,
    stellarClass: 'black_hole',
    dt: 0.016,
  });
  assert.equal(farPull.active, false);

  const midPull = computeBlackHoleGravityPull({
    shipPos: { x: 3800, y: 0, z: 0 },
    singularityPos: origin,
    stellarClass: 'black_hole',
    dt: 0.1,
  });
  assert.equal(midPull.active, true);
  assert.equal(midPull.insideEventHorizon, false);
  assert.ok(midPull.deltaVel.x < 0, 'Gravity pull must draw ship toward singularity');
  assert.ok(midPull.pullStrengthPct > 0.08);

  const horizonPull = computeBlackHoleGravityPull({
    shipPos: { x: BLACK_HOLE_EVENT_HORIZON_M - 50, y: 0, z: 0 },
    singularityPos: origin,
    stellarClass: 'black_hole',
    dt: 0.05,
  });
  assert.equal(horizonPull.active, true);
  assert.equal(horizonPull.insideEventHorizon, true);
});

test('comet laser fracturing spawns high-value cryo-ore canisters at thresholds and shatters at 0 HP', () => {
  let hp = 240;
  let milestone = 0;

  // Grazing shot stays above 70%
  const r1 = evaluateCometFractureHit({
    hp,
    maxHp: 240,
    damage: 40,
    milestoneIndex: milestone,
    systemSeed: 6,
  });
  assert.equal(r1.spawnCanister, false);
  assert.equal(r1.shattered, false);
  hp = r1.nextHp;
  milestone = r1.nextMilestoneIndex;

  // Cross 70% threshold
  const r2 = evaluateCometFractureHit({
    hp,
    maxHp: 240,
    damage: 40,
    milestoneIndex: milestone,
    systemSeed: 6,
  });
  assert.equal(r2.spawnCanister, true);
  assert.equal(r2.nextMilestoneIndex, 1);
  hp = r2.nextHp;
  milestone = r2.nextMilestoneIndex;

  // Cross 35% threshold
  const r3 = evaluateCometFractureHit({
    hp,
    maxHp: 240,
    damage: 85,
    milestoneIndex: milestone,
    systemSeed: 6,
  });
  assert.equal(r3.spawnCanister, true);
  assert.equal(r3.nextMilestoneIndex, 2);
  hp = r3.nextHp;
  milestone = r3.nextMilestoneIndex;

  // Shatter at 0 HP
  const r4 = evaluateCometFractureHit({
    hp,
    maxHp: 240,
    damage: 100,
    milestoneIndex: milestone,
    systemSeed: 6,
  });
  assert.equal(r4.shattered, true);
  assert.equal(r4.spawnCanister, true);
  assert.equal(r4.nextHp, 0);
  assert.ok(['platinum', 'luxury_goods', 'palladium'].includes(r4.commodityId));
});

test('phenomena remain uncharted until visited and discoveredSystemIds persist across save/load', () => {
  const sector = generateGalaxySector(482910);
  const bhSys = sector.find((s) => s.stellarClass === 'black_hole')!;
  const initial = createInitialTradingState(sector[0]);

  const hidden = getVisibleSystemPhenomena(bhSys, initial.discoveredSystemIds);
  assert.equal(hidden.isDiscovered, false);
  assert.equal(hidden.stellarLabel, 'Uncharted');
  assert.equal(hidden.hasExoticFeature, false);

  const visited = markSystemDiscovered(initial.discoveredSystemIds, bhSys.id);
  assert.equal(visited.isNewlyDiscovered, true);
  const revealed = getVisibleSystemPhenomena(bhSys, visited.nextIds);
  assert.equal(revealed.isDiscovered, true);
  assert.equal(revealed.hasExoticFeature, true);
  assert.equal(revealed.stellarLabel, 'Black Hole Singularity');

  // Deduplication check
  const visitedAgain = markSystemDiscovered(visited.nextIds, bhSys.id);
  assert.equal(visitedAgain.isNewlyDiscovered, false);
  assert.equal(visitedAgain.nextIds.length, visited.nextIds.length);

  // Save/load round-trip preserves discoveredSystemIds
  const mem = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
    removeItem: (k) => {
      mem.delete(k);
    },
  };
  const updatedState = { ...initial, discoveredSystemIds: visited.nextIds };
  saveGameToStorage(updatedState, bhSys, mockStorage);
  const loaded = loadGameFromStorage(sector, mockStorage)!;
  assert.ok(loaded.trading.discoveredSystemIds?.includes('sys-0'));
  assert.ok(loaded.trading.discoveredSystemIds?.includes(bhSys.id));
});

test('ambient meteor streak pool is reduced by 50% to 3 slots', () => {
  assert.equal(AMBIENT_METEOR_POOL_SIZE, 3);
});

test('randomized hyperspace arrivals scatter across entire star system, vary facing direction, and stay clear of all hazards', () => {
  const sector = generateGalaxySector(482910);
  const starterLayout = generateSystemLayout(sector[0]);
  const blackHoleLayout = generateSystemLayout(
    sector.find((s) => s.stellarClass === 'black_hole')!
  );
  const pulsarLayout = generateSystemLayout(sector.find((s) => s.stellarClass === 'pulsar')!);

  // Confirm starter system's deterministic initial arrival distance stays ~25km from primary planet
  const starterToPlanet = Math.hypot(
    starterLayout.arrivalPosition.x - starterLayout.planets[0].position.x,
    starterLayout.arrivalPosition.y - starterLayout.planets[0].position.y,
    starterLayout.arrivalPosition.z - starterLayout.planets[0].position.z
  );
  assert.ok(Math.abs(starterToPlanet - 25000) < 10);
  assert.deepEqual(starterLayout.arrivalLookTarget, starterLayout.stationPosition);

  // Confirm Black Hole pull interior and inside-planet positions are rejected
  assert.equal(isArrivalPositionSafe(blackHoleLayout, { x: 4000, y: 0, z: 0 }), false);
  assert.equal(isArrivalPositionSafe(blackHoleLayout, blackHoleLayout.stationPosition), false);
  assert.equal(isArrivalPositionSafe(pulsarLayout, pulsarLayout.planets[0].position), false);

  // Sample randomized hyperspace arrivals across standard, black hole, and pulsar layouts
  const layouts = [starterLayout, blackHoleLayout, pulsarLayout];
  for (const layout of layouts) {
    const radialSamples: number[] = [];
    const yawSamples: number[] = [];

    for (let i = 0; i < 40; i++) {
      const arrival = generateRandomHyperspaceArrival(layout);
      assert.equal(
        isArrivalPositionSafe(layout, arrival.position),
        true,
        `Generated unsafe arrival in ${layout.systemId}`
      );

      const radialDist = Math.hypot(arrival.position.x, arrival.position.z);
      assert.ok(
        radialDist >= SYSTEM_ARRIVAL_MIN_RADIUS_M - 1 &&
          radialDist <= SYSTEM_ARRIVAL_MAX_RADIUS_M + 1,
        `Expected radial distance inside system envelope, got ${radialDist}`
      );
      assert.ok(Math.abs(arrival.position.y) <= SYSTEM_ARRIVAL_MAX_VERTICAL_M + 1);
      radialSamples.push(radialDist);

      const dx = arrival.lookTarget.x - arrival.position.x;
      const dy = arrival.lookTarget.y - arrival.position.y;
      const dz = arrival.lookTarget.z - arrival.position.z;
      const lookLen = Math.hypot(dx, dy, dz);
      assert.ok(lookLen > 2000 && lookLen < 2800);
      yawSamples.push(Math.atan2(dz, dx));
    }

    const minR = Math.min(...radialSamples);
    const maxR = Math.max(...radialSamples);
    assert.ok(maxR - minR > 25000, `Expected wide full-system scatter, span was ${maxR - minR}`);

    const minYaw = Math.min(...yawSamples);
    const maxYaw = Math.max(...yawSamples);
    assert.ok(maxYaw - minYaw > Math.PI, 'Expected varied 360-degree arrival headings');
  }
});

test('A* multi-hop route planner plots minimal-jump paths beyond 7.0 LY and flags fuel & Black Hole stops', () => {
  const sector = generateGalaxySector(1984);
  const lave = sector[0];

  // Pick a distant reachable system (> 10 LY away)
  const distant = sector
    .filter((s) => distanceLY(lave, s) > 10)
    .sort((a, b) => distanceLY(lave, b) - distanceLY(lave, a))[0];
  assert.ok(distant, 'Expected distant star beyond 10 LY');

  const plan = planMultiHopRoute(lave, distant, sector, 7.0, MAX_JUMP_RANGE_LY, ['sys-0'], true);
  assert.equal(plan.reachable, true);
  assert.ok(plan.totalJumps >= 2);
  assert.ok(plan.totalDistanceLY >= distanceLY(lave, distant) - 0.2);
  assert.equal(plan.nextHopSystem?.id, plan.legs[0].to.id);
  assert.ok(plan.refuelStopsRequired >= 1);

  for (const leg of plan.legs) {
    assert.ok(leg.distanceLY <= MAX_JUMP_RANGE_LY, `Leg exceeded 7.0 LY: ${leg.distanceLY}`);
  }

  // Same system returns reachable=false
  const selfPlan = planMultiHopRoute(lave, lave, sector, 7.0, MAX_JUMP_RANGE_LY);
  assert.equal(selfPlan.reachable, false);

  // Route passing through discovered Black Hole on low fuel flags Black Hole & No Scoop
  const baseBh = sector.find((s) => s.stellarClass === 'black_hole')!;
  const blackHoleSys = {
    ...baseBh,
    x: Math.round((lave.x + 4.5) * 10) / 10,
    y: lave.y,
  };
  const nextHopFromBh = {
    ...(sector.find((s) => s.id !== baseBh.id && s.id !== lave.id) ?? sector[1]),
    x: Math.round((lave.x + 9.0) * 10) / 10,
    y: lave.y,
  };
  const chain = [lave, blackHoleSys, nextHopFromBh];
  const bhRoute = planMultiHopRoute(
    lave,
    nextHopFromBh,
    chain,
    5.0,
    MAX_JUMP_RANGE_LY,
    ['sys-0', blackHoleSys.id],
    true
  );
  assert.equal(bhRoute.reachable, true);
  assert.equal(bhRoute.totalJumps, 2);
  assert.equal(bhRoute.hasBlackHoleStop, true);
  assert.equal(bhRoute.legs[1].fromIsBlackHole, true);
  assert.equal(bhRoute.legs[1].fromCanSolarScoop, false);
});

test('visited market memory records docked station prices, computes arbitrage spreads, and persists across save/load', () => {
  const sector = generateGalaxySector(482910);
  const lave = sector.find((s) => s.economy === 'Rich Agricultural')!;
  const leesti = sector.find((s) => s.economy === 'Rich Industrial')!;

  let state = createInitialTradingState(lave);
  assert.ok(state.visitedMarkets?.[lave.id], 'Initial starter market should be logged');

  // Simulate docking at Leesti with updated market tick
  const leestiMarket = createStationMarket(leesti, 3);
  state = recordVisitedMarket(
    {
      ...state,
      systemId: leesti.id,
      systemName: leesti.name,
      economy: leesti.economy,
      techLevel: leesti.techLevel,
      market: leestiMarket,
    },
    leesti,
    1700000000000
  );

  // Inspecting Lave now compares against logged Leesti prices (e.g. Machinery/Computers export vs Food import)
  const adviseLave = computeTradeMemoryAdvice(lave, state.visitedMarkets);
  assert.equal(adviseLave.localPriceSource, 'logged');
  assert.equal(adviseLave.visitedStationCount, 2);
  assert.ok(
    adviseLave.bestExportFromHere.some(
      (a) => a.commodityId === 'food' && a.partnerSystemId === leesti.id && a.profitPerTon > 5
    ),
    'Should advise exporting Food from Lave to logged Leesti'
  );
  assert.ok(
    adviseLave.bestImportToHere.some(
      (a) =>
        (a.commodityId === 'machinery' || a.commodityId === 'computers') &&
        a.partnerSystemId === leesti.id &&
        a.profitPerTon > 25
    ),
    'Should advise importing Machinery/Computers from logged Leesti to Lave'
  );

  // Trade hints use logged Leesti prices when passed visitedMarket
  const leestiHints = getSystemTradeHints(leesti, { food: 4 }, { food: 10 }, state.visitedMarkets![leesti.id]);
  assert.equal(leestiHints.priceSource, 'logged');
  const loggedFoodPrice = state.visitedMarkets![leesti.id].prices.food;
  assert.equal(leestiHints.cargoQuotes[0].estimatedPrice, loggedFoodPrice);

  // Save/load round-trip preserves visitedMarkets
  const mem = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
    removeItem: (k) => {
      mem.delete(k);
    },
  };
  saveGameToStorage(state, leesti, mockStorage);
  const loaded = loadGameFromStorage(sector, mockStorage)!;
  assert.ok(loaded.trading.visitedMarkets?.[lave.id]);
  assert.ok(loaded.trading.visitedMarkets?.[leesti.id]);
  assert.equal(loaded.trading.visitedMarkets?.[leesti.id].prices.food, loggedFoodPrice);
});

test('shipyard progression supports 4 distinct ship classes with Tech Level / Economy gating, 75% trade-in, module auto-transfer, and dynamic jump range', () => {
  const sector = generateGalaxySector(482910);
  const lave = {
    ...(sector.find((s) => s.economy === 'Rich Agricultural') ?? sector[0]),
    techLevel: 6,
    economy: 'Rich Agricultural' as const,
  };
  const leesti = sector.find((s) => s.economy === 'Rich Industrial') ?? sector[1];
  const poorAgri = { ...lave, id: 'test-poor-agri', techLevel: 2, economy: 'Poor Agricultural' as const };
  const richTech = { ...leesti, id: 'test-high-tech', techLevel: 11, economy: 'High-Tech' as const };

  // Roster check
  assert.equal(SHIP_CLASSES.length, 4);
  assert.deepEqual(
    SHIP_CLASSES.map((s) => s.id),
    ['courier', 'cobra_mk3', 'asp_explorer', 'python_corvette']
  );

  // Availability gating checks
  assert.deepEqual(
    getShipsSoldAtSystem(poorAgri).map((s) => s.id),
    ['courier']
  );
  assert.deepEqual(
    getShipsSoldAtSystem(lave).map((s) => s.id),
    ['courier', 'cobra_mk3']
  );
  assert.deepEqual(
    getShipsSoldAtSystem(richTech).map((s) => s.id),
    ['courier', 'cobra_mk3', 'asp_explorer', 'python_corvette']
  );
  assert.equal(isShipSoldAtSystem(getShipClassSpec('python_corvette'), lave).available, false);

  // Initial Courier + upgrades (Cargo Tier 2 = +30t, Shield Booster = +50%, Fuel Scoop, Mk II)
  let state = { ...createInitialTradingState(lave), credits: 5500 };
  state = purchaseCargoExtension(state).state;
  state = purchaseCargoExtension(state).state;
  state = purchasePulseLaserMk2(state).state;
  state = purchaseShieldBooster(state).state;
  state = purchaseFuelScoop(state).state;
  assert.equal(state.shipId, 'courier');
  assert.equal(state.cargoCapacity, 50); // 20 + 30
  assert.equal(state.maxHull, 150); // 100 * 1.5

  // Cannot buy Python Corvette at Lave (TL 6 Rich Agricultural)
  const blockedPython = purchaseShipClass(state, 'python_corvette', lave);
  assert.equal(blockedPython.ok, false);
  assert.ok(blockedPython.error?.includes('Tech Level'));

  // Buy Cobra Mk III at Lave: 650 - 75 (75% of 100) = 575 Cr net, modules auto-transfer
  const cobraQuote = getShipTradeInQuote('courier', 'cobra_mk3');
  assert.equal(cobraQuote.tradeInCredit, 75);
  assert.equal(cobraQuote.netCost, 575);

  const boughtCobra = purchaseShipClass(state, 'cobra_mk3', lave);
  assert.equal(boughtCobra.ok, true);
  assert.equal(boughtCobra.tradeInCredit, 75);
  assert.equal(boughtCobra.netCost, 575);
  state = boughtCobra.state;
  assert.equal(state.shipId, 'cobra_mk3');
  assert.equal(state.cargoCapacity, 65); // 35 + 30 auto-transferred
  assert.equal(state.maxFuel, 8.5);
  assert.equal(state.fuel, 8.5);
  assert.equal(state.maxHull, 210); // 140 * 1.5
  assert.equal(state.hull, 210);
  assert.equal(state.upgrades.pulseLaserMk2, true);
  assert.equal(state.upgrades.shieldBooster, true);
  assert.equal(state.upgrades.fuelScoop, true);

  // Upgrade to Asp Explorer at High-Tech TL 11: 1450 - 487.5 = 962.5 Cr net, unlocks 11.5 LY jump range
  const boughtAsp = purchaseShipClass(state, 'asp_explorer', richTech);
  assert.equal(boughtAsp.ok, true);
  assert.equal(boughtAsp.tradeInCredit, 487.5);
  assert.equal(boughtAsp.netCost, 962.5);
  state = boughtAsp.state;
  assert.equal(state.shipId, 'asp_explorer');
  assert.equal(state.maxFuel, 11.5);
  assert.equal(state.cargoCapacity, 80); // 50 + 30
  assert.equal(state.maxHull, 255); // 170 * 1.5

  // Asp Explorer 11.5 LY jump range unlocks single-hop jumps > 7.0 LY
  const midRangeTarget = sector.find((s) => {
    const d = distanceLY(lave, s);
    return d > 8.0 && d <= 11.5;
  });
  assert.ok(midRangeTarget, 'Expected sector system between 8.0 and 11.5 LY from Lave');
  assert.equal(canJumpToSystem(lave, midRangeTarget, 7.0, 7.0).ok, false);
  assert.equal(canJumpToSystem(lave, midRangeTarget, state.fuel, state.maxFuel).ok, true);
  const aspSingleHop = planMultiHopRoute(lave, midRangeTarget, sector, state.fuel, state.maxFuel);
  assert.equal(aspSingleHop.reachable, true);
  assert.equal(aspSingleHop.totalJumps, 1);

  // Commission Python Corvette at High-Tech TL 11
  const boughtPython = purchaseShipClass(state, 'python_corvette', richTech);
  assert.equal(boughtPython.ok, true);
  state = boughtPython.state;
  assert.equal(state.shipId, 'python_corvette');
  assert.equal(state.cargoCapacity, 110); // 80 + 30
  assert.equal(state.maxHull, 360); // 240 * 1.5
  assert.equal(state.maxFuel, 9.5);

  // Prevent downsizing when hold carries more cargo than target hull fits
  const heavyCargoState = {
    ...state,
    cargo: { food: 90 },
  };
  const downsizeBlocked = purchaseShipClass(heavyCargoState, 'courier', richTech);
  assert.equal(downsizeBlocked.ok, false);
  assert.ok(downsizeBlocked.error?.includes('cargo'));

  // Save/load round-trip preserves shipId & upgraded capacities; legacy saves without shipId default cleanly to courier
  const mem = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
    removeItem: (k) => {
      mem.delete(k);
    },
  };
  saveGameToStorage(state, richTech, mockStorage);
  const restoredPython = loadGameFromStorage(sector, mockStorage)!;
  assert.equal(restoredPython.trading.shipId, 'python_corvette');
  assert.equal(restoredPython.trading.cargoCapacity, 110);
  assert.equal(restoredPython.trading.maxFuel, 9.5);
  assert.equal(restoredPython.trading.maxHull, 360);

  // Simulate legacy save missing shipId
  const rawJson = JSON.parse(mem.get(SAVE_STORAGE_KEY)!);
  delete rawJson.shipId;
  mem.set(SAVE_STORAGE_KEY, JSON.stringify(rawJson));
  const legacyRestored = loadGameFromStorage(sector, mockStorage)!;
  const legacyCourierCaps = computeShipCapacities('courier', legacyRestored.trading.upgrades);
  assert.equal(legacyRestored.trading.shipId, 'courier');
  assert.equal(legacyRestored.trading.cargoCapacity, legacyCourierCaps.cargoCapacity);
  assert.equal(legacyRestored.trading.maxFuel, 7.0);
});

test('canonical 7 factions form regional clusters, distribute The Unaligned independently, and populate all 5 station archetypes', () => {
  const sector = generateGalaxySector(1984);
  assert.equal(sector.length, 64);

  const expectedCanonical = [
    'The Terran Directorate',
    'The Auroran Assembly',
    'The Veil',
    'The Elysian Commonwealth',
    'The Corellian Bloc',
    'The Reach Federation',
    'The Unaligned',
  ];
  assert.deepEqual([...CANONICAL_FACTIONS], expectedCanonical);
  assert.notEqual(sector[0].faction, 'The Unaligned');

  // Every canonical faction and every station archetype appears across the 64 systems
  const factionCounts = new Map<string, number>();
  const archetypeCounts = new Map<string, number>();
  for (const sys of sector) {
    assert.ok(expectedCanonical.includes(sys.faction), `Unexpected faction: ${sys.faction}`);
    assert.equal(sys.inhabitants, sys.faction);
    factionCounts.set(sys.faction, (factionCounts.get(sys.faction) ?? 0) + 1);
    archetypeCounts.set(
      sys.stationArchetype,
      (archetypeCounts.get(sys.stationArchetype) ?? 0) + 1
    );
  }
  for (const f of expectedCanonical) {
    assert.ok((factionCounts.get(f) ?? 0) >= 3, `Expected at least 3 systems for ${f}`);
  }
  for (const arch of ['coriolis', 'torus', 'refinery', 'biosphere', 'freeport'] as const) {
    assert.ok((archetypeCounts.get(arch) ?? 0) >= 4, `Expected multiple ${arch} stations`);
    assert.ok(getStationArchetypeLabel(arch).length > 3);
  }

  // Regional clustering: major faction systems share faction with >= 1 of their 3 nearest neighbors most of the time
  let majorTotal = 0;
  let clusteredMatches = 0;
  for (const sys of sector) {
    if (sys.faction === 'The Unaligned') continue;
    majorTotal++;
    const nearest3 = sector
      .filter((other) => other.id !== sys.id)
      .sort((a, b) => distanceLY(sys, a) - distanceLY(sys, b))
      .slice(0, 3);
    if (nearest3.some((n) => n.faction === sys.faction)) {
      clusteredMatches++;
    }
  }
  assert.ok(
    clusteredMatches / majorTotal >= 0.75,
    `Expected strong regional faction clustering, got ${clusteredMatches}/${majorTotal}`
  );

  // The Unaligned are scattered across independent pockets rather than one corner cluster
  const unaligned = sector.filter((s) => s.faction === 'The Unaligned');
  const xs = unaligned.map((s) => s.x);
  const ys = unaligned.map((s) => s.y);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 12, 'Unaligned should span across the sector X');
  assert.ok(Math.max(...ys) - Math.min(...ys) > 8, 'Unaligned should span across the sector Y');
});

test('faction standing tiers, approach comms hails, fuel/repair discounts, and saveState migration work cleanly', () => {
  const sector = generateGalaxySector(482910);
  const lave = sector.find((s) => s.faction === 'The Terran Directorate')!;
  let state = { ...createInitialTradingState(lave), credits: 500, fuel: 2.0, hull: 60 };

  // Tier 0 at start (0% discount)
  const tier0 = getFactionStanding(lave.faction, state.factionReputation?.[lave.faction]);
  assert.equal(tier0.tierIndex, 0);
  assert.equal(tier0.discountRate, 0);
  assert.equal(tier0.title, 'Unlisted Transit');

  const neutralHail = getApproachCommsHail(lave, tier0.reputation);
  assert.ok(neutralHail.spoken.includes('The Terran Directorate'));

  // Grant +75 rep -> Tier 2 (Chartered Courier, 10% fuel/repair discount)
  const promoted = grantFactionReputation(state, lave.faction, 75);
  state = promoted.state;
  assert.equal(promoted.promoted, true);
  assert.equal(promoted.newStanding.tierIndex, 2);
  assert.equal(promoted.newStanding.title, 'Chartered Courier');
  assert.equal(promoted.newStanding.discountRate, 0.1);

  const friendlyHail = getApproachCommsHail(lave, promoted.newStanding.reputation);
  assert.notEqual(friendlyHail.banner, neutralHail.banner);

  // Max tier (250 rep -> 20% discount)
  const maxPromoted = grantFactionReputation(state, lave.faction, 200);
  state = maxPromoted.state;
  assert.equal(maxPromoted.newStanding.tierIndex, 4);
  assert.equal(maxPromoted.newStanding.discountRate, 0.2);
  assert.equal(getEffectiveFuelCostPerLy(0.2), 1.6);
  assert.equal(getEffectiveRepairCostPerPoint(0.2), 1.2);

  // Verify refuelShip and repairHull apply discountRate
  const fullCostRefuel = refuelShip(state, 0);
  const discountedRefuel = refuelShip(state, 0.2);
  assert.ok(discountedRefuel.cost < fullCostRefuel.cost);
  assert.equal(discountedRefuel.addedLY, 5.0);
  assert.equal(discountedRefuel.cost, 8.0); // 5.0 LY * 1.6 Cr

  const fullCostRepair = repairHull(state, 0);
  const discountedRepair = repairHull(state, 0.2);
  assert.ok(discountedRepair.cost < fullCostRepair.cost);
  assert.equal(discountedRepair.cost, 48.0); // 40 hull * 1.2 Cr

  // Save/load preserves factionReputation, and legacy saves without factionReputation sanitize cleanly
  const mem = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
    removeItem: (k) => {
      mem.delete(k);
    },
  };
  saveGameToStorage(state, lave, mockStorage);
  const restored = loadGameFromStorage(sector, mockStorage)!;
  assert.equal(restored.trading.factionReputation?.['The Terran Directorate'], 275);
  assert.equal(restored.trading.factionReputation?.['The Veil'], 0);

  const legacyJson = JSON.parse(mem.get(SAVE_STORAGE_KEY)!);
  delete legacyJson.factionReputation;
  mem.set(SAVE_STORAGE_KEY, JSON.stringify(legacyJson));
  const legacyLoaded = loadGameFromStorage(sector, mockStorage)!;
  assert.equal(legacyLoaded.trading.factionReputation?.['The Terran Directorate'], 0);
});

test('computeSectorTerritoryLayout builds 64 bounded Voronoi cells and deduplicated inter-faction borders', () => {
  const sector = generateGalaxySector(1984);
  const layout = computeSectorTerritoryLayout(sector, DEFAULT_TERRITORY_BOUNDS);

  assert.equal(layout.cells.length, 64);

  const cellIds = new Set<string>();
  const systemById = new Map(sector.map((s) => [s.id, s]));

  for (const cell of layout.cells) {
    assert.ok(!cellIds.has(cell.systemId), `Duplicate territory cell for ${cell.systemId}`);
    cellIds.add(cell.systemId);

    const sys = systemById.get(cell.systemId);
    assert.ok(sys, `Unknown systemId in territory cell: ${cell.systemId}`);
    assert.equal(cell.faction, sys.faction);
    assert.ok(cell.vertices.length >= 3, `Expected >= 3 vertices for ${cell.systemId}`);

    for (const v of cell.vertices) {
      assert.ok(
        v.x >= DEFAULT_TERRITORY_BOUNDS.minX - 1e-6 &&
          v.x <= DEFAULT_TERRITORY_BOUNDS.maxX + 1e-6,
        `Vertex X ${v.x} out of bounds`
      );
      assert.ok(
        v.y >= DEFAULT_TERRITORY_BOUNDS.minY - 1e-6 &&
          v.y <= DEFAULT_TERRITORY_BOUNDS.maxY + 1e-6,
        `Vertex Y ${v.y} out of bounds`
      );
    }
  }

  assert.ok(layout.borders.length > 0, 'Expected inter-faction border segments across 64 systems');
  const borderIds = new Set<string>();
  const reversePairs = new Set<string>();
  for (const border of layout.borders) {
    assert.notEqual(
      border.factionA,
      border.factionB,
      `Border ${border.id} should not separate systems of the same faction`
    );
    assert.ok(!borderIds.has(border.id), `Duplicate border ID ${border.id}`);
    borderIds.add(border.id);

    const [a, b] = border.id.split('__');
    assert.ok(!reversePairs.has(`${b}__${a}`), `Duplicate reverse border for ${border.id}`);
    reversePairs.add(border.id);

    const segLength = Math.hypot(border.x2 - border.x1, border.y2 - border.y1);
    assert.ok(segLength > 1e-5, `Expected non-degenerate border segment for ${border.id}`);
  }
});

test('faction signature contracts tailor boards per faction and Veil anomaly surveys complete on jump', () => {
  const sector = generateGalaxySector(1984);

  const veilSys = sector.find((s) => s.faction === 'The Veil')!;
  const auroranSys = sector.find((s) => s.faction === 'The Auroran Assembly')!;
  const elysianSys = sector.find((s) => s.faction === 'The Elysian Commonwealth')!;
  const corellianSys = sector.find((s) => s.faction === 'The Corellian Bloc')!;
  const reachSys = sector.find((s) => s.faction === 'The Reach Federation')!;
  const unalignedSys = sector.find((s) => s.faction === 'The Unaligned')!;

  const veilBoard = generateBulletinBoard(veilSys, sector, 1, 20);
  const veilSurvey = veilBoard.find((c) => c.type === 'survey')!;
  assert.ok(veilSurvey, 'The Veil should post a signature survey contract');
  assert.equal(veilSurvey.signatureTag, 'Veil Anomaly Survey');
  assert.equal(veilSurvey.issuerFaction, 'The Veil');
  const veilTarget = sector.find((s) => s.id === veilSurvey.targetSystemId)!;
  assert.ok(
    veilTarget.stellarClass === 'black_hole' ||
      veilTarget.stellarClass === 'pulsar' ||
      veilTarget.anomalyType !== null,
    'Veil anomaly survey should target a black hole, pulsar, or anomaly system'
  );

  // Accept Veil survey, jump to target system -> ready, save/load, then claim
  let state: TradingState = { ...createInitialTradingState(veilSys), availableContracts: veilBoard };
  state = acceptContract(state, veilSurvey.id).state;
  const cannotClaimEarly = claimContractReward(state, veilSurvey.id);
  assert.equal(cannotClaimEarly.ok, false);

  const surveyStep = advanceSurveyContracts(state, veilTarget.id);
  assert.equal(surveyStep.newlyReadyContracts.length, 1);
  assert.equal(surveyStep.newlyReadyContracts[0].status, 'ready');
  state = surveyStep.state;

  const mem = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
    removeItem: (k) => {
      mem.delete(k);
    },
  };
  saveGameToStorage(state, veilTarget, mockStorage);
  const loaded = loadGameFromStorage(sector, mockStorage)!;
  assert.equal(loaded.trading.activeContracts?.[0].type, 'survey');
  assert.equal(loaded.trading.activeContracts?.[0].status, 'ready');

  const claimedSurvey = claimContractReward(loaded.trading, veilSurvey.id);
  assert.equal(claimedSurvey.ok, true);
  assert.equal(claimedSurvey.rewardCredits, veilSurvey.rewardCredits);

  // Auroran Assembly bulk alloy/mineral order + Foundry assay
  const auroranBoard = generateBulletinBoard(auroranSys, sector, 1, 35);
  const auroranHaul = auroranBoard.find((c) => c.type === 'haulage')!;
  assert.equal(auroranHaul.signatureTag, 'Foundry Bulk Order');
  assert.ok(
    auroranHaul.commodityId === 'alloys' || auroranHaul.commodityId === 'minerals',
    `Expected Auroran bulk order for alloys or minerals, got ${auroranHaul.commodityId}`
  );
  const auroranMining = auroranBoard.find((c) => c.type === 'mining')!;
  assert.ok(auroranMining.targetCount >= 4);

  // Elysian Commonwealth agricultural relief
  const elysianBoard = generateBulletinBoard(elysianSys, sector, 1, 20);
  const elysianRelief = elysianBoard.find((c) => c.type === 'haulage')!;
  assert.equal(elysianRelief.signatureTag, 'Commonwealth Relief');
  assert.ok(
    elysianRelief.commodityId === 'food' || elysianRelief.commodityId === 'textiles'
  );

  // Corellian Bloc arbitrage charter
  const corellianBoard = generateBulletinBoard(corellianSys, sector, 1, 20);
  const corellianHaul = corellianBoard.find((c) => c.type === 'haulage')!;
  assert.equal(corellianHaul.signatureTag, 'Bloc Trade Charter');
  assert.ok(
    corellianHaul.commodityId === 'elysian_vintages' ||
      corellianHaul.commodityId === 'luxury_goods' ||
      corellianHaul.commodityId === 'computers'
  );

  // Reach Federation frontier recon & marshal warrant
  const reachBoard = generateBulletinBoard(reachSys, sector, 1, 20);
  assert.ok(reachBoard.some((c) => c.type === 'survey' && c.signatureTag === 'Federal Recon Order'));
  assert.ok(reachBoard.some((c) => c.type === 'bounty' && c.signatureTag === 'Federal Marshal Warrant'));

  // The Unaligned freeport hustle
  const unalignedBoard = generateBulletinBoard(unalignedSys, sector, 1, 20);
  assert.ok(unalignedBoard.some((c) => c.signatureTag === 'Freeport Hustle'));
});

test('Tier 3-4 standing unlocks contract payout bonuses and shipyard/outfitting rebates', () => {
  const sector = generateGalaxySector(1984);
  const lave = sector[0]; // The Terran Directorate (TL 6, Rich Agricultural -> sells Cobra Mk III)

  const tier2 = getFactionStanding('The Terran Directorate', 75);
  assert.equal(tier2.contractBonusRate, 0);
  assert.equal(tier2.shipyardRebateRate, 0);

  const tier3 = getFactionStanding('The Terran Directorate', 150);
  assert.equal(tier3.tierIndex, 3);
  assert.equal(tier3.contractBonusRate, 0.1);
  assert.equal(tier3.shipyardRebateRate, 0.06);

  const tier4 = getFactionStanding('The Terran Directorate', 250);
  assert.equal(tier4.tierIndex, 4);
  assert.equal(tier4.contractBonusRate, 0.2);
  assert.equal(tier4.shipyardRebateRate, 0.12);

  // Contract payout bonus math + claimContractReward + advanceBountyContractKill
  const board = generateBulletinBoard(lave, sector, 1, 20);
  const mining = board.find((c) => c.type === 'mining')!;
  const bounty = board.find((c) => c.type === 'bounty')!;

  let state: TradingState = {
    ...createInitialTradingState(lave),
    credits: 1000,
    availableContracts: board,
  };
  state = acceptContract(state, mining.id).state;
  state = acceptContract(state, bounty.id).state;

  for (let i = 0; i < mining.targetCount; i++) {
    state = advanceMiningContracts(state, lave.id, 1).state;
  }
  const expectedMiningPayout = computeEffectiveContractPayout(
    mining.rewardCredits,
    tier4.contractBonusRate
  );
  assert.ok(expectedMiningPayout.bonusCredits > 0);
  const claimRes = claimContractReward(state, mining.id, tier4.contractBonusRate);
  assert.equal(claimRes.ok, true);
  assert.equal(claimRes.rewardCredits, expectedMiningPayout.totalPayout);
  assert.equal(claimRes.bonusCredits, expectedMiningPayout.bonusCredits);
  state = claimRes.state;

  let bountyRes = advanceBountyContractKill(state, bounty.id, tier3.contractBonusRate);
  for (let k = 1; k < bounty.targetCount; k++) {
    bountyRes = advanceBountyContractKill(bountyRes.state, bounty.id, tier3.contractBonusRate);
  }
  const expectedBountyPayout = computeEffectiveContractPayout(
    bounty.rewardCredits,
    tier3.contractBonusRate
  );
  assert.equal(bountyRes.rewardCredits, expectedBountyPayout.totalPayout);
  assert.equal(bountyRes.bonusCredits, expectedBountyPayout.bonusCredits);

  // Outfitting & shipyard rebates (Tier 4 -> 12% off)
  assert.equal(getEffectiveOutfittingCost(PULSE_LASER_MK2_COST, tier4.shipyardRebateRate), 193.6);
  const laserRes = purchasePulseLaserMk2(
    { ...createInitialTradingState(lave), credits: 300 },
    tier4.shipyardRebateRate
  );
  assert.equal(laserRes.ok, true);
  assert.equal(laserRes.cost, 193.6);
  assert.equal(laserRes.state.credits, 106.4);

  const cargoRes = purchaseCargoExtension(
    { ...createInitialTradingState(lave), credits: 300 },
    tier3.shipyardRebateRate
  );
  assert.equal(cargoRes.ok, true);
  assert.equal(cargoRes.cost, 131.6); // 140 * 0.94

  const quoteStandard = getShipTradeInQuote('courier', 'cobra_mk3', 0);
  const quoteTier4 = getShipTradeInQuote('courier', 'cobra_mk3', tier4.shipyardRebateRate);
  assert.equal(quoteTier4.effectivePrice, 572); // 650 * 0.88
  assert.equal(quoteTier4.rebateSaved, 78);
  assert.equal(quoteTier4.netCost, 497); // 572 - 75
  assert.ok(quoteTier4.netCost < quoteStandard.netCost);

  const shipBuy = purchaseShipClass(
    { ...createInitialTradingState(lave), credits: 500 },
    'cobra_mk3',
    lave,
    tier4.shipyardRebateRate
  );
  assert.equal(shipBuy.ok, true);
  assert.equal(shipBuy.netCost, 497);
  assert.equal(shipBuy.rebateSaved, 78);
  assert.equal(shipBuy.state.credits, 3);
});

test('sector derives all 4 security levels including Low Security and scales patrol spawn rates accordingly', () => {
  assert.equal(deriveSystemSecurityLevel('Poor Agricultural', 4), 'Low Security');
  assert.equal(deriveSystemSecurityLevel('Poor Industrial', 7), 'Low Security');
  assert.equal(deriveSystemSecurityLevel('Mining', 8), 'Low Security');
  assert.equal(deriveSystemSecurityLevel('Poor Agricultural', 2), 'Anarchy');

  const sector = generateGalaxySector(1984);
  const securityCounts = new Map<string, number>();
  for (const s of sector) {
    securityCounts.set(s.securityLevel, (securityCounts.get(s.securityLevel) ?? 0) + 1);
  }
  for (const tier of ['High Security', 'Medium Security', 'Low Security', 'Anarchy']) {
    assert.ok((securityCounts.get(tier) ?? 0) >= 4, `Expected multiple ${tier} systems`);
  }

  const highCfg = getPatrolSpawnConfig('High Security');
  const medCfg = getPatrolSpawnConfig('Medium Security');
  const lowCfg = getPatrolSpawnConfig('Low Security');
  const anarchyCfg = getPatrolSpawnConfig('Anarchy');

  assert.equal(highCfg.minFormationSize, 2);
  assert.equal(highCfg.maxFormationSize, 3);
  assert.equal(medCfg.minFormationSize, 1);
  assert.equal(medCfg.maxFormationSize, 2);
  assert.equal(lowCfg.minFormationSize, 1);
  assert.equal(lowCfg.maxFormationSize, 1);
  assert.equal(anarchyCfg.maxActivePatrols, 0);
  assert.equal(anarchyCfg.spawnProbabilityPerCheck, 0);

  assert.ok(highCfg.spawnProbabilityPerCheck > medCfg.spawnProbabilityPerCheck);
  assert.ok(medCfg.spawnProbabilityPerCheck > lowCfg.spawnProbabilityPerCheck);

  // High Security spawns 2-3 ship formations
  const highMin = evaluateSecurityPatrolSpawn({
    securityLevel: 'High Security',
    activePatrolCount: 0,
    stationDistanceMeters: 3000,
    randomRoll: 0.1,
    formationRoll: 0.0,
  });
  const highMax = evaluateSecurityPatrolSpawn({
    securityLevel: 'High Security',
    activePatrolCount: 0,
    stationDistanceMeters: 3000,
    randomRoll: 0.1,
    formationRoll: 0.99,
  });
  assert.equal(highMin.shouldSpawn, true);
  assert.equal(highMin.formationSize, 2);
  assert.equal(highMax.shouldSpawn, true);
  assert.equal(highMax.formationSize, 3);

  // Medium Security spawns 1-2 ship formations
  const medMax = evaluateSecurityPatrolSpawn({
    securityLevel: 'Medium Security',
    activePatrolCount: 0,
    stationDistanceMeters: 3000,
    randomRoll: 0.1,
    formationRoll: 0.99,
  });
  assert.equal(medMax.shouldSpawn, true);
  assert.equal(medMax.formationSize, 2);

  // Low Security is very rare and spawns single vessels
  const lowMiss = evaluateSecurityPatrolSpawn({
    securityLevel: 'Low Security',
    activePatrolCount: 0,
    stationDistanceMeters: 3000,
    randomRoll: 0.25,
    formationRoll: 0.99,
  });
  const lowHit = evaluateSecurityPatrolSpawn({
    securityLevel: 'Low Security',
    activePatrolCount: 0,
    stationDistanceMeters: 3000,
    randomRoll: 0.05,
    formationRoll: 0.99,
  });
  assert.equal(lowMiss.shouldSpawn, false);
  assert.equal(lowHit.shouldSpawn, true);
  assert.equal(lowHit.formationSize, 1);

  // Anarchy and immediate docking bay (< 900m) never spawn patrols
  assert.equal(
    evaluateSecurityPatrolSpawn({
      securityLevel: 'Anarchy',
      activePatrolCount: 0,
      stationDistanceMeters: 5000,
      randomRoll: 0,
      formationRoll: 0,
    }).shouldSpawn,
    false
  );
  assert.equal(
    evaluateSecurityPatrolSpawn({
      securityLevel: 'High Security',
      activePatrolCount: 0,
      stationDistanceMeters: 500,
      randomRoll: 0,
      formationRoll: 0,
    }).shouldSpawn,
    false
  );
});

test('faction security patrols generate canonical faction names, V-wing offsets, and standing penalties on destruction', () => {
  const seenNames = new Set<string>();
  for (const faction of CANONICAL_FACTIONS) {
    const roster = getFactionPatrolRoster(faction);
    assert.ok(roster.callsignPrefix.length >= 3);
    assert.ok(roster.vesselNames.length >= 4);
    const wingName = buildPatrolVesselName(faction, 1, 0, 3);
    assert.ok(wingName.includes(roster.callsignPrefix));
    assert.ok(!seenNames.has(wingName));
    seenNames.add(wingName);
  }

  // Wing offsets form staggered V-wing behind leader (0,0,0)
  const leadOff = getPatrolWingOffset(0);
  const portOff = getPatrolWingOffset(1);
  const stbdOff = getPatrolWingOffset(2);
  assert.deepEqual(leadOff, { x: 0, y: 0, z: 0 });
  assert.ok(portOff.x < 0 && stbdOff.x > 0);
  assert.ok(portOff.z > 0 && stbdOff.z > 0);

  // Destroying a patrol deducts reputation and clamps cleanly at 0
  const sector = generateGalaxySector(1984);
  const lave = sector[0];
  let state = createInitialTradingState(lave);
  state = grantFactionReputation(state, lave.faction, 80).state; // Tier 2 (Chartered Courier)
  assert.equal(getFactionStanding(lave.faction, state.factionReputation?.[lave.faction]).tierIndex, 2);

  const penalized = grantFactionReputation(state, lave.faction, -PATROL_DESTRUCTION_REP_PENALTY);
  assert.equal(penalized.newStanding.reputation, 80 - PATROL_DESTRUCTION_REP_PENALTY);
  assert.equal(penalized.newStanding.tierIndex, 1); // Demoted to Tier 1

  const clampedZero = grantFactionReputation(penalized.state, lave.faction, -500);
  assert.equal(clampedZero.newStanding.reputation, 0);
  assert.equal(clampedZero.newStanding.tierIndex, 0);
});

test('commercial traffic spawns everywhere including Anarchy, distinguishes Veil as Unknown Vessel, and assigns faction identities', () => {
  // Rich hubs vs Anarchy both allow commercial spawning, with higher frequency in rich hubs
  const richCfg = getCommercialSpawnConfig('Rich Industrial', 'High Security');
  const anarchyCfg = getCommercialSpawnConfig('Poor Industrial', 'Anarchy');
  assert.ok(richCfg.spawnProbabilityPerCheck > anarchyCfg.spawnProbabilityPerCheck);
  assert.ok(anarchyCfg.spawnProbabilityPerCheck > 0);
  assert.ok(anarchyCfg.maxActiveCommercial >= 1);

  assert.equal(
    evaluateCommercialSpawn({
      economy: 'Poor Industrial',
      securityLevel: 'Anarchy',
      activeCommercialCount: 0,
      stationDistanceMeters: 2500,
      randomRoll: 0.1,
    }).shouldSpawn,
    true
  );

  // Station bay mouth (< 700m) and max active capacity block excess spawns
  assert.equal(
    evaluateCommercialSpawn({
      economy: 'Rich Industrial',
      securityLevel: 'High Security',
      activeCommercialCount: 0,
      stationDistanceMeters: 400,
      randomRoll: 0.0,
    }).shouldSpawn,
    false
  );
  assert.equal(
    evaluateCommercialSpawn({
      economy: 'Rich Industrial',
      securityLevel: 'High Security',
      activeCommercialCount: richCfg.maxActiveCommercial,
      stationDistanceMeters: 4000,
      randomRoll: 0.0,
    }).shouldSpawn,
    false
  );

  // All 7 canonical factions have distinct rosters; The Veil specifically uses 'unknown' radar classification
  for (const faction of CANONICAL_FACTIONS) {
    const roster = getFactionCommercialRoster(faction);
    assert.ok(roster.classifications.length >= 2);
    assert.ok(roster.vesselNames.length >= 4);
    assert.ok(roster.cargoPool.length >= 3);
    const id = buildCommercialVesselIdentity(faction, 3, 0.25);
    assert.ok(id.name.includes(roster.callsignPrefix));
    if (faction === 'The Veil') {
      assert.equal(getCommercialRadarKind(faction), 'unknown');
      assert.equal(id.radarKind, 'unknown');
      assert.equal(getCommercialRadarClassificationLabel(id.radarKind), 'Unknown Vessel');
    } else {
      assert.equal(getCommercialRadarKind(faction), 'commercial');
      assert.equal(id.radarKind, 'commercial');
      assert.equal(getCommercialRadarClassificationLabel(id.radarKind), 'Commercial Vessel');
    }
  }

  // POI selection resolves real system landmarks cleanly
  const sector = generateGalaxySector(1984);
  const layout = generateSystemLayout(sector[0]);
  const pois = selectCommercialPoiDestinations(layout);
  assert.ok(pois.length >= 2);
  assert.equal(pois[0].id, 'station');
  const picked = pickCommercialPoiDestination(layout, 0.45);
  assert.ok(picked.standoffRadius > 0);

  assert.equal(formatCommercialBehaviorLabel('transit'), 'Transit');
  assert.equal(formatCommercialBehaviorLabel('arrival'), 'Arrival');
  assert.equal(formatCommercialBehaviorLabel('departure'), 'Departure');

  // Destroying a commercial vessel incurs reputation penalty cleanly
  let state = createInitialTradingState(sector[0]);
  state = grantFactionReputation(state, sector[0].faction, 60).state;
  const afterDestroy = grantFactionReputation(
    state,
    sector[0].faction,
    -COMMERCIAL_DESTRUCTION_REP_PENALTY
  );
  assert.equal(afterDestroy.newStanding.reputation, 60 - COMMERCIAL_DESTRUCTION_REP_PENALTY);
});

test('NEXUS 1.0 selectors expose live ship, cargo, navigation, and masked 64-system database without fabricated data', () => {
  assert.deepEqual(
    NEXUS_SECTIONS.map((s) => s.id),
    ['overview', 'ship', 'cargo', 'navigation', 'database']
  );

  const sector = generateGalaxySector(1984);
  const lave = sector[0];
  let trading = createInitialTradingState(lave);
  trading = buyCommodity(trading, 'food', 4).state;
  trading = collectSalvageOre(trading, 'palladium', 2, 0).state;
  trading = purchaseFuelScoop(
    { ...trading, credits: 500 },
    0
  ).state;

  const mockHud: HudSnapshot = {
    phase: 'playing',
    isDocked: false,
    speedMps: 145,
    maxSpeedMps: 240,
    throttle: 0.6,
    cruiseActive: false,
    canEngageCruise: true,
    massLockBodyName: null,
    hull: 88,
    maxHull: 100,
    shield: 75,
    maxShield: 100,
    weaponHeat: 0.25,
    credits: trading.credits,
    cargoUsed: getCargoUsed(trading.cargo),
    cargoCapacity: trading.cargoCapacity,
    fuel: trading.fuel,
    maxFuel: trading.maxFuel,
    currentSystemId: lave.id,
    currentSystemName: lave.name,
    currentSystemEconomy: lave.economy,
    currentSystemSecurity: lave.securityLevel,
    currentSystemFaction: lave.faction,
    currentStationArchetype: lave.stationArchetype,
    currentStationName: lave.stationName,
    currentStellarClass: lave.stellarClass,
    currentAnomalyType: lave.anomalyType,
    currentAnomalyName: lave.anomalyName ?? null,
    gravityPullPct: 0,
    selectedJumpSystemName: sector[1].name,
    selectedJumpDistanceLY: distanceLY(lave, sector[1]),
    canJumpSelected: true,
    autoDockActive: false,
    canAutoDock: false,
    hyperspaceCountdown: null,
    hyperspaceFlash: 0,
    isScoopingFuel: false,
    sunDistanceMeters: 38000,
    shipId: 'courier',
    shipName: 'Kestrel Courier',
    captainName: DEFAULT_CAPTAIN_NAME,
    customShipName: DEFAULT_SHIP_CUSTOM_NAME,
    upgrades: trading.upgrades,
    asteroidsCleared: 2,
    pirateKills: 3,
    combatRank: 'Poor',
    activePirateCount: 0,
    activePatrolCount: 1,
    activeCommercialCount: 1,
    hostileMarkers: [],
    distanceFlownKm: 18.4,
    invertPitch: false,
    mouseSteerEnabled: true,
    mouseSteerActive: false,
    gimbalLocked: false,
    cameraMode: 'cockpit',
    visualQuality: 'high',
    muted: false,
    volume: 0.7,
    voiceEnabled: true,
    target: null,
    waypoints: [
      {
        id: 'station-bay',
        name: lave.stationName,
        kind: 'station',
        distanceMeters: 2200,
        subtitle: lave.faction,
      },
    ],
    lockedWaypointId: 'station-bay',
    docking: {
      distanceMeters: 2200,
      speedMps: 145,
      lateralOffset: 0,
      facingAngleDeg: 0,
      corridorAngleDeg: 0,
      isSpeedSafe: false,
      isCorridorAligned: false,
      isOrientationAligned: false,
      isReadyToDock: false,
      isInsideBay: false,
      statusLabel: 'APPROACH',
    },
    alertMessage: null,
    activeContracts: [],
    bountyHeat: 0,
    patrolScanHail: null,
  };

  const farTarget = sector[sector.length - 1];
  const routePlan = planMultiHopRoute(
    lave,
    farTarget,
    sector,
    trading.fuel,
    trading.maxFuel,
    trading.discoveredSystemIds,
    trading.upgrades.fuelScoop
  );

  const overview = selectNexusOverview({
    hud: mockHud,
    trading,
    systems: sector,
    currentSystem: lave,
    selectedMapSystem: sector[1],
    routeDestSystem: farTarget,
    activeRoutePlan: routePlan,
  });
  assert.equal(overview.vesselInfo.shipName, 'Kestrel Courier');
  assert.equal(overview.vesselStatus.hull, 88);
  assert.equal(overview.vesselStatus.powerCapacitorSupported, false);
  assert.equal(overview.pilotInfo.factionStandings.length, 7);
  assert.equal(overview.systemStatus.nexusOnline, true);
  assert.equal(overview.systemInfo.dockedStationName, null);

  const shipDetails = selectNexusShipDetails(mockHud, trading);
  assert.equal(shipDetails.weaponSystems.cannonCount, 2);
  assert.equal(shipDetails.equipmentSlots.installedCount, 1); // fuelScoop only
  assert.equal(shipDetails.equipmentSlots.availableCount, 3);
  assert.equal(shipDetails.cargoCapacity.used, 6);
  assert.equal(shipDetails.cargoCapacity.remaining, 14);

  const cargo = selectNexusCargoManifest(trading);
  assert.equal(cargo.summary.cargoUsed, 6);
  assert.equal(cargo.summary.totalWeightTons, 6);
  assert.equal(cargo.items.length, 2);
  const foodItem = cargo.items.find((i) => i.id === 'food');
  const salvageItem = cargo.items.find((i) => i.id === 'minerals');
  assert.ok(foodItem && foodItem.avgCostBasis !== null && foodItem.description.length > 10);
  assert.ok(salvageItem && salvageItem.avgCostBasis === null);

  const nav = selectNexusNavigationIntel({
    hud: mockHud,
    trading,
    systems: sector,
    currentSystem: lave,
    selectedMapSystem: sector[1],
    routeDestSystem: farTarget,
    activeRoutePlan: routePlan,
  });
  assert.equal(nav.sectorSummary.totalSystems, 64);
  assert.equal(nav.activeWaypoint?.id, 'station-bay');
  assert.ok(nav.nearbySystems.length >= 5);
  assert.ok(nav.nearbySystems[0].distanceLY <= nav.nearbySystems[1].distanceLY);

  const db = selectNexusDatabase({ systems: sector, currentSystem: lave, trading });
  assert.equal(db.factions.length, 7);
  assert.equal(db.systems.length, 64);
  assert.equal(db.shipClasses.length, 4);

  const laveEntry = db.systems.find((s) => s.id === lave.id)!;
  assert.equal(laveEntry.discovered, true);
  assert.equal(laveEntry.anomalyMasked, false);
  assert.ok(laveEntry.marketQuotes && laveEntry.marketQuotes.length === BASE_COMMODITIES.length);

  const unvisitedEntry = db.systems.find((s) => s.id !== lave.id)!;
  assert.equal(unvisitedEntry.discovered, false);
  assert.equal(unvisitedEntry.anomalyMasked, true);
  assert.equal(unvisitedEntry.stellarClassLabel, null);
  assert.equal(unvisitedEntry.marketQuotes, null);
  assert.match(unvisitedEntry.anomalyStatusLabel, /UNCHARTED/);
});

test('localStorage migrates legacy coriolis_frontier keys to poly_void keys safely once', () => {
  const sector = generateGalaxySector(1984);
  const lave = sector[0];
  const leesti = sector[1];

  const makeMemStorage = () => {
    const mem = new Map<string, string>();
    const storage: StorageLike = {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => {
        mem.set(k, v);
      },
      removeItem: (k) => {
        mem.delete(k);
      },
    };
    return { mem, storage };
  };

  // 1. Migrates legacy save and settings when new keys are absent
  {
    const { mem, storage } = makeMemStorage();
    const legacySave = {
      version: 1,
      savedAt: 1700000000000,
      credits: 425.5,
      cargoCapacity: 20,
      cargo: { minerals: 4 },
      avgCostBasis: {},
      fuel: 5.5,
      maxFuel: 7.0,
      hull: 92,
      maxHull: 100,
      upgrades: { cargoBayTier: 0, pulseLaserMk2: false, shieldBooster: false, fuelScoop: false },
      systemId: leesti.id,
      systemCoords: { x: leesti.x, y: leesti.y },
    };
    const legacySettings = {
      ...DEFAULT_PILOT_SETTINGS,
      invertPitch: true,
      hudTheme: 'amber' as const,
      volume: 0.5,
    };

    mem.set(LEGACY_SAVE_STORAGE_KEY, JSON.stringify(legacySave));
    mem.set(LEGACY_SETTINGS_STORAGE_KEY, JSON.stringify(legacySettings));

    const loadedGame = loadGameFromStorage(sector, storage);
    assert.ok(loadedGame, 'Expected legacy save to migrate and load');
    assert.equal(loadedGame.trading.credits, 425.5);
    assert.equal(loadedGame.system.id, leesti.id);
    assert.equal(mem.has(LEGACY_SAVE_STORAGE_KEY), false);
    assert.ok(mem.get(SAVE_STORAGE_KEY));

    const loadedSettings = loadSettingsFromStorage(storage);
    assert.equal(loadedSettings.invertPitch, true);
    assert.equal(loadedSettings.hudTheme, 'amber');
    assert.equal(loadedSettings.volume, 0.5);
    assert.equal(mem.has(LEGACY_SETTINGS_STORAGE_KEY), false);
    assert.ok(mem.get(SETTINGS_STORAGE_KEY));
  }

  // 2. Does NOT overwrite existing poly_void keys if both old and new exist
  {
    const { mem, storage } = makeMemStorage();
    const oldSave = {
      version: 1,
      savedAt: 1700000000000,
      credits: 100,
      cargoCapacity: 20,
      cargo: {},
      avgCostBasis: {},
      fuel: 7,
      maxFuel: 7,
      hull: 100,
      maxHull: 100,
      upgrades: { cargoBayTier: 0, pulseLaserMk2: false, shieldBooster: false, fuelScoop: false },
      systemId: lave.id,
      systemCoords: { x: lave.x, y: lave.y },
    };
    const newSave = {
      ...oldSave,
      credits: 999,
      systemId: leesti.id,
      systemCoords: { x: leesti.x, y: leesti.y },
    };
    mem.set(LEGACY_SAVE_STORAGE_KEY, JSON.stringify(oldSave));
    mem.set(SAVE_STORAGE_KEY, JSON.stringify(newSave));
    mem.set(LEGACY_SETTINGS_STORAGE_KEY, JSON.stringify({ ...DEFAULT_PILOT_SETTINGS, hudTheme: 'crimson' }));
    mem.set(SETTINGS_STORAGE_KEY, JSON.stringify({ ...DEFAULT_PILOT_SETTINGS, hudTheme: 'emerald' }));

    const loadedGame = loadGameFromStorage(sector, storage)!;
    assert.equal(loadedGame.trading.credits, 999);
    assert.equal(loadedGame.system.id, leesti.id);
    assert.ok(mem.get(LEGACY_SAVE_STORAGE_KEY), 'Legacy save untouched when new key already populated');

    const loadedSettings = loadSettingsFromStorage(storage);
    assert.equal(loadedSettings.hudTheme, 'emerald');
    assert.ok(mem.get(LEGACY_SETTINGS_STORAGE_KEY));
  }

  // 3. Handles blocked/throwing storage safely without throwing
  {
    const throwingStorage: StorageLike = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('SecurityError');
      },
      removeItem: () => {
        throw new Error('SecurityError');
      },
    };
    assert.equal(loadGameFromStorage(sector, throwingStorage), null);
    assert.deepEqual(loadSettingsFromStorage(throwingStorage), DEFAULT_PILOT_SETTINGS);
    assert.equal(loadGameFromStorage(sector, null), null);
    assert.deepEqual(loadSettingsFromStorage(null), DEFAULT_PILOT_SETTINGS);
  }
});

test('versioned save pipeline loads v1, runs v1->v2 migration, preserves too-new saves, and backs up corrupt JSON safely', () => {
  const sector = generateGalaxySector(1984);
  const lave = sector[0];
  const leesti = sector[1];

  const makeMemStorage = () => {
    const mem = new Map<string, string>();
    const storage: StorageLike = {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => {
        mem.set(k, v);
      },
      removeItem: (k) => {
        mem.delete(k);
      },
    };
    return { mem, storage };
  };

  assert.equal(CURRENT_SAVE_VERSION, 2);

  // 1. A current v2 save loads cleanly via loadGameResultFromStorage & loadGameFromStorage
  {
    const { mem, storage } = makeMemStorage();
    const initial = {
      ...createInitialTradingState(lave),
      credits: 312.5,
      cargo: { food: 3 },
      factionReputation: {
        'The Terran Directorate': 45,
      },
      factionHostility: {
        'The Veil': 18,
      },
      careerFlightSec: 420,
    };
    saveGameToStorage(initial, leesti, storage);

    const result = loadGameResultFromStorage(sector, storage);
    assert.equal(result.status, 'ok');
    assert.equal(result.trading.credits, 312.5);
    assert.equal(result.system.id, leesti.id);
    assert.equal(result.trading.cargo.food, 3);
    assert.equal(result.trading.factionReputation?.['The Terran Directorate'], 45);
    assert.equal(result.trading.factionHostility?.['The Veil'], 18);
    assert.equal(result.trading.careerFlightSec, 420);
    assert.equal(mem.has(SAVE_BACKUP_STORAGE_KEY), false);

    const compat = loadGameFromStorage(sector, storage);
    assert.ok(compat);
    assert.equal(compat.trading.credits, 312.5);
  }

  // 2. Old v1 save fixture (lacking factionHostility / careerFlightSec / bountyHeat) migrates cleanly to v2
  {
    const { mem, storage } = makeMemStorage();
    const oldV1Save = {
      version: 1,
      savedAt: 1700000000000,
      sectorSeed: 1984,
      credits: 480,
      cargoCapacity: 20,
      cargo: { minerals: 5 },
      avgCostBasis: { minerals: 24 },
      fuel: 6.5,
      maxFuel: 7.0,
      hull: 90,
      maxHull: 100,
      upgrades: { cargoBayTier: 0, pulseLaserMk2: false, shieldBooster: false, fuelScoop: false },
      systemId: leesti.id,
      systemCoords: { x: leesti.x, y: leesti.y },
    };
    mem.set(SAVE_STORAGE_KEY, JSON.stringify(oldV1Save));

    const migratedV1 = loadGameResultFromStorage(sector, storage);
    assert.equal(migratedV1.status, 'ok');
    assert.equal(migratedV1.migratedFromVersion, 1);
    assert.equal(migratedV1.trading.credits, 480);
    assert.equal(migratedV1.trading.cargo.minerals, 5);
    assert.equal(migratedV1.trading.bountyHeat, 0);
    assert.deepEqual(migratedV1.trading.factionHostility, createInitialFactionHostility());
    assert.equal(
      migratedV1.trading.careerFlightSec,
      SMUGGLING_BALANCE_CONFIG.scan.newPilotGraceSec
    );
  }

  // 2b. Simulated v2 -> v3 migration works end-to-end without changing CURRENT_SAVE_VERSION
  {
    const { storage } = makeMemStorage();
    const initial = {
      ...createInitialTradingState(lave),
      credits: 250,
    };
    saveGameToStorage(initial, lave, storage);

    const testMigrations = {
      2: (v2: Record<string, unknown>) => ({
        ...v2,
        version: 3,
        credits: (v2.credits as number) + 150,
        systemId: leesti.id,
        systemCoords: { x: leesti.x, y: leesti.y },
      }),
    };

    const migrated = loadGameResultFromStorage(sector, storage, {
      targetVersion: 3,
      migrations: testMigrations,
    });
    assert.equal(migrated.status, 'ok');
    assert.equal(migrated.migratedFromVersion, 2);
    assert.equal(migrated.trading.credits, 400);
    assert.equal(migrated.system.id, leesti.id);

    const compatMigrated = loadGameFromStorage(sector, storage, {
      targetVersion: 3,
      migrations: testMigrations,
    });
    assert.ok(compatMigrated);
    assert.equal(compatMigrated.trading.credits, 400);
    assert.equal(compatMigrated.system.id, leesti.id);
  }

  // 3. Save with version higher than current is preserved untouched and reported as "too_new"
  {
    const { mem, storage } = makeMemStorage();
    const futurePayload = JSON.stringify({
      version: CURRENT_SAVE_VERSION + 4,
      savedAt: 1800000000000,
      credits: 9999,
      systemId: leesti.id,
      systemCoords: { x: leesti.x, y: leesti.y },
      upgrades: { cargoBayTier: 0, pulseLaserMk2: false, shieldBooster: false, fuelScoop: false },
    });
    mem.set(SAVE_STORAGE_KEY, futurePayload);

    const result = loadGameResultFromStorage(sector, storage);
    assert.equal(result.status, 'too_new');
    assert.equal(result.savedVersion, CURRENT_SAVE_VERSION + 4);
    assert.equal(result.currentVersion, CURRENT_SAVE_VERSION);
    assert.equal(mem.get(SAVE_STORAGE_KEY), futurePayload);
    assert.equal(mem.has(SAVE_BACKUP_STORAGE_KEY), false);

    // Compatibility loader returns null safely without deleting the future save
    assert.equal(loadGameFromStorage(sector, storage), null);
    assert.equal(mem.get(SAVE_STORAGE_KEY), futurePayload);
  }

  // 4. Missing or non-numeric version is rejected as invalid/corrupt and backed up
  {
    const { mem, storage } = makeMemStorage();
    const missingVer = JSON.stringify({ credits: 500, systemId: lave.id });
    mem.set(SAVE_STORAGE_KEY, missingVer);
    const r1 = loadGameResultFromStorage(sector, storage);
    assert.equal(r1.status, 'corrupt');
    assert.equal(r1.reason, 'invalid_version');
    assert.equal(r1.backedUp, true);
    assert.equal(mem.get(SAVE_BACKUP_STORAGE_KEY), missingVer);

    const stringVer = restoreSaveWithStatus({ version: '1', credits: 500 }, sector);
    assert.equal(stringVer.status, 'corrupt');
    assert.equal(stringVer.reason, 'invalid_version');
  }

  // 5. Corrupted JSON is backed up, does not throw, and existing backup is not overwritten by a second corruption
  {
    const { mem, storage } = makeMemStorage();
    const firstCorrupt = '{"version":1,"credits":100';
    const secondCorrupt = '<<<totally-broken-second-save>>>';

    mem.set(SAVE_STORAGE_KEY, firstCorrupt);
    const firstResult = loadGameResultFromStorage(sector, storage);
    assert.equal(firstResult.status, 'corrupt');
    assert.equal(firstResult.reason, 'invalid_json');
    assert.equal(firstResult.backedUp, true);
    assert.equal(mem.get(SAVE_BACKUP_STORAGE_KEY), firstCorrupt);
    assert.equal(loadGameFromStorage(sector, storage), null);

    // Second corruption must NOT overwrite the existing backup
    mem.set(SAVE_STORAGE_KEY, secondCorrupt);
    const secondResult = loadGameResultFromStorage(sector, storage);
    assert.equal(secondResult.status, 'corrupt');
    assert.equal(secondResult.reason, 'invalid_json');
    assert.equal(secondResult.backedUp, false);
    assert.equal(mem.get(SAVE_BACKUP_STORAGE_KEY), firstCorrupt);
    assert.equal(loadGameFromStorage(sector, storage), null);
  }
});

test('mapViewport zoom toward cursor, pan clamping, fit-route, search ranking, and anti-overlap labels work cleanly', () => {
  const sector = generateGalaxySector(1984);
  const lave = sector[0];
  const leesti = sector[1];

  // 1. Zoom toward cursor keeps the world coordinate pinned under the same normalized screen point
  const rect = { left: 0, top: 0, width: 800, height: 600 };
  const cursorClient = { x: 560, y: 180 };
  const worldBefore = clientToSvgWorld(cursorClient.x, cursorClient.y, rect, DEFAULT_MAP_VIEWPORT);
  const zoomed = zoomMapAtWorldPoint(DEFAULT_MAP_VIEWPORT, 2.0, worldBefore.x, worldBefore.y);
  assert.equal(zoomed.zoom, 2.0);
  const worldAfter = clientToSvgWorld(cursorClient.x, cursorClient.y, rect, zoomed);
  assert.ok(Math.abs(worldAfter.x - worldBefore.x) < 1e-6);
  assert.ok(Math.abs(worldAfter.y - worldBefore.y) < 1e-6);

  // Zooming back to 1 resets to full-sector center, and zoom clamps at MAP_MAX_ZOOM
  const overZoomed = zoomMapAtWorldPoint(zoomed, 20, worldBefore.x, worldBefore.y);
  assert.equal(overZoomed.zoom, MAP_MAX_ZOOM);
  const resetZoomed = zoomMapAtWorldPoint(overZoomed, 0.01, worldBefore.x, worldBefore.y);
  assert.deepEqual(resetZoomed, DEFAULT_MAP_VIEWPORT);
  assert.equal(resetZoomed.zoom, MAP_MIN_ZOOM);

  // 2. Panning clamps safely within sector bounds and keeps icons/labels readable
  const panned = panMapByClientDelta(zoomed, 4000, -4000, rect);
  assert.ok(panned.centerX >= 38 && panned.centerX <= 682);
  assert.ok(panned.centerY >= 38 && panned.centerY <= 502);
  const scales1x = getZoomCompensatedScale(1);
  const scales4x = getZoomCompensatedScale(4);
  assert.equal(scales1x.iconScale, 1);
  assert.equal(scales4x.labelScale, 0.25);
  assert.ok(scales4x.iconScale > 0.25 && scales4x.iconScale < 0.4);

  // 3. Focus system & Fit route frame target systems properly
  const focused = computeFocusViewportForSystem(lave, 1, 2.8);
  assert.equal(focused.zoom, 2.8);
  assert.ok(Math.abs(focused.centerX - toMapSvgX(lave.x)) < 1e-6);
  assert.ok(Math.abs(focused.centerY - toMapSvgY(lave.y)) < 1e-6);

  const farSystem = sector.reduce((best, s) =>
    distanceLY(lave, s) > distanceLY(lave, best) ? s : best
  );
  const plan = planMultiHopRoute(lave, farSystem, sector, 7, 7, ['sys-0'], false);
  if (plan.reachable) {
    const fitted = computeFitRouteViewport(plan.systems);
    const vb = getMapViewBox(fitted);
    for (const s of plan.systems) {
      const sx = toMapSvgX(s.x);
      const sy = toMapSvgY(s.y);
      assert.ok(sx >= vb.x && sx <= vb.x + vb.width, `Route system ${s.name} X outside fitted view`);
      assert.ok(sy >= vb.y && sy <= vb.y + vb.height, `Route system ${s.name} Y outside fitted view`);
    }
  }

  // 4. Search ranks exact/prefix matches before substring matches
  const laveMatches = filterAndRankSearchSystems(
    sector,
    lave.name.toLowerCase(),
    leesti,
    distanceLY
  );
  assert.equal(laveMatches[0].id, lave.id);

  // 5. Adaptive label culling hides unimportant outer labels at zoom=1, reveals more at zoom=3, and avoids overlaps
  const candidates: LabelCandidate[] = sector.map((sys) => {
    const dist = distanceLY(lave, sys);
    return {
      system: sys,
      sx: toMapSvgX(sys.x),
      sy: toMapSvgY(sys.y),
      isCurrent: sys.id === lave.id,
      isSelected: sys.id === leesti.id,
      isHovered: false,
      isOnRoute: false,
      isNextHop: false,
      hasContract: false,
      hasLoggedMarket: sys.id === lave.id,
      canReach: sys.id !== lave.id && dist <= 7,
      inMaxRange: dist <= 7,
      highlightFilteredMatch: false,
      dimmedByFilter: false,
      hasExoticDiscovered: false,
      distLY: dist,
      maxFuel: 7,
    };
  });

  const zoomedOutLabels = selectVisibleSystemLabels(candidates, DEFAULT_MAP_VIEWPORT);
  assert.ok(zoomedOutLabels.has(lave.id));
  assert.ok(zoomedOutLabels.has(leesti.id));
  const farUnlogged = sector.find((s) => distanceLY(lave, s) > 12)!;
  assert.equal(zoomedOutLabels.has(farUnlogged.id), false);

  const zoomedInLabels = selectVisibleSystemLabels(
    candidates,
    computeFocusViewportForSystem(farUnlogged, 3.0, 3.0)
  );
  assert.equal(zoomedInLabels.has(farUnlogged.id), true);
});

test('NEXUS overview reports live flight/autopilot statuses and selectNexusLiveAlert prioritizes threats', () => {
  const sector = generateGalaxySector(1984);
  const lave = sector[0];
  const trading = createInitialTradingState(lave);

  const baseHud: HudSnapshot = {
    phase: 'playing',
    isDocked: false,
    speedMps: 140,
    maxSpeedMps: 215,
    throttle: 0.65,
    cruiseActive: false,
    canEngageCruise: true,
    massLockBodyName: null,
    hull: 90,
    maxHull: 100,
    shield: 100,
    maxShield: 100,
    weaponHeat: 0,
    credits: trading.credits,
    cargoUsed: 0,
    cargoCapacity: trading.cargoCapacity,
    fuel: trading.fuel,
    maxFuel: trading.maxFuel,
    currentSystemId: lave.id,
    currentSystemName: lave.name,
    currentSystemEconomy: lave.economy,
    currentSystemSecurity: lave.securityLevel,
    currentSystemFaction: lave.faction,
    currentStationArchetype: lave.stationArchetype,
    currentStationName: lave.stationName,
    currentStellarClass: lave.stellarClass,
    currentAnomalyType: lave.anomalyType,
    currentAnomalyName: lave.anomalyName ?? null,
    gravityPullPct: 0,
    selectedJumpSystemName: null,
    selectedJumpDistanceLY: null,
    canJumpSelected: false,
    autoDockActive: false,
    canAutoDock: false,
    hyperspaceCountdown: null,
    hyperspaceFlash: 0,
    isScoopingFuel: false,
    sunDistanceMeters: 30000,
    shipId: 'courier',
    shipName: 'Kestrel Courier',
    captainName: DEFAULT_CAPTAIN_NAME,
    customShipName: DEFAULT_SHIP_CUSTOM_NAME,
    upgrades: trading.upgrades,
    asteroidsCleared: 0,
    pirateKills: 0,
    combatRank: 'Harmless',
    activePirateCount: 0,
    activePatrolCount: 0,
    activeCommercialCount: 0,
    hostileMarkers: [],
    distanceFlownKm: 4.2,
    invertPitch: false,
    mouseSteerEnabled: true,
    mouseSteerActive: false,
    gimbalLocked: false,
    cameraMode: 'cockpit',
    visualQuality: 'high',
    muted: false,
    volume: 0.7,
    voiceEnabled: true,
    target: null,
    waypoints: [],
    lockedWaypointId: 'station-bay',
    docking: {
      distanceMeters: 2000,
      speedMps: 140,
      lateralOffset: 0,
      facingAngleDeg: 0,
      corridorAngleDeg: 0,
      isSpeedSafe: false,
      isCorridorAligned: false,
      isOrientationAligned: false,
      isReadyToDock: false,
      isInsideBay: false,
      statusLabel: 'APPROACH',
    },
    alertMessage: null,
    activeContracts: [],
    bountyHeat: 0,
    patrolScanHail: null,
  };

  // Nominal open flight returns null alert and LIVE COURSE status
  assert.equal(selectNexusLiveAlert(baseHud), null);
  const liveOverview = selectNexusOverview({
    hud: baseHud,
    trading,
    systems: sector,
    currentSystem: lave,
    selectedMapSystem: null,
    routeDestSystem: null,
    activeRoutePlan: null,
  });
  assert.equal(liveOverview.systemStatus.links[0].status, 'LIVE COURSE');

  // Auto-Dock & Supercruise report active live modes
  const autoDockOverview = selectNexusOverview({
    hud: { ...baseHud, autoDockActive: true },
    trading,
    systems: sector,
    currentSystem: lave,
    selectedMapSystem: null,
    routeDestSystem: null,
    activeRoutePlan: null,
  });
  assert.equal(autoDockOverview.systemStatus.links[0].status, 'AUTODOCK LIVE');

  const cruiseOverview = selectNexusOverview({
    hud: { ...baseHud, cruiseActive: true },
    trading,
    systems: sector,
    currentSystem: lave,
    selectedMapSystem: null,
    routeDestSystem: null,
    activeRoutePlan: null,
  });
  assert.equal(cruiseOverview.systemStatus.links[0].status, 'CRUISE LIVE');

  // Docked state suppresses flight alerts
  assert.equal(
    selectNexusLiveAlert({
      ...baseHud,
      isDocked: true,
      phase: 'paused',
      hull: 20,
      activePirateCount: 2,
    }),
    null
  );

  // Off-screen hostile pirate detected via waypoints + activePirateCount
  const pirateAlert = selectNexusLiveAlert({
    ...baseHud,
    activePirateCount: 1,
    waypoints: [
      {
        id: 'pirate-1',
        name: 'Viper Raider',
        kind: 'pirate',
        distanceMeters: 1420,
        subtitle: 'Hostile',
      },
    ],
  });
  assert.ok(pirateAlert);
  assert.equal(pirateAlert.severity, 'critical');
  assert.equal(pirateAlert.hostileCount, 1);
  assert.equal(pirateAlert.nearestHostileMeters, 1420);

  // Critical hull overrides all lower warnings
  const hullAlert = selectNexusLiveAlert({
    ...baseHud,
    hull: 28,
    maxHull: 100,
    alertMessage: 'SHIELD HIT -12',
    gravityPullPct: 0.3,
  });
  assert.ok(hullAlert);
  assert.equal(hullAlert.severity, 'critical');
  assert.match(hullAlert.title, /HULL INTEGRITY CRITICAL/);

  // Gravity well pull surfaces warning
  const gravAlert = selectNexusLiveAlert({
    ...baseHud,
    gravityPullPct: 0.25,
  });
  assert.ok(gravAlert);
  assert.equal(gravAlert.severity, 'warning');
  assert.match(gravAlert.title, /GRAVITY WELL/);

  // Informational alert surfaces as info
  const infoAlert = selectNexusLiveAlert({
    ...baseHud,
    alertMessage: 'SCOOPED 1t MINERALS',
  });
  assert.ok(infoAlert);
  assert.equal(infoAlert.severity, 'info');
});

test('visual quality presets scale depth layers monotonically and detect hardware defaults', () => {
  const low = VISUAL_QUALITY_CONFIGS.low;
  const med = VISUAL_QUALITY_CONFIGS.medium;
  const high = VISUAL_QUALITY_CONFIGS.high;

  assert.ok(low.nearDustCount < med.nearDustCount && med.nearDustCount < high.nearDustCount);
  assert.ok(low.midDebrisCount < med.midDebrisCount && med.midDebrisCount < high.midDebrisCount);
  assert.ok(low.midMoteNearCount < med.midMoteNearCount && med.midMoteNearCount < high.midMoteNearCount);
  assert.ok(low.midMoteFarCount < med.midMoteFarCount && med.midMoteFarCount < high.midMoteFarCount);
  assert.ok(low.starLayerCounts[0] < med.starLayerCounts[0] && med.starLayerCounts[0] < high.starLayerCounts[0]);
  assert.ok(low.starStreakLayers < med.starStreakLayers && med.starStreakLayers < high.starStreakLayers);
  assert.ok(low.backdropOctaves < med.backdropOctaves && med.backdropOctaves < high.backdropOctaves);

  assert.equal(detectDefaultVisualQuality(true, 16), 'low');
  assert.equal(detectDefaultVisualQuality(false, 4), 'medium');
  assert.equal(detectDefaultVisualQuality(false, 8), 'high');
});

test('layered star parallax offsets depend only on translation and preserve depth ordering', () => {
  const shipPos = { x: 24000, y: -1200, z: 36000 };
  const inner = computeStarLayerOffset(shipPos, STAR_LAYER_PARALLAX[0]);
  const mid = computeStarLayerOffset(shipPos, STAR_LAYER_PARALLAX[1]);
  const outer = computeStarLayerOffset(shipPos, STAR_LAYER_PARALLAX[2]);

  // Closer layer shifts slightly more relative to ship translation than outer layer
  const innerShift = Math.hypot(shipPos.x - inner.x, shipPos.y - inner.y, shipPos.z - inner.z);
  const midShift = Math.hypot(shipPos.x - mid.x, shipPos.y - mid.y, shipPos.z - mid.z);
  const outerShift = Math.hypot(shipPos.x - outer.x, shipPos.y - outer.y, shipPos.z - outer.z);

  assert.ok(innerShift > midShift && midShift > outerShift && outerShift > 0);
  assert.ok(innerShift < 2000, 'Parallax shift remains subtle relative to 76km+ star sphere');

  // Extreme deep-space travel clamps shift safely so stars never get left behind
  const extreme = computeStarLayerOffset({ x: 5_000_000, y: 0, z: 0 }, STAR_LAYER_PARALLAX[0], 16000);
  assert.equal(Math.round(5_000_000 - extreme.x), 16000);
});

test('per-system far backdrop palettes vary deterministically by economy, faction, and stellar class', () => {
  const sector = generateGalaxySector(1984);
  const lave = sector[0];
  const blackHole = sector.find((s) => s.stellarClass === 'black_hole') ?? sector[1];
  const pulsar = sector.find((s) => s.stellarClass === 'pulsar') ?? sector[2];

  const palA = computeSystemBackdropPalette(lave);
  const palA2 = computeSystemBackdropPalette(lave);
  assert.deepEqual(palA, palA2, 'Backdrop palette must be deterministic for the same system');

  const palBH = computeSystemBackdropPalette(blackHole);
  const palPul = computeSystemBackdropPalette(pulsar);

  assert.notEqual(palA.bandPrimaryHex, palBH.bandPrimaryHex);
  assert.notEqual(palA.bandSecondaryHex, palPul.bandSecondaryHex);
  assert.notEqual(palA.bandTiltX, palBH.bandTiltX);
  assert.ok(palA.bandIntensity > 0.2 && palA.bandIntensity < 0.6);
});

test('distant landmark cues stay invisible up close and maintain a dim readable glow from afar', () => {
  const closePlanet = computeLandmarkCueOpacityAndScale({
    distanceMeters: 3000,
    bodyRadiusMeters: 2200,
    baseScaleMeters: 6160,
    nearFadeStart: 5280,
    nearFadeEnd: 15840,
    maxOpacity: 0.34,
    minAngularFactor: 0.036,
  });
  assert.equal(closePlanet.opacity, 0);

  const farPlanet = computeLandmarkCueOpacityAndScale({
    distanceMeters: 65000,
    bodyRadiusMeters: 2200,
    baseScaleMeters: 6160,
    nearFadeStart: 5280,
    nearFadeEnd: 15840,
    maxOpacity: 0.34,
    minAngularFactor: 0.036,
  });
  assert.equal(farPlanet.opacity, 0.34);
  assert.ok(farPlanet.scale >= 6160);
});

test('high-speed FOV widening and sway respond to speed/cruise/jump and respect reduced motion', () => {
  const idle = computeHighSpeedCameraEffects({
    speedMps: 0,
    maxSpeedMps: 220,
    cruiseBlend: 0,
    warpBoost: 0,
    timeAccum: 4.2,
    reducedMotion: false,
  });
  assert.equal(idle.targetFov, BASE_CAMERA_FOV);
  assert.equal(idle.swayRoll, 0);
  assert.equal(idle.swayPitch, 0);

  const cruise = computeHighSpeedCameraEffects({
    speedMps: 3500,
    maxSpeedMps: 220,
    cruiseBlend: 1,
    warpBoost: 0,
    timeAccum: 1.7,
    reducedMotion: false,
  });
  assert.ok(cruise.targetFov > BASE_CAMERA_FOV + 15);
  assert.ok(Math.abs(cruise.swayRoll) > 0 || Math.abs(cruise.swayPitch) > 0);

  const jump = computeHighSpeedCameraEffects({
    speedMps: 3500,
    maxSpeedMps: 220,
    cruiseBlend: 1,
    warpBoost: 1,
    timeAccum: 1.7,
    reducedMotion: false,
  });
  assert.ok(jump.targetFov > cruise.targetFov);

  const reduced = computeHighSpeedCameraEffects({
    speedMps: 3500,
    maxSpeedMps: 220,
    cruiseBlend: 1,
    warpBoost: 1,
    timeAccum: 1.7,
    reducedMotion: true,
  });
  assert.equal(reduced.targetFov, BASE_CAMERA_FOV);
  assert.equal(reduced.swayPitch, 0);
  assert.equal(reduced.swayYaw, 0);
  assert.equal(reduced.swayRoll, 0);
  assert.equal(reduced.chaseLateral, 0);
  assert.equal(reduced.chaseVertical, 0);
});

test('near space dust streaks stay nearly invisible at rest, fade in smoothly with speed, and peak in cruise/jump', () => {
  assert.equal(VISUAL_QUALITY_CONFIGS.low.nearDustCount, 56);
  assert.equal(VISUAL_QUALITY_CONFIGS.medium.nearDustCount, 96);
  assert.equal(VISUAL_QUALITY_CONFIGS.high.nearDustCount, 130);

  const stationary = computeNearDustParams(0, 0, 0);
  assert.ok(stationary.opacity <= 0.02, 'Stationary dust should be nearly invisible');
  assert.equal(stationary.streakLength, NEAR_DUST_TUNING.stationaryLengthMeters);

  const slowDrift = computeNearDustParams(45, 0, 0);
  const normalTop = computeNearDustParams(220, 0, 0);
  assert.ok(slowDrift.opacity > stationary.opacity && slowDrift.opacity < normalTop.opacity);
  assert.ok(normalTop.opacity <= 0.18, 'Normal flight dust should stay dim and unobtrusive');
  assert.ok(normalTop.streakLength <= 6.5, 'Normal flight dust streaks should stay short');

  const cruise = computeNearDustParams(220, 1, 0);
  const jump = computeNearDustParams(220, 0, 1);
  assert.ok(cruise.opacity >= 0.75 && cruise.streakLength >= 45);
  assert.ok(jump.opacity >= 0.75 && jump.streakLength >= 49);
});

test('mid-distance debris contact scales damage by speed, stays non-lethal, and honors cooldown', () => {
  const base = {
    cruiseActive: false,
    autoDockActive: false,
    isDocked: false,
    inDockingApproach: false,
    stationDistanceM: 4000,
    rockCooldownRemainingSec: 0,
    currentShield: 100,
    currentHull: 100,
    reducedMotion: false,
  };

  // Slow drift -> 0 damage, rock still shatters
  const slowDrift = evaluateDebrisContact({ ...base, speedMps: 18 });
  assert.equal(slowDrift.canTrigger, true);
  assert.equal(slowDrift.shatterRock, true);
  assert.equal(slowDrift.damage, 0);
  assert.ok(slowDrift.cameraTrauma > 0);

  // Mid & top normal speed -> minor increasing damage capped at 6
  const midFlight = evaluateDebrisContact({ ...base, speedMps: 120 });
  const topNormal = evaluateDebrisContact({ ...base, speedMps: 240 });
  assert.ok(midFlight.damage >= 1 && midFlight.damage < topNormal.damage);
  assert.equal(topNormal.damage, DEBRIS_DAMAGE_TUNING.maxImpactDamage);
  assert.ok(topNormal.cameraTrauma > slowDrift.cameraTrauma);

  // Non-lethal guard: rocks never reduce hull below 1 even when shields are down and hull is low
  const lowHull = evaluateDebrisContact({
    ...base,
    speedMps: 240,
    currentShield: 0,
    currentHull: 3,
  });
  assert.equal(lowHull.damage, 2, 'Should leave at least 1 hull remaining');

  const criticalHull = evaluateDebrisContact({
    ...base,
    speedMps: 240,
    currentShield: 0,
    currentHull: 1,
  });
  assert.equal(criticalHull.damage, 0, 'Must never kill ship when hull is already 1');

  // Per-rock cooldown prevents repeated hits
  const cooling = evaluateDebrisContact({
    ...base,
    speedMps: 240,
    rockCooldownRemainingSec: 0.75,
  });
  assert.equal(cooling.canTrigger, false);
  assert.equal(cooling.shatterRock, false);
  assert.equal(cooling.damage, 0);

  // Reduced motion disables camera shake trauma
  const reduced = evaluateDebrisContact({
    ...base,
    speedMps: 240,
    reducedMotion: true,
  });
  assert.equal(reduced.damage, DEBRIS_DAMAGE_TUNING.maxImpactDamage);
  assert.equal(reduced.cameraTrauma, 0);
});

test('mid-distance debris vaporizes harmlessly in Cruise Drive and shatters safely during docking or near stations', () => {
  const base = {
    speedMps: 220,
    cruiseActive: false,
    autoDockActive: false,
    isDocked: false,
    inDockingApproach: false,
    stationDistanceM: 4000,
    rockCooldownRemainingSec: 0,
    currentShield: 100,
    currentHull: 100,
    reducedMotion: false,
  };

  // Cruise Drive vaporizes harmlessly even at 3840 m/s
  const cruise = evaluateDebrisContact({
    ...base,
    speedMps: 3840,
    cruiseActive: true,
  });
  assert.equal(cruise.canTrigger, true);
  assert.equal(cruise.shatterRock, true);
  assert.equal(cruise.vaporizeEffect, true);
  assert.equal(cruise.damage, 0);
  assert.equal(cruise.cameraTrauma, 0);

  // Auto-docking, docking approach, and station perimeter are all damage-free
  const autoDock = evaluateDebrisContact({ ...base, autoDockActive: true });
  const approach = evaluateDebrisContact({ ...base, inDockingApproach: true });
  const nearStation = evaluateDebrisContact({
    ...base,
    stationDistanceM: DEBRIS_DAMAGE_TUNING.stationSafeRadiusM,
  });

  for (const safeCase of [autoDock, approach, nearStation]) {
    assert.equal(safeCase.canTrigger, true);
    assert.equal(safeCase.shatterRock, true);
    assert.equal(safeCase.vaporizeEffect, false);
    assert.equal(safeCase.damage, 0);
    assert.equal(safeCase.cameraTrauma, 0);
  }
});

test('planetary visual quality scales clouds cleanly while keeping lighting and ring drift across all tiers', () => {
  const low = PLANET_VISUAL_QUALITY_CONFIGS.low;
  const med = PLANET_VISUAL_QUALITY_CONFIGS.medium;
  const high = PLANET_VISUAL_QUALITY_CONFIGS.high;

  assert.equal(low.cloudsEnabled, false);
  assert.equal(low.cloudDensityScale, 0);
  assert.ok(low.ringDriftScale > 0 && low.ringWobbleScale > 0 && low.rimGlowScale > 0);

  assert.equal(med.cloudsEnabled, true);
  assert.equal(high.cloudsEnabled, true);
  assert.ok(med.cloudDensityScale > 0 && med.cloudDensityScale < high.cloudDensityScale);
});

test('planet terminator lighting produces crisp day/night contrast, soft twilight peak, and sun-facing rim glow', () => {
  const dayCenter = computePlanetTerminatorResponse(0.85, 0.9, 0.45, 0.3);
  const terminatorEdge = computePlanetTerminatorResponse(0.03, 0.15, 0.45, 0.3);
  const nightLimb = computePlanetTerminatorResponse(-0.65, 0.15, 0.45, 0.3);
  const sunLimb = computePlanetTerminatorResponse(0.65, 0.15, 0.45, 0.3);

  assert.equal(dayCenter.dayFactor, 1);
  assert.equal(nightLimb.dayFactor, 0);
  assert.ok(dayCenter.nightFloor > 0 && dayCenter.nightFloor < 0.12);

  // Twilight glow peaks along the terminator line
  assert.ok(
    terminatorEdge.twilightFactor > dayCenter.twilightFactor &&
      terminatorEdge.twilightFactor > nightLimb.twilightFactor
  );

  // Fresnel rim glow illuminates the sun-facing limb while staying off on the dark night limb
  assert.ok(sunLimb.rimGlowFactor > 0.15);
  assert.equal(nightLimb.rimGlowFactor, 0);
});

test('planet cloud layers and concentric rings animate with differential drift and gentle bounded tilt wobble', () => {
  const terrestrialHigh = computePlanetRotationRates('terrestrial', 1);
  const gasHigh = computePlanetRotationRates('gas_giant', 1);
  const terrestrialLow = computePlanetRotationRates('terrestrial', 0);
  const volcanic = computePlanetRotationRates('volcanic', 1);

  assert.ok(terrestrialHigh.cloudSpinRadPerSec > terrestrialHigh.surfaceSpinRadPerSec);
  assert.ok(gasHigh.cloudSpinRadPerSec > gasHigh.surfaceSpinRadPerSec);
  assert.equal(terrestrialLow.cloudSpinRadPerSec, 0);
  assert.equal(volcanic.cloudSpinRadPerSec, 0);

  const ringT0 = computeRingWobbleAndDrift(0.38, 0.18, 0, 11, 1, 1);
  const ringT1 = computeRingWobbleAndDrift(0.38, 0.18, 12.5, 11, 1, 1);

  // Tilt wobble stays gentle and bounded around base tilts
  assert.ok(Math.abs(ringT1.tiltX - 0.38) < 0.05);
  assert.ok(Math.abs(ringT1.tiltZ - 0.18) < 0.05);

  // Each concentric ring band drifts at a distinct rate (inner fastest, middle retrograde, outer slower)
  const delta0 = ringT1.bandAngles[0] - ringT0.bandAngles[0];
  const delta1 = ringT1.bandAngles[1] - ringT0.bandAngles[1];
  const delta2 = ringT1.bandAngles[2] - ringT0.bandAngles[2];
  assert.ok(delta0 > 0 && delta1 < 0 && delta2 > 0);
  assert.ok(Math.abs(delta0) > Math.abs(delta1) && Math.abs(delta1) > Math.abs(delta2));
});

test('star types and binary companions derive deterministically per seed without colliding system names', () => {
  const sectorA = generateGalaxySector(482910);
  const sectorB = generateGalaxySector(482910);
  assert.equal(sectorA.length, 64);

  // Every system gets an identical starType and binaryCompanion across repeated derivations
  const uniqueNames = new Set(sectorA.map((s) => s.name));
  assert.equal(uniqueNames.size, 64, 'All 64 shuffled system names must remain unique');

  for (let i = 0; i < sectorA.length; i++) {
    assert.equal(sectorA[i].sectorSeed, 482910);
    assert.equal(sectorA[i].starType, sectorB[i].starType);
    assert.deepEqual(sectorA[i].binaryCompanion, sectorB[i].binaryCompanion);
    const rederived = deriveStarProfile(i, sectorA[i].stellarClass, 482910);
    assert.equal(sectorA[i].starType, rederived.starType);
    assert.deepEqual(sectorA[i].binaryCompanion ?? null, rederived.binaryCompanion);
  }

  // Verify diverse star types and binary companions exist across the sector
  const typesPresent = new Set(sectorA.map((s) => s.starType));
  for (const expected of [
    'red_dwarf',
    'orange_star',
    'yellow_star',
    'blue_giant',
    'red_giant',
    'white_dwarf',
    'black_hole',
    'pulsar',
  ] as const) {
    assert.ok(typesPresent.has(expected), `Expected ${expected} in 64-system sector`);
  }

  const binaries = sectorA.filter((s) => Boolean(s.binaryCompanion));
  assert.ok(binaries.length >= 4, 'Expected occasional binary star systems in sector');
  for (const bin of binaries) {
    const comp = bin.binaryCompanion!;
    assert.ok(comp.orbitRadiusMeters >= 60000 && comp.orbitRadiusMeters <= 73000);
    const pos = computeBinaryCompanionPosition(comp, 12);
    assert.ok(Math.abs(pos.y) > 15000, 'Binary companion orbits elevated outside ecliptic');
  }
});

test('star thermal, scoop, and arrival safety radii scale cleanly with star radius across all star types', () => {
  const sector = generateGalaxySector(1984);
  const redGiantSys = sector.find((s) => s.starType === 'red_giant')!;
  const whiteDwarfSys = sector.find((s) => s.starType === 'white_dwarf')!;
  const blueGiantSys = sector.find((s) => s.starType === 'blue_giant')!;
  const blackHoleSys = sector.find((s) => s.stellarClass === 'black_hole')!;

  const rgRadii = computeStarRadii('standard', 'red_giant');
  const wdRadii = computeStarRadii('standard', 'white_dwarf');
  assert.ok(wdRadii.sunRadius < STAR_CATALOG.red_dwarf.radiusMeters);
  assert.ok(rgRadii.sunRadius > STAR_CATALOG.blue_giant.radiusMeters);
  assert.equal(rgRadii.sunThermalRadius - rgRadii.sunRadius, 350);
  assert.equal(rgRadii.sunScoopRadius - rgRadii.sunThermalRadius, 2050);
  assert.equal(wdRadii.sunThermalRadius - wdRadii.sunRadius, 350);
  assert.equal(wdRadii.sunScoopRadius - wdRadii.sunThermalRadius, 2050);

  const rgLayout = generateSystemLayout(redGiantSys);
  const wdLayout = generateSystemLayout(whiteDwarfSys);
  const bgLayout = generateSystemLayout(blueGiantSys);
  const bhLayout = generateSystemLayout(blackHoleSys);

  assert.equal(rgLayout.sunRadius, STAR_CATALOG.red_giant.radiusMeters);
  assert.equal(rgLayout.sunThermalRadius, STAR_CATALOG.red_giant.radiusMeters + 350);
  assert.equal(rgLayout.sunScoopRadius, STAR_CATALOG.red_giant.radiusMeters + 350 + 2050);
  assert.equal(wdLayout.sunRadius, STAR_CATALOG.white_dwarf.radiusMeters);
  assert.equal(bgLayout.sunRadius, STAR_CATALOG.blue_giant.radiusMeters);
  assert.equal(bhLayout.sunScoopRadius, 0);

  // Arrival safety respects scaled Red Giant scoop boundary
  assert.equal(
    isArrivalPositionSafe(rgLayout, { x: rgLayout.sunScoopRadius + 500, y: 0, z: 0 }),
    false
  );
  assert.equal(isArrivalPositionSafe(rgLayout, rgLayout.arrivalPosition), true);
});

test('star map hides star type until discovered and sky/backdrop reflect primary star type', () => {
  const sector = generateGalaxySector(1984);
  const singleSys = sector.find(
    (s) => s.stellarClass === 'standard' && !s.binaryCompanion && s.index > 0
  )!;
  const binarySys = sector.find((s) => Boolean(s.binaryCompanion))!;
  const redDwarfSys = sector.find((s) => s.starType === 'red_dwarf')!;
  const blueGiantSys = sector.find((s) => s.starType === 'blue_giant')!;

  const hidden = getVisibleSystemPhenomena(binarySys, ['sys-0']);
  assert.equal(hidden.isDiscovered, false);
  assert.equal(hidden.stellarLabel, 'Uncharted');

  const revealedSingle = getVisibleSystemPhenomena(singleSys, ['sys-0', singleSys.id]);
  assert.equal(revealedSingle.stellarLabel, STAR_CATALOG[singleSys.starType!].label);

  const revealedBinary = getVisibleSystemPhenomena(binarySys, ['sys-0', binarySys.id]);
  assert.match(revealedBinary.stellarLabel, /^Binary: .+ \+ .+$/);
  assert.equal(revealedBinary.stellarLabel, formatStarTypeLabel(binarySys));

  const voidRed = computeStarSkyVoidHex('red_dwarf', null);
  const voidBlue = computeStarSkyVoidHex('blue_giant', null);
  assert.notEqual(voidRed, voidBlue);

  const palRed = computeSystemBackdropPalette(redDwarfSys);
  const palBlue = computeSystemBackdropPalette(blueGiantSys);
  assert.notEqual(palRed.baseVoidHex, palBlue.baseVoidHex);
  assert.notEqual(palRed.bandSecondaryHex, palBlue.bandSecondaryHex);
  assert.ok(palBlue.bandIntensity > 0.2 && palBlue.bandIntensity < 0.6);
});

test('per-seed randomization varies starter system, names, phenomena, and 3D layout while persisting sectorSeed in saveState', () => {
  const rolledA = rollRandomSectorSeed();
  const rolledB = rollRandomSectorSeed(rolledA);
  assert.ok(rolledA >= 100000 && rolledA <= 999999);
  assert.ok(rolledB >= 100000 && rolledB <= 999999);
  assert.notEqual(rolledA, DEFAULT_SECTOR_SEED);
  assert.notEqual(rolledB, DEFAULT_SECTOR_SEED);
  assert.notEqual(rolledA, rolledB);

  const sampleSeeds = [104219, 284910, 519302, 742815, 883411, 964023];
  const starterNames = new Set<string>();
  const starterEconomies = new Set<string>();
  const starterFactions = new Set<string>();
  const starterStarTypes = new Set<string>();

  for (const seed of sampleSeeds) {
    const sector = generateGalaxySector(seed);
    const starter = sector[0];
    starterNames.add(starter.name);
    starterEconomies.add(starter.economy);
    starterFactions.add(starter.faction);
    starterStarTypes.add(starter.starType!);

    // Safe-spawn guardrails for any randomized starter system
    assert.equal(starter.stellarClass, 'standard');
    assert.equal(starter.anomalyType, null);
    assert.notEqual(starter.securityLevel, 'Anarchy');
    assert.notEqual(starter.faction, 'The Unaligned');

    const reachableNeighbors = sector.filter(
      (s) => canJumpToSystem(starter, s, MAX_JUMP_RANGE_LY).ok
    );
    assert.ok(
      reachableNeighbors.length >= 4,
      `Seed ${seed} starter must have >= 4 reachable neighbors`
    );
    const distinctNeighborEconomies = new Set(reachableNeighbors.map((s) => s.economy));
    assert.ok(
      distinctNeighborEconomies.size >= 3,
      `Seed ${seed} should offer diverse nearby economies`
    );
  }

  assert.ok(starterNames.size >= 4, 'Starter system name should vary across seeds');
  assert.ok(starterEconomies.size >= 3, 'Starter economy should vary across seeds');
  assert.ok(starterFactions.size >= 3, 'Starter faction should vary across seeds');
  assert.ok(starterStarTypes.size >= 3, 'Starter star type should vary across seeds');

  // 3D layout varies across sector seeds
  const sector1 = generateGalaxySector(104219);
  const sector2 = generateGalaxySector(742815);
  const layout1 = generateSystemLayout(sector1[0]);
  const layout2 = generateSystemLayout(sector2[0]);
  assert.notEqual(layout1.planets[0].seed, layout2.planets[0].seed);

  // Save/load round-trip preserves sectorSeed and regenerates identical system
  const mem = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
    removeItem: (k) => {
      mem.delete(k);
    },
  };

  assert.equal(readSavedSectorSeed(mockStorage), null);
  const activeSys = sector1[5];
  const initialTrading = createInitialTradingState(activeSys);
  saveGameToStorage(initialTrading, activeSys, mockStorage);

  const restoredSeed = readSavedSectorSeed(mockStorage);
  assert.equal(restoredSeed, 104219);

  const rebuiltSector = generateGalaxySector(restoredSeed!);
  const loaded = loadGameFromStorage(rebuiltSector, mockStorage)!;
  assert.equal(loaded.sectorSeed, 104219);
  assert.equal(loaded.system.name, activeSys.name);
  assert.equal(loaded.system.faction, activeSys.faction);

  // Legacy saves without sectorSeed default cleanly to DEFAULT_SECTOR_SEED (1984)
  const rawSaved = JSON.parse(mem.get(SAVE_STORAGE_KEY)!) as Record<string, unknown>;
  delete rawSaved.sectorSeed;
  mem.set(SAVE_STORAGE_KEY, JSON.stringify(rawSaved));
  assert.equal(readSavedSectorSeed(mockStorage), DEFAULT_SECTOR_SEED);
});

test('Commander and Ship identity utilities sanitize bounds, roll varied names, and parse seeds cleanly', () => {
  assert.equal(sanitizeCaptainName('   '), DEFAULT_CAPTAIN_NAME);
  assert.equal(sanitizeCaptainName('  Aria   Voss  '), 'Aria Voss');
  assert.equal(
    sanitizeCaptainName('A'.repeat(MAX_IDENTITY_NAME_LENGTH + 12)).length,
    MAX_IDENTITY_NAME_LENGTH
  );

  assert.equal(sanitizeShipCustomName(''), DEFAULT_SHIP_CUSTOM_NAME);
  assert.equal(sanitizeShipCustomName('  Onyx   Kestrel '), 'Onyx Kestrel');

  assert.equal(formatCommanderCallsign('Nadia Reyes'), 'CMDR Nadia Reyes');
  assert.equal(formatCommanderCallsign('CMDR Elena'), 'CMDR Elena');
  assert.equal(formatCommanderCallsign('Captain Vance'), 'Captain Vance');

  const rolledCaptain = rollRandomCaptainName('Elena Vance');
  assert.ok(rolledCaptain.length > 3 && rolledCaptain !== 'Elena Vance');

  const rolledShip = rollRandomShipName('Starlight Runner');
  assert.ok(rolledShip.length > 3 && rolledShip !== 'Starlight Runner');

  const pair = rollRandomCareerIdentity();
  assert.ok(pair.captainName.length > 0 && pair.customShipName.length > 0);

  assert.equal(parseSectorSeedInput('   '), null);
  assert.equal(parseSectorSeedInput('0'), null);
  assert.equal(parseSectorSeedInput('482910'), 482910);
  const phraseSeedA = parseSectorSeedInput('POLY VOID');
  const phraseSeedB = parseSectorSeedInput('POLY VOID');
  const phraseSeedC = parseSectorSeedInput('CORIOLIS');
  assert.ok(phraseSeedA !== null && phraseSeedA >= 100000);
  assert.equal(phraseSeedA, phraseSeedB);
  assert.notEqual(phraseSeedA, phraseSeedC);
});

test('Custom Captain Name and Ship Name persist through saves, ship upgrades, and NEXUS selectors', () => {
  const sector = generateGalaxySector(554321);
  const starter = sector[0];
  const highTechSys =
    sector.find((s) => s.economy === 'High-Tech' && s.techLevel >= 9) ?? sector[1];

  const created = createInitialTradingState(starter, {
    captainName: '  Soren Mercer  ',
    customShipName: '  Halcyon Drift  ',
  });
  assert.equal(created.captainName, 'Soren Mercer');
  assert.equal(created.customShipName, 'Halcyon Drift');

  // Persist & restore with custom identity intact
  const mem = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
    removeItem: (k) => {
      mem.delete(k);
    },
  };
  saveGameToStorage(created, starter, mockStorage);
  const loaded = loadGameFromStorage(sector, mockStorage)!;
  assert.equal(loaded.trading.captainName, 'Soren Mercer');
  assert.equal(loaded.trading.customShipName, 'Halcyon Drift');

  // Legacy saves without captainName / customShipName fall back cleanly
  const rawSaved = JSON.parse(mem.get(SAVE_STORAGE_KEY)!) as Record<string, unknown>;
  delete rawSaved.captainName;
  delete rawSaved.customShipName;
  mem.set(SAVE_STORAGE_KEY, JSON.stringify(rawSaved));
  const legacyLoaded = loadGameFromStorage(sector, mockStorage)!;
  assert.equal(legacyLoaded.trading.captainName, DEFAULT_CAPTAIN_NAME);
  assert.equal(legacyLoaded.trading.customShipName, DEFAULT_SHIP_CUSTOM_NAME);

  // Upgrading hull class preserves the Captain Name and custom Ship Name
  const richState = { ...created, credits: 5000 };
  const upgraded = purchaseShipClass(richState, 'cobra_mk3', highTechSys);
  assert.equal(upgraded.ok, true);
  assert.equal(upgraded.state.shipId, 'cobra_mk3');
  assert.equal(upgraded.state.captainName, 'Soren Mercer');
  assert.equal(upgraded.state.customShipName, 'Halcyon Drift');

  // NEXUS selectors surface customShipName & captainName alongside ship class
  const hudStub: HudSnapshot = {
    phase: 'playing',
    isDocked: false,
    speedMps: 100,
    maxSpeedMps: 245,
    throttle: 0.4,
    cruiseActive: false,
    canEngageCruise: true,
    massLockBodyName: null,
    hull: upgraded.state.hull,
    maxHull: upgraded.state.maxHull,
    shield: upgraded.state.maxHull,
    maxShield: upgraded.state.maxHull,
    weaponHeat: 0,
    credits: upgraded.state.credits,
    cargoUsed: 0,
    cargoCapacity: upgraded.state.cargoCapacity,
    fuel: upgraded.state.fuel,
    maxFuel: upgraded.state.maxFuel,
    currentSystemId: starter.id,
    currentSystemName: starter.name,
    currentSystemEconomy: starter.economy,
    currentSystemSecurity: starter.securityLevel,
    currentSystemFaction: starter.faction,
    currentStationArchetype: starter.stationArchetype,
    currentStationName: starter.stationName,
    currentStellarClass: starter.stellarClass,
    currentAnomalyType: starter.anomalyType,
    currentAnomalyName: starter.anomalyName ?? null,
    gravityPullPct: 0,
    selectedJumpSystemName: null,
    selectedJumpDistanceLY: null,
    canJumpSelected: false,
    autoDockActive: false,
    canAutoDock: false,
    hyperspaceCountdown: null,
    hyperspaceFlash: 0,
    isScoopingFuel: false,
    sunDistanceMeters: 32000,
    shipId: 'cobra_mk3',
    shipName: 'Cobra Mk III',
    captainName: 'Soren Mercer',
    customShipName: 'Halcyon Drift',
    upgrades: upgraded.state.upgrades,
    asteroidsCleared: 0,
    pirateKills: 0,
    combatRank: 'Harmless',
    activePirateCount: 0,
    activePatrolCount: 0,
    activeCommercialCount: 0,
    hostileMarkers: [],
    distanceFlownKm: 1.2,
    invertPitch: false,
    mouseSteerEnabled: true,
    mouseSteerActive: false,
    gimbalLocked: false,
    cameraMode: 'cockpit',
    visualQuality: 'high',
    muted: false,
    volume: 0.7,
    voiceEnabled: true,
    target: null,
    waypoints: [],
    lockedWaypointId: 'station-bay',
    docking: {
      distanceMeters: 4000,
      speedMps: 100,
      lateralOffset: 0,
      facingAngleDeg: 0,
      corridorAngleDeg: 0,
      isSpeedSafe: true,
      isCorridorAligned: false,
      isOrientationAligned: false,
      isReadyToDock: false,
      isInsideBay: false,
      statusLabel: 'APPROACH',
    },
    alertMessage: null,
    activeContracts: [],
    bountyHeat: 0,
    patrolScanHail: null,
  };

  const overview = selectNexusOverview({
    hud: hudStub,
    trading: upgraded.state,
    systems: sector,
    currentSystem: starter,
    selectedMapSystem: null,
    routeDestSystem: null,
    activeRoutePlan: null,
  });
  assert.equal(overview.vesselInfo.customShipName, 'Halcyon Drift');
  assert.equal(overview.vesselInfo.shipClassName, 'Cobra Mk III');
  assert.equal(overview.vesselInfo.captainName, 'Soren Mercer');
  assert.equal(overview.pilotInfo.captainName, 'Soren Mercer');

  const shipDetails = selectNexusShipDetails(hudStub, upgraded.state);
  assert.equal(shipDetails.identification.customShipName, 'Halcyon Drift');
  assert.equal(shipDetails.identification.shipName, 'Cobra Mk III');
  assert.equal(shipDetails.identification.captainName, 'Soren Mercer');
});

test('17-commodity roster, economy specialization, faction specialties, and per-faction legality work accurately', () => {
  assert.equal(BASE_COMMODITIES.length, 17);
  assert.deepEqual([...COMMODITY_CATEGORIES], [
    'Provisions',
    'Materials',
    'Industrial',
    'High-Tech & Luxuries',
    'Contraband',
  ]);
  for (const cat of COMMODITY_CATEGORIES) {
    assert.ok(
      BASE_COMMODITIES.some((c) => c.category === cat),
      `Expected commodities in category ${cat}`
    );
  }

  // Per-faction legality matrix
  assert.equal(getCommodityLegality('narcotics', 'The Terran Directorate', 'coriolis'), 'contraband');
  assert.equal(getCommodityLegality('narcotics', 'The Unaligned', 'freeport'), 'legal');
  assert.equal(getCommodityLegality('narcotics', 'The Terran Directorate', 'freeport'), 'legal');
  assert.equal(getCommodityLegality('veil_resonators', 'The Veil', 'torus'), 'legal');
  assert.equal(
    getCommodityLegality('veil_resonators', 'The Terran Directorate', 'coriolis'),
    'contraband'
  );
  assert.equal(
    getCommodityLegality('veil_resonators', 'The Reach Federation', 'coriolis'),
    'contraband'
  );
  assert.equal(
    getCommodityLegality('volatile_isotopes', 'The Elysian Commonwealth', 'biosphere'),
    'contraband'
  );
  assert.equal(
    getCommodityLegality('volatile_isotopes', 'The Auroran Assembly', 'refinery'),
    'legal'
  );
  assert.equal(getCommodityLegality('encrypted_ai_cores', 'The Veil', 'torus'), 'legal');
  assert.equal(
    getCommodityLegality('encrypted_ai_cores', 'The Corellian Bloc', 'coriolis'),
    'contraband'
  );

  // Faction specialty discounts & premiums
  const elysianMarket = createStationMarket({
    index: 4,
    economy: 'Rich Agricultural',
    techLevel: 7,
    faction: 'The Elysian Commonwealth',
    stationArchetype: 'biosphere',
  });
  const corellianMarket = createStationMarket({
    index: 4,
    economy: 'Rich Agricultural',
    techLevel: 7,
    faction: 'The Corellian Bloc',
    stationArchetype: 'coriolis',
  });
  const elysianVintages = elysianMarket.find((m) => m.id === 'elysian_vintages')!;
  const corellianVintages = corellianMarket.find((m) => m.id === 'elysian_vintages')!;
  assert.ok(
    elysianVintages.price < corellianVintages.price,
    'Elysian Vintages should be cheaper in Elysian space than in Corellian premium demand space'
  );
  assert.equal(elysianVintages.specialtyNote, 'Elysian Reserve Export');

  // Lawful stations stock 0 contraband & block buy/sell; Freeports stock all 17 and allow black-market trade
  const sector = generateGalaxySector(1984);
  const lawfulSys = sector.find((s) => !isFreeportStation(s) && s.faction === 'The Terran Directorate')!;
  const freeportSys = sector.find((s) => isFreeportStation(s))!;
  assert.ok(lawfulSys && freeportSys);

  const lawfulMarket = createStationMarket(lawfulSys, 1);
  assert.equal(lawfulMarket.length, 17);
  assert.equal(lawfulMarket.find((m) => m.id === 'narcotics')!.stock, 0);
  assert.equal(lawfulMarket.find((m) => m.id === 'narcotics')!.legality, 'contraband');

  const freeportMarket = createStationMarket(freeportSys, 1);
  assert.equal(freeportMarket.length, 17);
  assert.ok(freeportMarket.find((m) => m.id === 'narcotics')!.stock >= 2);
  assert.equal(freeportMarket.find((m) => m.id === 'narcotics')!.legality, 'legal');

  const lawfulState = { ...createInitialTradingState(lawfulSys), credits: 2000 };
  const blockedBuy = buyCommodity(lawfulState, 'narcotics', 1);
  assert.equal(blockedBuy.ok, false);
  assert.ok(blockedBuy.error?.includes('contraband'));

  const blockedSell = sellCommodity({ ...lawfulState, cargo: { narcotics: 2 } }, 'narcotics', 1);
  assert.equal(blockedSell.ok, false);
  assert.ok(blockedSell.error?.includes('Freeport'));

  let freeportState = { ...createInitialTradingState(freeportSys), credits: 2000 };
  const boughtNarc = buyCommodity(freeportState, 'narcotics', 2);
  assert.equal(boughtNarc.ok, true);
  assert.equal(boughtNarc.state.cargo.narcotics, 2);
  freeportState = boughtNarc.state;

  const soldNarc = sellCommodity(freeportState, 'narcotics', 1);
  assert.equal(soldNarc.ok, true);
  assert.equal(soldNarc.state.cargo.narcotics, 1);
});

test('patrol cargo scans trigger fairly, resolve all 4 hail options, and bounty heat clears + persists', () => {
  const sector = generateGalaxySector(1984);
  const directorateSys = sector.find(
    (s) => s.faction === 'The Terran Directorate' && s.securityLevel !== 'Anarchy'
  )!;

  // Scan trigger guards & probability scaling
  assert.equal(getPatrolScanTriggerProbability('Anarchy', 80, true), 0);
  assert.ok(
    getPatrolScanTriggerProbability('High Security', 50, true) >
      getPatrolScanTriggerProbability('Low Security', 0, false)
  );
  assert.equal(
    evaluatePatrolScanTrigger({
      securityLevel: 'High Security',
      bountyHeat: 20,
      hasContraband: true,
      distanceMeters: PATROL_SCAN_TRIGGER_RANGE_M + 200,
      scanCooldownRemainingSec: 0,
      activeHailPresent: false,
      isDocked: false,
      autoDockActive: false,
      isHyperspacing: false,
      randomRoll: 0,
    }).shouldTrigger,
    false
  );
  assert.equal(
    evaluatePatrolScanTrigger({
      securityLevel: 'High Security',
      bountyHeat: 20,
      hasContraband: true,
      distanceMeters: 1200,
      scanCooldownRemainingSec: 15,
      activeHailPresent: false,
      isDocked: false,
      autoDockActive: false,
      isHyperspacing: false,
      randomRoll: 0,
    }).shouldTrigger,
    false
  );
  assert.equal(
    evaluatePatrolScanTrigger({
      securityLevel: 'High Security',
      bountyHeat: 20,
      hasContraband: true,
      distanceMeters: 1200,
      scanCooldownRemainingSec: 0,
      activeHailPresent: false,
      isDocked: false,
      autoDockActive: false,
      isHyperspacing: false,
      randomRoll: 0.1,
    }).shouldTrigger,
    true
  );

  // Contraband detection under target faction
  const smugglerState: TradingState = {
    ...createInitialTradingState(directorateSys),
    credits: 1200,
    cargo: { food: 4, narcotics: 3, veil_resonators: 2 },
    avgCostBasis: { food: 16, narcotics: 140, veil_resonators: 160 },
    bountyHeat: 15,
  };
  const flaggedDirectorate = getContrabandInCargo(smugglerState.cargo, 'The Terran Directorate');
  assert.equal(flaggedDirectorate.length, 2);
  const flaggedVeil = getContrabandInCargo(smugglerState.cargo, 'The Veil');
  assert.equal(flaggedVeil.length, 1);
  assert.equal(flaggedVeil[0].commodityId, 'narcotics');

  // 1. Comply with contraband -> confiscates banned cargo, keeps legal food, fines, adds heat, reduces rep
  const complied = resolvePatrolScanAction(
    smugglerState,
    'comply',
    'The Terran Directorate',
    'High Security'
  );
  assert.equal(complied.ok, true);
  assert.equal(complied.hostile, false);
  assert.equal(complied.confiscatedTons, 5);
  assert.ok(complied.finePaid > 0);
  assert.ok(complied.heatDelta > 0);
  assert.equal(complied.state.cargo.food, 4);
  assert.equal(complied.state.cargo.narcotics, undefined);
  assert.equal(complied.state.cargo.veil_resonators, undefined);

  // 2. Comply clean with 0 heat -> rewards +1 rep
  const cleanState: TradingState = {
    ...createInitialTradingState(directorateSys),
    cargo: { food: 5 },
    bountyHeat: 0,
  };
  const cleanComply = resolvePatrolScanAction(
    cleanState,
    'comply',
    'The Terran Directorate',
    'High Security'
  );
  assert.equal(cleanComply.ok, true);
  assert.equal(cleanComply.finePaid, 0);
  assert.equal(cleanComply.factionRepDelta, 1);

  // 3. Dump -> jettisons contraband cleanly with +8 heat, no fine, non-hostile
  const dumped = resolvePatrolScanAction(
    smugglerState,
    'dump',
    'The Terran Directorate',
    'High Security'
  );
  assert.equal(dumped.ok, true);
  assert.equal(dumped.hostile, false);
  assert.equal(dumped.finePaid, 0);
  assert.equal(dumped.dumpedItems.length, 2);
  assert.equal(dumped.state.cargo.food, 4);
  assert.equal(dumped.state.cargo.narcotics, undefined);
  assert.equal(dumped.state.bountyHeat, 23);

  // 4. Pay fine -> keeps contraband, pays fine, does NOT reduce contraband heat; fails cleanly if short on credits
  const shortFine = resolvePatrolScanAction(
    { ...smugglerState, credits: 10 },
    'pay_fine',
    'The Terran Directorate',
    'High Security'
  );
  assert.equal(shortFine.ok, false);

  const paidFine = resolvePatrolScanAction(
    smugglerState,
    'pay_fine',
    'The Terran Directorate',
    'High Security'
  );
  assert.equal(paidFine.ok, true);
  assert.equal(paidFine.hostile, false);
  assert.ok(paidFine.finePaid > 0);
  assert.equal(paidFine.state.cargo.narcotics, 3);
  assert.equal(paidFine.heatDelta, 0);
  assert.equal(paidFine.state.bountyHeat, 15);

  // 5. Run -> turns patrol hostile, keeps cargo, spikes heat (+28), adds hostility (+16), penalizes faction rep (-8)
  const ran = resolvePatrolScanAction(
    {
      ...smugglerState,
      factionReputation: { ...smugglerState.factionReputation, 'The Terran Directorate': 20 },
    },
    'run',
    'The Terran Directorate',
    'High Security'
  );
  assert.equal(ran.ok, true);
  assert.equal(ran.hostile, true);
  assert.equal(ran.state.cargo.narcotics, 3);
  assert.equal(ran.state.bountyHeat, 43);
  assert.equal(ran.state.factionReputation?.['The Terran Directorate'], 12);
  assert.equal(ran.state.factionHostility?.['The Terran Directorate'], 16);

  // Station heat settlement is cheaper at Freeport than at lawful station
  const hotState: TradingState = { ...smugglerState, bountyHeat: 50, credits: 5000 };
  const freeportStatus = getBountyHeatStatus(50, true);
  const lawfulStatus = getBountyHeatStatus(50, false);
  assert.equal(lawfulStatus.label, 'Wanted');
  assert.ok(freeportStatus.clearanceCost < lawfulStatus.clearanceCost);

  const scrubbed = clearBountyHeatAtStation(hotState, {
    faction: 'The Unaligned',
    stationArchetype: 'freeport',
  });
  assert.equal(scrubbed.ok, true);
  assert.equal(scrubbed.cost, freeportStatus.clearanceCost);
  assert.equal(scrubbed.state.bountyHeat, 0);

  // Route legal risk estimator
  const riskDirectorate = computeRouteLegalRisk(
    {
      faction: 'The Terran Directorate',
      stationArchetype: 'coriolis',
      securityLevel: 'High Security',
    },
    { narcotics: 3 },
    40
  );
  assert.equal(riskDirectorate.riskTier, 'Severe');
  assert.equal(riskDirectorate.bannedHeldItems.length, 1);
  assert.ok(riskDirectorate.estimatedFineCr > 0);

  const riskFreeport = computeRouteLegalRisk(
    {
      faction: 'The Unaligned',
      stationArchetype: 'freeport',
      securityLevel: 'Anarchy',
    },
    { narcotics: 3 },
    0
  );
  assert.equal(riskFreeport.isFreeportDest, true);
  assert.equal(riskFreeport.bannedHeldItems.length, 0);
  assert.equal(riskFreeport.riskTier, 'Low');

  // Save/load round-trip preserves bountyHeat and legacy v1 save defaults to 0 after migration
  const mem = new Map<string, string>();
  const mockStorage: StorageLike = {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => {
      mem.set(k, v);
    },
    removeItem: (k) => {
      mem.delete(k);
    },
  };
  saveGameToStorage({ ...smugglerState, bountyHeat: 64 }, directorateSys, mockStorage);
  const loadedHot = loadGameFromStorage(sector, mockStorage)!;
  assert.equal(loadedHot.trading.bountyHeat, 64);

  const rawJson = JSON.parse(mem.get(SAVE_STORAGE_KEY)!) as Record<string, unknown>;
  rawJson.version = 1;
  delete rawJson.bountyHeat;
  delete rawJson.factionHostility;
  delete rawJson.careerFlightSec;
  mem.set(SAVE_STORAGE_KEY, JSON.stringify(rawJson));
  const legacyLoaded = loadGameFromStorage(sector, mockStorage)!;
  assert.equal(legacyLoaded.trading.bountyHeat, 0);
  assert.deepEqual(legacyLoaded.trading.factionHostility, createInitialFactionHostility());
});

test('bounty heat increase, clean comply reduction, progressive clearing, passive decay, and faction-scaled effects', () => {
  const sector = generateGalaxySector(1984);
  const veilSys = sector.find(
    (s) => s.faction === 'The Veil' && s.securityLevel !== 'Anarchy'
  )!;
  const corellianSys = sector.find(
    (s) => s.faction === 'The Corellian Bloc' && s.securityLevel !== 'Anarchy'
  )!;

  // 1. Clamping bounds (0..100)
  assert.equal(clampBountyHeat(-5), 0);
  assert.equal(clampBountyHeat(37.6), 38);
  assert.equal(clampBountyHeat(150), 100);
  assert.equal(clampBountyHeat(Number.NaN), 0);

  // 2. Clean-cargo run adds +20 heat (runCleanHeatGain), +16 hostility, and clamps at 100
  const cleanHoldState: TradingState = {
    ...createInitialTradingState(veilSys),
    credits: 5000,
    cargo: { food: 4 },
    bountyHeat: 0,
  };
  const cleanVeilRun = resolvePatrolScanAction(
    cleanHoldState,
    'run',
    'The Veil',
    'Medium Security'
  );
  assert.equal(cleanVeilRun.ok, true);
  assert.equal(cleanVeilRun.hostile, true);
  assert.equal(cleanVeilRun.heatDelta, SMUGGLING_BALANCE_CONFIG.heat.runCleanHeatGain);
  assert.equal(cleanVeilRun.state.bountyHeat, 20);
  assert.equal(
    cleanVeilRun.state.factionHostility?.['The Veil'],
    SMUGGLING_BALANCE_CONFIG.reputationAndHostility.runHostilityGain
  );

  const cappedRun = resolvePatrolScanAction(
    { ...cleanHoldState, bountyHeat: 88 },
    'run',
    'The Veil',
    'Medium Security'
  );
  assert.equal(cappedRun.state.bountyHeat, 100);
  assert.equal(cappedRun.heatDelta, 12);

  // 3. Unpaid-fine penalty (+8 extra heat) when complying with contraband at 0 credits
  const brokeSmuggler: TradingState = {
    ...cleanHoldState,
    credits: 0,
    cargo: { narcotics: 2 },
    bountyHeat: 0,
  };
  const brokeComply = resolvePatrolScanAction(
    brokeSmuggler,
    'comply',
    'The Terran Directorate',
    'Medium Security'
  );
  assert.equal(brokeComply.finePaid, 0);
  assert.equal(
    brokeComply.heatDelta,
    SMUGGLING_BALANCE_CONFIG.heat.complyContrabandHeatGain +
      SMUGGLING_BALANCE_CONFIG.heat.complyUnpaidFineExtraHeat
  );
  assert.equal(brokeComply.state.bountyHeat, 10);

  // 4. Clean-cargo comply with existing bountyHeat > 0 settles warrant fine and reduces heat by 18
  const wantedCleanState: TradingState = {
    ...cleanHoldState,
    credits: 1000,
    cargo: { food: 2 },
    bountyHeat: 40,
  };
  const expectedCoopWarrant = computePatrolScanFine([], 40, 'High Security').cooperationFineCr;
  assert.equal(expectedCoopWarrant, 391.5);
  const warrantComply = resolvePatrolScanAction(
    wantedCleanState,
    'comply',
    'The Terran Directorate',
    'High Security'
  );
  assert.equal(warrantComply.ok, true);
  assert.equal(warrantComply.finePaid, expectedCoopWarrant);
  assert.equal(warrantComply.heatDelta, -SMUGGLING_BALANCE_CONFIG.heat.complyCleanWarrantReduction);
  assert.equal(warrantComply.state.bountyHeat, 22);
  assert.equal(warrantComply.state.credits, 608.5);

  const lowHeatComply = resolvePatrolScanAction(
    { ...wantedCleanState, bountyHeat: 10 },
    'comply',
    'The Corellian Bloc',
    'Medium Security'
  );
  assert.equal(lowHeatComply.heatDelta, -10);
  assert.equal(lowHeatComply.state.bountyHeat, 0);

  // 5. Progressive station warrant clearance scales meaningfully with high heat & relieves hostility
  assert.equal(getBountyHeatStatus(3, false).clearanceCost, 119);
  assert.equal(getBountyHeatStatus(3, true).clearanceCost, 86);
  const highHeatLawful = getBountyHeatStatus(60, false).clearanceCost;
  const highHeatFreeport = getBountyHeatStatus(60, true).clearanceCost;
  assert.equal(highHeatLawful, 3690);
  assert.equal(highHeatFreeport, 2657);
  assert.ok(highHeatLawful > 2000 && highHeatFreeport > 1500);

  const lawfulCleared = clearBountyHeatAtStation(
    {
      ...cleanHoldState,
      credits: 4000,
      bountyHeat: 60,
      factionHostility: { 'The Corellian Bloc': 35 },
    },
    { faction: 'The Corellian Bloc', stationArchetype: 'coriolis' }
  );
  assert.equal(lawfulCleared.ok, true);
  assert.equal(lawfulCleared.cost, highHeatLawful);
  assert.equal(lawfulCleared.state.bountyHeat, 0);
  assert.equal(lawfulCleared.state.credits, 4000 - highHeatLawful);
  assert.equal(
    lawfulCleared.state.factionHostility?.['The Corellian Bloc'],
    35 - SMUGGLING_BALANCE_CONFIG.clearance.lawfulHostilityRelief
  );

  const lawfulShort = clearBountyHeatAtStation(
    { ...cleanHoldState, credits: 500, bountyHeat: 60 },
    { faction: 'The Corellian Bloc', stationArchetype: 'coriolis' }
  );
  assert.equal(lawfulShort.ok, false);
  assert.equal(lawfulShort.cost, highHeatLawful);
  assert.equal(lawfulShort.state.bountyHeat, 60);

  const zeroHeatClear = clearBountyHeatAtStation(
    { ...cleanHoldState, credits: 500, bountyHeat: 0 },
    { faction: 'The Corellian Bloc', stationArchetype: 'coriolis' }
  );
  assert.equal(zeroHeatClear.ok, false);
  assert.equal(zeroHeatClear.cost, 0);

  // 6. Global heat + faction standing/hostility scaling:
  // Running from The Veil raises global bountyHeat (so Corellian patrols react) AND raises Veil hostility,
  // making Veil space hotter than Corellian space.
  const veilHeat = cleanVeilRun.state.bountyHeat; // 20
  const hotWithVeilState = cleanVeilRun.state;
  assert.ok(
    getPatrolScanTriggerProbability('High Security', veilHeat, false) >
      getPatrolScanTriggerProbability('High Security', 0, false)
  );
  assert.ok(computePatrolScanFine([], veilHeat, 'High Security').estimatedFineCr > 0);

  const baseCorellianRisk = computeRouteLegalRisk(
    {
      faction: 'The Corellian Bloc',
      stationArchetype: 'coriolis',
      securityLevel: 'High Security',
    },
    { food: 4 },
    0
  );
  const hotCorellianRisk = computeRouteLegalRisk(
    {
      faction: 'The Corellian Bloc',
      stationArchetype: 'coriolis',
      securityLevel: 'High Security',
    },
    { food: 4 },
    veilHeat,
    undefined,
    hotWithVeilState
  );
  const hotVeilRisk = computeRouteLegalRisk(
    {
      faction: 'The Veil',
      stationArchetype: 'torus',
      securityLevel: 'High Security',
    },
    { food: 4 },
    veilHeat,
    undefined,
    hotWithVeilState
  );
  assert.ok(hotCorellianRisk.scanChancePct > baseCorellianRisk.scanChancePct);
  assert.ok(hotCorellianRisk.estimatedFineCr > 0);
  assert.equal(hotCorellianRisk.riskTier, 'Moderate');
  assert.ok(
    hotVeilRisk.scanChancePct > hotCorellianRisk.scanChancePct,
    'Wronging The Veil should make Veil space hotter than Corellian space'
  );
  assert.ok(hotVeilRisk.estimatedFineCr > hotCorellianRisk.estimatedFineCr);

  // 7. Bounty heat passive decay (flight, faster docked, hyperspace jump, distress jump, escape pod)
  const flightDecay = applyBountyHeatDecay({ ...cleanHoldState, bountyHeat: 40 }, 120, 'flight');
  assert.equal(flightDecay.heatDelta, -3);
  assert.equal(flightDecay.state.bountyHeat, 37);

  const dockedDecay = applyBountyHeatDecay({ ...cleanHoldState, bountyHeat: 40 }, 120, 'docked');
  assert.equal(dockedDecay.heatDelta, -12);
  assert.equal(dockedDecay.state.bountyHeat, 28);
  assert.ok(Math.abs(dockedDecay.heatDelta) > Math.abs(flightDecay.heatDelta));

  const jumpDecay = applyHyperspaceHeatDecay({ ...cleanHoldState, bountyHeat: 40 }, 1);
  assert.equal(jumpDecay.heatDelta, -SMUGGLING_BALANCE_CONFIG.heatDecay.hyperspaceJumpFlat);
  assert.equal(jumpDecay.state.bountyHeat, 34);

  const hotDistress = applyEmergencyDistressJump(
    { ...cleanHoldState, bountyHeat: 55, credits: 300 },
    corellianSys
  );
  assert.equal(
    hotDistress.state.bountyHeat,
    55 - SMUGGLING_BALANCE_CONFIG.heatDecay.distressJumpFlat
  );

  const hotEject = applyEscapePodEjection({
    ...cleanHoldState,
    hull: 5,
    cargo: { food: 4 },
    bountyHeat: 55,
  });
  assert.equal(
    hotEject.state.bountyHeat,
    55 - SMUGGLING_BALANCE_CONFIG.heatDecay.escapePodFlat
  );
  assert.deepEqual(hotEject.state.cargo, {});
});

test('scan balance ensures non-dominant options, 1.5-2.5x net smuggling margin, and no contraband pay_fine heat reduction', () => {
  const sector = generateGalaxySector(1984);
  const highSecSys = sector.find(
    (s) => s.securityLevel === 'High Security' && s.faction === 'The Elysian Commonwealth'
  )!;
  const lowSecSys = sector.find(
    (s) => s.securityLevel === 'Low Security' && s.faction !== 'The Unaligned'
  )!;

  const sortByCost = <T extends { directCostCr: number }>(arr: T[]) =>
    [...arr].sort((a, b) => a.directCostCr - b.directCostCr);

  // 1. Comply wins on small/cheap contraband at low heat (and clean holds)
  const complyWins = sortByCost(
    measureScanOutcomesForCargo({
      system: highSecSys,
      patrolFaction: highSecSys.faction,
      commodityId: 'volatile_isotopes',
      commodityName: 'Volatile Isotopes',
      quantity: 1,
      buyPricePerTon: 55,
      initialHeat: 0,
    })
  );
  assert.equal(complyWins[0].choice, 'comply');

  // 2. Dump wins when cargo is cheap or warrant fine/heat is high
  const dumpWins = sortByCost(
    measureScanOutcomesForCargo({
      system: highSecSys,
      patrolFaction: highSecSys.faction,
      commodityId: 'volatile_isotopes',
      commodityName: 'Volatile Isotopes',
      quantity: 10,
      buyPricePerTon: 55,
      initialHeat: 60,
    })
  );
  assert.equal(dumpWins[0].choice, 'dump');

  // 3. Pay Fine wins when cargo is valuable, heat is low, and fine is lower than running/pursuit cost
  const payWins = sortByCost(
    measureScanOutcomesForCargo({
      system: lowSecSys,
      patrolFaction: lowSecSys.faction,
      commodityId: 'forbidden_relics',
      commodityName: 'Forbidden Relics',
      quantity: 10,
      buyPricePerTon: 185,
      initialHeat: 0,
      shipSpeedMps: 220,
    })
  );
  assert.equal(payWins[0].choice, 'pay_fine');
  assert.equal(payWins.find((o) => o.choice === 'pay_fine')!.heatDelta, 0);

  // Paying a contraband fine must NEVER reduce existing bounty heat
  const hotContrabandPay = resolvePatrolScanAction(
    {
      ...createInitialTradingState(lowSecSys),
      credits: 10000,
      cargo: { forbidden_relics: 10 },
      bountyHeat: 32,
    },
    'pay_fine',
    lowSecSys.faction,
    lowSecSys.securityLevel
  );
  assert.equal(hotContrabandPay.ok, true);
  assert.equal(hotContrabandPay.heatDelta, 0);
  assert.equal(hotContrabandPay.state.bountyHeat, 32);

  // 4. Run wins for a fast ship with low heat carrying valuable cargo in High Security
  const runWins = sortByCost(
    measureScanOutcomesForCargo({
      system: highSecSys,
      patrolFaction: highSecSys.faction,
      commodityId: 'forbidden_relics',
      commodityName: 'Forbidden Relics',
      quantity: 20,
      buyPricePerTon: 185,
      initialHeat: 0,
      shipSpeedMps: 255,
    })
  );
  assert.equal(runWins[0].choice, 'run');

  // 5. Net expected smuggling ratio across security tiers stays within 1.5x - 2.5x of best legal route
  const snapshots = measureSmugglingBalance(1984, 20);
  for (const snap of snapshots) {
    assert.ok(
      snap.flaggedContrabandSample.contrabandToLegalNetRatio >= 1.5 &&
        snap.flaggedContrabandSample.contrabandToLegalNetRatio <= 2.5,
      `${snap.securityLevel} ratio ${snap.flaggedContrabandSample.contrabandToLegalNetRatio}x outside 1.5-2.5x`
    );
  }

  // 6. Scan probability is capped strictly below previous 0.95 cap and cleans are rare
  assert.ok(SMUGGLING_BALANCE_CONFIG.scan.maxProbabilityCap < 0.95);
  assert.equal(
    getPatrolScanTriggerProbability('High Security', 100, true, { hostility: 100 }),
    SMUGGLING_BALANCE_CONFIG.scan.maxProbabilityCap
  );
  assert.ok(getPatrolScanTriggerProbability('High Security', 0, false) <= 0.06);
  assert.ok(getPatrolScanTriggerProbability('Medium Security', 0, false) <= 0.03);
  assert.ok(getPatrolScanTriggerProbability('Low Security', 0, false) <= 0.02);

  // 7. Timed-out auto-run when heat >= autoRunHeatThreshold adds 0 extra heat
  const autoRunState: TradingState = {
    ...createInitialTradingState(highSecSys),
    cargo: { food: 4 },
    bountyHeat: SMUGGLING_BALANCE_CONFIG.scan.autoRunHeatThreshold,
  };
  const timedOutAutoRun = resolvePatrolScanAction(
    autoRunState,
    'run',
    highSecSys.faction,
    highSecSys.securityLevel,
    { timedOut: true }
  );
  assert.equal(timedOutAutoRun.ok, true);
  assert.equal(timedOutAutoRun.hostile, true);
  assert.equal(timedOutAutoRun.heatDelta, 0);
  assert.equal(
    timedOutAutoRun.state.bountyHeat,
    SMUGGLING_BALANCE_CONFIG.scan.autoRunHeatThreshold
  );
});

test('patrol cooldowns, injectable scan RNG, new-pilot protection, and patrol attack/destroy crime heat work cleanly', () => {
  const sector = generateGalaxySector(1984);
  const startSys = sector[0];

  // Injectable deterministic RNG controls scan rolls cleanly
  const triggerPass = evaluatePatrolScanTrigger({
    securityLevel: 'High Security',
    bountyHeat: 0,
    hasContraband: true,
    distanceMeters: 1200,
    scanCooldownRemainingSec: 0,
    patrolCooldownRemainingSec: 0,
    systemCooldownRemainingSec: 0,
    activeHailPresent: false,
    isDocked: false,
    autoDockActive: false,
    isHyperspacing: false,
    rng: () => 0.25,
  });
  assert.equal(triggerPass.shouldTrigger, true);
  assert.equal(triggerPass.roll, 0.25);

  const triggerFail = evaluatePatrolScanTrigger({
    securityLevel: 'High Security',
    bountyHeat: 0,
    hasContraband: true,
    distanceMeters: 1200,
    scanCooldownRemainingSec: 0,
    patrolCooldownRemainingSec: 0,
    systemCooldownRemainingSec: 0,
    activeHailPresent: false,
    isDocked: false,
    autoDockActive: false,
    isHyperspacing: false,
    rng: () => 0.9,
  });
  assert.equal(triggerFail.shouldTrigger, false);

  // Per-patrol & per-system cooldown guards prevent scan snowballing
  assert.equal(
    evaluatePatrolScanTrigger({
      securityLevel: 'High Security',
      bountyHeat: 80,
      hasContraband: true,
      distanceMeters: 1200,
      scanCooldownRemainingSec: 0,
      patrolCooldownRemainingSec: 12,
      systemCooldownRemainingSec: 0,
      activeHailPresent: false,
      isDocked: false,
      autoDockActive: false,
      isHyperspacing: false,
      rng: () => 0,
    }).shouldTrigger,
    false
  );
  assert.equal(
    evaluatePatrolScanTrigger({
      securityLevel: 'High Security',
      bountyHeat: 80,
      hasContraband: true,
      distanceMeters: 1200,
      scanCooldownRemainingSec: 0,
      patrolCooldownRemainingSec: 0,
      systemCooldownRemainingSec: 5,
      activeHailPresent: false,
      isDocked: false,
      autoDockActive: false,
      isHyperspacing: false,
      rng: () => 0,
    }).shouldTrigger,
    false
  );

  // New pilot grace period in sys-0 blocks scans for first minutes with 0 heat, expires after grace or any heat
  assert.equal(isNewPilotProtected({ systemId: 'sys-0', careerFlightSec: 60, bountyHeat: 0 }), true);
  assert.equal(isNewPilotProtected({ systemId: 'sys-0', careerFlightSec: 220, bountyHeat: 0 }), false);
  assert.equal(isNewPilotProtected({ systemId: 'sys-0', careerFlightSec: 60, bountyHeat: 5 }), false);
  assert.equal(isNewPilotProtected({ systemId: 'sys-1', careerFlightSec: 60, bountyHeat: 0 }), false);
  assert.equal(
    evaluatePatrolScanTrigger({
      securityLevel: 'High Security',
      bountyHeat: 0,
      hasContraband: true,
      distanceMeters: 1200,
      scanCooldownRemainingSec: 0,
      newPilotProtected: true,
      activeHailPresent: false,
      isDocked: false,
      autoDockActive: false,
      isHyperspacing: false,
      rng: () => 0,
    }).shouldTrigger,
    false
  );

  // Consistent crime: attacking & destroying patrols adds heat, hostility, and standing penalties
  const baseCareer: TradingState = {
    ...createInitialTradingState(startSys),
    factionReputation: { 'The Terran Directorate': 40 },
    bountyHeat: 0,
  };
  const attacked = applyPatrolCrimePenalty(baseCareer, 'The Terran Directorate', 'attack');
  assert.equal(attacked.heatDelta, SMUGGLING_BALANCE_CONFIG.heat.patrolAttackHeatGain);
  assert.equal(attacked.state.bountyHeat, SMUGGLING_BALANCE_CONFIG.heat.patrolAttackHeatGain);
  assert.equal(
    attacked.hostilityDelta,
    SMUGGLING_BALANCE_CONFIG.reputationAndHostility.patrolAttackHostilityGain
  );
  assert.equal(
    attacked.state.factionReputation?.['The Terran Directorate'],
    40 - SMUGGLING_BALANCE_CONFIG.reputationAndHostility.patrolAttackRepPenalty
  );

  const destroyed = applyPatrolCrimePenalty(attacked.state, 'The Terran Directorate', 'destroy');
  assert.equal(destroyed.heatDelta, SMUGGLING_BALANCE_CONFIG.heat.patrolDestroyHeatGain);
  assert.equal(destroyed.factionRepDelta, -PATROL_DESTRUCTION_REP_PENALTY);
  assert.equal(
    destroyed.state.bountyHeat,
    SMUGGLING_BALANCE_CONFIG.heat.patrolAttackHeatGain +
      SMUGGLING_BALANCE_CONFIG.heat.patrolDestroyHeatGain
  );
});

test('Step 3 dump-then-scoop preserves illegal status, patrols confiscate dumped pods, and scooping near patrol triggers rescan', () => {
  const sector = generateGalaxySector(1984);
  const directorateSys = sector.find(
    (s) => s.faction === 'The Terran Directorate' && s.securityLevel === 'High Security'
  )!;
  const startState = createInitialTradingState(directorateSys);

  // 1. Scooping salvaged/dumped contraband preserves exact contraband commodity IDs (never laundered)
  for (const illicitId of ['narcotics', 'munitions', 'veil_resonators', 'forbidden_relics', 'encrypted_ai_cores'] as const) {
    const scooped = collectSalvageOre(startState, illicitId, 3, 0);
    assert.equal(scooped.state.cargo[illicitId], 3);
    assert.ok(
      getInFlightPatrolContraband(scooped.state.cargo, 'The Terran Directorate').some(
        (item) => item.commodityId === illicitId
      ),
      `${illicitId} must remain flagged as contraband in hold after scooping`
    );
  }

  // 2. Dumped illegal canisters are intercepted and destroyed by nearby patrols after brief delay
  const tooFresh = evaluatePatrolCanisterInterception({
    canisterPos: { x: 100, y: 0, z: 0 },
    isIllegal: true,
    ageSec: 1.0,
    patrolPos: { x: 500, y: 0, z: 0 },
    patrolDestroyed: false,
  });
  assert.equal(tooFresh.shouldIntercept, false);

  const intercepted = evaluatePatrolCanisterInterception({
    canisterPos: { x: 100, y: 0, z: 0 },
    isIllegal: true,
    ageSec: 4.0,
    patrolPos: { x: 1200, y: 0, z: 0 },
    patrolDestroyed: false,
  });
  assert.equal(intercepted.shouldIntercept, true);

  const legalOreIgnored = evaluatePatrolCanisterInterception({
    canisterPos: { x: 100, y: 0, z: 0 },
    isIllegal: false,
    ageSec: 10.0,
    patrolPos: { x: 500, y: 0, z: 0 },
    patrolDestroyed: false,
  });
  assert.equal(legalOreIgnored.shouldIntercept, false);

  // 3. Scooping illegal pod near a patrol triggers an immediate rescan; scooping far away does not
  const nearRescan = evaluateIllegalCanisterScoop({
    isIllegal: true,
    playerPos: { x: 0, y: 0, z: 0 },
    patrols: [{ id: 'pat-1', position: { x: 900, y: 0, z: 0 }, destroyed: false }],
  });
  assert.equal(nearRescan.shouldTriggerRescan, true);
  assert.equal(nearRescan.witnessingPatrol?.id, 'pat-1');

  const farScoop = evaluateIllegalCanisterScoop({
    isIllegal: true,
    playerPos: { x: 0, y: 0, z: 0 },
    patrols: [{ id: 'pat-1', position: { x: 5200, y: 0, z: 0 }, destroyed: false }],
  });
  assert.equal(farScoop.shouldTriggerRescan, false);
  assert.equal(farScoop.witnessingPatrol, null);
});

test('Phase 1 services registry resolves exact current services across all station archetypes and pre-refactor saves', () => {
  // Only the existing main station structure type is defined right now
  assert.deepEqual(Object.keys(STATION_STRUCTURES), ['orbital_station']);
  const mainStructure = getStationStructureSpec();
  assert.equal(mainStructure.id, DEFAULT_STATION_STRUCTURE_ID);
  assert.equal(typeof mainStructure.label, 'string');
  assert.ok(mainStructure.label.length > 0);
  assert.equal(mainStructure.dockStyle, 'coriolis_bay');
  assert.equal(mainStructure.meshVariant, 'archetype');
  assert.ok(mainStructure.services.length === 8);

  const lawfulServices: ServiceId[] = [
    'market',
    'contracts',
    'shipyard',
    'outfitting',
    'refuel',
    'repair',
    'security',
  ];
  const freeportServices: ServiceId[] = [
    'market',
    'blackMarket',
    'contracts',
    'shipyard',
    'outfitting',
    'refuel',
    'repair',
    'security',
  ];

  const cases: ReadonlyArray<{
    label: string;
    archetype: StationArchetype;
    faction: FactionName;
    expected: ServiceId[];
  }> = [
    {
      label: 'Coriolis Hub under Directorate',
      archetype: 'coriolis',
      faction: 'The Terran Directorate',
      expected: lawfulServices,
    },
    {
      label: 'Coriolis Hub under Corellian Bloc',
      archetype: 'coriolis',
      faction: 'The Corellian Bloc',
      expected: lawfulServices,
    },
    {
      label: 'Torus Citadel under The Veil',
      archetype: 'torus',
      faction: 'The Veil',
      expected: lawfulServices,
    },
    {
      label: 'Torus Citadel under Reach Federation',
      archetype: 'torus',
      faction: 'The Reach Federation',
      expected: lawfulServices,
    },
    {
      label: 'Orbital Refinery under Auroran Assembly',
      archetype: 'refinery',
      faction: 'The Auroran Assembly',
      expected: lawfulServices,
    },
    {
      label: 'Agrarian Biosphere under Elysian Commonwealth',
      archetype: 'biosphere',
      faction: 'The Elysian Commonwealth',
      expected: lawfulServices,
    },
    {
      label: 'Corsair Freeport under The Unaligned',
      archetype: 'freeport',
      faction: 'The Unaligned',
      expected: freeportServices,
    },
    {
      label: 'Coriolis-shaped waystation under The Unaligned still acts as Freeport',
      archetype: 'coriolis',
      faction: 'The Unaligned',
      expected: freeportServices,
    },
    {
      label: 'Explicit freeport archetype grants blackMarket regardless of faction tag',
      archetype: 'freeport',
      faction: 'The Corellian Bloc',
      expected: freeportServices,
    },
  ];

  for (const row of cases) {
    const services = getStationServices(
      { stationArchetype: row.archetype, faction: row.faction },
      { stationArchetype: row.archetype, faction: row.faction }
    );
    assert.deepEqual(services, row.expected, row.label);
    assert.equal(hasStationService(services, 'market'), true, row.label);
    assert.equal(hasStationService(services, 'security'), true, row.label);
    assert.equal(
      hasStationService(services, 'blackMarket'),
      isFreeportStation({ stationArchetype: row.archetype, faction: row.faction }),
      row.label
    );
  }

  // Verify every generated system across the 64-system sector resolves cleanly
  const sector = generateGalaxySector(1984);
  for (const sys of sector) {
    const services = getStationServices(sys, sys);
    assert.equal(resolveStationStructureId(sys), 'orbital_station');
    assert.equal(hasStationService(services, 'blackMarket'), isFreeportStation(sys));
    assert.equal(services.length, isFreeportStation(sys) ? 8 : 7);
  }

  // Verify pre-refactor saves (v1 and v2 without structureId) load unchanged and default structureId
  const freeportSys = sector.find((s) => isFreeportStation(s))!;
  const preRefactorV2Save = {
    version: 2,
    savedAt: 1700000000000,
    sectorSeed: 1984,
    credits: 850.5,
    cargoCapacity: 20,
    cargo: { food: 4, narcotics: 2 },
    avgCostBasis: { food: 14, narcotics: 240 },
    fuel: 6.5,
    maxFuel: 7.0,
    hull: 92,
    maxHull: 100,
    pirateKills: 3,
    shipId: 'courier',
    upgrades: { cargoBayTier: 0, pulseLaserMk2: false, shieldBooster: false, fuelScoop: false },
    systemId: freeportSys.id,
    systemCoords: { x: freeportSys.x, y: freeportSys.y },
    bountyHeat: 18,
  };
  const restoredV2 = restoreSaveWithStatus(preRefactorV2Save, sector);
  assert.equal(restoredV2.status, 'ok');
  if (restoredV2.status === 'ok') {
    assert.equal(restoredV2.trading.structureId, 'orbital_station');
    assert.equal(restoredV2.trading.credits, 850.5);
    assert.equal(restoredV2.trading.cargo.narcotics, 2);
    assert.deepEqual(
      getStationServices(restoredV2.trading, restoredV2.system),
      freeportServices
    );
  }
});

test('Phase 2 pure concourse view builders handle market filters, Freeport split, destination bans, contracts, shipyard/outfitting, and tab gating', () => {
  const sector = generateGalaxySector(1984);
  const lawfulSys = sector.find(
    (s) => s.faction === 'The Terran Directorate' && !isFreeportStation(s)
  )!;
  const freeportSys = sector.find((s) => isFreeportStation(s))!;

  // 1. Tab derivation supports both full stations and restricted service subsets
  assert.deepEqual(
    deriveConcourseTabs({
      services: getStationServices(lawfulSys, lawfulSys),
      activeContractsCount: 2,
      claimableCount: 1,
    }).map((t) => t.label),
    [
      'Commodity Market',
      'Contracts (2 · 1 Ready)',
      'Shipyard / Outfitting',
      'Fuel / Refuel',
      'Status',
    ]
  );

  assert.deepEqual(
    deriveConcourseTabs({
      services: ['refuel', 'repair'],
      activeContractsCount: 3,
      claimableCount: 1,
    }).map((t) => t.id),
    ['refuel', 'status']
  );

  // 2. Lawful market: contraband banned locally, category counts match total market
  const lawfulState: TradingState = {
    ...createInitialTradingState(lawfulSys),
    credits: 5000,
    cargo: { narcotics: 2, food: 3 },
  };
  const lawfulAllView = buildMarketExchangeView({
    trading: lawfulState,
    currentSystem: lawfulSys,
    selectedRouteDestSystem: null,
    categoryFilter: 'All',
    isFreeport: false,
    blackMarketEnabled: false,
  });
  assert.equal(lawfulAllView.blackMarketRows.length, 0);
  assert.equal(lawfulAllView.standardRows.length, lawfulState.market.length);
  assert.equal(
    lawfulAllView.categoryCounts.find((c) => c.category === 'All')?.count,
    lawfulState.market.length
  );

  const narcoticsRow = lawfulAllView.standardRows.find((r) => r.item.id === 'narcotics')!;
  assert.equal(narcoticsRow.isBannedHere, true);
  assert.equal(narcoticsRow.badgeLabel, 'CONTRABAND');
  assert.equal(narcoticsRow.maxBuyable, 0);
  assert.equal(narcoticsRow.canBuyOne, false);
  assert.equal(narcoticsRow.canSell, false);
  assert.equal(narcoticsRow.stockLabel, '0t (Restricted)');

  // 3. Freeport market: contraband splits into highlighted blackMarketRows + destination ban warning
  const freeportState: TradingState = {
    ...createInitialTradingState(freeportSys),
    credits: 5000,
    cargo: { narcotics: 2 },
  };
  const freeportView = buildMarketExchangeView({
    trading: freeportState,
    currentSystem: freeportSys,
    selectedRouteDestSystem: lawfulSys,
    categoryFilter: 'Contraband',
    isFreeport: true,
    blackMarketEnabled: true,
  });
  assert.equal(freeportView.standardRows.length, 0);
  assert.ok(freeportView.blackMarketRows.length > 0);
  const blackNarcotics = freeportView.blackMarketRows.find((r) => r.item.id === 'narcotics')!;
  assert.equal(blackNarcotics.inBlackMarketSection, true);
  assert.equal(blackNarcotics.badgeLabel, 'BLACK MARKET');
  assert.equal(blackNarcotics.isBannedHere, false);
  assert.equal(blackNarcotics.isBannedAtDest, true);
  assert.equal(blackNarcotics.destBannedLabel, `BANNED AT ${lawfulSys.name.toUpperCase()}`);
  assert.equal(blackNarcotics.canSell, true);

  // 4. Security clearance label differs cleanly between Freeport and Lawful
  const lawfulSec = buildSecurityClearanceView(35, 10000, false);
  const freeportSec = buildSecurityClearanceView(35, 10000, true);
  assert.ok(lawfulSec.buttonLabel.startsWith('Settle Warrant ('));
  assert.ok(freeportSec.buttonLabel.startsWith('Scrub ID ('));
  assert.equal(lawfulSec.heat, 35);

  // 5. Contracts, Shipyard, Outfitting, Refuel/Repair, and Status pure view models
  const contractsView = buildContractsBoardView({
    activeContracts: getActiveContracts(lawfulState),
    availableContracts: lawfulState.availableContracts ?? [],
    systemId: lawfulSys.id,
    currentFaction: lawfulSys.faction,
    cargo: lawfulState.cargo,
    factionReputation: lawfulState.factionReputation,
    contractBonusRate: 0.1,
  });
  assert.equal(contractsView.availableCards.length, (lawfulState.availableContracts ?? []).length);

  const shipCards = buildShipyardCardsView({
    currentShipId: lawfulState.shipId,
    upgrades: lawfulState.upgrades,
    credits: lawfulState.credits,
    cargoUsed: getCargoUsed(lawfulState.cargo),
    system: lawfulSys,
    shipyardRebateRate: 0,
  });
  assert.equal(shipCards.length, SHIP_CLASSES.length);
  assert.equal(shipCards.filter((c) => c.isOwned).length, 1);

  const outfitView = buildOutfittingView({
    shipId: lawfulState.shipId,
    upgrades: lawfulState.upgrades,
    credits: lawfulState.credits,
    shipyardRebateRate: 0,
  });
  assert.equal(outfitView.cargoMaxed, false);

  const refuelRepair = buildRefuelRepairView({
    fuel: 3.5,
    maxFuel: 7.0,
    hull: 80,
    maxHull: 100,
    credits: 1000,
    discountRate: 0.1,
  });
  assert.equal(refuelRepair.missingFuel, 3.5);
  assert.equal(refuelRepair.missingHull, 20);
  assert.equal(refuelRepair.discountPct, 10);

  const statusView = buildStatusPanelView({
    economy: lawfulSys.economy,
    techLevel: lawfulSys.techLevel,
    pirateKills: 4,
    cargo: lawfulState.cargo,
    avgCostBasis: lawfulState.avgCostBasis,
    market: lawfulState.market,
    currentFaction: lawfulSys.faction,
    factionReputation: lawfulState.factionReputation,
  });
  assert.equal(statusView.cargoManifestRows.length, 2);
  assert.equal(statusView.factionRows.filter((r) => r.isLocal).length, 1);

  // 6. Pre-refactor v1 save (without structureId or bountyHeat) also loads cleanly
  const preRefactorV1Save = {
    version: 1,
    savedAt: 1690000000000,
    sectorSeed: 1984,
    credits: 412,
    cargoCapacity: 20,
    cargo: { food: 5 },
    avgCostBasis: { food: 12 },
    fuel: 5,
    maxFuel: 7,
    hull: 95,
    maxHull: 100,
    pirateKills: 1,
    shipId: 'courier',
    upgrades: { cargoBayTier: 0, pulseLaserMk2: false, shieldBooster: false, fuelScoop: false },
    systemId: lawfulSys.id,
    systemCoords: { x: lawfulSys.x, y: lawfulSys.y },
  };
  const restoredV1 = restoreSaveWithStatus(preRefactorV1Save, sector);
  assert.equal(restoredV1.status, 'ok');
  if (restoredV1.status === 'ok') {
    assert.equal(restoredV1.trading.structureId, 'orbital_station');
    assert.equal(restoredV1.trading.credits, 412);
    assert.equal(getStationServices(restoredV1.trading, restoredV1.system).length, 7);
  }
});

test('Trading characterization: market generation produces exact literal prices, stock, trends, legality, and specialty notes across 5 systems', () => {
  const sector = generateGalaxySector(1984);
  const expectedBySystem: ReadonlyArray<{
    id: string;
    name: string;
    economy: string;
    techLevel: number;
    faction: FactionName;
    archetype: StationArchetype;
    securityLevel: string;
    rows: ReadonlyArray<readonly [string, number, number, string, string, string | null]>;
  }> = [
    {
      id: 'sys-24',
      name: 'Ophiuchi',
      economy: 'Rich Industrial',
      techLevel: 9,
      faction: 'The Terran Directorate',
      archetype: 'coriolis',
      securityLevel: 'High Security',
      rows: [
        ['food', 22.4, 11, 'up', 'legal', null],
        ['textiles', 28.2, 6, 'up', 'legal', null],
        ['medical_supplies', 76.5, 2, 'up', 'legal', 'Fleet Medical Contract'],
        ['minerals', 34.6, 7, 'up', 'legal', null],
        ['alloys', 31.9, 33, 'down', 'legal', null],
        ['precious_metals', 190.2, 4, 'up', 'legal', 'Directorate Treasury Demand'],
        ['volatile_isotopes', 69.1, 11, 'down', 'legal', null],
        ['machinery', 40.2, 31, 'down', 'legal', null],
        ['cybernetics', 123.4, 31, 'down', 'legal', null],
        ['munitions', 63.8, 0, 'down', 'contraband', null],
        ['computers', 71.4, 26, 'down', 'legal', null],
        ['luxury_goods', 147.4, 20, 'flat', 'legal', null],
        ['elysian_vintages', 206, 7, 'up', 'legal', 'Orbital Diplomatic Demand'],
        ['veil_resonators', 235.9, 0, 'up', 'contraband', null],
        ['narcotics', 395, 0, 'up', 'contraband', null],
        ['encrypted_ai_cores', 245.9, 0, 'flat', 'contraband', null],
        ['forbidden_relics', 404.6, 0, 'up', 'contraband', null],
      ],
    },
    {
      id: 'sys-15',
      name: 'Kaelen',
      economy: 'Rich Industrial',
      techLevel: 8,
      faction: 'The Veil',
      archetype: 'torus',
      securityLevel: 'Medium Security',
      rows: [
        ['food', 22.8, 10, 'up', 'legal', null],
        ['textiles', 29.3, 2, 'up', 'legal', null],
        ['medical_supplies', 56.9, 12, 'flat', 'legal', null],
        ['minerals', 35.4, 10, 'up', 'legal', null],
        ['alloys', 34.4, 30, 'down', 'legal', null],
        ['precious_metals', 150.8, 2, 'up', 'legal', null],
        ['volatile_isotopes', 72, 14, 'down', 'legal', null],
        ['machinery', 45.3, 33, 'down', 'legal', null],
        ['cybernetics', 109.7, 27, 'down', 'legal', null],
        ['munitions', 69.3, 23, 'down', 'legal', null],
        ['computers', 71.5, 30, 'down', 'legal', 'Harmonic Surplus'],
        ['luxury_goods', 135.9, 19, 'flat', 'legal', null],
        ['elysian_vintages', 183.8, 3, 'up', 'legal', null],
        ['veil_resonators', 169.4, 24, 'down', 'legal', 'Veil Array Synthesis'],
        ['narcotics', 363.4, 0, 'up', 'contraband', null],
        ['encrypted_ai_cores', 183.8, 22, 'down', 'legal', 'Veil Enclave Source'],
        ['forbidden_relics', 514.2, 4, 'up', 'legal', 'Veil Collector Premium'],
      ],
    },
    {
      id: 'sys-0',
      name: 'Altair Prime',
      economy: 'Rich Industrial',
      techLevel: 9,
      faction: 'The Elysian Commonwealth',
      archetype: 'biosphere',
      securityLevel: 'High Security',
      rows: [
        ['food', 22.1, 11, 'up', 'legal', 'Commons Subsidy'],
        ['textiles', 26.6, 5, 'up', 'legal', null],
        ['medical_supplies', 53.5, 10, 'flat', 'legal', 'Biosphere Surplus'],
        ['minerals', 37.3, 8, 'up', 'legal', null],
        ['alloys', 28.6, 32, 'down', 'legal', null],
        ['precious_metals', 162.2, 3, 'up', 'legal', null],
        ['volatile_isotopes', 77.3, 0, 'down', 'contraband', null],
        ['machinery', 35.1, 32, 'down', 'legal', null],
        ['cybernetics', 120.2, 0, 'down', 'contraband', null],
        ['munitions', 72.7, 0, 'down', 'contraband', null],
        ['computers', 64.1, 27, 'down', 'legal', null],
        ['luxury_goods', 144.8, 20, 'flat', 'legal', null],
        ['elysian_vintages', 125.8, 28, 'down', 'legal', 'Elysian Reserve Export'],
        ['veil_resonators', 219.7, 10, 'up', 'legal', null],
        ['narcotics', 390.3, 0, 'up', 'contraband', null],
        ['encrypted_ai_cores', 273, 0, 'flat', 'contraband', null],
        ['forbidden_relics', 380.8, 0, 'up', 'contraband', null],
      ],
    },
    {
      id: 'sys-23',
      name: 'Teorge',
      economy: 'Mining',
      techLevel: 8,
      faction: 'The Auroran Assembly',
      archetype: 'refinery',
      securityLevel: 'Low Security',
      rows: [
        ['food', 23.3, 6, 'up', 'legal', null],
        ['textiles', 27.2, 11, 'up', 'legal', null],
        ['medical_supplies', 70.3, 4, 'up', 'legal', null],
        ['minerals', 16.3, 23, 'down', 'legal', null],
        ['alloys', 30.2, 31, 'down', 'legal', null],
        ['precious_metals', 60.3, 32, 'down', 'legal', 'Foundry Extraction Export'],
        ['volatile_isotopes', 49.4, 24, 'down', 'legal', 'Refinery Isotope Surplus'],
        ['machinery', 73.3, 12, 'up', 'legal', 'Assembly Heavy Output'],
        ['cybernetics', 232.8, 10, 'up', 'legal', 'Foundry Augmentation Demand'],
        ['munitions', 114.5, 8, 'up', 'legal', null],
        ['computers', 110.1, 2, 'up', 'legal', null],
        ['luxury_goods', 175.7, 6, 'up', 'legal', null],
        ['elysian_vintages', 200, 11, 'up', 'legal', null],
        ['veil_resonators', 220.5, 14, 'up', 'legal', null],
        ['narcotics', 382, 0, 'up', 'contraband', null],
        ['encrypted_ai_cores', 403, 0, 'up', 'contraband', null],
        ['forbidden_relics', 209.3, 0, 'down', 'contraband', null],
      ],
    },
    {
      id: 'sys-2',
      name: 'Zediso',
      economy: 'Poor Industrial',
      techLevel: 5,
      faction: 'The Unaligned',
      archetype: 'freeport',
      securityLevel: 'Anarchy',
      rows: [
        ['food', 21.4, 2, 'up', 'legal', null],
        ['textiles', 26.9, 13, 'up', 'legal', null],
        ['medical_supplies', 60.7, 20, 'up', 'legal', null],
        ['minerals', 32.4, 16, 'up', 'legal', null],
        ['alloys', 36.4, 23, 'down', 'legal', null],
        ['precious_metals', 102.1, 16, 'flat', 'legal', null],
        ['volatile_isotopes', 75.7, 20, 'flat', 'legal', null],
        ['machinery', 54.9, 26, 'down', 'legal', null],
        ['cybernetics', 128.9, 11, 'flat', 'legal', null],
        ['munitions', 66.4, 31, 'down', 'legal', 'Corsair Armory Surplus'],
        ['computers', 95.1, 19, 'flat', 'legal', null],
        ['luxury_goods', 136.4, 11, 'flat', 'legal', null],
        ['elysian_vintages', 192.6, 12, 'up', 'legal', null],
        ['veil_resonators', 242, 20, 'flat', 'legal', null],
        ['narcotics', 159.9, 20, 'down', 'legal', 'Freeport Black-Market Hub'],
        ['encrypted_ai_cores', 455.4, 4, 'up', 'legal', 'Freeport Black-Market Fence'],
        ['forbidden_relics', 243, 19, 'down', 'legal', 'Freeport Black-Market Hub'],
      ],
    },
  ];

  for (const spec of expectedBySystem) {
    const sys = sector.find((s) => s.id === spec.id)!;
    assert.equal(sys.name, spec.name);
    assert.equal(sys.economy, spec.economy);
    assert.equal(sys.techLevel, spec.techLevel);
    assert.equal(sys.faction, spec.faction);
    assert.equal(sys.stationArchetype, spec.archetype);
    assert.equal(sys.securityLevel, spec.securityLevel);
    const market = createStationMarket(sys, 1);
    assert.deepEqual(
      market.map((m) => [m.id, m.price, m.stock, m.trend, m.legality, m.specialtyNote ?? null]),
      spec.rows,
      `Market mismatch for ${spec.name}`
    );
  }
});

test('Trading characterization: getCommodityLegality matches exact 17x7 faction matrix and Freeport overrides', () => {
  const expectedBannedByFaction: Record<FactionName, readonly string[]> = {
    'The Terran Directorate': [
      'munitions',
      'veil_resonators',
      'narcotics',
      'encrypted_ai_cores',
      'forbidden_relics',
    ],
    'The Auroran Assembly': ['narcotics', 'encrypted_ai_cores', 'forbidden_relics'],
    'The Veil': ['narcotics'],
    'The Elysian Commonwealth': [
      'volatile_isotopes',
      'cybernetics',
      'munitions',
      'narcotics',
      'encrypted_ai_cores',
      'forbidden_relics',
    ],
    'The Corellian Bloc': ['narcotics', 'encrypted_ai_cores', 'forbidden_relics'],
    'The Reach Federation': [
      'munitions',
      'veil_resonators',
      'narcotics',
      'encrypted_ai_cores',
      'forbidden_relics',
    ],
    'The Unaligned': [],
  };

  assert.equal(BASE_COMMODITIES.length, 17);
  for (const faction of CANONICAL_FACTIONS) {
    const expectedSet = new Set(expectedBannedByFaction[faction]);
    for (const comm of BASE_COMMODITIES) {
      assert.equal(
        getCommodityLegality(comm.id, faction, 'coriolis'),
        expectedSet.has(comm.id) ? 'contraband' : 'legal',
        `${faction} x ${comm.id}`
      );
      assert.equal(
        getCommodityLegality(comm.id, faction, 'freeport'),
        'legal',
        `Freeport override for ${faction} x ${comm.id}`
      );
    }
  }
});

test('Trading characterization: buy, buyMax, and sell preserve exact credits, stock, and weighted-average cost basis', () => {
  const sector = generateGalaxySector(1984);
  const ophiuchi = sector.find((s) => s.id === 'sys-24')!;
  const zediso = sector.find((s) => s.id === 'sys-2')!;

  const startState: TradingState = { ...createInitialTradingState(ophiuchi), credits: 1000 };
  const b1 = buyCommodity(startState, 'food', 4);
  assert.equal(b1.ok, true);
  assert.equal(b1.state.credits, 910.4);
  assert.equal(b1.state.cargo.food, 4);
  assert.equal(b1.state.avgCostBasis.food, 22.4);
  assert.equal(b1.state.market.find((m) => m.id === 'food')?.stock, 7);

  const repricedState: TradingState = {
    ...b1.state,
    market: b1.state.market.map((m) => (m.id === 'food' ? { ...m, price: m.price + 5.0 } : m)),
  };
  const b2 = buyCommodity(repricedState, 'food', 6);
  assert.equal(b2.ok, true);
  assert.equal(b2.state.credits, 746);
  assert.equal(b2.state.cargo.food, 10);
  assert.equal(b2.state.avgCostBasis.food, 25.4);

  const bMax = buyMaxCommodity(b2.state, 'textiles');
  assert.equal(bMax.ok, true);
  assert.equal(bMax.quantityBought, 6);
  assert.equal(bMax.state.credits, 576.8);
  assert.equal(bMax.state.cargo.textiles, 6);
  assert.equal(bMax.state.avgCostBasis.textiles, 28.2);

  const sellPart = sellCommodity(
    { ...bMax.state, market: createStationMarket(zediso, 1) },
    'food',
    5
  );
  assert.equal(sellPart.ok, true);
  assert.equal(sellPart.revenue, 107);
  assert.equal(sellPart.netProfit, -20);
  assert.equal(sellPart.state.credits, 683.8);
  assert.equal(sellPart.state.cargo.food, 5);
  assert.equal(sellPart.state.avgCostBasis.food, 25.4);

  const sellAll = sellCommodity(sellPart.state, 'food', 5);
  assert.equal(sellAll.ok, true);
  assert.equal(sellAll.revenue, 107);
  assert.equal(sellAll.netProfit, -20);
  assert.equal(sellAll.state.credits, 790.8);
  assert.equal('food' in sellAll.state.cargo, false);
  assert.equal('food' in sellAll.state.avgCostBasis, false);
});

test('Trading characterization: patrol scan probability, fines, and all four hail resolutions match exact literal values across heat tiers', () => {
  const sector = generateGalaxySector(1984);
  const ophiuchi = sector.find((s) => s.id === 'sys-24')!;

  const expectedProbs = [
    { heat: 0, highClean: 0.06, highContra: 0.34, medContra: 0.31, lowContraHostile: 0.366 },
    { heat: 20, highClean: 0.15, highContra: 0.43, medContra: 0.4, lowContraHostile: 0.477 },
    { heat: 40, highClean: 0.24, highContra: 0.52, medContra: 0.49, lowContraHostile: 0.589 },
    { heat: 75, highClean: 0.397, highContra: 0.678, medContra: 0.648, lowContraHostile: 0.78 },
  ] as const;

  for (const row of expectedProbs) {
    assert.equal(getPatrolScanTriggerProbability('High Security', row.heat, false), row.highClean);
    assert.equal(getPatrolScanTriggerProbability('High Security', row.heat, true), row.highContra);
    assert.equal(getPatrolScanTriggerProbability('Medium Security', row.heat, true), row.medContra);
    assert.equal(
      getPatrolScanTriggerProbability('Low Security', row.heat, true, {
        standingTier: 0,
        hostility: 40,
      }),
      row.lowContraHostile
    );
  }

  const cargoContra = { narcotics: 4, food: 2 };
  const flaggedDir = getInFlightPatrolContraband(cargoContra, 'The Terran Directorate');
  const expectedFines = [
    {
      heat: 0,
      high: { estimatedFineCr: 480.2, heatDeltaIfCaught: 2, cooperationFineCr: 76.8 },
      med: { estimatedFineCr: 314.6, heatDeltaIfCaught: 2, cooperationFineCr: 50.3 },
      low: { estimatedFineCr: 215.3, heatDeltaIfCaught: 2, cooperationFineCr: 34.4 },
      clean: { estimatedFineCr: 0, heatDeltaIfCaught: 0, cooperationFineCr: 0 },
    },
    {
      heat: 20,
      high: { estimatedFineCr: 741.2, heatDeltaIfCaught: 2, cooperationFineCr: 272.6 },
      med: { estimatedFineCr: 485.6, heatDeltaIfCaught: 2, cooperationFineCr: 178.6 },
      low: { estimatedFineCr: 332.3, heatDeltaIfCaught: 2, cooperationFineCr: 122.2 },
      clean: { estimatedFineCr: 261, heatDeltaIfCaught: -18, cooperationFineCr: 195.8 },
    },
    {
      heat: 40,
      high: { estimatedFineCr: 1002.2, heatDeltaIfCaught: 2, cooperationFineCr: 468.3 },
      med: { estimatedFineCr: 656.6, heatDeltaIfCaught: 2, cooperationFineCr: 306.8 },
      low: { estimatedFineCr: 449.3, heatDeltaIfCaught: 2, cooperationFineCr: 209.9 },
      clean: { estimatedFineCr: 522, heatDeltaIfCaught: -18, cooperationFineCr: 391.5 },
    },
    {
      heat: 75,
      high: { estimatedFineCr: 1459, heatDeltaIfCaught: 2, cooperationFineCr: 810.9 },
      med: { estimatedFineCr: 955.9, heatDeltaIfCaught: 2, cooperationFineCr: 531.3 },
      low: { estimatedFineCr: 654, heatDeltaIfCaught: 2, cooperationFineCr: 363.5 },
      clean: { estimatedFineCr: 978.8, heatDeltaIfCaught: -18, cooperationFineCr: 734.1 },
    },
  ] as const;

  for (const row of expectedFines) {
    assert.deepEqual(computePatrolScanFine(flaggedDir, row.heat, 'High Security'), row.high);
    assert.deepEqual(computePatrolScanFine(flaggedDir, row.heat, 'Medium Security'), row.med);
    assert.deepEqual(computePatrolScanFine(flaggedDir, row.heat, 'Low Security'), row.low);
    assert.deepEqual(computePatrolScanFine([], row.heat, 'High Security'), row.clean);
  }

  const expectedOutcomes = [
    {
      heat: 0,
      comply: { finePaid: 76.8, confiscatedTons: 4, heatDelta: 2, repDelta: -3, finalHeat: 2, credits: 4923.2 },
      dump: { heatDelta: 8, finalHeat: 8 },
      pay: { finePaid: 480.2, heatDelta: 0, finalHeat: 0, credits: 4519.8 },
      run: { heatDelta: 28, repDelta: -8, finalHeat: 28, hostility: 16 },
      runTimedOut: { heatDelta: 28, finalHeat: 28 },
    },
    {
      heat: 20,
      comply: { finePaid: 272.6, confiscatedTons: 4, heatDelta: 2, repDelta: -3, finalHeat: 22, credits: 4727.4 },
      dump: { heatDelta: 8, finalHeat: 28 },
      pay: { finePaid: 741.2, heatDelta: 0, finalHeat: 20, credits: 4258.8 },
      run: { heatDelta: 28, repDelta: -8, finalHeat: 48, hostility: 16 },
      runTimedOut: { heatDelta: 28, finalHeat: 48 },
    },
    {
      heat: 40,
      comply: { finePaid: 468.3, confiscatedTons: 4, heatDelta: 2, repDelta: -3, finalHeat: 42, credits: 4531.7 },
      dump: { heatDelta: 8, finalHeat: 48 },
      pay: { finePaid: 1002.2, heatDelta: 0, finalHeat: 40, credits: 3997.8 },
      run: { heatDelta: 28, repDelta: -8, finalHeat: 68, hostility: 16 },
      runTimedOut: { heatDelta: 0, finalHeat: 40 },
    },
  ] as const;

  for (const row of expectedOutcomes) {
    const base: TradingState = {
      ...createInitialTradingState(ophiuchi),
      credits: 5000,
      cargo: { ...cargoContra },
      avgCostBasis: { narcotics: 200, food: 12 },
      bountyHeat: row.heat,
    };

    const comply = resolvePatrolScanAction(base, 'comply', 'The Terran Directorate', 'High Security');
    assert.equal(comply.ok, true);
    assert.equal(comply.hostile, false);
    assert.equal(comply.finePaid, row.comply.finePaid);
    assert.equal(comply.confiscatedTons, row.comply.confiscatedTons);
    assert.equal(comply.heatDelta, row.comply.heatDelta);
    assert.equal(comply.factionRepDelta, row.comply.repDelta);
    assert.equal(comply.state.bountyHeat, row.comply.finalHeat);
    assert.equal(comply.state.credits, row.comply.credits);

    const dump = resolvePatrolScanAction(base, 'dump', 'The Terran Directorate', 'High Security');
    assert.equal(dump.ok, true);
    assert.equal(dump.hostile, false);
    assert.deepEqual(dump.dumpedItems, [{ commodityId: 'narcotics', quantity: 4 }]);
    assert.equal(dump.heatDelta, row.dump.heatDelta);
    assert.equal(dump.state.bountyHeat, row.dump.finalHeat);
    assert.equal(dump.state.cargo.food, 2);

    const pay = resolvePatrolScanAction(base, 'pay_fine', 'The Terran Directorate', 'High Security');
    assert.equal(pay.ok, true);
    assert.equal(pay.hostile, false);
    assert.equal(pay.finePaid, row.pay.finePaid);
    assert.equal(pay.heatDelta, row.pay.heatDelta);
    assert.equal(pay.state.bountyHeat, row.pay.finalHeat);
    assert.equal(pay.state.credits, row.pay.credits);
    assert.equal(pay.state.cargo.narcotics, 4);

    const run = resolvePatrolScanAction(base, 'run', 'The Terran Directorate', 'High Security');
    assert.equal(run.ok, true);
    assert.equal(run.hostile, true);
    assert.equal(run.heatDelta, row.run.heatDelta);
    assert.equal(run.factionRepDelta, row.run.repDelta);
    assert.equal(run.state.bountyHeat, row.run.finalHeat);
    assert.equal(run.state.factionHostility?.['The Terran Directorate'], row.run.hostility);

    const runTimedOut = resolvePatrolScanAction(
      base,
      'run',
      'The Terran Directorate',
      'High Security',
      { timedOut: true }
    );
    assert.equal(runTimedOut.heatDelta, row.runTimedOut.heatDelta);
    assert.equal(runTimedOut.state.bountyHeat, row.runTimedOut.finalHeat);
  }
});

test('Trading characterization: bounty heat status and station clearance match exact costs and hostility relief at lawful vs Freeport stations', () => {
  const sector = generateGalaxySector(1984);
  const ophiuchi = sector.find((s) => s.id === 'sys-24')!;
  const zediso = sector.find((s) => s.id === 'sys-2')!;

  const cases = [
    {
      heat: 0,
      lawfulStatus: { heat: 0, label: 'Clean' as const, clearanceCost: 0 },
      freeportStatus: { heat: 0, label: 'Clean' as const, clearanceCost: 0 },
      clrL: { ok: false, cost: 0, credits: 10000, heat: 0, hostility: 35 },
      clrF: { ok: false, cost: 0, credits: 10000, heat: 0, hostility: 35 },
    },
    {
      heat: 12,
      lawfulStatus: { heat: 12, label: 'Flagged' as const, clearanceCost: 445 },
      freeportStatus: { heat: 12, label: 'Flagged' as const, clearanceCost: 320 },
      clrL: { ok: true, cost: 445, credits: 9555, heat: 0, hostility: 10 },
      clrF: { ok: true, cost: 320, credits: 9680, heat: 0, hostility: 25 },
    },
    {
      heat: 35,
      lawfulStatus: { heat: 35, label: 'Wanted' as const, clearanceCost: 1684 },
      freeportStatus: { heat: 35, label: 'Wanted' as const, clearanceCost: 1212 },
      clrL: { ok: true, cost: 1684, credits: 8316, heat: 0, hostility: 10 },
      clrF: { ok: true, cost: 1212, credits: 8788, heat: 0, hostility: 25 },
    },
    {
      heat: 70,
      lawfulStatus: { heat: 70, label: 'Most Wanted' as const, clearanceCost: 4685 },
      freeportStatus: { heat: 70, label: 'Most Wanted' as const, clearanceCost: 3373 },
      clrL: { ok: true, cost: 4685, credits: 5315, heat: 0, hostility: 10 },
      clrF: { ok: true, cost: 3373, credits: 6627, heat: 0, hostility: 25 },
    },
  ];

  for (const c of cases) {
    assert.deepEqual(getBountyHeatStatus(c.heat, false), c.lawfulStatus);
    assert.deepEqual(getBountyHeatStatus(c.heat, true), c.freeportStatus);

    const initL = createInitialTradingState(ophiuchi);
    const clrL = clearBountyHeatAtStation(
      {
        ...initL,
        credits: 10000,
        bountyHeat: c.heat,
        factionHostility: { ...initL.factionHostility, [ophiuchi.faction]: 35 },
      },
      ophiuchi
    );
    assert.deepEqual(
      {
        ok: clrL.ok,
        cost: clrL.cost,
        credits: clrL.state.credits,
        heat: clrL.state.bountyHeat,
        hostility: clrL.state.factionHostility?.[ophiuchi.faction],
      },
      c.clrL
    );

    const initF = createInitialTradingState(zediso);
    const clrF = clearBountyHeatAtStation(
      {
        ...initF,
        credits: 10000,
        bountyHeat: c.heat,
        factionHostility: { ...initF.factionHostility, [zediso.faction]: 35 },
      },
      zediso
    );
    assert.deepEqual(
      {
        ok: clrF.ok,
        cost: clrF.cost,
        credits: clrF.state.credits,
        heat: clrF.state.bountyHeat,
        hostility: clrF.state.factionHostility?.[zediso.faction],
      },
      c.clrF
    );
  }
});

test('Trading characterization: computeRouteLegalRisk, getSystemTradeHints, and computeTradeMemoryAdvice match exact literal summaries', () => {
  const sector = generateGalaxySector(1984);
  const ophiuchi = sector.find((s) => s.id === 'sys-24')!;
  const kaelen = sector.find((s) => s.id === 'sys-15')!;
  const altair = sector.find((s) => s.id === 'sys-0')!;
  const teorge = sector.find((s) => s.id === 'sys-23')!;
  const zediso = sector.find((s) => s.id === 'sys-2')!;

  assert.deepEqual(computeRouteLegalRisk(ophiuchi, { narcotics: 4 }, 10), {
    scanChancePct: 39,
    riskTier: 'High',
    bannedHeldItems: [
      { commodityId: 'narcotics', commodityName: 'Narcotics', quantity: 4, estimatedValue: 1040 },
    ],
    estimatedFineCr: 610.7,
    heatImpactIfCaught: 2,
    isFreeportDest: false,
  });

  assert.deepEqual(computeRouteLegalRisk(kaelen, { encrypted_ai_cores: 3, narcotics: 2 }, 30), {
    scanChancePct: 45,
    riskTier: 'High',
    bannedHeldItems: [
      { commodityId: 'narcotics', commodityName: 'Narcotics', quantity: 2, estimatedValue: 520 },
    ],
    estimatedFineCr: 413.8,
    heatImpactIfCaught: 2,
    isFreeportDest: false,
  });

  assert.deepEqual(computeRouteLegalRisk(zediso, { narcotics: 5 }, 0), {
    scanChancePct: 1,
    riskTier: 'Low',
    bannedHeldItems: [],
    estimatedFineCr: 0,
    heatImpactIfCaught: 0,
    isFreeportDest: true,
  });

  assert.deepEqual(
    computeRouteLegalRisk(altair, { food: 10 }, 0, {
      commodityId: 'volatile_isotopes',
      quantity: 3,
    }),
    {
      scanChancePct: 34,
      riskTier: 'High',
      bannedHeldItems: [
        {
          commodityId: 'volatile_isotopes',
          commodityName: 'Volatile Isotopes',
          quantity: 3,
          estimatedValue: 252,
        },
      ],
      estimatedFineCr: 159.5,
      heatImpactIfCaught: 2,
      isFreeportDest: false,
    }
  );

  assert.deepEqual(
    getSystemTradeHints(ophiuchi, { food: 4, narcotics: 2 }, { food: 10, narcotics: 200 }),
    {
      bestExports: [
        { id: 'machinery', name: 'Machinery', estimatedPrice: 40.2, factor: 0.62, legality: 'legal' },
        { id: 'alloys', name: 'Alloys', estimatedPrice: 31.9, factor: 0.7, legality: 'legal' },
        { id: 'computers', name: 'Computers', estimatedPrice: 71.4, factor: 0.78, legality: 'legal' },
      ],
      highDemand: [
        { id: 'food', name: 'Food', estimatedPrice: 22.4, factor: 1.42, legality: 'legal' },
        {
          id: 'precious_metals',
          name: 'Precious Metals',
          estimatedPrice: 190.2,
          factor: 1.3,
          legality: 'legal',
          specialtyNote: 'Directorate Treasury Demand',
        },
        { id: 'minerals', name: 'Minerals', estimatedPrice: 34.6, factor: 1.26, legality: 'legal' },
      ],
      cargoQuotes: [
        {
          id: 'narcotics',
          name: 'Narcotics',
          quantity: 2,
          avgCost: 200,
          estimatedPrice: 395,
          deltaPerUnit: 195,
          totalDelta: 390,
          verdict: 'profit',
          legality: 'contraband',
        },
        {
          id: 'food',
          name: 'Food',
          quantity: 4,
          avgCost: 10,
          estimatedPrice: 22.4,
          deltaPerUnit: 12.4,
          totalDelta: 49.6,
          verdict: 'profit',
          legality: 'legal',
        },
      ],
      priceSource: 'estimated',
    }
  );

  assert.deepEqual(
    getSystemTradeHints(zediso, { food: 4, narcotics: 2 }, { food: 10, narcotics: 200 }),
    {
      bestExports: [
        { id: 'machinery', name: 'Machinery', estimatedPrice: 54.9, factor: 0.74, legality: 'legal' },
        { id: 'alloys', name: 'Alloys', estimatedPrice: 36.4, factor: 0.78, legality: 'legal' },
        {
          id: 'munitions',
          name: 'Munitions',
          estimatedPrice: 66.4,
          factor: 0.82,
          legality: 'legal',
          specialtyNote: 'Corsair Armory Surplus',
        },
      ],
      highDemand: [
        { id: 'food', name: 'Food', estimatedPrice: 21.4, factor: 1.34, legality: 'legal' },
        {
          id: 'encrypted_ai_cores',
          name: 'Encrypted AI Cores',
          estimatedPrice: 455.4,
          factor: 1.28,
          legality: 'legal',
          specialtyNote: 'Freeport Black-Market Fence',
        },
        {
          id: 'medical_supplies',
          name: 'Medical Supplies',
          estimatedPrice: 60.7,
          factor: 1.2,
          legality: 'legal',
        },
      ],
      cargoQuotes: [
        {
          id: 'food',
          name: 'Food',
          quantity: 4,
          avgCost: 10,
          estimatedPrice: 21.4,
          deltaPerUnit: 11.4,
          totalDelta: 45.6,
          verdict: 'profit',
          legality: 'legal',
        },
        {
          id: 'narcotics',
          name: 'Narcotics',
          quantity: 2,
          avgCost: 200,
          estimatedPrice: 159.9,
          deltaPerUnit: -40.1,
          totalDelta: -80.2,
          verdict: 'loss',
          legality: 'legal',
        },
      ],
      priceSource: 'estimated',
    }
  );

  const visited = {
    [ophiuchi.id]: createVisitedMarketRecord(ophiuchi, createStationMarket(ophiuchi, 1), 1000),
    [teorge.id]: createVisitedMarketRecord(teorge, createStationMarket(teorge, 1), 1000),
    [zediso.id]: createVisitedMarketRecord(zediso, createStationMarket(zediso, 1), 1000),
  };
  const mem = computeTradeMemoryAdvice(ophiuchi, visited);
  assert.equal(mem.localPriceSource, 'logged');
  assert.equal(mem.visitedStationCount, 3);
  assert.deepEqual(mem.bestImportToHere, [
    {
      commodityId: 'precious_metals',
      commodityName: 'Precious Metals',
      direction: 'import_to_here',
      partnerSystemId: 'sys-23',
      partnerSystemName: 'Teorge',
      localPrice: 190.2,
      partnerPrice: 60.3,
      profitPerTon: 129.9,
      localPriceSource: 'logged',
      localLegality: 'legal',
    },
    {
      commodityId: 'precious_metals',
      commodityName: 'Precious Metals',
      direction: 'import_to_here',
      partnerSystemId: 'sys-2',
      partnerSystemName: 'Zediso',
      localPrice: 190.2,
      partnerPrice: 102.1,
      profitPerTon: 88.1,
      localPriceSource: 'logged',
      localLegality: 'legal',
    },
    {
      commodityId: 'volatile_isotopes',
      commodityName: 'Volatile Isotopes',
      direction: 'import_to_here',
      partnerSystemId: 'sys-23',
      partnerSystemName: 'Teorge',
      localPrice: 69.1,
      partnerPrice: 49.4,
      profitPerTon: 19.7,
      localPriceSource: 'logged',
      localLegality: 'legal',
    },
  ]);
  assert.deepEqual(mem.bestExportFromHere, [
    {
      commodityId: 'cybernetics',
      commodityName: 'Cybernetics',
      direction: 'export_from_here',
      partnerSystemId: 'sys-23',
      partnerSystemName: 'Teorge',
      localPrice: 123.4,
      partnerPrice: 232.8,
      profitPerTon: 109.4,
      localPriceSource: 'logged',
      localLegality: 'legal',
    },
    {
      commodityId: 'computers',
      commodityName: 'Computers',
      direction: 'export_from_here',
      partnerSystemId: 'sys-23',
      partnerSystemName: 'Teorge',
      localPrice: 71.4,
      partnerPrice: 110.1,
      profitPerTon: 38.7,
      localPriceSource: 'logged',
      localLegality: 'legal',
    },
    {
      commodityId: 'machinery',
      commodityName: 'Machinery',
      direction: 'export_from_here',
      partnerSystemId: 'sys-23',
      partnerSystemName: 'Teorge',
      localPrice: 40.2,
      partnerPrice: 73.3,
      profitPerTon: 33.1,
      localPriceSource: 'logged',
      localLegality: 'legal',
    },
  ]);
});

test('Customs Outpost Phase 1: registry, eligibility by security/faction, and deterministic non-overlapping placement across all 64 systems', () => {
  // 1. Registry defines customs_outpost with security-only service, while main orbital_station is unchanged
  assert.deepEqual(STRUCTURE_REGISTRY.customs_outpost.services, ['security']);
  assert.equal(STRUCTURE_REGISTRY.customs_outpost.meshVariant, 'customs_outpost');
  assert.equal(STRUCTURE_REGISTRY.customs_outpost.dockStyle, 'outpost_bay');
  assert.equal(getStationStructureSpec('customs_outpost').id, 'customs_outpost');

  const sector = generateGalaxySector(1984);
  const sectorRepeat = generateGalaxySector(1984);
  assert.equal(sector.length, 64);

  let highTotal = 0;
  let highWithOutpost = 0;
  let medTotal = 0;
  let medWithOutpost = 0;
  let lowWithOutpost = 0;
  let anarchyWithOutpost = 0;
  let freeportWithOutpost = 0;

  for (let i = 0; i < sector.length; i++) {
    const sys = sector[i];
    const sysRepeat = sectorRepeat[i];
    const has = hasCustomsOutpost(sys);
    // Determinism across repeated runs
    assert.equal(has, hasCustomsOutpost(sysRepeat));

    // Services at customs_outpost are always strictly ['security'], even if called with Freeport context
    assert.deepEqual(getStationServices({ structureId: 'customs_outpost' }, sys), ['security']);

    // Main station services remain completely unchanged
    const mainServices = getStationServices({ structureId: 'orbital_station' }, sys);
    assert.equal(mainServices.length, isFreeportStation(sys) ? 8 : 7);

    // Track eligibility rules
    if (isFreeportStation(sys) || sys.faction === 'The Unaligned') {
      assert.equal(has, false, `Freeport/Unaligned system ${sys.name} must not have an outpost`);
      if (has) freeportWithOutpost++;
    } else if (sys.securityLevel === 'High Security') {
      highTotal++;
      assert.equal(has, true, `Lawful High Security system ${sys.name} must always have an outpost`);
      if (has) highWithOutpost++;
    } else if (sys.securityLevel === 'Medium Security') {
      medTotal++;
      if (has) medWithOutpost++;
    } else if (sys.securityLevel === 'Low Security') {
      assert.equal(has, false, `Low Security system ${sys.name} must not have an outpost`);
      if (has) lowWithOutpost++;
    } else if (sys.securityLevel === 'Anarchy') {
      assert.equal(has, false, `Anarchy system ${sys.name} must not have an outpost`);
      if (has) anarchyWithOutpost++;
    }

    const structures = getSystemStructures(sys);
    assert.equal(structures[0].id, 'orbital_station');
    assert.equal(structures.length, has ? 2 : 1);

    const layout = generateSystemLayout(sys);
    const placement = getSystemOutpostPlacement(sys, layout);
    const placementRepeat = getSystemOutpostPlacement(sysRepeat, generateSystemLayout(sysRepeat));

    if (has) {
      assert.ok(placement, `Expected placement for ${sys.name}`);
      assert.deepEqual(placement, placementRepeat, `Placement must be deterministic for ${sys.name}`);
      assert.equal(placement.name, getCustomsOutpostDisplayName(sys));
      assert.equal(
        isOutpostPositionSafe(layout, placement.position),
        true,
        `Outpost placement overlaps obstacle in ${sys.name}`
      );
      const distToStation = Math.hypot(
        placement.position.x - layout.stationPosition.x,
        placement.position.y - layout.stationPosition.y,
        placement.position.z - layout.stationPosition.z
      );
      assert.ok(
        distToStation >= OUTPOST_CONFIG.mainStationMinClearanceM,
        `Outpost too close to main station in ${sys.name}: ${distToStation}m`
      );
      assert.equal(isInsideCustomsZone(placement.position, placement.position), true);
      assert.equal(isInsideCustomsZone(layout.stationPosition, placement.position), false);
      assert.equal(resolveDockedStructureForSystem(sys, 'customs_outpost'), 'customs_outpost');
    } else {
      assert.equal(placement, null);
      assert.equal(resolveDockedStructureForSystem(sys, 'customs_outpost'), 'orbital_station');
    }
  }

  assert.equal(highWithOutpost, highTotal);
  assert.ok(highTotal > 0, 'Sector should have lawful High Security systems');
  assert.ok(medTotal > 0, 'Sector should have lawful Medium Security systems');
  assert.ok(medWithOutpost > 0 && medWithOutpost < medTotal, 'Medium Security should split deterministically');
  assert.equal(lowWithOutpost, 0);
  assert.equal(anarchyWithOutpost, 0);
  assert.equal(freeportWithOutpost, 0);

  // Injectable RNG test for Medium Security eligibility
  const medLawful = sector.find(
    (s) => s.securityLevel === 'Medium Security' && s.faction !== 'The Unaligned' && !isFreeportStation(s)
  )!;
  assert.equal(hasCustomsOutpost(medLawful, () => 0.1), true);
  assert.equal(hasCustomsOutpost(medLawful, () => 0.9), false);
});

test('Customs Outpost Phase 2: save/load preserves docked structureId at both structures, falls back if outpost absent, and keeps legacy saves intact', () => {
  const sector = generateGalaxySector(1984);
  const outpostSys = sector.find((s) => hasCustomsOutpost(s))!;
  const noOutpostSys = sector.find((s) => !hasCustomsOutpost(s))!;
  assert.ok(outpostSys, 'Need a system with a Customs Outpost');
  assert.ok(noOutpostSys, 'Need a system without a Customs Outpost');

  // 1. Save & restore while docked at Customs Outpost
  const dockedOutpostState: TradingState = {
    ...createInitialTradingState(outpostSys),
    credits: 1420,
    bountyHeat: 28,
    structureId: 'customs_outpost',
  };
  const savedOutpost = serializeSaveState(dockedOutpostState, outpostSys, 1700000100000);
  assert.equal(savedOutpost.structureId, 'customs_outpost');
  const restoredOutpost = restoreSaveWithStatus(savedOutpost, sector);
  assert.equal(restoredOutpost.status, 'ok');
  if (restoredOutpost.status === 'ok') {
    assert.equal(restoredOutpost.trading.structureId, 'customs_outpost');
    assert.equal(restoredOutpost.trading.credits, 1420);
    assert.equal(restoredOutpost.trading.bountyHeat, 28);
    assert.deepEqual(
      getStationServices(restoredOutpost.trading, restoredOutpost.system),
      ['security']
    );
  }

  // 2. Save & restore while docked at main orbital_station
  const dockedMainState: TradingState = {
    ...createInitialTradingState(outpostSys),
    credits: 980,
    structureId: 'orbital_station',
  };
  const savedMain = serializeSaveState(dockedMainState, outpostSys, 1700000200000);
  assert.equal(savedMain.structureId, 'orbital_station');
  const restoredMain = restoreSaveWithStatus(savedMain, sector);
  assert.equal(restoredMain.status, 'ok');
  if (restoredMain.status === 'ok') {
    assert.equal(restoredMain.trading.structureId, 'orbital_station');
    assert.equal(getStationServices(restoredMain.trading, restoredMain.system).length, 7);
  }

  // 3. Fallback: if a save references customs_outpost in a system that has no outpost, fall back to orbital_station
  const staleOutpostSave = {
    ...serializeSaveState(
      { ...createInitialTradingState(noOutpostSys), structureId: 'customs_outpost' },
      noOutpostSys,
      1700000300000
    ),
    structureId: 'customs_outpost' as const,
  };
  const restoredFallback = restoreSaveWithStatus(staleOutpostSave, sector);
  assert.equal(restoredFallback.status, 'ok');
  if (restoredFallback.status === 'ok') {
    assert.equal(restoredFallback.trading.structureId, 'orbital_station');
  }

  // 4. Old save without structureId loads cleanly and defaults to orbital_station
  const legacyNoStructure = { ...savedMain };
  delete (legacyNoStructure as { structureId?: string }).structureId;
  const restoredLegacy = restoreSaveWithStatus(legacyNoStructure, sector);
  assert.equal(restoredLegacy.status, 'ok');
  if (restoredLegacy.status === 'ok') {
    assert.equal(restoredLegacy.trading.structureId, 'orbital_station');
  }
});

test('Customs Outpost Phase 3: security-only concourse tabs and distinct main/Freeport/outpost warrant clearance rates', () => {
  const sector = generateGalaxySector(1984);
  const outpostSys = sector.find((s) => hasCustomsOutpost(s))!;
  const freeportSys = sector.find((s) => isFreeportStation(s))!;

  // 1. Customs Outpost gets Customs + Status tabs only (no market, contracts, shipyard, refuel)
  const outpostServices = getStationServices({ structureId: 'customs_outpost' }, outpostSys);
  assert.deepEqual(outpostServices, ['security']);
  assert.deepEqual(
    deriveConcourseTabs({
      services: outpostServices,
      activeContractsCount: 2,
      claimableCount: 1,
    }),
    [
      { id: 'customs', label: 'Customs' },
      { id: 'status', label: 'Status' },
    ]
  );

  // 2. Main station tabs remain completely identical (no separate customs tab when market exists)
  const mainTabs = deriveConcourseTabs({
    services: getStationServices({ structureId: 'orbital_station' }, outpostSys),
    activeContractsCount: 1,
    claimableCount: 0,
  });
  assert.deepEqual(
    mainTabs.map((t) => t.id),
    ['market', 'contracts', 'shipyard', 'refuel', 'status']
  );

  // 3. All three warrant clearance rates: Main Station, Freeport, and Customs Outpost
  const testHeat = 40;
  const mainStatus = getBountyHeatStatus(testHeat, false, 'orbital_station');
  const freeportStatus = getBountyHeatStatus(testHeat, true, 'orbital_station');
  const outpostStatus = getBountyHeatStatus(testHeat, false, 'customs_outpost');

  // Main station & Freeport rates remain unchanged
  assert.equal(mainStatus.clearanceCost, getBountyHeatStatus(testHeat, false).clearanceCost);
  assert.equal(freeportStatus.clearanceCost, getBountyHeatStatus(testHeat, true).clearanceCost);
  // Outpost rate uses OUTPOST_CONFIG.outpostWarrantClearMultiplier (2.2 / 3.0 of main station)
  const expectedOutpostCost = Math.max(
    OUTPOST_CONFIG.outpostWarrantMinCr,
    Math.round(
      mainStatus.clearanceCost *
        (OUTPOST_CONFIG.outpostWarrantClearMultiplier /
          OUTPOST_CONFIG.mainStationWarrantReferenceMultiplier)
    )
  );
  assert.equal(outpostStatus.clearanceCost, expectedOutpostCost);
  assert.ok(
    outpostStatus.clearanceCost < mainStatus.clearanceCost,
    `Expected outpost (${outpostStatus.clearanceCost}) < main station (${mainStatus.clearanceCost})`
  );

  // 4. Clearing heat at each of the three locations deducts the exact fee and applies proper hostility relief
  const baseHot: TradingState = {
    ...createInitialTradingState(outpostSys),
    credits: 10000,
    bountyHeat: testHeat,
    factionHostility: { [outpostSys.faction]: 50, [freeportSys.faction]: 50 },
  };

  const mainRes = clearBountyHeatAtStation(
    { ...baseHot, structureId: 'orbital_station' },
    outpostSys
  );
  const outpostRes = clearBountyHeatAtStation(
    { ...baseHot, structureId: 'customs_outpost' },
    outpostSys
  );
  const freeportRes = clearBountyHeatAtStation(
    { ...baseHot, structureId: 'orbital_station' },
    freeportSys
  );

  assert.equal(mainRes.ok, true);
  assert.equal(outpostRes.ok, true);
  assert.equal(freeportRes.ok, true);
  assert.equal(mainRes.cost, mainStatus.clearanceCost);
  assert.equal(outpostRes.cost, outpostStatus.clearanceCost);
  assert.equal(freeportRes.cost, freeportStatus.clearanceCost);
  assert.equal(outpostRes.state.bountyHeat, 0);
  // Outpost grants full lawful hostility relief (-25), matching lawful main stations
  assert.equal(
    outpostRes.state.factionHostility?.[outpostSys.faction],
    mainRes.state.factionHostility?.[outpostSys.faction]
  );

  // 5. Security clearance view reflects outpost discount and main station reference cost
  const outpostView = buildSecurityClearanceView(testHeat, 10000, false, 'customs_outpost');
  assert.equal(outpostView.isOutpost, true);
  assert.equal(outpostView.clearanceCost, outpostStatus.clearanceCost);
  assert.equal(outpostView.mainStationCost, mainStatus.clearanceCost);
  assert.ok(outpostView.buttonLabel.startsWith('Settle Warrant ('));
});

test('Customs Outpost Phase 4: patrol scan chance rises inside Customs Zone (capped), preserves cooldowns & new-pilot protection, and leaves non-outpost systems unchanged', () => {
  const sector = generateGalaxySector(1984);
  const outpostSys = sector.find((s) => hasCustomsOutpost(s))!;
  const noOutpostSys = sector.find((s) => !hasCustomsOutpost(s))!;
  const outpostLayout = generateSystemLayout(outpostSys);
  const placement = getSystemOutpostPlacement(outpostSys, outpostLayout)!;
  assert.ok(placement);

  // 1. Inside vs outside Customs Zone radius check
  const insidePos = {
    x: placement.position.x + 1200,
    y: placement.position.y,
    z: placement.position.z,
  };
  const outsidePos = {
    x: placement.position.x + OUTPOST_CONFIG.customsZoneRadiusM + 500,
    y: placement.position.y,
    z: placement.position.z,
  };
  assert.equal(isInsideCustomsZone(insidePos, placement.position), true);
  assert.equal(isInsideCustomsZone(outsidePos, placement.position), false);
  assert.equal(isInsideCustomsZone(insidePos, null), false);

  // 2. Scan probability increases inside Customs Zone by customsZoneScanMultiplier (1.25x)
  const baseProb = getPatrolScanTriggerProbability('Medium Security', 10, true);
  const zoneProb = getPatrolScanTriggerProbability('Medium Security', 10, true, {
    customsZoneMultiplier: OUTPOST_CONFIG.customsZoneScanMultiplier,
  });
  assert.equal(
    zoneProb,
    Math.round(
      Math.min(
        SMUGGLING_BALANCE_CONFIG.scan.maxProbabilityCap,
        baseProb * OUTPOST_CONFIG.customsZoneScanMultiplier
      ) * 1000
    ) / 1000
  );
  assert.ok(zoneProb > baseProb);

  // 3. Still clamped by maxProbabilityCap even at max heat + hostility + Customs Zone
  const cappedProb = getPatrolScanTriggerProbability('High Security', 100, true, {
    hostility: 100,
    customsZoneMultiplier: OUTPOST_CONFIG.customsZoneScanMultiplier,
  });
  assert.equal(cappedProb, SMUGGLING_BALANCE_CONFIG.scan.maxProbabilityCap);

  // 4. Injected RNG triggers scan inside Customs Zone when roll falls between baseProb and zoneProb
  const midRoll = (baseProb + zoneProb) / 2;
  const outsideEval = evaluatePatrolScanTrigger({
    securityLevel: 'Medium Security',
    bountyHeat: 10,
    hasContraband: true,
    distanceMeters: 600,
    scanCooldownRemainingSec: 0,
    customsZoneMultiplier: 1,
    activeHailPresent: false,
    isDocked: false,
    autoDockActive: false,
    isHyperspacing: false,
    rng: () => midRoll,
  });
  const insideEval = evaluatePatrolScanTrigger({
    securityLevel: 'Medium Security',
    bountyHeat: 10,
    hasContraband: true,
    distanceMeters: 600,
    scanCooldownRemainingSec: 0,
    customsZoneMultiplier: OUTPOST_CONFIG.customsZoneScanMultiplier,
    activeHailPresent: false,
    isDocked: false,
    autoDockActive: false,
    isHyperspacing: false,
    rng: () => midRoll,
  });
  assert.equal(outsideEval.shouldTrigger, false);
  assert.equal(insideEval.shouldTrigger, true);

  // 5. Cooldowns and new-pilot protection still strictly block scans inside Customs Zone
  const blockedByCooldown = evaluatePatrolScanTrigger({
    securityLevel: 'High Security',
    bountyHeat: 40,
    hasContraband: true,
    distanceMeters: 400,
    scanCooldownRemainingSec: 12,
    customsZoneMultiplier: OUTPOST_CONFIG.customsZoneScanMultiplier,
    activeHailPresent: false,
    isDocked: false,
    autoDockActive: false,
    isHyperspacing: false,
    rng: () => 0.01,
  });
  assert.equal(blockedByCooldown.shouldTrigger, false);

  const blockedByNewPilot = evaluatePatrolScanTrigger({
    securityLevel: 'High Security',
    bountyHeat: 0,
    hasContraband: true,
    distanceMeters: 400,
    scanCooldownRemainingSec: 0,
    newPilotProtected: true,
    customsZoneMultiplier: OUTPOST_CONFIG.customsZoneScanMultiplier,
    activeHailPresent: false,
    isDocked: false,
    autoDockActive: false,
    isHyperspacing: false,
    rng: () => 0.01,
  });
  assert.equal(blockedByNewPilot.shouldTrigger, false);

  // 6. Systems without an outpost have null placement and multiplier 1 (unchanged)
  assert.equal(getSystemOutpostPlacement(noOutpostSys, generateSystemLayout(noOutpostSys)), null);
});

test('Customs Outpost Phase 5: NEXUS Sector DB exposes hasCustomsOutpost and Overview reflects docked Customs Outpost', () => {
  const sector = generateGalaxySector(1984);
  const outpostSys = sector.find((s) => hasCustomsOutpost(s))!;
  const noOutpostSys = sector.find((s) => !hasCustomsOutpost(s))!;

  const trading: TradingState = {
    ...createInitialTradingState(outpostSys),
    structureId: 'customs_outpost',
  };

  const db = selectNexusDatabase({
    systems: sector,
    currentSystem: outpostSys,
    trading,
  });
  const outpostEntry = db.systems.find((s) => s.id === outpostSys.id)!;
  const noOutpostEntry = db.systems.find((s) => s.id === noOutpostSys.id)!;
  assert.equal(outpostEntry.hasCustomsOutpost, true);
  assert.equal(noOutpostEntry.hasCustomsOutpost, false);
  assert.equal(
    db.systems.filter((s) => s.hasCustomsOutpost).length,
    sector.filter((s) => hasCustomsOutpost(s)).length
  );

  // Check docked overview label at Customs Outpost vs main station
  const baseHud: HudSnapshot = {
    phase: 'paused',
    isDocked: true,
    speedMps: 0,
    maxSpeedMps: 260,
    throttle: 0,
    cruiseActive: false,
    canEngageCruise: false,
    massLockBodyName: null,
    hull: 100,
    maxHull: 100,
    shield: 100,
    maxShield: 100,
    weaponHeat: 0,
    credits: trading.credits,
    cargoUsed: 0,
    cargoCapacity: trading.cargoCapacity,
    fuel: trading.fuel,
    maxFuel: trading.maxFuel,
    currentSystemId: outpostSys.id,
    currentSystemName: outpostSys.name,
    currentSystemEconomy: outpostSys.economy,
    currentSystemSecurity: outpostSys.securityLevel,
    currentSystemFaction: outpostSys.faction,
    currentStationArchetype: outpostSys.stationArchetype,
    currentStationName: outpostSys.stationName,
    dockedStructureId: 'customs_outpost',
    currentStellarClass: outpostSys.stellarClass,
    currentAnomalyType: outpostSys.anomalyType,
    currentAnomalyName: outpostSys.anomalyName ?? null,
    gravityPullPct: 0,
    selectedJumpSystemName: null,
    selectedJumpDistanceLY: null,
    canJumpSelected: false,
    autoDockActive: false,
    canAutoDock: false,
    hyperspaceCountdown: null,
    hyperspaceFlash: 0,
    isScoopingFuel: false,
    sunDistanceMeters: 30000,
    shipId: trading.shipId ?? 'cobra_mk3',
    shipName: 'Cobra Courier',
    captainName: 'Cmdr. Test',
    customShipName: 'Vanguard',
    upgrades: trading.upgrades,
    asteroidsCleared: 0,
    pirateKills: 0,
    combatRank: 'Harmless',
    activePirateCount: 0,
    activePatrolCount: 0,
    activeCommercialCount: 0,
    hostileMarkers: [],
    distanceFlownKm: 0,
    invertPitch: false,
    mouseSteerEnabled: true,
    mouseSteerActive: false,
    gimbalLocked: false,
    cameraMode: 'cockpit',
    visualQuality: 'high',
    muted: false,
    volume: 0.75,
    voiceEnabled: true,
    target: null,
    waypoints: [],
    lockedWaypointId: 'station-bay',
    docking: {
      distanceMeters: 0,
      speedMps: 0,
      lateralOffset: 0,
      facingAngleDeg: 0,
      corridorAngleDeg: 0,
      isSpeedSafe: true,
      isCorridorAligned: true,
      isOrientationAligned: true,
      isReadyToDock: false,
      isInsideBay: true,
      statusLabel: 'DOCKED',
    },
    alertMessage: null,
    activeContracts: [],
    bountyHeat: 0,
    patrolScanHail: null,
  };

  const outpostOverview = selectNexusOverview({
    hud: baseHud,
    trading,
    currentSystem: outpostSys,
    systems: sector,
    selectedMapSystem: null,
    routeDestSystem: null,
    activeRoutePlan: null,
  });
  assert.equal(outpostOverview.vesselInfo.locationLabel, `Docked · ${outpostSys.name} Customs Outpost`);
  assert.equal(outpostOverview.systemInfo.dockedStationName, getCustomsOutpostDisplayName(outpostSys));
  assert.equal(outpostOverview.systemInfo.dockedStationArchetype, 'Customs Outpost');

  const mainOverview = selectNexusOverview({
    hud: { ...baseHud, dockedStructureId: 'orbital_station' },
    trading: { ...trading, structureId: 'orbital_station' },
    currentSystem: outpostSys,
    systems: sector,
    selectedMapSystem: null,
    routeDestSystem: null,
    activeRoutePlan: null,
  });
  assert.equal(mainOverview.vesselInfo.locationLabel.startsWith('Docked · '), true);
  assert.equal(mainOverview.vesselInfo.locationLabel.includes('Customs Outpost'), false);
  assert.equal(mainOverview.systemInfo.dockedStationName, outpostSys.stationName);
});

function createFakeStructureFactory(): {
  factory: StructureFactory;
  created: Array<{
    name: string;
    meshVariant: StationMeshVariant;
    disposedCount: number;
    updateCount: number;
    configureCount: number;
  }>;
} {
  const created: Array<{
    name: string;
    meshVariant: StationMeshVariant;
    disposedCount: number;
    updateCount: number;
    configureCount: number;
  }> = [];

  const factory: StructureFactory = (position, _faction, _archetype, meshVariant) => {
    const group = new THREE.Group();
    group.position.copy(position);
    const tracker = {
      name: '',
      meshVariant,
      disposedCount: 0,
      updateCount: 0,
      configureCount: 0,
    };
    created.push(tracker);

    const bayLocalOffset = new THREE.Vector3(
      0,
      0,
      meshVariant === 'customs_outpost' ? OUTPOST_CONFIG.bayFrontZ : 112
    );

    const instance: StructureInstanceLike = {
      group,
      name: '',
      collisionRadius:
        meshVariant === 'customs_outpost' ? OUTPOST_CONFIG.collisionRadiusM : 152,
      configure(_f, _a, stationName, nextVariant) {
        tracker.configureCount++;
        if (stationName) {
          this.name = stationName;
          tracker.name = stationName;
        }
        if (nextVariant) {
          tracker.meshVariant = nextVariant;
          this.collisionRadius =
            nextVariant === 'customs_outpost' ? OUTPOST_CONFIG.collisionRadiusM : 152;
        }
      },
      update() {
        tracker.updateCount++;
      },
      getDockingBayWorldTransformInto(posOut, normalOut) {
        group.updateMatrixWorld(true);
        posOut.copy(bayLocalOffset).applyMatrix4(group.matrixWorld);
        normalOut.set(0, 0, 1).transformDirection(group.matrixWorld).normalize();
      },
      getDockingBayWorldTransform() {
        const posOut = new THREE.Vector3();
        const normalOut = new THREE.Vector3();
        this.getDockingBayWorldTransformInto(posOut, normalOut);
        return { position: posOut, outwardNormal: normalOut };
      },
      dispose() {
        tracker.disposedCount++;
      },
    };
    return instance;
  };

  return { factory, created };
}

test('SystemStructureManager Phase 2: getSystemStructures and planSystemStructures literal positions, lookTargets, and specs across main-only and outpost systems', () => {
  const sector = generateGalaxySector(1984);
  const altair = sector.find((s) => s.id === 'sys-0')!;
  const hyperion = sector.find((s) => s.id === 'sys-6')!;
  const ceres = sector.find((s) => s.id === 'sys-1')!;

  assert.deepEqual(STRUCTURE_TYPE_ORDER, ['orbital_station', 'customs_outpost']);

  // High Security lawful system (Altair Prime): orbital_station + customs_outpost
  const altairSummaries = getSystemStructures(altair);
  assert.deepEqual(
    altairSummaries.map((s) => s.id),
    ['orbital_station', 'customs_outpost']
  );
  const altairPlans = planSystemStructures(altair, generateSystemLayout(altair));
  assert.equal(altairPlans.length, 2);
  assert.equal(altairPlans[0].structureId, 'orbital_station');
  assert.equal(
    altairPlans[0].displayName,
    'ALTAIR PRIME ORBITAL // ELYSIAN COMMONWEALTH AGRARIAN BIOSPHERE'
  );
  assert.equal(altairPlans[0].waypointId, 'station-bay');
  assert.equal(altairPlans[0].radarMainId, 'station-main');
  assert.equal(altairPlans[0].radarBayId, 'station-bay');
  assert.equal(altairPlans[0].undockClearanceM, 128);
  assert.equal(altairPlans[0].approachHailRangeM, 4500);
  assert.equal(altairPlans[0].dockingTargetName, undefined);
  assert.equal(Math.round(altairPlans[0].position.x), 29743);
  assert.equal(Math.round(altairPlans[0].position.y), 787);
  assert.equal(Math.round(altairPlans[0].position.z), 16451);
  assert.equal(Math.round(altairPlans[0].lookTarget.x), 29743);

  assert.equal(altairPlans[1].structureId, 'customs_outpost');
  assert.equal(
    altairPlans[1].displayName,
    'ALTAIR PRIME CUSTOMS OUTPOST // THE ELYSIAN COMMONWEALTH'
  );
  assert.equal(altairPlans[1].subtitle, 'Customs Outpost · The Elysian Commonwealth');
  assert.equal(altairPlans[1].waypointId, 'customs-outpost-bay');
  assert.equal(altairPlans[1].radarMainId, 'customs-outpost-main');
  assert.equal(altairPlans[1].radarBayId, 'customs-outpost-bay');
  assert.equal(altairPlans[1].undockClearanceM, 122);
  assert.equal(altairPlans[1].approachHailRangeM, 3600);
  assert.equal(altairPlans[1].dockingTargetName, 'Customs Outpost');
  assert.deepEqual(altairPlans[1].position, { x: 24830, y: 874, z: 12463 });
  assert.deepEqual(altairPlans[1].lookTarget, { x: 20007, y: 842, z: 20613 });

  // Medium Security lawful system with outpost (Hyperion)
  const hyperionPlans = planSystemStructures(hyperion, generateSystemLayout(hyperion));
  assert.deepEqual(
    hyperionPlans.map((p) => p.structureId),
    ['orbital_station', 'customs_outpost']
  );
  assert.deepEqual(hyperionPlans[1].position, { x: -22433, y: 541, z: 20959 });
  assert.deepEqual(hyperionPlans[1].lookTarget, { x: -29449, y: 516, z: 14042 });

  // Anarchy system without outpost (Ceres): main orbital_station only
  const ceresSummaries = getSystemStructures(ceres);
  assert.deepEqual(
    ceresSummaries.map((s) => s.id),
    ['orbital_station']
  );
  const ceresPlans = planSystemStructures(ceres, generateSystemLayout(ceres));
  assert.equal(ceresPlans.length, 1);
  assert.equal(ceresPlans[0].structureId, 'orbital_station');
  assert.equal(ceresPlans[0].displayName, 'CERES ORBITAL // REACH FEDERATION ORBITAL REFINERY');
  assert.equal(ceresPlans[0].subtitle, 'Orbital Refinery · The Reach Federation');
  assert.equal(Math.round(ceresPlans[0].position.x), -4205);
  assert.equal(Math.round(ceresPlans[0].position.y), -567);
  assert.equal(Math.round(ceresPlans[0].position.z), 36789);
});

test('SystemStructureManager Phase 2: nearest-structure selection handles closer-to-main, closer-to-outpost, exact equidistant tie, no outpost, and scratch reuse', () => {
  const structures = [
    { structureId: 'orbital_station' as const, position: { x: 0, y: 0, z: 0 } },
    { structureId: 'customs_outpost' as const, position: { x: 6000, y: 0, z: 0 } },
  ];

  // Closer to main station
  const nearMain = selectNearestStructure({ x: 1200, y: 0, z: 0 }, structures)!;
  assert.equal(nearMain.structureId, 'orbital_station');
  assert.equal(nearMain.distanceMeters, 1200);

  // Closer to customs outpost
  const nearOutpost = selectNearestStructure({ x: 4500, y: 0, z: 0 }, structures)!;
  assert.equal(nearOutpost.structureId, 'customs_outpost');
  assert.equal(nearOutpost.distanceMeters, 1500);

  // Exact equidistant tie must favor orbital_station (strict `<` semantics)
  const equidistant = selectNearestStructure({ x: 3000, y: 400, z: -200 }, structures)!;
  assert.equal(equidistant.structureId, 'orbital_station');
  assert.equal(equidistant.distanceMeters, Math.hypot(3000, 400, -200));

  // Scratch result reuse (zero allocation)
  const scratch = {
    structureId: 'orbital_station' as const,
    record: structures[0],
    distanceMeters: 0,
  };
  const reused = selectNearestStructure({ x: 5200, y: 0, z: 0 }, structures, scratch);
  assert.equal(reused, scratch);
  assert.equal(scratch.structureId, 'customs_outpost');
  assert.equal(scratch.distanceMeters, 800);

  // System with no outpost always resolves to orbital_station
  const mainOnly = [structures[0]];
  const farShip = selectNearestStructure({ x: 9500, y: 0, z: 0 }, mainOnly)!;
  assert.equal(farShip.structureId, 'orbital_station');
  assert.equal(farShip.distanceMeters, 9500);

  // Live manager reuses the exact same scratch object reference across calls
  const sector = generateGalaxySector(1984);
  const altair = sector.find((s) => s.id === 'sys-0')!;
  const { factory } = createFakeStructureFactory();
  const mgr = new SystemStructureManager(factory);
  mgr.load(altair, generateSystemLayout(altair));
  const firstRef = mgr.getNearestDockable({ x: 29700, y: 787, z: 16450 });
  assert.equal(firstRef.structureId, 'orbital_station');
  const secondRef = mgr.getNearestDockable({ x: 24830, y: 874, z: 12463 });
  assert.equal(secondRef, firstRef);
  assert.equal(secondRef.structureId, 'customs_outpost');
  assert.equal(secondRef.distanceMeters, 0);
  mgr.dispose();
});

test('SystemStructureManager Phase 2: mass-lock bodies, waypoint ordering, target lookup, and radar entries match exact ids, labels, and structureIds', () => {
  const sector = generateGalaxySector(1984);
  const altair = sector.find((s) => s.id === 'sys-0')!;
  const ceres = sector.find((s) => s.id === 'sys-1')!;
  const { factory } = createFakeStructureFactory();
  const mgr = new SystemStructureManager(factory);

  // Pure helper checks
  const pureMass = buildStructureMassLockBodies([
    {
      structureId: 'orbital_station',
      waypointId: 'station-bay',
      name: 'MAIN',
      position: { x: 1, y: 2, z: 3 },
      collisionRadius: 152,
    },
    {
      structureId: 'customs_outpost',
      waypointId: 'customs-outpost-bay',
      name: 'OUTPOST',
      position: { x: 4, y: 5, z: 6 },
      collisionRadius: 205,
    },
  ]);
  assert.deepEqual(
    pureMass.map((b) => ({ id: b.id, kind: b.kind, surfaceRadius: b.surfaceRadius })),
    [
      { id: 'station-bay', kind: 'bay', surfaceRadius: 152 },
      { id: 'customs-outpost-bay', kind: 'bay', surfaceRadius: 205 },
    ]
  );

  const pureWaypoints = buildStructureWaypointEntries([
    {
      structureId: 'orbital_station',
      waypointId: 'station-bay',
      name: 'MAIN',
      subtitle: 'Sub A',
      faction: 'The Elysian Commonwealth',
      bayPosition: { x: 10, y: 0, z: 0 },
    },
  ]);
  assert.deepEqual(pureWaypoints, [
    {
      id: 'station-bay',
      name: 'MAIN',
      kind: 'bay',
      wpKind: 'station',
      subtitle: 'Sub A',
      faction: 'The Elysian Commonwealth',
      structureId: 'orbital_station',
      pos: { x: 10, y: 0, z: 0 },
    },
  ]);

  const pureRadar = buildStructureRadarEntries([
    {
      structureId: 'orbital_station',
      radarMainId: 'station-main',
      radarBayId: 'station-bay',
      position: { x: 0, y: 0, z: 0 },
      bayPosition: { x: 0, y: 0, z: 112 },
    },
  ]);
  assert.deepEqual(
    pureRadar.map((r) => ({ id: r.id, kind: r.kind, structureId: r.structureId })),
    [
      { id: 'station-main', kind: 'station', structureId: 'orbital_station' },
      { id: 'station-bay', kind: 'bay', structureId: 'orbital_station' },
    ]
  );

  // Live manager with outpost (Altair Prime)
  mgr.load(altair, generateSystemLayout(altair));
  const altairMassLock = mgr.getMassLockBodies();
  assert.deepEqual(
    altairMassLock.map((b) => b.id),
    ['station-bay', 'customs-outpost-bay']
  );
  assert.equal(altairMassLock[0].surfaceRadius, 152);
  assert.equal(altairMassLock[1].surfaceRadius, OUTPOST_CONFIG.collisionRadiusM);

  const altairWaypoints = mgr.getWaypointEntries();
  assert.deepEqual(
    altairWaypoints.map((w) => ({
      id: w.id,
      kind: w.kind,
      wpKind: w.wpKind,
      structureId: w.structureId,
      subtitle: w.subtitle,
    })),
    [
      {
        id: 'station-bay',
        kind: 'bay',
        wpKind: 'station',
        structureId: 'orbital_station',
        subtitle: 'Agrarian Biosphere · The Elysian Commonwealth',
      },
      {
        id: 'customs-outpost-bay',
        kind: 'bay',
        wpKind: 'station',
        structureId: 'customs_outpost',
        subtitle: 'Customs Outpost · The Elysian Commonwealth',
      },
    ]
  );

  const outpostTarget = mgr.getTargetEntry('customs-outpost-bay');
  assert.ok(outpostTarget);
  assert.equal(outpostTarget.structureId, 'customs_outpost');
  assert.equal(mgr.getTargetEntry('nonexistent-bay'), null);

  const altairRadar = mgr.getRadarEntries();
  assert.deepEqual(
    altairRadar.map((r) => ({ id: r.id, kind: r.kind, structureId: r.structureId })),
    [
      { id: 'station-main', kind: 'station', structureId: 'orbital_station' },
      { id: 'station-bay', kind: 'bay', structureId: 'orbital_station' },
      { id: 'customs-outpost-main', kind: 'station', structureId: 'customs_outpost' },
      { id: 'customs-outpost-bay', kind: 'bay', structureId: 'customs_outpost' },
    ]
  );
  assert.equal(mgr.getDockingTargetName('orbital_station'), undefined);
  assert.equal(mgr.getDockingTargetName('customs_outpost'), 'Customs Outpost');

  // Live manager without outpost (Ceres)
  mgr.load(ceres, generateSystemLayout(ceres));
  assert.deepEqual(
    mgr.getMassLockBodies().map((b) => b.id),
    ['station-bay']
  );
  assert.deepEqual(
    mgr.getWaypointEntries().map((w) => w.id),
    ['station-bay']
  );
  assert.deepEqual(
    mgr.getRadarEntries().map((r) => r.id),
    ['station-main', 'station-bay']
  );
  assert.equal(mgr.getStructure('customs_outpost'), null);
  assert.equal(mgr.getOutpostPosition(), null);
  assert.equal(mgr.getStructureOrPrimary('customs_outpost').structureId, 'orbital_station');
  mgr.dispose();
});

test('SystemStructureManager Phase 2: headless lifecycle disposes all structures on system change and dispose(), updates every structure, and preserves approach hail rules', () => {
  const sector = generateGalaxySector(1984);
  const altair = sector.find((s) => s.id === 'sys-0')!;
  const ceres = sector.find((s) => s.id === 'sys-1')!;
  const { factory, created } = createFakeStructureFactory();
  const mgr = new SystemStructureManager(factory);

  mgr.load(altair, generateSystemLayout(altair));
  assert.equal(created.length, 2);
  assert.equal(mgr.group.children.length, 2);
  assert.ok(mgr.getAnchorPosition('customs_outpost'));
  assert.equal(mgr.getAnchorPosition('customs_outpost'), mgr.getOutpostPosition());

  // Per-frame update propagates to every live structure
  mgr.update(0.016, new THREE.Vector3());
  assert.equal(created[0].updateCount, 1);
  assert.equal(created[1].updateCount, 1);

  // Approach hail fires once per structure with canonical precedence
  const outpostPos = mgr.getOutpostPosition()!;
  const outpostHail = mgr.evaluateApproachHail(altair, outpostPos, 'customs_outpost', 0);
  assert.ok(outpostHail);
  assert.equal(
    outpostHail.banner,
    'THE ELYSIAN COMMONWEALTH CUSTOMS OUTPOST — DOCK TO SETTLE WARRANTS'
  );
  assert.equal(outpostHail.durationSec, 3.6);
  assert.equal(outpostHail.spoken, null);
  // Second check in same system does not re-fire
  assert.equal(mgr.evaluateApproachHail(altair, outpostPos, 'customs_outpost', 0), null);

  // Main station hail fires when within 4500m and carries spoken comms
  const mainPos = mgr.getPrimaryPosition();
  const mainHail = mgr.evaluateApproachHail(altair, mainPos, 'orbital_station', 0);
  assert.ok(mainHail);
  assert.equal(mainHail.durationSec, 4.2);
  assert.ok(mainHail.spoken);
  assert.equal(mgr.evaluateApproachHail(altair, mainPos, 'orbital_station', 0), null);

  // Auto-dock alerts from builder table match verbatim strings
  assert.equal(
    STRUCTURE_BUILDERS.orbital_station.autoDockAlert,
    'AUTO-DOCK ENGAGED — GUIDING TO BAY'
  );
  assert.equal(
    STRUCTURE_BUILDERS.customs_outpost.autoDockAlert,
    'AUTO-DOCK ENGAGED — CUSTOMS OUTPOST BAY'
  );

  // Loading a new system disposes both prior structures and spawns only Ceres main station
  mgr.load(ceres, generateSystemLayout(ceres));
  assert.equal(created[0].disposedCount, 1);
  assert.equal(created[1].disposedCount, 1);
  assert.equal(created.length, 3);
  assert.equal(mgr.group.children.length, 1);

  // Final dispose releases remaining structure and clears scene group
  mgr.dispose();
  assert.equal(created[2].disposedCount, 1);
  assert.equal(mgr.group.children.length, 0);
  assert.equal(mgr.getStructures().length, 0);
});

test('Phase 1 service-driven structure behavior: tabs, docking plans, and labels derive from services for existing and hypothetical structures', () => {
  // Existing main station (lawful + Freeport) and Customs Outpost docking action plans
  const mainPlan = getDockingActionPlan('orbital_station');
  assert.deepEqual(mainPlan, {
    structureId: 'orbital_station',
    syncMarket: true,
    recordVisited: true,
    refreshContracts: true,
  });

  const outpostPlan = getDockingActionPlan('customs_outpost');
  assert.deepEqual(outpostPlan, {
    structureId: 'customs_outpost',
    syncMarket: false,
    recordVisited: false,
    refreshContracts: false,
  });

  assert.equal(isSecondaryStationStructure('orbital_station'), false);
  assert.equal(isSecondaryStationStructure('customs_outpost'), true);
  assert.equal(getStationStructureSpec('orbital_station').headerLabel, 'Station Concourse');
  assert.equal(getStationStructureSpec('customs_outpost').headerLabel, 'Customs Outpost');
  assert.equal(getStationStructureSpec('customs_outpost').hudServicesLabel, 'WARRANT DESK');

  // Pure capability predicates work on arbitrary service arrays
  assert.equal(structureHasMarket({ services: ['blackMarket', 'security'] }), false);
  assert.equal(structureHasBlackMarket({ services: ['blackMarket', 'security'] }), true);
  assert.equal(structureNeedsMarketSync({ services: ['blackMarket', 'security'] }), true);
  assert.equal(structureRefreshesContracts({ services: ['blackMarket', 'security'] }), false);
  assert.equal(structureNeedsMarketSync({ services: ['security'] }), false);

  // Hypothetical blackMarket + security structure produces Black Market + Status tabs (no Commodity Market, no Customs)
  const hideoutLikeTabs = deriveConcourseTabs({
    services: ['blackMarket', 'security'],
    activeContractsCount: 2,
    claimableCount: 1,
  });
  assert.deepEqual(hideoutLikeTabs, [
    { id: 'blackMarket', label: 'Black Market' },
    { id: 'status', label: 'Status' },
  ]);

  // Hypothetical blackMarket-only structure produces Black Market + Status
  const bmOnlyTabs = deriveConcourseTabs({
    services: ['blackMarket'],
    activeContractsCount: 0,
    claimableCount: 0,
    structureSpec: { concourseTabLabel: 'Shadow Exchange' },
  });
  assert.deepEqual(bmOnlyTabs, [
    { id: 'blackMarket', label: 'Shadow Exchange' },
    { id: 'status', label: 'Status' },
  ]);

  // Hypothetical security-only structure produces Customs + Status (or custom concourseTabLabel)
  const securityOnlyTabs = deriveConcourseTabs({
    services: ['security'],
    activeContractsCount: 0,
    claimableCount: 0,
    structureId: 'customs_outpost',
  });
  assert.deepEqual(securityOnlyTabs, [
    { id: 'customs', label: 'Customs' },
    { id: 'status', label: 'Status' },
  ]);

  // Existing main station tabs unchanged
  const mainTabs = deriveConcourseTabs({
    services: getStationServices({ structureId: 'orbital_station', stationArchetype: 'coriolis', faction: 'The Terran Directorate' }),
    activeContractsCount: 0,
    claimableCount: 0,
    structureId: 'orbital_station',
  });
  assert.deepEqual(
    mainTabs.map((t) => t.id),
    ['market', 'contracts', 'shipyard', 'refuel', 'status']
  );
});

test("Smuggler's Hideout Phase 2: registry, eligibility by security/faction/outpost, deterministic non-overlapping placement, and save persistence", () => {
  const sector = generateGalaxySector(1984);

  // Registry & service resolution
  const spec = getStationStructureSpec('smuggler_hideout');
  assert.equal(spec.id, 'smuggler_hideout');
  assert.equal(spec.label, "Smuggler's Hideout");
  assert.deepEqual(spec.services, ['blackMarket', 'security']);
  assert.equal(spec.dockStyle, 'smuggler_hideout');
  assert.equal(spec.meshVariant, 'smuggler_hideout');

  // Even in a lawful non-Freeport system, hideout resolves both blackMarket and security
  const hideoutServices = getStationServices(
    { structureId: 'smuggler_hideout' },
    { faction: 'The Terran Directorate', stationArchetype: 'coriolis' }
  );
  assert.deepEqual(hideoutServices, ['blackMarket', 'security']);

  // Docking action plan: syncs market & visited log, does NOT refresh contracts
  assert.deepEqual(getDockingActionPlan('smuggler_hideout'), {
    structureId: 'smuggler_hideout',
    syncMarket: true,
    recordVisited: true,
    refreshContracts: false,
  });

  // Eligibility invariants across all 64 systems
  let hideoutCount = 0;
  let firstHideoutSystem: (typeof sector)[number] | null = null;
  let firstNoHideoutSystem: (typeof sector)[number] | null = null;

  for (const sys of sector) {
    const present = hasSmugglerHideout(sys);
    if (sys.securityLevel === 'High Security') {
      assert.equal(present, false, `${sys.name} (High Sec) must never have a hideout`);
    }
    if (isFreeportStation(sys)) {
      assert.equal(present, false, `${sys.name} (Freeport) must never have a hideout`);
    }
    if (hasCustomsOutpost(sys)) {
      assert.equal(present, false, `${sys.name} (has Customs Outpost) must never also have a hideout`);
    }
    if (present) {
      hideoutCount++;
      if (!firstHideoutSystem) firstHideoutSystem = sys;
      const layout = generateSystemLayout(sys);
      const p1 = getSystemHideoutPlacement(sys, layout);
      const p2 = getSystemHideoutPlacement(sys, layout);
      assert.ok(p1);
      assert.deepEqual(p1, p2, `${sys.name} hideout placement must be deterministic`);
      assert.equal(
        isHideoutPositionSafe(layout, p1.position, p1.hostClusterIndex),
        true,
        `${sys.name} hideout placement must clear every obstacle`
      );
      const arrivalDist = Math.hypot(
        p1.position.x - layout.arrivalPosition.x,
        p1.position.y - layout.arrivalPosition.y,
        p1.position.z - layout.arrivalPosition.z
      );
      assert.ok(
        arrivalDist > HIDEOUT_CONFIG.detectionRangeM,
        `${sys.name} hideout must not spawn already inside detectionRangeM of arrival`
      );
    } else if (!firstNoHideoutSystem && !hasCustomsOutpost(sys)) {
      firstNoHideoutSystem = sys;
    }
  }

  assert.ok(hideoutCount >= 8 && hideoutCount <= 28, `expected balanced hideout count, got ${hideoutCount}`);
  assert.ok(firstHideoutSystem);
  assert.ok(firstNoHideoutSystem);

  // Injectable RNG controls boundary rolls cleanly
  const sampleLowSec = sector.find(
    (s) => s.securityLevel === 'Low Security' && !isFreeportStation(s) && !hasCustomsOutpost(s)
  )!;
  assert.equal(hasSmugglerHideout(sampleLowSec, () => 0.1), true);
  assert.equal(hasSmugglerHideout(sampleLowSec, () => 0.99), false);

  // Discovery key helpers & sanitization
  const key = makeDiscoveredStructureKey(firstHideoutSystem.id, 'smuggler_hideout');
  assert.equal(key, `${firstHideoutSystem.id}:smuggler_hideout`);
  assert.deepEqual(parseDiscoveredStructureKey(key), {
    systemId: firstHideoutSystem.id,
    structureId: 'smuggler_hideout',
  });
  assert.equal(parseDiscoveredStructureKey('badkey'), null);
  assert.equal(parseDiscoveredStructureKey('sys-0:unknown_struct'), null);

  const sanitized = sanitizeDiscoveredStructures(
    [key, key, 'bad', 'sys-999:smuggler_hideout', 'sys-0:bogus', 42],
    sector
  );
  assert.deepEqual(sanitized, [key]);
  assert.equal(isStructureDiscovered(sanitized, firstHideoutSystem.id, 'smuggler_hideout'), true);
  const markedAgain = markStructureDiscovered(sanitized, firstHideoutSystem.id, 'smuggler_hideout');
  assert.equal(markedAgain.newlyDiscovered, false);
  assert.deepEqual(markedAgain.nextKeys, [key]);

  // Save/load roundtrip: legacy save defaults discoveredStructures to []
  const legacySave = serializeSaveState(createInitialTradingState(firstHideoutSystem), firstHideoutSystem);
  assert.equal(legacySave.discoveredStructures, undefined);
  const restoredLegacy = restoreSaveWithStatus(legacySave, sector);
  assert.equal(restoredLegacy.status, 'ok');
  if (restoredLegacy.status === 'ok') {
    assert.deepEqual(restoredLegacy.trading.discoveredStructures, []);
    assert.equal(restoredLegacy.trading.structureId, 'orbital_station');
  }

  // Save/load preserves discoveredStructures and docked smuggler_hideout
  const dockedHideoutState: TradingState = {
    ...createInitialTradingState(firstHideoutSystem),
    structureId: 'smuggler_hideout',
    discoveredStructures: [key],
  };
  const savedHideout = serializeSaveState(dockedHideoutState, firstHideoutSystem);
  assert.equal(savedHideout.version, CURRENT_SAVE_VERSION);
  assert.equal(savedHideout.structureId, 'smuggler_hideout');
  assert.deepEqual(savedHideout.discoveredStructures, [key]);
  const restoredHideout = restoreSaveWithStatus(savedHideout, sector);
  assert.equal(restoredHideout.status, 'ok');
  if (restoredHideout.status === 'ok') {
    assert.equal(restoredHideout.trading.structureId, 'smuggler_hideout');
    assert.deepEqual(restoredHideout.trading.discoveredStructures, [key]);
  }

  // Docked smuggler_hideout in a system without one falls back to orbital_station
  assert.equal(
    resolveDockedStructureForSystem(firstNoHideoutSystem, 'smuggler_hideout'),
    'orbital_station'
  );
  assert.equal(
    resolveDockedStructureForSystem(firstHideoutSystem, 'smuggler_hideout'),
    'smuggler_hideout'
  );
  assert.equal(
    getSmugglerHideoutDisplayName(firstHideoutSystem),
    `${firstHideoutSystem.name} Smuggler's Hideout`
  );
});

test("Smuggler's Hideout Phase 3: hidden until within detectionRangeM, stays in collision/mass-lock, then unlocks nav/radar/nearest and beacons on discovery", () => {
  const sector = generateGalaxySector(1984);
  const hideoutSys = sector.find((s) => hasSmugglerHideout(s))!;
  assert.ok(hideoutSys);
  const layout = generateSystemLayout(hideoutSys);

  const beaconStates: Array<{ variant: StationMeshVariant; lit: boolean }> = [];
  const { factory: baseFactory } = createFakeStructureFactory();
  const factory: StructureFactory = (pos, faction, archetype, variant) => {
    const inst = baseFactory(pos, faction, archetype, variant);
    const state = { variant, lit: true };
    beaconStates.push(state);
    return {
      ...inst,
      setBeaconsLit(lit: boolean) {
        state.lit = lit;
      },
    };
  };

  const mgr = new SystemStructureManager(factory);
  mgr.load(hideoutSys, layout, undefined, []);

  // Physically present (collision & mass lock), beacons dark before discovery
  assert.equal(mgr.getStructures().length, 2);
  assert.equal(mgr.getCollisionBodies().length, 2);
  assert.deepEqual(
    mgr.getMassLockBodies().map((b) => b.id),
    ['station-bay', 'smuggler-hideout-bay']
  );
  assert.equal(beaconStates[0].lit, true); // main station lit
  assert.equal(beaconStates[1].lit, false); // hideout dark before discovery

  // Hidden from waypoints, target lookup, radar, and nearest-dockable before discovery
  const hideoutRecord = mgr.getStructure('smuggler_hideout')!;
  assert.ok(hideoutRecord);
  assert.equal(hideoutRecord.discovered, false);
  assert.deepEqual(
    mgr.getWaypointEntries().map((w) => w.id),
    ['station-bay']
  );
  assert.equal(mgr.getTargetEntry('smuggler-hideout-bay'), null);
  assert.deepEqual(
    mgr.getRadarEntries().map((r) => r.id),
    ['station-main', 'station-bay']
  );
  // Even right next to the undiscovered hideout, nearest dockable skips it until discovered
  assert.equal(mgr.getNearestDockable(hideoutRecord.position).structureId, 'orbital_station');

  // Outside detection range: does not trigger discovery
  const outsidePos = {
    x: hideoutRecord.position.x + HIDEOUT_CONFIG.detectionRangeM + 50,
    y: hideoutRecord.position.y,
    z: hideoutRecord.position.z,
  };
  assert.equal(mgr.evaluateDiscovery(outsidePos, hideoutSys.id, []), null);
  assert.equal(hideoutRecord.discovered, false);

  // Inside detection range: triggers discovery once, lights beacons, unlocks nav/radar/nearest
  const insidePos = {
    x: hideoutRecord.position.x + HIDEOUT_CONFIG.detectionRangeM - 10,
    y: hideoutRecord.position.y,
    z: hideoutRecord.position.z,
  };
  const discovered = mgr.evaluateDiscovery(insidePos, hideoutSys.id, []);
  assert.ok(discovered);
  assert.equal(discovered.structureId, 'smuggler_hideout');
  assert.equal(hideoutRecord.discovered, true);
  assert.equal(beaconStates[1].lit, true);

  // Subsequent frame does not re-trigger
  assert.equal(mgr.evaluateDiscovery(insidePos, hideoutSys.id, []), null);

  // Now visible on waypoints, target lookup, radar, and nearest-dockable
  assert.deepEqual(
    mgr.getWaypointEntries().map((w) => w.id),
    ['station-bay', 'smuggler-hideout-bay']
  );
  const targetEntry = mgr.getTargetEntry('smuggler-hideout-bay');
  assert.ok(targetEntry);
  assert.equal(targetEntry.structureId, 'smuggler_hideout');
  assert.deepEqual(
    mgr.getRadarEntries().map((r) => r.id),
    ['station-main', 'station-bay', 'smuggler-hideout-main', 'smuggler-hideout-bay']
  );
  assert.equal(mgr.getNearestDockable(hideoutRecord.position).structureId, 'smuggler_hideout');
  assert.equal(mgr.getDockingTargetName('smuggler_hideout'), "Smuggler's Hideout");

  // Re-loading the system with persisted discovery key restores discovered state immediately
  const key = makeDiscoveredStructureKey(hideoutSys.id, 'smuggler_hideout');
  beaconStates.length = 0;
  mgr.load(hideoutSys, layout, undefined, [key]);
  assert.equal(mgr.getStructure('smuggler_hideout')?.discovered, true);
  assert.equal(beaconStates[1].lit, true);
  assert.deepEqual(
    mgr.getWaypointEntries().map((w) => w.id),
    ['station-bay', 'smuggler-hideout-bay']
  );
  mgr.dispose();
});

test("Smuggler's Hideout Phase 4: contraband-only exchange with spread, shared stock pool, and hideout heat laundering with Freeport hostility relief", () => {
  const sector = generateGalaxySector(1984);
  const hideoutSys = sector.find((s) => hasSmugglerHideout(s))!;
  assert.ok(hideoutSys);

  // Concourse tabs for Smuggler's Hideout: Black Market + Status ONLY
  const hideoutServices = getStationServices(
    { structureId: 'smuggler_hideout' },
    hideoutSys
  );
  assert.deepEqual(hideoutServices, ['blackMarket', 'security']);
  assert.deepEqual(
    deriveConcourseTabs({
      services: hideoutServices,
      activeContractsCount: 3,
      claimableCount: 1,
      structureId: 'smuggler_hideout',
    }),
    [
      { id: 'blackMarket', label: 'Black Market' },
      { id: 'status', label: 'Status' },
    ]
  );

  // Build hideout state on the exact same system market
  const baseTrading = createInitialTradingState(hideoutSys);
  const hideoutTrading: TradingState = {
    ...baseTrading,
    credits: 5000,
    structureId: 'smuggler_hideout',
    market: baseTrading.market.map((m) =>
      m.id === 'narcotics' ? { ...m, price: 100, stock: 10 } : m
    ),
  };

  // Black market view lists ONLY core contraband or faction-banned items
  const bmView = buildBlackMarketExchangeView({
    trading: hideoutTrading,
    currentSystem: hideoutSys,
  });
  assert.ok(bmView.rows.length >= 3);
  for (const row of bmView.rows) {
    assert.equal(
      isBlackMarketExchangeCommodity(row.item.id, hideoutSys.faction, hideoutSys.stationArchetype),
      true
    );
    assert.equal(row.isBannedHere, false);
    assert.equal(row.badgeKind, 'black_market');
    assert.ok(typeof row.buyPrice === 'number');
    assert.ok(typeof row.sellPrice === 'number');
    assert.ok(row.buyPrice > row.sellPrice);
  }
  assert.equal(
    bmView.rows.some((r) => r.item.id === 'food'),
    false,
    'legal staple goods must not appear in hideout exchange'
  );

  // Exact spread & visible stock math for narcotics (base price 100, stock 10)
  const narcQuote = getHideoutExchangeQuote({ price: 100, stock: 10 });
  assert.deepEqual(narcQuote, { buyPrice: 112, sellPrice: 88, visibleStock: 6 });

  // Buying a legal commodity at the hideout is rejected
  const legalBuy = buyCommodity(hideoutTrading, 'food', 1);
  assert.equal(legalBuy.ok, false);

  // Buying above visibleStock (6) is rejected even though main market stock is 10
  assert.equal(getMaxBuyableQuantity(hideoutTrading, 'narcotics'), 6);
  const overBuy = buyCommodity(hideoutTrading, 'narcotics', 7);
  assert.equal(overBuy.ok, false);

  // Buying 4t at hideout charges 4 * 112 = 448 Cr and reduces the SHARED main market stock 10 -> 6
  const bought = buyCommodity(hideoutTrading, 'narcotics', 4);
  assert.equal(bought.ok, true);
  assert.equal(bought.state.credits, 5000 - 448);
  assert.equal(bought.state.cargo.narcotics, 4);
  assert.equal(bought.state.avgCostBasis.narcotics, 112);
  assert.equal(
    bought.state.market.find((m) => m.id === 'narcotics')?.stock,
    6,
    'buying at hideout must decrement shared system market stock'
  );

  // Selling 2t back at hideout pays 2 * 88 = 176 Cr (spread loss) and restores shared stock 6 -> 8
  const sold = sellCommodity(bought.state, 'narcotics', 2);
  assert.equal(sold.ok, true);
  assert.equal(sold.revenue, 176);
  assert.equal(sold.netProfit, -48);
  assert.equal(sold.state.credits, 5000 - 448 + 176);
  assert.equal(sold.state.market.find((m) => m.id === 'narcotics')?.stock, 8);

  // Heat laundering: verify literal costs at heat = 50 across all 4 locations
  // Lawful main station: 30 + 28*50 + 0.55*2500 = 2805 Cr
  const lawful50 = getBountyHeatStatus(50, false, 'orbital_station');
  const outpost50 = getBountyHeatStatus(50, false, 'customs_outpost');
  const freeport50 = getBountyHeatStatus(50, true, 'orbital_station');
  const hideout50 = getBountyHeatStatus(50, false, 'smuggler_hideout');
  assert.equal(lawful50.clearanceCost, 2805);
  assert.equal(outpost50.clearanceCost, Math.round(2805 * (2.2 / 3.0))); // 2057
  assert.equal(freeport50.clearanceCost, Math.round(2805 * 0.72)); // 2020
  assert.equal(hideout50.clearanceCost, Math.round(2805 * (2.0 / 3.0))); // 1870

  // Security clearance view uses "Scrub ID" label at hideout
  const secView = buildSecurityClearanceView(50, 5000, false, 'smuggler_hideout');
  assert.equal(secView.buttonLabel, `Scrub ID (${hideout50.clearanceCost} Cr)`);
  assert.equal(secView.isOutpost, false);

  // Clearing heat at hideout applies Freeport hostility relief (-10, not lawful -25)
  const wantedHideoutState: TradingState = {
    ...hideoutTrading,
    credits: 5000,
    bountyHeat: 50,
    factionHostility: { [hideoutSys.faction]: 35 },
  };
  const cleared = clearBountyHeatAtStation(wantedHideoutState, hideoutSys);
  assert.equal(cleared.ok, true);
  assert.equal(cleared.cost, hideout50.clearanceCost);
  assert.equal(cleared.state.bountyHeat, 0);
  assert.equal(cleared.state.credits, 5000 - hideout50.clearanceCost);
  assert.equal(
    cleared.state.factionHostility?.[hideoutSys.faction],
    35 - SMUGGLING_BALANCE_CONFIG.clearance.freeportHostilityRelief
  );
});

test("Smuggler's Hideout Phase 5: NEXUS Sector Database hides undiscovered hideouts and reveals discovered ones; Overview reflects docked hideout", () => {
  const sector = generateGalaxySector(1984);
  const hideoutSys = sector.find((s) => hasSmugglerHideout(s))!;
  assert.ok(hideoutSys);

  const undiscoveredTrading = createInitialTradingState(hideoutSys);
  const dbBefore = selectNexusDatabase({
    systems: sector,
    currentSystem: hideoutSys,
    trading: undiscoveredTrading,
  });
  const entryBefore = dbBefore.systems.find((s) => s.id === hideoutSys.id)!;
  assert.equal(entryBefore.hasDiscoveredSmugglerHideout, false);
  // No system in the entire sector leaks an undiscovered hideout
  assert.equal(
    dbBefore.systems.every((s) => !s.hasDiscoveredSmugglerHideout),
    true
  );

  // Once discovered, ONLY that system's hideout is shown in NEXUS Sector DB
  const key = makeDiscoveredStructureKey(hideoutSys.id, 'smuggler_hideout');
  const discoveredTrading: TradingState = {
    ...undiscoveredTrading,
    structureId: 'smuggler_hideout',
    discoveredStructures: [key],
  };
  const dbAfter = selectNexusDatabase({
    systems: sector,
    currentSystem: hideoutSys,
    trading: discoveredTrading,
  });
  const entryAfter = dbAfter.systems.find((s) => s.id === hideoutSys.id)!;
  assert.equal(entryAfter.hasDiscoveredSmugglerHideout, true);
  assert.equal(
    dbAfter.systems.filter((s) => s.hasDiscoveredSmugglerHideout).length,
    1
  );

  // NEXUS Overview displays Smuggler's Hideout labels from the registry when docked there
  const hud: HudSnapshot = {
    phase: 'paused',
    isDocked: true,
    speedMps: 0,
    maxSpeedMps: 360,
    throttle: 0,
    cruiseActive: false,
    canEngageCruise: false,
    massLockBodyName: null,
    hull: 100,
    maxHull: 100,
    shield: 100,
    maxShield: 100,
    weaponHeat: 0,
    credits: discoveredTrading.credits,
    cargoUsed: 0,
    cargoCapacity: 20,
    fuel: 7,
    maxFuel: 7,
    currentSystemId: hideoutSys.id,
    currentSystemName: hideoutSys.name,
    currentSystemEconomy: hideoutSys.economy,
    currentSystemSecurity: hideoutSys.securityLevel,
    currentSystemFaction: hideoutSys.faction,
    currentStationArchetype: hideoutSys.stationArchetype,
    currentStationName: hideoutSys.stationName,
    dockedStructureId: 'smuggler_hideout',
    currentStellarClass: hideoutSys.stellarClass,
    currentAnomalyType: hideoutSys.anomalyType,
    currentAnomalyName: hideoutSys.anomalyName ?? null,
    gravityPullPct: 0,
    selectedJumpSystemName: null,
    selectedJumpDistanceLY: null,
    canJumpSelected: false,
    autoDockActive: false,
    canAutoDock: false,
    hyperspaceCountdown: null,
    hyperspaceFlash: 0,
    isScoopingFuel: false,
    sunDistanceMeters: 50000,
    shipId: 'courier',
    shipName: 'Courier',
    captainName: 'Cmdr. Vega',
    customShipName: 'Starling',
    upgrades: discoveredTrading.upgrades,
    asteroidsCleared: 0,
    pirateKills: 0,
    combatRank: 'Harmless',
    activePirateCount: 0,
    activePatrolCount: 0,
    activeCommercialCount: 0,
    hostileMarkers: [],
    distanceFlownKm: 0,
    invertPitch: false,
    mouseSteerEnabled: true,
    mouseSteerActive: false,
    gimbalLocked: false,
    cameraMode: 'cockpit',
    visualQuality: 'high',
    muted: false,
    volume: 0.75,
    voiceEnabled: true,
    target: null,
    waypoints: [],
    lockedWaypointId: 'smuggler-hideout-bay',
    docking: {
      distanceMeters: 0,
      speedMps: 0,
      lateralOffset: 0,
      facingAngleDeg: 0,
      corridorAngleDeg: 0,
      isSpeedSafe: true,
      isCorridorAligned: true,
      isOrientationAligned: true,
      isReadyToDock: false,
      isInsideBay: true,
      statusLabel: 'DOCKED',
    },
    alertMessage: null,
    activeContracts: [],
    bountyHeat: 0,
    patrolScanHail: null,
  };

  const overview = selectNexusOverview({
    hud,
    trading: discoveredTrading,
    currentSystem: hideoutSys,
    systems: sector,
    selectedMapSystem: null,
    routeDestSystem: null,
    activeRoutePlan: null,
  });
  assert.equal(overview.vesselInfo.locationLabel, `Docked · ${hideoutSys.name} Smuggler's Hideout`);
  assert.equal(overview.systemInfo.dockedStationName, `${hideoutSys.name} Smuggler's Hideout`);
  assert.equal(overview.systemInfo.dockedStationArchetype, "Smuggler's Hideout");
});




