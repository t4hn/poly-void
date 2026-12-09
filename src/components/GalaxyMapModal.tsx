import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type MultiHopRoutePlan,
  canJumpToSystem,
  distanceLY,
  findDistressRescueSystem,
  hasReachableNeighbor,
  planMultiHopRoute,
} from '../game/galaxy';
import {
  CANONICAL_FACTIONS,
  getFactionSpec,
  getFactionStanding,
  getStationArchetypeLabel,
} from '../game/factions';
import { hasSmugglerHideout, isStructureDiscovered } from '../game/hideoutStructures';
import { hasCustomsOutpost } from '../game/systemStructures';
import {
  DEFAULT_MAP_VIEWPORT,
  type LabelCandidate,
  MAP_DRAG_THRESHOLD_PX,
  MAP_LY_PX,
  MAP_MAX_ZOOM,
  MAP_MIN_ZOOM,
  MAP_PAD,
  MAP_SVG_H,
  MAP_SVG_W,
  type MapViewport,
  clampMapViewport,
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
} from '../game/mapViewport';
import { getVisibleSystemPhenomena } from '../game/phenomena';
import { formatEconomyShortList, getShipsSoldAtSystem } from '../game/ships';
import { computeSectorTerritoryLayout } from '../game/territoryMap';
import {
  DISTRESS_JUMP_FEE,
  computeRouteLegalRisk,
  computeTradeMemoryAdvice,
  getSystemTradeHints,
} from '../game/trading';
import type {
  CargoManifest,
  Contract,
  FactionName,
  StarSystem,
  VisitedMarketRecord,
} from '../game/types';
import { FactionEmblem } from './FactionEmblem';
import { FadeOverlay } from './FadeOverlay';

interface GalaxyMapModalProps {
  open: boolean;
  systems: StarSystem[];
  sectorSeed?: number;
  currentSystem: StarSystem;
  selectedSystem: StarSystem | null;
  routePlan?: MultiHopRoutePlan | null;
  fuel: number;
  maxFuel: number;
  credits: number;
  cargo?: CargoManifest;
  avgCostBasis?: Record<string, number>;
  bountyHeat?: number;
  activeContracts?: Contract[];
  discoveredSystemIds?: string[];
  discoveredStructures?: string[];
  visitedMarkets?: Record<string, VisitedMarketRecord>;
  factionReputation?: Partial<Record<FactionName, number>>;
  factionHostility?: Partial<Record<FactionName, number>>;
  hasFuelScoop?: boolean;
  isDocked: boolean;
  onSelectSystem: (system: StarSystem) => void;
  onClearRoute?: () => void;
  onInitiateJump: () => void;
  onDistressJump: (rescueSystem: StarSystem) => void;
  onClose: () => void;
}

interface PointerPos {
  clientX: number;
  clientY: number;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const GalaxyMapModal: React.FC<GalaxyMapModalProps> = ({
  open,
  systems,
  sectorSeed,
  currentSystem,
  selectedSystem,
  routePlan: externalRoutePlan,
  fuel,
  maxFuel,
  credits,
  cargo = {},
  avgCostBasis = {},
  bountyHeat = 0,
  activeContracts = [],
  discoveredSystemIds = ['sys-0'],
  discoveredStructures = [],
  visitedMarkets = {},
  factionReputation = {},
  factionHostility = {},
  hasFuelScoop = false,
  isDocked,
  onSelectSystem,
  onClearRoute,
  onInitiateJump,
  onDistressJump,
  onClose,
}) => {
  const [showTerritories, setShowTerritories] = useState(false);
  const [selectedFactionFilter, setSelectedFactionFilter] = useState<FactionName | null>(null);
  const [viewport, setViewport] = useState<MapViewport>(DEFAULT_MAP_VIEWPORT);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [hoveredSystemId, setHoveredSystemId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchActiveIdx, setSearchActiveIdx] = useState(0);

  const mapStageRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const minimapSvgRef = useRef<SVGSVGElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const viewportRef = useRef<MapViewport>(viewport);
  viewportRef.current = viewport;

  const animFrameRef = useRef<number | null>(null);
  const activePointersRef = useRef<Map<number, PointerPos>>(new Map());
  const dragStartRef = useRef<PointerPos | null>(null);
  const didDragRef = useRef(false);
  const suppressNextClickRef = useRef(false);
  const minimapDraggingRef = useRef(false);

  const reducedMotion = useMemo(() => prefersReducedMotion(), []);

  const cancelViewportAnimation = useCallback(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
  }, []);

