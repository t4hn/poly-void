import React from 'react';
import type { SecurityClearanceViewModel, StatusPanelViewModel } from '../../game/concourseView';
import { formatCommanderCallsign } from '../../game/identity';
import type { ShipUpgrades } from '../../game/types';

export interface StatusPanelProps {
  captainName: string;
  customShipName: string;
  shipName: string;
  shipRole: string;
  cannonCount: number;
  maxFuel: number;
  systemName: string;
  economy: string;
  cargoUsed: number;
  cargoCapacity: number;
  cargoTier: number;
  maxHull: number;
  upgrades: ShipUpgrades;
  heatStatus: SecurityClearanceViewModel;
  view: StatusPanelViewModel;
}

export const StatusPanel: React.FC<StatusPanelProps> = ({
  captainName,
  customShipName,
  shipName,
  shipRole,
  cannonCount,
  maxFuel,
  systemName,
  economy,
  cargoUsed,
  cargoCapacity,
  cargoTier,
  maxHull,
  upgrades,
  heatStatus,
  view,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="rounded-lg p-4 bg-[#090d16]/85 border border-slate-700/80">
        <div className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--hud-accent-soft)] mb-3">
          Ship Specifications &amp; Modules
        </div>
        <div className="space-y-2 font-mono-tech text-xs tabular-nums">
          <div className="flex justify-between">
            <span className="text-slate-400">Commander</span>
            <span data-testid="status-captain-name" className="text-slate-100 font-semibold">
              {formatCommanderCallsign(captainName)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Ship Name</span>
            <span
              data-testid="status-ship-custom-name"
              className="text-[var(--hud-accent-soft)] font-semibold"
            >
              {customShipName}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Vessel Class</span>
            <span data-testid="status-ship-class" className="text-slate-100 font-semibold">
              {shipName} · {shipRole}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Hyperspace Drive</span>
            <span className="text-emerald-300 font-semibold">{maxFuel.toFixed(1)} LY Max Jump</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Current System</span>
            <span className="text-slate-100 font-semibold">
              {systemName} ({economy})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Cargo Capacity</span>
            <span className="text-[var(--hud-accent-soft)] font-semibold">
              {cargoUsed} / {cargoCapacity} t (Tier {cargoTier})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Primary Armament</span>
            <span className="text-amber-300 font-semibold">
              {cannonCount}× {upgrades.pulseLaserMk2 ? 'Pulse Laser Mk II' : 'Pulse Laser Mk I'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Shield &amp; Hull Rating</span>
            <span className="text-emerald-300 font-semibold">
              {maxHull}% ({upgrades.shieldBooster ? 'Boosted +50%' : 'Standard'})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">System Security</span>
            <span
              className={`font-semibold ${
                view.systemSecurity === 'High Security'
                  ? 'text-emerald-300'
                  : view.systemSecurity === 'Medium Security'
                    ? 'text-amber-300'
                    : view.systemSecurity === 'Low Security'
                      ? 'text-orange-400'
                      : 'text-rose-300'
              }`}
            >
              {view.systemSecurity}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Fuel Scoop</span>
            <span
              className={
                upgrades.fuelScoop ? 'text-emerald-300 font-semibold' : 'text-slate-500'
              }
            >
              {upgrades.fuelScoop ? 'Installed' : 'Not Installed'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Customs Heat</span>
            <span
              className={
                heatStatus.heat > 0 ? 'text-rose-300 font-semibold' : 'text-emerald-300 font-semibold'
              }
            >
              {heatStatus.heat}/100 ({heatStatus.label})
            </span>
          </div>
        </div>

        {/* Pilot Combat Rank & Bounty Record */}
        <div
          data-testid="status-combat-rank"
          className="mt-4 pt-3.5 border-t border-slate-800 space-y-2 font-mono-tech text-xs"
        >
          <div className="font-mono-tech text-xs uppercase tracking-[0.18em] text-rose-300">
            Pilot Combat Rating
          </div>
          <div className="flex justify-between items-baseline">
            <span className="text-slate-400">Current Rank</span>
            <span className="text-amber-300 font-bold uppercase">{view.rankProgress.rank}</span>
          </div>
          <div className="flex justify-between items-baseline">
            <span className="text-slate-400">Confirmed Kills</span>
            <span className="text-slate-100 font-semibold">{view.rankProgress.kills}</span>
          </div>
          <div>
            <div className="flex justify-between text-[10px] text-slate-400 mb-1">
              <span>
                {view.rankProgress.nextRank
                  ? `Next: ${view.rankProgress.nextRank} (${view.rankProgress.nextThreshold} kills)`
                  : 'Maximum Elite Rating Achieved'}
              </span>
              <span>{view.rankProgress.progressPct}%</span>
            </div>
            <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-400 rounded-full"
                style={{ width: `${view.rankProgress.progressPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="rounded-lg p-4 bg-[#090d16]/85 border border-slate-700/80">
          <div className="font-mono-tech text-xs uppercase tracking-[0.18em] text-amber-300 mb-3">
            Cargo Hold Manifest ({cargoUsed} / {cargoCapacity}t)
          </div>
          {cargoUsed === 0 ? (
            <p className="font-mono-tech text-xs text-slate-400">
              Cargo hold is currently empty. Purchase low-priced exports in the Commodity Market.
            </p>
          ) : (
            <div className="divide-y divide-slate-800 font-mono-tech text-xs">
              {view.cargoManifestRows.map((entry) => (
                <div key={entry.id} className="py-1.5 flex justify-between">
                  <span className="text-slate-200">{entry.name}</span>
                  <span className="text-[var(--hud-accent-soft)]">
                    {entry.quantity}t {entry.avgCost ? `(paid ${entry.avgCost.toFixed(1)} Cr/t)` : ''}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          data-testid="status-faction-standings"
          className="rounded-lg p-4 bg-[#090d16]/85 border border-slate-700/80"
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--hud-accent-soft)]">
              Galactic Factions &amp; Standing
            </span>
            <span className="font-mono-tech text-[10px] text-slate-400">
              Contracts &amp; Patrols Raise Rank
            </span>
          </div>
          <div className="space-y-2.5">
            {view.factionRows.map((row) => (
              <div
                key={row.factionName}
                data-faction-row={row.factionName}
                className={`rounded px-2.5 py-2 border font-mono-tech text-[11px] ${
                  row.isLocal
                    ? 'bg-[#0d172c] border-slate-600/80'
                    : 'bg-[#060a14]/70 border-slate-800/80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold truncate" style={{ color: row.badgeColorCss }}>
                    {row.factionName}
                    {row.isLocal ? ' · Here' : ''}
                  </span>
                  <span className="text-slate-200 font-semibold shrink-0">{row.title}</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 mt-1 tabular-nums">
                  <span>
                    {row.nextThreshold !== null
                      ? `Rep ${row.reputation}/${row.nextThreshold}`
                      : `Max Rep ${row.reputation}`}
                  </span>
                  <span className={row.hasDiscount ? 'text-emerald-300' : 'text-slate-400'}>
                    {row.discountLabel}
                  </span>
                </div>
                <div className="h-1 bg-slate-800 rounded-full overflow-hidden mt-1">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${row.progressPct}%`,
                      backgroundColor: row.badgeColorCss,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
