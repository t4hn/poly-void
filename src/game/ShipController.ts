import * as THREE from 'three';
import { computeGimbalAimDirection } from './combat';
import {
  CRUISE_SPEED_MULTIPLIER,
  computePitchSign,
  dampScalar,
  stepThrottle,
  THROTTLE_MAX,
  THROTTLE_MIN,
} from './flightMath';
import { attachFacetOutlines, createFlatMaterial } from './LowPolyHelpers';
import { DEFAULT_SHIP_ID, getShipClassSpec } from './ships';
import { BASE_CAMERA_FOV, computeHighSpeedCameraEffects } from './spaceDepth';
import type { CameraMode, ShipClassId, ShipClassSpec, ShipUpgrades } from './types';

export interface LaserBolt {
  active: boolean;
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
}

export interface FlightInputState {
  pitchUp: boolean;
  pitchDown: boolean;
  rollLeft: boolean;
  rollRight: boolean;
  yawLeft: boolean;
  yawRight: boolean;
  mousePitch: number;
  mouseYaw: number;
  throttleUp: boolean;
  throttleDown: boolean;
  fireHeld: boolean;
  zeroThrottleJustPressed: boolean;
}

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _desiredVel = new THREE.Vector3();
const _aimDir = new THREE.Vector3();
const _lookPoint = new THREE.Vector3();
const _chasePos = new THREE.Vector3();
const _lookMat = new THREE.Matrix4();
const _rotQuat = new THREE.Quaternion();
const _axisX = new THREE.Vector3(1, 0, 0);
const _axisY = new THREE.Vector3(0, 1, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);

const BOLT_POOL_SIZE = 48;
const BOLT_SPEED = 720;
const BOLT_LIFETIME = 1.45;
const FIRE_COOLDOWN = 0.16;

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
      obj.geometry?.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) {
        for (const m of mat) m?.dispose();
      } else {
        mat?.dispose();
      }
    }
  });
}

export class ShipController {
  public readonly shipGroup = new THREE.Group();
  public readonly cockpitRig = new THREE.Group();
  public readonly laserPool: LaserBolt[] = [];

  public readonly position = new THREE.Vector3(0, 0, 80);
  public readonly quaternion = new THREE.Quaternion();
  public readonly velocity = new THREE.Vector3();

  public shipId: ShipClassId = DEFAULT_SHIP_ID;
  public shipSpec: ShipClassSpec = getShipClassSpec(DEFAULT_SHIP_ID);
  public maxSpeedMps = this.shipSpec.maxSpeedMps;

  public throttle = 0.18;
  public cruiseActive = false;
  public cruiseBlend = 0; // 0..1 smooth speed & audio/VFX ramp
  public invertPitch = false;
  public hull = 100;
  public maxHull = 100;
  public shield = 100;
  public maxShield = 100;
  public weaponHeat = 0;
  public distanceFlownKm = 0;
  public pulseLaserMk2 = false;
  public shieldBooster = false;

  // Angular rates (rad/s) in ship local space
  private pitchRate = 0;
  private yawRate = 0;
  private rollRate = 0;

  // Camera & cockpit sway state
  private swayRoll = 0;
  private swayPitch = 0;
  private swayYaw = 0;
  private highSpeedSwayTime = 0;
  private recoilZ = 0;
  private fireCooldownTimer = 0;
  private muzzleFlashTimer = 0;
  private shieldRegenDelay = 0;

  private shipModel: THREE.Group;
  private cockpitFrameGroup: THREE.Group;
  private thrusterFlames: THREE.Mesh[] = [];
  private cockpitPylons: Array<{ mesh: THREE.Mesh; baseZ: number }> = [];
  private cockpitMuzzleFlashes: THREE.Group[] = [];
  private externalMuzzles: THREE.Mesh[] = [];

  private readonly pylonMat: THREE.MeshStandardMaterial;
  private readonly muzzleLight: THREE.PointLight;
  private readonly boltCoreMat: THREE.MeshBasicMaterial;
  private readonly boltGlowMat: THREE.MeshBasicMaterial;
  private readonly flashMat: THREE.MeshBasicMaterial;
  private readonly extFlashGeo: THREE.OctahedronGeometry;

