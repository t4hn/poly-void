import React from 'react';
import type { SecurityClearanceViewModel } from '../../game/concourseView';

export interface SecurityPanelProps {
  view: SecurityClearanceViewModel;
  onClearBountyHeat?: () => void;
}

export const SecurityPanel: React.FC<SecurityPanelProps> = ({ view, onClearBountyHeat }) => {
  if (view.heat <= 0 || !onClearBountyHeat) {
    return null;
  }

  return (
    <div
      data-testid="market-bounty-heat-bar"
      className="flex items-center gap-2 rounded px-2.5 py-1 bg-rose-500/14 border border-rose-400/50"
    >
      <span className="text-rose-200 font-bold uppercase">
        Heat {view.heat} · {view.label}
      </span>
      <button
        type="button"
        data-testid="clear-bounty-heat-btn"
        disabled={!view.canAfford}
        onClick={onClearBountyHeat}
        className="rounded px-2 py-0.5 bg-rose-500/25 hover:bg-rose-500/40 border border-rose-300/60 text-rose-100 text-[10px] font-bold uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
      >
        {view.buttonLabel}
      </button>
    </div>
  );
};
