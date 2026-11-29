import React, { useMemo, useState } from 'react';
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
import { getVisibleSystemPhenomena } from '../game/phenomena';
import { formatEconomyShortList, getShipsSoldAtSystem } from '../game/ships';
import { computeSectorTerritoryLayout } from '../game/territoryMap';
import {
  DISTRESS_JUMP_FEE,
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
  currentSystem: StarSystem;
  selectedSystem: StarSystem | null;
  routePlan?: MultiHopRoutePlan | null;
  fuel: number;
  maxFuel: number;
  credits: number;
  cargo?: CargoManifest;
  avgCostBasis?: Record<string, number>;
  activeContracts?: Contract[];
  discoveredSystemIds?: string[];
  visitedMarkets?: Record<string, VisitedMarketRecord>;
  factionReputation?: Partial<Record<FactionName, number>>;
  hasFuelScoop?: boolean;
  isDocked: boolean;
  onSelectSystem: (system: StarSystem) => void;
  onClearRoute?: () => void;
  onInitiateJump: () => void;
  onDistressJump: (rescueSystem: StarSystem) => void;
  onClose: () => void;
}

const SVG_W = 720;
const SVG_H = 540;
const PAD = 38;
const SECTOR_W = 28;
const SECTOR_H = 22;

function toSvgX(x: number): number {
  return PAD + (x / SECTOR_W) * (SVG_W - PAD * 2);
}

function toSvgY(y: number): number {
  return PAD + (y / SECTOR_H) * (SVG_H - PAD * 2);
}

const LY_PX = (SVG_W - PAD * 2) / SECTOR_W;

