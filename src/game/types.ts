export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type CameraMode = 'cockpit' | 'chase';

export type HudThemeId = 'cobalt' | 'amber' | 'emerald' | 'crimson' | 'violet';

export type VisualQuality = 'low' | 'medium' | 'high';

export type SecurityLevel = 'High Security' | 'Medium Security' | 'Low Security' | 'Anarchy';

export type CombatRank =
  | 'Harmless'
  | 'Mostly Harmless'
  | 'Poor'
  | 'Average'
  | 'Above Average'
  | 'Competent'
  | 'Dangerous'
  | 'Deadly'
  | 'ELITE';

export type TargetKind =
  | 'station'
  | 'bay'
  | 'planet'
  | 'star'
  | 'asteroid_belt'
  | 'asteroid'
  | 'canister'
  | 'shuttle'
  | 'patrol'
  | 'commercial'
  | 'unknown'
  | 'pirate'
  | 'comet'
  | 'nebula'
  | 'derelict';

export type StellarClass = 'standard' | 'black_hole' | 'pulsar';

export type StarTypeId =
  | 'red_dwarf'
  | 'orange_star'
  | 'yellow_star'
  | 'blue_giant'
  | 'red_giant'
  | 'white_dwarf'
  | 'black_hole'
  | 'pulsar';

export interface BinaryCompanionSpec {
  starType: 'red_dwarf' | 'orange_star' | 'white_dwarf';
  label: string;
  shortLabel: string;
  radiusMeters: number;
  coreColorHex: number;
  coronaColorHex: number;
  cssColor: string;
  orbitRadiusMeters: number;
  orbitPhaseRad: number;
  orbitInclinationRad: number;
  orbitAngularSpeed: number;
}

export type SpaceAnomalyType = 'comet' | 'nebula' | 'derelict';

export type PlanetArchetype = 'terrestrial' | 'arid' | 'volcanic' | 'gas_giant';

export type FactionName =
  | 'The Terran Directorate'
  | 'The Auroran Assembly'
  | 'The Veil'
  | 'The Elysian Commonwealth'
  | 'The Corellian Bloc'
  | 'The Reach Federation'
  | 'The Unaligned';

export type StationArchetype =
  | 'coriolis'
  | 'torus'
  | 'refinery'
  | 'biosphere'
  | 'freeport';

export type ServiceId =
  | 'market'
  | 'outfitting'
  | 'shipyard'
  | 'repair'
  | 'refuel'
  | 'contracts'
  | 'security'
  | 'blackMarket';

export type StationStructureId = 'orbital_station' | 'customs_outpost' | 'smuggler_hideout';

export type StationDockStyle = 'coriolis_bay' | 'outpost_bay' | 'smuggler_hideout';

export type StationMeshVariant = 'archetype' | 'customs_outpost' | 'smuggler_hideout';

export interface StationStructureSpec {
  id: StationStructureId;
  label: string;
  services: readonly ServiceId[];
  dockStyle: StationDockStyle;
  meshVariant: StationMeshVariant;
  concourseTabLabel?: string;
  headerLabel?: string;
  hudServicesLabel?: string;
}

export type EconomyType =
  | 'Rich Industrial'
  | 'Poor Industrial'
  | 'Rich Agricultural'
  | 'Poor Agricultural'
  | 'Mining'
  | 'High-Tech';

export type SalvageCommodityId =
  | 'palladium'
  | 'titanium'
  | 'platinum'
  | 'alloys'
  | 'machinery'
  | 'luxury_goods'
  | 'precious_metals'
  | 'volatile_isotopes'
  | 'cybernetics'
  | 'munitions'
  | 'veil_resonators'
  | 'narcotics'
  | 'forbidden_relics'
  | 'encrypted_ai_cores';

export type ShipClassId = 'courier' | 'cobra_mk3' | 'asp_explorer' | 'python_corvette';

export interface ShipClassSpec {
  id: ShipClassId;
  name: string;
  role: string;
  description: string;
  price: number;
  tradeInValue: number;
  baseCargoCapacity: number;
  maxFuelLY: number;
  baseHull: number;
  baseShield: number;
  maxSpeedMps: number;
  turnRateMultiplier: number;
  laserDamageMultiplier: number;
  heatPerShotMultiplier: number;
  cannonOffsets: number[];
  chaseDistance: number;
  chaseHeight: number;
  minTechLevel: number;
  allowedEconomies: EconomyType[] | null;
}

