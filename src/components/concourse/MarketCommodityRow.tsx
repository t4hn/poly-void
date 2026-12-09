import React from 'react';
import type { MarketRowViewModel } from '../../game/concourseView';

export interface MarketCommodityRowProps {
  row: MarketRowViewModel;
  onBuy: (commodityId: string, qty: number) => void;
  onBuyMax: (commodityId: string) => void;
  onSell: (commodityId: string, qty: number) => void;
}

export const MarketCommodityRow: React.FC<MarketCommodityRowProps> = ({
  row,
  onBuy,
  onBuyMax,
  onSell,
}) => {
  const {
    item,
    owned,
    avgCost,
    isBannedHere,
    inBlackMarketSection,
    badgeKind,
    badgeLabel,
    destBannedLabel,
    trendLabel,
    stockLabel,
    description,
    maxBuyable,
    canBuyOne,
    canSell,
  } = row;

  const badgeClass =
    badgeKind === 'black_market'
      ? 'rounded px-1.5 py-0.5 bg-rose-500/20 border border-rose-400/55 font-mono-tech text-[9px] font-bold uppercase tracking-wider text-rose-200 whitespace-nowrap'
      : badgeKind === 'contraband'
        ? 'rounded px-1.5 py-0.5 bg-rose-500/18 border border-rose-400/50 font-mono-tech text-[9px] font-bold uppercase tracking-wider text-rose-300 whitespace-nowrap'
        : 'rounded px-1.5 py-0.5 bg-emerald-500/12 border border-emerald-400/35 font-mono-tech text-[9px] font-semibold uppercase tracking-wider text-emerald-300 whitespace-nowrap';

  return (
    <div
      data-commodity={item.id}
      className={`grid grid-cols-12 items-center gap-2 px-3 py-2 text-sm ${
        inBlackMarketSection
          ? 'bg-rose-950/20'
          : isBannedHere
            ? 'bg-[#090d16]/55'
            : 'bg-[#090d16]/75'
      }`}
    >
      <div className="col-span-6 sm:col-span-5 min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`font-semibold ${
              isBannedHere && owned === 0 ? 'text-slate-400' : 'text-slate-100'
            }`}
          >
            {item.name}
          </span>
          <span data-testid={`legality-badge-${item.id}`} className={badgeClass}>
            {badgeLabel}
          </span>
          {destBannedLabel && (
            <span
              data-testid={`dest-banned-badge-${item.id}`}
              className="rounded px-1.5 py-0.5 bg-amber-500/20 border border-amber-400/60 font-mono-tech text-[9px] font-bold uppercase tracking-wider text-amber-200 whitespace-nowrap"
            >
              {destBannedLabel}
            </span>
          )}
          {item.specialtyNote && (
            <span className="rounded px-1.5 py-0.5 bg-violet-500/18 border border-violet-400/45 font-mono-tech text-[9px] font-semibold uppercase tracking-wider text-violet-200 whitespace-nowrap">
              {item.specialtyNote}
            </span>
          )}
        </div>
        <div className="font-mono-tech text-[10px] text-slate-400 mt-0.5 truncate tabular-nums">
          <span className="uppercase">{item.category}</span> · Stock {stockLabel}
          {description ? ` · ${description}` : ''}
        </div>
      </div>

      <div className="col-span-3 sm:col-span-2 text-right font-mono-tech tabular-nums">
        {typeof row.buyPrice === 'number' && typeof row.sellPrice === 'number' ? (
          <>
            <div className="text-rose-200 font-semibold text-xs">
              Buy {row.buyPrice.toFixed(1)} Cr
            </div>
            <div className="text-emerald-300 font-semibold text-[11px]">
              Sell {row.sellPrice.toFixed(1)} Cr
            </div>
          </>
        ) : (
          <>
            <div className="text-amber-300 font-semibold">{item.price.toFixed(1)} Cr</div>
            <div className="text-[10px] text-slate-400">{trendLabel}</div>
          </>
        )}
      </div>

      <div className="col-span-3 sm:col-span-2 text-right font-mono-tech text-xs text-slate-300 tabular-nums">
        <div>
          Hold: <span className="text-[var(--hud-accent-soft)] font-semibold">{owned}t</span>
        </div>
        {owned > 0 && typeof avgCost === 'number' && avgCost > 0 && (
          <div className="text-[10px] text-slate-400">Avg {avgCost.toFixed(1)}</div>
        )}
      </div>

      <div className="col-span-12 sm:col-span-3 flex items-center justify-end gap-1 whitespace-nowrap">
        {isBannedHere ? (
          <span className="font-mono-tech text-[10px] uppercase tracking-wider text-rose-300/90 px-2 py-1 border border-rose-500/35 rounded bg-rose-950/25 whitespace-nowrap">
            {owned > 0 ? 'Fence at Freeport' : 'Banned Locally'}
          </span>
        ) : (
          <>
            <button
              type="button"
              disabled={!canBuyOne}
              aria-label={`Buy 1 ${item.name}`}
              onClick={() => onBuy(item.id, 1)}
              className="rounded-md px-2 py-1.5 min-h-[34px] font-mono-tech text-[11px] whitespace-nowrap border hud-btn-active disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              +1
            </button>
            <button
              type="button"
              disabled={maxBuyable <= 0}
              aria-label={`Buy Max ${item.name}`}
              onClick={() => onBuyMax(item.id)}
              className="rounded-md px-2 py-1.5 min-h-[34px] font-mono-tech text-[11px] whitespace-nowrap bg-[#0b1220] border border-[var(--hud-border)] text-[var(--hud-accent-soft)] hud-btn-ghost disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              Max
            </button>
            <button
              type="button"
              disabled={!canSell}
              aria-label={`Sell 1 ${item.name}`}
              onClick={() => onSell(item.id, 1)}
              className="rounded-md px-2 py-1.5 min-h-[34px] font-mono-tech text-[11px] whitespace-nowrap bg-amber-500/20 border border-amber-400/50 text-amber-200 hover:bg-amber-500/35 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              -1
            </button>
            <button
              type="button"
              disabled={!canSell}
              aria-label={`Sell All ${item.name}`}
              onClick={() => onSell(item.id, owned)}
              className="rounded-md px-2 py-1.5 min-h-[34px] font-mono-tech text-[11px] whitespace-nowrap bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/35 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              Sell All
            </button>
          </>
        )}
      </div>
    </div>
  );
};
