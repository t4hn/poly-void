import React from 'react';
import type { MarketRowViewModel } from '../../game/concourseView';
import { MarketCommodityRow } from './MarketCommodityRow';

export interface BlackMarketPanelProps {
  rows: MarketRowViewModel[];
  onBuy: (commodityId: string, qty: number) => void;
  onBuyMax: (commodityId: string) => void;
  onSell: (commodityId: string, qty: number) => void;
  title?: string;
  subtitle?: string;
  testId?: string;
  emptyMessage?: string;
}

export const BlackMarketPanel: React.FC<BlackMarketPanelProps> = ({
  rows,
  onBuy,
  onBuyMax,
  onSell,
  title = 'Freeport Black Market Exchange',
  subtitle = 'No dock penalties · Patrols still scan in flight',
  testId = 'market-freeport-black-market',
  emptyMessage,
}) => {
  if (rows.length === 0 && !emptyMessage) {
    return null;
  }

  return (
    <div
      data-testid={testId}
      className="rounded-lg overflow-hidden border border-rose-400/55 bg-rose-950/12"
    >
      <div className="px-3 py-2 bg-rose-950/45 border-b border-rose-400/35 flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[11px]">
        <span className="font-bold uppercase tracking-[0.16em] text-rose-200">{title}</span>
        <span className="text-rose-200/80 text-[10px]">{subtitle}</span>
      </div>
      {rows.length === 0 ? (
        <div className="px-4 py-6 font-mono-tech text-xs text-slate-400 text-center">
          {emptyMessage}
        </div>
      ) : (
        <div className="divide-y divide-rose-500/20">
          {rows.map((row) => (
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
    </div>
  );
};
