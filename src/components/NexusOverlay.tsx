import React, { useMemo, useState } from 'react';
import { getFactionSpec } from '../game/factions';
import { formatCommanderCallsign } from '../game/identity';
import {
  NEXUS_SECTIONS,
  selectNexusCargoManifest,
  selectNexusDatabase,
  selectNexusLiveAlert,
  selectNexusNavigationIntel,
  selectNexusOverview,
  selectNexusShipDetails,
  type NexusDatabaseSystemEntry,
  type NexusSectionId,
} from '../game/nexus';
import type { MultiHopRoutePlan } from '../game/galaxy';
import type {
  HudSnapshot,
  SecurityLevel,
  ShipClassId,
  StarSystem,
  TradingState,
} from '../game/types';
import { FactionEmblem } from './FactionEmblem';
import { FadeOverlay } from './FadeOverlay';

interface NexusOverlayProps {
  open: boolean;
  activeSection: NexusSectionId;
  onSelectSection: (section: NexusSectionId) => void;
  onClose: () => void;
  onOpenGalaxyMap: () => void;
  hud: HudSnapshot;
  trading: TradingState;
  systems: readonly StarSystem[];
  currentSystem: StarSystem;
  selectedMapSystem: StarSystem | null;
  routeDestSystem: StarSystem | null;
  activeRoutePlan: MultiHopRoutePlan | null;
}

function securityTextClass(level: SecurityLevel): string {
  switch (level) {
    case 'High Security':
      return 'text-emerald-300';
    case 'Medium Security':
      return 'text-cyan-300';
    case 'Low Security':
      return 'text-amber-300';
    case 'Anarchy':
    default:
      return 'text-rose-300';
  }
}

