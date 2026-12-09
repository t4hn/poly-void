import * as THREE from 'three';
import { getApproachCommsHail, getStationArchetypeLabel } from './factions';
import type { MassLockBody } from './flightMath';
import { Station } from './Station';
import { DEFAULT_STATION_STRUCTURE_ID, STRUCTURE_REGISTRY } from './stationServices';
import type { SystemLayoutPlan } from './systemLayout';
import {
  HIDEOUT_CONFIG,
  getSystemHideoutPlacement,
  isStructureDiscovered,
} from './hideoutStructures';
import {
  OUTPOST_CONFIG,
  getSystemOutpostPlacement,
  resolveDockedStructureForSystem,
} from './systemStructures';
import type {
  FactionName,
  NavWaypointSummary,
  StarSystem,
  StationArchetype,
  StationMeshVariant,
  StationStructureId,
  TargetInfo,
  Vec3Like,
} from './types';

export interface DockingBayTransformView {
  readonly position: THREE.Vector3;
  readonly outwardNormal: THREE.Vector3;
}

/**
 * Minimal 3D station interface owned by SystemStructureManager.
 * Satisfied by `Station` in production and lightweight fakes in unit tests.
 */
export interface StructureInstanceLike {
  readonly group: THREE.Object3D;
  name: string;
  collisionRadius: number;
  configure(
    faction: FactionName,
    archetype: StationArchetype,
    stationName?: string,
    meshVariant?: StationMeshVariant
  ): void;
  update(dt: number, cameraPos?: THREE.Vector3): void;
  getDockingBayWorldTransform(): {
    position: THREE.Vector3;
    outwardNormal: THREE.Vector3;
  };
  getDockingBayWorldTransformInto(
    posOut: THREE.Vector3,
    normalOut: THREE.Vector3
  ): void;
  setBeaconsLit?(lit: boolean): void;
  dispose(): void;
}

export type StructureFactory = (
  position: THREE.Vector3,
  faction: FactionName,
  archetype: StationArchetype,
  meshVariant: StationMeshVariant
) => StructureInstanceLike;

export interface StructureApproachHail {
  readonly banner: string;
  readonly durationSec: number;
  readonly spoken: string | null;
}

export interface StructurePlacementPlan {
  readonly structureId: StationStructureId;
  readonly displayName: string;
  readonly faction: FactionName;
  readonly archetype: StationArchetype;
  readonly meshVariant: StationMeshVariant;
  readonly position: Vec3Like;
  readonly lookTarget: Vec3Like;
  readonly subtitle: string;
  readonly waypointId: string;
  readonly radarMainId: string;
  readonly radarBayId: string;
  readonly undockClearanceM: number;
  readonly approachHailRangeM: number;
  readonly hailRequiresNearest: boolean;
  readonly autoDockAlert: string;
  readonly dockingTargetName?: string;
  readonly hiddenUntilDiscovered?: boolean;
  readonly detectionRangeM?: number;
}

export interface StructureBuilderSpec {
  readonly structureId: StationStructureId;
  readonly waypointId: string;
  readonly radarMainId: string;
  readonly radarBayId: string;
  readonly undockClearanceM: number;
  readonly approachHailRangeM: number;
  readonly hailRequiresNearest: boolean;
  readonly autoDockAlert: string;
  readonly dockingTargetName?: string;
  readonly hiddenUntilDiscovered?: boolean;
  readonly detectionRangeM?: number;
  readonly buildPlacement: (
    system: StarSystem,
    layout: SystemLayoutPlan,
    rng?: () => number,
    outpostPosition?: Vec3Like | null
  ) => StructurePlacementPlan | null;
  readonly buildDisplayName: (system: StarSystem) => string;
  readonly buildSubtitle: (system: StarSystem) => string;
  readonly buildApproachHail: (
    system: StarSystem,
    factionReputation: number
  ) => StructureApproachHail | null;
}

export interface StructureWaypointEntry {
  readonly id: string;
  readonly name: string;
  readonly kind: TargetInfo['kind'];
  readonly wpKind: NavWaypointSummary['kind'];
  readonly subtitle: string;
  readonly faction: FactionName;
  readonly structureId: StationStructureId;
  readonly pos: Vec3Like;
}

