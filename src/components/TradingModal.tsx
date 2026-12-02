import React, { useState } from 'react';
import { deriveSystemSecurityLevel, getCombatRankProgress } from '../game/combat';
import {
  MAX_ACTIVE_CONTRACTS,
  canClaimContractAtStation,
  computeEffectiveContractPayout,
  getActiveContracts,
  getAvailableContracts,
} from '../game/contracts';
import {
  CANONICAL_FACTIONS,
  getFactionSpec,
  getFactionStanding,
  getStationArchetypeLabel,
} from '../game/factions';
import {
  formatCommanderCallsign,
  sanitizeCaptainName,
  sanitizeShipCustomName,
} from '../game/identity';
import {
  SHIP_CLASSES,
  computeShipCapacities,
  formatEconomyShortList,
  getShipClassSpec,
  getShipTradeInQuote,
  isShipSoldAtSystem,
} from '../game/ships';
import {
  CARGO_UPGRADE_INCREMENT,
  CARGO_UPGRADE_MAX_TIER,
  FUEL_COST_PER_LY,
  FUEL_SCOOP_COST,
  HULL_REPAIR_COST_PER_POINT,
  PULSE_LASER_MK2_COST,
  SHIELD_BOOSTER_COST,
  getCargoUpgradeCost,
  getCargoUsed,
  getEffectiveFuelCostPerLy,
  getEffectiveOutfittingCost,
  getEffectiveRepairCostPerPoint,
  getMaxBuyableQuantity,
} from '../game/trading';
import type { Contract, ShipClassId, StarSystem, TradingState } from '../game/types';
import { FadeOverlay } from './FadeOverlay';

export type StationTab = 'market' | 'contracts' | 'shipyard' | 'refuel' | 'status';

export interface SaleToast {
  id: number;
  commodityName: string;
  quantity: number;
  revenue: number;
  netProfit: number;
}

interface TradingModalProps {
  open: boolean;
  trading: TradingState;
  currentSystem: StarSystem;
  tradeFeedback: string | null;
  saleToast: SaleToast | null;
  lastSavedAt: number | null;
  onTabSwitch?: () => void;
  onBuy: (commodityId: string, qty: number) => void;
  onBuyMax: (commodityId: string) => void;
  onSell: (commodityId: string, qty: number) => void;
  onRefuel: () => void;
  onRepairHull: () => void;
  onUpgradeCargo: () => void;
  onUpgradePulseLaser: () => void;
  onUpgradeShieldBooster: () => void;
  onUpgradeFuelScoop: () => void;
  onPurchaseShip: (shipId: ShipClassId) => void;
  onAcceptContract: (contractId: string) => void;
  onClaimContract: (contractId: string) => void;
  onAbandonContract: (contractId: string) => void;
  onSaveGame: () => void;
  onResetGame: () => void;
  onUndock: () => void;
  onOpenNexus?: () => void;
}