export interface ShipUpgrades {
  cargoBayTier: number;
  pulseLaserMk2: boolean;
  shieldBooster: boolean;
  fuelScoop: boolean;
}

export interface StarSystem {
  id: string;
  index: number;
  name: string;
  x: number; // light years
  y: number; // light years
  sunColorHex: number;
  sunCoronaHex: number;
  sunLightHex: number;
  sunCssColor: string;
  techLevel: number; // 1..12
  economy: EconomyType;
  securityLevel: SecurityLevel;
  inhabitants: FactionName;
  faction: FactionName;
  stationArchetype: StationArchetype;
  stationName: string;
  structureId?: StationStructureId;
  stellarClass: StellarClass;
  starType?: StarTypeId;
  binaryCompanion?: BinaryCompanionSpec | null;
  anomalyType: SpaceAnomalyType | null;
  anomalyName?: string;
  anomalyPaletteHex?: number;
  sectorSeed?: number;
}

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface NavWaypointSummary {
  id: string;
  name: string;
  kind:
    | 'station'
    | 'planet'
    | 'star'
    | 'asteroid_belt'
    | 'patrol'
    | 'commercial'
    | 'unknown'
    | 'pirate'
    | 'comet'
    | 'nebula'
    | 'derelict';
  distanceMeters: number;
  subtitle: string;
}

export interface DockingAlignment {
  distanceMeters: number;
  speedMps: number;
  lateralOffset: number;
  facingAngleDeg: number;
  corridorAngleDeg: number;
  isSpeedSafe: boolean;
  isCorridorAligned: boolean;
  isOrientationAligned: boolean;
  isReadyToDock: boolean;
  isInsideBay: boolean;
  statusLabel: string;
}

export interface TargetInfo {
  id: string;
  name: string;
  kind: TargetKind;
  distanceMeters: number;
  bearingDot: number;
  screenX: number;
  screenY: number;
  onScreen: boolean;
  edgeX: number;
  edgeY: number;
  edgeAngleDeg: number;
  hullPct?: number;
  shieldPct?: number;
  bountyCr?: number;
  faction?: FactionName;
  classification?: string;
  flightPhase?: 'Transit' | 'Arrival' | 'Departure';
  structureId?: StationStructureId;
  leadScreenX?: number;
  leadScreenY?: number;
  leadOnScreen?: boolean;
}

export interface ScreenHostileMarker {
  id: string;
  name: string;
  distanceMeters: number;
  screenX: number;
  screenY: number;
  hullPct: number;
  shieldPct: number;
  isLocked: boolean;
}

export interface RadarBlip {
  id: string;
  kind: TargetKind;
  rx: number;
  rz: number;
  ry: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  isDocked: boolean;
  speedMps: number;
  maxSpeedMps: number;
  throttle: number; // -0.35 to 1.0
  cruiseActive: boolean;
  canEngageCruise: boolean;
  massLockBodyName: string | null;
  hull: number;
  maxHull: number;
  shield: number;
  maxShield: number;
  weaponHeat: number; // 0 to 1
  credits: number;
  cargoUsed: number;
  cargoCapacity: number;
  fuel: number; // 0 to 7.0 LY
  maxFuel: number;
  currentSystemId: string;
  currentSystemName: string;
  currentSystemEconomy: EconomyType;
  currentSystemSecurity: SecurityLevel;
  currentSystemFaction: FactionName;
  currentStationArchetype: StationArchetype;
  currentStationName: string;
  dockedStructureId?: StationStructureId;
  dockingTargetName?: string;
  currentStellarClass: StellarClass;
  currentAnomalyType: SpaceAnomalyType | null;
  currentAnomalyName: string | null;
  gravityPullPct: number;
  selectedJumpSystemName: string | null;
  selectedJumpDistanceLY: number | null;
  canJumpSelected: boolean;
  autoDockActive: boolean;
  canAutoDock: boolean;
  hyperspaceCountdown: number | null; // 3.0 down to 0
  hyperspaceFlash: number; // 0 to 1
  isScoopingFuel: boolean;
  sunDistanceMeters: number;
  shipId: ShipClassId;
  shipName: string;
  captainName: string;
  customShipName: string;
  upgrades: ShipUpgrades;
  asteroidsCleared: number;
  pirateKills: number;
  combatRank: CombatRank;
  activePirateCount: number;
  activePatrolCount: number;
  activeCommercialCount: number;
  hostileMarkers: ScreenHostileMarker[];
  distanceFlownKm: number;
  invertPitch: boolean;
  mouseSteerEnabled: boolean;
  mouseSteerActive: boolean;
  gimbalLocked: boolean;
  cameraMode: CameraMode;
  visualQuality: VisualQuality;
  muted: boolean;
  volume: number;
  voiceEnabled: boolean;
  target: TargetInfo | null;
  waypoints: NavWaypointSummary[];
  lockedWaypointId: string;
  docking: DockingAlignment;
  alertMessage: string | null;
  activeContracts: Contract[];
  bountyHeat: number;
  patrolScanHail: PatrolScanHail | null;
}