export interface StructureRadarEntry {
  readonly id: string;
  readonly kind: 'station' | 'bay';
  readonly structureId: StationStructureId;
  readonly pos: Vec3Like;
}

export interface LiveStructureRecord {
  readonly structureId: StationStructureId;
  readonly station: StructureInstanceLike;
  readonly position: THREE.Vector3;
  name: string;
  faction: FactionName;
  subtitle: string;
  collisionRadius: number;
  readonly waypointId: string;
  readonly radarMainId: string;
  readonly radarBayId: string;
  readonly undockClearanceM: number;
  readonly approachHailRangeM: number;
  readonly hailRequiresNearest: boolean;
  readonly autoDockAlert: string;
  readonly dockingTargetName?: string;
  readonly hiddenUntilDiscovered: boolean;
  readonly detectionRangeM: number;
  discovered: boolean;
  approachHailed: boolean;
  /** Reused bay transform view updated in place with zero allocations. */
  getBayWorldTransform: () => DockingBayTransformView;
}

export interface NearestStructureMatch<T> {
  structureId: StationStructureId;
  record: T;
  distanceMeters: number;
}

export interface StructureSpatialDescriptor {
  readonly structureId: StationStructureId;
  readonly waypointId: string;
  readonly name: string;
  readonly position: Vec3Like;
  readonly collisionRadius: number;
}

export interface StructureWaypointDescriptor {
  readonly structureId: StationStructureId;
  readonly waypointId: string;
  readonly name: string;
  readonly subtitle: string;
  readonly faction: FactionName;
  readonly bayPosition: Vec3Like;
}

export interface StructureRadarInput {
  readonly structureId: StationStructureId;
  readonly radarMainId: string;
  readonly radarBayId: string;
  readonly position: Vec3Like;
  readonly bayPosition: Vec3Like;
}

/**
 * Canonical evaluation & waypoint order for charted/public dockable in-system structures.
 * Primary orbital station is always first so tie-breaks and nav indexing remain stable.
 */
export const STRUCTURE_TYPE_ORDER: readonly StationStructureId[] = [
  'orbital_station',
  'customs_outpost',
] as const;

/**
 * Complete instantiation order including covert/discoverable structures.
 * Preserves `STRUCTURE_TYPE_ORDER` prefix for deterministic tie-breaks.
 */
export const ALL_STRUCTURE_TYPE_ORDER: readonly StationStructureId[] = [
  ...STRUCTURE_TYPE_ORDER,
  'smuggler_hideout',
] as const;

/**
 * Data-driven structure builder table keyed by `StationStructureId`.
 * Adding a future structure type requires registering it in `stationServices.ts`,
 * adding its placement rule + mesh variant, and adding one entry here—no engine edits.
 */