  constructor(scene: THREE.Scene) {
    this.flashMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.extFlashGeo = new THREE.OctahedronGeometry(0.45, 0);

    this.pylonMat = createFlatMaterial(0x475569, {
      roughness: 0.4,
      metalness: 0.6,
      emissive: 0x000000,
      emissiveIntensity: 1,
    });

    this.muzzleLight = new THREE.PointLight(0x38bdf8, 0, 18);
    this.muzzleLight.position.set(0, -0.35, -2.15);
    this.cockpitRig.add(this.muzzleLight);

    this.shipModel = new THREE.Group();
    this.cockpitFrameGroup = new THREE.Group();
    this.shipGroup.add(this.shipModel);
    this.cockpitRig.add(this.cockpitFrameGroup);

    this.rebuildVisualsForShip(DEFAULT_SHIP_ID);

    this.shipGroup.position.copy(this.position);
    scene.add(this.shipGroup);

    // Pre-allocate dual glowing emissive laser bolt pool (white-hot core + additive glow sheath)
    const coreGeo = new THREE.BoxGeometry(0.18, 0.18, 9.0);
    const glowGeo = new THREE.BoxGeometry(0.56, 0.56, 9.8);
    this.boltCoreMat = new THREE.MeshBasicMaterial({
      color: 0xf0f9ff,
    });
    this.boltGlowMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < BOLT_POOL_SIZE; i++) {
      const boltGroup = new THREE.Group();
      const coreMesh = new THREE.Mesh(coreGeo, this.boltCoreMat);
      const glowMesh = new THREE.Mesh(glowGeo, this.boltGlowMat);
      boltGroup.add(coreMesh, glowMesh);
      boltGroup.visible = false;
      scene.add(boltGroup);
      this.laserPool.push({
        active: false,
        mesh: boltGroup,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
      });
    }
  }

  public setShipClass(shipId: ShipClassId): void {
    const resolved = getShipClassSpec(shipId);
    if (this.shipId === resolved.id && this.shipModel.children.length > 0) {
      return;
    }
    this.shipId = resolved.id;
    this.shipSpec = resolved;
    this.maxSpeedMps = resolved.maxSpeedMps;
    this.rebuildVisualsForShip(resolved.id);
  }

  private rebuildVisualsForShip(shipId: ShipClassId): void {
    // Cleanly dispose old exterior hull & cockpit frame
    this.shipGroup.remove(this.shipModel);
    disposeObjectTree(this.shipModel);
    this.cockpitRig.remove(this.cockpitFrameGroup);
    // Avoid disposing shared pylonMat / flashMat / extFlashGeo by detaching or selectively building
    this.cockpitFrameGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        if (obj.geometry !== this.extFlashGeo) {
          obj.geometry?.dispose();
        }
        const mat = obj.material;
        if (
          mat &&
          mat !== this.pylonMat &&
          mat !== this.flashMat &&
          !Array.isArray(mat)
        ) {
          mat.dispose();
        }
      }
    });

    this.thrusterFlames = [];
    this.externalMuzzles = [];
    this.cockpitPylons = [];
    this.cockpitMuzzleFlashes = [];

    this.shipModel = this.buildHullForClass(shipId);
    this.shipGroup.add(this.shipModel);

    this.cockpitFrameGroup = this.buildCockpitRigForClass(shipId);
    this.cockpitRig.add(this.cockpitFrameGroup);
  }

  private addExternalMuzzles(group: THREE.Group, offsets: number[], y = -0.25, z = -4.3): void {
    for (const x of offsets) {
      const m = new THREE.Mesh(this.extFlashGeo, this.flashMat);
      m.position.set(x, y, z);
      m.visible = false;
      this.externalMuzzles.push(m);
      group.add(m);
    }
  }

  private buildMuzzleStar(): THREE.Group {
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.15, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    const flareGeo = new THREE.OctahedronGeometry(0.36, 0);
    const flareH = new THREE.Mesh(flareGeo, this.flashMat);
    flareH.scale.set(1.45, 0.22, 0.22);
    const flareV = new THREE.Mesh(flareGeo, this.flashMat);
    flareV.scale.set(0.22, 1.35, 0.22);
    g.add(core, flareH, flareV);
    return g;
  }

  private buildHullForClass(shipId: ShipClassId): THREE.Group {
    if (shipId === 'cobra_mk3') return this.buildCobraMk3Hull();
    if (shipId === 'asp_explorer') return this.buildAspExplorerHull();
    if (shipId === 'python_corvette') return this.buildPythonCorvetteHull();
    return this.buildKestrelCourierHull();
  }

  private buildKestrelCourierHull(): THREE.Group {
    const group = new THREE.Group();

    const fuselageMat = createFlatMaterial(0xcbd5e1, { roughness: 0.42, metalness: 0.5 });
    const wingMat = createFlatMaterial(0x475569, { roughness: 0.72, metalness: 0.3 });
    const trimMat = createFlatMaterial(0xf59e0b, { roughness: 0.38, metalness: 0.35 });
    const canopyMat = createFlatMaterial(0x0ea5e9, {
      roughness: 0.15,
      metalness: 0.85,
      emissive: 0x0369a1,
      emissiveIntensity: 0.35,
    });
    const nozzleMat = createFlatMaterial(0x1e293b, { roughness: 0.5, metalness: 0.75 });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // 1. Central Wedge Fuselage
    const hullGeo = new THREE.ConeGeometry(2.1, 11.5, 4);
    hullGeo.rotateX(-Math.PI / 2);
    hullGeo.rotateZ(Math.PI / 4);
    hullGeo.scale(1.35, 0.55, 1.0);
    const hullMesh = new THREE.Mesh(hullGeo, fuselageMat);
    hullMesh.castShadow = true;
    attachFacetOutlines(hullMesh, 0x050811, 15, 0.85);
    group.add(hullMesh);

    // 2. Swept Delta Wings, Wingtips, Cannons, & Thrusters
    [-1, 1].forEach((side) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.35, 4.4), wingMat);
      wing.position.set(side * 3.4, -0.1, 2.2);
      wing.rotation.y = side * -0.34;
      wing.rotation.z = side * -0.06;
      wing.castShadow = true;
      attachFacetOutlines(wing, 0x050811, 15, 0.85);
      group.add(wing);

      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.6, 2.6), trimMat);
      fin.position.set(side * 5.7, 0.55, 2.8);
      fin.rotation.z = side * -0.18;
      attachFacetOutlines(fin, 0x050811, 15, 0.85);
      group.add(fin);

      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.2, 6), nozzleMat);
      cannon.rotation.x = Math.PI / 2;
      cannon.position.set(side * 1.4, -0.25, -2.5);
      attachFacetOutlines(cannon, 0x050811, 15, 0.8);
      group.add(cannon);

      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 1.6, 6), nozzleMat);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(side * 1.1, 0, 5.2);
      attachFacetOutlines(nozzle, 0x050811, 15, 0.8);
      group.add(nozzle);

      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.6, 6), flameMat);
      flame.rotation.x = Math.PI / 2;
      flame.position.set(side * 1.1, 0, 6.8);
      this.thrusterFlames.push(flame);
      group.add(flame);
    });

    // 3. Dorsal Cockpit Canopy
    const canopy = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), canopyMat);
    canopy.scale.set(0.85, 0.55, 1.9);
    canopy.position.set(0, 0.65, -0.4);
    attachFacetOutlines(canopy, 0x050811, 15, 0.85);
    group.add(canopy);

    this.addExternalMuzzles(group, [-1.4, 1.4], -0.25, -4.3);
    return group;
  }

  private buildCobraMk3Hull(): THREE.Group {
    const group = new THREE.Group();

    const upperHullMat = createFlatMaterial(0x94a3b8, { roughness: 0.42, metalness: 0.55 });
    const armorPlateMat = createFlatMaterial(0x334155, { roughness: 0.72, metalness: 0.28 });
    const stripeMat = createFlatMaterial(0x38bdf8, { roughness: 0.35, metalness: 0.4 });
    const canopyMat = createFlatMaterial(0x0284c7, {
      roughness: 0.14,
      metalness: 0.88,
      emissive: 0x0369a1,
      emissiveIntensity: 0.42,
    });
    const nozzleMat = createFlatMaterial(0x1e293b, { roughness: 0.48, metalness: 0.78 });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9 });

    // 1. Broad Flying-Wedge Trapezoid Chassis (Extruded)
    const wedgeShape = new THREE.Shape();
    wedgeShape.moveTo(0, 6.4); // sharp nose (+Y -> -Z after rotateX)
    wedgeShape.lineTo(7.4, -3.2);
    wedgeShape.lineTo(6.2, -5.0);
    wedgeShape.lineTo(-6.2, -5.0);
    wedgeShape.lineTo(-7.4, -3.2);
    wedgeShape.closePath();

    const wedgeGeo = new THREE.ExtrudeGeometry(wedgeShape, {
      depth: 1.5,
      bevelEnabled: true,
      bevelThickness: 0.45,
      bevelSize: 0.45,
      bevelSegments: 1,
    });
    wedgeGeo.rotateX(-Math.PI / 2);
    wedgeGeo.translate(0, -0.65, 0);
    const mainHull = new THREE.Mesh(wedgeGeo, upperHullMat);
    mainHull.castShadow = true;
    attachFacetOutlines(mainHull, 0x050811, 14, 0.88);
    group.add(mainHull);

    // 2. Dorsal Spine & Armored Wing Strakes
    const spine = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 8.2), armorPlateMat);
    spine.position.set(0, 0.65, 0.4);
    attachFacetOutlines(spine, 0x050811, 15, 0.85);
    group.add(spine);

    [-1, 1].forEach((side) => {
      const strake = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 5.2), armorPlateMat);
      strake.position.set(side * 4.4, 0.35, 1.4);
      strake.rotation.y = side * -0.48;
      attachFacetOutlines(strake, 0x050811, 15, 0.85);
      group.add(strake);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 4.8), stripeMat);
      stripe.position.set(side * 3.1, 0.72, 0.9);
      stripe.rotation.y = side * -0.35;
      attachFacetOutlines(stripe, 0x050811, 15, 0.7);
      group.add(stripe);

      // Wing-root twin pulse cannons
      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 3.6, 6), nozzleMat);
      cannon.rotation.x = Math.PI / 2;
      cannon.position.set(side * 2.3, -0.15, -3.4);
      attachFacetOutlines(cannon, 0x050811, 15, 0.8);
      group.add(cannon);

      // Wide-set rectangular Cobra exhaust bays + plasma plumes
      const vent = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.95, 1.4), nozzleMat);
      vent.position.set(side * 2.35, 0.05, 5.3);
      attachFacetOutlines(vent, 0x050811, 15, 0.85);
      group.add(vent);

      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.62, 3.0, 6), flameMat);
      flame.rotation.x = Math.PI / 2;
      flame.position.set(side * 2.35, 0.05, 7.1);
      this.thrusterFlames.push(flame);
      group.add(flame);
    });

    // 3. Broad Panoramic Bridge Canopy
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.6, 3.2, 6), canopyMat);
    canopy.rotation.x = Math.PI / 2;
    canopy.scale.set(1.45, 1.0, 0.52);
    canopy.position.set(0, 0.95, -1.6);
    attachFacetOutlines(canopy, 0x050811, 15, 0.85);
    group.add(canopy);

    this.addExternalMuzzles(group, [-2.3, 2.3], -0.15, -5.3);
    return group;
  }

  private buildAspExplorerHull(): THREE.Group {
    const group = new THREE.Group();

    const hullMat = createFlatMaterial(0xdbeafe, { roughness: 0.4, metalness: 0.45 });
    const frameMat = createFlatMaterial(0x334155, { roughness: 0.68, metalness: 0.35 });
    const trimMat = createFlatMaterial(0x10b981, { roughness: 0.35, metalness: 0.35 });
    const canopyMat = createFlatMaterial(0x38bdf8, {
      roughness: 0.12,
      metalness: 0.88,
      emissive: 0x0284c7,
      emissiveIntensity: 0.48,
    });
    const nozzleMat = createFlatMaterial(0x1e293b, { roughness: 0.45, metalness: 0.8 });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });

    // 1. Hexagonal Explorer Saucer-Wedge Core
    const coreGeo = new THREE.CylinderGeometry(4.2, 4.8, 1.85, 6);
    coreGeo.scale(1.18, 1.0, 1.35);
    const core = new THREE.Mesh(coreGeo, hullMat);
    core.castShadow = true;
    attachFacetOutlines(core, 0x050811, 15, 0.88);
    group.add(core);

    // Dorsal Long-Range Sensor Spine
    const spine = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.9, 7.6), frameMat);
    spine.position.set(0, 1.15, 1.2);
    attachFacetOutlines(spine, 0x050811, 15, 0.85);
    group.add(spine);

    // 2. Forward Panoramic Bubble Nose Canopy
    const bubble = new THREE.Mesh(new THREE.IcosahedronGeometry(1.65, 1), canopyMat);
    bubble.scale.set(1.1, 0.72, 1.35);
    bubble.position.set(0, 0.25, -4.4);
    attachFacetOutlines(bubble, 0x050811, 18, 0.8);
    group.add(bubble);

    // 3. Swept Outrigger Engine Nacelles + Vertical Tail Fins + Chin Cannons
    [-1, 1].forEach((side) => {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.42, 2.5), frameMat);
      pylon.position.set(side * 4.6, 0, 1.8);
      pylon.rotation.y = side * -0.25;
      attachFacetOutlines(pylon, 0x050811, 15, 0.85);
      group.add(pylon);

      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 5.4, 6), hullMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(side * 6.3, 0, 2.2);
      attachFacetOutlines(pod, 0x050811, 15, 0.85);
      group.add(pod);

      const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.5, 2.2), trimMat);
      vFin.position.set(side * 6.3, 1.25, 3.0);
      vFin.rotation.z = side * 0.22;
      attachFacetOutlines(vFin, 0x050811, 15, 0.85);
      group.add(vFin);

      const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.8, 6), nozzleMat);
      cannon.rotation.x = Math.PI / 2;
      cannon.position.set(side * 2.1, -0.55, -3.5);
      attachFacetOutlines(cannon, 0x050811, 15, 0.8);
      group.add(cannon);

      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 1.4, 6), nozzleMat);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(side * 6.3, 0, 5.2);
      attachFacetOutlines(nozzle, 0x050811, 15, 0.8);
      group.add(nozzle);

      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.58, 3.2, 6), flameMat);
      flame.rotation.x = Math.PI / 2;
      flame.position.set(side * 6.3, 0, 7.0);
      this.thrusterFlames.push(flame);
      group.add(flame);
    });

    this.addExternalMuzzles(group, [-2.1, 2.1], -0.55, -5.5);
    return group;
  }

  private buildPythonCorvetteHull(): THREE.Group {
    const group = new THREE.Group();

    const hullMat = createFlatMaterial(0x475569, { roughness: 0.45, metalness: 0.62 });
    const darkArmorMat = createFlatMaterial(0x1e293b, { roughness: 0.72, metalness: 0.42 });
    const goldTrimMat = createFlatMaterial(0xd97706, { roughness: 0.3, metalness: 0.72 });
    const bridgeMat = createFlatMaterial(0x0ea5e9, {
      roughness: 0.14,
      metalness: 0.88,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
    });
    const nozzleMat = createFlatMaterial(0x0f172a, { roughness: 0.45, metalness: 0.82 });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

    // 1. Heavy Capital-Wedge Hull (Extruded)
    const corvetteShape = new THREE.Shape();
    corvetteShape.moveTo(0, 9.2);
    corvetteShape.lineTo(3.2, 3.8);
    corvetteShape.lineTo(6.4, -2.8);
    corvetteShape.lineTo(5.6, -7.2);
    corvetteShape.lineTo(-5.6, -7.2);
    corvetteShape.lineTo(-6.4, -2.8);
    corvetteShape.lineTo(-3.2, 3.8);
    corvetteShape.closePath();

    const hullGeo = new THREE.ExtrudeGeometry(corvetteShape, {
      depth: 2.1,
      bevelEnabled: true,
      bevelThickness: 0.55,
      bevelSize: 0.45,
      bevelSegments: 1,
    });
    hullGeo.rotateX(-Math.PI / 2);
    hullGeo.translate(0, -1.0, 0);
    const mainBody = new THREE.Mesh(hullGeo, hullMat);
    mainBody.castShadow = true;
    attachFacetOutlines(mainBody, 0x050811, 14, 0.9);
    group.add(mainBody);

    // 2. Stepped Dorsal Command Deck + Armored Bridge Canopy
    const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.15, 9.6), darkArmorMat);
    upperDeck.position.set(0, 1.35, 1.4);
    attachFacetOutlines(upperDeck, 0x050811, 15, 0.88);
    group.add(upperDeck);

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.72, 2.2), bridgeMat);
    bridge.position.set(0, 2.05, 1.6);
    attachFacetOutlines(bridge, 0x050811, 15, 0.85);
    group.add(bridge);

    // 3. Flank Cargo Sponsons, Gold Trim Plates, Quad Thrusters & Quad Cannons
    [-1, 1].forEach((side) => {
      const sponson = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.35, 8.2), darkArmorMat);
      sponson.position.set(side * 4.5, 0.2, 2.6);
      attachFacetOutlines(sponson, 0x050811, 15, 0.88);
      group.add(sponson);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, 7.2), goldTrimMat);
      trim.position.set(side * 2.5, 1.25, -1.2);
      trim.rotation.y = side * -0.18;
      attachFacetOutlines(trim, 0x050811, 15, 0.75);
      group.add(trim);

      // Outer & Inner Heavy Laser Cannons (Quad Array)
      for (const offsetX of [side * 1.25, side * 2.8]) {
        const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 4.2, 6), nozzleMat);
        cannon.rotation.x = Math.PI / 2;
        cannon.position.set(offsetX, -0.15, -4.4);
        attachFacetOutlines(cannon, 0x050811, 15, 0.82);
        group.add(cannon);
      }

      // Twin Thrusters per flank (4 total)
      for (const nozzleX of [side * 1.6, side * 3.8]) {
        const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.85, 1.7, 6), nozzleMat);
        nozzle.rotation.x = Math.PI / 2;
        nozzle.position.set(nozzleX, 0.05, 7.6);
        attachFacetOutlines(nozzle, 0x050811, 15, 0.82);
        group.add(nozzle);

        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.58, 3.4, 6), flameMat);
        flame.rotation.x = Math.PI / 2;
        flame.position.set(nozzleX, 0.05, 9.6);
        this.thrusterFlames.push(flame);
        group.add(flame);
      }
    });

    this.addExternalMuzzles(group, [-2.8, -1.25, 1.25, 2.8], -0.15, -6.6);
    return group;
  }

  private buildCockpitRigForClass(shipId: ShipClassId): THREE.Group {
    const rig = new THREE.Group();

    const frameColor =
      shipId === 'python_corvette'
        ? 0x0f172a
        : shipId === 'asp_explorer'
          ? 0x334155
          : shipId === 'cobra_mk3'
            ? 0x1e293b
            : 0x1e293b;

    const frameMat = createFlatMaterial(frameColor, { roughness: 0.48, metalness: 0.62 });
    const accentColor =
      shipId === 'python_corvette'
        ? 0xd97706
        : shipId === 'asp_explorer'
          ? 0x10b981
          : shipId === 'cobra_mk3'
            ? 0x38bdf8
            : 0x475569;
    const accentMat = createFlatMaterial(accentColor, { roughness: 0.4, metalness: 0.5 });

    // Tailored canopy pillars & crossbars (always keeping center 85% viewport unobstructed)
    if (shipId === 'cobra_mk3') {
      // Wide trapezoidal Cobra canopy
      [-1, 1].forEach((side) => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.45, 0.06), frameMat);
        strut.position.set(side * 1.46, 0.18, -1.12);
        strut.rotation.set(0.24, side * -0.14, side * 0.42);
        attachFacetOutlines(strut, 0x050811, 15, 0.8);
        rig.add(strut);
      });
      const brow = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.05, 0.06), frameMat);
      brow.position.set(0, 0.94, -1.0);
      attachFacetOutlines(brow, 0x050811, 15, 0.8);
      rig.add(brow);

      const cowlTrim = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.035, 0.08), accentMat);
      cowlTrim.position.set(0, -0.78, -1.18);
      rig.add(cowlTrim);
    } else if (shipId === 'asp_explorer') {
      // Open panoramic explorer dome struts pushed out to wide peripheral corners
      [-1, 1].forEach((side) => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.042, 1.5, 0.045), frameMat);
        strut.position.set(side * 1.52, 0.16, -1.12);
        strut.rotation.set(0.2, side * -0.18, side * 0.28);
        attachFacetOutlines(strut, 0x050811, 15, 0.8);
        rig.add(strut);

        const lowerRib = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.035, 0.05), accentMat);
        lowerRib.position.set(side * 1.24, -0.68, -1.18);
        lowerRib.rotation.z = side * -0.24;
        rig.add(lowerRib);
      });
      const topArch = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.036, 0.048), frameMat);
      topArch.position.set(0, 0.98, -0.98);
      attachFacetOutlines(topArch, 0x050811, 15, 0.8);
      rig.add(topArch);
    } else if (shipId === 'python_corvette') {
      // Heavy armored command bridge framing
      [-1, 1].forEach((side) => {
        const heavyStrut = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.4, 0.085), frameMat);
        heavyStrut.position.set(side * 1.38, 0.18, -1.12);
        heavyStrut.rotation.set(0.28, side * -0.1, side * 0.32);
        attachFacetOutlines(heavyStrut, 0x050811, 15, 0.85);
        rig.add(heavyStrut);

        const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.09, 0.22), accentMat);
        shoulder.position.set(side * 1.15, -0.74, -1.24);
        attachFacetOutlines(shoulder, 0x050811, 15, 0.8);
        rig.add(shoulder);
      });
      const heavyBrow = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.075, 0.085), frameMat);
      heavyBrow.position.set(0, 0.9, -1.02);
      attachFacetOutlines(heavyBrow, 0x050811, 15, 0.85);
      rig.add(heavyBrow);

      const bridgeAccent = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.024, 0.09), accentMat);
      bridgeAccent.position.set(0, 0.87, -1.02);
      rig.add(bridgeAccent);
    } else {
      // Kestrel Courier classic corner struts
      [-1, 1].forEach((side) => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.35, 0.055), frameMat);
        strut.position.set(side * 1.32, 0.2, -1.15);
        strut.rotation.set(0.28, side * -0.1, side * 0.34);
        attachFacetOutlines(strut, 0x050811, 15, 0.8);
        rig.add(strut);
      });
      const topCrossbar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.045, 0.055), frameMat);
      topCrossbar.position.set(0, 0.92, -1.0);
      attachFacetOutlines(topCrossbar, 0x050811, 15, 0.8);
      rig.add(topCrossbar);
    }

    // Weapon Pylons + Cockpit Muzzle Stars matching ship hardpoints
    const barrelGeo = new THREE.CylinderGeometry(0.045, 0.07, 1.3, 6);
    barrelGeo.rotateX(Math.PI / 2);

    const pylonPositions =
      shipId === 'python_corvette'
        ? [
            { x: -1.18, y: -0.58, z: -1.52 },
            { x: -0.82, y: -0.63, z: -1.58 },
            { x: 0.82, y: -0.63, z: -1.58 },
            { x: 1.18, y: -0.58, z: -1.52 },
          ]
        : shipId === 'cobra_mk3'
          ? [
              { x: -1.12, y: -0.58, z: -1.52 },
              { x: 1.12, y: -0.58, z: -1.52 },
            ]
          : shipId === 'asp_explorer'
            ? [
                { x: -1.02, y: -0.64, z: -1.52 },
                { x: 1.02, y: -0.64, z: -1.52 },
              ]
            : [
                { x: -0.92, y: -0.58, z: -1.55 },
                { x: 0.92, y: -0.58, z: -1.55 },
              ];

    for (const p of pylonPositions) {
      const barrel = new THREE.Mesh(barrelGeo, this.pylonMat);
      barrel.position.set(p.x, p.y, p.z);
      barrel.rotation.y = p.x < 0 ? -0.05 : 0.05;
      attachFacetOutlines(barrel, 0x050811, 15, 0.85);
      rig.add(barrel);
      this.cockpitPylons.push({ mesh: barrel, baseZ: p.z });

      const flash = this.buildMuzzleStar();
      flash.position.set(p.x * 0.96, p.y + 0.01, p.z - 0.72);
      flash.visible = false;
      rig.add(flash);
      this.cockpitMuzzleFlashes.push(flash);
    }

    return rig;
  }

  public reset(): void {
    this.position.set(0, 0, 80);
    this.quaternion.identity();
    this.velocity.set(0, 0, -28);
    this.pitchRate = 0;
    this.yawRate = 0;
    this.rollRate = 0;
    this.throttle = 0.18;
    this.cruiseActive = false;
    this.cruiseBlend = 0;
    this.hull = this.maxHull;
    this.shield = this.maxShield;
    this.weaponHeat = 0;
    this.distanceFlownKm = 0;
    this.swayRoll = 0;
    this.swayPitch = 0;
    this.swayYaw = 0;
    this.recoilZ = 0;
    this.fireCooldownTimer = 0;
    this.muzzleFlashTimer = 0;
    this.shieldRegenDelay = 0;

    for (const bolt of this.laserPool) {
      bolt.active = false;
      bolt.mesh.visible = false;
    }

    this.shipGroup.position.copy(this.position);
    this.shipGroup.quaternion.copy(this.quaternion);
  }

  public setSpawnPose(
    position: { x: number; y: number; z: number },
    lookTarget: { x: number; y: number; z: number },
    initialSpeedMps = 48
  ): void {
    this.position.set(position.x, position.y, position.z);
    const targetVec = new THREE.Vector3(lookTarget.x, lookTarget.y, lookTarget.z);
    const lookMat = new THREE.Matrix4().lookAt(this.position, targetVec, new THREE.Vector3(0, 1, 0));
    this.quaternion.setFromRotationMatrix(lookMat);
    this.getForward(_forward);
    this.throttle = THREE.MathUtils.clamp(initialSpeedMps / this.maxSpeedMps, 0, 1);
    this.velocity.copy(_forward).multiplyScalar(initialSpeedMps);
    this.cruiseActive = false;
    this.cruiseBlend = 0;
    this.pitchRate = 0;
    this.yawRate = 0;
    this.rollRate = 0;
    this.shipGroup.position.copy(this.position);
    this.shipGroup.quaternion.copy(this.quaternion);
  }

  public dropFromCruise(safeSpeedMps = 185): void {
    this.cruiseActive = false;
    this.getForward(_forward);
    const curSpeed = this.velocity.length();
    if (curSpeed > safeSpeedMps) {
      this.velocity.copy(_forward).multiplyScalar(safeSpeedMps);
    }
    this.throttle = THREE.MathUtils.clamp(safeSpeedMps / this.maxSpeedMps, 0.4, 0.85);
  }

  public getForward(out: THREE.Vector3): THREE.Vector3 {
    return out.set(0, 0, -1).applyQuaternion(this.quaternion).normalize();
  }

  public getRight(out: THREE.Vector3): THREE.Vector3 {
    return out.set(1, 0, 0).applyQuaternion(this.quaternion).normalize();
  }

  public getUp(out: THREE.Vector3): THREE.Vector3 {
    return out.set(0, 1, 0).applyQuaternion(this.quaternion).normalize();
  }

  public applyDamage(amount: number): boolean {
    if (amount <= 0) return false;
    this.shieldRegenDelay = 3.2;
    let remaining = amount;
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, remaining);
      this.shield = Math.max(0, this.shield - absorbed);
      remaining -= absorbed;
    }
    if (remaining > 0) {
      this.hull = Math.max(0, this.hull - remaining);
    }
    return this.hull <= 0;
  }

  public applyUpgrades(upgrades: ShipUpgrades): void {
    this.pulseLaserMk2 = upgrades.pulseLaserMk2;
    this.boltCoreMat.color.setHex(upgrades.pulseLaserMk2 ? 0xfffbeb : 0xf0f9ff);
    this.boltGlowMat.color.setHex(upgrades.pulseLaserMk2 ? 0xf59e0b : 0x38bdf8);
    this.flashMat.color.setHex(upgrades.pulseLaserMk2 ? 0xfbbf24 : 0x38bdf8);
    this.muzzleLight.color.setHex(upgrades.pulseLaserMk2 ? 0xfbbf24 : 0x38bdf8);

    const prevMaxShield = this.maxShield;
    this.shieldBooster = upgrades.shieldBooster;
    const shieldMult = upgrades.shieldBooster ? 1.5 : 1;
    this.maxHull = Math.round(this.shipSpec.baseHull * shieldMult);
    this.maxShield = Math.round(this.shipSpec.baseShield * shieldMult);
    if (this.maxShield > prevMaxShield) {
      this.shield = Math.min(this.maxShield, this.shield + (this.maxShield - prevMaxShield));
    } else {
      this.shield = Math.min(this.maxShield, this.shield);
    }
    this.hull = Math.min(this.maxHull, this.hull);
  }

  public getLaserDamage(): number {
    const base = this.pulseLaserMk2 ? 36 : 20;
    return Math.round(base * this.shipSpec.laserDamageMultiplier);
  }

  public getLaserSpeed(): number {
    return this.pulseLaserMk2 ? 920 : BOLT_SPEED;
  }

  public restoreFullIntegrity(): void {
    this.hull = this.maxHull;
    this.shield = this.maxShield;
    this.weaponHeat = 0;
    this.shieldRegenDelay = 0;
    this.cruiseActive = false;
    this.cruiseBlend = 0;
    this.velocity.set(0, 0, 0);
    this.throttle = 0;
    for (const bolt of this.laserPool) {
      bolt.active = false;
      bolt.mesh.visible = false;
    }
  }

  public tryFireLasers(gimbalLeadTarget?: THREE.Vector3 | null): boolean {
    if (this.fireCooldownTimer > 0 || this.weaponHeat > 0.94) return false;

    this.fireCooldownTimer = this.pulseLaserMk2 ? 0.092 : FIRE_COOLDOWN;
    const baseHeat = this.pulseLaserMk2 ? 0.05 : 0.085;
    this.weaponHeat = Math.min(1, this.weaponHeat + baseHeat * this.shipSpec.heatPerShotMultiplier);
    this.recoilZ = 0.14;
    this.muzzleFlashTimer = 0.055;

    this.getForward(_forward);
    this.getRight(_right);
    this.getUp(_up);

    let gimbalActive = false;
    if (gimbalLeadTarget) {
      const gimbal = computeGimbalAimDirection({
        shooterPos: this.position,
        shooterForward: _forward,
        leadTargetPos: gimbalLeadTarget,
      });
      gimbalActive = gimbal.gimbalActive;
    }

    const boltSpeed = this.pulseLaserMk2 ? 920 : BOLT_SPEED;
    const offsets = this.shipSpec.cannonOffsets;
    let spawned = 0;
    for (const sideX of offsets) {
      const slot = this.laserPool.find((b) => !b.active);
      if (!slot) break;
      slot.active = true;
      slot.life = 0;
      slot.pos
        .copy(this.position)
        .addScaledVector(_right, sideX)
        .addScaledVector(_up, -0.35)
        .addScaledVector(_forward, 3.8);

      if (gimbalActive && gimbalLeadTarget) {
        _aimDir.copy(gimbalLeadTarget).sub(slot.pos);
        if (_aimDir.lengthSq() > 0.001) {
          _aimDir.normalize();
        } else {
          _aimDir.copy(_forward);
        }
        slot.vel
          .copy(_aimDir)
          .multiplyScalar(boltSpeed)
          .addScaledVector(this.velocity, 0.35);
        _lookPoint.copy(slot.pos).add(_aimDir);
        _lookMat.lookAt(slot.pos, _lookPoint, _up);
        slot.mesh.quaternion.setFromRotationMatrix(_lookMat);
      } else {
        slot.vel
          .copy(_forward)
          .multiplyScalar(boltSpeed)
          .addScaledVector(this.velocity, 0.35);
        slot.mesh.quaternion.copy(this.quaternion);
      }

      slot.mesh.position.copy(slot.pos);
      slot.mesh.visible = true;
      spawned++;
    }
    return spawned > 0;
  }

  public update(
    dt: number,
    input: FlightInputState,
    camera: THREE.PerspectiveCamera,
    cameraMode: CameraMode,
    onFire?: () => void,
    warpBoost = 0,
    gimbalLeadTarget?: THREE.Vector3 | null,
    reducedMotion = false
  ): void {
    this.highSpeedSwayTime += dt;
    // 1. Throttle control (Cruise Drive locks throttle to 100% until throttled down or dropped)
    if (this.cruiseActive) {
      if (input.zeroThrottleJustPressed || input.throttleDown) {
        this.cruiseActive = false;
      } else {
        this.throttle = 1.0;
      }
    }

    if (!this.cruiseActive) {
      if (input.zeroThrottleJustPressed) {
        this.throttle = 0;
      } else {
        const tDelta = (input.throttleUp ? 1 : 0) - (input.throttleDown ? 1 : 0);
        this.throttle = stepThrottle(this.throttle, tDelta, dt, 0.62);
      }
    }
    this.throttle = THREE.MathUtils.clamp(this.throttle, THROTTLE_MIN, THROTTLE_MAX);

    // Smoothly ramp Cruise Drive blend (fast disengage, exhilarating spool-up)
    this.cruiseBlend = dampScalar(
      this.cruiseBlend,
      this.cruiseActive ? 1 : 0,
      this.cruiseActive ? 1.5 : 4.2,
      dt
    );
    if (!this.cruiseActive && this.cruiseBlend < 0.004) {
      this.cruiseBlend = 0;
    }

    // 2. Angular velocity with hull-specific turn multiplier
    const pitchSign = computePitchSign(this.invertPitch);
    const kbPitch =
      (input.pitchDown ? pitchSign : 0) + (input.pitchUp ? -pitchSign : 0);
    const kbYaw = (input.yawLeft ? 1 : 0) - (input.yawRight ? 1 : 0);
    const pitchInput = THREE.MathUtils.clamp(kbPitch + input.mousePitch, -1, 1);
    const rollInput = (input.rollLeft ? 1 : 0) - (input.rollRight ? 1 : 0);
    const yawInput = THREE.MathUtils.clamp(kbYaw + input.mouseYaw, -1, 1);

    const turnMult = this.shipSpec.turnRateMultiplier;
    const cruiseTurnDamp = 1 - this.cruiseBlend * 0.35;
    const maxPitchRate = 1.45 * turnMult * cruiseTurnDamp;
    const maxRollRate = 2.25 * turnMult * cruiseTurnDamp;
    const maxYawRate = 1.05 * turnMult * cruiseTurnDamp;

    this.pitchRate = dampScalar(this.pitchRate, pitchInput * maxPitchRate, 7.5, dt);
    this.rollRate = dampScalar(this.rollRate, rollInput * maxRollRate, 7.5, dt);
    this.yawRate = dampScalar(this.yawRate, yawInput * maxYawRate, 7.0, dt);

    if (Math.abs(this.pitchRate) > 0.0001) {
      _rotQuat.setFromAxisAngle(_axisX, this.pitchRate * dt);
      this.quaternion.multiply(_rotQuat);
    }
    if (Math.abs(this.yawRate) > 0.0001) {
      _rotQuat.setFromAxisAngle(_axisY, this.yawRate * dt);
      this.quaternion.multiply(_rotQuat);
    }
    if (Math.abs(this.rollRate) > 0.0001) {
      _rotQuat.setFromAxisAngle(_axisZ, this.rollRate * dt);
      this.quaternion.multiply(_rotQuat);
    }
    this.quaternion.normalize();

    // 3. Arcade-Newtonian velocity with Supercruise 16x speed ramp
    this.getForward(_forward);
    const cruiseMax = this.maxSpeedMps * CRUISE_SPEED_MULTIPLIER;
    const effectiveMaxSpeed =
      this.maxSpeedMps + this.cruiseBlend * (cruiseMax - this.maxSpeedMps);
    const targetSpeed = this.throttle * effectiveMaxSpeed;
    _desiredVel.copy(_forward).multiplyScalar(targetSpeed);

    const accelFactor = 1 - Math.exp(-(3.4 + this.cruiseBlend * 1.4) * dt);
    this.velocity.lerp(_desiredVel, accelFactor);

    const stepDist = this.velocity.length() * dt;
    this.distanceFlownKm += stepDist / 1000;
    this.position.addScaledVector(this.velocity, dt);

    // Sync world ship model
    this.shipGroup.position.copy(this.position);
    this.shipGroup.quaternion.copy(this.quaternion);

    // Scale thruster plumes with throttle & Cruise Drive boost
    const flameScale =
      this.throttle >= 0
        ? 0.25 + this.throttle * 1.4 + this.cruiseBlend * 1.85
        : 0.12;
    const flameWidth = 0.85 + this.cruiseBlend * 0.38;
    for (const flame of this.thrusterFlames) {
      flame.scale.set(flameWidth, flameScale, flameWidth);
    }

    // 4. Weapons, heat, shields, recoil
    this.fireCooldownTimer = Math.max(0, this.fireCooldownTimer - dt);
    this.weaponHeat = Math.max(0, this.weaponHeat - 0.28 * dt);

    if (input.fireHeld && this.tryFireLasers(gimbalLeadTarget)) {
      onFire?.();
    }

    this.recoilZ = dampScalar(this.recoilZ, 0, 18, dt);
    this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    const flashActive = this.muzzleFlashTimer > 0;
    const showCockpitFlash = flashActive && cameraMode === 'cockpit';
    const showChaseFlash = flashActive && cameraMode === 'chase';

    for (const flash of this.cockpitMuzzleFlashes) {
      flash.visible = showCockpitFlash;
      if (showCockpitFlash) {
        const s = 0.85 + (this.muzzleFlashTimer / 0.055) * 0.45;
        flash.scale.setScalar(s);
        flash.rotation.z = Math.random() * Math.PI;
      }
    }
    for (const extMuzzle of this.externalMuzzles) {
      extMuzzle.visible = showChaseFlash;
    }

    this.muzzleLight.intensity = showCockpitFlash ? 5.6 : 0;
    this.pylonMat.emissive.setHex(
      showCockpitFlash ? (this.pulseLaserMk2 ? 0xf59e0b : 0x38bdf8) : 0x000000
    );
    this.pylonMat.emissiveIntensity = showCockpitFlash ? 0.95 : 1;

    for (const pylon of this.cockpitPylons) {
      pylon.mesh.position.z = pylon.baseZ + this.recoilZ;
    }

    if (this.shieldRegenDelay > 0) {
      this.shieldRegenDelay -= dt;
    } else if (this.shield < this.maxShield && this.hull > 0) {
      const regenRate = this.shieldBooster ? 9.5 : 6.5;
      this.shield = Math.min(this.maxShield, this.shield + regenRate * dt);
    }

    // 5. Update active laser bolts
    for (const bolt of this.laserPool) {
      if (!bolt.active) continue;
      bolt.life += dt;
      if (bolt.life >= BOLT_LIFETIME) {
        bolt.active = false;
        bolt.mesh.visible = false;
        continue;
      }
      bolt.pos.addScaledVector(bolt.vel, dt);
      bolt.mesh.position.copy(bolt.pos);
    }

    // 6. Camera positioning & subtle tactile cockpit sway/banking + high-speed sway/FOV
    this.swayRoll = dampScalar(this.swayRoll, -this.rollRate * 0.045, 9, dt);
    this.swayPitch = dampScalar(this.swayPitch, -this.pitchRate * 0.032, 9, dt);
    this.swayYaw = dampScalar(this.swayYaw, -this.yawRate * 0.035, 9, dt);

    const speedFx = computeHighSpeedCameraEffects({
      speedMps: this.velocity.length(),
      maxSpeedMps: this.maxSpeedMps,
      cruiseBlend: this.cruiseBlend,
      warpBoost,
      timeAccum: this.highSpeedSwayTime,
      reducedMotion,
    });

    if (cameraMode === 'cockpit') {
      this.shipModel.visible = false;
      this.cockpitRig.visible = true;

      camera.position.copy(this.position);
      camera.quaternion.copy(this.quaternion);
      camera.rotateX(this.swayPitch + speedFx.swayPitch);
      camera.rotateY(this.swayYaw + speedFx.swayYaw);
      camera.rotateZ(this.swayRoll + speedFx.swayRoll);

      this.cockpitRig.position.copy(camera.position);
      this.cockpitRig.quaternion.copy(camera.quaternion);
      this.cockpitRig.position.addScaledVector(
        _forward,
        -this.recoilZ * 0.18
      );
    } else {
      this.shipModel.visible = true;
      this.cockpitRig.visible = false;

      this.getUp(_up);
      this.getRight(_right);
      _chasePos
        .copy(this.position)
        .addScaledVector(_forward, -this.shipSpec.chaseDistance)
        .addScaledVector(_up, this.shipSpec.chaseHeight + speedFx.chaseVertical)
        .addScaledVector(_right, speedFx.chaseLateral);
      camera.position.lerp(_chasePos, 1 - Math.exp(-10 * dt));
      _lookPoint.copy(this.position).addScaledVector(_forward, 45);
      camera.lookAt(_lookPoint);
      if (Math.abs(speedFx.swayRoll) > 0.0001) {
        camera.rotateZ(speedFx.swayRoll * 0.85);
      }
    }

    // Subtle speed, Cruise Drive, & hyperspace FOV widening (disabled under reduced motion)
    if (Math.abs(camera.fov - speedFx.targetFov) > 0.04) {
      camera.fov = dampScalar(camera.fov, speedFx.targetFov, 5.5, dt);
      camera.updateProjectionMatrix();
    }
  }

  public updateAutoDock(
    dt: number,
    targetPos: THREE.Vector3,
    desiredSpeedMps: number,
    camera: THREE.PerspectiveCamera,
    cameraMode: CameraMode
  ): void {
    const toTarget = targetPos.clone().sub(this.position);
    const dist = toTarget.length();
    if (dist > 0.01) {
      toTarget.normalize();
      _lookPoint.copy(this.position).add(toTarget);
      _lookMat.lookAt(this.position, _lookPoint, _axisY);
      _rotQuat.setFromRotationMatrix(_lookMat);
      this.quaternion.slerp(_rotQuat, 1 - Math.exp(-3.8 * dt)).normalize();
    }

    this.getForward(_forward);
    this.throttle = THREE.MathUtils.clamp(desiredSpeedMps / this.maxSpeedMps, 0, 1);
    _desiredVel.copy(_forward).multiplyScalar(desiredSpeedMps);
    this.velocity.lerp(_desiredVel, 1 - Math.exp(-3.6 * dt));

    this.distanceFlownKm += (this.velocity.length() * dt) / 1000;
    this.position.addScaledVector(this.velocity, dt);

    this.shipGroup.position.copy(this.position);
    this.shipGroup.quaternion.copy(this.quaternion);

    const flameScale = 0.25 + this.throttle * 1.4;
    for (const flame of this.thrusterFlames) {
      flame.scale.set(0.85, flameScale, 0.85);
    }

    for (const bolt of this.laserPool) {
      if (!bolt.active) continue;
      bolt.life += dt;
      if (bolt.life >= BOLT_LIFETIME) {
        bolt.active = false;
        bolt.mesh.visible = false;
        continue;
      }
      bolt.pos.addScaledVector(bolt.vel, dt);
      bolt.mesh.position.copy(bolt.pos);
    }

    if (cameraMode === 'cockpit') {
      this.shipModel.visible = false;
      this.cockpitRig.visible = true;
      camera.position.copy(this.position);
      camera.quaternion.copy(this.quaternion);
      this.cockpitRig.position.copy(camera.position);
      this.cockpitRig.quaternion.copy(camera.quaternion);
    } else {
      this.shipModel.visible = true;
      this.cockpitRig.visible = false;
      this.getUp(_up);
      _chasePos
        .copy(this.position)
        .addScaledVector(_forward, -this.shipSpec.chaseDistance)
        .addScaledVector(_up, this.shipSpec.chaseHeight);
      camera.position.lerp(_chasePos, 1 - Math.exp(-10 * dt));
      _lookPoint.copy(this.position).addScaledVector(_forward, 45);
      camera.lookAt(_lookPoint);
    }

    if (Math.abs(camera.fov - BASE_CAMERA_FOV) > 0.04) {
      camera.fov = dampScalar(camera.fov, BASE_CAMERA_FOV, 5.5, dt);
      camera.updateProjectionMatrix();
    }
  }
}
