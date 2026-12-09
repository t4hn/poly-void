import React from 'react';
import type { StationTab } from '../game/concourseView';
import { hasStationService } from '../game/stationServices';
import type { ShipClassId, StarSystem, TradingState } from '../game/types';
import { FadeOverlay } from './FadeOverlay';
import { BlackMarketPanel } from './concourse/BlackMarketPanel';
import { ConcourseFooter } from './concourse/ConcourseFooter';
import { ConcourseHeader } from './concourse/ConcourseHeader';
import { ContractsPanel } from './concourse/ContractsPanel';
import { MarketPanel } from './concourse/MarketPanel';
import { OutfittingPanel } from './concourse/OutfittingPanel';
import { RefuelPanel } from './concourse/RefuelPanel';
import { RepairPanel } from './concourse/RepairPanel';
import { SecurityPanel } from './concourse/SecurityPanel';
import { ShipyardPanel } from './concourse/ShipyardPanel';
import { StatusPanel } from './concourse/StatusPanel';
import { useConcourseState } from './concourse/useConcourseState';

export type { StationTab };

export interface SaleToast {
  id: number;
  commodityName: string;
  quantity: number;
  revenue: number;
  netProfit: number;
}

export interface TradingModalProps {
  open: boolean;
  trading: TradingState;
  currentSystem: StarSystem;
  selectedRouteDestSystem?: StarSystem | null;
  tradeFeedback: string | null;
  saleToast: SaleToast | null;
  lastSavedAt: number | null;
  onTabSwitch?: () => void;
  onBuy: (commodityId: string, qty: number) => void;
  onBuyMax: (commodityId: string) => void;
  onSell: (commodityId: string, qty: number) => void;
  onClearBountyHeat?: () => void;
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

export const TradingModal: React.FC<TradingModalProps> = ({
  open,
  trading,
  currentSystem,
  selectedRouteDestSystem = null,
  tradeFeedback,
  saleToast,
  lastSavedAt,
  onTabSwitch,
  onBuy,
  onBuyMax,
  onSell,
  onClearBountyHeat,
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
  const concourse = useConcourseState({ trading, currentSystem, selectedRouteDestSystem, onTabSwitch });
  const shipyardRebatePct = Math.round(concourse.factionStanding.shipyardRebateRate * 100);
  const contractBonusPct = Math.round(concourse.factionStanding.contractBonusRate * 100);
  const showShipyard = hasStationService(concourse.services, 'shipyard');
  const showOutfitting = hasStationService(concourse.services, 'outfitting');
  const destCheckName =
    selectedRouteDestSystem && selectedRouteDestSystem.id !== currentSystem.id
      ? selectedRouteDestSystem.name
      : null;

  return (
    <FadeOverlay open={open} zIndexClass="z-30">
      <div
        role="dialog"
        aria-label="Station Concourse Commodity Market"
        className="w-full max-w-5xl rounded-xl bg-[#0b1220] border hud-modal text-slate-100 p-4 sm:p-5 max-h-[95vh] flex flex-col relative"
      >
        <ConcourseHeader
          saleToast={saleToast}
          structureId={concourse.structureId}
          systemName={trading.systemName}
          stationArchetypeLabel={concourse.stationArchetypeLabel}
          captainName={concourse.captainName}
          customShipName={concourse.customShipName}
          shipName={concourse.currentShip.name}
          factionName={currentSystem.faction}
          factionBadgeColorCss={concourse.factionSpec.badgeColorCss}
          factionBadgeBorderCss={concourse.factionSpec.badgeBorderCss}
          factionBadgeBgCss={concourse.factionSpec.badgeBgCss}
          economy={trading.economy}
          techLevel={trading.techLevel}
          systemSecurity={concourse.systemSecurity}
          factionStandingTitle={concourse.factionStanding.title}
          credits={trading.credits}
          onOpenNexus={onOpenNexus}
          onUndock={onUndock}
        />

        <div role="tablist" aria-label="Station Concourse Sections" className="flex flex-wrap gap-1.5 mt-3.5 pb-3 border-b border-slate-800">
          {concourse.tabs.map((tab) => {
            const active = concourse.activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => concourse.handleSelectTab(tab.id)}
                className={`rounded-md px-3.5 py-2 font-mono-tech text-xs uppercase tracking-wider border transition-colors cursor-pointer min-h-[38px] whitespace-nowrap ${
                  active ? 'hud-btn-active font-bold' : 'bg-[#090d16]/75 border-slate-700/80 text-slate-400 hover:text-slate-200 hover:border-slate-500'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {tradeFeedback && !saleToast && (
          <div className="mt-3 rounded-lg px-3 py-1.5 hud-btn-active border font-mono-tech text-xs">{tradeFeedback}</div>
        )}

        <div className="flex-1 overflow-y-auto mt-4 pr-0.5">
          {concourse.activeTab === 'market' && hasStationService(concourse.services, 'market') && (
            <MarketPanel
              systemName={trading.systemName}
              totalGoodsCount={trading.market.length}
              isFreeport={concourse.isFreeport}
              destCheckSystemName={destCheckName}
              cargoUsed={concourse.cargoUsed}
              cargoCapacity={trading.cargoCapacity}
              categoryFilter={concourse.categoryFilter}
              onSelectCategory={concourse.setCategoryFilter}
              view={concourse.marketView}
              securitySlot={hasStationService(concourse.services, 'security') ? <SecurityPanel view={concourse.securityView} onClearBountyHeat={onClearBountyHeat} /> : null}
              blackMarketSlot={hasStationService(concourse.services, 'blackMarket') ? <BlackMarketPanel rows={concourse.marketView.blackMarketRows} onBuy={onBuy} onBuyMax={onBuyMax} onSell={onSell} /> : null}
              onBuy={onBuy}
              onBuyMax={onBuyMax}
              onSell={onSell}
            />
          )}
          {concourse.activeTab === 'blackMarket' && hasStationService(concourse.services, 'blackMarket') && (
            <div data-testid="black-market-exchange-tab" className="space-y-4">
              {hasStationService(concourse.services, 'security') && (
                <SecurityPanel
                  laundering
                  factionName={currentSystem.faction}
                  view={concourse.securityView}
                  onClearBountyHeat={onClearBountyHeat}
                />
              )}
              <BlackMarketPanel
                testId="hideout-black-market-panel"
                title="Smuggler's Hideout Black Market"
                subtitle="Contraband only · +12% buy / -12% sell spread · Shared system stock · No dock penalties"
                emptyMessage="No contraband listings available in this system's shadow exchange."
                rows={concourse.blackMarketView?.rows ?? concourse.marketView.blackMarketRows}
                onBuy={onBuy}
                onBuyMax={onBuyMax}
                onSell={onSell}
              />
            </div>
          )}
          {concourse.activeTab === 'customs' && hasStationService(concourse.services, 'security') && (
            <SecurityPanel
              standalone
              factionName={currentSystem.faction}
              view={concourse.securityView}
              onClearBountyHeat={onClearBountyHeat}
            />
          )}
          {concourse.activeTab === 'contracts' && hasStationService(concourse.services, 'contracts') && (
            <ContractsPanel
              systemId={trading.systemId}
              systemName={trading.systemName}
              factionName={currentSystem.faction}
              factionShortName={concourse.factionSpec.shortName}
              factionBadgeColorCss={concourse.factionSpec.badgeColorCss}
              factionStandingTitle={concourse.factionStanding.title}
              contractBonusPct={contractBonusPct}
              completedContractsCount={trading.completedContractsCount ?? 0}
              view={concourse.contractsView}
              onAcceptContract={onAcceptContract}
              onClaimContract={onClaimContract}
              onAbandonContract={onAbandonContract}
            />
          )}
          {concourse.activeTab === 'shipyard' && (showShipyard || showOutfitting) && (
            <div data-testid="shipyard-tab-panel" className="space-y-6">
              {showShipyard && (
                <ShipyardPanel
                  currentShipName={concourse.currentShip.name}
                  currentShipTradeInValue={concourse.currentShip.tradeInValue}
                  shipyardRebatePct={shipyardRebatePct}
                  factionShortName={concourse.factionSpec.shortName}
                  credits={trading.credits}
                  techLevel={currentSystem.techLevel}
                  cards={concourse.shipyardCards}
                  onPurchaseShip={onPurchaseShip}
                />
              )}
              {showOutfitting && (
                <OutfittingPanel
                  cargoCapacity={trading.cargoCapacity}
                  upgrades={trading.upgrades}
                  shipyardRebatePct={shipyardRebatePct}
                  showTopDivider={showShipyard}
                  view={concourse.outfittingView}
                  onUpgradeCargo={onUpgradeCargo}
                  onUpgradePulseLaser={onUpgradePulseLaser}
                  onUpgradeShieldBooster={onUpgradeShieldBooster}
                  onUpgradeFuelScoop={onUpgradeFuelScoop}
                />
              )}
            </div>
          )}
          {concourse.activeTab === 'refuel' && (hasStationService(concourse.services, 'refuel') || hasStationService(concourse.services, 'repair')) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {hasStationService(concourse.services, 'refuel') && (
                <RefuelPanel fuel={trading.fuel} maxFuel={trading.maxFuel} hasFuelScoop={trading.upgrades.fuelScoop} factionShortName={concourse.factionSpec.shortName} view={concourse.refuelRepairView} onRefuel={onRefuel} />
              )}
              {hasStationService(concourse.services, 'repair') && (
                <RepairPanel hull={trading.hull} maxHull={trading.maxHull} factionShortName={concourse.factionSpec.shortName} view={concourse.refuelRepairView} onRepairHull={onRepairHull} />
              )}
            </div>
          )}
          {concourse.activeTab === 'status' && (
            <StatusPanel
              captainName={concourse.captainName}
              customShipName={concourse.customShipName}
              shipName={concourse.currentShip.name}
              shipRole={concourse.currentShip.role}
              cannonCount={concourse.currentShip.cannonOffsets.length}
              maxFuel={trading.maxFuel}
              systemName={trading.systemName}
              economy={trading.economy}
              cargoUsed={concourse.cargoUsed}
              cargoCapacity={trading.cargoCapacity}
              cargoTier={trading.upgrades.cargoBayTier}
              maxHull={trading.maxHull}
              upgrades={trading.upgrades}
              heatStatus={concourse.securityView}
              view={concourse.statusView}
            />
          )}
        </div>

        <ConcourseFooter
          lastSavedAt={lastSavedAt}
          confirmReset={concourse.confirmReset}
          onSaveGame={onSaveGame}
          onRequestReset={() => concourse.setConfirmReset(true)}
          onConfirmReset={() => { concourse.setConfirmReset(false); onResetGame(); }}
          onCancelReset={() => concourse.setConfirmReset(false)}
        />
      </div>
    </FadeOverlay>
  );
};
