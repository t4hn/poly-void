/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GalaxyMapModal } from './components/GalaxyMapModal';
import { GameHud } from './components/GameHud';
import { NexusOverlay } from './components/NexusOverlay';
import { EscapePodModal, GameOverModal, PauseModal } from './components/StatusModals';
import { TitleOverlay, type NewCareerConfig } from './components/TitleOverlay';
import { type SaleToast, TradingModal } from './components/TradingModal';
import { sanitizeCaptainName, sanitizeShipCustomName } from './game/identity';
import type { NexusSectionId } from './game/nexus';
import { SpaceSimEngine } from './game/SpaceSimEngine';
import { getCombatRankProgress } from './game/combat';
import {
  abandonContract,
  acceptContract,
  advanceBountyContractKill,
  advanceMiningContracts,
  advanceSurveyContracts,
  claimContractReward,
  generateBulletinBoard,
  getActiveContracts,
  refreshBulletinBoardForDocking,
} from './game/contracts';
import {
  distanceLY,
  generateGalaxySector,
  planMultiHopRoute,
  rollRandomSectorSeed,
} from './game/galaxy';
import { getFactionStanding } from './game/factions';
import { COMMERCIAL_DESTRUCTION_REP_PENALTY } from './game/commercial';
import { markSystemDiscovered } from './game/phenomena';
import {
  clearSavedGame,
  LEGACY_SETTINGS_STORAGE_KEY,
  loadGameFromStorage,
  loadSettingsFromStorage,
  readSavedSectorSeed,
  saveGameToStorage,
  saveSettingsToStorage,
  SETTINGS_STORAGE_KEY,
  type PilotSettings,
} from './game/saveState';
import { detectSoftwareGl } from './game/LowPolyHelpers';
import { detectDefaultVisualQuality } from './game/spaceDepth';
import { DEFAULT_SHIP_ID, getShipClassSpec } from './game/ships';
import {
  DEFAULT_STATION_STRUCTURE_ID,
  getDockingActionPlan,
  isSecondaryStationStructure,
} from './game/stationServices';
import { markStructureDiscovered } from './game/hideoutStructures';
import { resolveDockedStructureForSystem } from './game/systemStructures';
import {
  applyBountyHeatDecay,
  applyEmergencyDistressJump,
  applyEscapePodEjection,
  applyHyperspaceHeatDecay,
  applyPatrolCrimePenalty,
  awardPirateBounty,
  buyCommodity,
  buyMaxCommodity,
  clearBountyHeatAtStation,
  collectSalvageOre,
  createDefaultUpgrades,
  createInitialTradingState,
  createStationMarket,
  getCargoUsed,
  grantFactionReputation,
  type PatrolScanResolutionChoice,
  purchaseCargoExtension,
  purchaseFuelScoop,
  purchasePulseLaserMk2,
  purchaseShieldBooster,
  purchaseShipClass,
  recordVisitedMarket,
  refuelShip,
  repairHull,
  resolvePatrolScanAction,
  sellCommodity,
} from './game/trading';
import { applyHudThemeToDocument } from './game/themes';
import type {
  GamePhase,
  HudSnapshot,
  HudThemeId,
  ShipClassId,
  StarSystem,
  TradingState,
  VisualQuality,
} from './game/types';

function createInitialHud(
  initialSystem: StarSystem,
  initialTrading: TradingState,
  initialSettings: PilotSettings
): HudSnapshot {
  const initialShip = getShipClassSpec(initialTrading.shipId);
  return {
    phase: 'title',
    isDocked: false,
    speedMps: 0,
    maxSpeedMps: initialShip.maxSpeedMps,
    throttle: 0.18,
    cruiseActive: false,
    canEngageCruise: true,
    massLockBodyName: null,
    hull: initialTrading.hull,
    maxHull: initialTrading.maxHull,
    shield: initialTrading.maxHull,
    maxShield: initialTrading.maxHull,
    weaponHeat: 0,
    credits: initialTrading.credits,
    cargoUsed: getCargoUsed(initialTrading.cargo),
    cargoCapacity: initialTrading.cargoCapacity,
    fuel: initialTrading.fuel,
    maxFuel: initialTrading.maxFuel,
    currentSystemId: initialSystem.id,
    currentSystemName: initialSystem.name,
    currentSystemEconomy: initialSystem.economy,
    currentSystemSecurity: initialSystem.securityLevel,
    currentSystemFaction: initialSystem.faction,
    currentStationArchetype: initialSystem.stationArchetype,
    currentStationName: initialSystem.stationName,
    currentStellarClass: initialSystem.stellarClass,
    currentAnomalyType: initialSystem.anomalyType,
    currentAnomalyName: initialSystem.anomalyName ?? null,
    gravityPullPct: 0,
    selectedJumpSystemName: null,
    selectedJumpDistanceLY: null,
    canJumpSelected: false,
    autoDockActive: false,
    canAutoDock: false,
    hyperspaceCountdown: null,
    hyperspaceFlash: 0,
    isScoopingFuel: false,
    sunDistanceMeters: 40000,
    shipId: initialShip.id,
    shipName: initialShip.name,
    captainName: sanitizeCaptainName(initialTrading.captainName),
    customShipName: sanitizeShipCustomName(initialTrading.customShipName),
    upgrades: { ...initialTrading.upgrades },
    asteroidsCleared: 0,
    pirateKills: initialTrading.pirateKills,
    combatRank: getCombatRankProgress(initialTrading.pirateKills).rank,
    activePirateCount: 0,
    activePatrolCount: 0,
    activeCommercialCount: 0,
    hostileMarkers: [],
    distanceFlownKm: 0,
    invertPitch: initialSettings.invertPitch,
    mouseSteerEnabled: initialSettings.mouseSteerEnabled,
    mouseSteerActive: false,
    gimbalLocked: false,
    cameraMode: initialSettings.cameraMode,
    visualQuality: initialSettings.visualQuality,
    muted: initialSettings.muted,
    volume: initialSettings.volume,
    voiceEnabled: initialSettings.voiceEnabled,
    target: null,
    waypoints: [],
    lockedWaypointId: 'station-bay',
    docking: {
      distanceMeters: 25000,
      speedMps: 0,
      lateralOffset: 0,
      facingAngleDeg: 0,
      corridorAngleDeg: 0,
      isSpeedSafe: true,
      isCorridorAligned: true,
      isOrientationAligned: true,
      isReadyToDock: false,
      isInsideBay: false,
      statusLabel: 'STANDBY — APPROACH BAY',
    },
    alertMessage: null,
    activeContracts: getActiveContracts(initialTrading),
    bountyHeat: initialTrading.bountyHeat ?? 0,
    patrolScanHail: null,
  };
}

