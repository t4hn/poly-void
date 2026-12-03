import React from 'react';
import type { OutfittingViewModel } from '../../game/concourseView';
import { CARGO_UPGRADE_INCREMENT, CARGO_UPGRADE_MAX_TIER } from '../../game/trading';
import type { ShipUpgrades } from '../../game/types';

export interface OutfittingPanelProps {
  cargoCapacity: number;
  upgrades: ShipUpgrades;
  shipyardRebatePct: number;
  showTopDivider: boolean;
  view: OutfittingViewModel;
  onUpgradeCargo: () => void;
  onUpgradePulseLaser: () => void;
  onUpgradeShieldBooster: () => void;
  onUpgradeFuelScoop: () => void;
}

export const OutfittingPanel: React.FC<OutfittingPanelProps> = ({
  cargoCapacity,
  upgrades,
  shipyardRebatePct,
  showTopDivider,
  view,
  onUpgradeCargo,
  onUpgradePulseLaser,
  onUpgradeShieldBooster,
  onUpgradeFuelScoop,
}) => {
  return (
    <div>
      <div
        className={`flex flex-wrap items-center justify-between gap-2 mb-3 ${
          showTopDivider ? 'pt-2 border-t border-slate-800' : ''
        }`}
      >
        <span className="font-mono-tech text-xs uppercase tracking-[0.18em] text-slate-400">
          Orbital Outfitting &amp; Permanent Ship Modules (Auto-Transfer Across Hulls)
        </span>
        {shipyardRebatePct > 0 && (
          <span className="font-mono-tech text-[11px] text-emerald-300 font-semibold">
            {shipyardRebatePct}% Standing Rebate Applied
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {/* 1. Cargo Bay Extension */}
        <div className="rounded-lg p-4 bg-[#090d16]/85 border border-slate-700/80 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-slate-100">Cargo Bay Extension</h3>
              <span className="font-mono-tech text-[10px] uppercase text-[var(--hud-accent-soft)]">
                Tier {view.cargoTier} / {CARGO_UPGRADE_MAX_TIER}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              Expands internal cargo racks by +{CARGO_UPGRADE_INCREMENT} Tons per tier. Current
              capacity: <span className="text-slate-200">{cargoCapacity}t</span>.
            </p>
          </div>
          <button
            type="button"
            disabled={view.cargoMaxed || !view.canAffordCargo}
            onClick={onUpgradeCargo}
            className="w-full rounded-md py-2.5 px-3 min-h-[38px] border hud-btn-active font-mono-tech text-xs uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap"
          >
            {view.cargoMaxed
              ? `Max Tier Installed (${view.maxCargoWithUpgrades}t)`
              : `Install +${CARGO_UPGRADE_INCREMENT}t Rack (${view.nextCargoCost.toFixed(1)} Cr)`}
          </button>
        </div>

        {/* 2. Pulse Laser Mk II */}
        <div className="rounded-lg p-4 bg-[#090d16]/85 border border-slate-700/80 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-slate-100">Pulse Laser Mk II</h3>
              <span
                className={`font-mono-tech text-[10px] uppercase ${
                  upgrades.pulseLaserMk2 ? 'text-emerald-300 font-semibold' : 'text-slate-400'
                }`}
              >
                {upgrades.pulseLaserMk2 ? 'Installed' : 'Available'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              High-velocity amber pulse emitter array delivering 2x hull fracture damage and 70%
              faster cyclic fire rate with lower thermal buildup.
            </p>
          </div>
          <button
            type="button"
            disabled={upgrades.pulseLaserMk2 || !view.canAffordPulseLaser}
            onClick={onUpgradePulseLaser}
            className="w-full rounded-md py-2.5 px-3 min-h-[38px] bg-amber-500/20 border border-amber-400/55 text-amber-100 hover:bg-amber-500/35 font-mono-tech text-xs uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            {upgrades.pulseLaserMk2
              ? 'Pulse Laser Mk II Active'
              : `Install Pulse Laser Mk II (${view.effectivePulseLaserCost.toFixed(1)} Cr)`}
          </button>
        </div>

        {/* 3. Shield Booster */}
        <div className="rounded-lg p-4 bg-[#090d16]/85 border border-slate-700/80 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-slate-100">Shield Booster</h3>
              <span
                className={`font-mono-tech text-[10px] uppercase ${
                  upgrades.shieldBooster ? 'text-emerald-300 font-semibold' : 'text-slate-400'
                }`}
              >
                {upgrades.shieldBooster ? 'Installed' : 'Available'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              Reinforces capacitor cells and hull plating, raising maximum shield and hull integrity
              by +50% (to {view.boostedHullTarget}%) with boosted regeneration.
            </p>
          </div>
          <button
            type="button"
            disabled={upgrades.shieldBooster || !view.canAffordShieldBooster}
            onClick={onUpgradeShieldBooster}
            className="w-full rounded-md py-2.5 px-3 min-h-[38px] bg-emerald-500/20 border border-emerald-400/55 text-emerald-100 hover:bg-emerald-500/35 font-mono-tech text-xs uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            {upgrades.shieldBooster
              ? `Shield Booster Active (${view.boostedHullTarget}%)`
              : `Install Shield Booster (${view.effectiveShieldBoosterCost.toFixed(1)} Cr)`}
          </button>
        </div>

        {/* 4. Fuel Scoop */}
        <div className="rounded-lg p-4 bg-[#090d16]/85 border border-slate-700/80 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-slate-100">Fuel Scoop</h3>
              <span
                className={`font-mono-tech text-[10px] uppercase ${
                  upgrades.fuelScoop ? 'text-emerald-300 font-semibold' : 'text-slate-400'
                }`}
              >
                {upgrades.fuelScoop ? 'Installed' : 'Available'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              Magnetic plasma intake allowing free hyperspace fuel harvesting when skimming close
              to any star&apos;s corona in space.
            </p>
          </div>
          <button
            type="button"
            disabled={upgrades.fuelScoop || !view.canAffordFuelScoop}
            onClick={onUpgradeFuelScoop}
            className="w-full rounded-md py-2.5 px-3 min-h-[38px] border hud-btn-active font-mono-tech text-xs uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap"
          >
            {upgrades.fuelScoop
              ? 'Solar Fuel Scoop Active'
              : `Install Fuel Scoop (${view.effectiveFuelScoopCost.toFixed(1)} Cr)`}
          </button>
        </div>
      </div>
    </div>
  );
};
