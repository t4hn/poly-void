import { useEffect, useMemo, useState } from 'react';
import { deriveSystemSecurityLevel } from '../../game/combat';
import {
  type ConcourseCategoryFilter,
  type ConcourseTabDef,
  type StationTab,
  buildBlackMarketExchangeView,
  buildContractsBoardView,
  buildMarketExchangeView,
  buildOutfittingView,
  buildRefuelRepairView,
  buildSecurityClearanceView,
  buildShipyardCardsView,
  buildStatusPanelView,
  deriveConcourseTabs,
  resolveConcourseFreeportFlag,
} from '../../game/concourseView';
import { getActiveContracts, getAvailableContracts } from '../../game/contracts';
import {
  getFactionSpec,
  getFactionStanding,
  getStationArchetypeLabel,
} from '../../game/factions';
import { sanitizeCaptainName, sanitizeShipCustomName } from '../../game/identity';
import { getShipClassSpec } from '../../game/ships';
import {
  DEFAULT_STATION_STRUCTURE_ID,
  getStationServices,
  getStationStructureSpec,
  hasStationService,
  structureHasMarket,
} from '../../game/stationServices';
import { getCargoUsed } from '../../game/trading';
import type { ServiceId, StarSystem, TradingState } from '../../game/types';

export interface UseConcourseStateParams {
  trading: TradingState;
  currentSystem: StarSystem;
  selectedRouteDestSystem: StarSystem | null;
  onTabSwitch?: () => void;
}