export const STRUCTURE_BUILDERS: Readonly<Record<StationStructureId, StructureBuilderSpec>> = {
  orbital_station: {
    structureId: 'orbital_station',
    waypointId: 'station-bay',
    radarMainId: 'station-main',
    radarBayId: 'station-bay',
    undockClearanceM: 128,
    approachHailRangeM: 4500,
    hailRequiresNearest: false,
    autoDockAlert: 'AUTO-DOCK ENGAGED — GUIDING TO BAY',
    dockingTargetName: undefined,
    buildDisplayName: (system) => system.stationName,
    buildSubtitle: (system) =>
      `${getStationArchetypeLabel(system.stationArchetype)} · ${system.faction}`,
    buildPlacement: (system, layout) => {
      const stPos = layout.stationPosition;
      const facing = layout.stationBayFacing;
      return {
        structureId: 'orbital_station',
        displayName: system.stationName,
        faction: system.faction,
        archetype: system.stationArchetype,
        meshVariant: STRUCTURE_REGISTRY.orbital_station.meshVariant,
        position: { x: stPos.x, y: stPos.y, z: stPos.z },
        lookTarget: {
          x: stPos.x + facing.x,
          y: stPos.y + facing.y,
          z: stPos.z + facing.z,
        },
        subtitle: `${getStationArchetypeLabel(system.stationArchetype)} · ${system.faction}`,
        waypointId: 'station-bay',
        radarMainId: 'station-main',
        radarBayId: 'station-bay',
        undockClearanceM: 128,
        approachHailRangeM: 4500,
        hailRequiresNearest: false,
        autoDockAlert: 'AUTO-DOCK ENGAGED — GUIDING TO BAY',
        dockingTargetName: undefined,
      };
    },
    buildApproachHail: (system, factionReputation) => {
      const hail = getApproachCommsHail(system, factionReputation);
      return {
        banner: hail.banner,
        durationSec: 4.2,
        spoken: hail.spoken,
      };
    },
  },
  customs_outpost: {
    structureId: 'customs_outpost',
    waypointId: 'customs-outpost-bay',
    radarMainId: 'customs-outpost-main',
    radarBayId: 'customs-outpost-bay',
    undockClearanceM: OUTPOST_CONFIG.undockClearanceM,
    approachHailRangeM: OUTPOST_CONFIG.dockApproachHailRangeM,
    hailRequiresNearest: true,
    autoDockAlert: 'AUTO-DOCK ENGAGED — CUSTOMS OUTPOST BAY',
    dockingTargetName: 'Customs Outpost',
    buildDisplayName: (system) =>
      `${system.name.toUpperCase()} CUSTOMS OUTPOST // ${system.faction.toUpperCase()}`,
    buildSubtitle: (system) => `Customs Outpost · ${system.faction}`,
    buildPlacement: (system, layout, rng) => {
      const outpostPlacement = getSystemOutpostPlacement(system, layout, rng);
      if (!outpostPlacement) return null;
      return {
        structureId: 'customs_outpost',
        displayName: outpostPlacement.hudName,
        faction: system.faction,
        archetype: system.stationArchetype,
        meshVariant: STRUCTURE_REGISTRY.customs_outpost.meshVariant,
        position: {
          x: outpostPlacement.position.x,
          y: outpostPlacement.position.y,
          z: outpostPlacement.position.z,
        },
        lookTarget: {
          x: outpostPlacement.bayFacingTarget.x,
          y: outpostPlacement.bayFacingTarget.y,
          z: outpostPlacement.bayFacingTarget.z,
        },
        subtitle: `Customs Outpost · ${system.faction}`,
        waypointId: 'customs-outpost-bay',
        radarMainId: 'customs-outpost-main',
        radarBayId: 'customs-outpost-bay',
        undockClearanceM: OUTPOST_CONFIG.undockClearanceM,
        approachHailRangeM: OUTPOST_CONFIG.dockApproachHailRangeM,
        hailRequiresNearest: true,
        autoDockAlert: 'AUTO-DOCK ENGAGED — CUSTOMS OUTPOST BAY',
        dockingTargetName: 'Customs Outpost',
      };
    },
    buildApproachHail: (system) => ({
      banner: `${system.faction.toUpperCase()} CUSTOMS OUTPOST — DOCK TO SETTLE WARRANTS`,
      durationSec: 3.6,
      spoken: null,
    }),
  },
  smuggler_hideout: {
    structureId: 'smuggler_hideout',
    waypointId: 'smuggler-hideout-bay',
    radarMainId: 'smuggler-hideout-main',
    radarBayId: 'smuggler-hideout-bay',
    undockClearanceM: HIDEOUT_CONFIG.undockClearanceM,
    approachHailRangeM: 0,
    hailRequiresNearest: true,
    autoDockAlert: "AUTO-DOCK ENGAGED — SMUGGLER'S HIDEOUT BAY",
    dockingTargetName: "Smuggler's Hideout",
    hiddenUntilDiscovered: true,
    detectionRangeM: HIDEOUT_CONFIG.detectionRangeM,
    buildDisplayName: (system) =>
      `${system.name.toUpperCase()} SMUGGLER'S HIDEOUT // UNCHARTED`,
    buildSubtitle: (system) => `Smuggler's Hideout · ${system.faction}`,
    buildPlacement: (system, layout, rng, outpostPosition) => {
      const hideoutPlacement = getSystemHideoutPlacement(
        system,
        layout,
        outpostPosition ?? null,
        rng
      );
      if (!hideoutPlacement) return null;
      return {
        structureId: 'smuggler_hideout',
        displayName: hideoutPlacement.hudName,
        faction: system.faction,
        archetype: system.stationArchetype,
        meshVariant: STRUCTURE_REGISTRY.smuggler_hideout.meshVariant,
        position: {
          x: hideoutPlacement.position.x,
          y: hideoutPlacement.position.y,
          z: hideoutPlacement.position.z,
        },
        lookTarget: {
          x: hideoutPlacement.bayFacingTarget.x,
          y: hideoutPlacement.bayFacingTarget.y,
          z: hideoutPlacement.bayFacingTarget.z,
        },
        subtitle: `Smuggler's Hideout · ${system.faction}`,
        waypointId: 'smuggler-hideout-bay',
        radarMainId: 'smuggler-hideout-main',
        radarBayId: 'smuggler-hideout-bay',
        undockClearanceM: HIDEOUT_CONFIG.undockClearanceM,
        approachHailRangeM: 0,
        hailRequiresNearest: true,
        autoDockAlert: "AUTO-DOCK ENGAGED — SMUGGLER'S HIDEOUT BAY",
        dockingTargetName: "Smuggler's Hideout",
        hiddenUntilDiscovered: true,
        detectionRangeM: HIDEOUT_CONFIG.detectionRangeM,
      };
    },
    buildApproachHail: () => null,
  },
};

