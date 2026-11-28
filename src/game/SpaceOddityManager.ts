import * as THREE from 'three';
import { attachFacetOutlines, createFlatMaterial } from './LowPolyHelpers';
import { evaluateCometFractureHit } from './phenomena';
import type { SystemAnomalyPlan } from './systemLayout';
import type { SalvageCommodityId } from './types';

export interface CometRuntimeState {
  name: string;
  position: THREE.Vector3;
  baseOrbitAngle: number;
  orbitRadius: number;
  orbitY: number;
  collisionRadius: number;
  hp: number;
  maxHp: number;
  milestoneIndex: number;
  shattered: boolean;
  hitFlashTimer: number;
  seed: number;
}

const _radialOut = new THREE.Vector3();
const _zAxis = new THREE.Vector3(0, 0, 1);

function createSoftCloudTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const blobs = [
      { x: 128, y: 128, r: 120, a: 0.72 },
      { x: 96, y: 112, r: 78, a: 0.42 },
      { x: 158, y: 142, r: 82, a: 0.38 },
      { x: 132, y: 90, r: 68, a: 0.34 },
    ];
    for (const b of blobs) {
      const g = ctx.createRadialGradient(b.x, b.y, 4, b.x, b.y, b.r);
      g.addColorStop(0, `rgba(255, 255, 255, ${b.a})`);
      g.addColorStop(0.45, `rgba(225, 240, 255, ${b.a * 0.45})`);
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftDotTexture(): THREE.CanvasTexture {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.45, 'rgba(220, 248, 255, 0.72)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createJaggedIceGeometry(radius: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 2);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const dir = v.clone().normalize();
    const n =
      Math.sin(dir.x * 4.8 + seed) * 0.22 +
      Math.cos(dir.y * 5.6 - seed * 1.3) * 0.19 +
      Math.sin(dir.z * 3.9 + seed * 0.7) * 0.16;
    v.multiplyScalar(1 + n);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export class SpaceOddityManager {
  public readonly group = new THREE.Group();
  public activePlan: SystemAnomalyPlan | null = null;
  public comet: CometRuntimeState | null = null;
  public derelictSalvagePending = false;

  private activeGroup: THREE.Group | null = null;
  private cometGroup: THREE.Group | null = null;
  private cometNucleusMesh: THREE.Mesh | null = null;
  private cometNucleusMat: THREE.MeshStandardMaterial | null = null;
  private cometTailPivot: THREE.Group | null = null;
  private cometTailPoints: THREE.Points | null = null;
  private derelictBeacons: THREE.MeshBasicMaterial[] = [];
  private nebulaPoints: THREE.Points | null = null;
  private disposables: Array<{ dispose: () => void }> = [];
  private cloudTex: THREE.CanvasTexture;
  private dotTex: THREE.CanvasTexture;
  private timeAccum = 0;

  constructor(initialPlan: SystemAnomalyPlan | null = null) {
    this.cloudTex = createSoftCloudTexture();
    this.dotTex = createSoftDotTexture();
    this.reset(initialPlan);
  }

  public reset(plan: SystemAnomalyPlan | null): void {
    if (this.activeGroup) {
      this.group.remove(this.activeGroup);
      this.activeGroup = null;
    }
    for (const d of this.disposables) {
      d.dispose();
    }
    this.disposables = [];
    this.comet = null;
    this.cometGroup = null;
    this.cometNucleusMesh = null;
    this.cometNucleusMat = null;
    this.cometTailPivot = null;
    this.cometTailPoints = null;
    this.derelictBeacons = [];
    this.nebulaPoints = null;
    this.activePlan = plan;
    this.derelictSalvagePending = plan?.type === 'derelict';

    if (!plan) return;

    if (plan.type === 'comet') {
      this.buildComet(plan);
    } else if (plan.type === 'nebula') {
      this.buildNebula(plan);
    } else if (plan.type === 'derelict') {
      this.buildDerelict(plan);
    }
  }

  private buildComet(plan: SystemAnomalyPlan): void {
    const root = new THREE.Group();
    const pos = new THREE.Vector3(plan.position.x, plan.position.y, plan.position.z);
    root.position.copy(pos);

    const nucleusGeo = createJaggedIceGeometry(plan.radius, plan.seed);
    const nucleusMat = createFlatMaterial(0xdbeafe, {
      roughness: 0.38,
      metalness: 0.18,
      emissive: 0x0284c7,
      emissiveIntensity: 0.38,
    });
    const nucleusMesh = new THREE.Mesh(nucleusGeo, nucleusMat);
    attachFacetOutlines(nucleusMesh, 0x082f49, 14, 0.72);
    root.add(nucleusMesh);
    this.disposables.push(nucleusGeo, nucleusMat);

    // Glowing cyan coma halo
    const comaMat = new THREE.SpriteMaterial({
      map: this.cloudTex,
      color: plan.paletteHex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const comaSprite = new THREE.Sprite(comaMat);
    comaSprite.scale.set(plan.radius * 6.8, plan.radius * 6.8, 1);
    root.add(comaSprite);
    this.disposables.push(comaMat);

    // Directional ion & dust tails pointing away from system-center star (0,0,0)
    const tailPivot = new THREE.Group();
    const ionGeo = new THREE.CylinderGeometry(
      plan.radius * 0.45,
      plan.radius * 3.1,
      3600,
      14,
      1,
      true
    );
    ionGeo.rotateX(Math.PI / 2);
    ionGeo.translate(0, 0, 1800);
    const ionMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    });
    const ionMesh = new THREE.Mesh(ionGeo, ionMat);
    tailPivot.add(ionMesh);

    const dustGeo = new THREE.CylinderGeometry(
      plan.radius * 0.7,
      plan.radius * 4.4,
      2800,
      12,
      1,
      true
    );
    dustGeo.rotateX(Math.PI / 2);
    dustGeo.translate(0, 0, 1450);
    const dustMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    });
    const dustMesh = new THREE.Mesh(dustGeo, dustMat);
    dustMesh.rotation.y = 0.12;
    tailPivot.add(dustMesh);

    // Streaming ice-sparkle points down the ion tail
    const sparkleCount = 96;
    const sparklePos = new Float32Array(sparkleCount * 3);
    for (let i = 0; i < sparkleCount; i++) {
      const zFrac = Math.random();
      const spread = plan.radius * (0.5 + zFrac * 3.2);
      const ang = Math.random() * Math.PI * 2;
      sparklePos[i * 3] = Math.cos(ang) * spread * Math.random();
      sparklePos[i * 3 + 1] = Math.sin(ang) * spread * Math.random();
      sparklePos[i * 3 + 2] = 140 + zFrac * 3400;
    }
    const sparkleGeo = new THREE.BufferGeometry();
    sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePos, 3));
    const sparkleMat = new THREE.PointsMaterial({
      color: 0xa5f3fc,
      map: this.dotTex,
      size: 6.5,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const tailPoints = new THREE.Points(sparkleGeo, sparkleMat);
    tailPivot.add(tailPoints);
    root.add(tailPivot);

    this.disposables.push(ionGeo, ionMat, dustGeo, dustMat, sparkleGeo, sparkleMat);

    this.group.add(root);
    this.activeGroup = root;
    this.cometGroup = root;
    this.cometNucleusMesh = nucleusMesh;
    this.cometNucleusMat = nucleusMat;
    this.cometTailPivot = tailPivot;
    this.cometTailPoints = tailPoints;

    const orbitRadius = Math.hypot(pos.x, pos.z) || 26000;
    const baseOrbitAngle = Math.atan2(pos.z, pos.x);
    this.comet = {
      name: plan.name,
      position: pos,
      baseOrbitAngle,
      orbitRadius,
      orbitY: pos.y,
      collisionRadius: plan.radius * 1.18,
      hp: 240,
      maxHp: 240,
      milestoneIndex: 0,
      shattered: false,
      hitFlashTimer: 0,
      seed: plan.seed,
    };
  }

  private buildNebula(plan: SystemAnomalyPlan): void {
    const root = new THREE.Group();
    root.position.set(plan.position.x, plan.position.y, plan.position.z);

    const primary = new THREE.Color(plan.paletteHex);
    const complement = primary.clone().offsetHSL(0.14, -0.05, 0.08);
    const puffCount = 14;

    for (let i = 0; i < puffCount; i++) {
      const ang = (i / puffCount) * Math.PI * 2 + plan.seed * 0.13;
      const dist = (0.18 + ((i * 37) % 10) * 0.075) * plan.radius;
      const yOff = Math.sin(i * 1.7 + plan.seed) * plan.radius * 0.32;

      const c = i % 3 === 0 ? complement : primary;
      const mat = new THREE.SpriteMaterial({
        map: this.cloudTex,
        color: c,
        transparent: true,
        opacity: 0.2 + (i % 4) * 0.05,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(Math.cos(ang) * dist, yOff, Math.sin(ang) * dist);
      const scale = plan.radius * (0.85 + (i % 3) * 0.28);
      sprite.scale.set(scale, scale * 0.78, 1);
      root.add(sprite);
      this.disposables.push(mat);
    }

    // Drifting ionized cosmic dust particles inside the cloud
    const dustCount = 240;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = Math.cbrt(Math.random()) * plan.radius * 0.95;
      dustPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      dustPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.65;
      dustPos[i * 3 + 2] = r * Math.cos(phi);
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: complement,
      map: this.dotTex,
      size: 6.0,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const points = new THREE.Points(dustGeo, dustMat);
    root.add(points);
    this.nebulaPoints = points;
    this.disposables.push(dustGeo, dustMat);

    this.group.add(root);
    this.activeGroup = root;
  }

  private buildDerelict(plan: SystemAnomalyPlan): void {
    const root = new THREE.Group();
    root.position.set(plan.position.x, plan.position.y, plan.position.z);
    root.rotation.set(0.32, plan.seed * 0.17, -0.24);

    const armorMat = createFlatMaterial(0x334155, {
      roughness: 0.42,
      metalness: 0.72,
    });
    const darkTrussMat = createFlatMaterial(0x1e293b, {
      roughness: 0.72,
      metalness: 0.45,
    });
    const copperCoilMat = createFlatMaterial(0xb45309, {
      roughness: 0.28,
      metalness: 0.85,
      emissive: 0x451a03,
      emissiveIntensity: 0.4,
    });
    this.disposables.push(armorMat, darkTrussMat, copperCoilMat);

    // Shattered Precursor Halo Ring Arcs (4 broken sections)
    const ringRadius = plan.radius * 0.86;
    const arcConfigs = [
      { start: 0.1, arc: Math.PI * 0.42, tiltX: 0.04, tiltZ: 0.03 },
      { start: Math.PI * 0.68, arc: Math.PI * 0.34, tiltX: -0.1, tiltZ: 0.08 },
      { start: Math.PI * 1.18, arc: Math.PI * 0.36, tiltX: 0.09, tiltZ: -0.07 },
      { start: Math.PI * 1.72, arc: Math.PI * 0.22, tiltX: -0.06, tiltZ: 0.11 },
    ];

    for (const cfg of arcConfigs) {
      const segGeo = new THREE.TorusGeometry(ringRadius, 36, 6, 12, cfg.arc);
      const segMesh = new THREE.Mesh(segGeo, armorMat);
      segMesh.rotation.set(Math.PI / 2 + cfg.tiltX, cfg.start, cfg.tiltZ);
      attachFacetOutlines(segMesh, 0x050811, 18, 0.75);
      root.add(segMesh);
      this.disposables.push(segGeo);
    }

    // Central fractured core & radial docking pylons
    const coreGeo = new THREE.OctahedronGeometry(110, 1);
    const coreMesh = new THREE.Mesh(coreGeo, darkTrussMat);
    coreMesh.scale.set(1.3, 0.75, 1.3);
    attachFacetOutlines(coreMesh, 0x050811, 16, 0.8);
    root.add(coreMesh);
    this.disposables.push(coreGeo);

    const spokeGeo = new THREE.BoxGeometry(ringRadius * 0.9, 22, 28);
    for (let s = 0; s < 3; s++) {
      const spoke = new THREE.Mesh(spokeGeo, s === 0 ? copperCoilMat : darkTrussMat);
      const ang = (s / 3) * Math.PI * 2 + 0.3;
      spoke.rotation.y = ang;
      spoke.position.set(Math.cos(ang) * ringRadius * 0.45, (s - 1) * 14, Math.sin(ang) * ringRadius * 0.45);
      attachFacetOutlines(spoke, 0x050811, 20, 0.7);
      root.add(spoke);
    }
    this.disposables.push(spokeGeo);

    // Pulsing salvage beacons on the wreck perimeter
    const beaconGeo = new THREE.OctahedronGeometry(16, 0);
    this.disposables.push(beaconGeo);
    for (let b = 0; b < 4; b++) {
      const bMat = new THREE.MeshBasicMaterial({
        color: b % 2 === 0 ? 0xf59e0b : 0xf43f5e,
        fog: false,
      });
      const bMesh = new THREE.Mesh(beaconGeo, bMat);
      const ang = b * (Math.PI / 2) + 0.25;
      bMesh.position.set(Math.cos(ang) * ringRadius, (b % 2 === 0 ? 1 : -1) * 44, Math.sin(ang) * ringRadius);
      root.add(bMesh);
      this.derelictBeacons.push(bMat);
      this.disposables.push(bMat);
    }

    this.group.add(root);
    this.activeGroup = root;
  }

  public getDerelictSalvagePositions(): Array<{
    pos: THREE.Vector3;
    commodityId: SalvageCommodityId;
    units: number;
  }> {
    if (!this.activePlan || this.activePlan.type !== 'derelict') return [];
    const base = this.activePlan.position;
    const loot: SalvageCommodityId[] = ['luxury_goods', 'machinery', 'alloys', 'platinum'];
    return loot.map((commodityId, idx) => {
      const ang = (idx / loot.length) * Math.PI * 2 + 0.5;
      const dist = 240 + (idx % 2) * 140;
      return {
        pos: new THREE.Vector3(
          base.x + Math.cos(ang) * dist,
          base.y + ((idx % 2 === 0 ? 1 : -1) * 75),
          base.z + Math.sin(ang) * dist
        ),
        commodityId,
        units: idx === 0 ? 2 : 1,
      };
    });
  }

  public damageComet(damage: number): {
    hit: boolean;
    shattered: boolean;
    spawnCanister: boolean;
    commodityId: SalvageCommodityId;
    bountyCredits: number;
    position: THREE.Vector3 | null;
  } {
    if (!this.comet || this.comet.shattered) {
      return {
        hit: false,
        shattered: false,
        spawnCanister: false,
        commodityId: 'platinum',
        bountyCredits: 0,
        position: null,
      };
    }

    const res = evaluateCometFractureHit({
      hp: this.comet.hp,
      maxHp: this.comet.maxHp,
      damage,
      milestoneIndex: this.comet.milestoneIndex,
      systemSeed: this.comet.seed,
    });

    this.comet.hp = res.nextHp;
    this.comet.milestoneIndex = res.nextMilestoneIndex;
    this.comet.hitFlashTimer = 0.14;

    if (res.shattered) {
      this.comet.shattered = true;
      if (this.cometGroup) {
        this.cometGroup.visible = false;
      }
    }

    return {
      hit: true,
      shattered: res.shattered,
      spawnCanister: res.spawnCanister,
      commodityId: res.commodityId,
      bountyCredits: res.bountyCredits,
      position: this.comet.position.clone(),
    };
  }

  public getWaypointPosition(): THREE.Vector3 | null {
    if (!this.activePlan) return null;
    if (this.activePlan.type === 'comet') {
      if (!this.comet || this.comet.shattered) return null;
      return this.comet.position;
    }
    if (this.activeGroup) {
      return this.activeGroup.position;
    }
    return null;
  }

  public update(dt: number): void {
    this.timeAccum += dt;

    if (this.comet && !this.comet.shattered && this.cometGroup) {
      // Gentle orbital sweep (~20 m/s) along wide solar arc so pilots can intercept & mine it
      const angularRate = 22 / Math.max(8000, this.comet.orbitRadius);
      const ang = this.comet.baseOrbitAngle + this.timeAccum * angularRate;
      this.comet.position.set(
        Math.cos(ang) * this.comet.orbitRadius,
        this.comet.orbitY + Math.sin(this.timeAccum * 0.12) * 180,
        Math.sin(ang) * this.comet.orbitRadius
      );
      this.cometGroup.position.copy(this.comet.position);

      if (this.cometNucleusMesh) {
        this.cometNucleusMesh.rotation.y += dt * 0.42;
        this.cometNucleusMesh.rotation.x += dt * 0.19;
      }
      if (this.cometNucleusMat) {
        if (this.comet.hitFlashTimer > 0) {
          this.comet.hitFlashTimer = Math.max(0, this.comet.hitFlashTimer - dt);
          this.cometNucleusMat.emissive.setHex(0xffffff);
          this.cometNucleusMat.emissiveIntensity = 1.1;
        } else {
          this.cometNucleusMat.emissive.setHex(0x0284c7);
          this.cometNucleusMat.emissiveIntensity = 0.38;
        }
      }
      // Orient comet ion & dust tails directly away from the system center (0,0,0)
      if (this.cometTailPivot) {
        _radialOut.copy(this.comet.position).normalize();
        this.cometTailPivot.quaternion.setFromUnitVectors(_zAxis, _radialOut);
      }
      if (this.cometTailPoints) {
        this.cometTailPoints.rotation.z += dt * 0.35;
      }
    }

    if (this.nebulaPoints) {
      this.nebulaPoints.rotation.y += dt * 0.025;
    }

    if (this.activePlan?.type === 'derelict' && this.activeGroup) {
      this.activeGroup.rotation.y += dt * 0.055;
      for (let i = 0; i < this.derelictBeacons.length; i++) {
        const pulse = Math.sin(this.timeAccum * 3.8 + i * 1.6) > 0.15;
        this.derelictBeacons[i].color.setHex(
          pulse ? (i % 2 === 0 ? 0xfbbf24 : 0xfb7185) : 0x334155
        );
      }
    }
  }
}
