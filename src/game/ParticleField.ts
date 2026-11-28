import * as THREE from 'three';
import { createSunCoronaTexture } from './LowPolyHelpers';

const DUST_COUNT = 260;
const DUST_BOX_SIZE = 220;
const DUST_HALF = DUST_BOX_SIZE / 2;

const HYPERSPACE_LINE_COUNT = 180;
const HYPERSPACE_DEPTH = 260;

const EXPLOSION_POOL_SIZE = 160;
export const AMBIENT_METEOR_POOL_SIZE = 3;

interface ShootingStar {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  tailDir: THREE.Vector3;
  length: number;
  life: number;
  maxLife: number;
  cooldown: number;
}

interface BurstParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

const _dummy = new THREE.Object3D();
const _relVel = new THREE.Vector3();
const _negZ = new THREE.Vector3(0, 0, -1);
const _upVec = new THREE.Vector3(0, 1, 0);
const _randDir = new THREE.Vector3();
const _tangentDir = new THREE.Vector3();
const _tangentAlt = new THREE.Vector3();
const _xAxis = new THREE.Vector3(1, 0, 0);

function createAccretionDiskTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    ctx.clearRect(0, 0, size, size);
    const ringGrad = ctx.createRadialGradient(cx, cx, cx * 0.34, cx, cx, cx * 0.98);
    ringGrad.addColorStop(0, 'rgba(255, 245, 220, 0)');
    ringGrad.addColorStop(0.14, 'rgba(253, 224, 71, 0.96)');
    ringGrad.addColorStop(0.36, 'rgba(249, 115, 22, 0.78)');
    ringGrad.addColorStop(0.68, 'rgba(168, 85, 247, 0.42)');
    ringGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = ringGrad;
    ctx.fillRect(0, 0, size, size);

    // Spiral filaments for visual rotation read
    ctx.strokeStyle = 'rgba(255, 237, 213, 0.28)';
    ctx.lineWidth = 3;
    for (let s = 0; s < 14; s++) {
      const startAng = (s / 14) * Math.PI * 2;
      ctx.beginPath();
      for (let t = 0; t <= 12; t++) {
        const f = t / 12;
        const r = cx * (0.36 + f * 0.58);
        const a = startAng + f * 1.15;
        const x = cx + Math.cos(a) * r;
        const y = cx + Math.sin(a) * r;
        if (t === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPulsarJetTexture(): THREE.CanvasTexture {
  const w = 32;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(224, 242, 254, 0)');
    grad.addColorStop(0.2, 'rgba(186, 230, 253, 0.35)');
    grad.addColorStop(0.85, 'rgba(240, 249, 255, 0.95)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 1)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ParticleField {
  public readonly dustLines: THREE.LineSegments;
  public readonly hyperspaceLines: THREE.LineSegments;
  public readonly starPoints: THREE.Points;
  public readonly sunGroup: THREE.Group;
  public readonly standardSunGroup: THREE.Group;
  public readonly blackHoleGroup: THREE.Group;
  public readonly pulsarGroup: THREE.Group;
  public readonly burstMesh: THREE.InstancedMesh;
  public readonly shootingStarLines: THREE.LineSegments;

  private readonly dustOrigins: Float32Array;
  private readonly dustPositions: Float32Array;
  private readonly tunnelSeeds: Float32Array; // [radius, angle, zOffset, speedMult]
  private readonly tunnelPositions: Float32Array;
  private readonly tunnelMat: THREE.LineBasicMaterial;
  private readonly shootingStars: ShootingStar[] = [];
  private readonly shootingStarPositions: Float32Array;
  private readonly burstPool: BurstParticle[] = [];
  private burstCursor = 0;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly sunCoreMat: THREE.MeshBasicMaterial;
  private readonly sunSprite: THREE.Sprite;
  private readonly sunSpriteMat: THREE.SpriteMaterial;
  private readonly sunOuterSprite: THREE.Sprite;
  private readonly sunOuterSpriteMat: THREE.SpriteMaterial;
  private readonly blackHoleDiskMesh: THREE.Mesh;
  private readonly blackHoleOuterDiskMesh: THREE.Mesh;
  private readonly pulsarBeamAxis: THREE.Group;
  private readonly dustMat: THREE.LineBasicMaterial;
  private readonly dustBaseColor = new THREE.Color(0xa5f3fc);
  private readonly dustCruiseColor = new THREE.Color(0x38bdf8);
  private currentStellarClass: 'standard' | 'black_hole' | 'pulsar' = 'standard';
  private timeAccum = 0;

  constructor(scene: THREE.Scene, isSoftwareGl: boolean) {
    // 1. Space Dust Streaks wrapping around player ship
    this.dustOrigins = new Float32Array(DUST_COUNT * 3);
    this.dustPositions = new Float32Array(DUST_COUNT * 6);

    for (let i = 0; i < DUST_COUNT; i++) {
      const x = (Math.random() - 0.5) * DUST_BOX_SIZE;
      const y = (Math.random() - 0.5) * DUST_BOX_SIZE;
      const z = (Math.random() - 0.5) * DUST_BOX_SIZE;
      this.dustOrigins[i * 3] = x;
      this.dustOrigins[i * 3 + 1] = y;
      this.dustOrigins[i * 3 + 2] = z;

      this.dustPositions[i * 6] = x;
      this.dustPositions[i * 6 + 1] = y;
      this.dustPositions[i * 6 + 2] = z;
      this.dustPositions[i * 6 + 3] = x;
      this.dustPositions[i * 6 + 4] = y;
      this.dustPositions[i * 6 + 5] = z + 0.5;
    }

    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));
    this.dustMat = new THREE.LineBasicMaterial({
      color: 0xa5f3fc,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.dustLines = new THREE.LineSegments(dustGeo, this.dustMat);
    this.dustLines.frustumCulled = false;
    scene.add(this.dustLines);

    // 1b. Hyperspace Tunnel Star-Lines (activated during 3s jump countdown)
    this.tunnelSeeds = new Float32Array(HYPERSPACE_LINE_COUNT * 4);
    this.tunnelPositions = new Float32Array(HYPERSPACE_LINE_COUNT * 6);
    for (let i = 0; i < HYPERSPACE_LINE_COUNT; i++) {
      const r = 7 + Math.random() * 44;
      const angle = Math.random() * Math.PI * 2;
      const z = -Math.random() * HYPERSPACE_DEPTH + 15;
      const speedMult = 0.75 + Math.random() * 0.7;
      this.tunnelSeeds[i * 4] = r;
      this.tunnelSeeds[i * 4 + 1] = angle;
      this.tunnelSeeds[i * 4 + 2] = z;
      this.tunnelSeeds[i * 4 + 3] = speedMult;
    }
    const tunnelGeo = new THREE.BufferGeometry();
    tunnelGeo.setAttribute('position', new THREE.BufferAttribute(this.tunnelPositions, 3));
    this.tunnelMat = new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.hyperspaceLines = new THREE.LineSegments(tunnelGeo, this.tunnelMat);
    this.hyperspaceLines.frustumCulled = false;
    this.hyperspaceLines.visible = false;
    scene.add(this.hyperspaceLines);

    // 2. Distant Twinkling Starfield Sphere
    const starCount = 1400;
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const palette = [
      new THREE.Color(0xe2e8f0),
      new THREE.Color(0xbae6fd),
      new THREE.Color(0xfef08a),
      new THREE.Color(0xc7d2fe),
    ];

    for (let i = 0; i < starCount; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      // Place starfield far beyond all planetary orbits (90km..118km < camera.far 160km)
      const r = 90000 + Math.random() * 28000;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      starPos[i * 3 + 2] = r * Math.cos(phi);

      const c = palette[i % palette.length];
      const brightness = 0.45 + Math.random() * 0.55;
      starColors[i * 3] = c.r * brightness;
      starColors[i * 3 + 1] = c.g * brightness;
      starColors[i * 3 + 2] = c.b * brightness;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 3.6,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
    });
    this.starPoints = new THREE.Points(starGeo, starMat);
    this.starPoints.frustumCulled = false;
    this.starPoints.renderOrder = -10;
    scene.add(this.starPoints);

    // 2b. Ambient Shooting Star Streaks (periodic meteors zipping across the distant sky dome)
    this.shootingStarPositions = new Float32Array(AMBIENT_METEOR_POOL_SIZE * 6);
    for (let i = 0; i < AMBIENT_METEOR_POOL_SIZE; i++) {
      this.shootingStars.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        tailDir: new THREE.Vector3(0, 0, 1),
        length: 160,
        life: 0,
        maxLife: 1,
        cooldown: 1.4 + i * 2.3,
      });
    }
    const meteorGeo = new THREE.BufferGeometry();
    meteorGeo.setAttribute('position', new THREE.BufferAttribute(this.shootingStarPositions, 3));
    const meteorMat = new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.shootingStarLines = new THREE.LineSegments(meteorGeo, meteorMat);
    this.shootingStarLines.frustumCulled = false;
    scene.add(this.shootingStarLines);

    // 3. System-Center Stellar Assembly (Standard Star | Black Hole | Spinning Pulsar)
    this.sunGroup = new THREE.Group();
    this.sunGroup.position.set(0, 0, 0);

    // 3a. Standard Star
    this.standardSunGroup = new THREE.Group();
    this.sunCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff3d1, fog: false });
    const sunCore = new THREE.Mesh(new THREE.IcosahedronGeometry(1400, 2), this.sunCoreMat);
    this.standardSunGroup.add(sunCore);

    const sunHaloTex = createSunCoronaTexture();
    this.sunSpriteMat = new THREE.SpriteMaterial({
      map: sunHaloTex,
      color: 0xffd188,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.sunSprite = new THREE.Sprite(this.sunSpriteMat);
    this.sunSprite.scale.set(5600, 5600, 1);
    this.standardSunGroup.add(this.sunSprite);

    this.sunOuterSpriteMat = new THREE.SpriteMaterial({
      map: sunHaloTex,
      color: 0xffd188,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.sunOuterSprite = new THREE.Sprite(this.sunOuterSpriteMat);
    this.sunOuterSprite.scale.set(11200, 11200, 1);
    this.standardSunGroup.add(this.sunOuterSprite);
    this.sunGroup.add(this.standardSunGroup);

    // 3b. Black Hole Singularity + Photon Ring + Swirling Accretion Disk
    this.blackHoleGroup = new THREE.Group();
    this.blackHoleGroup.visible = false;
    const horizonMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1380, 3),
      new THREE.MeshBasicMaterial({ color: 0x010104, fog: false })
    );
    this.blackHoleGroup.add(horizonMesh);

    const photonRing = new THREE.Mesh(
      new THREE.TorusGeometry(1470, 34, 10, 48),
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    photonRing.rotation.x = Math.PI / 2 - 0.3;
    this.blackHoleGroup.add(photonRing);

    const accretionTex = createAccretionDiskTexture();
    const diskMat = new THREE.MeshBasicMaterial({
      map: accretionTex,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    });
    this.blackHoleDiskMesh = new THREE.Mesh(new THREE.RingGeometry(1580, 5200, 48, 1), diskMat);
    this.blackHoleDiskMesh.rotation.x = Math.PI / 2 - 0.3;
    this.blackHoleGroup.add(this.blackHoleDiskMesh);

    const outerDiskMat = new THREE.MeshBasicMaterial({
      map: accretionTex,
      color: 0xc084fc,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    });
    this.blackHoleOuterDiskMesh = new THREE.Mesh(
      new THREE.RingGeometry(1650, 3600, 40, 1),
      outerDiskMat
    );
    this.blackHoleOuterDiskMesh.rotation.z = 0.25;
    this.blackHoleGroup.add(this.blackHoleOuterDiskMesh);

    const bhHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sunHaloTex,
        color: 0xa855f7,
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    bhHalo.scale.set(9200, 9200, 1);
    this.blackHoleGroup.add(bhHalo);
    this.sunGroup.add(this.blackHoleGroup);

    // 3c. Spinning Pulsar + Magnetic Rings + Twin Relativistic Jet Cones
    this.pulsarGroup = new THREE.Group();
    this.pulsarGroup.visible = false;
    const pulsarCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(760, 2),
      new THREE.MeshBasicMaterial({ color: 0xf0f9ff, fog: false })
    );
    this.pulsarGroup.add(pulsarCore);

    const pulsarGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sunHaloTex,
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    pulsarGlow.scale.set(5200, 5200, 1);
    this.pulsarGroup.add(pulsarGlow);

    this.pulsarBeamAxis = new THREE.Group();
    this.pulsarBeamAxis.rotation.z = 0.48;

    const jetTex = createPulsarJetTexture();
    const jetConeGeo = new THREE.CylinderGeometry(36, 540, 18000, 16, 1, true);
    const jetConeMat = new THREE.MeshBasicMaterial({
      map: jetTex,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    });
    const northJet = new THREE.Mesh(jetConeGeo, jetConeMat);
    northJet.position.y = 9200;
    const southJet = new THREE.Mesh(jetConeGeo, jetConeMat);
    southJet.rotation.x = Math.PI;
    southJet.position.y = -9200;
    this.pulsarBeamAxis.add(northJet, southJet);

    const innerJetGeo = new THREE.CylinderGeometry(18, 200, 18000, 12, 1, true);
    const innerJetMat = new THREE.MeshBasicMaterial({
      map: jetTex,
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    });
    const northInner = new THREE.Mesh(innerJetGeo, innerJetMat);
    northInner.position.y = 9200;
    const southInner = new THREE.Mesh(innerJetGeo, innerJetMat);
    southInner.rotation.x = Math.PI;
    southInner.position.y = -9200;
    this.pulsarBeamAxis.add(northInner, southInner);

    const magRing = new THREE.Mesh(
      new THREE.TorusGeometry(1320, 22, 8, 40),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    magRing.rotation.x = Math.PI / 2;
    this.pulsarBeamAxis.add(magRing);

    this.pulsarGroup.add(this.pulsarBeamAxis);
    this.sunGroup.add(this.pulsarGroup);

    scene.add(this.sunGroup);

    // Warm Key DirectionalLight paired with cool blue-purple HemisphereLight & subtle AmbientLight
    this.sunLight = new THREE.DirectionalLight(0xffe7c2, 2.75);
    this.sunLight.position.set(0, 200, 1000);
    this.sunLight.castShadow = !isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 50;
    this.sunLight.shadow.camera.far = 2200;
    this.sunLight.shadow.camera.left = -450;
    this.sunLight.shadow.camera.right = 450;
    this.sunLight.shadow.camera.top = 450;
    this.sunLight.shadow.camera.bottom = -450;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    const hemiLight = new THREE.HemisphereLight(0x4f78c8, 0x16122c, 0.95);
    scene.add(hemiLight);

    const ambientFill = new THREE.AmbientLight(0x28365e, 0.55);
    scene.add(ambientFill);

    // 4. Zero-GC Pooled Explosion / Debris Particles (InstancedMesh)
    const burstGeo = new THREE.OctahedronGeometry(1.1, 0);
    const burstMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.2,
      flatShading: true,
      emissive: 0xff7b29,
      emissiveIntensity: 0.65,
    });
    this.burstMesh = new THREE.InstancedMesh(burstGeo, burstMat, EXPLOSION_POOL_SIZE);
    this.burstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.burstMesh.frustumCulled = false;

    for (let i = 0; i < EXPLOSION_POOL_SIZE; i++) {
      this.burstPool.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        scale: 0,
        color: new THREE.Color(0xfbbf24),
      });
      _dummy.position.set(0, 0, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.burstMesh.setMatrixAt(i, _dummy.matrix);
      this.burstMesh.setColorAt(i, new THREE.Color(0xfbbf24));
    }
    this.burstMesh.instanceMatrix.needsUpdate = true;
    if (this.burstMesh.instanceColor) this.burstMesh.instanceColor.needsUpdate = true;
    scene.add(this.burstMesh);
  }

  public readonly sunCoreRadius = 1400;
  public readonly sunScoopRadius = 3800;

  public getSunWorldPosition(): THREE.Vector3 {
    return this.sunGroup.position;
  }

  public setSunAppearance(
    coreHex: number,
    coronaHex: number,
    lightHex: number,
    stellarClass: 'standard' | 'black_hole' | 'pulsar' = 'standard'
  ): void {
    this.currentStellarClass = stellarClass;
    this.standardSunGroup.visible = stellarClass === 'standard';
    this.blackHoleGroup.visible = stellarClass === 'black_hole';
    this.pulsarGroup.visible = stellarClass === 'pulsar';

    this.sunCoreMat.color.setHex(coreHex);
    this.sunSpriteMat.color.setHex(coronaHex);
    this.sunOuterSpriteMat.color.setHex(coronaHex);
    this.sunLight.color.setHex(lightHex);
    this.sunLight.intensity =
      stellarClass === 'black_hole' ? 1.95 : stellarClass === 'pulsar' ? 2.95 : 2.75;
  }

  public updateSunLightFocus(focusPos: THREE.Vector3): void {
    // Aim directional light from the system-center Sun through focusPos so all planets & station facets get true terminator shading
    _relVel.copy(this.sunGroup.position).sub(focusPos);
    const len = _relVel.length();
    if (len > 1) {
      _relVel.divideScalar(len);
    } else {
      _relVel.set(0.5, 0.4, 0.7).normalize();
    }
    this.sunLight.target.position.copy(focusPos);
    this.sunLight.position.copy(focusPos).addScaledVector(_relVel, 950);
    this.sunLight.target.updateMatrixWorld();
  }

  public spawnBurst(
    origin: THREE.Vector3,
    count: number,
    speed: number,
    colorHex: number,
    baseScale = 1.2
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.burstPool[this.burstCursor];
      this.burstCursor = (this.burstCursor + 1) % EXPLOSION_POOL_SIZE;
      slot.active = true;
      slot.pos.copy(origin);
      slot.vel
        .set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1)
        .normalize()
        .multiplyScalar(speed * (0.4 + Math.random() * 0.9));
      slot.life = 0;
      slot.maxLife = 0.35 + Math.random() * 0.45;
      slot.scale = baseScale * (0.65 + Math.random() * 0.8);
      slot.color.setHex(colorHex);
      this.burstMesh.setColorAt(
        (this.burstCursor - 1 + EXPLOSION_POOL_SIZE) % EXPLOSION_POOL_SIZE,
        slot.color
      );
    }
    if (this.burstMesh.instanceColor) this.burstMesh.instanceColor.needsUpdate = true;
  }

  public update(
    dt: number,
    shipPos: THREE.Vector3,
    shipVelocity: THREE.Vector3,
    shipForward: THREE.Vector3,
    warpBoost = 0,
    cruiseBoost = 0
  ): void {
    this.timeAccum += dt;

    // Gentle living pulse on the active stellar centerpiece
    if (this.currentStellarClass === 'standard') {
      const pulse = 1 + Math.sin(this.timeAccum * 1.45) * 0.04;
      this.sunSprite.scale.set(5600 * pulse, 5600 * pulse, 1);
      const outerPulse = 1 + Math.cos(this.timeAccum * 0.95) * 0.06;
      this.sunOuterSprite.scale.set(11200 * outerPulse, 11200 * outerPulse, 1);
      this.sunOuterSpriteMat.opacity = 0.44 + Math.sin(this.timeAccum * 1.2) * 0.06;
    } else if (this.currentStellarClass === 'black_hole') {
      this.blackHoleDiskMesh.rotation.z += dt * 0.35;
      this.blackHoleOuterDiskMesh.rotation.y -= dt * 0.22;
    } else if (this.currentStellarClass === 'pulsar') {
      this.pulsarBeamAxis.rotation.y += dt * 2.45;
    }

    // Keep stars centered on ship
    this.starPoints.position.copy(shipPos);

    // Update periodic ambient shooting stars zipping across deep space
    const mAttr = this.shootingStarLines.geometry.attributes.position as THREE.BufferAttribute;
    const mArr = mAttr.array as Float32Array;
    for (let i = 0; i < AMBIENT_METEOR_POOL_SIZE; i++) {
      const s = this.shootingStars[i];
      if (!s.active) {
        s.cooldown -= dt;
        if (s.cooldown <= 0) {
          s.active = true;
          s.life = 0;
          s.maxLife = 0.65 + Math.random() * 0.7;
          s.length = 170 + Math.random() * 160;
          const theta = Math.random() * Math.PI * 2;
          const phi = Math.acos(2 * Math.random() - 1);
          const dist = 3400 + Math.random() * 4400;
          _randDir.set(
            Math.sin(phi) * Math.cos(theta),
            Math.sin(phi) * Math.sin(theta),
            Math.cos(phi)
          );
          s.pos.copy(shipPos).addScaledVector(_randDir, dist);
          _tangentAlt.crossVectors(_randDir, _xAxis);
          _tangentDir
            .crossVectors(_randDir, _upVec)
            .addScaledVector(_tangentAlt, Math.random() - 0.5);
          if (_tangentDir.lengthSq() < 0.01) _tangentDir.set(1, 0.3, -0.4);
          _tangentDir.normalize();
          const meteorSpeed = 4600 + Math.random() * 3400;
          s.vel.copy(_tangentDir).multiplyScalar(meteorSpeed);
          s.tailDir.copy(_tangentDir).negate();
        } else {
          mArr[i * 6] = shipPos.x;
          mArr[i * 6 + 1] = shipPos.y;
          mArr[i * 6 + 2] = shipPos.z;
          mArr[i * 6 + 3] = shipPos.x;
          mArr[i * 6 + 4] = shipPos.y;
          mArr[i * 6 + 5] = shipPos.z;
          continue;
        }
      }

      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        s.cooldown = 1.6 + Math.random() * 3.8;
        mArr[i * 6] = shipPos.x;
        mArr[i * 6 + 1] = shipPos.y;
        mArr[i * 6 + 2] = shipPos.z;
        mArr[i * 6 + 3] = shipPos.x;
        mArr[i * 6 + 4] = shipPos.y;
        mArr[i * 6 + 5] = shipPos.z;
        continue;
      }

      s.pos.addScaledVector(s.vel, dt);
      const fade = Math.sin((s.life / s.maxLife) * Math.PI);
      const streakLen = s.length * fade;
      mArr[i * 6] = s.pos.x;
      mArr[i * 6 + 1] = s.pos.y;
      mArr[i * 6 + 2] = s.pos.z;
      mArr[i * 6 + 3] = s.pos.x + s.tailDir.x * streakLen;
      mArr[i * 6 + 4] = s.pos.y + s.tailDir.y * streakLen;
      mArr[i * 6 + 5] = s.pos.z + s.tailDir.z * streakLen;
    }
    mAttr.needsUpdate = true;

    // Update wrapping space dust streaks relative to ship position (dramatically stretched in Cruise Drive)
    _relVel.copy(shipVelocity);
    const speed = _relVel.length();
    const normalStreak = Math.max(0.55, Math.min(18, speed * 0.075));
    const streakLen = normalStreak + cruiseBoost * 42 + warpBoost * 46;
    this.dustMat.opacity = 0.42 + cruiseBoost * 0.4;
    this.dustMat.color.copy(this.dustBaseColor).lerp(this.dustCruiseColor, cruiseBoost);

    if (warpBoost > 0.05 || cruiseBoost > 0.15) {
      _relVel.copy(shipForward).multiplyScalar(-streakLen);
    } else if (speed > 1) {
      _relVel.normalize().multiplyScalar(-streakLen);
    } else {
      _relVel.copy(shipForward).multiplyScalar(-0.6);
    }

    const posAttr = this.dustLines.geometry.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;

    for (let i = 0; i < DUST_COUNT; i++) {
      const ox = this.dustOrigins[i * 3];
      const oy = this.dustOrigins[i * 3 + 1];
      const oz = this.dustOrigins[i * 3 + 2];

      let rx = ((ox - shipPos.x) % DUST_BOX_SIZE + DUST_BOX_SIZE) % DUST_BOX_SIZE;
      if (rx > DUST_HALF) rx -= DUST_BOX_SIZE;
      let ry = ((oy - shipPos.y) % DUST_BOX_SIZE + DUST_BOX_SIZE) % DUST_BOX_SIZE;
      if (ry > DUST_HALF) ry -= DUST_BOX_SIZE;
      let rz = ((oz - shipPos.z) % DUST_BOX_SIZE + DUST_BOX_SIZE) % DUST_BOX_SIZE;
      if (rz > DUST_HALF) rz -= DUST_BOX_SIZE;

      const wx = shipPos.x + rx;
      const wy = shipPos.y + ry;
      const wz = shipPos.z + rz;

      arr[i * 6] = wx;
      arr[i * 6 + 1] = wy;
      arr[i * 6 + 2] = wz;
      arr[i * 6 + 3] = wx + _relVel.x;
      arr[i * 6 + 4] = wy + _relVel.y;
      arr[i * 6 + 5] = wz + _relVel.z;
    }
    posAttr.needsUpdate = true;

    // Update Hyperspace Tunnel streaking star-lines during countdown
    if (warpBoost > 0.01) {
      this.hyperspaceLines.visible = true;
      this.hyperspaceLines.position.copy(shipPos);
      this.hyperspaceLines.quaternion.setFromUnitVectors(_negZ, shipForward);
      this.tunnelMat.opacity = Math.min(0.95, 0.25 + warpBoost * 0.72);
      this.tunnelMat.color.setHex(warpBoost > 0.7 ? 0xf0f9ff : 0x7dd3fc);

      const tAttr = this.hyperspaceLines.geometry.attributes.position as THREE.BufferAttribute;
      const tArr = tAttr.array as Float32Array;
      const tunnelSpeed = 160 + warpBoost * warpBoost * 980;
      const lineLen = 10 + warpBoost * 92;

      for (let i = 0; i < HYPERSPACE_LINE_COUNT; i++) {
        const r = this.tunnelSeeds[i * 4];
        const ang = this.tunnelSeeds[i * 4 + 1];
        let z = this.tunnelSeeds[i * 4 + 2];
        const sMult = this.tunnelSeeds[i * 4 + 3];

        z += tunnelSpeed * sMult * dt;
        if (z > 24) {
          z -= HYPERSPACE_DEPTH;
        }
        this.tunnelSeeds[i * 4 + 2] = z;

        const radScale = 1 - warpBoost * 0.18;
        const x = Math.cos(ang) * r * radScale;
        const y = Math.sin(ang) * r * radScale;

        tArr[i * 6] = x;
        tArr[i * 6 + 1] = y;
        tArr[i * 6 + 2] = z;
        tArr[i * 6 + 3] = x * 1.03;
        tArr[i * 6 + 4] = y * 1.03;
        tArr[i * 6 + 5] = z - lineLen * sMult;
      }
      tAttr.needsUpdate = true;
    } else {
      this.hyperspaceLines.visible = false;
    }

    // Update pooled burst particles
    let anyBurstChanged = false;
    for (let i = 0; i < EXPLOSION_POOL_SIZE; i++) {
      const p = this.burstPool[i];
      if (!p.active) continue;
      anyBurstChanged = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.burstMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.pos.addScaledVector(p.vel, dt);
      const t = 1 - p.life / p.maxLife;
      _dummy.position.copy(p.pos);
      _dummy.rotation.set(p.life * 6, p.life * 4, 0);
      _dummy.scale.setScalar(p.scale * t);
      _dummy.updateMatrix();
      this.burstMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (anyBurstChanged) {
      this.burstMesh.instanceMatrix.needsUpdate = true;
    }
  }
}