function dist3(a: Vec3Like, b: Vec3Like): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/**
 * Pure deterministic planner returning every dockable structure to instantiate
 * in `system` along with its exact 3D position, bay look-target, and metadata.
 */
export function planSystemStructures(
  system: StarSystem,
  layout: SystemLayoutPlan,
  rng?: () => number
): StructurePlacementPlan[] {
  const plans: StructurePlacementPlan[] = [];
  let outpostPos: Vec3Like | null = null;
  for (const structureId of ALL_STRUCTURE_TYPE_ORDER) {
    const plan = STRUCTURE_BUILDERS[structureId].buildPlacement(system, layout, rng, outpostPos);
    if (plan) {
      if (plan.structureId === 'customs_outpost') {
        outpostPos = plan.position;
      }
      plans.push(plan);
    }
  }
  return plans;
}

/**
 * Pure nearest-structure selector using center-to-ship distance with strict `<`.
 * Equidistant edge cases favor the earlier structure (`orbital_station` first).
 * Optionally writes into a caller-supplied `out` object to avoid allocation.
 */
export function selectNearestStructure<
  T extends { readonly structureId: StationStructureId; readonly position: Vec3Like },
>(
  shipPosition: Vec3Like,
  structures: readonly T[],
  out?: NearestStructureMatch<T>
): NearestStructureMatch<T> | null {
  if (structures.length === 0) return null;

  let best = structures[0];
  let bestDist = dist3(shipPosition, best.position);

  for (let i = 1; i < structures.length; i++) {
    const candidate = structures[i];
    const d = dist3(shipPosition, candidate.position);
    if (d < bestDist) {
      best = candidate;
      bestDist = d;
    }
  }

  if (out) {
    out.structureId = best.structureId;
    out.record = best;
    out.distanceMeters = bestDist;
    return out;
  }

  return {
    structureId: best.structureId,
    record: best,
    distanceMeters: bestDist,
  };
}

/** Pure mass-lock body list builder for dockable structures. */
export function buildStructureMassLockBodies(
  structures: readonly StructureSpatialDescriptor[]
): MassLockBody[] {
  return structures.map((s) => ({
    id: s.waypointId,
    name: s.name,
    kind: 'bay' as const,
    position: s.position,
    surfaceRadius: s.collisionRadius,
  }));
}

/** Pure waypoint descriptor list builder (`station-bay` first, then secondary structures). */
export function buildStructureWaypointEntries(
  structures: readonly StructureWaypointDescriptor[]
): StructureWaypointEntry[] {
  return structures.map((s) => ({
    id: s.waypointId,
    name: s.name,
    kind: 'bay',
    wpKind: 'station',
    subtitle: s.subtitle,
    faction: s.faction,
    structureId: s.structureId,
    pos: s.bayPosition,
  }));
}

