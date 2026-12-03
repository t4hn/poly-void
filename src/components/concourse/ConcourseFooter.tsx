import React from 'react';

export interface ConcourseFooterProps {
  lastSavedAt: number | null;
  confirmReset: boolean;
  onSaveGame: () => void;
  onRequestReset: () => void;
  onConfirmReset: () => void;
  onCancelReset: () => void;
}

export const ConcourseFooter: React.FC<ConcourseFooterProps> = ({
  lastSavedAt,
  confirmReset,
  onSaveGame,
  onRequestReset,
  onConfirmReset,
  onCancelReset,
}) => {
  return (
    <div className="mt-4 pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
      <div className="font-mono-tech text-[11px] text-slate-400">
        {lastSavedAt
          ? `Auto-save active · Last saved ${new Date(lastSavedAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })}`
          : 'Auto-save ready'}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onSaveGame}
          className="rounded-md px-3 py-1.5 min-h-[34px] bg-[#090d16] border border-slate-600/60 hud-btn-ghost text-slate-300 font-mono-tech text-[11px] uppercase tracking-wider transition-colors cursor-pointer"
        >
          Save Game
        </button>
        {!confirmReset ? (
          <button
            type="button"
            onClick={onRequestReset}
            className="rounded-md px-3 py-1.5 min-h-[34px] bg-[#090d16] border border-slate-700 hover:border-rose-400/70 text-slate-400 hover:text-rose-200 font-mono-tech text-[11px] uppercase tracking-wider cursor-pointer"
          >
            Reset Game
          </button>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onConfirmReset}
              className="rounded-md px-3 py-1.5 min-h-[34px] bg-rose-500/25 border border-rose-400 text-rose-100 font-mono-tech text-[11px] uppercase tracking-wider cursor-pointer"
            >
              Confirm Reset
            </button>
            <button
              type="button"
              onClick={onCancelReset}
              className="rounded-md px-2.5 py-1.5 min-h-[34px] bg-[#090d16] border border-slate-600 text-slate-400 font-mono-tech text-[11px] uppercase cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