export const GalaxyMapModal: React.FC<GalaxyMapModalProps> = ({
  open,
  systems,
  currentSystem,
  selectedSystem,
  routePlan: externalRoutePlan,
  fuel,
  maxFuel,
  credits,
  cargo = {},
  avgCostBasis = {},
  activeContracts = [],
  discoveredSystemIds = ['sys-0'],
  visitedMarkets = {},
  factionReputation = {},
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

  const reachableNeighbors = systems
    .filter((s) => s.id !== currentSystem.id)
    .map((s) => ({
      system: s,
      dist: Math.round(distanceLY(currentSystem, s) * 10) / 10,
    }))
    .filter((entry) => entry.dist <= maxFuel)
    .sort((a, b) => a.dist - b.dist);

  const routeSystemIds = new Set(
    computedRoutePlan?.reachable ? computedRoutePlan.systems.map((s) => s.id) : []
  );

  const cx = toSvgX(currentSystem.x);
  const cy = toSvgY(currentSystem.y);
  const maxRangeRadiusPx = maxFuel * LY_PX;
  const fuelRangeRadiusPx = Math.min(maxFuel, fuel) * LY_PX;

  return (
    <FadeOverlay open={open} zIndexClass={isDocked ? 'z-40' : 'z-30'}>
      <div
        role="dialog"
        aria-label="Galactic Chart"
        className="w-full max-w-6xl rounded-xl bg-[#090f1d] border hud-modal text-slate-100 p-5 md:p-6 max-h-[94vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-3.5 border-b border-slate-700/70">
          <div>
            <div className="font-mono-tech text-[11px] tracking-[0.22em] uppercase text-[var(--hud-accent)]">
              Astrogation Chart · {systems.length} Systems · {Object.keys(visitedMarkets).length} Logged Markets
            </div>
            <h2 className="text-xl md:text-2xl font-bold tracking-wide text-slate-50 mt-0.5">
              Sector Galactic Map
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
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
            <div className="rounded-md px-3 py-1.5 bg-[#060a14] border border-slate-700/80 font-mono-tech text-xs tabular-nums whitespace-nowrap shrink-0">
              <span className="text-slate-400 mr-2">FUEL:</span>
              <span className="text-[var(--hud-accent-soft)] font-bold">
                {fuel.toFixed(1)} / {maxFuel.toFixed(1)} LY
              </span>
            </div>
            {hasFuelScoop && (
              <div className="rounded-md px-2.5 py-1.5 bg-[#060a14] border border-emerald-500/40 font-mono-tech text-[11px] text-emerald-300 whitespace-nowrap shrink-0">
                Fuel Scoop Online
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-4 py-2 bg-[#0b1324] border border-slate-500/50 text-slate-200 hud-btn-ghost font-mono-tech text-xs uppercase tracking-[0.14em] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Close [M]
            </button>
          </div>
        </div>

        {/* Main Chart + Info Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mt-4">
          {/* Interactive 2D Star Chart */}
          <div className="lg:col-span-7 rounded-lg bg-[#050811] border border-slate-700/80 relative overflow-hidden">
            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              className="w-full h-auto block select-none"
              aria-label="64-System Sector Map"
            >
              <defs>
                <clipPath id="sector-territory-clip">
                  <rect x="10" y="10" width={SVG_W - 20} height={SVG_H - 20} rx="4" />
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
                      .map((v) => `${toSvgX(v.x).toFixed(1)},${toSvgY(v.y).toFixed(1)}`)
                      .join(' ');
                    return (
                      <polygon
                        key={`terr-${cell.systemId}`}
                        points={points}
                        fill={spec.badgeColorCss}
                        fillOpacity={isFilterFocus ? 0.16 : isFilteredOut ? 0.015 : 0.08}
                        stroke={spec.badgeColorCss}
                        strokeOpacity={isFilterFocus ? 0.18 : 0.04}
                        strokeWidth="0.6"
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
                    const strokeColor = matchesFilter && selectedFactionFilter
                      ? getFactionSpec(selectedFactionFilter).badgeColorCss
                      : involvesUnaligned
                        ? '#fda4af'
                        : '#94a3b8';

                    return (
                      <line
                        key={`bdr-${border.id}`}
                        x1={toSvgX(border.x1)}
                        y1={toSvgY(border.y1)}
                        x2={toSvgX(border.x2)}
                        y2={toSvgY(border.y2)}
                        stroke={strokeColor}
                        strokeOpacity={matchesFilter ? 0.8 : filterDimmed ? 0.12 : involvesUnaligned ? 0.36 : 0.3}
                        strokeWidth={matchesFilter ? 1.55 : 1.05}
                        strokeDasharray={involvesUnaligned ? '3 3' : undefined}
                      />
                    );
                  })}
                </g>
              )}

              {/* Coordinate Grid */}
              {[0, 4, 8, 12, 16, 20, 24, 28].map((gx) => {
                const px = toSvgX(gx);
                return (
                  <line
                    key={`gx-${gx}`}
                    x1={px}
                    y1={PAD}
                    x2={px}
                    y2={SVG_H - PAD}
                    stroke="#1e293b"
                    strokeWidth="0.7"
                    strokeDasharray="2 4"
                  />
                );
              })}
              {[0, 4, 8, 12, 16, 20].map((gy) => {
                const py = toSvgY(gy);
                return (
                  <line
                    key={`gy-${gy}`}
                    x1={PAD}
                    y1={py}
                    x2={SVG_W - PAD}
                    y2={py}
                    stroke="#1e293b"
                    strokeWidth="0.7"
                    strokeDasharray="2 4"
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
                strokeWidth="1.4"
                strokeDasharray="6 4"
              />
              <text
                x={cx}
                y={cy - maxRangeRadiusPx - 6}
                textAnchor="middle"
                fill="var(--hud-accent-soft)"
                fontSize="10"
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
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
              )}

              {/* Multi-Hop Plotted Route Chain or Unreachable Vector */}
              {computedRoutePlan?.reachable && computedRoutePlan.legs.length > 0 ? (
                <g data-testid="map-route-polyline">
                  {computedRoutePlan.legs.map((leg) => {
                    const x1 = toSvgX(leg.from.x);
                    const y1 = toSvgY(leg.from.y);
                    const x2 = toSvgX(leg.to.x);
                    const y2 = toSvgY(leg.to.y);
                    const legStroke = leg.needsRefuelAtFrom ? '#fbbf24' : '#34d399';
                    return (
                      <g key={`leg-${leg.hopIndex}-${leg.from.id}-${leg.to.id}`}>
                        <line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={legStroke}
                          strokeWidth="2.1"
                          strokeOpacity="0.92"
                          strokeDasharray={leg.needsRefuelAtFrom ? '5 4' : undefined}
                        />
                        {leg.needsRefuelAtFrom && leg.hopIndex > 1 && (
                          <circle
                            cx={x1}
                            cy={y1}
                            r="11"
                            fill="none"
                            stroke={leg.fromIsBlackHole ? '#f87171' : '#fbbf24'}
                            strokeWidth="1.4"
                            strokeDasharray="3 2"
                          />
                        )}
                        {computedRoutePlan.totalJumps > 1 && (
                          <g>
                            <circle
                              cx={x2 + 9}
                              cy={y2 - 9}
                              r="6.5"
                              fill="#060a14"
                              stroke={legStroke}
                              strokeWidth="1.2"
                            />
                            <text
                              x={x2 + 9}
                              y={y2 - 5.5}
                              textAnchor="middle"
                              fill={legStroke}
                              fontSize="8.5"
                              fontWeight="700"
                              fontFamily="JetBrains Mono, monospace"
                            >
                              {leg.hopIndex}
                            </text>
                          </g>
                        )}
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
                    x2={toSvgX(selectedSystem.x)}
                    y2={toSvgY(selectedSystem.y)}
                    stroke="#f87171"
                    strokeWidth="1.6"
                    strokeDasharray="4 4"
                  />
                )
              )}

              {/* 64 Star Nodes */}
              {systems.map((sys) => {
                const sx = toSvgX(sys.x);
                const sy = toSvgY(sys.y);
                const isCurrent = sys.id === currentSystem.id;
                const isSelected = selectedSystem?.id === sys.id;
                const isNextHop = isMultiHop && nextHopSystem?.id === sys.id;
                const isOnRoute = routeSystemIds.has(sys.id);
                const hasLoggedMarket = Boolean(visitedMarkets[sys.id]);
                const dist = distanceLY(currentSystem, sys);
                const inMaxRange = dist <= maxFuel;
                const canReach = !isCurrent && dist <= Math.min(maxFuel, fuel + 0.001);
                const sysContracts = activeContracts.filter((c) => c.targetSystemId === sys.id);
                const hasContract = sysContracts.length > 0;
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
                const highlightFilteredMatch = Boolean(
                  selectedFactionFilter && matchesFactionFilter
                );
                const starDotColor =
                  !vis.isDiscovered && sys.stellarClass !== 'standard'
                    ? sys.index % 2 === 0
                      ? '#fde047'
                      : '#fed7aa'
                    : sys.sunCssColor;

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
                    onClick={() => onSelectSystem(sys)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectSystem(sys);
                      }
                    }}
                    style={{ opacity: dimmedByFilter ? 0.22 : 1 }}
                    className="cursor-pointer transition-opacity duration-150"
                  >
                    {/* Invisible generous click hit target */}
                    <circle cx={sx} cy={sy} r="12" fill="transparent" />

                    {/* Subtle Regional Faction Territory Ring */}
                    <circle
                      cx={sx}
                      cy={sy}
                      r={highlightFilteredMatch || inMaxRange || isCurrent || isSelected ? 6.4 : 5.2}
                      fill="none"
                      stroke={factionSpec.badgeColorCss}
                      strokeOpacity={highlightFilteredMatch || isCurrent || isSelected ? 0.88 : 0.42}
                      strokeWidth={highlightFilteredMatch ? '1.35' : '1.05'}
                      strokeDasharray={sys.faction === 'The Unaligned' ? '2 2' : undefined}
                    />

                    {/* Discovered Exotic Stellar / Oddity Markers (hidden until visited) */}
                    {vis.isDiscovered && sys.stellarClass === 'black_hole' && (
                      <circle
                        cx={sx}
                        cy={sy}
                        r="8"
                        fill="rgba(168, 85, 247, 0.14)"
                        stroke="#c084fc"
                        strokeWidth="1.3"
                        strokeDasharray="3 2"
                      />
                    )}
                    {vis.isDiscovered && sys.stellarClass === 'pulsar' && (
                      <g stroke="#38bdf8" strokeWidth="1.25" strokeOpacity="0.85">
                        <line x1={sx - 8} y1={sy - 5} x2={sx + 8} y2={sy + 5} />
                        <line x1={sx - 8} y1={sy + 5} x2={sx + 8} y2={sy - 5} />
                      </g>
                    )}
                    {vis.isDiscovered && sys.anomalyType !== null && (
                      <circle
                        cx={sx}
                        cy={sy}
                        r="6.2"
                        fill="none"
                        stroke={
                          sys.anomalyType === 'comet'
                            ? '#67e8f9'
                            : sys.anomalyType === 'nebula'
                              ? '#f472b6'
                              : '#fbbf24'
                        }
                        strokeWidth="1.15"
                        strokeOpacity="0.85"
                      />
                    )}

                    {/* Active Contract Target Marker */}
                    {hasContract && (
                      <polygon
                        points={`${sx},${sy - 13} ${sx + 13},${sy} ${sx},${sy + 13} ${sx - 13},${sy}`}
                        fill="rgba(245, 158, 11, 0.14)"
                        stroke="#f59e0b"
                        strokeWidth="1.5"
                        strokeDasharray="3 2"
                      />
                    )}

                    {/* Current System Marker */}
                    {isCurrent && (
                      <polygon
                        points={`${sx},${sy - 11} ${sx + 11},${sy} ${sx},${sy + 11} ${sx - 11},${sy}`}
                        fill="none"
                        stroke="var(--hud-accent)"
                        strokeWidth="1.6"
                      />
                    )}

                    {/* Locked Next-Hop Marker (multi-hop route) */}
                    {isNextHop && (
                      <circle
                        cx={sx}
                        cy={sy}
                        r="8.5"
                        fill="none"
                        stroke="#34d399"
                        strokeWidth="1.5"
                      />
                    )}

                    {/* Selected System Reticle */}
                    {isSelected && (
                      <circle
                        cx={sx}
                        cy={sy}
                        r="10"
                        fill="none"
                        stroke="#fbbf24"
                        strokeWidth="1.8"
                      />
                    )}

                    {/* Logged Market Memory Indicator */}
                    {hasLoggedMarket && !isCurrent && (
                      <rect
                        x={sx - 7.5}
                        y={sy - 7.5}
                        width="3.4"
                        height="3.4"
                        rx="0.6"
                        fill="#34d399"
                      />
                    )}

                    {/* Star Core */}
                    <circle
                      cx={sx}
                      cy={sy}
                      r={
                        isCurrent || isSelected || isOnRoute
                          ? 4.6
                          : inMaxRange || hasContract
                            ? 3.8
                            : 2.9
                      }
                      fill={
                        vis.isDiscovered && sys.stellarClass === 'black_hole'
                          ? '#090d16'
                          : starDotColor
                      }
                      fillOpacity={inMaxRange || isCurrent || isSelected || isOnRoute || hasContract ? 1 : 0.7}
                      stroke={
                        vis.isDiscovered && sys.stellarClass === 'black_hole'
                          ? '#f59e0b'
                          : '#050811'
                      }
                      strokeWidth={
                        vis.isDiscovered && sys.stellarClass === 'black_hole' ? '1.6' : '1'
                      }
                    />

                    {/* Label for current, selected, route waypoints, contract target, filtered faction, or nearby systems */}
                    {(isCurrent || isSelected || isOnRoute || inMaxRange || hasContract || highlightFilteredMatch) && (
                      <text
                        x={sx}
                        y={sy + 15}
                        textAnchor="middle"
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
                                      ? '#cbd5e1'
                                      : '#64748b'
                        }
                        fontSize={isCurrent || isSelected ? '10.5' : '9.5'}
                        fontWeight={isCurrent || isSelected || isOnRoute || hasContract || highlightFilteredMatch ? '700' : '500'}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {sys.name}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Compact Chart Legend & Interactive Faction Filter Bar */}
            <div className="px-3.5 py-2.5 border-t border-slate-800/90 space-y-2 font-mono-tech text-[10px] text-slate-400">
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
                className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-800/70"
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

          {/* Right Panel: Selected System Card + Route Itinerary + Trade Memory + Reachable Targets */}
          <div className="lg:col-span-5 flex flex-col gap-3.5">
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
                  {inspectedPhenomena.isDiscovered ? inspectedPhenomena.summaryLabel : 'Uncharted'}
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
                        <div className="max-h-28 overflow-y-auto space-y-1 pr-0.5 tabular-nums">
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
                        <span>{item.name}</span>
                        <span>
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
                        <span>{item.name}</span>
                        <span>
                          {tradeHints.priceSource === 'logged' ? '' : '~'}
                          {item.estimatedPrice.toFixed(1)} Cr
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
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
                          <div className="font-semibold truncate">
                            {quote.name} ({quote.quantity}t)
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
            <div className="rounded-lg p-3.5 bg-[#060a14] border border-slate-700/70 flex-1">
              <div className="font-mono-tech text-[10px] tracking-[0.18em] uppercase text-slate-400 mb-2">
                Systems Within {maxFuel.toFixed(1)} LY ({reachableNeighbors.length})
              </div>
              <div className="max-h-32 overflow-y-auto space-y-1 pr-0.5 tabular-nums">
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
        </div>
      </div>
    </FadeOverlay>
  );
};