/** Pure radar descriptor list builder (`main` + `bay` blips for every structure). */
export function buildStructureRadarEntries(
  structures: readonly StructureRadarInput[]
): StructureRadarEntry[] {
  const entries: StructureRadarEntry[] = [];
  for (const s of structures) {
    entries.push(
      {
        id: s.radarMainId,
        kind: 'station',
        structureId: s.structureId,
        pos: s.position,
      },
      {
        id: s.radarBayId,
        kind: 'bay',
        structureId: s.structureId,
        pos: s.bayPosition,
      }
    );
  }
  return entries;
}

const defaultStructureFactory: StructureFactory = (
  position,
  faction,
  archetype,
  meshVariant
) => new Station(position, faction, archetype, meshVariant);

interface InternalStructureEntry {
  record: LiveStructureRecord;
  bayPosition: THREE.Vector3;
  bayOutwardNormal: THREE.Vector3;
  bayView: DockingBayTransformView;
  massLockBody: MassLockBody;
  waypointEntry: StructureWaypointEntry;
  radarMainEntry: StructureRadarEntry;
  radarBayEntry: StructureRadarEntry;
}

/**
 * Owns all live dockable structures for the current star system:
 * creation, orientation, per-frame animation/strobes, spatial lookups,
 * radar/waypoint/mass-lock descriptors, approach hail flags, and disposal.
 */
export class SystemStructureManager {
  public readonly group = new THREE.Group();

  private readonly factory: StructureFactory;
  private entries: InternalStructureEntry[] = [];
  private liveRecords: LiveStructureRecord[] = [];
  private discoveredRecords: LiveStructureRecord[] = [];
  private byId = new Map<StationStructureId, InternalStructureEntry>();
  private byWaypointId = new Map<string, InternalStructureEntry>();
  private massLockCache: MassLockBody[] = [];
  private radarEntriesCache: StructureRadarEntry[] = [];

  /**
   * Reused scratch result returned by `getNearestDockable`.
   * Valid only until the next `getNearestDockable` or `load`/`dispose` call.
   */
  private nearestScratch: NearestStructureMatch<LiveStructureRecord> | null = null;

  constructor(factory: StructureFactory = defaultStructureFactory) {
    this.factory = factory;
  }

  private rebuildDiscoveredCaches(): void {
    this.discoveredRecords.length = 0;
    this.radarEntriesCache.length = 0;
    for (let i = 0; i < this.entries.length; i++) {
      const entry = this.entries[i];
      if (!entry.record.discovered) continue;
      this.discoveredRecords.push(entry.record);
      this.radarEntriesCache.push(entry.radarMainEntry, entry.radarBayEntry);
    }
  }

