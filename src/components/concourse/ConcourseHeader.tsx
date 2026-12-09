import React from 'react';
import { formatCommanderCallsign } from '../../game/identity';
import {
  DEFAULT_STATION_STRUCTURE_ID,
  getStationStructureSpec,
  isSecondaryStationStructure,
} from '../../game/stationServices';
import type { FactionName, SecurityLevel, StationStructureId } from '../../game/types';
import type { SaleToast } from '../TradingModal';

export interface ConcourseHeaderProps {
  saleToast?: SaleToast | null;
  structureId?: StationStructureId;
  systemName: string;
  stationArchetypeLabel: string;
  captainName: string;
  customShipName: string;
  shipName: string;
  factionName: FactionName;
  factionBadgeColorCss: string;
  factionBadgeBorderCss: string;
  factionBadgeBgCss: string;
  economy: string;
  techLevel: number;
  systemSecurity: SecurityLevel;
  factionStandingTitle: string;
  credits: number;
  onOpenNexus?: () => void;
  onUndock: () => void;
}

export const ConcourseHeader: React.FC<ConcourseHeaderProps> = ({
  saleToast = null,
  structureId = DEFAULT_STATION_STRUCTURE_ID,
  systemName,
  stationArchetypeLabel,
  captainName,
  customShipName,
  shipName,
  factionName,
  factionBadgeColorCss,
  factionBadgeBorderCss,
  factionBadgeBgCss,
  economy,
  techLevel,
  systemSecurity,
  factionStandingTitle,
  credits,
  onOpenNexus,
  onUndock,
}) => {
  const structureSpec = getStationStructureSpec(structureId);
  const isSecondary = isSecondaryStationStructure(structureId);
  return (
    <>
      {saleToast && (
        <div
          data-testid="sale-profit-toast"
          className={`mb-3 rounded-lg px-4 py-2.5 border flex flex-wrap items-center justify-between gap-2 font-mono-tech text-xs ${
            saleToast.netProfit > 0
              ? 'bg-emerald-500/18 border-emerald-400/70 text-emerald-100'
              : 'hud-btn-active'
          }`}
        >
          <div className="flex items-center gap-2">
            <span className="rounded-sm px-1.5 py-0.5 bg-emerald-400 text-slate-950 font-bold text-[10px] uppercase tracking-wider">
              CASH-OUT
            </span>
            <span className="font-semibold">
              Sold {saleToast.quantity}t {saleToast.commodityName} for +{saleToast.revenue.toFixed(1)} Cr
            </span>
          </div>
          <div
            className={`font-bold ${
              saleToast.netProfit > 0
                ? 'text-emerald-300'
                : saleToast.netProfit < 0
                  ? 'text-rose-300'
                  : 'text-slate-300'
            }`}
          >
            {saleToast.netProfit > 0
              ? `+${saleToast.netProfit.toFixed(1)} Cr Net Profit`
              : saleToast.netProfit < 0
                ? `${saleToast.netProfit.toFixed(1)} Cr Net Loss`
                : 'Salvage / Break-Even'}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3.5 border-b border-slate-700/70">
      <div>
        <div className="font-mono-tech text-[11px] tracking-[0.18em] uppercase text-[var(--hud-accent)]">
          {isSecondary
            ? `Docked · ${systemName} · ${structureSpec.label}`
            : `Docked · ${systemName} Orbital · ${stationArchetypeLabel}`}
        </div>
        <div
          data-testid="concourse-identity"
          className="font-mono-tech text-[11px] tracking-[0.12em] uppercase text-slate-300 mt-0.5"
        >
          {formatCommanderCallsign(captainName)} ·{' '}
          <span className="text-[var(--hud-accent-soft)] font-semibold">{customShipName}</span>{' '}
          <span className="text-slate-400">({shipName})</span>
        </div>
        <div className="flex flex-wrap items-center gap-3 mt-1">
          <h2 className="text-xl md:text-2xl font-bold tracking-wide text-slate-50">
            {structureSpec.headerLabel ?? (isSecondary ? structureSpec.label : 'Station Concourse')}
          </h2>
          <span
            data-testid="concourse-faction-badge"
            className="rounded px-2.5 py-0.5 border font-mono-tech text-[11px] uppercase tracking-wider font-semibold"
            style={{
              color: factionBadgeColorCss,
              borderColor: factionBadgeBorderCss,
              backgroundColor: factionBadgeBgCss,
            }}
          >
            {factionName}
          </span>
          <span className="font-mono-tech text-[11px] uppercase tracking-wider text-slate-300">
            <span className="text-amber-200">{economy}</span> · TL {techLevel} ·{' '}
            <span
              className={
                systemSecurity === 'High Security'
                  ? 'text-emerald-300'
                  : systemSecurity === 'Medium Security'
                    ? 'text-sky-300'
                    : systemSecurity === 'Low Security'
                      ? 'text-orange-400'
                      : 'text-rose-300'
              }
            >
              {systemSecurity}
            </span>
            {' · '}
            <span style={{ color: factionBadgeColorCss }}>{factionStandingTitle}</span>
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3 sm:gap-4">
        <div className="text-right">
          <div className="font-mono-tech text-[10px] uppercase tracking-widest text-slate-400">
            Credits
          </div>
          <div
            data-testid="concourse-credits"
            className="font-mono-tech text-lg font-bold text-amber-300"
          >
            {credits.toFixed(1)} Cr
          </div>
        </div>
        {onOpenNexus && (
          <button
            type="button"
            data-testid="concourse-nexus-btn"
            onClick={onOpenNexus}
            className="rounded-md px-3.5 py-2.5 bg-[#090d16] border border-[var(--hud-border-strong)] hud-btn-ghost font-mono-tech text-xs font-semibold uppercase tracking-[0.14em] text-[var(--hud-accent-soft)] cursor-pointer whitespace-nowrap min-h-[40px] transition-colors"
          >
            NEXUS [TAB]
          </button>
        )}
        <button
          type="button"
          onClick={onUndock}
          className="rounded-md px-5 py-2.5 border hud-btn-primary font-mono-tech text-xs font-bold uppercase tracking-[0.16em] cursor-pointer whitespace-nowrap min-h-[40px] transition-colors"
        >
          Launch Ship
        </button>
      </div>
      </div>
    </>
  );
};
