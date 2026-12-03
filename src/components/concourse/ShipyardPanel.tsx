import React from 'react';
import type { ShipyardCardViewModel } from '../../game/concourseView';
import type { ShipClassId } from '../../game/types';
import { ShipSilhouette } from './ShipSilhouette';

export interface ShipyardPanelProps {
  currentShipName: string;
  currentShipTradeInValue: number;
  shipyardRebatePct: number;
  factionShortName: string;
  credits: number;
  techLevel: number;
  cards: ShipyardCardViewModel[];
  onPurchaseShip: (shipId: ShipClassId) => void;
}

export const ShipyardPanel: React.FC<ShipyardPanelProps> = ({
  currentShipName,
  currentShipTradeInValue,
  shipyardRebatePct,
  factionShortName,
  credits,
  techLevel,
  cards,
  onPurchaseShip,
}) => {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <div className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--hud-accent-soft)]">
            Starship Dealership — Commission New Hull
          </div>
          <div className="font-mono-tech text-[11px] text-slate-400 mt-0.5">
            Installed modules transfer automatically · Current {currentShipName} trades in for{' '}
            <span className="text-emerald-300 font-semibold">
              {currentShipTradeInValue.toFixed(1)} Cr (75%)
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 font-mono-tech text-[11px] tabular-nums">
          {shipyardRebatePct > 0 && (
            <span
              data-testid="shipyard-standing-rebate"
              className="text-emerald-300 font-semibold"
            >
              {shipyardRebatePct}% {factionShortName} Rebate Active
            </span>
          )}
          <span className="text-amber-300">
            Balance: {credits.toFixed(1)} Cr · Yard TL {techLevel}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {cards.map(
          ({
            ship,
            isOwned,
            availability,
            quote,
            targetCapacities,
            cargoExceedsHold,
            cargoExcessTons,
            canAfford,
            canCommission,
            economyShortList,
          }) => (
            <div
              key={ship.id}
              data-ship-card={ship.id}
              className={`rounded-lg p-4 border flex flex-col justify-between gap-3 ${
                isOwned
                  ? 'bg-emerald-500/10 border-emerald-400/60'
                  : availability.available
                    ? 'bg-[#090d16]/85 border-slate-700/80'
                    : 'bg-[#070b14]/70 border-slate-800/80 opacity-80'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-slate-100 text-base truncate">{ship.name}</h3>
                      {isOwned && (
                        <span className="font-mono-tech text-[10px] font-bold uppercase tracking-wider text-emerald-300 whitespace-nowrap">
                          Active Hull
                        </span>
                      )}
                    </div>
                    <div className="font-mono-tech text-[11px] text-[var(--hud-accent-soft)] mt-0.5">
                      {ship.role}
                    </div>
                  </div>
                  <ShipSilhouette shipId={ship.id} active={isOwned} />
                </div>

                <p className="text-xs text-slate-400 leading-relaxed">{ship.description}</p>

                {/* Tabular Spec Grid */}
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 pt-2 border-t border-slate-800 font-mono-tech text-[11px] tabular-nums">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Cargo</span>
                    <span className="text-slate-100 font-semibold">
                      {ship.baseCargoCapacity}t ({targetCapacities.cargoCapacity}t fit)
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Jump Range</span>
                    <span className="text-emerald-300 font-semibold">
                      {ship.maxFuelLY.toFixed(1)} LY
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Hull / Shield</span>
                    <span className="text-sky-300 font-semibold">
                      {ship.baseHull} / {ship.baseShield}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-400">Speed / Guns</span>
                    <span className="text-amber-300 font-semibold">
                      {ship.maxSpeedMps} m/s · {ship.cannonOffsets.length}×{ship.laserDamageMultiplier.toFixed(2)}x
                    </span>
                  </div>
                </div>

                {/* Availability & Trade-In Pricing */}
                <div className="pt-2 border-t border-slate-800/80 space-y-1 font-mono-tech text-[11px] tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">
                      Yard Req: TL {ship.minTechLevel}+ · {economyShortList}
                    </span>
                    <span
                      className={
                        availability.available ? 'text-emerald-300 font-semibold' : 'text-amber-300'
                      }
                    >
                      {availability.available ? 'In Stock Here' : 'Not Sold Here'}
                    </span>
                  </div>

                  {!isOwned && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-400">
                        {quote.rebateSaved > 0
                          ? `Hull ${quote.effectivePrice.toFixed(0)} Cr (${shipyardRebatePct}% off) · Trade-in -${quote.tradeInCredit.toFixed(1)} Cr`
                          : `List ${ship.price.toFixed(0)} Cr · Trade-in -${quote.tradeInCredit.toFixed(1)} Cr`}
                      </span>
                      <span
                        className={`font-bold ${
                          quote.netCost <= 0
                            ? 'text-emerald-300'
                            : canAfford
                              ? 'text-amber-300'
                              : 'text-rose-300'
                        }`}
                      >
                        {quote.netCost <= 0
                          ? `+${Math.abs(quote.netCost).toFixed(1)} Cr Refund`
                          : `Net ${quote.netCost.toFixed(1)} Cr`}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                data-testid={`buy-ship-${ship.id}`}
                disabled={!canCommission}
                onClick={() => onPurchaseShip(ship.id)}
                className={`w-full rounded-md py-2.5 px-3 min-h-[38px] border font-mono-tech text-xs uppercase tracking-wider transition-colors whitespace-nowrap ${
                  isOwned
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 cursor-default'
                    : canCommission
                      ? 'hud-btn-primary font-bold cursor-pointer'
                      : 'bg-[#090d16] border-slate-700 text-slate-400 opacity-60 cursor-not-allowed'
                }`}
              >
                {isOwned
                  ? `Currently Piloting ${ship.name}`
                  : !availability.available
                    ? availability.reason ?? 'Unavailable At This Station'
                    : cargoExceedsHold
                      ? `Sell ${cargoExcessTons}t Cargo To Downsize`
                      : !canAfford
                        ? `Need ${(quote.netCost - credits).toFixed(1)} Cr More`
                        : quote.netCost <= 0
                          ? `Commission ${ship.name} (+${Math.abs(quote.netCost).toFixed(1)} Cr)`
                          : `Commission ${ship.name} (${quote.netCost.toFixed(1)} Cr)`}
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
};