  /**
   * Disposes all structures from the previous system and creates + orients
   * all dockable structures defined for `system` and `layout`.
   */
  public load(
    system: StarSystem,
    layout: SystemLayoutPlan,
    rng?: () => number,
    discoveredStructures?: readonly string[]
  ): readonly LiveStructureRecord[] {
    this.dispose();

    const plans = planSystemStructures(system, layout, rng);
    for (const plan of plans) {
      const worldPos = new THREE.Vector3(plan.position.x, plan.position.y, plan.position.z);
      const station = this.factory(
        worldPos,
        plan.faction,
        plan.archetype,
        plan.meshVariant
      );
      station.configure(
        plan.faction,
        plan.archetype,
        plan.displayName,
        plan.meshVariant
      );
      station.group.position.copy(worldPos);
      station.group.lookAt(plan.lookTarget.x, plan.lookTarget.y, plan.lookTarget.z);
      station.group.updateMatrixWorld(true);
      this.group.add(station.group);

      const bayPosition = new THREE.Vector3();
      const bayOutwardNormal = new THREE.Vector3(0, 0, 1);
      const bayView: DockingBayTransformView = {
        position: bayPosition,
        outwardNormal: bayOutwardNormal,
      };
      station.getDockingBayWorldTransformInto(bayPosition, bayOutwardNormal);

      const hiddenUntilDiscovered = Boolean(plan.hiddenUntilDiscovered);
      const discovered =
        !hiddenUntilDiscovered ||
        isStructureDiscovered(discoveredStructures, system.id, plan.structureId);
      station.setBeaconsLit?.(discovered);

      const record: LiveStructureRecord = {
        structureId: plan.structureId,
        station,
        position: station.group.position,
        name: station.name,
        faction: plan.faction,
        subtitle: plan.subtitle,
        collisionRadius: station.collisionRadius,
        waypointId: plan.waypointId,
        radarMainId: plan.radarMainId,
        radarBayId: plan.radarBayId,
        undockClearanceM: plan.undockClearanceM,
        approachHailRangeM: plan.approachHailRangeM,
        hailRequiresNearest: plan.hailRequiresNearest,
        autoDockAlert: plan.autoDockAlert,
        dockingTargetName: plan.dockingTargetName,
        hiddenUntilDiscovered,
        detectionRangeM: plan.detectionRangeM ?? 0,
        discovered,
        approachHailed: false,
        getBayWorldTransform: () => {
          station.getDockingBayWorldTransformInto(bayPosition, bayOutwardNormal);
          return bayView;
        },
      };

      const massLockBody: MassLockBody = {
        id: plan.waypointId,
        name: record.name,
        kind: 'bay',
        position: record.position,
        surfaceRadius: record.collisionRadius,
      };

      const waypointEntry: StructureWaypointEntry = {
        id: plan.waypointId,
        name: record.name,
        kind: 'bay',
        wpKind: 'station',
        subtitle: record.subtitle,
        faction: record.faction,
        structureId: record.structureId,
        pos: bayPosition,
      };

      const radarMainEntry: StructureRadarEntry = {
        id: plan.radarMainId,
        kind: 'station',
        structureId: record.structureId,
        pos: record.position,
      };

      const radarBayEntry: StructureRadarEntry = {
        id: plan.radarBayId,
        kind: 'bay',
        structureId: record.structureId,
        pos: bayPosition,
      };

      const internal: InternalStructureEntry = {
        record,
        bayPosition,
        bayOutwardNormal,
        bayView,
        massLockBody,
        waypointEntry,
        radarMainEntry,
        radarBayEntry,
      };

      this.entries.push(internal);
      this.liveRecords.push(record);
      this.byId.set(plan.structureId, internal);
      this.byWaypointId.set(plan.waypointId, internal);
      this.massLockCache.push(massLockBody);
    }

    this.rebuildDiscoveredCaches();
    return this.liveRecords;
  }

  /** Syncs persisted discovery flags onto currently loaded structures (e.g. save load). */
  public syncDiscoveredStructures(
    systemId: string,
    discoveredStructures?: readonly string[]
  ): void {
    let changed = false;
    for (let i = 0; i < this.entries.length; i++) {
      const rec = this.entries[i].record;
      if (!rec.hiddenUntilDiscovered) continue;
      const shouldBeDiscovered = isStructureDiscovered(
        discoveredStructures,
        systemId,
        rec.structureId
      );
      if (rec.discovered !== shouldBeDiscovered) {
        rec.discovered = shouldBeDiscovered;
        rec.station.setBeaconsLit?.(shouldBeDiscovered);
        changed = true;
      }
    }
    if (changed) {
      this.rebuildDiscoveredCaches();
    }
  }

  /** Explicitly reveals a hidden structure (lights beacons and unlocks nav/radar/docking). */
  public markDiscovered(structureId: StationStructureId): boolean {
    const entry = this.byId.get(structureId);
    if (!entry || entry.record.discovered) return false;
    entry.record.discovered = true;
    entry.record.station.setBeaconsLit?.(true);
    this.rebuildDiscoveredCaches();
    return true;
  }

  /**
   * Checks whether the ship has flown within sensor range of any undiscovered
   * hidden structure in `systemId`. Marks at most one structure discovered and
   * returns it, or `null` if none triggered (zero allocations per frame).
   */
  public evaluateDiscovery(
    shipPosition: Vec3Like,
    systemId: string,
    discoveredStructures?: readonly string[]
  ): LiveStructureRecord | null {
    for (let i = 0; i < this.entries.length; i++) {
      const rec = this.entries[i].record;
      if (!rec.hiddenUntilDiscovered || rec.discovered || rec.detectionRangeM <= 0) {
        continue;
      }
      if (isStructureDiscovered(discoveredStructures, systemId, rec.structureId)) {
        rec.discovered = true;
        rec.station.setBeaconsLit?.(true);
        this.rebuildDiscoveredCaches();
        continue;
      }
      if (dist3(shipPosition, rec.position) <= rec.detectionRangeM) {
        rec.discovered = true;
        rec.station.setBeaconsLit?.(true);
        this.rebuildDiscoveredCaches();
        return rec;
      }
    }
    return null;
  }

