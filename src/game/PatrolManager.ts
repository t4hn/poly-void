import * as THREE from 'three';
import { getFactionSpec } from './factions';
import { attachFacetOutlines, createFlatMaterial } from './LowPolyHelpers';
import {
  PATROL_CRUISE_SPEED_MPS,
  PATROL_DESPAWN_DISTANCE_M,
  PATROL_MAX_LIFESPAN_SEC,
  PATROL_MIN_LIFESPAN_SEC,
  PATROL_SPAWN_MAX_DIST_M,
  PATROL_SPAWN_MIN_DIST_M,
  PATROL_TURN_MAX_INTERVAL_SEC,
  PATROL_TURN_MIN_INTERVAL_SEC,
  PATROL_UNIT_SCAN_COOLDOWN_SEC,
  buildPatrolVesselName,
  getPatrolWingOffset,
} from './patrols';
import { computeLeadInterceptPoint } from './combat';
import { OUTPOST_CONFIG } from './systemStructures';
import type { FactionName } from './types';

export interface PatrolShip {
  id: string;
  wingId: string;
  name: string;
  faction: FactionName;
  slotIndex: number;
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
  age: number;
  maxLifespan: number;
  departing: boolean;
  hostileToPlayer: boolean;
  scannedPlayer: boolean;
  scanCooldownRemainingSec: number;
  fireTimer: number;
  fireCooldown: number;
  laserDamage: number;
  maneuverMode: 'patrol' | 'attack' | 'breakaway';
  maneuverTimer: number;
  strafeSign: number;
  hull: number;
  maxHull: number;
  shield: number;
  maxShield: number;
  collisionRadius: number;
  hitFlashTimer: number;
  shieldRegenDelay: number;
  destroyed: boolean;
}

export interface PatrolLaserBolt {
  active: boolean;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  damage: number;
}

const PATROL_BOLT_POOL_SIZE = 18;
const PATROL_BOLT_SPEED = 510;
const PATROL_BOLT_LIFETIME = 2.1;

const _toPlayer = new THREE.Vector3();
const _desiredDir = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _desiredVel = new THREE.Vector3();
const _lookPoint = new THREE.Vector3();
const _lookMat = new THREE.Matrix4();
const _targetQuat = new THREE.Quaternion();
const _turnQuat = new THREE.Quaternion();
const _pitchQuat = new THREE.Quaternion();
const _upAxis = new THREE.Vector3(0, 1, 0);

export class PatrolManager {
  public readonly group = new THREE.Group();
  public readonly patrols: PatrolShip[] = [];
  public readonly enemyBolts: PatrolLaserBolt[] = [];

  private idCounter = 0;
  private wingCounter = 0;
  private readonly boltCoreMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  private readonly boltGlowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  constructor() {
    const coreGeo = new THREE.BoxGeometry(0.18, 0.18, 8.2);
    const glowGeo = new THREE.BoxGeometry(0.54, 0.54, 9.0);
    for (let i = 0; i < PATROL_BOLT_POOL_SIZE; i++) {
      const boltGroup = new THREE.Group();
      boltGroup.add(
        new THREE.Mesh(coreGeo, this.boltCoreMat),
        new THREE.Mesh(glowGeo, this.boltGlowMat)
      );
      boltGroup.visible = false;
      this.group.add(boltGroup);
      this.enemyBolts.push({
        active: false,
        mesh: boltGroup,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        damage: 9,
      });
    }
  }

