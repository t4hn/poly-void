import React from 'react';
import type {
  ConcourseCategoryFilter,
  MarketExchangeViewModel,
} from '../../game/concourseView';
import { MarketCommodityRow } from './MarketCommodityRow';

export interface MarketPanelProps {
  systemName: string;
  totalGoodsCount: number;
  isFreeport: boolean;
  destCheckSystemName?: string | null;
  cargoUsed: number;
  cargoCapacity: number;
  categoryFilter: ConcourseCategoryFilter;
  onSelectCategory: (category: ConcourseCategoryFilter) => void;
  view: MarketExchangeViewModel;
  securitySlot?: React.ReactNode;
  blackMarketSlot?: React.ReactNode;
  onBuy: (commodityId: string, qty: number) => void;
  onBuyMax: (commodityId: string) => void;
  onSell: (commodityId: string, qty: number) => void;
}

export const MarketPanel: React.FC<MarketPanelProps> = ({
  systemName,
  totalGoodsCount,
  isFreeport,
  destCheckSystemName = null,
  cargoUsed,
  cargoCapacity,
  categoryFilter,
  onSelectCategory,
  view,
  securitySlot = null,
  blackMarketSlot = null,
  onBuy,
  onBuyMax,
  onSell,
}) => {
  return (
    <div className="space-y-3">
      {/* Exchange Header + Bounty Heat Clearance Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono-tech text-xs uppercase tracking-[0.18em] text-slate-400">
            {systemName} Exchange ({totalGoodsCount} Goods)
          </span>
          {isFreeport && (
            <span
              data-testid="freeport-exchange-notice"
              className="rounded px-2 py-0.5 bg-rose-500/18 border border-rose-400/50 font-mono-tech text-[10px] font-bold uppercase tracking-wider text-rose-200"
            >
              Freeport Open Market · Black Market Active
            </span>
          )}
          {destCheckSystemName && (
            <span className="font-mono-tech text-[10px] text-slate-400">
              Dest Check:{' '}
              <span className="text-[var(--hud-accent-soft)] font-semibold">
                {destCheckSystemName}
              </span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono-tech text-[11px] tabular-nums">
          {securitySlot}
          <span className="text-slate-400">
            Hold:{' '}
            <span className="text-[var(--hud-accent-soft)] font-semibold">
              {cargoUsed}/{cargoCapacity}t
            </span>
          </span>
        </div>
      </div>

      {/* Single Unified Category Filter Row */}
      <div
        role="group"
        aria-label="Filter Commodities by Category"
        data-testid="market-category-filters"
        className="flex flex-wrap items-center gap-1.5"
      >
        {view.categoryCounts.map(({ category, count }) => {
          const active = categoryFilter === category;
          return (
            <button
              key={category}
              type="button"
              data-testid={`market-cat-${category}`}
              aria-pressed={active}
              onClick={() => onSelectCategory(category)}
              className={`rounded px-2.5 py-1 border font-mono-tech text-[11px] uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'hud-btn-active font-bold'
                  : category === 'Contraband'
                    ? 'bg-rose-950/25 border-rose-500/40 text-rose-200 hover:border-rose-400'
                    : 'bg-[#090d16]/75 border-slate-700/80 text-slate-400 hover:text-slate-200 hover:border-slate-500'
              }`}
            >
              {category} ({count})
            </button>
          );
        })}
      </div>

      {/* Standard Unified Market Table */}
      {view.standardRows.length > 0 && (
        <div
          data-testid="market-standard-list"
          className="rounded-lg overflow-hidden border border-slate-700/70 divide-y divide-slate-800/90"
        >
          {view.standardRows.map((row) => (
            <MarketCommodityRow
              key={row.item.id}
              row={row}
              onBuy={onBuy}
              onBuyMax={onBuyMax}
              onSell={onSell}
            />
          ))}
        </div>
      )}

      {/* Highlighted Freeport Black Market Section inside the unified market view */}
      {blackMarketSlot}
    </div>
  );
};