  const animateViewportTo = useCallback(
    (rawTarget: MapViewport, durationMs = 240) => {
      const target = clampMapViewport(rawTarget);
      cancelViewportAnimation();
      const start = viewportRef.current;
      if (
        reducedMotion ||
        durationMs <= 0 ||
        (Math.abs(start.centerX - target.centerX) < 0.25 &&
          Math.abs(start.centerY - target.centerY) < 0.25 &&
          Math.abs(start.zoom - target.zoom) < 0.005)
      ) {
        setViewport(target);
        return;
      }

      const startTime = performance.now();
      const step = (now: number) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        const next: MapViewport = {
          centerX: start.centerX + (target.centerX - start.centerX) * eased,
          centerY: start.centerY + (target.centerY - start.centerY) * eased,
          zoom: start.zoom + (target.zoom - start.zoom) * eased,
        };
        setViewport(next);
        if (t < 1) {
          animFrameRef.current = requestAnimationFrame(step);
        } else {
          animFrameRef.current = null;
          setViewport(target);
        }
      };
      animFrameRef.current = requestAnimationFrame(step);
    },
    [cancelViewportAnimation, reducedMotion]
  );

  // Clean transient interactions when modal closes
  useEffect(() => {
    if (!open) {
      cancelViewportAnimation();
      activePointersRef.current.clear();
      dragStartRef.current = null;
      didDragRef.current = false;
      suppressNextClickRef.current = false;
      minimapDraggingRef.current = false;
      setIsDragging(false);
      setHoveredSystemId(null);
      setSearchOpen(false);
    }
  }, [open, cancelViewportAnimation]);

  useEffect(() => () => cancelViewportAnimation(), [cancelViewportAnimation]);

  const territoryLayout = useMemo(() => computeSectorTerritoryLayout(systems), [systems]);
  const factionCounts = useMemo(() => {
    const counts: Partial<Record<FactionName, number>> = {};
    for (const s of systems) {
      counts[s.faction] = (counts[s.faction] ?? 0) + 1;
    }
    return counts;
  }, [systems]);

  const inspected = selectedSystem ?? currentSystem;
  const inspectedFactionSpec = getFactionSpec(inspected.faction);
  const inspectedStanding = getFactionStanding(
    inspected.faction,
    factionReputation[inspected.faction] ?? 0
  );
  const computedRoutePlan =
    externalRoutePlan !== undefined
      ? externalRoutePlan
      : inspected.id !== currentSystem.id
        ? planMultiHopRoute(
            currentSystem,
            inspected,
            systems,
            fuel,
            maxFuel,
            discoveredSystemIds,
            hasFuelScoop
          )
        : null;

  const isMultiHop = Boolean(
    computedRoutePlan && computedRoutePlan.reachable && computedRoutePlan.totalJumps > 1
  );
  const hasPlottedRoute = Boolean(
    computedRoutePlan && computedRoutePlan.reachable && computedRoutePlan.systems.length >= 2
  );
  const nextHopSystem =
    computedRoutePlan?.reachable && computedRoutePlan.nextHopSystem
      ? computedRoutePlan.nextHopSystem
      : inspected.id !== currentSystem.id
        ? inspected
        : null;

  const directJumpCheck = canJumpToSystem(currentSystem, inspected, fuel, maxFuel);
  const nextHopJumpCheck = nextHopSystem
    ? canJumpToSystem(currentSystem, nextHopSystem, fuel, maxFuel)
    : directJumpCheck;

  const inspectedVisitedRecord = visitedMarkets[inspected.id] ?? null;
  const tradeHints = getSystemTradeHints(
    inspected,
    cargo,
    avgCostBasis,
    inspectedVisitedRecord
  );
  const tradeMemory = computeTradeMemoryAdvice(inspected, visitedMarkets);
  const routeLegalRisk = computeRouteLegalRisk(inspected, cargo, bountyHeat, undefined, {
    factionReputation,
    factionHostility,
  });

  const inspectedContracts = activeContracts.filter((c) => c.targetSystemId === inspected.id);
  const inspectedPhenomena = getVisibleSystemPhenomena(inspected, discoveredSystemIds);
  const inspectedDotColor =
    !inspectedPhenomena.isDiscovered && inspected.stellarClass !== 'standard'
      ? inspected.index % 2 === 0
        ? '#fde047'
        : '#fed7aa'
      : inspected.sunCssColor;
  const isStranded = !hasReachableNeighbor(currentSystem, systems, fuel, maxFuel);
  const distressTarget = isStranded ? findDistressRescueSystem(currentSystem, systems, maxFuel) : null;

  const inspectedShips = getShipsSoldAtSystem(inspected);

  const reachableNeighbors = useMemo(
    () =>
      systems
        .filter((s) => s.id !== currentSystem.id)
        .map((s) => ({
          system: s,
          dist: Math.round(distanceLY(currentSystem, s) * 10) / 10,
        }))
        .filter((entry) => entry.dist <= maxFuel)
        .sort((a, b) => a.dist - b.dist),
    [systems, currentSystem, maxFuel]
  );

  const routeSystemIds = useMemo(
    () => new Set(computedRoutePlan?.reachable ? computedRoutePlan.systems.map((s) => s.id) : []),
    [computedRoutePlan]
  );

  const searchResults = useMemo(
    () => filterAndRankSearchSystems(systems, searchQuery, currentSystem, distanceLY).slice(0, 8),
    [systems, searchQuery, currentSystem]
  );

  useEffect(() => {
    setSearchActiveIdx(0);
  }, [searchQuery]);

  // View manipulation helpers
  const handleZoomByFactor = useCallback(
    (factor: number) => {
      const vp = viewportRef.current;
      const next = zoomMapAtWorldPoint(vp, factor, vp.centerX, vp.centerY);
      animateViewportTo(next, 200);
    },
    [animateViewportTo]
  );

  const handleResetView = useCallback(() => {
    animateViewportTo(DEFAULT_MAP_VIEWPORT, 240);
  }, [animateViewportTo]);

  const handleCenterOnMe = useCallback(() => {
    const vp = viewportRef.current;
    animateViewportTo(computeFocusViewportForSystem(currentSystem, vp.zoom, 2.2), 260);
  }, [animateViewportTo, currentSystem]);

  const handleFitRoute = useCallback(() => {
    if (!computedRoutePlan?.reachable || computedRoutePlan.systems.length < 2) return;
    animateViewportTo(computeFitRouteViewport(computedRoutePlan.systems), 280);
  }, [animateViewportTo, computedRoutePlan]);

  const handleJumpToSearchSystem = useCallback(
    (sys: StarSystem) => {
      onSelectSystem(sys);
      setSearchQuery(sys.name);
      setSearchOpen(false);
      setHoveredSystemId(null);
      animateViewportTo(computeFocusViewportForSystem(sys, viewportRef.current.zoom, 2.8), 280);
      searchInputRef.current?.blur();
    },
    [animateViewportTo, onSelectSystem]
  );

  // Non-passive wheel zoom toward cursor (prevents page/overlay scroll behind the map)
  useEffect(() => {
    const stageEl = mapStageRef.current;
    if (!open || !stageEl) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.deltaY === 0) return;

      cancelViewportAnimation();
      const svgEl = svgRef.current ?? stageEl;
      const rect = svgEl.getBoundingClientRect();
      const vp = viewportRef.current;
      const world = clientToSvgWorld(e.clientX, e.clientY, rect, vp);
      const clampedDelta = Math.max(-180, Math.min(180, e.deltaY));
      const factor = Math.exp(-clampedDelta * 0.0028);
      const next = zoomMapAtWorldPoint(vp, factor, world.x, world.y);
      setViewport(next);
    };

    stageEl.addEventListener('wheel', onWheel, { passive: false });
    return () => stageEl.removeEventListener('wheel', onWheel);
  }, [open, cancelViewportAnimation]);

  // Unified mouse + touch drag pan and two-finger pinch zoom
  useEffect(() => {
    if (!open) return;

    const onWindowPointerMove = (e: PointerEvent) => {
      const pointers = activePointersRef.current;
      if (!pointers.has(e.pointerId)) return;

      const prevPos = pointers.get(e.pointerId)!;
      const nextPos: PointerPos = { clientX: e.clientX, clientY: e.clientY };

      const svgEl = svgRef.current ?? mapStageRef.current;
      if (!svgEl) return;
      const rect = svgEl.getBoundingClientRect();

      if (pointers.size === 1) {
        const dx = nextPos.clientX - prevPos.clientX;
        const dy = nextPos.clientY - prevPos.clientY;
        pointers.set(e.pointerId, nextPos);

        const origin = dragStartRef.current;
        if (!didDragRef.current && origin) {
          const totalMoved = Math.hypot(
            nextPos.clientX - origin.clientX,
            nextPos.clientY - origin.clientY
          );
          if (totalMoved >= MAP_DRAG_THRESHOLD_PX) {
            didDragRef.current = true;
            setIsDragging(true);
            setHoveredSystemId(null);
          }
        }

        if (didDragRef.current) {
          cancelViewportAnimation();
          setViewport((prev) => panMapByClientDelta(prev, dx, dy, rect));
        }
      } else if (pointers.size >= 2) {
        const entries = Array.from(pointers.entries());
        const otherEntry = entries.find(([id]) => id !== e.pointerId);
        if (!otherEntry) {
          pointers.set(e.pointerId, nextPos);
          return;
        }
        const otherPos = otherEntry[1];
        const prevDist = Math.hypot(prevPos.clientX - otherPos.clientX, prevPos.clientY - otherPos.clientY);
        const nextDist = Math.hypot(nextPos.clientX - otherPos.clientX, nextPos.clientY - otherPos.clientY);
        const prevMidX = (prevPos.clientX + otherPos.clientX) * 0.5;
        const prevMidY = (prevPos.clientY + otherPos.clientY) * 0.5;
        const nextMidX = (nextPos.clientX + otherPos.clientX) * 0.5;
        const nextMidY = (nextPos.clientY + otherPos.clientY) * 0.5;

        pointers.set(e.pointerId, nextPos);
        didDragRef.current = true;
        setIsDragging(true);
        setHoveredSystemId(null);
        cancelViewportAnimation();

        setViewport((prev) => {
          let updated = panMapByClientDelta(prev, nextMidX - prevMidX, nextMidY - prevMidY, rect);
          if (prevDist > 4 && nextDist > 4) {
            const worldMid = clientToSvgWorld(nextMidX, nextMidY, rect, updated);
            updated = zoomMapAtWorldPoint(updated, nextDist / prevDist, worldMid.x, worldMid.y);
          }
          return updated;
        });
      }
    };

    const endPointer = (e: PointerEvent) => {
      const pointers = activePointersRef.current;
      if (!pointers.has(e.pointerId)) return;
      pointers.delete(e.pointerId);
      if (pointers.size === 0) {
        if (didDragRef.current) {
          suppressNextClickRef.current = true;
          window.setTimeout(() => {
            suppressNextClickRef.current = false;
          }, 0);
        }
        dragStartRef.current = null;
        didDragRef.current = false;
        setIsDragging(false);
      } else if (pointers.size === 1) {
        const remaining = Array.from(pointers.values())[0];
        dragStartRef.current = remaining;
      }
    };

    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', endPointer);
    window.addEventListener('pointercancel', endPointer);
    return () => {
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', endPointer);
      window.removeEventListener('pointercancel', endPointer);
    };
  }, [open, cancelViewportAnimation]);

  // Minimap click/drag panning
  const panFromMinimapClient = useCallback(
    (clientX: number, clientY: number) => {
      const mmEl = minimapSvgRef.current;
      if (!mmEl) return;
      const rect = mmEl.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      cancelViewportAnimation();
      setViewport((prev) =>
        clampMapViewport({
          centerX: nx * MAP_SVG_W,
          centerY: ny * MAP_SVG_H,
          zoom: prev.zoom,
        })
      );
    },
    [cancelViewportAnimation]
  );

  useEffect(() => {
    if (!open) return;
    const onMove = (e: PointerEvent) => {
      if (!minimapDraggingRef.current) return;
      panFromMinimapClient(e.clientX, e.clientY);
    };
    const onUp = () => {
      minimapDraggingRef.current = false;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [open, panFromMinimapClient]);

  // Map keyboard shortcuts (preserving M and H in SpaceSimEngine, and never moving the ship)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const targetEl = e.target as HTMLElement | null;
      const isInputFocused =
        targetEl?.tagName === 'INPUT' ||
        targetEl?.tagName === 'TEXTAREA' ||
        targetEl?.tagName === 'SELECT' ||
        Boolean(targetEl?.isContentEditable);

      if (isInputFocused) return;

      // Support M to close when docked (when undocked, SpaceSimEngine toggles it)
      if (e.code === 'KeyM' && !e.repeat && isDocked) {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setSearchOpen(true);
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      if (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd') {
        e.preventDefault();
        handleZoomByFactor(1.32);
        return;
      }
      if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') {
        e.preventDefault();
        handleZoomByFactor(1 / 1.32);
        return;
      }
      if ((e.code === 'Digit0' || e.code === 'Numpad0' || e.code === 'KeyR') && !e.repeat) {
        e.preventDefault();
        handleResetView();
        return;
      }
      if (e.code === 'KeyC' && !e.repeat) {
        e.preventDefault();
        handleCenterOnMe();
        return;
      }
      if (e.code === 'KeyF' && !e.repeat && hasPlottedRoute) {
        e.preventDefault();
        handleFitRoute();
        return;
      }
      if (e.code === 'KeyX' && !e.repeat) {
        e.preventDefault();
        setIsExpanded((prev) => !prev);
        return;
      }

      // Pan via Arrow keys or W/A/S/D (ship input is blocked while starMapOpen=true)
      const panStepPx = 56;
      let panDx = 0;
      let panDy = 0;
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') panDx = panStepPx;
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') panDx = -panStepPx;
      else if (e.code === 'ArrowUp' || e.code === 'KeyW') panDy = panStepPx;
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') panDy = -panStepPx;

      if (panDx !== 0 || panDy !== 0) {
        e.preventDefault();
        const rect = (svgRef.current ?? mapStageRef.current)?.getBoundingClientRect() ?? {
          width: MAP_SVG_W,
          height: MAP_SVG_H,
        };
        cancelViewportAnimation();
        setViewport((prev) => panMapByClientDelta(prev, panDx, panDy, rect));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    open,
    isDocked,
    hasPlottedRoute,
    onClose,
    handleZoomByFactor,
    handleResetView,
    handleCenterOnMe,
    handleFitRoute,
    cancelViewportAnimation,
  ]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-map-ui="true"]')) return;

    activePointersRef.current.set(e.pointerId, {
      clientX: e.clientX,
      clientY: e.clientY,
    });
    if (activePointersRef.current.size === 1) {
      dragStartRef.current = { clientX: e.clientX, clientY: e.clientY };
      didDragRef.current = false;
    }
  };

  const handleSystemClick = (sys: StarSystem) => {
    if (suppressNextClickRef.current || didDragRef.current) {
      return;
    }
    onSelectSystem(sys);
  };

  const handleSystemDoubleClick = (e: React.MouseEvent, sys: StarSystem) => {
    e.stopPropagation();
    onSelectSystem(sys);
    setHoveredSystemId(null);
    animateViewportTo(computeFocusViewportForSystem(sys, viewportRef.current.zoom, 3.0), 260);
  };

  // Compute dynamic SVG viewBox and zoom-compensated visual scales
  const clampedVp = useMemo(() => clampMapViewport(viewport), [viewport]);
  const viewBox = useMemo(() => getMapViewBox(clampedVp), [clampedVp]);
  const { iconScale, labelScale } = useMemo(
    () => getZoomCompensatedScale(clampedVp.zoom),
    [clampedVp.zoom]
  );

  // Precompute per-system chart state & anti-overlap labels
  const systemDrawEntries = useMemo(() => {
    return systems.map((sys) => {
      const sx = toMapSvgX(sys.x);
      const sy = toMapSvgY(sys.y);
      const isCurrent = sys.id === currentSystem.id;
      const isSelected = selectedSystem?.id === sys.id;
      const isHovered = hoveredSystemId === sys.id;
      const isNextHop = isMultiHop && nextHopSystem?.id === sys.id;
      const isOnRoute = routeSystemIds.has(sys.id);
      const hasLoggedMarket = Boolean(visitedMarkets[sys.id]);
      const dist = distanceLY(currentSystem, sys);
      const inMaxRange = dist <= maxFuel;
      const canReach = !isCurrent && dist <= Math.min(maxFuel, fuel + 0.001);
      const hasContract = activeContracts.some((c) => c.targetSystemId === sys.id);
      const vis = getVisibleSystemPhenomena(sys, discoveredSystemIds);
      const factionSpec = getFactionSpec(sys.faction);
      const matchesFactionFilter =
        !selectedFactionFilter || sys.faction === selectedFactionFilter;
      const dimmedByFilter = Boolean(
        selectedFactionFilter &&
          !matchesFactionFilter &&
          !isCurrent &&
          !isSelected &&
          !isOnRoute &&
          !hasContract
      );
      const highlightFilteredMatch = Boolean(selectedFactionFilter && matchesFactionFilter);
      const starDotColor =
        !vis.isDiscovered && sys.stellarClass !== 'standard'
          ? sys.index % 2 === 0
            ? '#fde047'
            : '#fed7aa'
          : sys.sunCssColor;

      return {
        sys,
        sx,
        sy,
        isCurrent,
        isSelected,
        isHovered,
        isNextHop,
        isOnRoute,
        hasLoggedMarket,
        dist,
        inMaxRange,
        canReach,
        hasContract,
        vis,
        factionSpec,
        dimmedByFilter,
        highlightFilteredMatch,
        starDotColor,
      };
    });
  }, [
    systems,
    currentSystem,
    selectedSystem,
    hoveredSystemId,
    isMultiHop,
    nextHopSystem,
    routeSystemIds,
    visitedMarkets,
    maxFuel,
    fuel,
    activeContracts,
    discoveredSystemIds,
    selectedFactionFilter,
  ]);

  const labelPlacements = useMemo(() => {
    const candidates: LabelCandidate[] = systemDrawEntries.map((entry) => ({
      system: entry.sys,
      sx: entry.sx,
      sy: entry.sy,
      isCurrent: entry.isCurrent,
      isSelected: entry.isSelected,
      isHovered: entry.isHovered,
      isOnRoute: entry.isOnRoute,
      isNextHop: entry.isNextHop,
      hasContract: entry.hasContract,
      hasLoggedMarket: entry.hasLoggedMarket,
      canReach: entry.canReach,
      inMaxRange: entry.inMaxRange,
      highlightFilteredMatch: entry.highlightFilteredMatch,
      dimmedByFilter: entry.dimmedByFilter,
      hasExoticDiscovered: entry.vis.isDiscovered && entry.vis.hasExoticFeature,
      distLY: entry.dist,
      maxFuel,
    }));
    return selectVisibleSystemLabels(candidates, clampedVp);
  }, [systemDrawEntries, clampedVp, maxFuel]);

  // Hovered system info & normalized screen coordinates (no extra hidden info leaked!)
  const hoveredInfo = useMemo(() => {
    if (!hoveredSystemId || isDragging) return null;
    const entry = systemDrawEntries.find((e) => e.sys.id === hoveredSystemId);
    if (!entry) return null;

    const normX = (entry.sx - viewBox.x) / viewBox.width;
    const normY = (entry.sy - viewBox.y) / viewBox.height;
    if (normX < -0.05 || normX > 1.05 || normY < -0.05 || normY > 1.05) return null;

    return {
      entry,
      normX: Math.max(0.06, Math.min(0.94, normX)),
      normY: Math.max(0.08, Math.min(0.92, normY)),
      placeLeft: normX > 0.62,
      placeAbove: normY > 0.68,
    };
  }, [hoveredSystemId, isDragging, systemDrawEntries, viewBox]);

  const cx = toMapSvgX(currentSystem.x);
  const cy = toMapSvgY(currentSystem.y);
  const maxRangeRadiusPx = maxFuel * MAP_LY_PX;
  const fuelRangeRadiusPx = Math.min(maxFuel, fuel) * MAP_LY_PX;

  const resolvedSeed = sectorSeed ?? currentSystem.sectorSeed ?? systems[0]?.sectorSeed;

  return (
    <FadeOverlay open={open} zIndexClass={isDocked ? 'z-40' : 'z-30'}>
      <div
        role="dialog"
        aria-label="Galactic Chart"
        className="w-full max-w-[1380px] rounded-xl bg-[#090f1d] border hud-modal text-slate-100 p-4 md:p-5 max-h-[94vh] overflow-y-auto lg:h-[92vh] lg:overflow-hidden flex flex-col overscroll-contain"
      >
        {/* Header */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-700/70">
          <div>
            <div
              data-testid="map-sector-seed"
              className="font-mono-tech text-[11px] tracking-[0.22em] uppercase text-[var(--hud-accent)]"
            >
              Astrogation Chart · {systems.length} Systems{resolvedSeed ? ` · Seed #${resolvedSeed}` : ''} · {Object.keys(visitedMarkets).length} Logged Markets
            </div>
            <h2 className="text-xl md:text-2xl font-bold tracking-wide text-slate-50 mt-0.5">
              Sector Galactic Map
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Compact System Search */}
            <div className="relative" data-map-ui="true">
              <div className="flex items-center rounded-md bg-[#060a14] border border-slate-700/80 focus-within:border-[var(--hud-accent)] px-2.5 py-1">
                <input
                  ref={searchInputRef}
                  type="text"
                  data-testid="map-system-search"
                  aria-label="Search systems by name"
                  placeholder="Find system... [/]"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onBlur={() => {
                    window.setTimeout(() => setSearchOpen(false), 120);
                  }}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      e.stopPropagation();
                      if (searchQuery) {
                        setSearchQuery('');
                        setSearchOpen(false);
                      } else {
                        setSearchOpen(false);
                        searchInputRef.current?.blur();
                      }
                      return;
                    }
                    if (e.key === 'ArrowDown' && searchResults.length > 0) {
                      e.preventDefault();
                      setSearchOpen(true);
                      setSearchActiveIdx((prev) => (prev + 1) % searchResults.length);
                      return;
                    }
                    if (e.key === 'ArrowUp' && searchResults.length > 0) {
                      e.preventDefault();
                      setSearchOpen(true);
                      setSearchActiveIdx(
                        (prev) => (prev - 1 + searchResults.length) % searchResults.length
                      );
                      return;
                    }
                    if (e.key === 'Enter' && searchResults.length > 0) {
                      e.preventDefault();
                      const chosen = searchResults[searchActiveIdx] ?? searchResults[0];
                      if (chosen) handleJumpToSearchSystem(chosen);
                    }
                  }}
                  className="w-36 sm:w-44 bg-transparent text-xs font-mono-tech text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchOpen(false);
                    }}
                    className="text-slate-400 hover:text-slate-100 text-xs font-mono-tech px-1 cursor-pointer"
                  >
                    ×
                  </button>
                )}
              </div>

              {searchOpen && searchQuery.trim().length > 0 && (
                <div
                  data-testid="map-search-results"
                  role="listbox"
                  aria-label="Matching star systems"
                  className="absolute left-0 right-0 sm:w-72 mt-1.5 z-30 rounded-lg bg-[#070c18] border border-slate-700/90 shadow-xl overflow-hidden max-h-64 overflow-y-auto"
                >
                  {searchResults.length === 0 ? (
                    <div className="px-3 py-2 text-[11px] font-mono-tech text-slate-400">
                      No matching systems
                    </div>
                  ) : (
                    searchResults.map((sys, idx) => {
                      const dist = distanceLY(currentSystem, sys);
                      const reachableNow = sys.id === currentSystem.id || dist <= fuel + 0.001;
                      const fSpec = getFactionSpec(sys.faction);
                      const active = idx === searchActiveIdx;
                      return (
                        <button
                          key={`search-${sys.id}`}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleJumpToSearchSystem(sys);
                          }}
                          className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 font-mono-tech text-[11px] border-b border-slate-800/70 last:border-b-0 cursor-pointer transition-colors ${
                            active
                              ? 'bg-slate-800/80 text-slate-50'
                              : 'hover:bg-slate-800/50 text-slate-200'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-semibold truncate">{sys.name}</div>
                            <div className="text-[10px] truncate" style={{ color: fSpec.badgeColorCss }}>
                              {fSpec.shortName} · {formatEconomyShortList([sys.economy])}
                            </div>
                          </div>
                          <div
                            className={`shrink-0 text-right tabular-nums text-[10px] font-semibold ${
                              sys.id === currentSystem.id
                                ? 'text-[var(--hud-accent-soft)]'
                                : reachableNow
                                  ? 'text-emerald-300'
                                  : 'text-slate-400'
                            }`}
                          >
                            {sys.id === currentSystem.id ? 'HERE' : `${dist.toFixed(1)} LY`}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              data-testid="map-territory-toggle"
              aria-pressed={showTerritories}
              onClick={() => setShowTerritories((prev) => !prev)}
              className={`rounded-md px-3 py-1.5 border font-mono-tech text-[11px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                showTerritories
                  ? 'hud-btn-active font-semibold'
                  : 'bg-[#060a14] border-slate-700/80 text-slate-300 hover:border-slate-500'
              }`}
            >
              {showTerritories ? 'Territories: On' : 'Territories: Off'}
            </button>

            <button
              type="button"
              data-testid="map-expand-toggle"
              aria-pressed={isExpanded}
              onClick={() => setIsExpanded((prev) => !prev)}
              className={`hidden lg:inline-flex rounded-md px-3 py-1.5 border font-mono-tech text-[11px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isExpanded
                  ? 'hud-btn-active font-semibold'
                  : 'bg-[#060a14] border-slate-700/80 text-slate-300 hover:border-slate-500'
              }`}
            >
              {isExpanded ? 'Show Panel [X]' : 'Expand Map [X]'}
            </button>

            <div className="rounded-md px-3 py-1.5 bg-[#060a14] border border-slate-700/80 font-mono-tech text-xs tabular-nums whitespace-nowrap shrink-0">
              <span className="text-slate-400 mr-1.5">FUEL:</span>
              <span className="text-[var(--hud-accent-soft)] font-bold">
                {fuel.toFixed(1)} / {maxFuel.toFixed(1)} LY
              </span>
            </div>

            {hasFuelScoop && (
              <div className="hidden sm:block rounded-md px-2.5 py-1.5 bg-[#060a14] border border-emerald-500/40 font-mono-tech text-[11px] text-emerald-300 whitespace-nowrap shrink-0">
                Fuel Scoop Online
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-3.5 py-1.5 bg-[#0b1324] border border-slate-500/50 text-slate-200 hud-btn-ghost font-mono-tech text-xs uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Close [M]
            </button>
          </div>
        </div>

        {/* Main Chart + Info Split */}
        <div className="lg:flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 mt-3.5">
          {/* Interactive 2D Star Chart */}
          <div
            className={`${
              isExpanded ? 'lg:col-span-12' : 'lg:col-span-8'
            } rounded-lg bg-[#050811] border border-slate-700/80 flex flex-col lg:min-h-0 lg:h-full overflow-hidden`}
          >
            {/* Interactive Viewport Stage */}
            <div
              ref={mapStageRef}
              data-testid="map-viewport-stage"
              onPointerDown={handleStagePointerDown}
              className={`relative w-full h-[360px] sm:h-[440px] lg:flex-1 lg:min-h-0 lg:h-auto overflow-hidden touch-none select-none ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              {/* Top-Right Compact Navigation Controls */}
              <div
                data-map-ui="true"
                className="absolute top-2.5 right-2.5 z-20 flex flex-wrap items-center justify-end gap-1.5"
              >
                <div className="inline-flex items-center rounded-md bg-[#070c18]/90 border border-slate-700/80 overflow-hidden font-mono-tech text-[11px]">
                  <button
                    type="button"
                    data-testid="map-zoom-out-btn"
                    aria-label="Zoom out"
                    title="Zoom out [-]"
                    disabled={clampedVp.zoom <= MAP_MIN_ZOOM + 0.01}
                    onClick={() => handleZoomByFactor(1 / 1.32)}
                    className="px-2.5 py-1 text-slate-200 hover:bg-slate-800/80 disabled:text-slate-600 disabled:cursor-not-allowed cursor-pointer"
                  >
                    −
                  </button>
                  <span
                    data-testid="map-zoom-level"
                    className="px-2 py-1 text-[10px] text-slate-300 border-x border-slate-800 tabular-nums min-w-[44px] text-center"
                  >
                    {clampedVp.zoom.toFixed(1)}×
                  </span>
                  <button
                    type="button"
                    data-testid="map-zoom-in-btn"
                    aria-label="Zoom in"
                    title="Zoom in [+]"
                    disabled={clampedVp.zoom >= MAP_MAX_ZOOM - 0.01}
                    onClick={() => handleZoomByFactor(1.32)}
                    className="px-2.5 py-1 text-slate-200 hover:bg-slate-800/80 disabled:text-slate-600 disabled:cursor-not-allowed cursor-pointer"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  data-testid="map-center-me-btn"
                  title="Center on current system [C]"
                  onClick={handleCenterOnMe}
                  className="rounded-md px-2.5 py-1 bg-[#070c18]/90 border border-slate-700/80 hover:border-slate-500 text-slate-200 font-mono-tech text-[10px] uppercase tracking-wider cursor-pointer whitespace-nowrap"
                >
                  Center on Me
                </button>

                {hasPlottedRoute && (
                  <button
                    type="button"
                    data-testid="map-fit-route-btn"
                    title="Fit plotted route [F]"
                    onClick={handleFitRoute}
                    className="rounded-md px-2.5 py-1 bg-emerald-950/75 border border-emerald-500/45 hover:border-emerald-400 text-emerald-200 font-mono-tech text-[10px] uppercase tracking-wider cursor-pointer whitespace-nowrap"
                  >
                    Fit Route
                  </button>
                )}

                <button
                  type="button"
                  data-testid="map-reset-view-btn"
                  title="Reset view [R / 0]"
                  disabled={clampedVp.zoom <= MAP_MIN_ZOOM + 0.01}
                  onClick={handleResetView}
                  className="rounded-md px-2.5 py-1 bg-[#070c18]/90 border border-slate-700/80 hover:border-slate-500 disabled:opacity-45 disabled:cursor-not-allowed text-slate-300 font-mono-tech text-[10px] uppercase tracking-wider cursor-pointer whitespace-nowrap"
                >
                  Reset
                </button>
              </div>

              {/* Subtle Top-Left Keyboard/Interaction Hint */}
              <div className="pointer-events-none absolute top-2.5 left-3 z-10 hidden sm:block font-mono-tech text-[10px] text-slate-400/85">
                Scroll: Zoom · Drag: Pan · Double-Click: Focus · WASD/Arrows: Pan
              </div>

              <svg
                ref={svgRef}
                viewBox={`${viewBox.x.toFixed(2)} ${viewBox.y.toFixed(2)} ${viewBox.width.toFixed(2)} ${viewBox.height.toFixed(2)}`}
                preserveAspectRatio="xMidYMid meet"
                className="w-full h-full block select-none"
                aria-label="64-System Sector Map"
              >
                <defs>
                  <clipPath id="sector-territory-clip">
                    <rect x="10" y="10" width={MAP_SVG_W - 20} height={MAP_SVG_H - 20} rx="4" />
                  </clipPath>
                </defs>

                {/* Softly Shaded Regional Faction Territory Overlay & Borders */}
                {showTerritories && (
                  <g clipPath="url(#sector-territory-clip)" data-testid="map-territory-overlay">
                    {territoryLayout.cells.map((cell) => {
                      const spec = getFactionSpec(cell.faction);
                      const isFilteredOut = Boolean(
                        selectedFactionFilter && cell.faction !== selectedFactionFilter
                      );
                      const isFilterFocus = Boolean(
                        selectedFactionFilter && cell.faction === selectedFactionFilter
                      );
                      const points = cell.vertices
                        .map((v) => `${toMapSvgX(v.x).toFixed(1)},${toMapSvgY(v.y).toFixed(1)}`)
                        .join(' ');
                      return (
                        <polygon
                          key={`terr-${cell.systemId}`}
                          points={points}
                          fill={spec.badgeColorCss}
                          fillOpacity={isFilterFocus ? 0.16 : isFilteredOut ? 0.015 : 0.08}
                          stroke={spec.badgeColorCss}
                          strokeOpacity={isFilterFocus ? 0.18 : 0.04}
                          strokeWidth={0.6 * labelScale}
                        />
                      );
                    })}

                    {territoryLayout.borders.map((border) => {
                      const involvesUnaligned =
                        border.factionA === 'The Unaligned' || border.factionB === 'The Unaligned';
                      const matchesFilter = Boolean(
                        selectedFactionFilter &&
                          (border.factionA === selectedFactionFilter ||
                            border.factionB === selectedFactionFilter)
                      );
                      const filterDimmed = Boolean(selectedFactionFilter && !matchesFilter);
                      const strokeColor =
                        matchesFilter && selectedFactionFilter
                          ? getFactionSpec(selectedFactionFilter).badgeColorCss
                          : involvesUnaligned
                            ? '#fda4af'
                            : '#94a3b8';

                      return (
                        <line
                          key={`bdr-${border.id}`}
                          x1={toMapSvgX(border.x1)}
                          y1={toMapSvgY(border.y1)}
                          x2={toMapSvgX(border.x2)}
                          y2={toMapSvgY(border.y2)}
                          stroke={strokeColor}
                          strokeOpacity={
                            matchesFilter ? 0.8 : filterDimmed ? 0.12 : involvesUnaligned ? 0.36 : 0.3
                          }
                          strokeWidth={(matchesFilter ? 1.55 : 1.05) * labelScale}
                          strokeDasharray={
                            involvesUnaligned
                              ? `${3 * labelScale} ${3 * labelScale}`
                              : undefined
                          }
                        />
                      );
                    })}
                  </g>
                )}

                {/* Coordinate Grid */}
                {[0, 4, 8, 12, 16, 20, 24, 28].map((gx) => {
                  const px = toMapSvgX(gx);
                  return (
                    <line
                      key={`gx-${gx}`}
                      x1={px}
                      y1={MAP_PAD}
                      x2={px}
                      y2={MAP_SVG_H - MAP_PAD}
                      stroke="#1e293b"
                      strokeWidth={0.75 * labelScale}
                      strokeDasharray={`${2 * labelScale} ${4 * labelScale}`}
                    />
                  );
                })}
                {[0, 4, 8, 12, 16, 20].map((gy) => {
                  const py = toMapSvgY(gy);
                  return (
                    <line
                      key={`gy-${gy}`}
                      x1={MAP_PAD}
                      y1={py}
                      x2={MAP_SVG_W - MAP_PAD}
                      y2={py}
                      stroke="#1e293b"
                      strokeWidth={0.75 * labelScale}
                      strokeDasharray={`${2 * labelScale} ${4 * labelScale}`}
                    />
                  );
                })}

                {/* Dynamic Ship Max Jump Range Circle */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={maxRangeRadiusPx}
                  fill="rgba(var(--hud-accent-rgb), 0.05)"
                  stroke="var(--hud-accent)"
                  strokeOpacity="0.65"
                  strokeWidth={1.4 * labelScale}
                  strokeDasharray={`${6 * labelScale} ${4 * labelScale}`}
                />
                <text
                  x={cx}
                  y={cy - maxRangeRadiusPx - 6 * labelScale}
                  textAnchor="middle"
                  fill="var(--hud-accent-soft)"
                  fontSize={10 * labelScale}
                  fontFamily="JetBrains Mono, monospace"
                >
                  {maxFuel.toFixed(1)} LY MAX JUMP RANGE
                </text>

                {/* Current Fuel Reach Circle (when lower than maxFuel) */}
                {fuel < maxFuel - 0.05 && fuel > 0.1 && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={fuelRangeRadiusPx}
                    fill="none"
                    stroke="#fbbf24"
                    strokeOpacity="0.7"
                    strokeWidth={1.2 * labelScale}
                    strokeDasharray={`${3 * labelScale} ${3 * labelScale}`}
                  />
                )}

                {/* Multi-Hop Plotted Route Chain or Unreachable Vector */}
                {computedRoutePlan?.reachable && computedRoutePlan.legs.length > 0 ? (
                  <g data-testid="map-route-polyline">
                    {computedRoutePlan.legs.map((leg) => {
                      const x1 = toMapSvgX(leg.from.x);
                      const y1 = toMapSvgY(leg.from.y);
                      const x2 = toMapSvgX(leg.to.x);
                      const y2 = toMapSvgY(leg.to.y);
                      const legStroke = leg.needsRefuelAtFrom ? '#fbbf24' : '#34d399';
                      const dx = x2 - x1;
                      const dy = y2 - y1;
                      const len = Math.hypot(dx, dy) || 1;
                      const ux = dx / len;
                      const uy = dy / len;
                      const midX = (x1 + x2) * 0.5;
                      const midY = (y1 + y2) * 0.5;
                      const arrowSize = 4.2 * iconScale;
                      const arrowBaseX = midX - ux * arrowSize;
                      const arrowBaseY = midY - uy * arrowSize;
                      const perpX = -uy * (arrowSize * 0.65);
                      const perpY = ux * (arrowSize * 0.65);

                      return (
                        <g key={`leg-${leg.hopIndex}-${leg.from.id}-${leg.to.id}`}>
                          {/* Contrast casing for crisp visibility over territories */}
                          <line
                            x1={x1}
                            y1={y1}
                            x2={x2}
                            y2={y2}
                            stroke="#050811"
                            strokeOpacity="0.75"
                            strokeWidth={4.4 * iconScale}
                            strokeLinecap="round"
                          />
                          <line
                            x1={x1}
                            y1={y1}
                            x2={x2}
                            y2={y2}
                            stroke={legStroke}
                            strokeWidth={2.2 * iconScale}
                            strokeOpacity="0.95"
                            strokeLinecap="round"
                            strokeDasharray={
                              leg.needsRefuelAtFrom
                                ? `${5 * iconScale} ${4 * iconScale}`
                                : undefined
                            }
                          />
                          {/* Directional midpoint chevron */}
                          {len * clampedVp.zoom > 24 && (
                            <polygon
                              points={`${(midX + ux * arrowSize * 0.7).toFixed(2)},${(midY + uy * arrowSize * 0.7).toFixed(2)} ${(arrowBaseX + perpX).toFixed(2)},${(arrowBaseY + perpY).toFixed(2)} ${(arrowBaseX - perpX).toFixed(2)},${(arrowBaseY - perpY).toFixed(2)}`}
                              fill={legStroke}
                              fillOpacity="0.95"
                            />
                          )}
                          {leg.needsRefuelAtFrom && leg.hopIndex > 1 && (
                            <circle
                              cx={x1}
                              cy={y1}
                              r={11 * iconScale}
                              fill="none"
                              stroke={leg.fromIsBlackHole ? '#f87171' : '#fbbf24'}
                              strokeWidth={1.4 * iconScale}
                              strokeDasharray={`${3 * iconScale} ${2 * iconScale}`}
                            />
                          )}
                          {/* Numbered Stop Badge */}
                          <g>
                            <circle
                              cx={x2 + 9 * iconScale}
                              cy={y2 - 9 * iconScale}
                              r={6.6 * iconScale}
                              fill="#060a14"
                              stroke={legStroke}
                              strokeWidth={1.25 * iconScale}
                            />
                            <text
                              x={x2 + 9 * iconScale}
                              y={y2 - 6.1 * iconScale}
                              textAnchor="middle"
                              fill={legStroke}
                              fontSize={8.4 * iconScale}
                              fontWeight="700"
                              fontFamily="JetBrains Mono, monospace"
                            >
                              {leg.hopIndex}
                            </text>
                          </g>
                        </g>
                      );
                    })}
                  </g>
                ) : (
                  selectedSystem &&
                  selectedSystem.id !== currentSystem.id && (
                    <line
                      x1={cx}
                      y1={cy}
                      x2={toMapSvgX(selectedSystem.x)}
                      y2={toMapSvgY(selectedSystem.y)}
                      stroke="#f87171"
                      strokeWidth={1.6 * iconScale}
                      strokeDasharray={`${4 * iconScale} ${4 * iconScale}`}
                    />
                  )
                )}

                {/* 64 Star Nodes */}
                {systemDrawEntries.map((entry) => {
                  const {
                    sys,
                    sx,
                    sy,
                    isCurrent,
                    isSelected,
                    isHovered,
                    isNextHop,
                    isOnRoute,
                    hasLoggedMarket,
                    dist,
                    inMaxRange,
                    canReach,
                    hasContract,
                    vis,
                    factionSpec,
                    dimmedByFilter,
                    highlightFilteredMatch,
                    starDotColor,
                  } = entry;
                  const placement = labelPlacements.get(sys.id);

                  return (
                    <g
                      key={sys.id}
                      role="button"
                      tabIndex={0}
                      data-system-id={sys.id}
                      data-system-name={sys.name}
                      data-system-faction={sys.faction}
                      data-faction-dimmed={dimmedByFilter ? 'true' : 'false'}
                      data-reachable={canReach ? 'true' : 'false'}
                      data-has-contract={hasContract ? 'true' : 'false'}
                      data-discovered={vis.isDiscovered ? 'true' : 'false'}
                      data-logged-market={hasLoggedMarket ? 'true' : 'false'}
                      aria-label={`${sys.name} (${sys.faction}, ${sys.economy}, ${dist.toFixed(1)} LY)`}
                      onClick={() => handleSystemClick(sys)}
                      onDoubleClick={(e) => handleSystemDoubleClick(e, sys)}
                      onPointerEnter={() => {
                        if (!isDragging) setHoveredSystemId(sys.id);
                      }}
                      onPointerLeave={() => {
                        setHoveredSystemId((prev) => (prev === sys.id ? null : prev));
                      }}
                      onFocus={() => setHoveredSystemId(sys.id)}
                      onBlur={() => {
                        setHoveredSystemId((prev) => (prev === sys.id ? null : prev));
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectSystem(sys);
                        }
                      }}
                      style={{ opacity: dimmedByFilter ? 0.22 : 1 }}
                      className="cursor-pointer transition-opacity duration-150 focus:outline-none"
                    >
                      {/* Invisible generous click/hover hit target */}
                      <circle cx={sx} cy={sy} r={12.5 * iconScale} fill="transparent" />

                      {/* Subtle Pulsing Beacon on Current System */}
                      {isCurrent && (
                        <circle
                          cx={sx}
                          cy={sy}
                          r={12 * iconScale}
                          fill="none"
                          stroke="var(--hud-accent)"
                          strokeWidth={1.3 * iconScale}
                          strokeOpacity="0.6"
                        >
                          {!reducedMotion && (
                            <>
                              <animate
                                attributeName="r"
                                from={(9 * iconScale).toFixed(2)}
                                to={(20 * iconScale).toFixed(2)}
                                dur="2.4s"
                                repeatCount="indefinite"
                              />
                              <animate
                                attributeName="stroke-opacity"
                                values="0.72;0.0"
                                dur="2.4s"
                                repeatCount="indefinite"
                              />
                            </>
                          )}
                        </circle>
                      )}

                      {/* Hover Ring */}
                      {isHovered && !isSelected && (
                        <circle
                          cx={sx}
                          cy={sy}
                          r={9.8 * iconScale}
                          fill="none"
                          stroke="#e2e8f0"
                          strokeOpacity="0.7"
                          strokeWidth={1.2 * iconScale}
                        />
                      )}

                      {/* Subtle Regional Faction Territory Ring */}
                      <circle
                        cx={sx}
                        cy={sy}
                        r={
                          (highlightFilteredMatch || inMaxRange || isCurrent || isSelected
                            ? 6.4
                            : 5.2) * iconScale
                        }
                        fill="none"
                        stroke={factionSpec.badgeColorCss}
                        strokeOpacity={highlightFilteredMatch || isCurrent || isSelected ? 0.88 : 0.42}
                        strokeWidth={(highlightFilteredMatch ? 1.35 : 1.05) * iconScale}
                        strokeDasharray={
                          sys.faction === 'The Unaligned'
                            ? `${2 * iconScale} ${2 * iconScale}`
                            : undefined
                        }
                      />

                      {/* Discovered Exotic Stellar / Oddity Markers (hidden until visited) */}
                      {vis.isDiscovered && sys.stellarClass === 'black_hole' && (
                        <circle
                          cx={sx}
                          cy={sy}
                          r={8 * iconScale}
                          fill="rgba(168, 85, 247, 0.14)"
                          stroke="#c084fc"
                          strokeWidth={1.3 * iconScale}
                          strokeDasharray={`${3 * iconScale} ${2 * iconScale}`}
                        />
                      )}
                      {vis.isDiscovered && sys.stellarClass === 'pulsar' && (
                        <g
                          stroke="#38bdf8"
                          strokeWidth={1.25 * iconScale}
                          strokeOpacity="0.85"
                        >
                          <line
                            x1={sx - 8 * iconScale}
                            y1={sy - 5 * iconScale}
                            x2={sx + 8 * iconScale}
                            y2={sy + 5 * iconScale}
                          />
                          <line
                            x1={sx - 8 * iconScale}
                            y1={sy + 5 * iconScale}
                            x2={sx + 8 * iconScale}
                            y2={sy - 5 * iconScale}
                          />
                        </g>
                      )}
                      {vis.isDiscovered && sys.anomalyType !== null && (
                        <circle
                          cx={sx}
                          cy={sy}
                          r={6.2 * iconScale}
                          fill="none"
                          stroke={
                            sys.anomalyType === 'comet'
                              ? '#67e8f9'
                              : sys.anomalyType === 'nebula'
                                ? '#f472b6'
                                : '#fbbf24'
                          }
                          strokeWidth={1.15 * iconScale}
                          strokeOpacity="0.85"
                        />
                      )}

                      {/* Active Contract Target Marker */}
                      {hasContract && (
                        <polygon
                          points={`${sx},${sy - 13 * iconScale} ${sx + 13 * iconScale},${sy} ${sx},${sy + 13 * iconScale} ${sx - 13 * iconScale},${sy}`}
                          fill="rgba(245, 158, 11, 0.14)"
                          stroke="#f59e0b"
                          strokeWidth={1.5 * iconScale}
                          strokeDasharray={`${3 * iconScale} ${2 * iconScale}`}
                        />
                      )}

                      {/* Current System Marker */}
                      {isCurrent && (
                        <polygon
                          points={`${sx},${sy - 11 * iconScale} ${sx + 11 * iconScale},${sy} ${sx},${sy + 11 * iconScale} ${sx - 11 * iconScale},${sy}`}
                          fill="none"
                          stroke="var(--hud-accent)"
                          strokeWidth={1.6 * iconScale}
                        />
                      )}

                      {/* Locked Next-Hop Marker (multi-hop route) */}
                      {isNextHop && (
                        <circle
                          cx={sx}
                          cy={sy}
                          r={8.5 * iconScale}
                          fill="none"
                          stroke="#34d399"
                          strokeWidth={1.5 * iconScale}
                        />
                      )}

                      {/* Selected System Reticle */}
                      {isSelected && (
                        <circle
                          cx={sx}
                          cy={sy}
                          r={10 * iconScale}
                          fill="none"
                          stroke="#fbbf24"
                          strokeWidth={1.8 * iconScale}
                        />
                      )}

                      {/* Logged Market Memory Indicator */}
                      {hasLoggedMarket && !isCurrent && (
                        <rect
                          x={sx - 7.5 * iconScale}
                          y={sy - 7.5 * iconScale}
                          width={3.4 * iconScale}
                          height={3.4 * iconScale}
                          rx={0.6 * iconScale}
                          fill="#34d399"
                        />
                      )}

                      {/* Star Core */}
                      <circle
                        cx={sx}
                        cy={sy}
                        r={
                          (isCurrent || isSelected || isOnRoute
                            ? 4.6
                            : inMaxRange || hasContract
                              ? 3.8
                              : 2.9) * iconScale
                        }
                        fill={
                          vis.isDiscovered && sys.stellarClass === 'black_hole'
                            ? '#090d16'
                            : starDotColor
                        }
                        fillOpacity={
                          inMaxRange || isCurrent || isSelected || isOnRoute || hasContract
                            ? 1
                            : 0.72
                        }
                        stroke={
                          vis.isDiscovered && sys.stellarClass === 'black_hole'
                            ? '#f59e0b'
                            : '#050811'
                        }
                        strokeWidth={
                          (vis.isDiscovered && sys.stellarClass === 'black_hole' ? 1.6 : 1) *
                          iconScale
                        }
                      />

                      {/* Discovered Binary Companion Star Speck */}
                      {vis.isDiscovered && sys.binaryCompanion && (
                        <circle
                          cx={sx + 4.9 * iconScale}
                          cy={sy - 4.1 * iconScale}
                          r={1.7 * iconScale}
                          fill={sys.binaryCompanion.cssColor}
                          stroke="#050811"
                          strokeWidth={0.75 * iconScale}
                        />
                      )}

                      {/* Anti-Overlap Zoom-Scaled System Label */}
                      {placement && (
                        <text
                          x={placement.x}
                          y={placement.y}
                          textAnchor={placement.textAnchor}
                          fill={
                            isSelected
                              ? '#fde68a'
                              : isNextHop || isOnRoute
                                ? '#6ee7b7'
                                : hasContract
                                  ? '#fbbf24'
                                  : isCurrent
                                    ? '#7dd3fc'
                                    : highlightFilteredMatch
                                      ? factionSpec.badgeColorCss
                                      : canReach
                                        ? '#e2e8f0'
                                        : '#94a3b8'
                          }
                          stroke="#050811"
                          strokeWidth={2.8 * labelScale}
                          paintOrder="stroke"
                          fontSize={(isCurrent || isSelected ? 10.8 : 9.8) * labelScale}
                          fontWeight={
                            isCurrent ||
                            isSelected ||
                            isOnRoute ||
                            hasContract ||
                            highlightFilteredMatch
                              ? '700'
                              : '500'
                          }
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {sys.name}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* Hover Telemetry Card (strictly reveals only already-visible system properties) */}
              {hoveredInfo && (
                <div
                  data-testid="map-hover-card"
                  style={{
                    left: `${hoveredInfo.normX * 100}%`,
                    top: `${hoveredInfo.normY * 100}%`,
                    transform: `translate(${hoveredInfo.placeLeft ? 'calc(-100% - 14px)' : '14px'}, ${
                      hoveredInfo.placeAbove ? 'calc(-100% - 10px)' : '10px'
                    })`,
                  }}
                  className="pointer-events-none absolute z-20 w-56 rounded-lg bg-[#070c18]/95 border border-slate-600/80 px-3 py-2 shadow-xl font-mono-tech text-[11px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-50 truncate">
                      {hoveredInfo.entry.sys.name}
                    </span>
                    <span className="shrink-0 text-[10px] text-slate-300 tabular-nums">
                      {hoveredInfo.entry.isCurrent
                        ? '0.0 LY'
                        : `${hoveredInfo.entry.dist.toFixed(1)} LY`}
                    </span>
                  </div>
                  <div
                    className="text-[10px] font-semibold truncate mt-0.5"
                    style={{ color: hoveredInfo.entry.factionSpec.badgeColorCss }}
                  >
                    {hoveredInfo.entry.sys.faction}
                  </div>
                  <div className="text-[10px] text-slate-300 truncate mt-1">
                    {hoveredInfo.entry.sys.economy}
                  </div>
                  <div
                    className={`text-[10px] font-semibold mt-1 pt-1 border-t border-slate-800/80 ${
                      hoveredInfo.entry.isCurrent
                        ? 'text-[var(--hud-accent-soft)]'
                        : hoveredInfo.entry.canReach
                          ? 'text-emerald-300'
                          : hoveredInfo.entry.inMaxRange
                            ? 'text-amber-300'
                            : 'text-rose-300'
                    }`}
                  >
                    {hoveredInfo.entry.isCurrent
                      ? '● Current Location'
                      : hoveredInfo.entry.canReach
                        ? '✓ Reachable on current fuel'
                        : hoveredInfo.entry.inMaxRange
                          ? `▲ Refuel needed (+${Math.max(0.1, hoveredInfo.entry.dist - fuel).toFixed(1)} LY)`
                          : '✕ Out of single-jump range'}
                  </div>
                </div>
              )}

              {/* Expanded-Mode Quick Destination Strip */}
              {isExpanded && (
                <div
                  data-map-ui="true"
                  className="hidden lg:flex absolute bottom-2.5 left-2.5 z-20 items-center gap-3 rounded-lg bg-[#070c18]/94 border border-slate-700/85 px-3 py-2 font-mono-tech text-xs"
                >
                  <FactionEmblem faction={inspected.faction} size={18} framed />
                  <div>
                    <div className="font-bold text-slate-100">{inspected.name}</div>
                    <div className="text-[10px] text-slate-400">
                      {inspected.economy} ·{' '}
                      {inspected.id === currentSystem.id
                        ? 'Current System'
                        : `${directJumpCheck.distance.toFixed(1)} LY`}
                    </div>
                  </div>
                  {inspected.id !== currentSystem.id && (
                    <button
                      type="button"
                      disabled={!nextHopJumpCheck.ok || isDocked || !computedRoutePlan?.reachable}
                      onClick={onInitiateJump}
                      className="rounded px-3 py-1.5 border hud-btn-primary text-[11px] font-bold uppercase tracking-wider disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                    >
                      {isDocked
                        ? 'Undock To Jump'
                        : isMultiHop && nextHopSystem
                          ? `Hop 1: ${nextHopSystem.name} [H]`
                          : 'Jump [H]'}
                    </button>
                  )}
                </div>
              )}

              {/* Zoomed-In Inset Minimap */}
              {clampedVp.zoom > 1.15 && (
                <div
                  data-testid="map-minimap"
                  data-map-ui="true"
                  className="absolute bottom-2.5 right-2.5 z-20 rounded-md bg-[#060a14]/92 border border-slate-700/90 p-1 shadow-lg"
                >
                  <svg
                    ref={minimapSvgRef}
                    viewBox={`0 0 ${MAP_SVG_W} ${MAP_SVG_H}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      minimapDraggingRef.current = true;
                      panFromMinimapClient(e.clientX, e.clientY);
                    }}
                    className="w-28 h-[84px] block cursor-crosshair select-none"
                    aria-label="Sector overview minimap"
                  >
                    {computedRoutePlan?.reachable &&
                      computedRoutePlan.legs.map((leg) => (
                        <line
                          key={`mm-leg-${leg.hopIndex}`}
                          x1={toMapSvgX(leg.from.x)}
                          y1={toMapSvgY(leg.from.y)}
                          x2={toMapSvgX(leg.to.x)}
                          y2={toMapSvgY(leg.to.y)}
                          stroke="#34d399"
                          strokeWidth="6"
                          strokeOpacity="0.7"
                        />
                      ))}
                    {systemDrawEntries.map((entry) => (
                      <circle
                        key={`mm-${entry.sys.id}`}
                        cx={entry.sx}
                        cy={entry.sy}
                        r={entry.isCurrent || entry.isSelected ? 10 : 5.5}
                        fill={
                          entry.isSelected
                            ? '#fbbf24'
                            : entry.isCurrent
                              ? '#38bdf8'
                              : entry.dimmedByFilter
                                ? '#334155'
                                : '#94a3b8'
                        }
                      />
                    ))}
                    <rect
                      x={viewBox.x}
                      y={viewBox.y}
                      width={viewBox.width}
                      height={viewBox.height}
                      fill="rgba(56, 189, 248, 0.08)"
                      stroke="#38bdf8"
                      strokeWidth="8"
                    />
                  </svg>
                </div>
              )}
            </div>

            {/* Compact Chart Legend & Interactive Faction Filter Bar */}
            <div className="shrink-0 px-3.5 py-2 border-t border-slate-800/90 space-y-1.5 font-mono-tech text-[10px] text-slate-400">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="text-emerald-300">━ Fueled Hop</span>
                  <span className="text-amber-300">┄ Refuel Needed</span>
                  <span className="text-emerald-300">■ Logged Prices</span>
                  {showTerritories && (
                    <span className="text-rose-200/80">┄ Unaligned Pocket</span>
                  )}
                </div>
                <span className="text-slate-400">
                  {selectedFactionFilter
                    ? `Filtered: ${selectedFactionFilter}`
                    : 'Click a faction below to isolate'}
                </span>
              </div>
              <div
                data-testid="map-faction-legend"
                role="group"
                aria-label="Filter Systems by Controlling Faction"
                className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/70"
              >
                <button
                  type="button"
                  data-testid="map-faction-filter-all"
                  aria-pressed={selectedFactionFilter === null}
                  onClick={() => setSelectedFactionFilter(null)}
                  className={`rounded px-2 py-1 border text-[10px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedFactionFilter === null
                      ? 'hud-btn-active font-bold'
                      : 'bg-[#080e1c] border-slate-700/80 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  All ({systems.length})
                </button>
                {CANONICAL_FACTIONS.map((factionName) => {
                  const spec = getFactionSpec(factionName);
                  const active = selectedFactionFilter === factionName;
                  const dimmed = Boolean(selectedFactionFilter && !active);
                  const count = factionCounts[factionName] ?? 0;
                  return (
                    <button
                      key={factionName}
                      type="button"
                      data-testid={`map-faction-filter-${factionName}`}
                      aria-pressed={active}
                      onClick={() =>
                        setSelectedFactionFilter((prev) => (prev === factionName ? null : factionName))
                      }
                      style={{
                        borderColor: active ? spec.badgeColorCss : spec.badgeBorderCss,
                        backgroundColor: active ? spec.badgeBgCss : '#080e1c',
                        color: spec.badgeColorCss,
                        opacity: dimmed ? 0.55 : 1,
                      }}
                      className={`inline-flex items-center gap-1.5 rounded px-2 py-1 border text-[10px] transition-all cursor-pointer whitespace-nowrap shrink-0 hover:opacity-100 ${
                        active ? 'font-bold' : 'font-medium'
                      }`}
                    >
                      <FactionEmblem faction={factionName} size={12} />
                      <span>{spec.name}</span>
                      <span className="text-slate-400 tabular-nums">({count})</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Panel: Independently Scrollable System Info, Route, Trade & Cargo */}
          {!isExpanded && (
            <div
              data-testid="map-info-panel"
              className="lg:col-span-4 lg:min-h-0 lg:h-full lg:overflow-y-auto lg:pr-1 flex flex-col gap-3.5 overscroll-contain"
            >
              {/* Target System & Multi-Hop Route Card */}
              <div className="rounded-lg p-4 bg-[#060a14] border hud-panel">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tech text-[10px] tracking-[0.2em] uppercase text-[var(--hud-accent)]">
                    {inspected.id === currentSystem.id
                      ? 'Current System'
                      : isMultiHop
                        ? 'Plotted Destination'
                        : 'Target System'}
                  </span>
                  <div className="flex items-center gap-2">
                    {isMultiHop && onClearRoute && (
                      <button
                        type="button"
                        data-testid="map-clear-route-btn"
                        onClick={onClearRoute}
                        className="rounded px-2 py-0.5 bg-slate-900 border border-slate-600/70 hover:border-slate-400 text-slate-300 font-mono-tech text-[10px] uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Clear Route
                      </button>
                    )}
                    <span
                      className="inline-block w-3 h-3 rounded-full border border-slate-900"
                      style={{
                        backgroundColor:
                          inspectedPhenomena.isDiscovered && inspected.stellarClass === 'black_hole'
                            ? '#090d16'
                            : inspectedDotColor,
                        borderColor:
                          inspectedPhenomena.isDiscovered && inspected.stellarClass === 'black_hole'
                            ? '#f59e0b'
                            : undefined,
                      }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 mt-1.5">
                  <FactionEmblem
                    faction={inspected.faction}
                    size={24}
                    framed
                    className="shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-xl font-bold text-slate-50 leading-tight truncate">
                      {inspected.name}
                    </h3>
                    <div
                      data-testid="map-system-faction"
                      className="font-mono-tech text-[11px] font-semibold tracking-wide truncate mt-0.5"
                      style={{ color: inspectedFactionSpec.badgeColorCss }}
                    >
                      {inspected.faction}
                    </div>
                  </div>
                </div>

                <div className="mt-2 rounded px-2.5 py-2 bg-[#090f1e] border border-slate-800/90 space-y-1 font-mono-tech text-[11px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Orbital</span>
                    <span
                      data-testid="map-system-archetype"
                      className="text-slate-100 font-semibold text-right"
                    >
                      {getStationArchetypeLabel(inspected.stationArchetype)}
                    </span>
                  </div>
                  {hasCustomsOutpost(inspected) && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">Outpost</span>
                      <span
                        data-testid="map-system-outpost"
                        className="text-sky-300 font-semibold text-right"
                      >
                        Customs Outpost · Pay warrants &amp; clear heat
                      </span>
                    </div>
                  )}
                  {hasSmugglerHideout(inspected) &&
                    isStructureDiscovered(
                      discoveredStructures,
                      inspected.id,
                      'smuggler_hideout'
                    ) && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-400">Hideout</span>
                        <span
                          data-testid="map-system-hideout"
                          className="text-rose-300 font-semibold text-right"
                        >
                          Smuggler&apos;s Hideout · Black market &amp; heat clearance
                        </span>
                      </div>
                    )}
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Standing</span>
                    <span
                      data-testid="map-system-standing"
                      className="text-right font-semibold"
                      style={{ color: inspectedFactionSpec.badgeColorCss }}
                    >
                      {inspectedStanding.title}
                      {inspectedStanding.discountRate > 0
                        ? ` · ${Math.round(inspectedStanding.discountRate * 100)}% Fuel/Repair Off`
                        : ''}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 leading-relaxed pt-0.5 border-t border-slate-800/70 font-sans">
                    {inspectedFactionSpec.lore}
                  </p>
                </div>

                <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1 font-mono-tech text-xs tabular-nums">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Economy</span>
                    <span className="text-amber-300 font-semibold text-right truncate">
                      {inspected.economy}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Security</span>
                    <span
                      data-testid="map-system-security"
                      className={`font-semibold text-right ${
                        inspected.securityLevel === 'High Security'
                          ? 'text-emerald-300'
                          : inspected.securityLevel === 'Medium Security'
                            ? 'text-amber-300'
                            : inspected.securityLevel === 'Low Security'
                              ? 'text-orange-400'
                              : 'text-rose-300'
                      }`}
                    >
                      {inspected.securityLevel}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Tech</span>
                    <span className="text-[var(--hud-accent-soft)] font-semibold">
                      TL {inspected.techLevel}/12
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Direct</span>
                    <span className="text-slate-100 font-semibold">
                      {inspected.id === currentSystem.id
                        ? '0.0 LY'
                        : `${directJumpCheck.distance.toFixed(1)} LY`}
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 flex justify-between items-start gap-3 font-mono-tech text-xs">
                  <span className="text-slate-400 shrink-0">Star Type</span>
                  <span
                    data-testid="map-system-star-type"
                    className={`text-right leading-snug ${
                      !inspectedPhenomena.isDiscovered
                        ? 'text-slate-400 italic'
                        : inspected.binaryCompanion
                          ? 'text-amber-200 font-semibold'
                          : 'text-slate-200 font-semibold'
                    }`}
                  >
                    {inspectedPhenomena.isDiscovered
                      ? inspectedPhenomena.stellarLabel
                      : 'Uncharted'}
                  </span>
                </div>

                <div className="mt-1.5 flex justify-between items-start gap-3 font-mono-tech text-xs">
                  <span className="text-slate-400 shrink-0">Phenomena</span>
                  <span
                    data-testid="map-system-phenomena"
                    className={`text-right leading-snug ${
                      !inspectedPhenomena.isDiscovered
                        ? 'text-slate-400 italic'
                        : inspectedPhenomena.hasExoticFeature
                          ? 'text-cyan-300 font-semibold'
                          : 'text-slate-300'
                    }`}
                  >
                    {!inspectedPhenomena.isDiscovered
                      ? 'Uncharted'
                      : inspectedPhenomena.anomalyLabel ||
                          inspected.stellarClass !== 'standard'
                        ? inspectedPhenomena.summaryLabel
                        : 'None Detected'}
                  </span>
                </div>

                <div className="mt-1.5 flex justify-between items-start gap-3 font-mono-tech text-xs">
                  <span className="text-slate-400 shrink-0">Shipyard</span>
                  <span
                    data-testid="map-system-shipyard"
                    className="text-right leading-snug text-slate-200"
                  >
                    {inspectedShips.length >= 4
                      ? 'Full Fleet (All 4 Hulls)'
                      : inspectedShips.map((s) => s.name).join(' · ')}
                  </span>
                </div>

                {/* A* Multi-Hop Route Itinerary */}
                {computedRoutePlan && inspected.id !== currentSystem.id && (
                  <div
                    data-testid="map-multi-hop-itinerary"
                    className="mt-3 pt-2.5 border-t border-slate-800 space-y-2 font-mono-tech text-[11px]"
                  >
                    {computedRoutePlan.reachable ? (
                      <>
                        <div className="flex items-center justify-between gap-2 tabular-nums">
                          <span className="text-[10px] uppercase tracking-wider text-[var(--hud-accent-soft)] font-bold">
                            A* Flight Plan · {computedRoutePlan.totalJumps}{' '}
                            {computedRoutePlan.totalJumps === 1 ? 'Jump' : 'Jumps'} ·{' '}
                            {computedRoutePlan.totalDistanceLY.toFixed(1)} LY
                          </span>
                          <span
                            className={`text-[10px] font-bold ${
                              computedRoutePlan.refuelStopsRequired > 0
                                ? 'text-amber-300'
                                : 'text-emerald-300'
                            }`}
                          >
                            {computedRoutePlan.refuelStopsRequired > 0
                              ? `▲ ${computedRoutePlan.refuelStopsRequired} Refuel Stop${computedRoutePlan.refuelStopsRequired > 1 ? 's' : ''}`
                              : '✓ Fuel Sufficient'}
                          </span>
                        </div>

                        {computedRoutePlan.hasBlackHoleStop && (
                          <div
                            data-testid="map-black-hole-route-warning"
                            className="rounded px-2.5 py-1 bg-rose-500/12 border border-rose-400/45 text-rose-200 text-[10px]"
                          >
                            ● Black Hole waypoint on route — no solar fuel scoop; dock at hub to refuel.
                          </div>
                        )}

                        {computedRoutePlan.totalJumps > 1 && (
                          <div className="max-h-32 overflow-y-auto space-y-1 pr-0.5 tabular-nums">
                            {computedRoutePlan.legs.map((leg) => (
                              <div
                                key={`itinerary-${leg.hopIndex}`}
                                className={`rounded px-2 py-1 border flex items-center justify-between gap-2 ${
                                  leg.hopIndex === 1
                                    ? 'bg-emerald-500/10 border-emerald-400/40 text-slate-100'
                                    : 'bg-[#080e1c] border-slate-800 text-slate-300'
                                }`}
                              >
                                <div className="min-w-0 truncate">
                                  <span className="text-slate-400 mr-1.5">{leg.hopIndex}.</span>
                                  <span className="font-semibold">{leg.from.name}</span>
                                  <span className="text-slate-500 mx-1">→</span>
                                  <span
                                    className={`font-semibold ${
                                      leg.hopIndex === 1 ? 'text-emerald-300' : 'text-slate-100'
                                    }`}
                                  >
                                    {leg.to.name}
                                  </span>
                                  {leg.fromIsBlackHole && leg.hopIndex > 1 && (
                                    <span className="ml-1.5 text-[10px] text-rose-300">
                                      · Black Hole
                                    </span>
                                  )}
                                </div>
                                <div className="shrink-0 text-right text-[10px]">
                                  <span className="text-slate-200 font-semibold">
                                    {leg.distanceLY.toFixed(1)} LY
                                  </span>
                                  {leg.needsRefuelAtFrom ? (
                                    <span className="ml-1.5 text-amber-300 font-bold">
                                      ▲ {leg.fromCanSolarScoop ? 'Scoop/Refuel' : 'Refuel'}
                                    </span>
                                  ) : (
                                    <span className="ml-1.5 text-slate-400">
                                      ({leg.fuelAfterLY.toFixed(1)} left)
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="text-rose-300 text-[11px]">{computedRoutePlan.reason}</div>
                    )}
                  </div>
                )}

                {inspectedContracts.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-slate-800 space-y-1 font-mono-tech text-[11px]">
                    <div className="text-[10px] uppercase tracking-wider text-amber-300 font-bold">
                      Active Contract Target
                    </div>
                    {inspectedContracts.map((c) => (
                      <div
                        key={c.id}
                        className="rounded px-2 py-1 bg-amber-500/12 border border-amber-400/45 text-amber-100 flex items-center justify-between gap-2"
                      >
                        <span className="truncate">{c.title}</span>
                        <span className="shrink-0 font-bold text-amber-300 tabular-nums">
                          +{c.rewardCredits.toFixed(0)} Cr
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-3.5 pt-3 border-t border-slate-800">
                  <div
                    className={`font-mono-tech text-[11px] uppercase tracking-wider mb-2 tabular-nums ${
                      nextHopJumpCheck.ok
                        ? 'text-emerald-300'
                        : inspected.id === currentSystem.id
                          ? 'text-[var(--hud-accent-soft)]'
                          : 'text-rose-300'
                    }`}
                  >
                    {inspected.id === currentSystem.id
                      ? 'Select a destination system to plot course'
                      : isMultiHop && nextHopSystem
                        ? nextHopJumpCheck.ok
                          ? `Hop 1 Locked: ${nextHopSystem.name} · ${nextHopJumpCheck.distance.toFixed(1)} LY Fuel`
                          : `Refuel Needed for Hop 1 (${nextHopJumpCheck.distance.toFixed(1)} LY)`
                        : nextHopJumpCheck.ok
                          ? `Route Locked — ${nextHopJumpCheck.distance.toFixed(1)} LY Fuel Cost`
                          : nextHopJumpCheck.reason}
                  </div>

                  <button
                    type="button"
                    data-testid="map-initiate-jump-btn"
                    disabled={!nextHopJumpCheck.ok || isDocked || !computedRoutePlan?.reachable}
                    onClick={onInitiateJump}
                    className="w-full rounded-md py-2.5 border hud-btn-primary font-mono-tech text-xs font-bold uppercase tracking-[0.16em] disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap"
                  >
                    {isDocked
                      ? 'Undock To Jump'
                      : isMultiHop && nextHopSystem
                        ? `Engage Hop 1: ${nextHopSystem.name} [H]`
                        : 'Initiate Jump [H]'}
                  </button>
                </div>
              </div>

              {/* Economy Trade Hints, Visited Market Memory & Held Cargo Outlook */}
              <div
                data-testid="map-trade-hints"
                className="rounded-lg p-3.5 bg-[#060a14] border border-slate-700/80 space-y-2.5 font-mono-tech text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] tracking-[0.18em] uppercase text-[var(--hud-accent)]">
                    Trade & Market Memory
                  </span>
                  <span
                    data-testid="map-price-source"
                    className={`text-[10px] font-semibold ${
                      tradeMemory.localPriceSource === 'logged'
                        ? 'text-emerald-300'
                        : 'text-slate-400'
                    }`}
                  >
                    {tradeMemory.localPriceSource === 'logged'
                      ? 'Logged (Last Docked)'
                      : 'Est. Local Prices'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-emerald-300/90 mb-1">
                      Best Exports (Buy Low)
                    </div>
                    <div className="space-y-0.5 text-[11px] tabular-nums">
                      {tradeHints.bestExports.map((item) => (
                        <div key={item.id} className="text-emerald-200 flex justify-between gap-2">
                          <span className="truncate">
                            {item.name}
                            {item.legality === 'contraband' && (
                              <span className="ml-1 text-[9px] text-rose-300 uppercase">
                                [BLK]
                              </span>
                            )}
                          </span>
                          <span className="shrink-0">
                            {tradeHints.priceSource === 'logged' ? '' : '~'}
                            {item.estimatedPrice.toFixed(1)} Cr
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-amber-300/90 mb-1">
                      High Demand (Sell High)
                    </div>
                    <div className="space-y-0.5 text-[11px] tabular-nums">
                      {tradeHints.highDemand.map((item) => (
                        <div key={item.id} className="text-amber-200 flex justify-between gap-2">
                          <span className="truncate">
                            {item.name}
                            {item.legality === 'contraband' && (
                              <span className="ml-1 text-[9px] text-rose-300 uppercase">
                                [BLK]
                              </span>
                            )}
                          </span>
                          <span className="shrink-0">
                            {tradeHints.priceSource === 'logged' ? '' : '~'}
                            {item.estimatedPrice.toFixed(1)} Cr
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Customs & Legal Risk Assessment */}
                <div
                  data-testid="map-route-legal-risk"
                  className={`pt-2 border-t border-slate-800 space-y-1.5`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase tracking-wider text-slate-400">
                      Customs &amp; Legal Risk
                    </span>
                    <span
                      data-testid="map-legal-risk-tier"
                      className={`rounded px-1.5 py-0.5 border text-[9px] font-bold uppercase tracking-wider ${
                        routeLegalRisk.riskTier === 'Severe' || routeLegalRisk.riskTier === 'High'
                          ? 'bg-rose-500/20 border-rose-400/55 text-rose-200'
                          : routeLegalRisk.riskTier === 'Moderate'
                            ? 'bg-amber-500/18 border-amber-400/50 text-amber-200'
                            : 'bg-emerald-500/12 border-emerald-400/35 text-emerald-300'
                      }`}
                    >
                      {routeLegalRisk.riskTier} Risk · {routeLegalRisk.scanChancePct}% Scan
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[10px] tabular-nums">
                    <div className="flex justify-between gap-1 text-slate-300">
                      <span className="text-slate-400">Est. Fine</span>
                      <span className={routeLegalRisk.estimatedFineCr > 0 ? 'text-rose-300 font-semibold' : 'text-slate-300'}>
                        {routeLegalRisk.estimatedFineCr > 0
                          ? `${routeLegalRisk.estimatedFineCr.toFixed(0)} Cr`
                          : '0 Cr'}
                      </span>
                    </div>
                    <div className="flex justify-between gap-1 text-slate-300">
                      <span className="text-slate-400">Heat Impact</span>
                      <span className={routeLegalRisk.heatImpactIfCaught > 0 ? 'text-amber-300 font-semibold' : 'text-slate-300'}>
                        {routeLegalRisk.heatImpactIfCaught > 0
                          ? `+${routeLegalRisk.heatImpactIfCaught} Heat`
                          : bountyHeat > 0
                            ? `Active ${bountyHeat}`
                            : 'Clean'}
                      </span>
                    </div>
                  </div>

                  {routeLegalRisk.bannedHeldItems.length > 0 ? (
                    <div className="rounded px-2 py-1 bg-rose-500/12 border border-rose-400/45 text-[10px] text-rose-200">
                      Contraband at {inspected.name}:{' '}
                      {routeLegalRisk.bannedHeldItems
                        .map((b) => `${b.quantity}t ${b.commodityName}`)
                        .join(', ')}
                    </div>
                  ) : routeLegalRisk.isFreeportDest ? (
                    <div className="text-[10px] text-amber-200/85">
                      Freeport Black Market: contraband legal at dock; patrols still scan in flight.
                    </div>
                  ) : null}
                </div>

                {/* Visited Station Arbitrage Comparisons */}
                <div
                  data-testid="map-trade-memory"
                  className="pt-2 border-t border-slate-800 space-y-1.5"
                >
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    Logged Market Arbitrage
                  </div>
                  {tradeMemory.bestImportToHere.length === 0 &&
                  tradeMemory.bestExportFromHere.length === 0 ? (
                    <div className="text-[11px] text-slate-400">
                      Dock at additional stations to compare live buy/sell spreads.
                    </div>
                  ) : (
                    <div className="space-y-1 text-[11px] tabular-nums">
                      {tradeMemory.bestImportToHere.map((arb) => (
                        <div
                          key={`imp-${arb.partnerSystemId}-${arb.commodityId}`}
                          className="rounded px-2 py-1 bg-emerald-500/10 border border-emerald-400/35 text-emerald-100 flex items-center justify-between gap-2"
                        >
                          <span className="truncate">
                            Buy {arb.commodityName} {arb.partnerPrice.toFixed(1)} Cr @{' '}
                            {arb.partnerSystemName}
                            {arb.localLegality === 'contraband' ? ' [CONTRABAND]' : ''}
                          </span>
                          <span className="shrink-0 font-bold text-emerald-300">
                            +{arb.profitPerTon.toFixed(1)} Cr/t
                          </span>
                        </div>
                      ))}
                      {tradeMemory.bestExportFromHere.map((arb) => (
                        <div
                          key={`exp-${arb.partnerSystemId}-${arb.commodityId}`}
                          className="rounded px-2 py-1 bg-amber-500/10 border border-amber-400/35 text-amber-100 flex items-center justify-between gap-2"
                        >
                          <span className="truncate">
                            {arb.commodityName} {arb.localPrice.toFixed(1)} → Sell{' '}
                            {arb.partnerSystemName} {arb.partnerPrice.toFixed(1)}
                            {arb.localLegality === 'contraband' ? ' [CONTRABAND]' : ''}
                          </span>
                          <span className="shrink-0 font-bold text-amber-300">
                            +{arb.profitPerTon.toFixed(1)} Cr/t
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {tradeHints.cargoQuotes.length > 0 && (
                  <div
                    data-testid="map-cargo-quotes"
                    className="pt-2 border-t border-slate-800 space-y-1.5"
                  >
                    <div className="text-[10px] uppercase tracking-wider text-slate-400">
                      Your Cargo Here
                    </div>
                    {tradeHints.cargoQuotes.map((quote) => {
                      const isProfit = quote.verdict === 'profit' || quote.verdict === 'salvage';
                      const isLoss = quote.verdict === 'loss';
                      return (
                        <div
                          key={quote.id}
                          data-cargo-quote={quote.id}
                          data-verdict={quote.verdict}
                          className={`rounded px-2.5 py-1.5 border flex items-center justify-between gap-2 tabular-nums ${
                            isProfit
                              ? 'bg-emerald-500/12 border-emerald-400/45 text-emerald-100'
                              : isLoss
                                ? 'bg-rose-500/12 border-rose-400/45 text-rose-100'
                                : 'bg-slate-800/50 border-slate-700 text-slate-200'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-semibold truncate flex items-center gap-1.5">
                              <span>
                                {quote.name} ({quote.quantity}t)
                              </span>
                              {quote.legality === 'contraband' && (
                                <span className="rounded px-1 py-0.5 bg-rose-500/20 border border-rose-400/50 text-[9px] text-rose-200 uppercase">
                                  BANNED
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {quote.avgCost !== null
                                ? `Paid ${quote.avgCost.toFixed(1)} → ${tradeHints.priceSource === 'logged' ? '' : '~'}${quote.estimatedPrice.toFixed(1)} Cr`
                                : `Salvage → ${tradeHints.priceSource === 'logged' ? '' : '~'}${quote.estimatedPrice.toFixed(1)} Cr`}
                            </div>
                          </div>
                          <div
                            className={`text-right shrink-0 font-bold text-[11px] ${
                              isProfit
                                ? 'text-emerald-300'
                                : isLoss
                                  ? 'text-rose-300'
                                  : 'text-slate-300'
                            }`}
                          >
                            {quote.verdict === 'salvage' ? (
                              <>+{quote.totalDelta.toFixed(1)} Cr</>
                            ) : (
                              <>
                                {quote.deltaPerUnit > 0 ? '+' : ''}
                                {quote.deltaPerUnit.toFixed(1)}/t
                                <div className="text-[10px] font-normal">
                                  ({quote.totalDelta > 0 ? '+' : ''}
                                  {quote.totalDelta.toFixed(1)} Cr)
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {isStranded && distressTarget && !isDocked && (
                <div
                  data-testid="distress-jump-card"
                  className="rounded-lg p-3.5 bg-amber-500/12 border border-amber-400/65"
                >
                  <div className="font-mono-tech text-[10px] tracking-[0.18em] uppercase text-amber-300 font-bold">
                    Low Fuel · Distress Beacon Ready
                  </div>
                  <p className="font-mono-tech text-[11px] text-slate-200 mt-1 leading-relaxed">
                    Insufficient fuel for standard hyperspace. Request an emergency guild tow to{' '}
                    <span className="text-amber-200 font-semibold">{distressTarget.system.name}</span>{' '}
                    ({distressTarget.system.economy}, {distressTarget.distance.toFixed(1)} LY) with
                    2.0 LY reserve.
                  </p>
                  <div className="font-mono-tech text-[10px] text-amber-200/90 mt-1">
                    {credits >= DISTRESS_JUMP_FEE
                      ? `Rescue Fee: ${DISTRESS_JUMP_FEE.toFixed(1)} Cr`
                      : 'Emergency Guild Credit Loan Activated (No Soft-Lock)'}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDistressJump(distressTarget.system)}
                    className="mt-2.5 w-full rounded-md py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-mono-tech text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Emergency Distress Jump
                  </button>
                </div>
              )}

              {/* Quick-Select Reachable Systems */}
              <div className="rounded-lg p-3.5 bg-[#060a14] border border-slate-700/70">
                <div className="font-mono-tech text-[10px] tracking-[0.18em] uppercase text-slate-400 mb-2">
                  Systems Within {maxFuel.toFixed(1)} LY ({reachableNeighbors.length})
                </div>
                <div className="space-y-1 tabular-nums">
                  {reachableNeighbors.map(({ system, dist }) => {
                    const isSel = selectedSystem?.id === system.id;
                    const affordable = dist <= fuel + 0.001;
                    const hasMission = activeContracts.some((c) => c.targetSystemId === system.id);
                    const vis = getVisibleSystemPhenomena(system, discoveredSystemIds);
                    const hasLog = Boolean(visitedMarkets[system.id]);
                    const exoticShort =
                      vis.isDiscovered && vis.hasExoticFeature
                        ? system.stellarClass === 'black_hole'
                          ? 'Black Hole'
                          : system.stellarClass === 'pulsar'
                            ? 'Pulsar'
                            : system.anomalyType === 'comet'
                              ? 'Comet'
                              : system.anomalyType === 'nebula'
                                ? 'Nebula'
                                : 'Relic'
                        : null;
                    const soldHere = getShipsSoldAtSystem(system);
                    const topHullLabel = soldHere.some((s) => s.id === 'python_corvette')
                      ? 'Python Yard'
                      : soldHere.some((s) => s.id === 'asp_explorer')
                        ? 'Asp Yard'
                        : null;
                    const isFactionDimmed = Boolean(
                      selectedFactionFilter && system.faction !== selectedFactionFilter
                    );
                    return (
                      <button
                        key={system.id}
                        type="button"
                        onClick={() => onSelectSystem(system)}
                        className={`w-full rounded-md px-2.5 py-1.5 flex items-center justify-between gap-2.5 text-left font-mono-tech text-xs transition-all border cursor-pointer ${
                          isSel
                            ? 'hud-btn-active font-semibold'
                            : hasMission
                              ? 'border-amber-400/45 bg-amber-500/8 hover:bg-amber-500/15 text-slate-100'
                              : 'border-transparent hover:bg-slate-800/60 text-slate-200'
                        } ${isFactionDimmed && !isSel ? 'opacity-40 hover:opacity-85' : ''}`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FactionEmblem faction={system.faction} size={15} framed />
                          <div className="min-w-0">
                            <div className="font-semibold flex items-center gap-1.5 flex-wrap">
                              <span>{system.name}</span>
                              {hasMission && (
                                <span className="text-[10px] text-amber-300 uppercase">· Contract</span>
                              )}
                              {hasLog && (
                                <span className="text-[10px] font-normal text-emerald-300">
                                  · Logged
                                </span>
                              )}
                              {exoticShort && (
                                <span className="text-[10px] font-normal text-cyan-300">
                                  · {exoticShort}
                                </span>
                              )}
                              {topHullLabel && (
                                <span className="text-[10px] font-normal text-amber-300">
                                  · {topHullLabel}
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              <span style={{ color: getFactionSpec(system.faction).badgeColorCss }}>
                                {getFactionSpec(system.faction).shortName}
                              </span>{' '}
                              · {formatEconomyShortList([system.economy])} · TL {system.techLevel} ·{' '}
                              <span
                                className={
                                  system.securityLevel === 'High Security'
                                    ? 'text-emerald-300'
                                    : system.securityLevel === 'Medium Security'
                                      ? 'text-amber-300'
                                      : system.securityLevel === 'Low Security'
                                        ? 'text-orange-400'
                                        : 'text-rose-300'
                                }
                              >
                                {system.securityLevel}
                              </span>
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-semibold shrink-0 ml-2 ${
                            affordable ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {dist.toFixed(1)} LY
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </FadeOverlay>
  );
};
