import * as THREE from 'three';
import {
  COMMERCIAL_ARRIVAL_APPROACH_SPEED_MPS,
  COMMERCIAL_DEPARTURE_SPEED_MPS,
  COMMERCIAL_DESPAWN_DISTANCE_M,
  COMMERCIAL_MAX_LIFESPAN_SEC,
  COMMERCIAL_MIN_LIFESPAN_SEC,
  COMMERCIAL_SPAWN_MAX_DIST_M,
  COMMERCIAL_SPAWN_MIN_DIST_M,
  COMMERCIAL_TRANSIT_SPEED_MPS,
  COMMERCIAL_TRANSIT_TURN_MAX_SEC,
  COMMERCIAL_TRANSIT_TURN_MIN_SEC,
  type CommercialBehavior,
  type CommercialPoiDestination,
  type CommercialRadarKind,
  buildCommercialVesselIdentity,
  pickCommercialPoiDestination,
} from './commercial';
import { getFactionSpec } from './factions';
import { attachFacetOutlines, createFlatMaterial } from './LowPolyHelpers';
import type { SystemLayoutPlan } from './systemLayout';
import type { FactionName, SalvageCommodityId } from './types';

export interface CommercialVessel {
  id: string;
  name: string;
  faction: FactionName;
  classification: string;
  radarKind: CommercialRadarKind;
  behavior: CommercialBehavior;
  destination: CommercialPoiDestination;
  cargoCommodityId: SalvageCommodityId;
  group: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  beaconMat: THREE.MeshBasicMaterial;
  beaconCadence: number;
  beaconPhase: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  quaternion: THREE.Quaternion;
  heading: THREE.Vector3;
  cruiseSpeed: number;
  turnTimer: number;
  behaviorTimer: number;
  holdTimer: number;
  age: number;
  maxLifespan: number;
  hull: number;
  maxHull: number;
  shield: number;
  maxShield: number;
  collisionRadius: number;
  hitFlashTimer: number;
  shieldRegenDelay: number;
  destroyed: boolean;
}

const _toPlayer = new THREE.Vector3();
const _toDest = new THREE.Vector3();
const _desiredDir = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _desiredVel = new THREE.Vector3();
const _lookPoint = new THREE.Vector3();
const _lookMat = new THREE.Matrix4();
const _targetQuat = new THREE.Quaternion();
const _turnQuat = new THREE.Quaternion();
const _pitchQuat = new THREE.Quaternion();
const _upAxis = new THREE.Vector3(0, 1, 0);

export class CommercialManager {
  public readonly group = new THREE.Group();
  public readonly vessels: CommercialVessel[] = [];

  private idCounter = 0;