export function useConcourseState({
  trading,
  currentSystem,
  selectedRouteDestSystem,
  onTabSwitch,
}: UseConcourseStateParams) {
  const [activeTab, setActiveTab] = useState<StationTab>('market');
  const [categoryFilter, setCategoryFilter] = useState<ConcourseCategoryFilter>('All');
  const [confirmReset, setConfirmReset] = useState(false);

  const structureId =
    trading.structureId ?? currentSystem.structureId ?? DEFAULT_STATION_STRUCTURE_ID;
  const structureSpec = getStationStructureSpec(structureId);

  const services: ServiceId[] = useMemo(
    () =>
      getStationServices(
        {
          structureId,
          stationArchetype: currentSystem.stationArchetype,
          faction: currentSystem.faction,
        },
        currentSystem
      ),
    [currentSystem, structureId]
  );

  const isFreeport = useMemo(
    () => (structureHasMarket(structureSpec) ? resolveConcourseFreeportFlag(currentSystem) : false),
    [currentSystem, structureSpec]
  );

  const currentShip = getShipClassSpec(trading.shipId);
  const captainName = sanitizeCaptainName(trading.captainName);
  const customShipName = sanitizeShipCustomName(trading.customShipName);
  const cargoUsed = getCargoUsed(trading.cargo);
  const factionSpec = getFactionSpec(currentSystem.faction);
  const factionStanding = getFactionStanding(
    currentSystem.faction,
    trading.factionReputation?.[currentSystem.faction] ?? 0
  );
  const stationArchetypeLabel = getStationArchetypeLabel(currentSystem.stationArchetype);
  const systemSecurity = deriveSystemSecurityLevel(trading.economy, trading.techLevel);

  const securityView = useMemo(
    () =>
      buildSecurityClearanceView(trading.bountyHeat ?? 0, trading.credits, isFreeport, structureId),
    [trading.bountyHeat, trading.credits, isFreeport, structureId]
  );

  const marketView = useMemo(
    () =>
      buildMarketExchangeView({
        trading,
        currentSystem,
        selectedRouteDestSystem,
        categoryFilter,
        isFreeport,
        blackMarketEnabled: hasStationService(services, 'blackMarket'),
      }),
    [trading, currentSystem, selectedRouteDestSystem, categoryFilter, isFreeport, services]
  );

  const blackMarketView = useMemo(
    () =>
      !structureHasMarket(structureSpec) && hasStationService(services, 'blackMarket')
        ? buildBlackMarketExchangeView({
            trading,
            currentSystem,
            selectedRouteDestSystem,
          })
        : null,
    [trading, currentSystem, selectedRouteDestSystem, structureSpec, services]
  );

  const activeContracts = getActiveContracts(trading);
  const availableContracts = getAvailableContracts(trading);
  const contractsView = useMemo(
    () =>
      buildContractsBoardView({
        activeContracts,
        availableContracts,
        systemId: trading.systemId,
        currentFaction: currentSystem.faction,
        cargo: trading.cargo,
        factionReputation: trading.factionReputation,
        contractBonusRate: factionStanding.contractBonusRate,
      }),
    [
      activeContracts,
      availableContracts,
      trading.systemId,
      currentSystem.faction,
      trading.cargo,
      trading.factionReputation,
      factionStanding.contractBonusRate,
    ]
  );

  const shipyardCards = useMemo(
    () =>
      buildShipyardCardsView({
        currentShipId: trading.shipId,
        upgrades: trading.upgrades,
        credits: trading.credits,
        cargoUsed,
        system: currentSystem,
        shipyardRebateRate: factionStanding.shipyardRebateRate,
      }),
    [
      trading.shipId,
      trading.upgrades,
      trading.credits,
      cargoUsed,
      currentSystem,
      factionStanding.shipyardRebateRate,
    ]
  );

  const outfittingView = useMemo(
    () =>
      buildOutfittingView({
        shipId: trading.shipId,
        upgrades: trading.upgrades,
        credits: trading.credits,
        shipyardRebateRate: factionStanding.shipyardRebateRate,
      }),
    [trading.shipId, trading.upgrades, trading.credits, factionStanding.shipyardRebateRate]
  );

  const refuelRepairView = useMemo(
    () =>
      buildRefuelRepairView({
        fuel: trading.fuel,
        maxFuel: trading.maxFuel,
        hull: trading.hull,
        maxHull: trading.maxHull,
        credits: trading.credits,
        discountRate: factionStanding.discountRate,
      }),
    [
      trading.fuel,
      trading.maxFuel,
      trading.hull,
      trading.maxHull,
      trading.credits,
      factionStanding.discountRate,
    ]
  );

  const statusView = useMemo(
    () =>
      buildStatusPanelView({
        economy: trading.economy,
        techLevel: trading.techLevel,
        pirateKills: trading.pirateKills,
        cargo: trading.cargo,
        avgCostBasis: trading.avgCostBasis,
        market: trading.market,
        currentFaction: currentSystem.faction,
        factionReputation: trading.factionReputation,
      }),
    [
      trading.economy,
      trading.techLevel,
      trading.pirateKills,
      trading.cargo,
      trading.avgCostBasis,
      trading.market,
      currentSystem.faction,
      trading.factionReputation,
    ]
  );

  const tabs: ConcourseTabDef[] = useMemo(
    () =>
      deriveConcourseTabs({
        services,
        activeContractsCount: activeContracts.length,
        claimableCount: contractsView.claimableCount,
        structureId,
      }),
    [services, activeContracts.length, contractsView.claimableCount, structureId]
  );

  useEffect(() => {
    if (!tabs.some((tab) => tab.id === activeTab)) {
      setActiveTab(tabs[0]?.id ?? 'status');
    }
  }, [tabs, activeTab]);

  const handleSelectTab = (tabId: StationTab) => {
    if (activeTab !== tabId) {
      onTabSwitch?.();
      setActiveTab(tabId);
    }
  };

  return {
    activeTab,
    handleSelectTab,
    categoryFilter,
    setCategoryFilter,
    confirmReset,
    setConfirmReset,
    structureId,
    services,
    tabs,
    isFreeport,
    currentShip,
    captainName,
    customShipName,
    cargoUsed,
    factionSpec,
    factionStanding,
    stationArchetypeLabel,
    systemSecurity,
    securityView,
    marketView,
    blackMarketView,
    contractsView,
    shipyardCards,
    outfittingView,
    refuelRepairView,
    statusView,
  };
}