  /**
   * Re-applies metadata/visual config to currently loaded structures when
   * same-system state syncs without changing systems.
   */
  public reconfigure(system: StarSystem): void {
    for (const entry of this.entries) {
      const builder = STRUCTURE_BUILDERS[entry.record.structureId];
      const nextName = builder.buildDisplayName(system);
      const nextSubtitle = builder.buildSubtitle(system);
      const meshVariant = STRUCTURE_REGISTRY[entry.record.structureId].meshVariant;
      entry.record.station.configure(
        system.faction,
        system.stationArchetype,
        nextName,
        meshVariant
      );
      entry.record.name = entry.record.station.name;
      entry.record.faction = system.faction;
      entry.record.subtitle = nextSubtitle;
      entry.record.collisionRadius = entry.record.station.collisionRadius;
      entry.massLockBody.name = entry.record.name;
      entry.massLockBody.surfaceRadius = entry.record.collisionRadius;
      entry.waypointEntry = {
        id: entry.record.waypointId,
        name: entry.record.name,
        kind: 'bay',
        wpKind: 'station',
        subtitle: entry.record.subtitle,
        faction: entry.record.faction,
        structureId: entry.record.structureId,
        pos: entry.bayPosition,
      };
    }
  }

  /** Advances spin, strobes, approach beacons, and distant landmark cues for all live structures. */
  public update(dt: number, cameraPosition?: THREE.Vector3): void {
    for (let i = 0; i < this.entries.length; i++) {
      this.entries[i].record.station.update(dt, cameraPosition);
    }
  }

  /** Releases all geometries, materials, and scene children owned by every live structure. */
  public dispose(): void {
    for (let i = 0; i < this.entries.length; i++) {
      const station = this.entries[i].record.station;
      this.group.remove(station.group);
      station.dispose();
    }
    this.entries = [];
    this.liveRecords = [];
    this.discoveredRecords = [];
    this.byId.clear();
    this.byWaypointId.clear();
    this.massLockCache = [];
    this.radarEntriesCache = [];
    this.nearestScratch = null;
  }

  /** Returns all live structure records in canonical order (`orbital_station` first). */
  public getStructures(): readonly LiveStructureRecord[] {
    return this.liveRecords;
  }

  /** Returns the live structure for `structureId`, or `null` if not present in this system. */
  public getStructure(structureId: StationStructureId): LiveStructureRecord | null {
    return this.byId.get(structureId)?.record ?? null;
  }

  /**
   * Returns the live structure for `structureId`, falling back to the primary
   * structure (`orbital_station`) if unavailable—matching prior engine behavior.
   */
  public getStructureOrPrimary(structureId: StationStructureId): LiveStructureRecord {
    const found =
      this.byId.get(structureId)?.record ??
      this.byId.get(DEFAULT_STATION_STRUCTURE_ID)?.record ??
      this.liveRecords[0];
    if (!found) {
      throw new Error('SystemStructureManager has no loaded structures');
    }
    return found;
  }

  /** Resolves a saved or requested docked structure against the current system. */
  public resolveDockedStructure(
    system: StarSystem,
    requestedStructureId: StationStructureId
  ): LiveStructureRecord {
    const resolvedId = resolveDockedStructureForSystem(system, requestedStructureId);
    return this.getStructureOrPrimary(resolvedId);
  }

  /**
   * Finds the nearest dockable structure by center-to-ship distance (strict `<`).
   * IMPORTANT: Returns a REUSED scratch object valid only until the next call
   * to `getNearestDockable`, `load`, or `dispose`.
   */
  public getNearestDockable(
    shipPosition: Vec3Like
  ): NearestStructureMatch<LiveStructureRecord> {
    const candidates =
      this.discoveredRecords.length > 0 ? this.discoveredRecords : this.liveRecords;
    if (candidates.length === 0) {
      throw new Error('SystemStructureManager has no loaded structures');
    }
    if (!this.nearestScratch) {
      this.nearestScratch = {
        structureId: candidates[0].structureId,
        record: candidates[0],
        distanceMeters: 0,
      };
    }
    const result = selectNearestStructure(shipPosition, candidates, this.nearestScratch);
    return result!;
  }

