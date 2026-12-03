import React from 'react';
import type { ContractsBoardViewModel } from '../../game/concourseView';
import { MAX_ACTIVE_CONTRACTS } from '../../game/contracts';

export interface ContractsPanelProps {
  systemId: string;
  systemName: string;
  factionName: string;
  factionShortName: string;
  factionBadgeColorCss: string;
  factionStandingTitle: string;
  contractBonusPct: number;
  completedContractsCount: number;
  view: ContractsBoardViewModel;
  onAcceptContract: (contractId: string) => void;
  onClaimContract: (contractId: string) => void;
  onAbandonContract: (contractId: string) => void;
}

export const ContractsPanel: React.FC<ContractsPanelProps> = ({
  systemId,
  systemName,
  factionName,
  factionShortName,
  factionBadgeColorCss,
  factionStandingTitle,
  contractBonusPct,
  completedContractsCount,
  view,
  onAcceptContract,
  onClaimContract,
  onAbandonContract,
}) => {
  return (
    <div data-testid="contracts-tab-panel" className="space-y-5">
      {/* Faction Standing Contract Perk Strip */}
      <div
        data-testid="contracts-standing-bonus"
        className="rounded-lg px-3.5 py-2 bg-[#090d16]/75 border border-slate-700/70 flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[11px]"
      >
        <span className="text-slate-300">
          <span style={{ color: factionBadgeColorCss }} className="font-semibold">
            {factionName}
          </span>
          {' · '}
          <span className="text-slate-200">{factionStandingTitle}</span>
        </span>
        <span className={contractBonusPct > 0 ? 'text-emerald-300 font-semibold' : 'text-slate-400'}>
          {contractBonusPct > 0
            ? `+${contractBonusPct}% Standing Contract Payout Bonus Active`
            : 'Tier 3 unlocks +10% payouts · Tier 4 unlocks +20%'}
        </span>
      </div>

      {/* Active Contracts */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <span className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--hud-accent-soft)]">
            Active Pilot Contracts ({view.activeCards.length} / {MAX_ACTIVE_CONTRACTS})
          </span>
          <span className="font-mono-tech text-[11px] text-slate-400">
            Completed: {completedContractsCount}
          </span>
        </div>

        {view.activeCards.length === 0 ? (
          <div className="rounded-lg p-4 bg-[#090d16]/75 border border-slate-700/70 font-mono-tech text-xs text-slate-400">
            No active contracts. Accept a charter, survey, bounty warrant, or asteroid assay from the bulletin board below.
          </div>
        ) : (
          <div className="space-y-2.5">
            {view.activeCards.map(({ contract: c, ready, holdQty, progressPct, payout }) => (
              <div
                key={c.id}
                data-active-contract={c.id}
                className={`rounded-lg p-3.5 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  ready
                    ? 'bg-emerald-500/12 border-emerald-400/60'
                    : 'bg-[#090d16]/85 border-slate-700/80'
                }`}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono-tech text-[10px] uppercase tracking-wider border ${
                        c.type === 'bounty'
                          ? 'bg-rose-500/18 border-rose-400/50 text-rose-200'
                          : c.type === 'mining'
                            ? 'bg-amber-500/18 border-amber-400/50 text-amber-200'
                            : c.type === 'survey'
                              ? 'bg-violet-500/18 border-violet-400/50 text-violet-200'
                              : 'hud-btn-active'
                      }`}
                    >
                      {c.type}
                    </span>
                    <span className="font-bold text-slate-100 text-sm">{c.title}</span>
                    {c.signatureTag && (
                      <span className="font-mono-tech text-[10px] text-slate-400">
                        · {c.signatureTag}
                      </span>
                    )}
                    {ready && (
                      <span className="rounded px-1.5 py-0.5 bg-emerald-400 text-slate-950 font-mono-tech text-[10px] font-bold uppercase">
                        Ready to Claim
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-400 leading-relaxed">{c.description}</p>

                  <div className="flex flex-wrap items-center gap-3 pt-1 font-mono-tech text-[11px] tabular-nums">
                    <span className="text-amber-300 font-semibold">
                      Payout: +{payout.totalPayout.toFixed(1)} Cr
                      {payout.bonusCredits > 0 && (
                        <span className="text-emerald-300 font-normal ml-1">
                          (+{payout.bonusCredits.toFixed(1)} Rank)
                        </span>
                      )}
                    </span>
                    <span className="text-slate-300">
                      {c.type === 'haulage'
                        ? `Cargo in Hold: ${holdQty}/${c.targetCount}t · Dest: ${c.targetSystemName}${
                            c.targetSystemId === systemId ? ' (Here)' : ''
                          }`
                        : c.type === 'bounty'
                          ? `Targets Destroyed: ${c.progress}/${c.targetCount} · System: ${c.targetSystemName}`
                          : c.type === 'survey'
                            ? c.progress >= c.targetCount
                              ? `Telemetry Logged in ${c.targetSystemName} · Docked Claim Ready`
                              : `Fly to ${c.targetSystemName} (${c.distanceLY.toFixed(1)} LY)`
                            : `Ore Canisters Scooped: ${c.progress}/${c.targetCount}`}
                    </span>
                  </div>

                  <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden max-w-xs mt-1">
                    <div
                      className={`h-full rounded-full ${
                        ready ? 'bg-emerald-400' : 'bg-[var(--hud-accent)]'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {ready && (
                    <button
                      type="button"
                      data-testid={`claim-contract-${c.id}`}
                      onClick={() => onClaimContract(c.id)}
                      className="rounded-md px-3.5 py-2 min-h-[38px] bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-mono-tech text-xs font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap"
                    >
                      {c.type === 'haulage'
                        ? `Deliver & Claim +${payout.totalPayout.toFixed(0)} Cr`
                        : `Claim +${payout.totalPayout.toFixed(0)} Cr`}
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid={`abandon-contract-${c.id}`}
                    onClick={() => onAbandonContract(c.id)}
                    className="rounded-md px-3 py-2 min-h-[38px] bg-[#090d16] border border-slate-700 hover:border-rose-400/70 text-slate-400 hover:text-rose-200 font-mono-tech text-[11px] uppercase tracking-wider cursor-pointer"
                  >
                    Abandon
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Station Bulletin Board */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <span className="font-mono-tech text-xs uppercase tracking-[0.18em] text-slate-400">
            {systemName} Station Bulletin Board · {factionShortName}
          </span>
          <span className="font-mono-tech text-[11px] text-slate-400">
            {view.availableCards.length} Posted
          </span>
        </div>

        {view.availableCards.length === 0 ? (
          <div className="rounded-lg p-4 bg-[#090d16]/75 border border-slate-700/70 font-mono-tech text-xs text-slate-400">
            All local contracts on this dock cycle have been claimed. Undock or visit another system for new postings.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {view.availableCards.map(({ contract: c, payout, atLimit }) => (
              <div
                key={c.id}
                data-available-contract={c.id}
                className="rounded-lg p-4 bg-[#090d16]/85 border border-slate-700/80 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono-tech text-[10px] uppercase tracking-wider border shrink-0 ${
                          c.type === 'bounty'
                            ? 'bg-rose-500/18 border-rose-400/50 text-rose-200'
                            : c.type === 'mining'
                              ? 'bg-amber-500/18 border-amber-400/50 text-amber-200'
                              : c.type === 'survey'
                                ? 'bg-violet-500/18 border-violet-400/50 text-violet-200'
                                : 'hud-btn-active'
                        }`}
                      >
                        {c.type === 'haulage'
                          ? 'Cargo Haulage'
                          : c.type === 'bounty'
                            ? 'Bounty Hunt'
                            : c.type === 'survey'
                              ? 'Telemetry Survey'
                              : 'Asteroid Assay'}
                      </span>
                      {c.signatureTag && (
                        <span
                          className="font-mono-tech text-[10px] truncate"
                          style={{ color: factionBadgeColorCss }}
                        >
                          {c.signatureTag}
                        </span>
                      )}
                    </div>
                    <span className="font-mono-tech text-xs font-bold text-amber-300 tabular-nums shrink-0">
                      +{payout.totalPayout.toFixed(1)} Cr
                      {payout.bonusCredits > 0 && (
                        <span className="text-emerald-300 text-[10px] font-normal ml-1">
                          (+{contractBonusPct}%)
                        </span>
                      )}
                    </span>
                  </div>

                  <h3 className="font-bold text-slate-100 text-sm">{c.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{c.description}</p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
                  <span className="font-mono-tech text-[11px] text-slate-300">
                    {c.distanceLY > 0
                      ? `Target: ${c.targetSystemName} (${c.distanceLY.toFixed(1)} LY)`
                      : `Local: ${c.targetSystemName}`}
                  </span>
                  <button
                    type="button"
                    disabled={atLimit}
                    data-testid={`accept-contract-${c.id}`}
                    onClick={() => onAcceptContract(c.id)}
                    className="rounded-md px-3.5 py-2 min-h-[36px] border hud-btn-primary font-mono-tech text-[11px] font-bold uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                  >
                    {atLimit ? 'Slots Full (3/3)' : 'Accept Contract'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
