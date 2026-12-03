import React from 'react';
import type { RefuelRepairViewModel } from '../../game/concourseView';

export interface RepairPanelProps {
  hull: number;
  maxHull: number;
  factionShortName: string;
  view: RefuelRepairViewModel;
  onRepairHull: () => void;
}

export const RepairPanel: React.FC<RepairPanelProps> = ({
  hull,
  maxHull,
  factionShortName,
  view,
  onRepairHull,
}) => {
  return (
    <div className="rounded-lg p-4 bg-[#090d16]/85 border border-slate-700/80 flex flex-col justify-between gap-4">
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="font-mono-tech text-xs uppercase tracking-[0.18em] text-emerald-300">
            Hull &amp; Armor Plating
          </div>
          {view.discountPct > 0 && (
            <span
              data-testid="repair-standing-discount"
              className="font-mono-tech text-[10px] uppercase tracking-wider text-emerald-300 font-semibold"
            >
              {view.discountPct}% {factionShortName} Discount
            </span>
          )}
        </div>
        <div className="flex justify-between font-mono-tech text-sm mb-1.5">
          <span className="text-slate-300">Hull Integrity</span>
          <span className="text-emerald-300 font-bold">
            {Math.round(hull)} / {maxHull}%
          </span>
        </div>
        <div className="h-2.5 bg-slate-800 rounded-full overflow-hidden mb-3">
          <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${view.hullPct}%` }} />
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          Orbital dockyard nano-welding repairs micro-fractures at{' '}
          {view.effectiveRepairCostPerPoint.toFixed(2)} Cr per integrity point
          {view.discountPct > 0
            ? ` (standard ${view.standardRepairCostPerPoint.toFixed(1)} Cr)`
            : ''}
          .
        </p>
      </div>

      <button
        type="button"
        disabled={!view.canRepair}
        onClick={onRepairHull}
        className="w-full rounded-md py-2.5 px-4 min-h-[40px] bg-emerald-500/22 border border-emerald-400/60 text-emerald-100 hover:bg-emerald-500/35 font-mono-tech text-xs font-semibold uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
      >
        {view.missingHull === 0
          ? `Hull at ${maxHull}%`
          : `Repair Hull (${view.repairFullCost.toFixed(1)} Cr)`}
      </button>
    </div>
  );
};