  private buildPatrolMesh(faction: FactionName): {
    meshGroup: THREE.Group;
    bodyMat: THREE.MeshStandardMaterial;
    beaconMat: THREE.MeshBasicMaterial;
    beaconCadence: number;
  } {
    const spec = getFactionSpec(faction);
    const pal = spec.palette;

    const g = new THREE.Group();

    const bodyMat = createFlatMaterial(pal.hullHex, {
      roughness: 0.56,
      metalness: 0.45,
      emissive: 0x000000,
      emissiveIntensity: 1,
    });
    const armorMat = createFlatMaterial(pal.armorHex, {
      roughness: 0.34,
      metalness: 0.72,
    });
    const trimMat = createFlatMaterial(pal.trimHex, {
      roughness: 0.28,
      metalness: 0.78,
      emissive: pal.primaryGlowHex,
      emissiveIntensity: 0.22,
    });
    const canopyMat = createFlatMaterial(pal.windowHex, {
      roughness: 0.16,
      metalness: 0.85,
      emissive: pal.primaryGlowHex,
      emissiveIntensity: 0.65,
    });
    const thrusterMat = new THREE.MeshBasicMaterial({ color: pal.primaryGlowHex });
    const beaconMat = new THREE.MeshBasicMaterial({ color: pal.secondaryGlowHex });

    // 1. Primary hull: faceted hexagonal patrol fuselage
    const hullGeo = new THREE.CylinderGeometry(1.15, 2.35, 13.6, 6);
    hullGeo.rotateX(Math.PI / 2);
    hullGeo.scale(1.25, 0.54, 1.0);
    const hull = new THREE.Mesh(hullGeo, bodyMat);
    hull.castShadow = true;
    attachFacetOutlines(hull, 0x050811, 14, 0.88);
    g.add(hull);

    // 2. Nose prow wedge + twin forward sensor prongs
    const prowGeo = new THREE.ConeGeometry(1.32, 3.8, 4);
    prowGeo.rotateX(-Math.PI / 2);
    prowGeo.rotateZ(Math.PI / 4);
    prowGeo.scale(1.15, 0.48, 1.0);
    const prow = new THREE.Mesh(prowGeo, armorMat);
    prow.position.set(0, -0.04, -8.3);
    attachFacetOutlines(prow, 0x050811, 14, 0.88);
    g.add(prow);

    // 3. Swept patrol wings + faction livery accent stripes + engine nacelles
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.34, 4.4), armorMat);
      wing.position.set(side * 3.4, -0.08, 1.4);
      wing.rotation.y = side * -0.26;
      wing.rotation.z = side * -0.06;
      attachFacetOutlines(wing, 0x050811, 14, 0.86);
      g.add(wing);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.42, 0.85), trimMat);
      stripe.position.set(side * 3.3, 0.04, 0.85);
      stripe.rotation.y = side * -0.26;
      stripe.rotation.z = side * -0.06;
      g.add(stripe);

      const prong = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 3.2), trimMat);
      prong.position.set(side * 1.15, -0.1, -7.2);
      g.add(prong);

      const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 4.2, 6), armorMat);
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(side * 1.55, 0.14, 5.2);
      attachFacetOutlines(nacelle, 0x050811, 14, 0.86);
      g.add(nacelle);

      const plume = new THREE.Mesh(new THREE.ConeGeometry(0.48, 2.3, 5), thrusterMat);
      plume.rotation.x = Math.PI / 2;
      plume.position.set(side * 1.55, 0.14, 8.2);
      g.add(plume);
    });

    // 4. Dorsal authority stabilizer fin + beacon strobe
    const dorsalFin = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.9, 3.8), armorMat);
    dorsalFin.position.set(0, 1.35, 3.6);
    dorsalFin.rotation.x = 0.24;
    attachFacetOutlines(dorsalFin, 0x050811, 14, 0.88);
    g.add(dorsalFin);

    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), beaconMat);
    beacon.position.set(0, 2.32, 4.05);
    g.add(beacon);

    // 5. Armored cockpit bridge
    const canopy = new THREE.Mesh(new THREE.OctahedronGeometry(1.02, 0), canopyMat);
    canopy.scale.set(0.86, 0.48, 1.95);
    canopy.position.set(0, 0.68, -2.0);
    attachFacetOutlines(canopy, 0x050811, 14, 0.88);
    g.add(canopy);

    const scale = 1.48;
    g.scale.setScalar(scale);
    return {
      meshGroup: g,
      bodyMat,
      beaconMat,
      beaconCadence: pal.beaconCadence,
    };
  }

  public spawnPatrolWing(
    playerPos: THREE.Vector3,
    playerForward: THREE.Vector3,
    faction: FactionName,
    formationSize: number,
    rollSeed = Math.random(),
    anchorPos?: THREE.Vector3 | null
  ): PatrolShip[] {
    const count = Math.max(1, Math.min(3, Math.floor(formationSize)));
    const wingSerial = ++this.wingCounter;
    const wingId = `wing-${wingSerial}`;

    const fwd = playerForward.clone();
    if (fwd.lengthSq() < 0.001) fwd.set(0, 0, -1);
    fwd.normalize();

    const right = new THREE.Vector3().crossVectors(fwd, _upAxis);
    if (right.lengthSq() < 0.001) right.set(1, 0, 0);
    right.normalize();
    const up = new THREE.Vector3().crossVectors(right, fwd).normalize();

    const flankSide = wingSerial % 2 === 0 ? 1 : -1;
    let leaderSpawnPos: THREE.Vector3;
    let cruiseHeading: THREE.Vector3;

    if (anchorPos) {
      // Anchor patrol wing around the system's Customs Outpost perimeter, sweeping toward the flight lane
      const orbitAngle = rollSeed * Math.PI * 2 + wingSerial * 1.1;
      const orbitDist =
        OUTPOST_CONFIG.patrolOutpostSpawnMinDistM +
        rollSeed *
          (OUTPOST_CONFIG.patrolOutpostSpawnMaxDistM - OUTPOST_CONFIG.patrolOutpostSpawnMinDistM);
      leaderSpawnPos = anchorPos
        .clone()
        .add(
          new THREE.Vector3(
            Math.cos(orbitAngle) * orbitDist,
            (rollSeed - 0.5) * 240,
            Math.sin(orbitAngle) * orbitDist
          )
        );
      const toLane = playerPos.clone().sub(leaderSpawnPos);
      if (toLane.lengthSq() < 1) {
        toLane.set(-Math.sin(orbitAngle), 0, Math.cos(orbitAngle));
      }
      toLane.normalize();
      const tangent = new THREE.Vector3(-toLane.z, 0, toLane.x).multiplyScalar(flankSide * 0.45);
      cruiseHeading = toLane.add(tangent).normalize();
    } else {
      // Place formation 1.75 - 2.85 km ahead/flanking player so it crosses visible space cleanly
      const flankAngle = flankSide * (0.28 + rollSeed * 0.45);
      const spawnDist =
        PATROL_SPAWN_MIN_DIST_M + rollSeed * (PATROL_SPAWN_MAX_DIST_M - PATROL_SPAWN_MIN_DIST_M);

      leaderSpawnPos = playerPos
        .clone()
        .addScaledVector(fwd, spawnDist * Math.cos(flankAngle))
        .addScaledVector(right, spawnDist * Math.sin(flankAngle))
        .addScaledVector(up, (rollSeed - 0.5) * 260);

      // Choose a gentle tangential patrol heading across the player's forward sector
      cruiseHeading = right
        .clone()
        .multiplyScalar(-flankSide * 0.82)
        .addScaledVector(fwd, (rollSeed - 0.35) * 0.65)
        .addScaledVector(up, (rollSeed - 0.5) * 0.14)
        .normalize();
    }

    const cruiseSpeed = PATROL_CRUISE_SPEED_MPS + (rollSeed - 0.5) * 20;
    const maxLifespan =
      PATROL_MIN_LIFESPAN_SEC +
      rollSeed * (PATROL_MAX_LIFESPAN_SEC - PATROL_MIN_LIFESPAN_SEC);
    const turnTimer =
      PATROL_TURN_MIN_INTERVAL_SEC +
      rollSeed * (PATROL_TURN_MAX_INTERVAL_SEC - PATROL_TURN_MIN_INTERVAL_SEC);

    _lookPoint.copy(leaderSpawnPos).add(cruiseHeading);
    _lookMat.lookAt(leaderSpawnPos, _lookPoint, _upAxis);
    const baseQuat = new THREE.Quaternion().setFromRotationMatrix(_lookMat);

    const wingRight = new THREE.Vector3(1, 0, 0).applyQuaternion(baseQuat).normalize();
    const wingUp = new THREE.Vector3(0, 1, 0).applyQuaternion(baseQuat).normalize();
    const wingFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(baseQuat).normalize();

    const spawned: PatrolShip[] = [];
    for (let slotIndex = 0; slotIndex < count; slotIndex++) {
      const { meshGroup, bodyMat, beaconMat, beaconCadence } = this.buildPatrolMesh(faction);
      const offset = getPatrolWingOffset(slotIndex);

      const pos = leaderSpawnPos
        .clone()
        .addScaledVector(wingRight, offset.x)
        .addScaledVector(wingUp, offset.y)
        .addScaledVector(wingFwd, -offset.z);

      meshGroup.position.copy(pos);
      meshGroup.quaternion.copy(baseQuat);
      this.group.add(meshGroup);

      const id = `patrol-${++this.idCounter}`;
      const ship: PatrolShip = {
        id,
        wingId,
        name: buildPatrolVesselName(faction, wingSerial, slotIndex, count),
        faction,
        slotIndex,
        group: meshGroup,
        bodyMat,
        beaconMat,
        beaconCadence,
        beaconPhase: slotIndex * 0.9,
        position: meshGroup.position,
        velocity: cruiseHeading.clone().multiplyScalar(cruiseSpeed),
        quaternion: meshGroup.quaternion,
        heading: cruiseHeading.clone(),
        cruiseSpeed,
        turnTimer,
        age: 0,
        maxLifespan,
        departing: false,
        hostileToPlayer: false,
        scannedPlayer: false,
        scanCooldownRemainingSec: 0,
        fireTimer: 0.9,
        fireCooldown: 0.62,
        laserDamage: 9,
        maneuverMode: 'patrol',
        maneuverTimer: 7,
        strafeSign: slotIndex % 2 === 0 ? 1 : -1,
        hull: 92,
        maxHull: 92,
        shield: 70,
        maxShield: 70,
        collisionRadius: 15.5,
        hitFlashTimer: 0,
        shieldRegenDelay: 0,
        destroyed: false,
      };
      this.patrols.push(ship);
      spawned.push(ship);
    }

    return spawned;
  }

  public setWingHostile(wingId: string, hostile: boolean): void {
    for (const p of this.patrols) {
      if (p.destroyed) continue;
      if (p.wingId === wingId) {
        p.hostileToPlayer = hostile;
        p.departing = false;
        p.maneuverMode = hostile ? 'attack' : 'patrol';
        p.maneuverTimer = 7;
      }
    }
  }

  public markWingScanned(wingId: string): void {
    for (const p of this.patrols) {
      if (p.wingId === wingId) {
        p.scannedPlayer = true;
        p.scanCooldownRemainingSec = PATROL_UNIT_SCAN_COOLDOWN_SEC;
      }
    }
  }

  private firePatrolLaser(patrol: PatrolShip, aimTarget: THREE.Vector3): void {
    const slot = this.enemyBolts.find((b) => !b.active);
    if (!slot) return;

    _forward.set(0, 0, -1).applyQuaternion(patrol.quaternion).normalize();
    _desiredDir.copy(aimTarget).sub(patrol.position).normalize();
    _desiredDir.x += (Math.random() - 0.5) * 0.04;
    _desiredDir.y += (Math.random() - 0.5) * 0.04;
    _desiredDir.z += (Math.random() - 0.5) * 0.04;
    _desiredDir.normalize();

    slot.active = true;
    slot.life = 0;
    slot.damage = patrol.laserDamage;
    slot.pos.copy(patrol.position).addScaledVector(_forward, 7.5);
    slot.vel
      .copy(_desiredDir)
      .multiplyScalar(PATROL_BOLT_SPEED)
      .addScaledVector(patrol.velocity, 0.25);

    _lookPoint.copy(slot.pos).add(_desiredDir);
    _lookMat.lookAt(slot.pos, _lookPoint, _upAxis);
    slot.mesh.position.copy(slot.pos);
    slot.mesh.quaternion.setFromRotationMatrix(_lookMat);
    slot.mesh.visible = true;
  }

  public damagePatrol(
    patrol: PatrolShip,
    amount: number
  ): { destroyed: boolean; shieldHit: boolean } {
    if (patrol.destroyed || amount <= 0) {
      return { destroyed: false, shieldHit: false };
    }
    patrol.shieldRegenDelay = 4.5;
    patrol.hitFlashTimer = 0.08;
    let remaining = amount;
    let shieldHit = false;
    if (patrol.shield > 0) {
      shieldHit = true;
      const absorbed = Math.min(patrol.shield, remaining);
      patrol.shield = Math.max(0, patrol.shield - absorbed);
      remaining -= absorbed;
    }
    if (remaining > 0) {
      patrol.hull = Math.max(0, patrol.hull - remaining);
    }

    patrol.bodyMat.emissive.setHex(shieldHit && remaining === 0 ? 0x38bdf8 : 0xfbbf24);
    patrol.bodyMat.emissiveIntensity = 1.45;

    if (patrol.hull <= 0) {
      patrol.destroyed = true;
      patrol.group.visible = false;
      return { destroyed: true, shieldHit };
    }
    return { destroyed: false, shieldHit };
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    playerVel?: THREE.Vector3,
    onPatrolFire?: () => void
  ): void {
    for (const bolt of this.enemyBolts) {
      if (!bolt.active) continue;
      bolt.life += dt;
      if (bolt.life >= PATROL_BOLT_LIFETIME) {
        bolt.active = false;
        bolt.mesh.visible = false;
        continue;
      }
      bolt.pos.addScaledVector(bolt.vel, dt);
      bolt.mesh.position.copy(bolt.pos);
    }

    // Cleanup destroyed vessels and promote surviving wingmen if a leader was lost
    const wingGroups = new Map<string, PatrolShip[]>();
    for (let i = this.patrols.length - 1; i >= 0; i--) {
      const p = this.patrols[i];
      if (p.destroyed) {
        this.group.remove(p.group);
        this.patrols.splice(i, 1);
        continue;
      }
      const list = wingGroups.get(p.wingId);
      if (list) list.push(p);
      else wingGroups.set(p.wingId, [p]);
    }

    const wingLeaders = new Map<string, PatrolShip>();
    for (const [wingId, members] of wingGroups.entries()) {
      members.sort((a, b) => a.slotIndex - b.slotIndex);
      for (let idx = 0; idx < members.length; idx++) {
        members[idx].slotIndex = idx;
      }
      if (members.length > 0) {
        wingLeaders.set(wingId, members[0]);
      }
    }

    for (let i = this.patrols.length - 1; i >= 0; i--) {
      const p = this.patrols[i];
      p.age += dt;
      if (p.scanCooldownRemainingSec > 0) {
        p.scanCooldownRemainingSec = Math.max(0, p.scanCooldownRemainingSec - dt);
      }
      p.beaconPhase += dt * p.beaconCadence;
      const pulse = Math.sin(p.beaconPhase) > 0.25 ? 1.0 : 0.22;
      p.beaconMat.color.setHex(
        p.hostileToPlayer ? 0xf43f5e : getFactionSpec(p.faction).palette.secondaryGlowHex
      );
      p.beaconMat.color.multiplyScalar(pulse);

      if (p.hitFlashTimer > 0) {
        p.hitFlashTimer -= dt;
        if (p.hitFlashTimer <= 0) {
          p.bodyMat.emissive.setHex(0x000000);
          p.bodyMat.emissiveIntensity = 1;
        }
      }

      if (p.shieldRegenDelay > 0) {
        p.shieldRegenDelay -= dt;
      } else if (p.shield < p.maxShield) {
        p.shield = Math.min(p.maxShield, p.shield + 4.0 * dt);
      }

      _toPlayer.copy(playerPos).sub(p.position);
      const dist = _toPlayer.length();

      if (dist > PATROL_DESPAWN_DISTANCE_M || (!p.hostileToPlayer && p.age > p.maxLifespan + 35)) {
        p.destroyed = true;
        this.group.remove(p.group);
        this.patrols.splice(i, 1);
        continue;
      }

      if (p.hostileToPlayer) {
        const targetVel = playerVel ?? new THREE.Vector3();
        p.maneuverTimer -= dt;
        if (p.maneuverMode === 'attack' && (dist < 240 || p.maneuverTimer <= 0)) {
          p.maneuverMode = 'breakaway';
          p.maneuverTimer = 2.5;
          p.strafeSign *= -1;
        } else if (p.maneuverMode === 'breakaway' && (dist > 780 || p.maneuverTimer <= 0)) {
          p.maneuverMode = 'attack';
          p.maneuverTimer = 6.5;
        }

        _forward.set(0, 0, -1).applyQuaternion(p.quaternion).normalize();
        _right.set(1, 0, 0).applyQuaternion(p.quaternion).normalize();
        _up.set(0, 1, 0).applyQuaternion(p.quaternion).normalize();

        if (p.maneuverMode === 'attack') {
          const lead = computeLeadInterceptPoint({
            shooterPos: p.position,
            targetPos: playerPos,
            targetVel,
            projectileSpeedMps: PATROL_BOLT_SPEED,
          });
          _desiredDir
            .set(lead.x - p.position.x, lead.y - p.position.y, lead.z - p.position.z)
            .addScaledVector(_right, p.strafeSign * Math.min(160, dist * 0.14))
            .normalize();
        } else {
          _desiredDir
            .copy(p.position)
            .sub(playerPos)
            .normalize()
            .addScaledVector(_right, p.strafeSign * 0.8)
            .addScaledVector(_up, 0.22)
            .normalize();
        }

        _lookPoint.copy(p.position).add(_desiredDir);
        _lookMat.lookAt(p.position, _lookPoint, _upAxis);
        _targetQuat.setFromRotationMatrix(_lookMat);
        p.quaternion.slerp(_targetQuat, 1 - Math.exp(-2.45 * dt)).normalize();

        const pursuitSpeed =
          p.maneuverMode === 'breakaway'
            ? 215
            : dist > 1400
              ? 230
              : dist > 450
                ? 202
                : 162;
        _forward.set(0, 0, -1).applyQuaternion(p.quaternion).normalize();
        _desiredVel.copy(_forward).multiplyScalar(pursuitSpeed);
        p.velocity.lerp(_desiredVel, 1 - Math.exp(-3.1 * dt));
        p.position.addScaledVector(p.velocity, dt);

        p.fireTimer -= dt;
        if (p.maneuverMode === 'attack' && dist < 1750 && dist > 120 && p.fireTimer <= 0) {
          const dirToPlayer = _toPlayer.clone().normalize();
          if (_forward.dot(dirToPlayer) > 0.88) {
            p.fireTimer = p.fireCooldown * (0.85 + Math.random() * 0.4);
            const lead = computeLeadInterceptPoint({
              shooterPos: p.position,
              targetPos: playerPos,
              targetVel,
              projectileSpeedMps: PATROL_BOLT_SPEED,
            });
            this.firePatrolLaser(p, new THREE.Vector3(lead.x, lead.y, lead.z));
            onPatrolFire?.();
          }
        }
        continue;
      }

      const leader = wingLeaders.get(p.wingId) ?? p;
      const isLeader = leader.id === p.id;

      if (isLeader) {
        if (!p.departing && p.age >= p.maxLifespan) {
          p.departing = true;
          if (dist > 1) {
            p.heading.copy(p.position).sub(playerPos).normalize();
          }
        }

        if (!p.departing) {
          p.turnTimer -= dt;
          if (p.turnTimer <= 0) {
            p.turnTimer =
              PATROL_TURN_MIN_INTERVAL_SEC +
              Math.random() * (PATROL_TURN_MAX_INTERVAL_SEC - PATROL_TURN_MIN_INTERVAL_SEC);
            const yawAngle = (Math.random() < 0.5 ? -1 : 1) * (0.38 + Math.random() * 0.62);
            const pitchAngle = (Math.random() - 0.5) * 0.24;
            _turnQuat.setFromAxisAngle(_upAxis, yawAngle);
            _right.set(1, 0, 0).applyQuaternion(p.quaternion).normalize();
            _pitchQuat.setFromAxisAngle(_right, pitchAngle);
            p.heading.applyQuaternion(_turnQuat).applyQuaternion(_pitchQuat).normalize();
          }
        }

        _desiredDir.copy(p.heading).normalize();
        const targetSpeed = p.departing ? 235 : p.cruiseSpeed;
        _lookPoint.copy(p.position).add(_desiredDir);
        _lookMat.lookAt(p.position, _lookPoint, _upAxis);
        _targetQuat.setFromRotationMatrix(_lookMat);
        p.quaternion.slerp(_targetQuat, 1 - Math.exp(-1.55 * dt)).normalize();

        _forward.set(0, 0, -1).applyQuaternion(p.quaternion).normalize();
        _desiredVel.copy(_forward).multiplyScalar(targetSpeed);
        p.velocity.lerp(_desiredVel, 1 - Math.exp(-2.4 * dt));
        p.position.addScaledVector(p.velocity, dt);
      } else {
        p.departing = leader.departing;
        const offset = getPatrolWingOffset(p.slotIndex);
        _right.set(1, 0, 0).applyQuaternion(leader.quaternion).normalize();
        _up.set(0, 1, 0).applyQuaternion(leader.quaternion).normalize();
        _forward.set(0, 0, -1).applyQuaternion(leader.quaternion).normalize();

        _desiredPos
          .copy(leader.position)
          .addScaledVector(_right, offset.x)
          .addScaledVector(_up, offset.y)
          .addScaledVector(_forward, -offset.z);

        const slotError = _desiredPos.sub(p.position);
        const slotDist = slotError.length();
        _desiredDir
          .copy(_forward)
          .multiplyScalar(95)
          .addScaledVector(slotError, 0.95)
          .normalize();

        _lookPoint.copy(p.position).add(_desiredDir);
        _lookMat.lookAt(p.position, _lookPoint, _upAxis);
        _targetQuat.setFromRotationMatrix(_lookMat);
        p.quaternion.slerp(_targetQuat, 1 - Math.exp(-2.1 * dt)).normalize();

        const leaderSpeed = Math.max(95, leader.velocity.length());
        const speedCatchup = Math.max(-24, Math.min(48, (slotDist - 6) * 0.45));
        const targetSpeed = leaderSpeed + speedCatchup;

        _forward.set(0, 0, -1).applyQuaternion(p.quaternion).normalize();
        _desiredVel.copy(_forward).multiplyScalar(targetSpeed);
        p.velocity.lerp(_desiredVel, 1 - Math.exp(-3.0 * dt));
        p.position.addScaledVector(p.velocity, dt);
      }
    }
  }

  public getActiveCount(): number {
    let count = 0;
    for (const p of this.patrols) {
      if (!p.destroyed) count++;
    }
    return count;
  }

  public reset(): void {
    for (const p of this.patrols) {
      this.group.remove(p.group);
    }
    this.patrols.length = 0;
    for (const b of this.enemyBolts) {
      b.active = false;
      b.mesh.visible = false;
    }
  }
}