  /** Returns the primary orbital station's world position (for title camera, lighting, spawn bounds). */
  public getPrimaryPosition(): THREE.Vector3 {
    return this.getStructureOrPrimary(DEFAULT_STATION_STRUCTURE_ID).position;
  }

  /** Returns the world position of a live structure by id, or `null` if absent. */
  public getAnchorPosition(structureId: StationStructureId): THREE.Vector3 | null {
    return this.byId.get(structureId)?.record.position ?? null;
  }

  /** Convenience helper returning the Customs Outpost anchor position when present. */
  public getOutpostPosition(): THREE.Vector3 | null {
    return this.getAnchorPosition('customs_outpost');
  }

  /** Returns pre-built mass-lock body descriptors for every live structure (zero allocation). */
  public getMassLockBodies(): readonly MassLockBody[] {
    return this.massLockCache;
  }

  /** Appends all live structure mass-lock bodies into `target` (zero allocation). */
  public appendMassLockBodies(target: MassLockBody[]): void {
    for (let i = 0; i < this.massLockCache.length; i++) {
      target.push(this.massLockCache[i]);
    }
  }

  /** Refreshes world bay positions and returns discovered waypoint descriptors in canonical order. */
  public getWaypointEntries(): StructureWaypointEntry[] {
    const list: StructureWaypointEntry[] = [];
    for (let i = 0; i < this.entries.length; i++) {
      const entry = this.entries[i];
      if (!entry.record.discovered) continue;
      entry.record.getBayWorldTransform();
      list.push(entry.waypointEntry);
    }
    return list;
  }

  /** Looks up a discovered structure's waypoint/target descriptor by waypoint id (refreshes bay transform). */
  public getTargetEntry(waypointId: string): StructureWaypointEntry | null {
    const entry = this.byWaypointId.get(waypointId);
    if (!entry || !entry.record.discovered) return null;
    entry.record.getBayWorldTransform();
    return entry.waypointEntry;
  }

  /** Refreshes world bay positions and returns reused radar descriptors for discovered structures. */
  public getRadarEntries(): readonly StructureRadarEntry[] {
    for (let i = 0; i < this.entries.length; i++) {
      if (!this.entries[i].record.discovered) continue;
      this.entries[i].record.getBayWorldTransform();
    }
    return this.radarEntriesCache;
  }

  /** Returns all live dockable collision bodies. */
  public getCollisionBodies(): readonly LiveStructureRecord[] {
    return this.liveRecords;
  }

  /** Returns the optional HUD docking target override label for `structureId`. */
  public getDockingTargetName(structureId: StationStructureId): string | undefined {
    return STRUCTURE_BUILDERS[structureId].dockingTargetName;
  }

  /** Resets per-system approach hail flags on every live structure. */
  public resetApproachHails(): void {
    for (let i = 0; i < this.entries.length; i++) {
      this.entries[i].record.approachHailed = false;
    }
  }

  /**
   * Checks whether any un-hailed structure should transmit an approach comms hail
   * on this frame. Preserves exact canonical precedence (`orbital_station` checked
   * before secondary structures, firing at most one hail per frame).
   */
  public evaluateApproachHail(
    system: StarSystem,
    shipPosition: Vec3Like,
    nearestStructureId: StationStructureId,
    factionReputation: number
  ): StructureApproachHail | null {
    for (let i = 0; i < this.entries.length; i++) {
      const rec = this.entries[i].record;
      if (!rec.discovered || rec.approachHailed || rec.approachHailRangeM <= 0) continue;
      if (rec.hailRequiresNearest && nearestStructureId !== rec.structureId) continue;
      const dist = dist3(shipPosition, rec.position);
      if (dist <= rec.approachHailRangeM) {
        rec.approachHailed = true;
        return STRUCTURE_BUILDERS[rec.structureId].buildApproachHail(
          system,
          factionReputation
        );
      }
    }
    return null;
  }
}
