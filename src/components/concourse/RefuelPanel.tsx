import React from 'react';
import type { RefuelRepairViewModel } from '../../game/concourseView';

export interface RefuelPanelProps {
  fuel: number;
  maxFuel: number;
  hasFuelScoop: boolean;
  factionShortName: string;
  view: RefuelRepairViewModel;
  onRefuel: () => void;
}

export const RefuelPanel: React.FC<RefuelPanelProps> = ({
  fuel,
  maxFuel,
  hasFuelScoop,
  factionShortName,
  view,
  onRefuel,
}) => {
  return (
    <div className="rounded-lg p-4 bg-[#090d16]/85 border border-slate-700/80 flex flex-col justify-between gap-4">
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="font-mono-tech text-xs uppercase tracking-[0.18em] text-amber-300">
            Hyperspace Fuel Tank
          </div>
          {view.discountPct > 0 && (
            <span
              data-testid="refuel-standing-discount"
              className="font-mono-tech text-[10px] uppercase tracking-wider text-emerald-300 font-semibold"
            >
              {view.discountPct}% {factionShortName} Discount
            </span>
          )}
        </div>
        <div className="flex justify-between font-mono-tech text-sm mb-1.5">
          <span className="text-slate-300">Current Reserve</span>
          <span className="text-amber-300 font-bold">
            {fuel.toFixed(1)} / {maxFuel.toFixed(1)} LY
          </span>
        </div>
        <div className="h-2.5 bg-slate-800 rounded-full overflow-hidden mb-3">
          <div className="h-full bg-amber-400 rounded-full" style={{ width: `${view.fuelPct}%` }} />
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          Station hydrogen fuel costs {view.effectiveFuelCostPerLy.toFixed(2)} Cr per Light-Year
          {view.discountPct > 0 ? ` (standard ${view.standardFuelCostPerLy.toFixed(1)} Cr)` : ''}.
          {hasFuelScoop
            ? ' Your installed Fuel Scoop can also skim free fuel near any star corona.'
            : ' Install a Fuel Scoop in the Shipyard to harvest fuel from stars.'}
        </p>
      </div>

      <button
        type="button"
        disabled={!view.canRefuel}
        onClick={onRefuel}
        className="w-full rounded-md py-2.5 px-4 min-h-[40px] bg-amber-500/22 border border-amber-400/60 text-amber-100 hover:bg-amber-500/35 font-mono-tech text-xs font-semibold uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
      >
        {view.missingFuel <= 0.05
          ? `Fuel Full (${maxFuel.toFixed(1)} LY)`
          : `Refuel Ship (+${view.missingFuel.toFixed(1)} LY · ${view.refuelFullCost.toFixed(1)} Cr)`}
      </button>
    </div>
  );
};