export default function App() {
  const initialSession = useMemo(() => {
    const params =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    if (params?.get('reset') === '1') {
      clearSavedGame();
    }

    const savedSeed = readSavedSectorSeed();
    if (savedSeed !== null) {
      const savedSector = generateGalaxySector(savedSeed);
      const restored = loadGameFromStorage(savedSector);
      if (restored) {
        const hasBoard =
          restored.trading.availableContracts &&
          restored.trading.availableContracts.length > 0 &&
          restored.trading.contractsSystemId === restored.system.id;
        const hydratedTrading = hasBoard
          ? restored.trading
          : refreshBulletinBoardForDocking(restored.trading, restored.system, savedSector, 1);
        return {
          sectorSeed: savedSeed,
          sector: savedSector,
          trading: hydratedTrading,
          system: restored.system,
          savedAt: restored.savedAt,
          hasSavedLog: true,
        };
      }
    }

    const freshSeed = rollRandomSectorSeed();
    const freshSector = generateGalaxySector(freshSeed);
    const freshDefault = freshSector[0];
    const fresh = createInitialTradingState(freshDefault);
    return {
      sectorSeed: freshSeed,
      sector: freshSector,
      trading: {
        ...fresh,
        availableContracts: generateBulletinBoard(
          freshDefault,
          freshSector,
          1,
          fresh.cargoCapacity
        ),
        contractsSystemId: freshDefault.id,
      },
      system: freshDefault,
      savedAt: null as number | null,
      hasSavedLog: false,
    };
  }, []);

  const initialSettings = useMemo(() => {
    const loaded = loadSettingsFromStorage();
    try {
      const hasStored =
        typeof window !== 'undefined' &&
        window.localStorage &&
        (window.localStorage.getItem(SETTINGS_STORAGE_KEY) ||
          window.localStorage.getItem(LEGACY_SETTINGS_STORAGE_KEY));
      if (!hasStored && typeof window !== 'undefined') {
        loaded.visualQuality = detectDefaultVisualQuality(
          detectSoftwareGl(),
          typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : undefined
        );
      }
    } catch {
      // ignore storage errors
    }
    return loaded;
  }, []);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const radarCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<SpaceSimEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [sectorSeed, setSectorSeed] = useState<number>(() => initialSession.sectorSeed);
  const galaxySector = useMemo(
    () =>
      sectorSeed === initialSession.sectorSeed
        ? initialSession.sector
        : generateGalaxySector(sectorSeed),
    [sectorSeed, initialSession]
  );
  const defaultSystem = galaxySector[0];

  const [trading, setTrading] = useState<TradingState>(() => initialSession.trading);
  const [hud, setHud] = useState<HudSnapshot>(() =>
    createInitialHud(initialSession.system, initialSession.trading, initialSettings)
  );
  const [hudTheme, setHudTheme] = useState<HudThemeId>(() => initialSettings.hudTheme);
  const [tradeFeedback, setTradeFeedback] = useState<string | null>(null);
  const [saleToast, setSaleToast] = useState<SaleToast | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(initialSession.savedAt);
  const [hasSavedLog, setHasSavedLog] = useState<boolean>(initialSession.hasSavedLog);
  const [titleView, setTitleView] = useState<'title' | 'create'>('title');
  const [draftSeed, setDraftSeed] = useState<number>(() => initialSession.sectorSeed);
  const [starMapOpen, setStarMapOpen] = useState(false);
  const [nexusOpen, setNexusOpen] = useState(false);
  const [nexusSection, setNexusSection] = useState<NexusSectionId>('overview');
  const [selectedMapSystemId, setSelectedMapSystemId] = useState<string | null>(null);
  const [routeDestinationId, setRouteDestinationId] = useState<string | null>(null);
  const [escapePodSummary, setEscapePodSummary] = useState<{
    systemName: string;
    lostCargoTons: number;
  } | null>(null);

  const marketSeedRef = useRef(1);
  const tradingRef = useRef(trading);
  tradingRef.current = trading;
  const galaxySectorRef = useRef(galaxySector);
  galaxySectorRef.current = galaxySector;
  const defaultSystemRef = useRef(defaultSystem);
  defaultSystemRef.current = defaultSystem;
  const sectorSeedRef = useRef(sectorSeed);
  sectorSeedRef.current = sectorSeed;
  const routeDestinationIdRef = useRef<string | null>(routeDestinationId);
  routeDestinationIdRef.current = routeDestinationId;

  const currentSystem = useMemo(
    () => galaxySector.find((s) => s.id === trading.systemId) ?? defaultSystem,
    [galaxySector, defaultSystem, trading.systemId]
  );

  const previewSector = useMemo(
    () => (draftSeed === sectorSeed ? galaxySector : generateGalaxySector(draftSeed)),
    [draftSeed, sectorSeed, galaxySector]
  );
  const previewSystem = previewSector[0];

  const selectedMapSystem = useMemo(
    () =>
      selectedMapSystemId
        ? galaxySector.find((s) => s.id === selectedMapSystemId) ?? null
        : null,
    [galaxySector, selectedMapSystemId]
  );

  const routeDestSystem = useMemo(
    () =>
      routeDestinationId
        ? galaxySector.find((s) => s.id === routeDestinationId) ?? null
        : null,
    [galaxySector, routeDestinationId]
  );

  const activeRoutePlan = useMemo(() => {
    if (!routeDestSystem || routeDestSystem.id === currentSystem.id) return null;
    return planMultiHopRoute(
      currentSystem,
      routeDestSystem,
      galaxySector,
      trading.fuel,
      trading.maxFuel,
      trading.discoveredSystemIds ?? ['sys-0'],
      trading.upgrades.fuelScoop
    );
  }, [
    currentSystem,
    routeDestSystem,
    galaxySector,
    trading.fuel,
    trading.maxFuel,
    trading.discoveredSystemIds,
    trading.upgrades.fuelScoop,
  ]);

  const selectedJumpSystem = useMemo(() => {
    if (activeRoutePlan?.reachable && activeRoutePlan.nextHopSystem) {
      return activeRoutePlan.nextHopSystem;
    }
    if (
      selectedMapSystem &&
      selectedMapSystem.id !== currentSystem.id &&
      distanceLY(currentSystem, selectedMapSystem) <= trading.maxFuel
    ) {
      return selectedMapSystem;
    }
    return null;
  }, [activeRoutePlan, selectedMapSystem, currentSystem, trading.maxFuel]);

  const persistSave = useCallback((nextState: TradingState) => {
    const sector = galaxySectorRef.current;
    const fallbackSys = defaultSystemRef.current;
    const sys = sector.find((s) => s.id === nextState.systemId) ?? fallbackSys;
    const saved = saveGameToStorage(nextState, sys);
    if (saved) {
      setLastSavedAt(saved.savedAt);
      setHasSavedLog(true);
    }
  }, []);

  const syncEngineTrading = useCallback((next: TradingState) => {
    const sector = galaxySectorRef.current;
    const fallbackSys = defaultSystemRef.current;
    const sys = sector.find((s) => s.id === next.systemId) ?? fallbackSys;
    const enrichedContracts = getActiveContracts(next).map((c) =>
      c.type === 'haulage' && c.commodityId
        ? {
            ...c,
            progress: Math.min(c.targetCount, next.cargo[c.commodityId] ?? 0),
          }
        : c
    );
    engineRef.current?.syncTradingMeta({
      credits: next.credits,
      cargo: next.cargo,
      cargoUsed: getCargoUsed(next.cargo),
      cargoCapacity: next.cargoCapacity,
      bountyHeat: next.bountyHeat ?? 0,
      fuel: next.fuel,
      maxFuel: next.maxFuel,
      hull: next.hull,
      shipId: next.shipId ?? DEFAULT_SHIP_ID,
      captainName: sanitizeCaptainName(next.captainName),
      customShipName: sanitizeShipCustomName(next.customShipName),
      pirateKills: next.pirateKills,
      upgrades: next.upgrades ?? createDefaultUpgrades(),
      system: sys,
      activeContracts: enrichedContracts,
      factionReputation: next.factionReputation,
      factionHostility: next.factionHostility,
      careerFlightSec: next.careerFlightSec,
      discoveredStructures: next.discoveredStructures ?? [],
    });
  }, []);

  const showSaleToast = useCallback((toast: Omit<SaleToast, 'id'>) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    const id = Date.now();
    setSaleToast({ ...toast, id });
    toastTimerRef.current = window.setTimeout(() => {
      setSaleToast((cur) => (cur?.id === id ? null : cur));
    }, 4500);
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    document.body.dataset.state = 'title';

    const engine = new SpaceSimEngine(
      mount,
      initialSession.system,
      {
        onHudUpdate: (snapshot) => {
          setHud(snapshot);
        },
      onPhaseChange: (phase: GamePhase) => {
        document.body.dataset.state = phase;
        if (phase !== 'paused') {
          setSaveFeedback(null);
        }
      },
      onDockRequested: (structureId) => {
        setStarMapOpen(false);
        setTradeFeedback(null);
        setTrading((prev) => {
          const activeSector = galaxySectorRef.current;
          const sys = activeSector.find((s) => s.id === prev.systemId) ?? defaultSystemRef.current;
          // Service-driven docking policy: structures with market/blackMarket sync market & visited log;
          // only structures with contracts refresh the bulletin board.
          const plan = getDockingActionPlan(structureId);
          if (!plan.syncMarket && !plan.refreshContracts) {
            const nextState: TradingState = {
              ...prev,
              structureId: plan.structureId,
            };
            syncEngineTrading(nextState);
            persistSave(nextState);
            return nextState;
          }
          marketSeedRef.current += 1;
          let nextState: TradingState = {
            ...prev,
            structureId: plan.structureId,
            ...(plan.syncMarket ? { market: createStationMarket(sys, marketSeedRef.current) } : {}),
          };
          if (plan.refreshContracts) {
            nextState = refreshBulletinBoardForDocking(
              nextState,
              sys,
              activeSector,
              marketSeedRef.current
            );
          }
          if (plan.recordVisited) {
            nextState = recordVisitedMarket(nextState, sys);
          }
          syncEngineTrading(nextState);
          persistSave(nextState);
          return nextState;
        });
      },
      onStructureDiscovered: (systemId, structureId) => {
        setTrading((prev) => {
          const res = markStructureDiscovered(prev.discoveredStructures, systemId, structureId);
          if (!res.newlyDiscovered) return prev;
          const nextState: TradingState = {
            ...prev,
            discoveredStructures: res.nextKeys,
          };
          persistSave(nextState);
          return nextState;
        });
      },
      onCanisterCollected: (commodityId, units, bountyCredits, isPirateCargo) => {
        setTrading((prev) => {
          const res = collectSalvageOre(prev, commodityId, units, bountyCredits);
          let nextState = res.state;
          if (!isPirateCargo) {
            const miningRes = advanceMiningContracts(nextState, nextState.systemId, 1);
            nextState = miningRes.state;
            if (miningRes.newlyReadyContracts.length > 0) {
              engineRef.current?.audio.playBountyChime(false);
              engineRef.current?.setAlert(
                `ASSAY QUOTA COMPLETE — DOCK TO CLAIM +${miningRes.newlyReadyContracts[0].rewardCredits.toFixed(0)} Cr`,
                3.4
              );
            }
          }
          syncEngineTrading(nextState);
          return nextState;
        });
      },
      onPirateDestroyed: (_pirateName, bountyCr, missionContractId) => {
        setTrading((prev) => {
          const res = awardPirateBounty(prev, bountyCr);
          let nextState = res.state;
          let contractCompleted = false;
          let standingPromoted = false;
          const activeSector = galaxySectorRef.current;
          const sys = activeSector.find((s) => s.id === prev.systemId) ?? defaultSystemRef.current;

          if (sys.faction !== 'The Unaligned' && sys.securityLevel !== 'Anarchy') {
            const patrolRep = grantFactionReputation(nextState, sys.faction, 5);
            nextState = patrolRep.state;
            if (patrolRep.promoted) {
              standingPromoted = true;
            }
          }

          if (missionContractId) {
            const activeMission = getActiveContracts(nextState).find(
              (c) => c.id === missionContractId
            );
            const issuerSys =
              (activeMission
                ? activeSector.find((s) => s.id === activeMission.issuerSystemId)
                : null) ?? sys;
            const issuerFaction = activeMission?.issuerFaction ?? issuerSys.faction;
            const bonusRate = getFactionStanding(
              issuerFaction,
              nextState.factionReputation?.[issuerFaction] ?? 0
            ).contractBonusRate;

            const bountyRes = advanceBountyContractKill(nextState, missionContractId, bonusRate);
            nextState = bountyRes.state;
            if (bountyRes.completedContract) {
              contractCompleted = true;
              const repRes = grantFactionReputation(nextState, issuerFaction, 25);
              nextState = repRes.state;
              if (repRes.promoted) {
                standingPromoted = true;
              }
              const payoutText =
                bountyRes.bonusCredits > 0
                  ? `+${bountyRes.rewardCredits.toFixed(0)} Cr (+${bountyRes.bonusCredits.toFixed(0)} Rank)`
                  : `+${bountyRes.rewardCredits.toFixed(0)} Cr`;
              engineRef.current?.setAlert(
                repRes.promoted
                  ? `CONTRACT COMPLETE · ${payoutText} · ${issuerFaction.toUpperCase()} RANK: ${repRes.newStanding.title.toUpperCase()}`
                  : `CONTRACT COMPLETE: ${bountyRes.completedContract.title.toUpperCase()} · ${payoutText}`,
                3.6
              );
            }
          }
          engineRef.current?.audio.playBountyChime(
            res.promoted || contractCompleted || standingPromoted
          );
          syncEngineTrading(nextState);
          persistSave(nextState);
          return nextState;
        });
      },
      onPatrolAttacked: (_patrolName, faction) => {
        setTrading((prev) => {
          const penaltyRes = applyPatrolCrimePenalty(prev, faction, 'attack');
          const nextState = penaltyRes.state;
          syncEngineTrading(nextState);
          persistSave(nextState);
          return nextState;
        });
      },
      onPatrolDestroyed: (_patrolName, faction) => {
        setTrading((prev) => {
          const penaltyRes = applyPatrolCrimePenalty(prev, faction, 'destroy');
          const nextState = penaltyRes.state;
          syncEngineTrading(nextState);
          persistSave(nextState);
          return nextState;
        });
      },
      onHeatDecay: (elapsedSec) => {
        setTrading((prev) => {
          const res = applyBountyHeatDecay(prev, elapsedSec, 'flight');
          if (res.heatDelta === 0) return prev;
          syncEngineTrading(res.state);
          return res.state;
        });
      },
      onCommercialDestroyed: (_vesselName, faction) => {
        setTrading((prev) => {
          const penaltyRes = grantFactionReputation(
            prev,
            faction,
            -COMMERCIAL_DESTRUCTION_REP_PENALTY
          );
          const nextState = penaltyRes.state;
          syncEngineTrading(nextState);
          persistSave(nextState);
          return nextState;
        });
      },
      onEscapePodEjected: () => {
        setStarMapOpen(false);
        setNexusOpen(false);
        setTradeFeedback(null);
        setTrading((prev) => {
          const sys =
            galaxySectorRef.current.find((s) => s.id === prev.systemId) ?? defaultSystemRef.current;
          const res = applyEscapePodEjection(prev);
          const nextState: TradingState = {
            ...res.state,
            structureId: DEFAULT_STATION_STRUCTURE_ID,
            market: createStationMarket(sys, ++marketSeedRef.current),
          };
          syncEngineTrading(nextState);
          persistSave(nextState);
          setEscapePodSummary({
            systemName: sys.name,
            lostCargoTons: res.lostCargoTons,
          });
          return nextState;
        });
      },
      onToggleStarMap: () => {
        engineRef.current?.audio.playUiBlip('tab');
        setStarMapOpen((prev) => !prev);
      },
      onHyperspaceComplete: (destination, fuelUsedLY) => {
        setStarMapOpen(false);
        setNexusOpen(false);
        const targetRouteId = routeDestinationIdRef.current;
        if (!targetRouteId || targetRouteId === destination.id) {
          setRouteDestinationId(null);
          setSelectedMapSystemId(null);
        } else {
          setSelectedMapSystemId(targetRouteId);
        }
        setTradeFeedback(null);
        setTrading((prev) => {
          const baseNext: TradingState = {
            ...prev,
            fuel: Math.max(0, Math.round((prev.fuel - fuelUsedLY) * 10) / 10),
            systemId: destination.id,
            systemName: destination.name,
            economy: destination.economy,
            techLevel: destination.techLevel,
            faction: destination.faction,
            stationArchetype: destination.stationArchetype,
            structureId: DEFAULT_STATION_STRUCTURE_ID,
            securityLevel: destination.securityLevel,
            discoveredSystemIds: markSystemDiscovered(prev.discoveredSystemIds, destination.id)
              .nextIds,
            market: createStationMarket(destination, 1),
          };
          const decayed = applyHyperspaceHeatDecay(baseNext, 1).state;
          const surveyRes = advanceSurveyContracts(decayed, destination.id);
          const nextState = surveyRes.state;
          if (surveyRes.newlyReadyContracts.length > 0) {
            engineRef.current?.audio.playBountyChime(false);
            engineRef.current?.setAlert(
              `TELEMETRY SURVEY CAPTURED — DOCK TO CLAIM +${surveyRes.newlyReadyContracts[0].rewardCredits.toFixed(0)} Cr`,
              3.8
            );
          }
          syncEngineTrading(nextState);
          persistSave(nextState);
          return nextState;
        });
      },
      onFuelScooped: (newFuelLY) => {
        setTrading((prev) => {
          if (Math.abs(prev.fuel - newFuelLY) < 0.05) return prev;
          return { ...prev, fuel: newFuelLY };
        });
      },
      onResolvePatrolScan: (choice: PatrolScanResolutionChoice, _patrolId, faction, timedOut) => {
        const cur = tradingRef.current;
        const sys =
          galaxySectorRef.current.find((s) => s.id === cur.systemId) ?? defaultSystemRef.current;
        const res = resolvePatrolScanAction(cur, choice, faction, sys.securityLevel, { timedOut });
        if (res.ok) {
          tradingRef.current = res.state;
          setTrading(res.state);
          syncEngineTrading(res.state);
          persistSave(res.state);
        }
        return res;
      },
    },
    initialSettings
    );

    engineRef.current = engine;
    syncEngineTrading(tradingRef.current);

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.launch(false);
    }

    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      engine.dispose();
      engineRef.current = null;
    };
  }, [initialSession.system, initialSettings, persistSave, syncEngineTrading]);

  // Passive bounty heat decay while docked (faster than in-flight decay)
  useEffect(() => {
    if (!hud.isDocked || (trading.bountyHeat ?? 0) <= 0) return;
    const timer = window.setInterval(() => {
      setTrading((prev) => {
        const res = applyBountyHeatDecay(prev, 10, 'docked');
        if (res.heatDelta === 0) return prev;
        syncEngineTrading(res.state);
        return res.state;
      });
    }, 10000);
    return () => window.clearInterval(timer);
  }, [hud.isDocked, trading.bountyHeat, syncEngineTrading]);

  // Apply active HUD theme CSS variables & radar tint, and persist pilot settings
  useEffect(() => {
    const def = applyHudThemeToDocument(hudTheme);
    engineRef.current?.setHudThemeRgb(def.accentRgb);
  }, [hudTheme]);

  useEffect(() => {
    saveSettingsToStorage({
      muted: hud.muted,
      volume: hud.volume,
      voiceEnabled: hud.voiceEnabled,
      mouseSteerEnabled: hud.mouseSteerEnabled,
      invertPitch: hud.invertPitch,
      cameraMode: hud.cameraMode,
      hudTheme,
      visualQuality: hud.visualQuality,
    });
  }, [
    hud.muted,
    hud.volume,
    hud.voiceEnabled,
    hud.mouseSteerEnabled,
    hud.invertPitch,
    hud.cameraMode,
    hudTheme,
    hud.visualQuality,
  ]);

  // Sync Star Map & NEXUS open state and selected jump system into engine
  useEffect(() => {
    engineRef.current?.setStarMapOpen(starMapOpen);
  }, [starMapOpen]);

  useEffect(() => {
    engineRef.current?.setNexusOpen(nexusOpen);
  }, [nexusOpen]);

  useEffect(() => {
    engineRef.current?.setSelectedJumpSystem(selectedJumpSystem);
  }, [selectedJumpSystem]);

  useEffect(() => {
    if (hud.hyperspaceCountdown !== null) {
      if (starMapOpen) setStarMapOpen(false);
      if (nexusOpen) setNexusOpen(false);
    }
  }, [hud.hyperspaceCountdown, starMapOpen, nexusOpen]);

  // Keep Trading hull synced with latest live HUD hull on docking
  useEffect(() => {
    if (hud.isDocked) {
      setTrading((prev) => {
        const rounded = Math.round(hud.hull);
        if (Math.round(prev.hull) === rounded) return prev;
        const next = { ...prev, hull: rounded };
        persistSave(next);
        return next;
      });
    }
  }, [hud.isDocked, hud.hull, persistSave]);

  // Attach RadarHUD canvas whenever playing HUD mounts
  useEffect(() => {
    if (hud.phase === 'playing') {
      engineRef.current?.attachRadarCanvas(radarCanvasRef.current);
    } else {
      engineRef.current?.attachRadarCanvas(null);
    }
  }, [hud.phase]);

  // Global Title / NEXUS / Pause / StarMap keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const targetTag = (e.target as HTMLElement | null)?.tagName;
      const isTextInputFocused =
        targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT';

      if (hud.phase === 'title') {
        if (titleView === 'create' && e.code === 'Escape' && !e.repeat) {
          e.preventDefault();
          setTitleView('title');
          return;
        }
        if (
          titleView === 'title' &&
          !isTextInputFocused &&
          (e.code === 'Enter' || e.code === 'Space')
        ) {
          e.preventDefault();
          if (hasSavedLog) {
            const cur = tradingRef.current;
            const sys =
              galaxySectorRef.current.find((s) => s.id === cur.systemId) ?? defaultSystemRef.current;
            const restoredStructure = resolveDockedStructureForSystem(sys, cur.structureId);
            if (isSecondaryStationStructure(restoredStructure)) {
              engineRef.current?.restoreDockedAtStructure(restoredStructure);
            } else {
              engineRef.current?.launch();
            }
          } else {
            setDraftSeed(sectorSeedRef.current);
            setTitleView('create');
          }
          return;
        }
        return;
      }

      if (e.code === 'Tab' && !e.repeat) {
        const pauseMenuOpen = hud.phase === 'paused' && !hud.isDocked;
        const canAccessNexus =
          hud.phase !== 'gameover' &&
          !escapePodSummary &&
          hud.hyperspaceCountdown === null &&
          !pauseMenuOpen;
        if (canAccessNexus) {
          e.preventDefault();
          engineRef.current?.audio.unlock();
          engineRef.current?.audio.playUiBlip('tab');
          setStarMapOpen(false);
          setNexusOpen((prev) => !prev);
          return;
        }
      }

      if (e.code === 'Escape' && !e.repeat) {
        if (nexusOpen) {
          e.preventDefault();
          engineRef.current?.audio.playUiBlip('tab');
          setNexusOpen(false);
          return;
        }
        if (starMapOpen && !isTextInputFocused) {
          e.preventDefault();
          setStarMapOpen(false);
          return;
        }
        if (hud.phase === 'playing') {
          e.preventDefault();
          engineRef.current?.pause();
        } else if (hud.phase === 'paused' && !hud.isDocked) {
          e.preventDefault();
          engineRef.current?.resume();
        }
        return;
      }

      if (e.code === 'KeyP' && !e.repeat && !nexusOpen && !isTextInputFocused) {
        if (starMapOpen) {
          e.preventDefault();
          setStarMapOpen(false);
          return;
        }
        if (hud.phase === 'playing') {
          e.preventDefault();
          engineRef.current?.pause();
        } else if (hud.phase === 'paused' && !hud.isDocked) {
          e.preventDefault();
          engineRef.current?.resume();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    hud.phase,
    hud.isDocked,
    hud.hyperspaceCountdown,
    starMapOpen,
    nexusOpen,
    escapePodSummary,
    titleView,
    hasSavedLog,
  ]);

  const handleLaunch = () => {
    const cur = tradingRef.current;
    const sys =
      galaxySectorRef.current.find((s) => s.id === cur.systemId) ?? defaultSystemRef.current;
    const restoredStructure = resolveDockedStructureForSystem(sys, cur.structureId);
    if (hasSavedLog && isSecondaryStationStructure(restoredStructure)) {
      engineRef.current?.restoreDockedAtStructure(restoredStructure);
      return;
    }
    engineRef.current?.launch();
  };

  const handleToggleInvertPitch = () => {
    engineRef.current?.setInvertPitch(!hud.invertPitch);
  };

  const handleRestartSector = (
    autoPlay: boolean,
    options?: {
      seedOverride?: number;
      captainName?: string;
      customShipName?: string;
      titleMode?: 'title' | 'create';
      persistNewCareer?: boolean;
    }
  ) => {
    clearSavedGame();
    const nextSeed = options?.seedOverride ?? rollRandomSectorSeed(sectorSeedRef.current);
    const nextSector = generateGalaxySector(nextSeed);
    const nextDefault = nextSector[0];
    galaxySectorRef.current = nextSector;
    defaultSystemRef.current = nextDefault;
    sectorSeedRef.current = nextSeed;
    setSectorSeed(nextSeed);
    setDraftSeed(nextSeed);

    const baseTrading = createInitialTradingState(nextDefault, {
      captainName: options?.captainName,
      customShipName: options?.customShipName,
    });
    const freshTrading: TradingState = {
      ...baseTrading,
      availableContracts: generateBulletinBoard(
        nextDefault,
        nextSector,
        1,
        baseTrading.cargoCapacity
      ),
      contractsSystemId: nextDefault.id,
    };
    setTrading(freshTrading);
    setTradeFeedback(null);
    setSaleToast(null);
    setSaveFeedback(null);
    setLastSavedAt(null);
    setHasSavedLog(false);
    setTitleView(options?.titleMode ?? 'title');
    setStarMapOpen(false);
    setNexusOpen(false);
    setSelectedMapSystemId(null);
    setRouteDestinationId(null);
    setEscapePodSummary(null);
    engineRef.current?.restart(nextDefault, autoPlay);
    syncEngineTrading(freshTrading);
    if (options?.persistNewCareer) {
      persistSave(freshTrading);
    }
  };

  const handleChangeDraftSeed = (nextSeed: number) => {
    setDraftSeed(nextSeed);
    if (!hasSavedLog && nextSeed !== sectorSeedRef.current) {
      const nextSector = generateGalaxySector(nextSeed);
      const nextDefault = nextSector[0];
      galaxySectorRef.current = nextSector;
      defaultSystemRef.current = nextDefault;
      sectorSeedRef.current = nextSeed;
      setSectorSeed(nextSeed);
      const baseTrading = createInitialTradingState(nextDefault, {
        captainName: tradingRef.current.captainName,
        customShipName: tradingRef.current.customShipName,
      });
      const freshTrading: TradingState = {
        ...baseTrading,
        availableContracts: generateBulletinBoard(
          nextDefault,
          nextSector,
          1,
          baseTrading.cargoCapacity
        ),
        contractsSystemId: nextDefault.id,
      };
      setTrading(freshTrading);
      engineRef.current?.restart(nextDefault, false);
      syncEngineTrading(freshTrading);
    }
  };

  const handleLaunchNewCareer = (config: NewCareerConfig) => {
    handleRestartSector(true, {
      seedOverride: config.sectorSeed,
      captainName: config.captainName,
      customShipName: config.customShipName,
      titleMode: 'title',
      persistNewCareer: true,
    });
  };

  const handleManualSave = () => {
    const nextSnapshot: TradingState = {
      ...tradingRef.current,
      hull: Math.round(hud.hull),
      fuel: Math.round(hud.fuel * 10) / 10,
    };
    setTrading(nextSnapshot);
    persistSave(nextSnapshot);
    engineRef.current?.audio.playTrade();
    setTradeFeedback('Progress saved to commander log');
    setSaveFeedback('Commander progress saved');
  };

  const handleResetSave = () => {
    handleRestartSector(false, { titleMode: 'create' });
  };

  const handleBuy = (commodityId: string, qty: number) => {
    const res = buyCommodity(trading, commodityId, qty);
    if (res.ok) {
      const nextState = recordVisitedMarket(res.state, currentSystem);
      engineRef.current?.audio.playTrade();
      setTrading(nextState);
      syncEngineTrading(nextState);
      persistSave(nextState);
      const itemName = trading.market.find((m) => m.id === commodityId)?.name ?? commodityId;
      setTradeFeedback(`Purchased ${qty}t ${itemName}`);
    } else if (res.error) {
      setTradeFeedback(res.error);
    }
  };

  const handleBuyMax = (commodityId: string) => {
    const res = buyMaxCommodity(trading, commodityId);
    if (res.ok) {
      const nextState = recordVisitedMarket(res.state, currentSystem);
      engineRef.current?.audio.playTrade();
      setTrading(nextState);
      syncEngineTrading(nextState);
      persistSave(nextState);
      const itemName = trading.market.find((m) => m.id === commodityId)?.name ?? commodityId;
      setTradeFeedback(`Purchased ${res.quantityBought}t ${itemName} (Max)`);
    } else if (res.error) {
      setTradeFeedback(res.error);
    }
  };

  const handleSell = (commodityId: string, qty: number) => {
    const res = sellCommodity(trading, commodityId, qty);
    if (res.ok) {
      const nextState = recordVisitedMarket(res.state, currentSystem);
      engineRef.current?.audio.playTrade();
      setTrading(nextState);
      syncEngineTrading(nextState);
      persistSave(nextState);
      const itemName = trading.market.find((m) => m.id === commodityId)?.name ?? commodityId;
      setTradeFeedback(`Sold ${qty}t ${itemName} for +${res.revenue.toFixed(1)} Cr`);
      showSaleToast({
        commodityName: itemName,
        quantity: qty,
        revenue: res.revenue,
        netProfit: res.netProfit,
      });
    } else if (res.error) {
      setTradeFeedback(res.error);
    }
  };

  const handleClearBountyHeat = () => {
    const res = clearBountyHeatAtStation(trading, currentSystem);
    if (res.ok) {
      engineRef.current?.audio.playTrade();
      setTrading(res.state);
      syncEngineTrading(res.state);
      persistSave(res.state);
      setTradeFeedback(
        `Customs heat cleared for ${res.cost.toFixed(0)} Cr`
      );
    } else if (res.error) {
      setTradeFeedback(res.error);
    }
  };

  const handleRefuel = () => {
    const discountRate = getFactionStanding(
      currentSystem.faction,
      trading.factionReputation?.[currentSystem.faction] ?? 0
    ).discountRate;
    const res = refuelShip(trading, discountRate);
    if (res.ok) {
      engineRef.current?.audio.playTrade();
      setTrading(res.state);
      syncEngineTrading(res.state);
      persistSave(res.state);
      setTradeFeedback(`Refueled +${res.addedLY.toFixed(1)} LY for ${res.cost.toFixed(1)} Cr`);
    }
  };

  const handleRepairHull = () => {
    const discountRate = getFactionStanding(
      currentSystem.faction,
      trading.factionReputation?.[currentSystem.faction] ?? 0
    ).discountRate;
    const res = repairHull(trading, discountRate);
    if (res.ok) {
      engineRef.current?.audio.playTrade();
      setTrading(res.state);
      syncEngineTrading(res.state);
      persistSave(res.state);
      setTradeFeedback(`Hull repaired for ${res.cost.toFixed(1)} Cr`);
    }
  };

  const handleUpgradeCargo = () => {
    const rebateRate = getFactionStanding(
      currentSystem.faction,
      trading.factionReputation?.[currentSystem.faction] ?? 0
    ).shipyardRebateRate;
    const res = purchaseCargoExtension(trading, rebateRate);
    if (res.ok) {
      engineRef.current?.audio.playUpgrade();
      setTrading(res.state);
      syncEngineTrading(res.state);
      persistSave(res.state);
      setTradeFeedback(`Cargo Bay expanded to ${res.state.cargoCapacity}t (${res.cost.toFixed(1)} Cr)`);
    } else if (res.error) {
      setTradeFeedback(res.error);
    }
  };

  const handleUpgradePulseLaser = () => {
    const rebateRate = getFactionStanding(
      currentSystem.faction,
      trading.factionReputation?.[currentSystem.faction] ?? 0
    ).shipyardRebateRate;
    const res = purchasePulseLaserMk2(trading, rebateRate);
    if (res.ok) {
      engineRef.current?.audio.playUpgrade();
      setTrading(res.state);
      syncEngineTrading(res.state);
      persistSave(res.state);
      setTradeFeedback(`Pulse Laser Mk II installed (${res.cost.toFixed(1)} Cr)`);
    } else if (res.error) {
      setTradeFeedback(res.error);
    }
  };

  const handleUpgradeShieldBooster = () => {
    const rebateRate = getFactionStanding(
      currentSystem.faction,
      trading.factionReputation?.[currentSystem.faction] ?? 0
    ).shipyardRebateRate;
    const res = purchaseShieldBooster(trading, rebateRate);
    if (res.ok) {
      engineRef.current?.audio.playUpgrade();
      setTrading(res.state);
      syncEngineTrading(res.state);
      persistSave(res.state);
      setTradeFeedback(`Shield Booster installed (+50% capacity · ${res.cost.toFixed(1)} Cr)`);
    } else if (res.error) {
      setTradeFeedback(res.error);
    }
  };

  const handleUpgradeFuelScoop = () => {
    const rebateRate = getFactionStanding(
      currentSystem.faction,
      trading.factionReputation?.[currentSystem.faction] ?? 0
    ).shipyardRebateRate;
    const res = purchaseFuelScoop(trading, rebateRate);
    if (res.ok) {
      engineRef.current?.audio.playUpgrade();
      setTrading(res.state);
      syncEngineTrading(res.state);
      persistSave(res.state);
      setTradeFeedback(`Solar Fuel Scoop installed (${res.cost.toFixed(1)} Cr)`);
    } else if (res.error) {
      setTradeFeedback(res.error);
    }
  };

  const handlePurchaseShip = (targetShipId: ShipClassId) => {
    const rebateRate = getFactionStanding(
      currentSystem.faction,
      trading.factionReputation?.[currentSystem.faction] ?? 0
    ).shipyardRebateRate;
    const res = purchaseShipClass(trading, targetShipId, currentSystem, rebateRate);
    if (res.ok) {
      engineRef.current?.audio.playUpgrade();
      setTrading(res.state);
      syncEngineTrading(res.state);
      persistSave(res.state);
      setTradeFeedback(
        `Commissioned ${res.shipName} (Trade-in -${res.tradeInCredit.toFixed(1)} Cr${
          res.rebateSaved > 0 ? ` · Standing Rebate -${res.rebateSaved.toFixed(1)} Cr` : ''
        } · ${res.netCost.toFixed(1)} Cr net)`
      );
    } else if (res.error) {
      setTradeFeedback(res.error);
    }
  };

  const handleAcceptContract = (contractId: string) => {
    const res = acceptContract(trading, contractId);
    if (res.ok && res.contract) {
      engineRef.current?.audio.playTrade();
      setTrading(res.state);
      syncEngineTrading(res.state);
      persistSave(res.state);
      setTradeFeedback(`Accepted contract: ${res.contract.title}`);
    } else if (res.error) {
      setTradeFeedback(res.error);
    }
  };

  const handleClaimContract = (contractId: string) => {
    const targetContract = getActiveContracts(trading).find((c) => c.id === contractId);
    const issuerSys =
      (targetContract
        ? galaxySector.find((s) => s.id === targetContract.issuerSystemId)
        : null) ?? currentSystem;
    const issuerFaction = targetContract?.issuerFaction ?? issuerSys.faction;
    const payoutBonusRate = getFactionStanding(
      issuerFaction,
      trading.factionReputation?.[issuerFaction] ?? 0
    ).contractBonusRate;

    const res = claimContractReward(trading, contractId, payoutBonusRate);
    if (res.ok && res.contract) {
      let nextState = res.state;
      const issuerRep = grantFactionReputation(nextState, issuerFaction, 25);
      nextState = issuerRep.state;

      let promotedBanner: string | null = issuerRep.promoted
        ? `${issuerFaction} Standing: ${issuerRep.newStanding.title}`
        : null;

      if (res.contract.targetSystemId !== res.contract.issuerSystemId) {
        const targetSys = galaxySector.find((s) => s.id === res.contract!.targetSystemId);
        if (targetSys && targetSys.faction !== issuerFaction) {
          const targetRep = grantFactionReputation(nextState, targetSys.faction, 10);
          nextState = targetRep.state;
          if (!promotedBanner && targetRep.promoted) {
            promotedBanner = `${targetSys.faction} Standing: ${targetRep.newStanding.title}`;
          }
        }
      }

      engineRef.current?.audio.playBountyChime(true);
      setTrading(nextState);
      syncEngineTrading(nextState);
      persistSave(nextState);
      const bonusNote =
        res.bonusCredits > 0 ? ` (incl. +${res.bonusCredits.toFixed(1)} Cr standing bonus)` : '';
      setTradeFeedback(
        promotedBanner
          ? `Contract completed: +${res.rewardCredits.toFixed(1)} Cr${bonusNote} · Promoted (${promotedBanner})`
          : `Contract completed: +${res.rewardCredits.toFixed(1)} Cr${bonusNote} (${res.contract.title})`
      );
    } else if (res.error) {
      setTradeFeedback(res.error);
    }
  };

  const handleAbandonContract = (contractId: string) => {
    const res = abandonContract(trading, contractId);
    if (res.ok) {
      engineRef.current?.audio.playUiBlip('tab');
      setTrading(res.state);
      syncEngineTrading(res.state);
      persistSave(res.state);
      setTradeFeedback('Contract abandoned');
    }
  };

  const handleDistressJump = (rescueSystem: StarSystem) => {
    const res = applyEmergencyDistressJump(trading, rescueSystem);
    const nextState: TradingState = {
      ...res.state,
      structureId: DEFAULT_STATION_STRUCTURE_ID,
      discoveredSystemIds: markSystemDiscovered(res.state.discoveredSystemIds, rescueSystem.id)
        .nextIds,
    };
    setStarMapOpen(false);
    setNexusOpen(false);
    setSelectedMapSystemId(null);
    setRouteDestinationId(null);
    setTrading(nextState);
    syncEngineTrading(nextState);
    persistSave(nextState);
    engineRef.current?.triggerDistressJump(rescueSystem);
  };

  const handleUndock = () => {
    setTradeFeedback(null);
    setSaleToast(null);
    setNexusOpen(false);
    const nextState: TradingState = isSecondaryStationStructure(trading.structureId)
      ? { ...trading, structureId: DEFAULT_STATION_STRUCTURE_ID }
      : trading;
    if (nextState !== trading) {
      setTrading(nextState);
      syncEngineTrading(nextState);
    }
    persistSave(nextState);
    engineRef.current?.undock();
  };

  const handleInitiateJump = () => {
    setStarMapOpen(false);
    setNexusOpen(false);
    engineRef.current?.triggerHyperspaceJump();
  };

  const savedSummary = hasSavedLog
    ? {
        captainName: sanitizeCaptainName(trading.captainName),
        customShipName: sanitizeShipCustomName(trading.customShipName),
        shipClassName: getShipClassSpec(trading.shipId).name,
        systemName: trading.systemName,
        credits: trading.credits,
        cargoUsed: getCargoUsed(trading.cargo),
      }
    : null;

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#090d16]">
      <div
        ref={canvasMountRef}
        data-testid="space-viewport"
        className={`fixed inset-0 w-full h-full ${
          hud.phase === 'playing' && !starMapOpen && !nexusOpen && !hud.isDocked
            ? 'cursor-crosshair'
            : ''
        }`}
      />

      {hud.phase === 'title' && (
        <TitleOverlay
          mode={titleView}
          invertPitch={hud.invertPitch}
          sectorSeed={sectorSeed}
          starterSystem={defaultSystem}
          savedSummary={savedSummary}
          draftSeed={draftSeed}
          previewSystem={previewSystem}
          onEnterCreate={() => {
            setDraftSeed(sectorSeed);
            setTitleView('create');
          }}
          onBackToTitle={() => setTitleView('title')}
          onChangeDraftSeed={handleChangeDraftSeed}
          onToggleInvertPitch={handleToggleInvertPitch}
          onContinue={handleLaunch}
          onLaunchNewCareer={handleLaunchNewCareer}
        />
      )}

      {hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          uiOverlayOpen={starMapOpen || nexusOpen || Boolean(escapePodSummary)}
          radarCanvasRef={radarCanvasRef}
          onDockNow={() => engineRef.current?.triggerManualDockIfReady()}
          onToggleAutoDock={() => engineRef.current?.toggleAutoDock()}
          onToggleCruise={() => engineRef.current?.toggleCruiseDrive()}
          onCycleTarget={() => engineRef.current?.cycleTargetWaypoint()}
          onSelectWaypoint={(id) => engineRef.current?.selectWaypoint(id)}
          onSelectTarget={(id) => engineRef.current?.selectTarget(id)}
          onToggleStarMap={() => {
            engineRef.current?.audio.unlock();
            engineRef.current?.audio.playUiBlip('tab');
            setNexusOpen(false);
            setStarMapOpen((prev) => !prev);
          }}
          onToggleNexus={() => {
            engineRef.current?.audio.unlock();
            engineRef.current?.audio.playUiBlip('tab');
            setStarMapOpen(false);
            setNexusOpen((prev) => !prev);
          }}
          onTriggerJump={() => engineRef.current?.triggerHyperspaceJump()}
          onResolvePatrolScan={(choice) => engineRef.current?.resolvePatrolScan(choice)}
          routeSummary={
            activeRoutePlan?.reachable && activeRoutePlan.totalJumps > 1 && routeDestSystem
              ? {
                  destinationName: routeDestSystem.name,
                  remainingHops: activeRoutePlan.totalJumps,
                  needsRefuelNext: Boolean(activeRoutePlan.legs[0]?.needsRefuelAtFrom),
                }
              : null
          }
        />
      )}

      <GalaxyMapModal
        open={starMapOpen && (hud.phase === 'playing' || hud.isDocked) && !nexusOpen && !escapePodSummary}
        systems={galaxySector}
        sectorSeed={sectorSeed}
        currentSystem={currentSystem}
        selectedSystem={selectedMapSystem}
        routePlan={activeRoutePlan}
        fuel={trading.fuel}
        maxFuel={trading.maxFuel}
        credits={trading.credits}
        cargo={trading.cargo}
        avgCostBasis={trading.avgCostBasis}
        bountyHeat={trading.bountyHeat ?? 0}
        activeContracts={getActiveContracts(trading)}
        discoveredSystemIds={trading.discoveredSystemIds ?? ['sys-0']}
        discoveredStructures={trading.discoveredStructures ?? []}
        visitedMarkets={trading.visitedMarkets ?? {}}
        factionReputation={trading.factionReputation}
        factionHostility={trading.factionHostility}
        hasFuelScoop={trading.upgrades.fuelScoop}
        isDocked={hud.isDocked}
        onSelectSystem={(sys) => {
          engineRef.current?.audio.unlock();
          engineRef.current?.audio.playUiBlip('select');
          setSelectedMapSystemId(sys.id);
          setRouteDestinationId(sys.id === currentSystem.id ? null : sys.id);
        }}
        onClearRoute={() => {
          engineRef.current?.audio.playUiBlip('tab');
          setRouteDestinationId(null);
          setSelectedMapSystemId(null);
        }}
        onInitiateJump={handleInitiateJump}
        onDistressJump={handleDistressJump}
        onClose={() => {
          engineRef.current?.audio.playUiBlip('tab');
          setStarMapOpen(false);
        }}
      />

      <TradingModal
        open={hud.phase === 'paused' && hud.isDocked && !escapePodSummary}
        trading={trading}
        currentSystem={currentSystem}
        selectedRouteDestSystem={routeDestSystem}
        tradeFeedback={tradeFeedback}
        saleToast={saleToast}
        lastSavedAt={lastSavedAt}
        onTabSwitch={() => engineRef.current?.audio.playUiBlip('tab')}
        onBuy={handleBuy}
        onBuyMax={handleBuyMax}
        onSell={handleSell}
        onClearBountyHeat={handleClearBountyHeat}
        onRefuel={handleRefuel}
        onRepairHull={handleRepairHull}
        onUpgradeCargo={handleUpgradeCargo}
        onUpgradePulseLaser={handleUpgradePulseLaser}
        onUpgradeShieldBooster={handleUpgradeShieldBooster}
        onUpgradeFuelScoop={handleUpgradeFuelScoop}
        onPurchaseShip={handlePurchaseShip}
        onAcceptContract={handleAcceptContract}
        onClaimContract={handleClaimContract}
        onAbandonContract={handleAbandonContract}
        onSaveGame={handleManualSave}
        onResetGame={handleResetSave}
        onUndock={handleUndock}
        onOpenNexus={() => {
          engineRef.current?.audio.unlock();
          engineRef.current?.audio.playUiBlip('tab');
          setStarMapOpen(false);
          setNexusOpen(true);
        }}
      />

      <NexusOverlay
        open={nexusOpen && hud.phase !== 'title' && hud.phase !== 'gameover' && !escapePodSummary}
        activeSection={nexusSection}
        onSelectSection={(sec) => {
          engineRef.current?.audio.playUiBlip('tab');
          setNexusSection(sec);
        }}
        onClose={() => {
          engineRef.current?.audio.playUiBlip('tab');
          setNexusOpen(false);
        }}
        onOpenGalaxyMap={() => {
          engineRef.current?.audio.playUiBlip('tab');
          setNexusOpen(false);
          setStarMapOpen(true);
        }}
        hud={hud}
        trading={trading}
        systems={galaxySector}
        currentSystem={currentSystem}
        selectedMapSystem={selectedMapSystem}
        routeDestSystem={routeDestSystem}
        activeRoutePlan={activeRoutePlan}
      />

      {escapePodSummary && (
        <EscapePodModal
          systemName={escapePodSummary.systemName}
          lostCargoTons={escapePodSummary.lostCargoTons}
          credits={trading.credits}
          combatRank={getCombatRankProgress(trading.pirateKills).rank}
          onContinue={() => setEscapePodSummary(null)}
        />
      )}

      {hud.phase === 'paused' && !hud.isDocked && !nexusOpen && (
        <PauseModal
          hud={hud}
          hudTheme={hudTheme}
          saveFeedback={saveFeedback}
          onChangeHudTheme={setHudTheme}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onChangeVolume={(vol) => engineRef.current?.setVolume(vol)}
          onToggleVoice={() => engineRef.current?.toggleVoice()}
          onToggleMouseSteer={() => engineRef.current?.toggleMouseSteer()}
          onToggleInvertPitch={handleToggleInvertPitch}
          onToggleCamera={() => engineRef.current?.toggleCameraMode()}
          onChangeVisualQuality={(q: VisualQuality) => engineRef.current?.setVisualQuality(q)}
          onResume={() => engineRef.current?.resume()}
          onSaveGame={handleManualSave}
          onRestart={() =>
            handleRestartSector(true, {
              captainName: tradingRef.current.captainName,
              customShipName: tradingRef.current.customShipName,
            })
          }
          onResetSave={handleResetSave}
          onTitle={() => {
            setTitleView('title');
            engineRef.current?.restart(currentSystem, false);
            syncEngineTrading(tradingRef.current);
          }}
        />
      )}

      {hud.phase === 'gameover' && (
        <GameOverModal
          hud={hud}
          onTryAgain={() =>
            handleRestartSector(true, {
              captainName: tradingRef.current.captainName,
              customShipName: tradingRef.current.customShipName,
            })
          }
          onTitle={() => handleRestartSector(false, { titleMode: 'title' })}
        />
      )}
    </main>
  );
}