function ShipSilhouette({ shipId, active }: { shipId: ShipClassId; active: boolean }) {
  const stroke = active ? '#34d399' : 'var(--hud-accent-soft)';
  const fill = active ? 'rgba(52, 211, 153, 0.14)' : 'rgba(56, 189, 248, 0.10)';
  const accent = active ? '#6ee7b7' : '#fbbf24';

  if (shipId === 'cobra_mk3') {
    return (
      <svg viewBox="0 0 88 52" className="w-20 h-12 shrink-0" aria-hidden="true">
        <polygon points="44,5 82,36 70,45 44,40 18,45 6,36" fill={fill} stroke={stroke} strokeWidth="1.6" />
        <polygon points="44,12 53,26 44,30 35,26" fill="none" stroke={accent} strokeWidth="1.2" />
        <line x1="20" y1="26" x2="20" y2="18" stroke={accent} strokeWidth="1.8" />
        <line x1="68" y1="26" x2="68" y2="18" stroke={accent} strokeWidth="1.8" />
        <rect x="31" y="42" width="8" height="4" fill={accent} opacity="0.85" />
        <rect x="49" y="42" width="8" height="4" fill={accent} opacity="0.85" />
      </svg>
    );
  }
  if (shipId === 'asp_explorer') {
    return (
      <svg viewBox="0 0 88 52" className="w-20 h-12 shrink-0" aria-hidden="true">
        <polygon points="44,6 64,20 79,34 62,44 26,44 9,34 24,20" fill={fill} stroke={stroke} strokeWidth="1.6" />
        <polygon points="15,24 23,19 23,39 15,35" fill={fill} stroke={stroke} strokeWidth="1.2" />
        <polygon points="73,24 65,19 65,39 73,35" fill={fill} stroke={stroke} strokeWidth="1.2" />
        <ellipse cx="44" cy="19" rx="7" ry="6" fill="none" stroke={accent} strokeWidth="1.2" />
        <rect x="33" y="44" width="6" height="4" fill={accent} opacity="0.85" />
        <rect x="49" y="44" width="6" height="4" fill={accent} opacity="0.85" />
      </svg>
    );
  }
  if (shipId === 'python_corvette') {
    return (
      <svg viewBox="0 0 88 52" className="w-20 h-12 shrink-0" aria-hidden="true">
        <polygon points="44,3 59,17 77,32 72,46 16,46 11,32 29,17" fill={fill} stroke={stroke} strokeWidth="1.7" />
        <polygon points="44,12 52,29 44,35 36,29" fill="none" stroke={accent} strokeWidth="1.3" />
        <line x1="20" y1="26" x2="20" y2="16" stroke={accent} strokeWidth="1.7" />
        <line x1="31" y1="19" x2="31" y2="10" stroke={accent} strokeWidth="1.7" />
        <line x1="57" y1="19" x2="57" y2="10" stroke={accent} strokeWidth="1.7" />
        <line x1="68" y1="26" x2="68" y2="16" stroke={accent} strokeWidth="1.7" />
        <rect x="27" y="46" width="5" height="3.5" fill={accent} opacity="0.9" />
        <rect x="37" y="46" width="5" height="3.5" fill={accent} opacity="0.9" />
        <rect x="46" y="46" width="5" height="3.5" fill={accent} opacity="0.9" />
        <rect x="56" y="46" width="5" height="3.5" fill={accent} opacity="0.9" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 88 52" className="w-20 h-12 shrink-0" aria-hidden="true">
      <polygon points="44,6 70,38 56,43 44,37 32,43 18,38" fill={fill} stroke={stroke} strokeWidth="1.6" />
      <polygon points="44,13 49,27 44,30 39,27" fill="none" stroke={accent} strokeWidth="1.2" />
      <line x1="33" y1="25" x2="33" y2="17" stroke={accent} strokeWidth="1.7" />
      <line x1="55" y1="25" x2="55" y2="17" stroke={accent} strokeWidth="1.7" />
      <rect x="39" y="40" width="10" height="4" fill={accent} opacity="0.85" />
    </svg>
  );
}

export const TradingModal: React.FC<TradingModalProps> = ({
  open,
  trading,
  currentSystem,
  tradeFeedback,
  saleToast,
  lastSavedAt,
  onTabSwitch,
  onBuy,
  onBuyMax,
  onSell,
  onRefuel,
  onRepairHull,
  onUpgradeCargo,
  onUpgradePulseLaser,
  onUpgradeShieldBooster,
  onUpgradeFuelScoop,
  onPurchaseShip,
  onAcceptContract,
  onClaimContract,
  onAbandonContract,
  onSaveGame,
  onResetGame,
  onUndock,
  onOpenNexus,
}) => {
  const [activeTab, setActiveTab] = useState<StationTab>('market');
  const [confirmReset, setConfirmReset] = useState(false);

  const currentShip = getShipClassSpec(trading.shipId);
  const captainName = sanitizeCaptainName(trading.captainName);
  const customShipName = sanitizeShipCustomName(trading.customShipName);
  const cargoUsed = getCargoUsed(trading.cargo);
  const cargoFree = trading.cargoCapacity - cargoUsed;
  const factionSpec = getFactionSpec(currentSystem.faction);
  const factionStanding = getFactionStanding(
    currentSystem.faction,
    trading.factionReputation?.[currentSystem.faction] ?? 0
  );
  const effectiveFuelCostPerLy = getEffectiveFuelCostPerLy(factionStanding.discountRate);
  const effectiveRepairCostPerPoint = getEffectiveRepairCostPerPoint(factionStanding.discountRate);
  const discountPct = Math.round(factionStanding.discountRate * 100);
  const contractBonusPct = Math.round(factionStanding.contractBonusRate * 100);
  const shipyardRebateRate = factionStanding.shipyardRebateRate;
  const shipyardRebatePct = Math.round(shipyardRebateRate * 100);
  const stationArchetypeLabel = getStationArchetypeLabel(currentSystem.stationArchetype);

  const missingHull = Math.max(0, trading.maxHull - Math.round(trading.hull));
  const repairFullCost = Math.round(missingHull * effectiveRepairCostPerPoint * 10) / 10;

  const missingFuel = Math.max(0, Math.round((trading.maxFuel - trading.fuel) * 10) / 10);
  const refuelFullCost = Math.round(missingFuel * effectiveFuelCostPerLy * 10) / 10;
  const canRefuel = missingFuel > 0.05 && trading.credits + 0.001 >= effectiveFuelCostPerLy * 0.1;

  const cargoTier = trading.upgrades.cargoBayTier;
  const cargoMaxed = cargoTier >= CARGO_UPGRADE_MAX_TIER;
  const nextCargoCost = getCargoUpgradeCost(cargoTier, shipyardRebateRate);
  const effectivePulseLaserCost = getEffectiveOutfittingCost(
    PULSE_LASER_MK2_COST,
    shipyardRebateRate
  );
  const effectiveShieldBoosterCost = getEffectiveOutfittingCost(
    SHIELD_BOOSTER_COST,
    shipyardRebateRate
  );
  const effectiveFuelScoopCost = getEffectiveOutfittingCost(FUEL_SCOOP_COST, shipyardRebateRate);
  const maxCargoWithUpgrades =
    currentShip.baseCargoCapacity + CARGO_UPGRADE_MAX_TIER * CARGO_UPGRADE_INCREMENT;
  const boostedHullTarget = Math.round(currentShip.baseHull * 1.5);
  const systemSecurity = deriveSystemSecurityLevel(trading.economy, trading.techLevel);
  const rankProgress = getCombatRankProgress(trading.pirateKills);

  const activeContracts = getActiveContracts(trading);
  const availableContracts = getAvailableContracts(trading);
  const claimableCount = activeContracts.filter((c) =>
    canClaimContractAtStation(c, trading.systemId, trading.cargo)
  ).length;

  const tabs: Array<{ id: StationTab; label: string }> = [
    { id: 'market', label: 'Commodity Market' },
    {
      id: 'contracts',
      label:
        claimableCount > 0
          ? `Contracts (${activeContracts.length} · ${claimableCount} Ready)`
          : activeContracts.length > 0
            ? `Contracts (${activeContracts.length})`
            : 'Contracts',
    },
    { id: 'shipyard', label: 'Shipyard / Outfitting' },
    { id: 'refuel', label: 'Fuel / Refuel' },
    { id: 'status', label: 'Status' },
  ];

  return (
    <FadeOverlay open={open} zIndexClass="z-30">
      <div
        role="dialog"
        aria-label="Station Concourse Commodity Market"
        className="w-full max-w-5xl rounded-xl bg-[#0b1220] border hud-modal text-slate-100 p-4 sm:p-5 max-h-[95vh] flex flex-col relative"
      >
        {/* Profit / Cash-Out Toast Notification */}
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

        {/* Station Concourse Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-3.5 border-b border-slate-700/70">
          <div>
            <div className="font-mono-tech text-[11px] tracking-[0.18em] uppercase text-[var(--hud-accent)]">
              Docked · {trading.systemName} Orbital · {stationArchetypeLabel}
            </div>
            <div
              data-testid="concourse-identity"
              className="font-mono-tech text-[11px] tracking-[0.12em] uppercase text-slate-300 mt-0.5"
            >
              {formatCommanderCallsign(captainName)} ·{' '}
              <span className="text-[var(--hud-accent-soft)] font-semibold">{customShipName}</span>{' '}
              <span className="text-slate-400">({currentShip.name})</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 mt-1">
              <h2 className="text-xl md:text-2xl font-bold tracking-wide text-slate-50">
                Station Concourse
              </h2>
              <span
                data-testid="concourse-faction-badge"
                className="rounded px-2.5 py-0.5 border font-mono-tech text-[11px] uppercase tracking-wider font-semibold"
                style={{
                  color: factionSpec.badgeColorCss,
                  borderColor: factionSpec.badgeBorderCss,
                  backgroundColor: factionSpec.badgeBgCss,
                }}
              >
                {currentSystem.faction}
              </span>
              <span className="font-mono-tech text-[11px] uppercase tracking-wider text-slate-300">
                <span className="text-amber-200">{trading.economy}</span> · TL {trading.techLevel} ·{' '}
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
                <span style={{ color: factionSpec.badgeColorCss }}>{factionStanding.title}</span>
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
                {trading.credits.toFixed(1)} Cr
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

        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Station Concourse Sections"
          className="flex flex-wrap gap-1.5 mt-3.5 pb-3 border-b border-slate-800"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  if (activeTab !== tab.id) {
                    onTabSwitch?.();
                    setActiveTab(tab.id);
                  }
                }}
                className={`rounded-md px-3.5 py-2 font-mono-tech text-xs uppercase tracking-wider border transition-colors cursor-pointer min-h-[38px] whitespace-nowrap ${
                  active
                    ? 'hud-btn-active font-bold'
                    : 'bg-[#090d16]/75 border-slate-700/80 text-slate-400 hover:text-slate-200 hover:border-slate-500'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {tradeFeedback && !saleToast && (
          <div className="mt-3 rounded-lg px-3 py-1.5 hud-btn-active border font-mono-tech text-xs">
            {tradeFeedback}
          </div>
        )}

        {/* Scrollable Tab Body */}
        <div className="flex-1 overflow-y-auto mt-4 pr-0.5">
          {activeTab === 'market' && (
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <span className="font-mono-tech text-xs uppercase tracking-[0.18em] text-slate-400">
                  {trading.systemName} Exchange Board
                </span>
                <span className="font-mono-tech text-[11px] text-slate-400">
                  Hold:{' '}
                  <span className="text-[var(--hud-accent-soft)] font-semibold">
                    {cargoUsed}/{trading.cargoCapacity}t
                  </span>
                </span>
              </div>

              <div className="rounded-lg overflow-hidden border border-slate-700/70 divide-y divide-slate-800/90">
                {trading.market.map((item) => {
                  const owned = trading.cargo[item.id] ?? 0;
                  const avgCost = trading.avgCostBasis[item.id];
                  const maxBuyable = getMaxBuyableQuantity(trading, item.id);
                  const canBuyOne =
                    item.stock > 0 && cargoFree > 0 && trading.credits + 0.001 >= item.price;
                  const canSell = owned > 0;

                  return (
                    <div
                      key={item.id}
                      data-commodity={item.id}
                      className="grid grid-cols-12 items-center gap-2 px-3 py-1.5 sm:py-2 text-sm bg-[#090d16]/75"
                    >
                      <div className="col-span-5 sm:col-span-3">
                        <div className="font-semibold text-slate-100">{item.name}</div>
                        <div className="font-mono-tech text-[10px] uppercase text-slate-400">
                          Stock {item.stock}t
                        </div>
                      </div>

                      <div className="col-span-4 sm:col-span-2 text-right font-mono-tech">
                        <div className="text-amber-300 font-semibold">{item.price.toFixed(1)} Cr</div>
                        <div className="text-[10px] text-slate-400">
                          {item.trend === 'up'
                            ? '▲ HIGH'
                            : item.trend === 'down'
                              ? '▼ LOW'
                              : '— AVG'}
                        </div>
                      </div>

                      <div className="col-span-3 sm:col-span-2 text-right font-mono-tech text-xs text-slate-300">
                        <div>
                          Hold: <span className="text-[var(--hud-accent-soft)] font-semibold">{owned}t</span>
                        </div>
                        {owned > 0 && typeof avgCost === 'number' && avgCost > 0 && (
                          <div className="text-[10px] text-slate-400">Avg {avgCost.toFixed(1)}</div>
                        )}
                      </div>

                      <div className="col-span-12 sm:col-span-5 flex items-center justify-end gap-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={!canBuyOne}
                          aria-label={`Buy 1 ${item.name}`}
                          onClick={() => onBuy(item.id, 1)}
                          className="rounded-md px-2.5 py-1.5 min-h-[34px] font-mono-tech text-[11px] whitespace-nowrap border hud-btn-active disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          disabled={maxBuyable <= 0}
                          aria-label={`Buy Max ${item.name}`}
                          onClick={() => onBuyMax(item.id)}
                          className="rounded-md px-2.5 py-1.5 min-h-[34px] font-mono-tech text-[11px] whitespace-nowrap bg-[#0b1220] border border-[var(--hud-border)] text-[var(--hud-accent-soft)] hud-btn-ghost disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                        >
                          Buy Max
                        </button>
                        <button
                          type="button"
                          disabled={!canSell}
                          aria-label={`Sell 1 ${item.name}`}
                          onClick={() => onSell(item.id, 1)}
                          className="rounded-md px-2.5 py-1.5 min-h-[34px] font-mono-tech text-[11px] whitespace-nowrap bg-amber-500/20 border border-amber-400/50 text-amber-200 hover:bg-amber-500/35 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                        >
                          -1
                        </button>
                        <button
                          type="button"
                          disabled={!canSell}
                          aria-label={`Sell All ${item.name}`}
                          onClick={() => onSell(item.id, owned)}
                          className="rounded-md px-2.5 py-1.5 min-h-[34px] font-mono-tech text-[11px] whitespace-nowrap bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/35 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                        >
                          Sell All
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'contracts' && (
            <div data-testid="contracts-tab-panel" className="space-y-5">
              {/* Faction Standing Contract Perk Strip */}
              <div
                data-testid="contracts-standing-bonus"
                className="rounded-lg px-3.5 py-2 bg-[#090d16]/75 border border-slate-700/70 flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[11px]"
              >
                <span className="text-slate-300">
                  <span style={{ color: factionSpec.badgeColorCss }} className="font-semibold">
                    {currentSystem.faction}
                  </span>
                  {' · '}
                  <span className="text-slate-200">{factionStanding.title}</span>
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
                    Active Pilot Contracts ({activeContracts.length} / {MAX_ACTIVE_CONTRACTS})
                  </span>
                  <span className="font-mono-tech text-[11px] text-slate-400">
                    Completed: {trading.completedContractsCount ?? 0}
                  </span>
                </div>

                {activeContracts.length === 0 ? (
                  <div className="rounded-lg p-4 bg-[#090d16]/75 border border-slate-700/70 font-mono-tech text-xs text-slate-400">
                    No active contracts. Accept a charter, survey, bounty warrant, or asteroid assay from the bulletin board below.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {activeContracts.map((c: Contract) => {
                      const ready = canClaimContractAtStation(c, trading.systemId, trading.cargo);
                      const holdQty =
                        c.type === 'haulage' && c.commodityId
                          ? trading.cargo[c.commodityId] ?? 0
                          : 0;
                      const currentProgress =
                        c.type === 'haulage' ? Math.min(c.targetCount, holdQty) : c.progress;
                      const pct = Math.min(
                        100,
                        Math.round((currentProgress / Math.max(1, c.targetCount)) * 100)
                      );
                      const issuerFaction = c.issuerFaction ?? currentSystem.faction;
                      const issuerBonusRate = getFactionStanding(
                        issuerFaction,
                        trading.factionReputation?.[issuerFaction] ?? 0
                      ).contractBonusRate;
                      const payout = computeEffectiveContractPayout(
                        c.rewardCredits,
                        issuerBonusRate
                      );

                      return (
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

                            <p className="text-xs text-slate-400 leading-relaxed">
                              {c.description}
                            </p>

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
                                      c.targetSystemId === trading.systemId ? ' (Here)' : ''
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
                                style={{ width: `${pct}%` }}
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
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Station Bulletin Board */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="font-mono-tech text-xs uppercase tracking-[0.18em] text-slate-400">
                    {trading.systemName} Station Bulletin Board · {factionSpec.shortName}
                  </span>
                  <span className="font-mono-tech text-[11px] text-slate-400">
                    {availableContracts.length} Posted
                  </span>
                </div>

                {availableContracts.length === 0 ? (
                  <div className="rounded-lg p-4 bg-[#090d16]/75 border border-slate-700/70 font-mono-tech text-xs text-slate-400">
                    All local contracts on this dock cycle have been claimed. Undock or visit another system for new postings.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {availableContracts.map((c: Contract) => {
                      const atLimit = activeContracts.length >= MAX_ACTIVE_CONTRACTS;
                      const payout = computeEffectiveContractPayout(
                        c.rewardCredits,
                        factionStanding.contractBonusRate
                      );
                      return (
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
                                    style={{ color: factionSpec.badgeColorCss }}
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
                            <p className="text-xs text-slate-400 leading-relaxed">
                              {c.description}
                            </p>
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
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'shipyard' && (
            <div data-testid="shipyard-tab-panel" className="space-y-6">
              {/* Starship Dealership */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <div className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--hud-accent-soft)]">
                      Starship Dealership — Commission New Hull
                    </div>
                    <div className="font-mono-tech text-[11px] text-slate-400 mt-0.5">
                      Installed modules transfer automatically · Current {currentShip.name} trades in for{' '}
                      <span className="text-emerald-300 font-semibold">
                        {currentShip.tradeInValue.toFixed(1)} Cr (75%)
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 font-mono-tech text-[11px] tabular-nums">
                    {shipyardRebatePct > 0 && (
                      <span
                        data-testid="shipyard-standing-rebate"
                        className="text-emerald-300 font-semibold"
                      >
                        {shipyardRebatePct}% {factionSpec.shortName} Rebate Active
                      </span>
                    )}
                    <span className="text-amber-300">
                      Balance: {trading.credits.toFixed(1)} Cr · Yard TL {currentSystem.techLevel}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {SHIP_CLASSES.map((ship) => {
                    const isOwned = currentShip.id === ship.id;
                    const availability = isShipSoldAtSystem(ship, currentSystem);
                    const quote = getShipTradeInQuote(
                      currentShip.id,
                      ship.id,
                      shipyardRebateRate
                    );
                    const targetCapacities = computeShipCapacities(ship.id, trading.upgrades);
                    const cargoExceedsHold = cargoUsed > targetCapacities.cargoCapacity;
                    const canAfford = trading.credits + 0.001 >= quote.netCost;
                    const canCommission =
                      !isOwned && availability.available && !cargoExceedsHold && canAfford;

                    return (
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
                                <h3 className="font-bold text-slate-100 text-base truncate">
                                  {ship.name}
                                </h3>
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

                          <p className="text-xs text-slate-400 leading-relaxed">
                            {ship.description}
                          </p>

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
                                Yard Req: TL {ship.minTechLevel}+ · {formatEconomyShortList(ship.allowedEconomies)}
                              </span>
                              <span
                                className={
                                  availability.available
                                    ? 'text-emerald-300 font-semibold'
                                    : 'text-amber-300'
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
                                ? `Sell ${cargoUsed - targetCapacities.cargoCapacity}t Cargo To Downsize`
                                : !canAfford
                                  ? `Need ${(quote.netCost - trading.credits).toFixed(1)} Cr More`
                                  : quote.netCost <= 0
                                    ? `Commission ${ship.name} (+${Math.abs(quote.netCost).toFixed(1)} Cr)`
                                    : `Commission ${ship.name} (${quote.netCost.toFixed(1)} Cr)`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Permanent Ship Modules */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pt-2 border-t border-slate-800">
                  <span className="font-mono-tech text-xs uppercase tracking-[0.18em] text-slate-400">
                    Orbital Outfitting &amp; Permanent Ship Modules (Auto-Transfer Across Hulls)
                  </span>
                  {shipyardRebatePct > 0 && (
                    <span className="font-mono-tech text-[11px] text-emerald-300 font-semibold">
                      {shipyardRebatePct}% Standing Rebate Applied
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {/* 1. Cargo Bay Extension */}
                  <div className="rounded-lg p-4 bg-[#090d16]/85 border border-slate-700/80 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-slate-100">Cargo Bay Extension</h3>
                        <span className="font-mono-tech text-[10px] uppercase text-[var(--hud-accent-soft)]">
                          Tier {cargoTier} / {CARGO_UPGRADE_MAX_TIER}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                        Expands internal cargo racks by +{CARGO_UPGRADE_INCREMENT} Tons per tier.
                        Current capacity: <span className="text-slate-200">{trading.cargoCapacity}t</span>.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={cargoMaxed || trading.credits + 0.001 < nextCargoCost}
                      onClick={onUpgradeCargo}
                      className="w-full rounded-md py-2.5 px-3 min-h-[38px] border hud-btn-active font-mono-tech text-xs uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap"
                    >
                      {cargoMaxed
                        ? `Max Tier Installed (${maxCargoWithUpgrades}t)`
                        : `Install +${CARGO_UPGRADE_INCREMENT}t Rack (${nextCargoCost.toFixed(1)} Cr)`}
                    </button>
                  </div>

                  {/* 2. Pulse Laser Mk II */}
                  <div className="rounded-lg p-4 bg-[#090d16]/85 border border-slate-700/80 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-slate-100">Pulse Laser Mk II</h3>
                        <span
                          className={`font-mono-tech text-[10px] uppercase ${
                            trading.upgrades.pulseLaserMk2
                              ? 'text-emerald-300 font-semibold'
                              : 'text-slate-400'
                          }`}
                        >
                          {trading.upgrades.pulseLaserMk2 ? 'Installed' : 'Available'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                        High-velocity amber pulse emitter array delivering 2x hull fracture damage and
                        70% faster cyclic fire rate with lower thermal buildup.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={
                        trading.upgrades.pulseLaserMk2 ||
                        trading.credits + 0.001 < effectivePulseLaserCost
                      }
                      onClick={onUpgradePulseLaser}
                      className="w-full rounded-md py-2.5 px-3 min-h-[38px] bg-amber-500/20 border border-amber-400/55 text-amber-100 hover:bg-amber-500/35 font-mono-tech text-xs uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                    >
                      {trading.upgrades.pulseLaserMk2
                        ? 'Pulse Laser Mk II Active'
                        : `Install Pulse Laser Mk II (${effectivePulseLaserCost.toFixed(1)} Cr)`}
                    </button>
                  </div>

                  {/* 3. Shield Booster */}
                  <div className="rounded-lg p-4 bg-[#090d16]/85 border border-slate-700/80 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-slate-100">Shield Booster</h3>
                        <span
                          className={`font-mono-tech text-[10px] uppercase ${
                            trading.upgrades.shieldBooster
                              ? 'text-emerald-300 font-semibold'
                              : 'text-slate-400'
                          }`}
                        >
                          {trading.upgrades.shieldBooster ? 'Installed' : 'Available'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                        Reinforces capacitor cells and hull plating, raising maximum shield and hull
                        integrity by +50% (to {boostedHullTarget}%) with boosted regeneration.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={
                        trading.upgrades.shieldBooster ||
                        trading.credits + 0.001 < effectiveShieldBoosterCost
                      }
                      onClick={onUpgradeShieldBooster}
                      className="w-full rounded-md py-2.5 px-3 min-h-[38px] bg-emerald-500/20 border border-emerald-400/55 text-emerald-100 hover:bg-emerald-500/35 font-mono-tech text-xs uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                    >
                      {trading.upgrades.shieldBooster
                        ? `Shield Booster Active (${boostedHullTarget}%)`
                        : `Install Shield Booster (${effectiveShieldBoosterCost.toFixed(1)} Cr)`}
                    </button>
                  </div>

                  {/* 4. Fuel Scoop */}
                  <div className="rounded-lg p-4 bg-[#090d16]/85 border border-slate-700/80 flex flex-col justify-between gap-3">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-slate-100">Fuel Scoop</h3>
                        <span
                          className={`font-mono-tech text-[10px] uppercase ${
                            trading.upgrades.fuelScoop
                              ? 'text-emerald-300 font-semibold'
                              : 'text-slate-400'
                          }`}
                        >
                          {trading.upgrades.fuelScoop ? 'Installed' : 'Available'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                        Magnetic plasma intake allowing free hyperspace fuel harvesting when skimming
                        close to any star&apos;s corona in space.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={
                        trading.upgrades.fuelScoop ||
                        trading.credits + 0.001 < effectiveFuelScoopCost
                      }
                      onClick={onUpgradeFuelScoop}
                      className="w-full rounded-md py-2.5 px-3 min-h-[38px] border hud-btn-active font-mono-tech text-xs uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors whitespace-nowrap"
                    >
                      {trading.upgrades.fuelScoop
                        ? 'Solar Fuel Scoop Active'
                        : `Install Fuel Scoop (${effectiveFuelScoopCost.toFixed(1)} Cr)`}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'refuel' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg p-4 bg-[#090d16]/85 border border-slate-700/80 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="font-mono-tech text-xs uppercase tracking-[0.18em] text-amber-300">
                      Hyperspace Fuel Tank
                    </div>
                    {discountPct > 0 && (
                      <span
                        data-testid="refuel-standing-discount"
                        className="font-mono-tech text-[10px] uppercase tracking-wider text-emerald-300 font-semibold"
                      >
                        {discountPct}% {factionSpec.shortName} Discount
                      </span>
                    )}
                  </div>
                  <div className="flex justify-between font-mono-tech text-sm mb-1.5">
                    <span className="text-slate-300">Current Reserve</span>
                    <span className="text-amber-300 font-bold">
                      {trading.fuel.toFixed(1)} / {trading.maxFuel.toFixed(1)} LY
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-800 rounded-full overflow-hidden mb-3">
                    <div
                      className="h-full bg-amber-400 rounded-full"
                      style={{
                        width: `${Math.min(100, (trading.fuel / trading.maxFuel) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Station hydrogen fuel costs {effectiveFuelCostPerLy.toFixed(2)} Cr per Light-Year
                    {discountPct > 0 ? ` (standard ${FUEL_COST_PER_LY.toFixed(1)} Cr)` : ''}.
                    {trading.upgrades.fuelScoop
                      ? ' Your installed Fuel Scoop can also skim free fuel near any star corona.'
                      : ' Install a Fuel Scoop in the Shipyard to harvest fuel from stars.'}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!canRefuel}
                  onClick={onRefuel}
                  className="w-full rounded-md py-2.5 px-4 min-h-[40px] bg-amber-500/22 border border-amber-400/60 text-amber-100 hover:bg-amber-500/35 font-mono-tech text-xs font-semibold uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  {missingFuel <= 0.05
                    ? `Fuel Full (${trading.maxFuel.toFixed(1)} LY)`
                    : `Refuel Ship (+${missingFuel.toFixed(1)} LY · ${refuelFullCost.toFixed(1)} Cr)`}
                </button>
              </div>

              <div className="rounded-lg p-4 bg-[#090d16]/85 border border-slate-700/80 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="font-mono-tech text-xs uppercase tracking-[0.18em] text-emerald-300">
                      Hull &amp; Armor Plating
                    </div>
                    {discountPct > 0 && (
                      <span
                        data-testid="repair-standing-discount"
                        className="font-mono-tech text-[10px] uppercase tracking-wider text-emerald-300 font-semibold"
                      >
                        {discountPct}% {factionSpec.shortName} Discount
                      </span>
                    )}
                  </div>
                  <div className="flex justify-between font-mono-tech text-sm mb-1.5">
                    <span className="text-slate-300">Hull Integrity</span>
                    <span className="text-emerald-300 font-bold">
                      {Math.round(trading.hull)} / {trading.maxHull}%
                    </span>
                  </div>
                  <div className="h-2.5 bg-slate-800 rounded-full overflow-hidden mb-3">
                    <div
                      className="h-full bg-emerald-400 rounded-full"
                      style={{
                        width: `${Math.min(100, (trading.hull / trading.maxHull) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Orbital dockyard nano-welding repairs micro-fractures at{' '}
                    {effectiveRepairCostPerPoint.toFixed(2)} Cr per integrity point
                    {discountPct > 0 ? ` (standard ${HULL_REPAIR_COST_PER_POINT.toFixed(1)} Cr)` : ''}.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={missingHull === 0 || trading.credits + 0.001 < effectiveRepairCostPerPoint}
                  onClick={onRepairHull}
                  className="w-full rounded-md py-2.5 px-4 min-h-[40px] bg-emerald-500/22 border border-emerald-400/60 text-emerald-100 hover:bg-emerald-500/35 font-mono-tech text-xs font-semibold uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  {missingHull === 0
                    ? `Hull at ${trading.maxHull}%`
                    : `Repair Hull (${repairFullCost.toFixed(1)} Cr)`}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'status' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-lg p-4 bg-[#090d16]/85 border border-slate-700/80">
                <div className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--hud-accent-soft)] mb-3">
                  Ship Specifications &amp; Modules
                </div>
                <div className="space-y-2 font-mono-tech text-xs tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Commander</span>
                    <span data-testid="status-captain-name" className="text-slate-100 font-semibold">
                      {formatCommanderCallsign(captainName)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Ship Name</span>
                    <span
                      data-testid="status-ship-custom-name"
                      className="text-[var(--hud-accent-soft)] font-semibold"
                    >
                      {customShipName}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Vessel Class</span>
                    <span data-testid="status-ship-class" className="text-slate-100 font-semibold">
                      {currentShip.name} · {currentShip.role}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Hyperspace Drive</span>
                    <span className="text-emerald-300 font-semibold">
                      {trading.maxFuel.toFixed(1)} LY Max Jump
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Current System</span>
                    <span className="text-slate-100 font-semibold">
                      {trading.systemName} ({trading.economy})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Cargo Capacity</span>
                    <span className="text-[var(--hud-accent-soft)] font-semibold">
                      {cargoUsed} / {trading.cargoCapacity} t (Tier {cargoTier})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Primary Armament</span>
                    <span className="text-amber-300 font-semibold">
                      {currentShip.cannonOffsets.length}× {trading.upgrades.pulseLaserMk2 ? 'Pulse Laser Mk II' : 'Pulse Laser Mk I'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Shield &amp; Hull Rating</span>
                    <span className="text-emerald-300 font-semibold">
                      {trading.maxHull}% ({trading.upgrades.shieldBooster ? 'Boosted +50%' : 'Standard'})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">System Security</span>
                    <span
                      className={`font-semibold ${
                        systemSecurity === 'High Security'
                          ? 'text-emerald-300'
                          : systemSecurity === 'Medium Security'
                            ? 'text-amber-300'
                            : systemSecurity === 'Low Security'
                              ? 'text-orange-400'
                              : 'text-rose-300'
                      }`}
                    >
                      {systemSecurity}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Fuel Scoop</span>
                    <span
                      className={
                        trading.upgrades.fuelScoop ? 'text-emerald-300 font-semibold' : 'text-slate-500'
                      }
                    >
                      {trading.upgrades.fuelScoop ? 'Installed' : 'Not Installed'}
                    </span>
                  </div>
                </div>

                {/* Pilot Combat Rank & Bounty Record */}
                <div
                  data-testid="status-combat-rank"
                  className="mt-4 pt-3.5 border-t border-slate-800 space-y-2 font-mono-tech text-xs"
                >
                  <div className="font-mono-tech text-xs uppercase tracking-[0.18em] text-rose-300">
                    Pilot Combat Rating
                  </div>
                  <div className="flex justify-between items-baseline">
                    <span className="text-slate-400">Current Rank</span>
                    <span className="text-amber-300 font-bold uppercase">{rankProgress.rank}</span>
                  </div>
                  <div className="flex justify-between items-baseline">
                    <span className="text-slate-400">Confirmed Kills</span>
                    <span className="text-slate-100 font-semibold">{rankProgress.kills}</span>
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                      <span>
                        {rankProgress.nextRank
                          ? `Next: ${rankProgress.nextRank} (${rankProgress.nextThreshold} kills)`
                          : 'Maximum Elite Rating Achieved'}
                      </span>
                      <span>{rankProgress.progressPct}%</span>
                    </div>
                    <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-amber-400 rounded-full"
                        style={{ width: `${rankProgress.progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-lg p-4 bg-[#090d16]/85 border border-slate-700/80">
                  <div className="font-mono-tech text-xs uppercase tracking-[0.18em] text-amber-300 mb-3">
                    Cargo Hold Manifest ({cargoUsed} / {trading.cargoCapacity}t)
                  </div>
                  {cargoUsed === 0 ? (
                    <p className="font-mono-tech text-xs text-slate-400">
                      Cargo hold is currently empty. Purchase low-priced exports in the Commodity Market.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-800 font-mono-tech text-xs">
                      {Object.entries(trading.cargo)
                        .filter(([, qty]) => qty > 0)
                        .map(([id, qty]) => {
                          const item = trading.market.find((m) => m.id === id);
                          const avg = trading.avgCostBasis[id];
                          return (
                            <div key={id} className="py-1.5 flex justify-between">
                              <span className="text-slate-200">{item?.name ?? id}</span>
                              <span className="text-[var(--hud-accent-soft)]">
                                {qty}t {avg ? `(paid ${avg.toFixed(1)} Cr/t)` : ''}
                              </span>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>

                <div
                  data-testid="status-faction-standings"
                  className="rounded-lg p-4 bg-[#090d16]/85 border border-slate-700/80"
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[var(--hud-accent-soft)]">
                      Galactic Factions &amp; Standing
                    </span>
                    <span className="font-mono-tech text-[10px] text-slate-400">
                      Contracts &amp; Patrols Raise Rank
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {CANONICAL_FACTIONS.map((factionName) => {
                      const spec = getFactionSpec(factionName);
                      const standing = getFactionStanding(
                        factionName,
                        trading.factionReputation?.[factionName] ?? 0
                      );
                      const isLocal = currentSystem.faction === factionName;
                      const perkParts: string[] = [];
                      if (standing.discountRate > 0) {
                        perkParts.push(`${Math.round(standing.discountRate * 100)}% Fuel/Repair`);
                      }
                      if (standing.contractBonusRate > 0) {
                        perkParts.push(`+${Math.round(standing.contractBonusRate * 100)}% Contracts`);
                      }
                      if (standing.shipyardRebateRate > 0) {
                        perkParts.push(`${Math.round(standing.shipyardRebateRate * 100)}% Yard`);
                      }
                      const discountLabel =
                        perkParts.length > 0 ? perkParts.join(' · ') : 'Standard Rates';
                      return (
                        <div
                          key={factionName}
                          data-faction-row={factionName}
                          className={`rounded px-2.5 py-2 border font-mono-tech text-[11px] ${
                            isLocal
                              ? 'bg-[#0d172c] border-slate-600/80'
                              : 'bg-[#060a14]/70 border-slate-800/80'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold truncate" style={{ color: spec.badgeColorCss }}>
                              {factionName}
                              {isLocal ? ' · Here' : ''}
                            </span>
                            <span className="text-slate-200 font-semibold shrink-0">
                              {standing.title}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 mt-1 tabular-nums">
                            <span>
                              {standing.nextThreshold !== null
                                ? `Rep ${standing.reputation}/${standing.nextThreshold}`
                                : `Max Rep ${standing.reputation}`}
                            </span>
                            <span className={standing.discountRate > 0 ? 'text-emerald-300' : 'text-slate-400'}>
                              {discountLabel}
                            </span>
                          </div>
                          <div className="h-1 bg-slate-800 rounded-full overflow-hidden mt-1">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${standing.progressPct}%`,
                                backgroundColor: spec.badgeColorCss,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Subtle Station Footer: Save / Reset State Controls */}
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
                onClick={() => setConfirmReset(true)}
                className="rounded-md px-3 py-1.5 min-h-[34px] bg-[#090d16] border border-slate-700 hover:border-rose-400/70 text-slate-400 hover:text-rose-200 font-mono-tech text-[11px] uppercase tracking-wider cursor-pointer"
              >
                Reset Game
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(false);
                    onResetGame();
                  }}
                  className="rounded-md px-3 py-1.5 min-h-[34px] bg-rose-500/25 border border-rose-400 text-rose-100 font-mono-tech text-[11px] uppercase tracking-wider cursor-pointer"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-md px-2.5 py-1.5 min-h-[34px] bg-[#090d16] border border-slate-600 text-slate-400 font-mono-tech text-[11px] uppercase cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </FadeOverlay>
  );
};