  private buildFreighterMesh(faction: FactionName): {
    meshGroup: THREE.Group;
    bodyMat: THREE.MeshStandardMaterial;
    beaconMat: THREE.MeshBasicMaterial;
    beaconCadence: number;
  } {
    const spec = getFactionSpec(faction);
    const pal = spec.palette;
    const g = new THREE.Group();

    const bodyMat = createFlatMaterial(pal.hullHex, {
      roughness: 0.62,
      metalness: 0.38,
      emissive: 0x000000,
      emissiveIntensity: 1,
    });
    const armorMat = createFlatMaterial(pal.armorHex, {
      roughness: 0.36,
      metalness: 0.72,
    });
    const trimMat = createFlatMaterial(pal.trimHex, {
      roughness: 0.3,
      metalness: 0.76,
      emissive: pal.primaryGlowHex,
      emissiveIntensity: 0.2,
    });
    const canopyMat = createFlatMaterial(pal.windowHex, {
      roughness: 0.16,
      metalness: 0.85,
      emissive: pal.primaryGlowHex,
      emissiveIntensity: 0.58,
    });
    const thrusterMat = new THREE.MeshBasicMaterial({ color: pal.primaryGlowHex });
    const beaconMat = new THREE.MeshBasicMaterial({ color: pal.secondaryGlowHex });

    // 1. Primary spinal freighter truss & hull spine
    const spine = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 16.5), armorMat);
    spine.castShadow = true;
    attachFacetOutlines(spine, 0x050811, 14, 0.88);
    g.add(spine);

    // 2. Forward armored bridge prow
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 2.1, 4.4, 6), bodyMat);
    bridge.rotation.x = Math.PI / 2;
    bridge.scale.set(1.2, 0.72, 1.0);
    bridge.position.set(0, 0.65, -8.8);
    attachFacetOutlines(bridge, 0x050811, 14, 0.88);
    g.add(bridge);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 1.8), canopyMat);
    visor.position.set(0, 1.12, -9.5);
    g.add(visor);

    // 3. Modular cargo container bays (2x2 twin-bay pods with faction livery bands)
    for (const side of [-1, 1]) {
      for (const zOff of [-2.4, 3.0]) {
        const pod = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.55, 4.4), bodyMat);
        pod.position.set(side * 2.5, 0, zOff);
        pod.castShadow = true;
        attachFacetOutlines(pod, 0x050811, 14, 0.86);
        g.add(pod);

        const band = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.52, 3.6), trimMat);
        band.position.set(side * 2.5, 0.12, zOff);
        g.add(band);
      }

      // Lateral outrigger engine nacelles & thrusters
      const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.18, 4.6, 6), armorMat);
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(side * 2.4, -0.1, 7.6);
      attachFacetOutlines(nacelle, 0x050811, 14, 0.86);
      g.add(nacelle);

      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.68, 2.6, 5), thrusterMat);
      plume.rotation.x = Math.PI / 2;
      plume.position.set(side * 2.4, -0.1, 11.1);
      g.add(plume);
    }

    // 4. Dorsal comms mast & amber/faction anti-collision beacon
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.8, 0.45), armorMat);
    mast.position.set(0, 2.0, -7.8);
    g.add(mast);

    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), beaconMat);
    beacon.position.set(0, 3.0, -7.8);
    g.add(beacon);

    g.scale.setScalar(1.58);
    return {
      meshGroup: g,
      bodyMat,
      beaconMat,
      beaconCadence: Math.max(2.6, pal.beaconCadence * 0.82),
    };
  }

  private buildVeilAutonomousMesh(faction: FactionName): {
    meshGroup: THREE.Group;
    bodyMat: THREE.MeshStandardMaterial;
    beaconMat: THREE.MeshBasicMaterial;
    beaconCadence: number;
  } {
    const pal = getFactionSpec(faction).palette;
    const g = new THREE.Group();

    const bodyMat = createFlatMaterial(pal.hullHex, {
      roughness: 0.32,
      metalness: 0.82,
      emissive: 0x000000,
      emissiveIntensity: 1,
    });
    const darkMat = createFlatMaterial(pal.armorHex, {
      roughness: 0.24,
      metalness: 0.88,
    });
    const harmonicMat = createFlatMaterial(pal.primaryGlowHex, {
      roughness: 0.15,
      metalness: 0.65,
      emissive: pal.primaryGlowHex,
      emissiveIntensity: 0.85,
    });
    const beaconMat = new THREE.MeshBasicMaterial({ color: pal.secondaryGlowHex });

    // 1. Elongated crystalline obelisk core
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), bodyMat);
    core.scale.set(0.82, 0.72, 2.65);
    attachFacetOutlines(core, 0x050811, 14, 0.9);
    g.add(core);

    // 2. Canted hexagonal containment ring
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.46, 5, 6), darkMat);
    ring.rotation.x = 0.22;
    ring.rotation.z = Math.PI / 6;
    attachFacetOutlines(ring, 0x050811, 14, 0.88);
    g.add(ring);

    // 3. Three radial autonomous sensor pylons + glowing phase nodes
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const pylon = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3.8, 4), darkMat);
      pylon.position.set(Math.cos(ang) * 4.8, Math.sin(ang) * 4.8, 0.4);
      pylon.rotation.z = ang - Math.PI / 2;
      attachFacetOutlines(pylon, 0x050811, 14, 0.86);
      g.add(pylon);

      const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), harmonicMat);
      node.position.set(Math.cos(ang) * 6.5, Math.sin(ang) * 6.5, 0.4);
      g.add(node);
    }

    // 4. Rear harmonic drive flare + dorsal beacon
    const driveFlare = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), harmonicMat);
    driveFlare.scale.set(0.75, 0.75, 1.9);
    driveFlare.position.set(0, 0, 6.2);
    g.add(driveFlare);

    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), beaconMat);
    beacon.position.set(0, 2.45, 0);
    g.add(beacon);

    g.scale.setScalar(1.45);
    return {
      meshGroup: g,
      bodyMat,
      beaconMat,
      beaconCadence: pal.beaconCadence,
    };
  }

  public spawnCommercialVessel(
    playerPos: THREE.Vector3,
    playerForward: THREE.Vector3,
    faction: FactionName,
    layout: SystemLayoutPlan,
    rollSeed = Math.random()
  ): CommercialVessel {
    const serial = ++this.idCounter;
    const identity = buildCommercialVesselIdentity(faction, serial, rollSeed);

    const meshRes =
      identity.radarKind === 'unknown'
        ? this.buildVeilAutonomousMesh(faction)
        : this.buildFreighterMesh(faction);

    const fwd = playerForward.clone();
    if (fwd.lengthSq() < 0.001) fwd.set(0, 0, -1);
    fwd.normalize();

    const right = new THREE.Vector3().crossVectors(fwd, _upAxis);
    if (right.lengthSq() < 0.001) right.set(1, 0, 0);
    right.normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd).normalize();

    const flankSide = serial % 2 === 0 ? 1 : -1;
    const flankAngle = flankSide * (0.34 + rollSeed * 0.48);
    const spawnDist =
      COMMERCIAL_SPAWN_MIN_DIST_M +
      rollSeed * (COMMERCIAL_SPAWN_MAX_DIST_M - COMMERCIAL_SPAWN_MIN_DIST_M);

    const spawnPos = playerPos
      .clone()
      .addScaledVector(fwd, spawnDist * Math.cos(flankAngle))
      .addScaledVector(right, spawnDist * Math.sin(flankAngle))
      .addScaledVector(up, (rollSeed - 0.5) * 320);

    const destination = pickCommercialPoiDestination(layout, (rollSeed * 1.73) % 1);
    const behavior: CommercialBehavior =
      rollSeed < 0.48 ? 'transit' : rollSeed < 0.84 ? 'arrival' : 'departure';

    const destPos = new THREE.Vector3(
      destination.position.x,
      destination.position.y,
      destination.position.z
    );

    const heading = new THREE.Vector3();
    if (behavior === 'arrival') {
      heading.copy(destPos).sub(spawnPos);
      if (heading.lengthSq() < 1) heading.copy(fwd);
      heading.normalize();
    } else if (behavior === 'departure') {
      heading.copy(spawnPos).sub(destPos);
      if (heading.lengthSq() < 1) heading.copy(right).multiplyScalar(flankSide);
      heading.normalize();
    } else {
      // Cross-lane transit corridor roughly toward destination or tangential across forward cone
      heading
        .copy(destPos)
        .sub(spawnPos)
        .normalize()
        .multiplyScalar(0.55)
        .addScaledVector(right, -flankSide * 0.72)
        .addScaledVector(up, (rollSeed - 0.5) * 0.16)
        .normalize();
    }

    const cruiseSpeed =
      behavior === 'departure'
        ? COMMERCIAL_DEPARTURE_SPEED_MPS
        : behavior === 'arrival'
          ? COMMERCIAL_ARRIVAL_APPROACH_SPEED_MPS + 20
          : COMMERCIAL_TRANSIT_SPEED_MPS + (rollSeed - 0.5) * 18;

    const maxLifespan =
      COMMERCIAL_MIN_LIFESPAN_SEC +
      rollSeed * (COMMERCIAL_MAX_LIFESPAN_SEC - COMMERCIAL_MIN_LIFESPAN_SEC);
    const turnTimer =
      COMMERCIAL_TRANSIT_TURN_MIN_SEC +
      rollSeed * (COMMERCIAL_TRANSIT_TURN_MAX_SEC - COMMERCIAL_TRANSIT_TURN_MIN_SEC);

    _lookPoint.copy(spawnPos).add(heading);
    _lookMat.lookAt(spawnPos, _lookPoint, _upAxis);
    const baseQuat = new THREE.Quaternion().setFromRotationMatrix(_lookMat);

    meshRes.meshGroup.position.copy(spawnPos);
    meshRes.meshGroup.quaternion.copy(baseQuat);
    this.group.add(meshRes.meshGroup);

    const isUnknown = identity.radarKind === 'unknown';
    const maxHull = isUnknown ? 95 : 112;
    const maxShield = isUnknown ? 55 : faction === 'The Unaligned' ? 18 : 38;

    const vessel: CommercialVessel = {
      id: `comm-${serial}`,
      name: identity.name,
      faction,
      classification: identity.classification,
      radarKind: identity.radarKind,
      behavior,
      destination,
      cargoCommodityId: identity.cargoCommodityId,
      group: meshRes.meshGroup,
      bodyMat: meshRes.bodyMat,
      beaconMat: meshRes.beaconMat,
      beaconCadence: meshRes.beaconCadence,
      beaconPhase: serial * 0.7,
      position: meshRes.meshGroup.position,
      velocity: heading.clone().multiplyScalar(cruiseSpeed),
      quaternion: meshRes.meshGroup.quaternion,
      heading,
      cruiseSpeed,
      turnTimer,
      behaviorTimer: 26 + rollSeed * 18,
      holdTimer: 0,
      age: 0,
      maxLifespan,
      hull: maxHull,
      maxHull,
      shield: maxShield,
      maxShield,
      collisionRadius: isUnknown ? 15.0 : 18.5,
      hitFlashTimer: 0,
      shieldRegenDelay: 0,
      destroyed: false,
    };

    this.vessels.push(vessel);
    return vessel;
  }

  public damageVessel(
    vessel: CommercialVessel,
    amount: number
  ): { destroyed: boolean; shieldHit: boolean } {
    if (vessel.destroyed || amount <= 0) {
      return { destroyed: false, shieldHit: false };
    }
    vessel.shieldRegenDelay = 5.0;
    vessel.hitFlashTimer = 0.08;
    let remaining = amount;
    let shieldHit = false;
    if (vessel.shield > 0) {
      shieldHit = true;
      const absorbed = Math.min(vessel.shield, remaining);
      vessel.shield = Math.max(0, vessel.shield - absorbed);
      remaining -= absorbed;
    }
    if (remaining > 0) {
      vessel.hull = Math.max(0, vessel.hull - remaining);
    }

    vessel.bodyMat.emissive.setHex(
      shieldHit && remaining === 0
        ? vessel.radarKind === 'unknown'
          ? 0xc084fc
          : 0x34d399
        : 0xfbbf24
    );
    vessel.bodyMat.emissiveIntensity = 1.45;

    if (vessel.hull <= 0) {
      vessel.destroyed = true;
      vessel.group.visible = false;
      return { destroyed: true, shieldHit };
    }
    return { destroyed: false, shieldHit };
  }

  public update(dt: number, playerPos: THREE.Vector3): void {
    for (let i = this.vessels.length - 1; i >= 0; i--) {
      const v = this.vessels[i];
      if (v.destroyed) {
        this.group.remove(v.group);
        this.vessels.splice(i, 1);
        continue;
      }

      v.age += dt;
      v.beaconPhase += dt * v.beaconCadence;
      const pulse = Math.sin(v.beaconPhase) > 0.2 ? 1.0 : 0.25;
      v.beaconMat.color.setHex(getFactionSpec(v.faction).palette.secondaryGlowHex);
      v.beaconMat.color.multiplyScalar(pulse);

      if (v.hitFlashTimer > 0) {
        v.hitFlashTimer -= dt;
        if (v.hitFlashTimer <= 0) {
          v.bodyMat.emissive.setHex(0x000000);
          v.bodyMat.emissiveIntensity = 1;
        }
      }

      if (v.shieldRegenDelay > 0) {
        v.shieldRegenDelay -= dt;
      } else if (v.shield < v.maxShield) {
        v.shield = Math.min(v.maxShield, v.shield + 2.5 * dt);
      }

      _toPlayer.copy(playerPos).sub(v.position);
      const playerDist = _toPlayer.length();

      if (playerDist > COMMERCIAL_DESPAWN_DISTANCE_M || v.age > v.maxLifespan + 35) {
        v.destroyed = true;
        this.group.remove(v.group);
        this.vessels.splice(i, 1);
        continue;
      }

      // Transition to Departure when lifespan reaches limit
      if (v.behavior !== 'departure' && v.age >= v.maxLifespan) {
        v.behavior = 'departure';
        if (playerDist > 1) {
          v.heading.copy(v.position).sub(playerPos).normalize();
        }
      }

      let targetSpeed = v.cruiseSpeed;

      if (v.behavior === 'transit') {
        v.turnTimer -= dt;
        v.behaviorTimer -= dt;
        if (v.turnTimer <= 0) {
          v.turnTimer =
            COMMERCIAL_TRANSIT_TURN_MIN_SEC +
            Math.random() * (COMMERCIAL_TRANSIT_TURN_MAX_SEC - COMMERCIAL_TRANSIT_TURN_MIN_SEC);
          const yawAngle = (Math.random() < 0.5 ? -1 : 1) * (0.28 + Math.random() * 0.45);
          const pitchAngle = (Math.random() - 0.5) * 0.18;
          _turnQuat.setFromAxisAngle(_upAxis, yawAngle);
          _right.set(1, 0, 0).applyQuaternion(v.quaternion).normalize();
          _pitchQuat.setFromAxisAngle(_right, pitchAngle);
          v.heading.applyQuaternion(_turnQuat).applyQuaternion(_pitchQuat).normalize();
        }
        if (v.behaviorTimer <= 0) {
          v.behavior = Math.random() < 0.65 ? 'arrival' : 'departure';
          if (v.behavior === 'departure' && playerDist > 1) {
            v.heading.copy(v.position).sub(playerPos).normalize();
          }
        }
      } else if (v.behavior === 'arrival') {
        _toDest.set(
          v.destination.position.x - v.position.x,
          v.destination.position.y - v.position.y,
          v.destination.position.z - v.position.z
        );
        const destDist = _toDest.length();
        const clearance = destDist - v.destination.standoffRadius;

        if (destDist > 1) {
          v.heading.copy(_toDest).divideScalar(destDist);
        }

        if (clearance <= 120) {
          // Smooth standoff hold/slow pass near POI before departing
          targetSpeed = 38;
          v.holdTimer += dt;
          if (v.holdTimer >= 6.5) {
            v.behavior = 'departure';
            if (destDist > 1) {
              v.heading.copy(v.position).sub(
                _toDest.set(
                  v.destination.position.x,
                  v.destination.position.y,
                  v.destination.position.z
                )
              );
              if (v.heading.lengthSq() > 1) v.heading.normalize();
              else v.heading.set(0, 0, -1);
            }
          }
        } else if (clearance < 1200) {
          const frac = Math.max(0, Math.min(1, clearance / 1200));
          targetSpeed = 48 + frac * (COMMERCIAL_ARRIVAL_APPROACH_SPEED_MPS + 20 - 48);
        } else {
          targetSpeed = COMMERCIAL_ARRIVAL_APPROACH_SPEED_MPS + 22;
        }
      } else {
        // Departure: maintain outbound heading & accelerate smoothly out of range
        targetSpeed = COMMERCIAL_DEPARTURE_SPEED_MPS;
      }

      _desiredDir.copy(v.heading).normalize();
      _lookPoint.copy(v.position).add(_desiredDir);
      _lookMat.lookAt(v.position, _lookPoint, _upAxis);
      _targetQuat.setFromRotationMatrix(_lookMat);
      v.quaternion.slerp(_targetQuat, 1 - Math.exp(-1.15 * dt)).normalize();

      _forward.set(0, 0, -1).applyQuaternion(v.quaternion).normalize();
      _desiredVel.copy(_forward).multiplyScalar(targetSpeed);
      v.velocity.lerp(_desiredVel, 1 - Math.exp(-1.8 * dt));
      v.position.addScaledVector(v.velocity, dt);
    }
  }

  public getActiveCount(): number {
    let count = 0;
    for (const v of this.vessels) {
      if (!v.destroyed) count++;
    }
    return count;
  }

  public reset(): void {
    for (const v of this.vessels) {
      this.group.remove(v.group);
    }
    this.vessels.length = 0;
  }
}
