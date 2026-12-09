import React from 'react';
import type { SecurityClearanceViewModel } from '../../game/concourseView';
import type { FactionName } from '../../game/types';

export interface SecurityPanelProps {
  view: SecurityClearanceViewModel;
  onClearBountyHeat?: () => void;
  standalone?: boolean;
  laundering?: boolean;
  factionName?: FactionName;
}

export const SecurityPanel: React.FC<SecurityPanelProps> = ({
  view,
  onClearBountyHeat,
  standalone = false,
  laundering = false,
  factionName,
}) => {
  if (laundering) {
    return (
      <div
        data-testid="hideout-security-panel"
        className="rounded-lg bg-[#0d0914]/90 border border-rose-500/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="font-mono-tech text-xs space-y-0.5">
          <div className="text-[10px] tracking-[0.18em] uppercase text-rose-300/90">
            Covert Transponder Scrubbing · {factionName ?? 'Local Sector'}
          </div>
          {view.heat <= 0 ? (
            <div className="text-emerald-300 font-semibold">
              CLEAN TRANSPONDER — No active bounty heat to launder.
            </div>
          ) : (
            <div className="text-rose-100">
              Heat <span className="font-bold text-rose-300">{view.heat}</span> ({view.label}) ·
              Scrub Fee <span className="text-amber-300 font-bold">{view.clearanceCost} Cr</span>{' '}
              <span className="text-slate-400 text-[11px]">
                (Clears bounty heat &amp; eases local patrol hostility)
              </span>
            </div>
          )}
        </div>
        {view.heat > 0 && onClearBountyHeat && (
          <button
            type="button"
            data-testid="clear-bounty-heat-btn"
            disabled={!view.canAfford}
            onClick={onClearBountyHeat}
            className="rounded-md px-3.5 py-2 bg-rose-500/25 hover:bg-rose-500/40 border border-rose-300/60 text-rose-100 font-mono-tech text-xs font-bold uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            {view.buttonLabel}
          </button>
        )}
      </div>
    );
  }

  if (standalone) {
    const savingsCr = Math.max(0, view.mainStationCost - view.clearanceCost);
    return (
      <div
        data-testid="customs-outpost-panel"
        className="rounded-lg bg-[#090d16]/85 border border-slate-700/80 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <div className="font-mono-tech text-[10px] tracking-[0.2em] uppercase text-sky-400">
              {factionName ? `${factionName} · Customs Authority` : 'Customs Authority'}
            </div>
            <h3 className="text-lg font-bold text-slate-100 mt-0.5">
              Warrant Settlement &amp; Clearance Desk
            </h3>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">
              Dedicated orbital customs checkpoint. Pilots may settle active patrol warrants here at
              reduced administrative fees without entering main station traffic.
            </p>
          </div>
          <div className="rounded-md px-3 py-2 bg-[#0b1220] border border-slate-700/80 font-mono-tech text-right">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Bounty Heat</div>
            <div
              className={`text-base font-bold ${
                view.heat > 0 ? 'text-rose-300' : 'text-emerald-300'
              }`}
            >
              {view.heat} · {view.label.toUpperCase()}
            </div>
          </div>
        </div>

        {view.heat <= 0 ? (
          <div
            data-testid="customs-clean-record"
            className="rounded-md px-4 py-3 bg-emerald-500/10 border border-emerald-500/35 font-mono-tech text-xs text-emerald-200"
          >
            CLEAN TRANSPONDER RECORD — No active warrants or bounty heat on file. You are cleared
            for launch.
          </div>
        ) : (
          <div
            data-testid="market-bounty-heat-bar"
            className="rounded-md p-4 bg-rose-500/10 border border-rose-400/45 flex flex-wrap items-center justify-between gap-4"
          >
            <div className="space-y-1 font-mono-tech text-xs">
              <div className="text-rose-200 font-bold uppercase">
                Active Warrant · Heat {view.heat} ({view.label})
              </div>
              <div className="text-slate-300">
                Outpost Settlement Fee:{' '}
                <span className="text-amber-300 font-bold">{view.clearanceCost} Cr</span>
                {savingsCr > 0 && (
                  <span className="text-emerald-300 ml-2">
                    (Saves {savingsCr} Cr vs main station {view.mainStationCost} Cr)
                  </span>
                )}
              </div>
              <div className="text-[11px] text-slate-400">
                Clears all active bounty heat and reduces local patrol hostility.
              </div>
            </div>
            {onClearBountyHeat && (
              <button
                type="button"
                data-testid="clear-bounty-heat-btn"
                disabled={!view.canAfford}
                onClick={onClearBountyHeat}
                className="rounded-md px-4 py-2 bg-rose-500/25 hover:bg-rose-500/40 border border-rose-300/60 text-rose-100 font-mono-tech text-xs font-bold uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                {view.buttonLabel}
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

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