function ShipWireframe({ shipId }: { shipId: ShipClassId }) {
  const stroke = 'var(--hud-accent-soft)';
  const fill = 'rgba(var(--hud-accent-rgb), 0.10)';
  const accent = '#34d399';

  if (shipId === 'cobra_mk3') {
    return (
      <svg viewBox="0 0 112 64" className="w-24 h-14 shrink-0" aria-hidden="true">
        <polygon points="56,6 104,44 88,56 56,49 24,56 8,44" fill={fill} stroke={stroke} strokeWidth="1.5" />
        <polygon points="56,15 67,33 56,38 45,33" fill="none" stroke={accent} strokeWidth="1.1" />
        <line x1="26" y1="32" x2="26" y2="21" stroke="#fbbf24" strokeWidth="1.6" />
        <line x1="86" y1="32" x2="86" y2="21" stroke="#fbbf24" strokeWidth="1.6" />
        <rect x="40" y="52" width="10" height="4" fill={accent} opacity="0.85" />
        <rect x="62" y="52" width="10" height="4" fill={accent} opacity="0.85" />
      </svg>
    );
  }
  if (shipId === 'asp_explorer') {
    return (
      <svg viewBox="0 0 112 64" className="w-24 h-14 shrink-0" aria-hidden="true">
        <polygon points="56,8 80,25 99,42 78,54 34,54 13,42 32,25" fill={fill} stroke={stroke} strokeWidth="1.5" />
        <polygon points="20,30 30,24 30,48 20,43" fill={fill} stroke={stroke} strokeWidth="1.1" />
        <polygon points="92,30 82,24 82,48 92,43" fill={fill} stroke={stroke} strokeWidth="1.1" />
        <ellipse cx="56" cy="24" rx="9" ry="7" fill="none" stroke={accent} strokeWidth="1.1" />
        <rect x="42" y="54" width="8" height="4" fill={accent} opacity="0.85" />
        <rect x="62" y="54" width="8" height="4" fill={accent} opacity="0.85" />
      </svg>
    );
  }
  if (shipId === 'python_corvette') {
    return (
      <svg viewBox="0 0 112 64" className="w-24 h-14 shrink-0" aria-hidden="true">
        <polygon points="56,4 75,21 98,40 91,56 21,56 14,40 37,21" fill={fill} stroke={stroke} strokeWidth="1.5" />
        <polygon points="56,15 66,36 56,43 46,36" fill="none" stroke={accent} strokeWidth="1.2" />
        <line x1="25" y1="32" x2="25" y2="20" stroke="#fbbf24" strokeWidth="1.6" />
        <line x1="39" y1="24" x2="39" y2="12" stroke="#fbbf24" strokeWidth="1.6" />
        <line x1="73" y1="24" x2="73" y2="12" stroke="#fbbf24" strokeWidth="1.6" />
        <line x1="87" y1="32" x2="87" y2="20" stroke="#fbbf24" strokeWidth="1.6" />
        <rect x="34" y="56" width="7" height="4" fill={accent} opacity="0.85" />
        <rect x="47" y="56" width="7" height="4" fill={accent} opacity="0.85" />
        <rect x="58" y="56" width="7" height="4" fill={accent} opacity="0.85" />
        <rect x="71" y="56" width="7" height="4" fill={accent} opacity="0.85" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 112 64" className="w-24 h-14 shrink-0" aria-hidden="true">
      <polygon points="56,7 89,47 71,53 56,46 41,53 23,47" fill={fill} stroke={stroke} strokeWidth="1.5" />
      <polygon points="56,16 63,34 56,38 49,34" fill="none" stroke={accent} strokeWidth="1.1" />
      <line x1="42" y1="31" x2="42" y2="21" stroke="#fbbf24" strokeWidth="1.6" />
      <line x1="70" y1="31" x2="70" y2="21" stroke="#fbbf24" strokeWidth="1.6" />
      <rect x="50" y="49" width="12" height="4" fill={accent} opacity="0.85" />
    </svg>
  );
}

function TelemetryRow({
  label,
  value,
  valueClass = 'text-slate-100',
}: {
  label: string;
  value: React.ReactNode;
  valueClass?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-800/80 last:border-b-0">
      <span className="font-mono-tech text-[11px] uppercase tracking-wider text-slate-400">
        {label}
      </span>
      <span className={`font-mono-tech text-xs font-semibold text-right ${valueClass}`}>
        {value}
      </span>
    </div>
  );
}

function ProgressMeter({
  pct,
  barClass,
}: {
  pct: number;
  barClass: string;
}) {
  const clamped = Math.min(100, Math.max(0, pct));
  return (
    <div className="h-1.5 w-full bg-slate-900 border border-slate-800 overflow-hidden">
      <div className={`h-full ${barClass}`} style={{ width: `${clamped}%` }} />
    </div>
  );
}

export const NexusOverlay: React.FC<NexusOverlayProps> = ({
  open,
  activeSection,
  onSelectSection,
  onClose,
  onOpenGalaxyMap,
  hud,
  trading,
  systems,
  currentSystem,
  selectedMapSystem,
  routeDestSystem,
  activeRoutePlan,
}) => {
  const [dbSubTab, setDbSubTab] = useState<'factions' | 'systems' | 'ships'>('factions');
  const [sysSearch, setSysSearch] = useState('');
  const [sysIntelFilter, setSysIntelFilter] = useState<'all' | 'visited' | 'uncharted'>('all');
  const [sysSecurityFilter, setSysSecurityFilter] = useState<'all' | SecurityLevel>('all');
  const [inspectedSystemId, setInspectedSystemId] = useState<string>(currentSystem.id);

  const selectorInput = useMemo(
    () => ({
      hud,
      trading,
      systems,
      currentSystem,
      selectedMapSystem,
      routeDestSystem,
      activeRoutePlan,
    }),
    [hud, trading, systems, currentSystem, selectedMapSystem, routeDestSystem, activeRoutePlan]
  );

  const overview = useMemo(() => selectNexusOverview(selectorInput), [selectorInput]);
  const shipDetails = useMemo(
    () => selectNexusShipDetails(hud, trading),
    [hud, trading]
  );
  const cargoManifest = useMemo(() => selectNexusCargoManifest(trading), [trading]);
  const navigationIntel = useMemo(
    () => selectNexusNavigationIntel(selectorInput),
    [selectorInput]
  );
  const database = useMemo(
    () => selectNexusDatabase({ systems, currentSystem, trading }),
    [systems, currentSystem, trading]
  );
  const liveAlert = useMemo(() => selectNexusLiveAlert(hud), [hud]);

  const filteredSystems = useMemo(() => {
    const q = sysSearch.trim().toLowerCase();
    return database.systems.filter((sys) => {
      if (sysIntelFilter === 'visited' && !sys.discovered) return false;
      if (sysIntelFilter === 'uncharted' && sys.discovered) return false;
      if (sysSecurityFilter !== 'all' && sys.securityLevel !== sysSecurityFilter) return false;
      if (!q) return true;
      return (
        sys.name.toLowerCase().includes(q) ||
        sys.faction.toLowerCase().includes(q) ||
        sys.economy.toLowerCase().includes(q) ||
        sys.stationName.toLowerCase().includes(q)
      );
    });
  }, [database.systems, sysIntelFilter, sysSearch, sysSecurityFilter]);

  const inspectedSystem: NexusDatabaseSystemEntry = useMemo(() => {
    return (
      filteredSystems.find((s) => s.id === inspectedSystemId) ??
      database.systems.find((s) => s.id === inspectedSystemId) ??
      database.systems.find((s) => s.isCurrentSystem) ??
      database.systems[0]
    );
  }, [database.systems, filteredSystems, inspectedSystemId]);

  const activeSectionMeta =
    NEXUS_SECTIONS.find((s) => s.id === activeSection) ?? NEXUS_SECTIONS[0];

  return (
    <FadeOverlay open={open} zIndexClass="z-40">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="NEXUS Shipboard Information System"
        data-testid="nexus-terminal-overlay"
        className="w-full max-w-7xl h-[92vh] max-h-[92vh] rounded-lg bg-[#070a0f] border hud-modal text-slate-100 flex flex-col overflow-hidden"
      >
        {/* Top Command Header */}
        <header className="shrink-0 bg-[#0b1018] border-b border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded border border-[var(--hud-border-strong)] bg-[#070a0f] flex items-center justify-center font-mono-tech text-xs font-bold text-[var(--hud-accent)] shrink-0">
              NX
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="font-mono-tech text-xs font-bold tracking-[0.22em] uppercase text-[var(--hud-accent-bright)]">
                  NEXUS 1.0
                </span>
                <span className="font-mono-tech text-[10px] tracking-[0.16em] uppercase text-slate-400 hidden sm:inline">
                  Networked Exploration &amp; Utility System
                </span>
              </div>
              <div className="font-mono-tech text-[11px] text-slate-300 mt-0.5 truncate">
                {overview.vesselInfo.customShipName} ({overview.vesselInfo.shipClassName}) ·{' '}
                {formatCommanderCallsign(overview.vesselInfo.captainName)} ·{' '}
                {overview.systemInfo.systemName} ·{' '}
                <span
                  className={
                    hud.isDocked || hud.autoDockActive || hud.cruiseActive
                      ? 'text-cyan-300'
                      : 'text-emerald-300'
                  }
                >
                  {hud.isDocked
                    ? 'DOCKED CONCOURSE'
                    : hud.autoDockActive
                      ? 'IN FLIGHT // AUTODOCK LIVE'
                      : hud.cruiseActive
                        ? 'IN FLIGHT // SUPERCRUISE LIVE'
                        : 'IN FLIGHT // LIVE TELEMETRY'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden md:flex items-center gap-1.5 rounded border border-emerald-500/35 bg-[#070a0f] px-2.5 py-1 font-mono-tech text-[10px] uppercase tracking-wider text-emerald-300 whitespace-nowrap">
              <span aria-hidden="true">●</span>
              <span>NEXUS LIVE</span>
            </div>
            <button
              type="button"
              data-testid="nexus-close-btn"
              onClick={onClose}
              className="rounded px-3.5 py-1.5 bg-[#070a0f] border border-[var(--hud-border-strong)] hud-btn-ghost font-mono-tech text-xs font-semibold uppercase tracking-[0.16em] text-[var(--hud-accent-bright)] cursor-pointer transition-colors whitespace-nowrap"
            >
              Close [Tab / Esc]
            </button>
          </div>
        </header>

        {/* Live Flight Alert & Threat Banner (visible whenever hazards/threats occur in open space) */}
        {liveAlert && (
          <div
            role="status"
            aria-live="polite"
            data-testid="nexus-live-alert"
            className={`shrink-0 px-4 py-2 border-b flex flex-wrap items-center justify-between gap-2.5 font-mono-tech text-xs ${
              liveAlert.severity === 'critical'
                ? 'bg-[#170b0f] border-rose-500/50 text-rose-200'
                : liveAlert.severity === 'warning'
                  ? 'bg-[#171209] border-amber-500/45 text-amber-200'
                  : 'bg-[#09131c] border-cyan-500/40 text-cyan-200'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <span
                className={`font-semibold uppercase tracking-wider whitespace-nowrap shrink-0 ${
                  liveAlert.severity === 'critical'
                    ? 'text-rose-300'
                    : liveAlert.severity === 'warning'
                      ? 'text-amber-300'
                      : 'text-cyan-300'
                }`}
              >
                {liveAlert.glyph} {liveAlert.title}
              </span>
              <span className="text-slate-500 shrink-0" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-100 truncate tabular-nums">{liveAlert.detail}</span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="hidden sm:inline text-[11px] text-slate-300 tabular-nums whitespace-nowrap">
                SPD {overview.vesselStatus.speedMps} m/s · SHD {overview.vesselStatus.shieldPct}% · HULL{' '}
                {overview.vesselStatus.hullPct}%
              </span>
              {(liveAlert.severity === 'critical' || liveAlert.severity === 'warning') && (
                <button
                  type="button"
                  data-testid="nexus-alert-cockpit-btn"
                  onClick={onClose}
                  className={`rounded px-2.5 py-1 border text-[11px] font-semibold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap ${
                    liveAlert.severity === 'critical'
                      ? 'bg-[#0b0709] border-rose-400/60 text-rose-200 hover:bg-rose-950/60'
                      : 'bg-[#0b0907] border-amber-400/60 text-amber-200 hover:bg-amber-950/60'
                  }`}
                >
                  Return to Cockpit [Tab]
                </button>
              )}
            </div>
          </div>
        )}

        {/* Main Workspace: Persistent Navigation Rail + Active Section View */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
          {/* Navigation Rail */}
          <aside className="shrink-0 lg:w-60 bg-[#090d14] border-b lg:border-b-0 lg:border-r border-slate-800 flex flex-col justify-between">
            <nav
              aria-label="NEXUS Sections"
              role="tablist"
              className="p-2.5 flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-x-visible"
            >
              {NEXUS_SECTIONS.map((sec) => {
                const active = sec.id === activeSection;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`nexus-tab-${sec.id}`}
                    onClick={() => onSelectSection(sec.id)}
                    className={`rounded px-3 py-2 text-left border transition-colors cursor-pointer shrink-0 lg:shrink ${
                      active
                        ? 'hud-btn-active'
                        : 'bg-[#0b1018] border-slate-800/90 text-slate-300 hover:border-slate-600 hover:text-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono-tech text-xs uppercase tracking-wider font-semibold">
                      <span>{sec.label}</span>
                      <span className="text-[10px] text-slate-400">{sec.code}</span>
                    </div>
                    <div className="hidden lg:block text-[11px] text-slate-400 mt-0.5 leading-snug">
                      {sec.subtitle}
                    </div>
                  </button>
                );
              })}
            </nav>

            {/* Compact System Status Diagnostic Strip */}
            <div
              data-testid="nexus-system-status"
              className="hidden lg:block p-3 border-t border-slate-800 bg-[#070a0f]"
            >
              <div className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[var(--hud-accent-soft)] mb-2">
                System Status
              </div>
              <div className="space-y-1.5">
                {overview.systemStatus.links.map((link) => (
                  <div
                    key={link.label}
                    className="flex items-center justify-between gap-2 font-mono-tech text-[10px] uppercase"
                  >
                    <span className="text-slate-400">{link.label}</span>
                    <span
                      className={
                        link.tone === 'nominal'
                          ? 'text-emerald-300'
                          : link.tone === 'cyan'
                            ? 'text-cyan-300'
                            : 'text-amber-300'
                      }
                    >
                      {link.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </aside>

          {/* Scrollable Active Section Content */}
          <main className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 bg-[#070a0f]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-800">
              <div>
                <div className="font-mono-tech text-[10px] tracking-[0.2em] uppercase text-[var(--hud-accent)]">
                  {activeSectionMeta.code} // {activeSectionMeta.label}
                </div>
                <h2 className="text-lg sm:text-xl font-bold tracking-wide text-slate-50">
                  {activeSectionMeta.label} Terminal
                </h2>
              </div>
              <div className="font-mono-tech text-[11px] text-slate-400 uppercase tracking-wider">
                {activeSectionMeta.subtitle}
              </div>
            </div>

            {/* A. OVERVIEW */}
            {activeSection === 'overview' && (
              <div data-testid="nexus-view-overview" className="space-y-4">
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {/* VESSEL INFORMATION */}
                  <section className="rounded bg-[#0b1018] border border-slate-800 p-4">
                    <div className="font-mono-tech text-[11px] tracking-[0.18em] uppercase text-[var(--hud-accent-soft)] pb-2 mb-2 border-b border-slate-800">
                      Vessel Information
                    </div>
                    <TelemetryRow
                      label="Ship Name"
                      value={overview.vesselInfo.customShipName}
                      valueClass="text-[var(--hud-accent-soft)]"
                    />
                    <TelemetryRow
                      label="Ship Class / Role"
                      value={`${overview.vesselInfo.shipClassName} · ${overview.vesselInfo.shipRole}`}
                    />
                    <TelemetryRow
                      label="Commander"
                      value={formatCommanderCallsign(overview.vesselInfo.captainName)}
                    />
                    <TelemetryRow
                      label="Current Location"
                      value={overview.vesselInfo.locationLabel}
                      valueClass="text-cyan-300"
                    />
                    <TelemetryRow
                      label="Controlling Faction"
                      value={overview.vesselInfo.controllingFaction}
                      valueClass="text-slate-100"
                    />
                  </section>

                  {/* SYSTEM INFORMATION */}
                  <section className="rounded bg-[#0b1018] border border-slate-800 p-4">
                    <div className="font-mono-tech text-[11px] tracking-[0.18em] uppercase text-[var(--hud-accent-soft)] pb-2 mb-2 border-b border-slate-800">
                      System Information
                    </div>
                    <TelemetryRow
                      label="Star System"
                      value={`${overview.systemInfo.systemName} ${overview.systemInfo.coordinatesLabel}`}
                      valueClass="text-[var(--hud-accent-soft)]"
                    />
                    <TelemetryRow
                      label="Security Classification"
                      value={overview.systemInfo.securityLevel}
                      valueClass={securityTextClass(overview.systemInfo.securityLevel)}
                    />
                    <TelemetryRow
                      label="Economy / Tech"
                      value={`${overview.systemInfo.economy} · TL ${overview.systemInfo.techLevel}`}
                    />
                    <TelemetryRow
                      label="Docked Station"
                      value={
                        overview.systemInfo.dockedStationName
                          ? `${overview.systemInfo.dockedStationArchetype}`
                          : 'Undocked (Open Space)'
                      }
                      valueClass={
                        overview.systemInfo.dockedStationName ? 'text-emerald-300' : 'text-slate-400'
                      }
                    />
                  </section>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {/* VESSEL STATUS */}
                  <section className="rounded bg-[#0b1018] border border-slate-800 p-4">
                    <div className="font-mono-tech text-[11px] tracking-[0.18em] uppercase text-[var(--hud-accent-soft)] pb-2 mb-3 border-b border-slate-800">
                      Vessel Status
                    </div>

                    <div className="space-y-3 mb-3">
                      <div>
                        <div className="flex justify-between font-mono-tech text-xs mb-1">
                          <span className="text-slate-400 uppercase">Hull Integrity</span>
                          <span className="font-semibold text-emerald-300">
                            {overview.vesselStatus.hull} / {overview.vesselStatus.maxHull} (
                            {overview.vesselStatus.hullPct}%)
                          </span>
                        </div>
                        <ProgressMeter
                          pct={overview.vesselStatus.hullPct}
                          barClass={
                            overview.vesselStatus.hullPct > 55
                              ? 'bg-emerald-400'
                              : overview.vesselStatus.hullPct > 25
                                ? 'bg-amber-400'
                                : 'bg-rose-400'
                          }
                        />
                      </div>

                      <div>
                        <div className="flex justify-between font-mono-tech text-xs mb-1">
                          <span className="text-slate-400 uppercase">Shield Status</span>
                          <span className="font-semibold text-cyan-300">
                            {overview.vesselStatus.shield} / {overview.vesselStatus.maxShield} (
                            {overview.vesselStatus.shieldPct}%)
                          </span>
                        </div>
                        <ProgressMeter pct={overview.vesselStatus.shieldPct} barClass="bg-cyan-400" />
                      </div>

                      <div>
                        <div className="flex justify-between font-mono-tech text-xs mb-1">
                          <span className="text-slate-400 uppercase">Weapon Thermal Load</span>
                          <span
                            className={`font-semibold ${
                              overview.vesselStatus.weaponHeatPct > 75
                                ? 'text-rose-300'
                                : overview.vesselStatus.weaponHeatPct > 40
                                  ? 'text-amber-300'
                                  : 'text-slate-200'
                            }`}
                          >
                            {overview.vesselStatus.weaponHeatPct}%
                          </span>
                        </div>
                        <ProgressMeter
                          pct={overview.vesselStatus.weaponHeatPct}
                          barClass="bg-amber-400"
                        />
                      </div>
                    </div>

                    <TelemetryRow
                      label="Jump Fuel Reserve"
                      value={`${overview.vesselStatus.fuel.toFixed(1)} / ${overview.vesselStatus.maxFuel.toFixed(1)} LY`}
                      valueClass="text-emerald-300"
                    />
                    <TelemetryRow
                      label="Flight Velocity / Drive"
                      value={
                        overview.vesselInfo.isDocked
                          ? '0 m/s (Docked)'
                          : `${overview.vesselStatus.speedMps} m/s · ${
                              overview.vesselStatus.cruiseActive
                                ? 'Supercruise'
                                : `Throttle ${overview.vesselStatus.throttlePct}%`
                            }`
                      }
                    />
                    <TelemetryRow
                      label="Distance Flown"
                      value={`${overview.vesselStatus.distanceFlownKm.toFixed(1)} km`}
                    />
                    <TelemetryRow
                      label="Reactor Power Bus"
                      value="Not Modeled (Heat / Shield / Fuel Monitored)"
                      valueClass="text-slate-400"
                    />
                  </section>

                  {/* PILOT INFORMATION */}
                  <section className="rounded bg-[#0b1018] border border-slate-800 p-4">
                    <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-800">
                      <span className="font-mono-tech text-[11px] tracking-[0.18em] uppercase text-[var(--hud-accent-soft)]">
                        Pilot Information
                      </span>
                      <span
                        data-testid="nexus-pilot-captain"
                        className="font-mono-tech text-xs font-semibold text-slate-100"
                      >
                        {formatCommanderCallsign(overview.pilotInfo.captainName)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
                      <div className="rounded bg-[#070a0f] border border-slate-800 p-2.5">
                        <div className="font-mono-tech text-[10px] uppercase text-slate-400">
                          Credits
                        </div>
                        <div
                          data-testid="nexus-pilot-credits"
                          className="font-mono-tech text-sm font-bold text-amber-300 mt-0.5 tabular-nums"
                        >
                          {overview.pilotInfo.credits.toFixed(1)} Cr
                        </div>
                      </div>
                      <div className="rounded bg-[#070a0f] border border-slate-800 p-2.5">
                        <div className="font-mono-tech text-[10px] uppercase text-slate-400">
                          Combat Rank
                        </div>
                        <div className="font-mono-tech text-sm font-bold text-slate-100 mt-0.5 truncate">
                          {overview.pilotInfo.combatRank}
                        </div>
                      </div>
                      <div className="rounded bg-[#070a0f] border border-slate-800 p-2.5">
                        <div className="font-mono-tech text-[10px] uppercase text-slate-400">
                          Contracts
                        </div>
                        <div className="font-mono-tech text-sm font-bold text-cyan-300 mt-0.5 tabular-nums">
                          {overview.pilotInfo.activeContractsCount} Act /{' '}
                          {overview.pilotInfo.completedContractsCount} Done
                        </div>
                      </div>
                      <div className="rounded bg-[#070a0f] border border-slate-800 p-2.5">
                        <div className="font-mono-tech text-[10px] uppercase text-slate-400">
                          Customs Heat
                        </div>
                        <div
                          className={`font-mono-tech text-sm font-bold mt-0.5 tabular-nums ${
                            overview.pilotInfo.bountyHeat >= 60
                              ? 'text-rose-400'
                              : overview.pilotInfo.bountyHeat >= 25
                                ? 'text-amber-300'
                                : overview.pilotInfo.bountyHeat > 0
                                  ? 'text-yellow-300'
                                  : 'text-emerald-300'
                          }`}
                        >
                          {overview.pilotInfo.bountyHeatLabel} ({overview.pilotInfo.bountyHeat})
                        </div>
                      </div>
                    </div>

                    <div className="font-mono-tech text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">
                      Faction Standings
                    </div>
                    <div className="divide-y divide-slate-800/80 border border-slate-800 rounded bg-[#070a0f]">
                      {overview.pilotInfo.factionStandings.map((entry) => (
                        <div
                          key={entry.faction}
                          className="flex items-center justify-between gap-2 px-3 py-1.5 font-mono-tech text-[11px]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FactionEmblem faction={entry.faction} size={14} framed={false} />
                            <span className="text-slate-200 truncate">{entry.shortName}</span>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <span style={{ color: entry.badgeColorCss }} className="font-semibold">
                              {entry.standing.title}
                            </span>
                            <span className="text-slate-400 w-10 text-right">
                              {entry.standing.reputation} RP
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>

                {/* Compact Mobile/Tablet System Status Strip */}
                <section className="lg:hidden rounded bg-[#0b1018] border border-slate-800 p-3">
                  <div className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[var(--hud-accent-soft)] mb-2">
                    System Status
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {overview.systemStatus.links.map((link) => (
                      <div key={link.label} className="rounded bg-[#070a0f] border border-slate-800 p-2">
                        <div className="font-mono-tech text-[10px] uppercase text-slate-400">
                          {link.label}
                        </div>
                        <div className="font-mono-tech text-[11px] font-semibold text-slate-100 mt-0.5">
                          {link.status}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* B. SHIP (Information-Only) */}
            {activeSection === 'ship' && (
              <div data-testid="nexus-view-ship" className="space-y-4">
                <section className="rounded bg-[#0b1018] border border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="rounded bg-[#070a0f] border border-slate-800 p-2 shrink-0">
                      <ShipWireframe shipId={shipDetails.identification.shipId} />
                    </div>
                    <div className="min-w-0">
                      <div className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[var(--hud-accent-soft)]">
                        Active Hull Registry · {formatCommanderCallsign(shipDetails.identification.captainName)}
                      </div>
                      <h3 className="text-lg font-bold text-slate-50">
                        {shipDetails.identification.customShipName}
                      </h3>
                      <div className="font-mono-tech text-xs text-cyan-300">
                        {shipDetails.identification.shipName} · {shipDetails.identification.role}
                      </div>
                      <p className="text-xs text-slate-400 mt-1 max-w-2xl">
                        {shipDetails.identification.description}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 font-mono-tech text-right border-t sm:border-t-0 sm:border-l border-slate-800 pt-2 sm:pt-0 sm:pl-4">
                    <div className="text-[10px] uppercase text-slate-400">Hull Valuation</div>
                    <div className="text-sm font-bold text-amber-300">
                      {shipDetails.identification.basePrice.toFixed(0)} Cr
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      Trade-In: {shipDetails.identification.tradeInValue.toFixed(1)} Cr
                    </div>
                  </div>
                </section>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {/* Hull & Shield */}
                  <section className="rounded bg-[#0b1018] border border-slate-800 p-4">
                    <div className="font-mono-tech text-[11px] tracking-[0.18em] uppercase text-[var(--hud-accent-soft)] pb-2 mb-2 border-b border-slate-800">
                      Hull &amp; Shield Condition
                    </div>
                    <TelemetryRow
                      label="Hull Integrity"
                      value={`${shipDetails.hullAndDefense.hull} / ${shipDetails.hullAndDefense.maxHull} (${shipDetails.hullAndDefense.hullPct}%)`}
                      valueClass="text-emerald-300"
                    />
                    <TelemetryRow
                      label="Base Hull Armor"
                      value={`${shipDetails.hullAndDefense.baseHull}`}
                    />
                    <TelemetryRow
                      label="Shield Capacity"
                      value={`${shipDetails.hullAndDefense.shield} / ${shipDetails.hullAndDefense.maxShield} (${shipDetails.hullAndDefense.shieldPct}%)`}
                      valueClass="text-cyan-300"
                    />
                    <TelemetryRow
                      label="Deflector Booster"
                      value={shipDetails.hullAndDefense.shieldBoosterInstalled ? 'Installed (+50%)' : 'None'}
                      valueClass={
                        shipDetails.hullAndDefense.shieldBoosterInstalled
                          ? 'text-emerald-300'
                          : 'text-slate-400'
                      }
                    />
                  </section>

                  {/* Engine & Jump Drive */}
                  <section className="rounded bg-[#0b1018] border border-slate-800 p-4">
                    <div className="font-mono-tech text-[11px] tracking-[0.18em] uppercase text-[var(--hud-accent-soft)] pb-2 mb-2 border-b border-slate-800">
                      Engine &amp; Jump Specifications
                    </div>
                    <TelemetryRow
                      label="Sublight Max Speed"
                      value={`${shipDetails.propulsionAndFuel.maxSpeedMps} m/s`}
                    />
                    <TelemetryRow
                      label="Supercruise Max"
                      value={`${shipDetails.propulsionAndFuel.cruiseMaxSpeedMps} m/s`}
                      valueClass="text-cyan-300"
                    />
                    <TelemetryRow
                      label="Maneuver Multiplier"
                      value={`${shipDetails.propulsionAndFuel.turnRateMultiplier.toFixed(2)}x`}
                    />
                    <TelemetryRow
                      label="Hyperspace Fuel"
                      value={`${shipDetails.propulsionAndFuel.fuel.toFixed(1)} / ${shipDetails.propulsionAndFuel.maxFuel.toFixed(1)} LY`}
                      valueClass="text-emerald-300"
                    />
                    <TelemetryRow
                      label="Solar Fuel Scoop"
                      value={shipDetails.propulsionAndFuel.fuelScoopInstalled ? 'Installed' : 'Not Fitted'}
                      valueClass={
                        shipDetails.propulsionAndFuel.fuelScoopInstalled
                          ? 'text-emerald-300'
                          : 'text-slate-400'
                      }
                    />
                  </section>

                  {/* Weapon Systems & Cargo Capacity */}
                  <section className="rounded bg-[#0b1018] border border-slate-800 p-4">
                    <div className="font-mono-tech text-[11px] tracking-[0.18em] uppercase text-[var(--hud-accent-soft)] pb-2 mb-2 border-b border-slate-800">
                      Weapons &amp; Cargo Hold
                    </div>
                    <TelemetryRow
                      label="Laser Hardpoints"
                      value={`${shipDetails.weaponSystems.cannonCount} Mounted Cannons`}
                    />
                    <TelemetryRow
                      label="Emitter Class"
                      value={
                        shipDetails.weaponSystems.pulseLaserMk2
                          ? 'Pulse Laser Mk II'
                          : 'Standard Pulse Laser'
                      }
                      valueClass={
                        shipDetails.weaponSystems.pulseLaserMk2 ? 'text-amber-300' : 'text-slate-200'
                      }
                    />
                    <TelemetryRow
                      label="Output / Heat Factor"
                      value={`${shipDetails.weaponSystems.laserDamageMultiplier.toFixed(2)}x Dmg · ${shipDetails.weaponSystems.heatPerShotMultiplier.toFixed(2)}x Heat`}
                    />
                    <TelemetryRow
                      label="Cargo Hold Capacity"
                      value={`${shipDetails.cargoCapacity.used} / ${shipDetails.cargoCapacity.capacity}t (${shipDetails.cargoCapacity.remaining}t Free)`}
                      valueClass="text-[var(--hud-accent-soft)]"
                    />
                    <TelemetryRow
                      label="Base + Rack Expansion"
                      value={`${shipDetails.cargoCapacity.baseCapacity}t Base + ${shipDetails.cargoCapacity.bonusCapacity}t Racks`}
                    />
                  </section>
                </div>

                {/* Installed Equipment & Available Module Slots */}
                <section className="rounded bg-[#0b1018] border border-slate-800 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-3 border-b border-slate-800">
                    <div className="font-mono-tech text-[11px] tracking-[0.18em] uppercase text-[var(--hud-accent-soft)]">
                      Equipment &amp; Module Slots
                    </div>
                    <div className="font-mono-tech text-[11px] text-slate-300">
                      <span className="text-emerald-300 font-semibold">
                        {shipDetails.equipmentSlots.installedCount} Installed
                      </span>{' '}
                      ·{' '}
                      <span className="text-amber-300 font-semibold">
                        {shipDetails.equipmentSlots.availableCount} Open Slots
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {shipDetails.equipmentSlots.modules.map((mod) => (
                      <div
                        key={mod.id}
                        className="rounded bg-[#070a0f] border border-slate-800 px-3 py-2.5 flex items-start justify-between gap-3"
                      >
                        <div>
                          <div className="font-mono-tech text-[10px] uppercase tracking-wider text-slate-400">
                            {mod.slotLabel}
                          </div>
                          <div className="text-sm font-semibold text-slate-100 mt-0.5">
                            {mod.moduleName}
                          </div>
                          <div className="font-mono-tech text-[11px] text-slate-400 mt-0.5">
                            {mod.capacityNote}
                          </div>
                        </div>
                        <span
                          className={`font-mono-tech text-[10px] uppercase tracking-wider px-2 py-0.5 border rounded shrink-0 ${
                            mod.installed
                              ? 'border-emerald-500/45 text-emerald-300 bg-emerald-500/10'
                              : 'border-amber-500/40 text-amber-300 bg-amber-500/10'
                          }`}
                        >
                          {mod.installed ? 'INSTALLED' : 'AVAILABLE'}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-800 font-mono-tech text-[10px] uppercase tracking-wider text-slate-400">
                    Read-only engineering telemetry · Hull commissioning and module outfitting are handled at docked Station Shipyards.
                  </div>
                </section>
              </div>
            )}

            {/* C. CARGO */}
            {activeSection === 'cargo' && (
              <div data-testid="nexus-view-cargo" className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded bg-[#0b1018] border border-slate-800 p-3">
                    <div className="font-mono-tech text-[10px] uppercase text-slate-400">
                      Capacity Used
                    </div>
                    <div className="font-mono-tech text-base font-bold text-[var(--hud-accent-soft)] mt-0.5">
                      {cargoManifest.summary.cargoUsed} / {cargoManifest.summary.cargoCapacity} t
                    </div>
                  </div>
                  <div className="rounded bg-[#0b1018] border border-slate-800 p-3">
                    <div className="font-mono-tech text-[10px] uppercase text-slate-400">
                      Remaining Space
                    </div>
                    <div className="font-mono-tech text-base font-bold text-emerald-300 mt-0.5">
                      {cargoManifest.summary.cargoRemaining} t
                    </div>
                  </div>
                  <div className="rounded bg-[#0b1018] border border-slate-800 p-3">
                    <div className="font-mono-tech text-[10px] uppercase text-slate-400">
                      Total Cargo Weight
                    </div>
                    <div className="font-mono-tech text-base font-bold text-slate-100 mt-0.5">
                      {cargoManifest.summary.totalWeightTons} t
                    </div>
                  </div>
                  <div className="rounded bg-[#0b1018] border border-slate-800 p-3">
                    <div className="font-mono-tech text-[10px] uppercase text-slate-400">
                      Hold Utilization
                    </div>
                    <div className="font-mono-tech text-base font-bold text-cyan-300 mt-0.5">
                      {cargoManifest.summary.utilizationPct}% ({cargoManifest.summary.distinctItemCount} Lots)
                    </div>
                  </div>
                </div>

                <section className="rounded bg-[#0b1018] border border-slate-800 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[var(--hud-accent-soft)]">
                      Active Cargo Manifest
                    </span>
                    <span className="font-mono-tech text-[10px] uppercase text-slate-400">
                      Standard Container Mass: {cargoManifest.summary.unitWeightLabel}
                    </span>
                  </div>

                  {cargoManifest.items.length === 0 ? (
                    <div className="p-8 text-center font-mono-tech text-xs uppercase tracking-wider text-slate-400">
                      Cargo Hold Empty · 0 / {cargoManifest.summary.cargoCapacity} t Allocated
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-800 bg-[#070a0f] font-mono-tech text-[10px] uppercase tracking-wider text-slate-400">
                            <th className="px-4 py-2.5">Commodity</th>
                            <th className="px-3 py-2.5">Category</th>
                            <th className="px-3 py-2.5 text-right">Qty</th>
                            <th className="px-3 py-2.5 text-right">Weight</th>
                            <th className="px-3 py-2.5 text-right">Avg Cost</th>
                            <th className="px-4 py-2.5">Manifest Notes</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/80 text-xs">
                          {cargoManifest.items.map((item) => (
                            <tr key={item.id} className="hover:bg-slate-900/50">
                              <td className="px-4 py-2.5 font-semibold text-slate-100 whitespace-nowrap">
                                <div className="flex items-center gap-2">
                                  <span>{item.name}</span>
                                  <span
                                    className={`font-mono-tech text-[9px] uppercase px-1.5 py-0.5 rounded-sm border ${
                                      item.legality === 'contraband'
                                        ? 'border-rose-500/50 text-rose-300 bg-rose-500/10'
                                        : 'border-emerald-500/35 text-emerald-300 bg-emerald-500/10'
                                    }`}
                                  >
                                    {item.legality === 'contraband' ? 'CONTRABAND' : 'LEGAL'}
                                  </span>
                                </div>
                              </td>
                              <td className="px-3 py-2.5 font-mono-tech text-[11px] text-cyan-300 whitespace-nowrap">
                                {item.category}
                              </td>
                              <td className="px-3 py-2.5 font-mono-tech text-right font-semibold text-slate-100 whitespace-nowrap tabular-nums">
                                {item.quantity} {item.unit}
                              </td>
                              <td className="px-3 py-2.5 font-mono-tech text-right text-slate-300 whitespace-nowrap tabular-nums">
                                {item.totalWeightTons} t
                              </td>
                              <td className="px-3 py-2.5 font-mono-tech text-right whitespace-nowrap tabular-nums">
                                {item.avgCostBasis !== null ? (
                                  <span className="text-amber-300">
                                    {item.avgCostBasis.toFixed(1)} Cr/t
                                  </span>
                                ) : (
                                  <span className="text-emerald-300">Salvage (0 Cr)</span>
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-slate-400 min-w-[240px]">
                                {item.description}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* D. NAVIGATION */}
            {activeSection === 'navigation' && (
              <div data-testid="nexus-view-navigation" className="space-y-4">
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {/* Sector & Current System */}
                  <section className="rounded bg-[#0b1018] border border-slate-800 p-4">
                    <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-800">
                      <span className="font-mono-tech text-[11px] tracking-[0.18em] uppercase text-[var(--hud-accent-soft)]">
                        Current Position &amp; Sector
                      </span>
                      <span className="font-mono-tech text-[10px] uppercase text-slate-400">
                        {navigationIntel.sectorSummary.discoveredCount} /{' '}
                        {navigationIntel.sectorSummary.totalSystems} Surveyed
                      </span>
                    </div>

                    <TelemetryRow
                      label="Sector Coverage"
                      value={`Charted Sector (${navigationIntel.sectorSummary.totalSystems} Star Systems)`}
                    />
                    <TelemetryRow
                      label="Current Star System"
                      value={`${navigationIntel.currentSystem.name} (${navigationIntel.currentSystem.x.toFixed(1)}, ${navigationIntel.currentSystem.y.toFixed(1)})`}
                      valueClass="text-[var(--hud-accent-soft)]"
                    />
                    <TelemetryRow
                      label="Controlling Faction"
                      value={navigationIntel.currentSystem.faction}
                    />
                    <TelemetryRow
                      label="Security Classification"
                      value={navigationIntel.currentSystem.securityLevel}
                      valueClass={securityTextClass(navigationIntel.currentSystem.securityLevel)}
                    />
                    <TelemetryRow
                      label="Orbital Port"
                      value={`${navigationIntel.currentSystem.stationArchetypeLabel} · TL ${navigationIntel.currentSystem.techLevel}`}
                    />
                    <TelemetryRow
                      label="Jump Fuel / Envelope"
                      value={`${navigationIntel.sectorSummary.currentFuelLY.toFixed(1)} / ${navigationIntel.sectorSummary.maxJumpRangeLY.toFixed(1)} LY`}
                      valueClass="text-emerald-300"
                    />
                  </section>

                  {/* Route & Astrogation Controls */}
                  <section className="rounded bg-[#0b1018] border border-slate-800 p-4 flex flex-col justify-between gap-3">
                    <div>
                      <div className="font-mono-tech text-[11px] tracking-[0.18em] uppercase text-[var(--hud-accent-soft)] pb-2 mb-2 border-b border-slate-800">
                        Astrogation &amp; Active Route
                      </div>

                      <TelemetryRow
                        label="In-System Waypoint"
                        value={
                          navigationIntel.activeWaypoint
                            ? `${navigationIntel.activeWaypoint.name.split('//')[0].trim()}`
                            : 'None Locked'
                        }
                        valueClass="text-cyan-300"
                      />
                      <TelemetryRow
                        label="Selected Jump Target"
                        value={
                          navigationIntel.selectedJump
                            ? `${navigationIntel.selectedJump.name} (${navigationIntel.selectedJump.distanceLY.toFixed(1)} LY)`
                            : 'No Destination Plotted'
                        }
                        valueClass={
                          navigationIntel.selectedJump?.canJump
                            ? 'text-emerald-300'
                            : navigationIntel.selectedJump
                              ? 'text-amber-300'
                              : 'text-slate-400'
                        }
                      />
                      <TelemetryRow
                        label="Multi-Hop Route"
                        value={
                          navigationIntel.routePlan?.reachable
                            ? `${navigationIntel.destinationSystem?.name} · ${navigationIntel.routePlan.totalJumps} hops (${navigationIntel.routePlan.totalDistanceLY.toFixed(1)} LY)`
                            : navigationIntel.destinationSystem
                              ? navigationIntel.routePlan?.reason ?? 'Single-hop range'
                              : 'None'
                        }
                      />

                      {navigationIntel.routePlan?.reachable &&
                        navigationIntel.routePlan.legs.length > 0 && (
                          <div className="mt-2.5 rounded bg-[#070a0f] border border-slate-800 p-2.5 space-y-1 font-mono-tech text-[11px]">
                            <div className="text-[10px] uppercase text-slate-400 mb-1">
                              Plotted Legs
                            </div>
                            {navigationIntel.routePlan.legs.map((leg) => (
                              <div
                                key={leg.hopIndex}
                                className="flex items-center justify-between gap-2"
                              >
                                <span className="text-slate-200">
                                  {leg.hopIndex}. {leg.fromName} → {leg.toName}
                                </span>
                                <span className="text-cyan-300 shrink-0">
                                  {leg.distanceLY.toFixed(1)} LY
                                  {leg.needsRefuelAtFrom ? ' · Refuel' : ''}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                    </div>

                    <button
                      type="button"
                      data-testid="nexus-open-galaxymap-btn"
                      onClick={onOpenGalaxyMap}
                      className="w-full rounded py-2.5 border hud-btn-primary font-mono-tech text-xs font-bold uppercase tracking-[0.18em] cursor-pointer transition-colors"
                    >
                      Open Galaxy Map [M]
                    </button>
                  </section>
                </div>

                {/* Nearby Systems */}
                <section className="rounded bg-[#0b1018] border border-slate-800 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[var(--hud-accent-soft)]">
                      Nearby Systems Within Sector Range
                    </span>
                    <span className="font-mono-tech text-[10px] uppercase text-slate-400">
                      Jump Drive Max: {navigationIntel.sectorSummary.maxJumpRangeLY.toFixed(1)} LY ·
                      Fuel: {navigationIntel.sectorSummary.currentFuelLY.toFixed(1)} LY
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800 bg-[#070a0f] font-mono-tech text-[10px] uppercase tracking-wider text-slate-400">
                          <th className="px-4 py-2">System</th>
                          <th className="px-3 py-2 text-right">Distance</th>
                          <th className="px-3 py-2">Jump Status</th>
                          <th className="px-3 py-2">Faction</th>
                          <th className="px-3 py-2">Security</th>
                          <th className="px-4 py-2">Economy</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80 text-xs">
                        {navigationIntel.nearbySystems.map((sys) => (
                          <tr
                            key={sys.id}
                            className={
                              sys.isSelectedDestination ? 'bg-[var(--hud-surface)]' : 'hover:bg-slate-900/50'
                            }
                          >
                            <td className="px-4 py-2 font-semibold text-slate-100 whitespace-nowrap">
                              {sys.name}{' '}
                              {!sys.discovered && (
                                <span className="font-mono-tech text-[10px] text-amber-300/90 font-normal">
                                  · Uncharted
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2 font-mono-tech text-right text-slate-200 whitespace-nowrap">
                              {sys.distanceLY.toFixed(1)} LY
                            </td>
                            <td className="px-3 py-2 font-mono-tech text-[11px] whitespace-nowrap">
                              {sys.withinCurrentFuel ? (
                                <span className="text-emerald-300">Ready</span>
                              ) : sys.withinMaxRange ? (
                                <span className="text-amber-300">Needs Fuel</span>
                              ) : (
                                <span className="text-slate-400">Out of Range</span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-slate-300 whitespace-nowrap">
                              {getFactionSpec(sys.faction).shortName}
                            </td>
                            <td
                              className={`px-3 py-2 font-mono-tech text-[11px] whitespace-nowrap ${securityTextClass(
                                sys.securityLevel
                              )}`}
                            >
                              {sys.securityLevel}
                            </td>
                            <td className="px-4 py-2 font-mono-tech text-[11px] text-slate-300 whitespace-nowrap">
                              {sys.economy} (TL {sys.techLevel})
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {/* E. DATABASE */}
            {activeSection === 'database' && (
              <div data-testid="nexus-view-database" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
                  <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Database Categories">
                    <button
                      type="button"
                      data-testid="nexus-db-tab-factions"
                      onClick={() => setDbSubTab('factions')}
                      className={`rounded px-3 py-1.5 border font-mono-tech text-xs uppercase tracking-wider cursor-pointer transition-colors ${
                        dbSubTab === 'factions'
                          ? 'hud-btn-active font-semibold'
                          : 'bg-[#0b1018] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      Factions ({database.summary.totalFactions})
                    </button>
                    <button
                      type="button"
                      data-testid="nexus-db-tab-systems"
                      onClick={() => setDbSubTab('systems')}
                      className={`rounded px-3 py-1.5 border font-mono-tech text-xs uppercase tracking-wider cursor-pointer transition-colors ${
                        dbSubTab === 'systems'
                          ? 'hud-btn-active font-semibold'
                          : 'bg-[#0b1018] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      Systems ({database.summary.totalSystems})
                    </button>
                    <button
                      type="button"
                      data-testid="nexus-db-tab-ships"
                      onClick={() => setDbSubTab('ships')}
                      className={`rounded px-3 py-1.5 border font-mono-tech text-xs uppercase tracking-wider cursor-pointer transition-colors ${
                        dbSubTab === 'ships'
                          ? 'hud-btn-active font-semibold'
                          : 'bg-[#0b1018] border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      Ship Classes ({database.summary.totalShipClasses})
                    </button>
                  </div>

                  <div className="font-mono-tech text-[11px] text-slate-400">
                    Surveyed: {database.summary.discoveredSystems}/{database.summary.totalSystems} ·
                    Markets Logged: {database.summary.loggedMarkets}/{database.summary.totalSystems}
                  </div>
                </div>

                {/* Faction Directory */}
                {dbSubTab === 'factions' && (
                  <div data-testid="nexus-db-factions" className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {database.factions.map((fac) => (
                      <article
                        key={fac.name}
                        className="rounded bg-[#0b1018] border border-slate-800 p-4 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <FactionEmblem faction={fac.name} size={22} framed />
                              <div className="min-w-0">
                                <h3
                                  className="text-sm font-bold tracking-wide truncate"
                                  style={{ color: fac.badgeColorCss }}
                                >
                                  {fac.name}
                                </h3>
                                <div className="font-mono-tech text-[10px] uppercase tracking-wider text-slate-400">
                                  {fac.controlledSystemCount} Controlled Systems
                                </div>
                              </div>
                            </div>
                            <span
                              className="font-mono-tech text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border shrink-0"
                              style={{
                                color: fac.badgeColorCss,
                                borderColor: fac.badgeBorderCss,
                                backgroundColor: fac.badgeBgCss,
                              }}
                            >
                              {fac.standing.title}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed mt-2.5">
                            {fac.lore}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-slate-800 flex items-center justify-between font-mono-tech text-[10px] uppercase text-slate-400">
                          <span>
                            Reputation: <strong className="text-slate-200">{fac.standing.reputation} RP</strong>
                          </span>
                          <span>
                            Port Discount:{' '}
                            <strong className="text-emerald-300">
                              {Math.round(fac.standing.discountRate * 100)}%
                            </strong>
                          </span>
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {/* 64-System Directory with Market & Anomaly Masking */}
                {dbSubTab === 'systems' && (
                  <div data-testid="nexus-db-systems" className="space-y-3">
                    {/* Search & Filters */}
                    <div className="flex flex-wrap items-center gap-2 bg-[#0b1018] border border-slate-800 rounded p-2.5">
                      <input
                        type="search"
                        data-testid="nexus-db-system-search"
                        value={sysSearch}
                        onChange={(e) => setSysSearch(e.currentTarget.value)}
                        placeholder="Filter systems by name, faction, or economy..."
                        className="flex-1 min-w-[200px] rounded bg-[#070a0f] border border-slate-700 px-3 py-1.5 font-mono-tech text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[var(--hud-border-strong)]"
                      />
                      <div className="flex items-center gap-1">
                        {(['all', 'visited', 'uncharted'] as const).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setSysIntelFilter(mode)}
                            className={`rounded px-2.5 py-1.5 border font-mono-tech text-[10px] uppercase cursor-pointer ${
                              sysIntelFilter === mode
                                ? 'hud-btn-active font-semibold'
                                : 'bg-[#070a0f] border-slate-800 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                      <select
                        aria-label="Filter by security classification"
                        value={sysSecurityFilter}
                        onChange={(e) =>
                          setSysSecurityFilter(e.currentTarget.value as 'all' | SecurityLevel)
                        }
                        className="rounded bg-[#070a0f] border border-slate-700 px-2.5 py-1.5 font-mono-tech text-[11px] text-slate-200 focus:outline-none focus:border-[var(--hud-border-strong)]"
                      >
                        <option value="all">All Security</option>
                        <option value="High Security">High Security</option>
                        <option value="Medium Security">Medium Security</option>
                        <option value="Low Security">Low Security</option>
                        <option value="Anarchy">Anarchy</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                      {/* System Directory List (all 64 public records) */}
                      <div className="xl:col-span-7 rounded bg-[#0b1018] border border-slate-800 overflow-hidden">
                        <div className="px-3 py-2 border-b border-slate-800 bg-[#070a0f] font-mono-tech text-[10px] uppercase tracking-wider text-slate-400 flex justify-between">
                          <span>Showing {filteredSystems.length} of {database.summary.totalSystems} Systems</span>
                          <span>Select entry for telemetry &amp; market log</span>
                        </div>
                        <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-800/80">
                          {filteredSystems.map((sys) => {
                            const selected = inspectedSystem?.id === sys.id;
                            return (
                              <button
                                key={sys.id}
                                type="button"
                                data-testid={`nexus-db-system-${sys.id}`}
                                onClick={() => setInspectedSystemId(sys.id)}
                                className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                  selected
                                    ? 'bg-[var(--hud-surface)]'
                                    : 'hover:bg-slate-900/60'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-semibold text-xs text-slate-100">
                                      {sys.name}
                                    </span>
                                    {sys.isCurrentSystem && (
                                      <span className="font-mono-tech text-[10px] uppercase text-cyan-300">
                                        [HERE]
                                      </span>
                                    )}
                                    <span
                                      className={`font-mono-tech text-[10px] uppercase ${
                                        sys.discovered ? 'text-emerald-300' : 'text-amber-300'
                                      }`}
                                    >
                                      {sys.discovered ? 'Surveyed' : 'Uncharted'}
                                    </span>
                                  </div>
                                  <div className="font-mono-tech text-[10px] text-slate-400 truncate mt-0.5">
                                    {getFactionSpec(sys.faction).shortName} · {sys.economy} · TL{' '}
                                    {sys.techLevel}
                                  </div>
                                </div>

                                <div className="text-right shrink-0 font-mono-tech">
                                  <div className={`text-[10px] ${securityTextClass(sys.securityLevel)}`}>
                                    {sys.securityLevel}
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    {sys.distanceFromCurrentLY.toFixed(1)} LY
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Inspected System Intel Panel (Masks Market & Anomaly until Visited) */}
                      {inspectedSystem && (
                        <section
                          data-testid="nexus-db-system-detail"
                          className="xl:col-span-5 rounded bg-[#0b1018] border border-slate-800 p-4 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-800">
                            <div>
                              <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--hud-accent-soft)]">
                                System Record #{inspectedSystem.index + 1} · ({inspectedSystem.x.toFixed(1)},{' '}
                                {inspectedSystem.y.toFixed(1)}) LY
                              </div>
                              <h3 className="text-base font-bold text-slate-50 mt-0.5">
                                {inspectedSystem.name}
                              </h3>
                            </div>
                            <span
                              className={`font-mono-tech text-[10px] uppercase px-2 py-0.5 rounded border ${
                                inspectedSystem.discovered
                                  ? 'border-emerald-500/45 text-emerald-300 bg-emerald-500/10'
                                  : 'border-amber-500/45 text-amber-300 bg-amber-500/10'
                              }`}
                            >
                              {inspectedSystem.discovered ? 'VISITED' : 'UNCHARTED'}
                            </span>
                          </div>

                          <div>
                            <TelemetryRow
                              label="Controlling Faction"
                              value={inspectedSystem.faction}
                            />
                            <TelemetryRow
                              label="Security"
                              value={inspectedSystem.securityLevel}
                              valueClass={securityTextClass(inspectedSystem.securityLevel)}
                            />
                            <TelemetryRow
                              label="Economy / Tech"
                              value={`${inspectedSystem.economy} · TL ${inspectedSystem.techLevel}`}
                            />
                            <TelemetryRow
                              label="Orbital Port"
                              value={inspectedSystem.stationArchetypeLabel}
                            />
                            {inspectedSystem.hasCustomsOutpost && (
                              <TelemetryRow
                                label="Outpost"
                                value="Customs Outpost · Pay warrants & clear heat"
                                valueClass="text-sky-300"
                              />
                            )}
                            {inspectedSystem.hasDiscoveredSmugglerHideout && (
                              <TelemetryRow
                                label="Hideout"
                                value="Smuggler's Hideout · Black market & heat clearance"
                                valueClass="text-rose-300"
                              />
                            )}
                            <TelemetryRow
                              label="Stellar Class"
                              value={inspectedSystem.stellarClassLabel ?? 'UNCHARTED — VISIT SYSTEM'}
                              valueClass={
                                inspectedSystem.stellarClassLabel ? 'text-cyan-300' : 'text-amber-300'
                              }
                            />
                            <TelemetryRow
                              label="Anomaly Scan"
                              value={inspectedSystem.anomalyStatusLabel}
                              valueClass={
                                inspectedSystem.anomalyMasked ? 'text-amber-300' : 'text-slate-100'
                              }
                            />
                          </div>

                          <div className="pt-2 border-t border-slate-800">
                            <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--hud-accent-soft)] mb-2">
                              Logged Commodity Market
                            </div>
                            {inspectedSystem.marketQuotes ? (
                              <div className="max-h-56 overflow-y-auto rounded bg-[#070a0f] border border-slate-800 divide-y divide-slate-800/80">
                                {inspectedSystem.marketQuotes.map((q) => (
                                  <div
                                    key={q.id}
                                    className="flex items-center justify-between gap-2 px-3 py-1.5 font-mono-tech text-[11px]"
                                  >
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <span className="text-slate-200 truncate">{q.name}</span>
                                      {q.legality === 'contraband' && (
                                        <span className="text-[9px] uppercase px-1 py-0.5 rounded-sm border border-rose-500/45 text-rose-300 bg-rose-500/10 shrink-0">
                                          BANNED
                                        </span>
                                      )}
                                    </div>
                                    <span className="text-slate-300 shrink-0 tabular-nums">
                                      <strong className="text-amber-300">
                                        {q.price.toFixed(1)} Cr
                                      </strong>{' '}
                                      · {q.stock}t
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div
                                data-testid="nexus-db-market-masked"
                                className="rounded bg-[#070a0f] border border-amber-500/35 px-3 py-3 font-mono-tech text-[11px] text-amber-300"
                              >
                                UNCHARTED — DOCK AT {inspectedSystem.name.toUpperCase()} ORBITAL TO LOG MARKET DATA
                              </div>
                            )}
                          </div>
                        </section>
                      )}
                    </div>
                  </div>
                )}

                {/* Ship Classifications */}
                {dbSubTab === 'ships' && (
                  <div data-testid="nexus-db-ships" className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {database.shipClasses.map((ship) => (
                      <article
                        key={ship.id}
                        className={`rounded bg-[#0b1018] border p-4 space-y-2.5 ${
                          ship.isCurrentShip
                            ? 'border-[var(--hud-border-strong)]'
                            : 'border-slate-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="rounded bg-[#070a0f] border border-slate-800 p-1.5 shrink-0">
                              <ShipWireframe shipId={ship.id} />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h3 className="text-sm font-bold text-slate-100">{ship.name}</h3>
                                {ship.isCurrentShip && (
                                  <span className="font-mono-tech text-[10px] uppercase text-emerald-300">
                                    [ACTIVE HULL]
                                  </span>
                                )}
                              </div>
                              <div className="font-mono-tech text-[11px] text-cyan-300">
                                {ship.role}
                              </div>
                            </div>
                          </div>
                          <div className="text-right font-mono-tech text-xs font-bold text-amber-300 shrink-0">
                            {ship.price.toFixed(0)} Cr
                          </div>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed">{ship.description}</p>

                        <div className="grid grid-cols-2 gap-x-4 pt-2 border-t border-slate-800 font-mono-tech text-[11px]">
                          <TelemetryRow label="Base Hull / Shd" value={`${ship.baseHull} / ${ship.baseShield}`} />
                          <TelemetryRow label="Base Cargo" value={`${ship.baseCargoCapacity} t`} />
                          <TelemetryRow label="Max Speed" value={`${ship.maxSpeedMps} m/s`} />
                          <TelemetryRow label="Jump Tank" value={`${ship.maxFuelLY.toFixed(1)} LY`} />
                          <TelemetryRow
                            label="Armament"
                            value={`${ship.cannonCount} Cannons · ${ship.laserDamageMultiplier.toFixed(2)}x`}
                          />
                          <TelemetryRow
                            label="Shipyard Req"
                            value={`TL ${ship.minTechLevel}+ · ${ship.allowedEconomiesLabel}`}
                          />
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}
          </main>
        </div>
      </div>
    </FadeOverlay>
  );
};