export interface PatrolScanFlaggedItem {
  commodityId: string;
  commodityName: string;
  quantity: number;
  estimatedValue: number;
}

export interface PatrolScanHail {
  patrolId: string;
  patrolName: string;
  faction: FactionName;
  securityLevel: SecurityLevel;
  timeRemainingSec: number;
  totalDurationSec: number;
  flaggedItems: PatrolScanFlaggedItem[];
  hasContraband: boolean;
  bountyHeat: number;
  estimatedFineCr: number;
  heatDeltaIfCaught: number;
  reasonLabel: string;
}

export type ContractType = 'haulage' | 'bounty' | 'mining' | 'survey';

export type ContractStatus = 'active' | 'ready' | 'completed';

export interface Contract {
  id: string;
  type: ContractType;
  title: string;
  description: string;
  issuerSystemId: string;
  issuerSystemName: string;
  issuerFaction?: FactionName;
  signatureTag?: string;
  targetSystemId: string;
  targetSystemName: string;
  distanceLY: number;
  commodityId?: string;
  commodityName?: string;
  bountyTargetName?: string;
  bountyArchetypeIndex?: number;
  targetCount: number;
  progress: number;
  rewardCredits: number;
  status: ContractStatus;
}

export type CommodityCategory =
  | 'Provisions'
  | 'Materials'
  | 'Industrial'
  | 'High-Tech & Luxuries'
  | 'Contraband';

export type CommodityLegality = 'legal' | 'contraband';

export interface CommodityMarketItem {
  id: string;
  name: string;
  unit: string;
  basePrice: number;
  price: number;
  stock: number;
  category: CommodityCategory;
  trend: 'up' | 'down' | 'flat';
  legality?: CommodityLegality;
  factionSpecialty?: FactionName;
  specialtyNote?: string;
}

export interface VisitedMarketRecord {
  systemId: string;
  systemName: string;
  economy: EconomyType;
  recordedAt: number;
  prices: Record<string, number>;
  stocks: Record<string, number>;
}

export type CargoManifest = Record<string, number>;

export interface TradingState {
  credits: number;
  cargoCapacity: number;
  cargo: CargoManifest;
  avgCostBasis: Record<string, number>;
  fuel: number;
  maxFuel: number;
  hull: number;
  maxHull: number;
  pirateKills: number;
  shipId?: ShipClassId;
  captainName?: string;
  customShipName?: string;
  upgrades: ShipUpgrades;
  systemId: string;
  systemName: string;
  economy: EconomyType;
  techLevel: number;
  faction?: FactionName;
  stationArchetype?: StationArchetype;
  structureId?: StationStructureId;
  securityLevel?: SecurityLevel;
  bountyHeat?: number;
  market: CommodityMarketItem[];
  availableContracts?: Contract[];
  activeContracts?: Contract[];
  contractsSystemId?: string;
  completedContractsCount?: number;
  discoveredSystemIds?: string[];
  discoveredStructures?: string[];
  visitedMarkets?: Record<string, VisitedMarketRecord>;
  factionReputation?: Partial<Record<FactionName, number>>;
  factionHostility?: Partial<Record<FactionName, number>>;
  careerFlightSec?: number;
}
