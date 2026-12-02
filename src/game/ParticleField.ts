import * as THREE from 'three';
import {
  computeBinaryCompanionPosition,
  computeStarRadii,
  STAR_CATALOG,
  type StarGlowSoftness,
  type StarTypeSpec,
} from './starCatalog';
import {
  computeNearDustParams,
  computeStarLayerOffset,
  computeSystemBackdropPalette,
  DEBRIS_HIT_COOLDOWN_SEC,
  getVisualQualityConfig,
  NEAR_DUST_TUNING,
  STAR_LAYER_PARALLAX,
  STAR_LAYER_RADII,
  type NearDustParams,
} from './spaceDepth';
import type {
  BinaryCompanionSpec,
  StarSystem,
  StarTypeId,
  Vec3Like,
  VisualQuality,
} from './types';

const MAX_DUST_COUNT = 130;
const DUST_BOX_SIZE = 220;
const DUST_HALF = DUST_BOX_SIZE / 2;

const MAX_MID_DEBRIS_COUNT = 64;
const MID_DEBRIS_BOX_SIZE = 780;
const MID_DEBRIS_HALF = MID_DEBRIS_BOX_SIZE / 2;

const MAX_MOTE_NEAR_COUNT = 220;
const MOTE_NEAR_BOX_SIZE = 1500;
const MOTE_NEAR_HALF = MOTE_NEAR_BOX_SIZE / 2;

const MAX_MOTE_FAR_COUNT = 160;
const MOTE_FAR_BOX_SIZE = 3200;
const MOTE_FAR_HALF = MOTE_FAR_BOX_SIZE / 2;

const MAX_STAR_LAYER_COUNTS: readonly [number, number, number] = [440, 660, 880];
const STAR_LAYER_POINT_SIZES: readonly [number, number, number] = [3.7, 3.0, 2.3];
const STAR_LAYER_STREAK_LENGTHS: readonly [number, number, number] = [7800, 5600, 3800];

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

export interface MidDebrisContact {
  index: number;
  wx: number;
  wy: number;
  wz: number;
  radius: number;
  colorHex: number;
  cooldownRemainingSec: number;
}

export interface MidDebrisLaserHit {
  wx: number;
  wy: number;
  wz: number;
  radius: number;
  colorHex: number;
}

interface MidDebrisSeed {
  ox: number;
  oy: number;
  oz: number;
  driftX: number;
  driftY: number;
  driftZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spinX: number;
  spinY: number;
  scale: number;
  radius: number;
  colorHex: number;
  destroyed: boolean;
  respawnTimer: number;
  hitCooldown: number;
  wx: number;
  wy: number;
  wz: number;
  visible: boolean;
}

interface StarLayerRuntime {
  points: THREE.Points;
  pointsGeo: THREE.BufferGeometry;
  pointsMat: THREE.ShaderMaterial;
  streaks: THREE.LineSegments;
  streaksGeo: THREE.BufferGeometry;
  streaksMat: THREE.ShaderMaterial;
  radius: number;
  parallax: number;
  maxCount: number;
  baseStreakLen: number;
}

interface MoteShellRuntime {
  points: THREE.Points;
  geo: THREE.BufferGeometry;
  mat: THREE.ShaderMaterial;
  maxCount: number;
}

const _dummy = new THREE.Object3D();
const _relVel = new THREE.Vector3();
const _travelDir = new THREE.Vector3();
const _negZ = new THREE.Vector3(0, 0, -1);
const _upVec = new THREE.Vector3(0, 1, 0);
const _randDir = new THREE.Vector3();
const _tangentDir = new THREE.Vector3();
const _tangentAlt = new THREE.Vector3();
const _xAxis = new THREE.Vector3(1, 0, 0);

function createStarGlowTexture(softness: StarGlowSoftness): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = size / 2;
    const grad = ctx.createRadialGradient(cx, cx, 4, cx, cx, cx);
    if (softness === 'crisp') {
      grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
      grad.addColorStop(0.1, 'rgba(240, 252, 255, 0.94)');
      grad.addColorStop(0.24, 'rgba(215, 245, 255, 0.42)');
      grad.addColorStop(0.52, 'rgba(180, 230, 255, 0.08)');
      grad.addColorStop(0.8, 'rgba(120, 180, 255, 0.01)');
      grad.addColorStop(1, 'rgba(9, 13, 22, 0)');
    } else if (softness === 'soft') {
      grad.addColorStop(0, 'rgba(255, 246, 235, 0.94)');
      grad.addColorStop(0.22, 'rgba(255, 212, 165, 0.72)');
      grad.addColorStop(0.54, 'rgba(240, 148, 100, 0.24)');
      grad.addColorStop(0.84, 'rgba(150, 90, 140, 0.06)');
      grad.addColorStop(1, 'rgba(9, 13, 22, 0)');
    } else if (softness === 'diffuse') {
      grad.addColorStop(0, 'rgba(255, 244, 228, 0.9)');
      grad.addColorStop(0.26, 'rgba(255, 200, 142, 0.68)');
      grad.addColorStop(0.56, 'rgba(245, 142, 78, 0.34)');
      grad.addColorStop(0.82, 'rgba(180, 95, 70, 0.11)');
      grad.addColorStop(1, 'rgba(9, 13, 22, 0)');
    } else {
      grad.addColorStop(0, 'rgba(255, 250, 232, 1.0)');
      grad.addColorStop(0.18, 'rgba(255, 218, 145, 0.85)');
      grad.addColorStop(0.45, 'rgba(255, 162, 82, 0.30)');
      grad.addColorStop(0.75, 'rgba(130, 100, 210, 0.08)');
      grad.addColorStop(1, 'rgba(9, 13, 22, 0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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

function createBackdropMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uBandPrimary: { value: new THREE.Color(0x1e3a5f) },
      uBandSecondary: { value: new THREE.Color(0x475569) },
      uCoreGlow: { value: new THREE.Color(0x94a3b8) },
      uBandIntensity: { value: 0.32 },
      uNebulaIntensity: { value: 0.18 },
      uDustContrast: { value: 0.44 },
      uTime: { value: 0 },
      uOctaves: { value: 3 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBandPrimary;
      uniform vec3 uBandSecondary;
      uniform vec3 uCoreGlow;
      uniform float uBandIntensity;
      uniform float uNebulaIntensity;
      uniform float uDustContrast;
      uniform float uTime;
      uniform float uOctaves;

      varying vec3 vDir;

      float trigNoise(vec3 p) {
        float n = sin(p.x * 2.3 + p.y * 1.7) * cos(p.z * 2.1 - p.x * 1.3);
        if (uOctaves > 1.5) {
          n += 0.52 * sin(p.y * 4.9 - p.z * 3.7 + uTime * 0.015) * cos(p.x * 4.3 + p.z * 2.9);
        }
        if (uOctaves > 2.5) {
          n += 0.28 * cos(p.z * 8.1 + p.x * 6.7 - uTime * 0.022) * sin(p.y * 7.4 - p.x * 5.2);
        }
        return n * 0.5 + 0.5;
      }

      void main() {
        vec3 d = normalize(vDir);
        float drift = uTime * 0.004;
        vec3 p = vec3(
          d.x * cos(drift) - d.z * sin(drift),
          d.y,
          d.x * sin(drift) + d.z * cos(drift)
        );

        float warp = trigNoise(p * 1.45) - 0.5;
        float bandCoord = d.y + warp * 0.18;
        float mainBand = exp(-pow(abs(bandCoord) * 3.8, 1.7));
        float wideWash = exp(-pow(abs(bandCoord) * 1.9, 1.5)) * 0.42;

        float riftCoord = abs(d.y + warp * 0.11);
        float dustLane = mix(1.0 - uDustContrast, 1.0, smoothstep(0.02, 0.2, riftCoord));

        float coreBias = pow(max(0.0, dot(p, normalize(vec3(0.82, 0.08, 0.56)))), 3.0);
        float cloudDetail = trigNoise(p * 2.4 + vec3(1.7, -0.8, 2.3));
        float offBandLobe = smoothstep(0.54, 0.92, trigNoise(p * 1.85 + vec3(-2.1, 1.4, 0.9)));

        float bandAlpha = (mainBand * (0.62 + 0.38 * cloudDetail) + wideWash) * dustLane;
        vec3 col = uBandPrimary * bandAlpha * uBandIntensity;
        col += uBandSecondary * (offBandLobe * (0.28 + 0.72 * mainBand) + wideWash * 0.35) * uNebulaIntensity;
        col += uCoreGlow * coreBias * mainBand * (uBandIntensity * 0.65);

        float alpha = clamp(bandAlpha * uBandIntensity * 1.25 + offBandLobe * uNebulaIntensity * 0.9, 0.0, 0.72);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
}

function createStarPointsMaterial(pointSize: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uPointSize: { value: pointSize },
      uPixelRatio: { value: 1 },
      uTime: { value: 0 },
      uStreakFade: { value: 1 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute float aPhase;
      attribute float aMag;

      uniform float uPointSize;
      uniform float uPixelRatio;
      uniform float uTime;

      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vColor = color;
        float tw = 0.84 + 0.16 * sin(uTime * 1.8 + aPhase);
        vTwinkle = tw;
        gl_PointSize = uPointSize * aMag * uPixelRatio;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uStreakFade;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        float core = smoothstep(1.0, 0.12, d);
        float alpha = core * vTwinkle * uStreakFade;
        gl_FragColor = vec4(vColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
}

function createStarStreaksMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uStreakVec: { value: new THREE.Vector3() },
      uOpacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute float aTailFlag;

      uniform vec3 uStreakVec;

      varying vec3 vColor;
      varying float vTailAlpha;

      void main() {
        vColor = color;
        vTailAlpha = 1.0 - aTailFlag * 0.9;
        vec3 extruded = position + uStreakVec * aTailFlag;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(extruded, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTailAlpha;

      void main() {
        gl_FragColor = vec4(vColor, uOpacity * vTailAlpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
}

function createNearDustMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(NEAR_DUST_TUNING.baseColorHex) },
      uOpacity: { value: NEAR_DUST_TUNING.stationaryOpacity },
    },
    vertexShader: /* glsl */ `
      attribute float aTailFlag;
      varying float vTailAlpha;

      void main() {
        // Taper from pinpoint head toward whisper-faint tail so streaks read thinner
        vTailAlpha = mix(0.85, 0.04, aTailFlag);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vTailAlpha;

      void main() {
        gl_FragColor = vec4(uColor, uOpacity * vTailAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

function createWrappingMoteMaterial(
  boxSize: number,
  pointSize: number,
  opacity: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uShipPos: { value: new THREE.Vector3() },
      uBoxSize: { value: boxSize },
      uHalfBox: { value: boxSize * 0.5 },
      uPointSize: { value: pointSize },
      uPixelRatio: { value: 1 },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
      uTint: { value: new THREE.Color(0xbae6fd) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aDrift;
      attribute float aScale;

      uniform vec3 uShipPos;
      uniform float uBoxSize;
      uniform float uHalfBox;
      uniform float uPointSize;
      uniform float uPixelRatio;
      uniform float uTime;

      varying float vFade;

      void main() {
        vec3 base = position + aDrift * uTime;
        vec3 rel = mod(mod(base - uShipPos, uBoxSize) + uBoxSize, uBoxSize) - uHalfBox;
        float maxAxis = max(abs(rel.x), max(abs(rel.y), abs(rel.z))) / uHalfBox;
        float edgeFade = smoothstep(1.0, 0.72, maxAxis);
        float dist = length(rel);
        float nearFade = smoothstep(42.0, 145.0, dist);
        vFade = edgeFade * nearFade;

        vec3 worldPos = uShipPos + rel;
        vec4 mvPos = modelViewMatrix * vec4(worldPos, 1.0);
        gl_PointSize = clamp(uPointSize * aScale * uPixelRatio * (460.0 / max(80.0, -mvPos.z)), 1.3, 6.5);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uTint;

      varying float vFade;

      void main() {
        if (vFade <= 0.005) discard;
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        float soft = smoothstep(1.0, 0.15, d);
        gl_FragColor = vec4(uTint, soft * vFade * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
}

function buildMoteShell(
  scene: THREE.Scene,
  maxCount: number,
  boxSize: number,
  pointSize: number,
  opacity: number
): MoteShellRuntime {
  const positions = new Float32Array(maxCount * 3);
  const drifts = new Float32Array(maxCount * 3);
  const scales = new Float32Array(maxCount);

  for (let i = 0; i < maxCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * boxSize;
    positions[i * 3 + 1] = (Math.random() - 0.5) * boxSize;
    positions[i * 3 + 2] = (Math.random() - 0.5) * boxSize;

    drifts[i * 3] = (Math.random() - 0.5) * 6.5;
    drifts[i * 3 + 1] = (Math.random() - 0.5) * 4.5;
    drifts[i * 3 + 2] = (Math.random() - 0.5) * 6.5;

    scales[i] = 0.65 + Math.random() * 0.75;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aDrift', new THREE.BufferAttribute(drifts, 3));
  geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));

  const mat = createWrappingMoteMaterial(boxSize, pointSize, opacity);
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = -4;
  scene.add(points);

  return { points, geo, mat, maxCount };
}

export class ParticleField {
  public readonly backdropMesh: THREE.Mesh;
  public readonly dustLines: THREE.LineSegments;
  public readonly hyperspaceLines: THREE.LineSegments;
  public readonly starPoints: THREE.Points; // primary star layer alias for compatibility
  public readonly starLayers: StarLayerRuntime[] = [];
  public readonly midDebrisMesh: THREE.InstancedMesh;
  public readonly moteShells: MoteShellRuntime[] = [];
  public readonly sunGroup: THREE.Group;
  public readonly standardSunGroup: THREE.Group;
  public readonly blackHoleGroup: THREE.Group;
  public readonly pulsarGroup: THREE.Group;
  public readonly burstMesh: THREE.InstancedMesh;
  public readonly shootingStarLines: THREE.LineSegments;

  private readonly backdropMat: THREE.ShaderMaterial;
  private readonly dustOrigins: Float32Array;
  private readonly dustPositions: Float32Array;
  private readonly midDebrisSeeds: MidDebrisSeed[] = [];
  private readonly tunnelSeeds: Float32Array; // [radius, angle, zOffset, speedMult]
  private readonly tunnelPositions: Float32Array;
  private readonly tunnelMat: THREE.LineBasicMaterial;
  private readonly shootingStars: ShootingStar[] = [];
  private readonly shootingStarPositions: Float32Array;
  private readonly burstPool: BurstParticle[] = [];
  private burstCursor = 0;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly sunGlowTextures: Record<StarGlowSoftness, THREE.CanvasTexture>;
  private readonly sunCoreMesh: THREE.Mesh;
  private readonly sunCoreMat: THREE.MeshBasicMaterial;
  private readonly sunSprite: THREE.Sprite;
  private readonly sunSpriteMat: THREE.SpriteMaterial;
  private readonly sunOuterSprite: THREE.Sprite;
  private readonly sunOuterSpriteMat: THREE.SpriteMaterial;
  private readonly companionGroup: THREE.Group;
  private readonly companionCoreMesh: THREE.Mesh;
  private readonly companionCoreMat: THREE.MeshBasicMaterial;
  private readonly companionInnerSprite: THREE.Sprite;
  private readonly companionInnerSpriteMat: THREE.SpriteMaterial;
  private readonly companionOuterSprite: THREE.Sprite;
  private readonly companionOuterSpriteMat: THREE.SpriteMaterial;
  private readonly companionPosScratch: Vec3Like = { x: 0, y: 0, z: 0 };
  private readonly bhHaloSprite: THREE.Sprite;
  private readonly pulsarGlowSprite: THREE.Sprite;
  private readonly blackHoleDiskMesh: THREE.Mesh;
  private readonly blackHoleOuterDiskMesh: THREE.Mesh;
  private readonly pulsarBeamAxis: THREE.Group;
  private readonly dustMat: THREE.ShaderMaterial;
  private readonly dustBaseColor = new THREE.Color(NEAR_DUST_TUNING.baseColorHex);
  private readonly dustCruiseColor = new THREE.Color(NEAR_DUST_TUNING.cruiseColorHex);
  private readonly dustParams: NearDustParams = { streakLength: 0.15, opacity: 0.012, colorBlend: 0 };
  private readonly moteNearTint = new THREE.Color(0xbae6fd);
  private readonly moteFarTint = new THREE.Color(0xc7d2fe);
  private currentStellarClass: 'standard' | 'black_hole' | 'pulsar' = 'standard';
  private currentStarSpec: StarTypeSpec = STAR_CATALOG.yellow_star;
  private activeCompanion: BinaryCompanionSpec | null = null;
  private visualQuality: VisualQuality = 'high';
  private activeDustCount = MAX_DUST_COUNT;
  private activeMidDebrisCount = MAX_MID_DEBRIS_COUNT;
  private activeStarStreakLayers: 1 | 2 | 3 = 3;
  private shootingStarsEnabled = true;
  private timeAccum = 0;
  private debrisTimeAccum = 0;
  private midDebrisSteppedThisFrame = false;

  constructor(scene: THREE.Scene, isSoftwareGl: boolean) {
    // 0. Far Faint Per-System Galaxy Band & Nebula Backdrop
    const backdropGeo = new THREE.SphereGeometry(136000, 32, 22);
    this.backdropMat = createBackdropMaterial();
    this.backdropMesh = new THREE.Mesh(backdropGeo, this.backdropMat);
    this.backdropMesh.frustumCulled = false;
    this.backdropMesh.renderOrder = -20;
    scene.add(this.backdropMesh);

    // 1. Space Dust Streaks wrapping around player ship (220m box)
    this.dustOrigins = new Float32Array(MAX_DUST_COUNT * 3);
    this.dustPositions = new Float32Array(MAX_DUST_COUNT * 6);
    const dustTailFlags = new Float32Array(MAX_DUST_COUNT * 2);

    for (let i = 0; i < MAX_DUST_COUNT; i++) {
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
      this.dustPositions[i * 6 + 5] = z + 0.15;

      dustTailFlags[i * 2] = 0;
      dustTailFlags[i * 2 + 1] = 1;
    }

    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPositions, 3));
    dustGeo.setAttribute('aTailFlag', new THREE.BufferAttribute(dustTailFlags, 1));
    this.dustMat = createNearDustMaterial();
    this.dustLines = new THREE.LineSegments(dustGeo, this.dustMat);
    this.dustLines.frustumCulled = false;
    scene.add(this.dustLines);

    // 1a. Middle Depth Layer: Sparse Low-Poly Tumbling Debris (780m wrapping box)
    const debrisGeo = new THREE.IcosahedronGeometry(1.0, 0);
    const debrisPos = debrisGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < debrisPos.count; i++) {
      const vx = debrisPos.getX(i);
      const vy = debrisPos.getY(i);
      const vz = debrisPos.getZ(i);
      const warp = 0.78 + 0.34 * Math.abs(Math.sin(vx * 3.1 + vy * 2.7 + vz * 1.9));
      debrisPos.setXYZ(i, vx * warp, vy * (0.72 + 0.25 * Math.cos(vz * 2.5)), vz * warp);
    }
    debrisGeo.computeVertexNormals();

    const debrisMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.14,
      flatShading: true,
    });
    this.midDebrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, MAX_MID_DEBRIS_COUNT);
    this.midDebrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.midDebrisMesh.frustumCulled = false;

    const debrisPaletteHex = [0x64748b, 0x94a3b8, 0x78716c, 0x475569];
    const debrisPalette = debrisPaletteHex.map((hex) => new THREE.Color(hex));
    for (let i = 0; i < MAX_MID_DEBRIS_COUNT; i++) {
      let ox = (Math.random() - 0.5) * MID_DEBRIS_BOX_SIZE;
      let oy = (Math.random() - 0.5) * MID_DEBRIS_BOX_SIZE;
      let oz = (Math.random() - 0.5) * MID_DEBRIS_BOX_SIZE;
      if (ox * ox + oy * oy + oz * oz < 40 * 40) {
        ox += ox >= 0 ? 55 : -55;
      }
      const scale = 1.45 + Math.random() * 2.45;
      this.midDebrisSeeds.push({
        ox,
        oy,
        oz,
        driftX: (Math.random() - 0.5) * 4.2,
        driftY: (Math.random() - 0.5) * 3.0,
        driftZ: (Math.random() - 0.5) * 4.2,
        rotX: Math.random() * Math.PI * 2,
        rotY: Math.random() * Math.PI * 2,
        rotZ: Math.random() * Math.PI * 2,
        spinX: (Math.random() - 0.5) * 0.45,
        spinY: (Math.random() - 0.5) * 0.55,
        scale,
        radius: scale * 0.95,
        colorHex: debrisPaletteHex[i % debrisPaletteHex.length],
        destroyed: false,
        respawnTimer: 0,
        hitCooldown: 0,
        wx: ox,
        wy: oy,
        wz: oz,
        visible: true,
      });
      _dummy.position.set(0, 0, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.midDebrisMesh.setMatrixAt(i, _dummy.matrix);
      this.midDebrisMesh.setColorAt(i, debrisPalette[i % debrisPalette.length]);
    }
    this.midDebrisMesh.instanceMatrix.needsUpdate = true;
    if (this.midDebrisMesh.instanceColor) this.midDebrisMesh.instanceColor.needsUpdate = true;
    scene.add(this.midDebrisMesh);

    // 1b. Middle Depth Layer: Two Faint GPU-Wrapped Mote Shells (1500m & 3200m boxes)
    this.moteShells.push(
      buildMoteShell(scene, MAX_MOTE_NEAR_COUNT, MOTE_NEAR_BOX_SIZE, 2.7, 0.34),
      buildMoteShell(scene, MAX_MOTE_FAR_COUNT, MOTE_FAR_BOX_SIZE, 2.2, 0.24)
    );

    // 1c. Hyperspace Tunnel Star-Lines (activated during 3s jump countdown)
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

    // 2. Three Concentric Layered Parallax Star Spheres + Paired Cruise/Jump Streak Lines
    const palette = [
      new THREE.Color(0xe2e8f0),
      new THREE.Color(0xbae6fd),
      new THREE.Color(0xfef08a),
      new THREE.Color(0xc7d2fe),
    ];

    for (let layerIdx = 0; layerIdx < 3; layerIdx++) {
      const maxCount = MAX_STAR_LAYER_COUNTS[layerIdx];
      const baseRadius = STAR_LAYER_RADII[layerIdx];
      const parallax = STAR_LAYER_PARALLAX[layerIdx];

      const starPos = new Float32Array(maxCount * 3);
      const starColors = new Float32Array(maxCount * 3);
      const starPhases = new Float32Array(maxCount);
      const starMags = new Float32Array(maxCount);

      const streakPos = new Float32Array(maxCount * 6);
      const streakColors = new Float32Array(maxCount * 6);
      const streakTailFlag = new Float32Array(maxCount * 2);

      for (let i = 0; i < maxCount; i++) {
        const u = Math.random();
        const v = Math.random();
        const theta = 2 * Math.PI * u;
        const phi = Math.acos(2 * v - 1);
        const r = baseRadius + (Math.random() - 0.5) * 9000;
        const sx = r * Math.sin(phi) * Math.cos(theta);
        const sy = r * Math.sin(phi) * Math.sin(theta);
        const sz = r * Math.cos(phi);

        starPos[i * 3] = sx;
        starPos[i * 3 + 1] = sy;
        starPos[i * 3 + 2] = sz;

        const c = palette[(i + layerIdx) % palette.length];
        const brightness = (0.48 + Math.random() * 0.52) * (1 - layerIdx * 0.08);
        const cr = c.r * brightness;
        const cg = c.g * brightness;
        const cb = c.b * brightness;

        starColors[i * 3] = cr;
        starColors[i * 3 + 1] = cg;
        starColors[i * 3 + 2] = cb;
        starPhases[i] = Math.random() * Math.PI * 2;
        starMags[i] = 0.72 + Math.random() * 0.56;

        // Paired streak line endpoints share the exact same sky coordinates
        streakPos[i * 6] = sx;
        streakPos[i * 6 + 1] = sy;
        streakPos[i * 6 + 2] = sz;
        streakPos[i * 6 + 3] = sx;
        streakPos[i * 6 + 4] = sy;
        streakPos[i * 6 + 5] = sz;

        streakColors[i * 6] = cr;
        streakColors[i * 6 + 1] = cg;
        streakColors[i * 6 + 2] = cb;
        streakColors[i * 6 + 3] = cr;
        streakColors[i * 6 + 4] = cg;
        streakColors[i * 6 + 5] = cb;

        streakTailFlag[i * 2] = 0;
        streakTailFlag[i * 2 + 1] = 1;
      }

      const pointsGeo = new THREE.BufferGeometry();
      pointsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      pointsGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
      pointsGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));
      pointsGeo.setAttribute('aMag', new THREE.BufferAttribute(starMags, 1));

      const pointsMat = createStarPointsMaterial(STAR_LAYER_POINT_SIZES[layerIdx]);
      const points = new THREE.Points(pointsGeo, pointsMat);
      points.frustumCulled = false;
      points.renderOrder = -12 + layerIdx;
      scene.add(points);

      const streaksGeo = new THREE.BufferGeometry();
      streaksGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
      streaksGeo.setAttribute('color', new THREE.BufferAttribute(streakColors, 3));
      streaksGeo.setAttribute('aTailFlag', new THREE.BufferAttribute(streakTailFlag, 1));

      const streaksMat = createStarStreaksMaterial();
      const streaks = new THREE.LineSegments(streaksGeo, streaksMat);
      streaks.frustumCulled = false;
      streaks.visible = false;
      streaks.renderOrder = -9 + layerIdx;
      scene.add(streaks);

      this.starLayers.push({
        points,
        pointsGeo,
        pointsMat,
        streaks,
        streaksGeo,
        streaksMat,
        radius: baseRadius,
        parallax,
        maxCount,
        baseStreakLen: STAR_LAYER_STREAK_LENGTHS[layerIdx],
      });
    }
    this.starPoints = this.starLayers[0].points;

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

    this.sunGlowTextures = {
      crisp: createStarGlowTexture('crisp'),
      medium: createStarGlowTexture('medium'),
      soft: createStarGlowTexture('soft'),
      diffuse: createStarGlowTexture('diffuse'),
    };
    const sunHaloTex = this.sunGlowTextures.medium;

    // 3a. Standard Star
    this.standardSunGroup = new THREE.Group();
    this.sunCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff3d1, fog: false });
    this.sunCoreMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1400, 2), this.sunCoreMat);
    this.standardSunGroup.add(this.sunCoreMesh);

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

    // Distant Binary Companion Star (outer sky orbit, toggled per system)
    this.companionGroup = new THREE.Group();
    this.companionGroup.visible = false;
    this.companionCoreMat = new THREE.MeshBasicMaterial({ color: 0xfca5a5, fog: false });
    this.companionCoreMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1, 2),
      this.companionCoreMat
    );
    this.companionGroup.add(this.companionCoreMesh);

    this.companionInnerSpriteMat = new THREE.SpriteMaterial({
      map: this.sunGlowTextures.soft,
      color: 0xdc2626,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.companionInnerSprite = new THREE.Sprite(this.companionInnerSpriteMat);
    this.companionGroup.add(this.companionInnerSprite);

    this.companionOuterSpriteMat = new THREE.SpriteMaterial({
      map: this.sunGlowTextures.soft,
      color: 0xdc2626,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.companionOuterSprite = new THREE.Sprite(this.companionOuterSpriteMat);
    this.companionGroup.add(this.companionOuterSprite);

    this.standardSunGroup.add(this.companionGroup);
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

    this.bhHaloSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sunHaloTex,
        color: 0xa855f7,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    this.bhHaloSprite.scale.set(9200, 9200, 1);
    this.blackHoleGroup.add(this.bhHaloSprite);
    this.sunGroup.add(this.blackHoleGroup);

    // 3c. Spinning Pulsar + Magnetic Rings + Twin Relativistic Jet Cones
    this.pulsarGroup = new THREE.Group();
    this.pulsarGroup.visible = false;
    const pulsarCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(760, 2),
      new THREE.MeshBasicMaterial({ color: 0xf0f9ff, fog: false })
    );
    this.pulsarGroup.add(pulsarCore);

    this.pulsarGlowSprite = new THREE.Sprite(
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
    this.pulsarGlowSprite.scale.set(5200, 5200, 1);
    this.pulsarGroup.add(this.pulsarGlowSprite);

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

    this.setVisualQuality(isSoftwareGl ? 'low' : 'high');
  }

  public sunCoreRadius = 1400;
  public sunScoopRadius = 3800;

  public getSunWorldPosition(): THREE.Vector3 {
    return this.sunGroup.position;
  }

  public setPixelRatio(pixelRatio: number): void {
    const clamped = Math.max(1, Math.min(2, pixelRatio));
    for (const layer of this.starLayers) {
      layer.pointsMat.uniforms.uPixelRatio.value = clamped;
    }
    for (const shell of this.moteShells) {
      shell.mat.uniforms.uPixelRatio.value = clamped;
    }
  }

  public setVisualQuality(quality: VisualQuality): void {
    this.visualQuality = quality;
    const cfg = getVisualQualityConfig(quality);

    this.activeDustCount = Math.min(MAX_DUST_COUNT, cfg.nearDustCount);
    this.dustLines.geometry.setDrawRange(0, this.activeDustCount * 2);

    this.activeMidDebrisCount = Math.min(MAX_MID_DEBRIS_COUNT, cfg.midDebrisCount);
    this.midDebrisMesh.count = this.activeMidDebrisCount;
    this.midDebrisMesh.visible = this.activeMidDebrisCount > 0;

    const nearMotes = Math.min(MAX_MOTE_NEAR_COUNT, cfg.midMoteNearCount);
    this.moteShells[0].geo.setDrawRange(0, nearMotes);
    this.moteShells[0].points.visible = nearMotes > 0;

    const farMotes = Math.min(MAX_MOTE_FAR_COUNT, cfg.midMoteFarCount);
    this.moteShells[1].geo.setDrawRange(0, farMotes);
    this.moteShells[1].points.visible = farMotes > 0;

    for (let i = 0; i < this.starLayers.length; i++) {
      const layer = this.starLayers[i];
      const count = Math.min(layer.maxCount, cfg.starLayerCounts[i]);
      layer.pointsGeo.setDrawRange(0, count);
      layer.streaksGeo.setDrawRange(0, count * 2);
    }

    this.activeStarStreakLayers = cfg.starStreakLayers;
    this.backdropMat.uniforms.uOctaves.value = cfg.backdropOctaves;
    this.shootingStarsEnabled = cfg.shootingStarsEnabled;
    this.shootingStarLines.visible = cfg.shootingStarsEnabled;
    this.companionOuterSprite.visible = quality !== 'low';
  }

  public getVisualQuality(): VisualQuality {
    return this.visualQuality;
  }

  public setSystemBackdrop(system: StarSystem): void {
    const pal = computeSystemBackdropPalette(system);
    (this.backdropMat.uniforms.uBandPrimary.value as THREE.Color).setHex(pal.bandPrimaryHex);
    (this.backdropMat.uniforms.uBandSecondary.value as THREE.Color).setHex(pal.bandSecondaryHex);
    (this.backdropMat.uniforms.uCoreGlow.value as THREE.Color).setHex(pal.coreGlowHex);
    this.backdropMat.uniforms.uBandIntensity.value = pal.bandIntensity;
    this.backdropMat.uniforms.uNebulaIntensity.value = pal.nebulaIntensity;
    this.backdropMat.uniforms.uDustContrast.value = pal.dustLaneContrast;
    this.backdropMesh.rotation.set(pal.bandTiltX, pal.bandTiltY, pal.bandTiltZ);

    // Subtly harmonize mid-depth mote tint with the system's backdrop
    this.moteNearTint.setHex(0xcbeafe).lerp(
      this.backdropMat.uniforms.uCoreGlow.value as THREE.Color,
      0.24
    );
    this.moteFarTint.setHex(0xc7d2fe).lerp(
      this.backdropMat.uniforms.uBandSecondary.value as THREE.Color,
      0.32
    );
    (this.moteShells[0].mat.uniforms.uTint.value as THREE.Color).copy(this.moteNearTint);
    (this.moteShells[1].mat.uniforms.uTint.value as THREE.Color).copy(this.moteFarTint);

    this.resetMidDebrisField();
  }

  public resetMidDebrisField(): void {
    for (let i = 0; i < this.midDebrisSeeds.length; i++) {
      const seed = this.midDebrisSeeds[i];
      seed.destroyed = false;
      seed.respawnTimer = 0;
      seed.hitCooldown = 0;
    }
  }

  private respawnMidDebrisSeed(
    seed: MidDebrisSeed,
    shipPos: THREE.Vector3,
    shipForward: THREE.Vector3
  ): void {
    // Spawn on the outer boundary fade rim (maxAxis ~0.96..0.995) out of sight behind/beside the ship
    const rim = (0.96 + Math.random() * 0.035) * MID_DEBRIS_HALF;
    const axis = Math.floor(Math.random() * 3);
    const sgn = Math.random() < 0.5 ? -1 : 1;
    let rx = axis === 0 ? sgn * rim : (Math.random() * 2 - 1) * 0.92 * MID_DEBRIS_HALF;
    let ry = axis === 1 ? sgn * rim : (Math.random() * 2 - 1) * 0.92 * MID_DEBRIS_HALF;
    let rz = axis === 2 ? sgn * rim : (Math.random() * 2 - 1) * 0.92 * MID_DEBRIS_HALF;

    if (rx * shipForward.x + ry * shipForward.y + rz * shipForward.z > 0.1 * MID_DEBRIS_HALF) {
      rx = -rx;
      ry = -ry;
      rz = -rz;
    }

    seed.driftX = (Math.random() - 0.5) * 4.2;
    seed.driftY = (Math.random() - 0.5) * 3.0;
    seed.driftZ = (Math.random() - 0.5) * 4.2;
    seed.rotX = Math.random() * Math.PI * 2;
    seed.rotY = Math.random() * Math.PI * 2;
    seed.rotZ = Math.random() * Math.PI * 2;
    seed.spinX = (Math.random() - 0.5) * 0.45;
    seed.spinY = (Math.random() - 0.5) * 0.55;
    seed.scale = 1.45 + Math.random() * 2.45;
    seed.radius = seed.scale * 0.95;

    seed.ox = shipPos.x + rx - seed.driftX * this.debrisTimeAccum;
    seed.oy = shipPos.y + ry - seed.driftY * this.debrisTimeAccum;
    seed.oz = shipPos.z + rz - seed.driftZ * this.debrisTimeAccum;
    seed.destroyed = false;
    seed.respawnTimer = 0;
    seed.wx = shipPos.x + rx;
    seed.wy = shipPos.y + ry;
    seed.wz = shipPos.z + rz;
    seed.visible = true;
  }

  public updateMidDebris(
    dt: number,
    shipPos: THREE.Vector3,
    shipForward: THREE.Vector3
  ): void {
    this.debrisTimeAccum += dt;
    this.midDebrisSteppedThisFrame = true;

    for (let i = 0; i < this.midDebrisSeeds.length; i++) {
      const seed = this.midDebrisSeeds[i];
      if (seed.hitCooldown > 0) {
        seed.hitCooldown = Math.max(0, seed.hitCooldown - dt);
      }
      if (seed.destroyed) {
        seed.respawnTimer -= dt;
        if (seed.respawnTimer <= 0) {
          this.respawnMidDebrisSeed(seed, shipPos, shipForward);
        }
      }
    }

    if (this.activeMidDebrisCount <= 0) return;

    for (let i = 0; i < this.activeMidDebrisCount; i++) {
      const seed = this.midDebrisSeeds[i];
      if (seed.destroyed) {
        seed.visible = false;
        _dummy.position.set(shipPos.x, shipPos.y, shipPos.z);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.midDebrisMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      const px = seed.ox + seed.driftX * this.debrisTimeAccum;
      const py = seed.oy + seed.driftY * this.debrisTimeAccum;
      const pz = seed.oz + seed.driftZ * this.debrisTimeAccum;

      let rx = ((px - shipPos.x) % MID_DEBRIS_BOX_SIZE + MID_DEBRIS_BOX_SIZE) % MID_DEBRIS_BOX_SIZE;
      if (rx > MID_DEBRIS_HALF) rx -= MID_DEBRIS_BOX_SIZE;
      let ry = ((py - shipPos.y) % MID_DEBRIS_BOX_SIZE + MID_DEBRIS_BOX_SIZE) % MID_DEBRIS_BOX_SIZE;
      if (ry > MID_DEBRIS_HALF) ry -= MID_DEBRIS_BOX_SIZE;
      let rz = ((pz - shipPos.z) % MID_DEBRIS_BOX_SIZE + MID_DEBRIS_BOX_SIZE) % MID_DEBRIS_BOX_SIZE;
      if (rz > MID_DEBRIS_HALF) rz -= MID_DEBRIS_BOX_SIZE;

      const maxAxis = Math.max(Math.abs(rx), Math.abs(ry), Math.abs(rz)) / MID_DEBRIS_HALF;
      const edgeFade = Math.max(0, Math.min(1, (1 - maxAxis) / 0.24));

      seed.wx = shipPos.x + rx;
      seed.wy = shipPos.y + ry;
      seed.wz = shipPos.z + rz;
      seed.visible = edgeFade > 0.04;

      const finalScale = seed.scale * edgeFade;
      _dummy.position.set(seed.wx, seed.wy, seed.wz);
      _dummy.rotation.set(
        seed.rotX + seed.spinX * this.debrisTimeAccum,
        seed.rotY + seed.spinY * this.debrisTimeAccum,
        seed.rotZ
      );
      _dummy.scale.setScalar(finalScale);
      _dummy.updateMatrix();
      this.midDebrisMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.midDebrisMesh.instanceMatrix.needsUpdate = true;
  }

  public shatterMidDebris(index: number, hitCooldownSec = DEBRIS_HIT_COOLDOWN_SEC): void {
    if (index < 0 || index >= this.midDebrisSeeds.length) return;
    const seed = this.midDebrisSeeds[index];
    seed.destroyed = true;
    seed.visible = false;
    seed.respawnTimer = 1.6 + Math.random() * 1.4;
    if (hitCooldownSec > seed.hitCooldown) {
      seed.hitCooldown = hitCooldownSec;
    }
    if (index < this.activeMidDebrisCount) {
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.midDebrisMesh.setMatrixAt(index, _dummy.matrix);
      this.midDebrisMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public findMidDebrisContact(
    prevShipPos: THREE.Vector3,
    currShipPos: THREE.Vector3,
    shipRadius: number,
    startIndex: number,
    outContact: MidDebrisContact
  ): number {
    if (this.activeMidDebrisCount <= 0 || startIndex >= this.activeMidDebrisCount) return -1;

    const sx = currShipPos.x - prevShipPos.x;
    const sy = currShipPos.y - prevShipPos.y;
    const sz = currShipPos.z - prevShipPos.z;
    const stepLenSq = sx * sx + sy * sy + sz * sz;
    const halfStep = Math.sqrt(stepLenSq) * 0.5;
    const midX = (prevShipPos.x + currShipPos.x) * 0.5;
    const midY = (prevShipPos.y + currShipPos.y) * 0.5;
    const midZ = (prevShipPos.z + currShipPos.z) * 0.5;
    const broadphaseR = halfStep + shipRadius + 4.5;
    const broadphaseSq = broadphaseR * broadphaseR;

    for (let i = startIndex; i < this.activeMidDebrisCount; i++) {
      const seed = this.midDebrisSeeds[i];
      if (seed.destroyed || !seed.visible) continue;

      const mdx = seed.wx - midX;
      const mdy = seed.wy - midY;
      const mdz = seed.wz - midZ;
      if (mdx * mdx + mdy * mdy + mdz * mdz > broadphaseSq) continue;

      let t = 0;
      if (stepLenSq > 0.0001) {
        t =
          ((seed.wx - prevShipPos.x) * sx +
            (seed.wy - prevShipPos.y) * sy +
            (seed.wz - prevShipPos.z) * sz) /
          stepLenSq;
        if (t < 0) t = 0;
        else if (t > 1) t = 1;
      }

      const cx = prevShipPos.x + sx * t;
      const cy = prevShipPos.y + sy * t;
      const cz = prevShipPos.z + sz * t;
      const dx = seed.wx - cx;
      const dy = seed.wy - cy;
      const dz = seed.wz - cz;
      const hitR = shipRadius + seed.radius;
      if (dx * dx + dy * dy + dz * dz <= hitR * hitR) {
        outContact.index = i;
        outContact.wx = seed.wx;
        outContact.wy = seed.wy;
        outContact.wz = seed.wz;
        outContact.radius = seed.radius;
        outContact.colorHex = seed.colorHex;
        outContact.cooldownRemainingSec = seed.hitCooldown;
        return i;
      }
    }
    return -1;
  }

  public checkMidDebrisLaserHit(
    prevBoltPos: THREE.Vector3,
    currBoltPos: THREE.Vector3,
    hitMargin: number,
    outHit: MidDebrisLaserHit
  ): boolean {
    if (this.activeMidDebrisCount <= 0) return false;

    const sx = currBoltPos.x - prevBoltPos.x;
    const sy = currBoltPos.y - prevBoltPos.y;
    const sz = currBoltPos.z - prevBoltPos.z;
    const stepLenSq = sx * sx + sy * sy + sz * sz;
    const halfStep = Math.sqrt(stepLenSq) * 0.5;
    const midX = (prevBoltPos.x + currBoltPos.x) * 0.5;
    const midY = (prevBoltPos.y + currBoltPos.y) * 0.5;
    const midZ = (prevBoltPos.z + currBoltPos.z) * 0.5;
    const broadphaseR = halfStep + hitMargin + 4.5;
    const broadphaseSq = broadphaseR * broadphaseR;

    for (let i = 0; i < this.activeMidDebrisCount; i++) {
      const seed = this.midDebrisSeeds[i];
      if (seed.destroyed || !seed.visible) continue;

      const mdx = seed.wx - midX;
      const mdy = seed.wy - midY;
      const mdz = seed.wz - midZ;
      if (mdx * mdx + mdy * mdy + mdz * mdz > broadphaseSq) continue;

      let t = 0;
      if (stepLenSq > 0.0001) {
        t =
          ((seed.wx - prevBoltPos.x) * sx +
            (seed.wy - prevBoltPos.y) * sy +
            (seed.wz - prevBoltPos.z) * sz) /
          stepLenSq;
        if (t < 0) t = 0;
        else if (t > 1) t = 1;
      }

      const cx = prevBoltPos.x + sx * t;
      const cy = prevBoltPos.y + sy * t;
      const cz = prevBoltPos.z + sz * t;
      const dx = seed.wx - cx;
      const dy = seed.wy - cy;
      const dz = seed.wz - cz;
      const hitR = seed.radius + hitMargin;
      if (dx * dx + dy * dy + dz * dz <= hitR * hitR) {
        outHit.wx = seed.wx;
        outHit.wy = seed.wy;
        outHit.wz = seed.wz;
        outHit.radius = seed.radius;
        outHit.colorHex = seed.colorHex;
        this.shatterMidDebris(i, 0);
        return true;
      }
    }
    return false;
  }

  public setSunAppearance(
    coreHex: number,
    coronaHex: number,
    lightHex: number,
    stellarClass: 'standard' | 'black_hole' | 'pulsar' = 'standard',
    starType?: StarTypeId,
    binaryCompanion?: BinaryCompanionSpec | null
  ): void {
    this.currentStellarClass = stellarClass;
    this.standardSunGroup.visible = stellarClass === 'standard';
    this.blackHoleGroup.visible = stellarClass === 'black_hole';
    this.pulsarGroup.visible = stellarClass === 'pulsar';

    const resolvedType: StarTypeId =
      starType ??
      (stellarClass === 'black_hole'
        ? 'black_hole'
        : stellarClass === 'pulsar'
          ? 'pulsar'
          : 'yellow_star');
    const spec = STAR_CATALOG[resolvedType] ?? STAR_CATALOG.yellow_star;
    this.currentStarSpec = spec;

    const radii = computeStarRadii(stellarClass, resolvedType);
    this.sunCoreRadius = radii.sunRadius;
    this.sunScoopRadius = radii.sunScoopRadius;

    this.sunCoreMat.color.setHex(coreHex);
    this.sunCoreMesh.scale.setScalar(spec.radiusMeters / 1400);

    const glowTex = this.sunGlowTextures[spec.glowSoftness];
    if (this.sunSpriteMat.map !== glowTex) {
      this.sunSpriteMat.map = glowTex;
      this.sunSpriteMat.needsUpdate = true;
    }
    if (this.sunOuterSpriteMat.map !== glowTex) {
      this.sunOuterSpriteMat.map = glowTex;
      this.sunOuterSpriteMat.needsUpdate = true;
    }

    this.sunSpriteMat.color.setHex(coronaHex);
    this.sunSpriteMat.opacity = spec.innerOpacity;
    this.sunOuterSpriteMat.color.setHex(coronaHex);
    this.sunOuterSpriteMat.opacity = spec.outerOpacity;

    const innerBase = spec.radiusMeters * spec.innerGlowScale * 2;
    const outerBase = spec.radiusMeters * spec.outerGlowScale * 2;
    this.sunSprite.scale.set(innerBase, innerBase, 1);
    this.sunOuterSprite.scale.set(outerBase, outerBase, 1);

    this.sunLight.color.setHex(lightHex);
    this.sunLight.intensity = spec.lightIntensity;

    this.activeCompanion = stellarClass === 'standard' ? (binaryCompanion ?? null) : null;
    if (this.activeCompanion) {
      const compSpec = STAR_CATALOG[this.activeCompanion.starType] ?? STAR_CATALOG.red_dwarf;
      const compTex = this.sunGlowTextures[compSpec.glowSoftness];
      this.companionGroup.visible = true;
      this.companionCoreMat.color.setHex(this.activeCompanion.coreColorHex);
      this.companionCoreMesh.scale.setScalar(this.activeCompanion.radiusMeters);

      if (this.companionInnerSpriteMat.map !== compTex) {
        this.companionInnerSpriteMat.map = compTex;
        this.companionInnerSpriteMat.needsUpdate = true;
      }
      if (this.companionOuterSpriteMat.map !== compTex) {
        this.companionOuterSpriteMat.map = compTex;
        this.companionOuterSpriteMat.needsUpdate = true;
      }

      this.companionInnerSpriteMat.color.setHex(this.activeCompanion.coronaColorHex);
      this.companionInnerSpriteMat.opacity = compSpec.innerOpacity * 0.92;
      this.companionOuterSpriteMat.color.setHex(this.activeCompanion.coronaColorHex);
      this.companionOuterSpriteMat.opacity = compSpec.outerOpacity * 0.78;
      this.companionOuterSprite.visible = this.visualQuality !== 'low';

      computeBinaryCompanionPosition(
        this.activeCompanion,
        this.timeAccum,
        this.companionPosScratch
      );
      this.companionGroup.position.set(
        this.companionPosScratch.x,
        this.companionPosScratch.y,
        this.companionPosScratch.z
      );
      const compInner = this.activeCompanion.radiusMeters * compSpec.innerGlowScale * 2;
      const compOuter = this.activeCompanion.radiusMeters * compSpec.outerGlowScale * 2;
      this.companionInnerSprite.scale.set(compInner, compInner, 1);
      this.companionOuterSprite.scale.set(compOuter, compOuter, 1);
    } else {
      this.companionGroup.visible = false;
    }
  }

  public updateSunLightFocus(focusPos: THREE.Vector3): void {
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

    // 0. Stellar centerpiece living motion & distant angular prominence floor
    const sunDist = shipPos.length();
    if (this.currentStellarClass === 'standard') {
      const spec = this.currentStarSpec;
      const pulseWave = Math.sin(this.timeAccum * spec.pulseFreq);
      const pulse = 1 + pulseWave * spec.pulseAmp;
      const coreScale = (spec.radiusMeters / 1400) * (1 + pulseWave * spec.pulseAmp * 0.28);
      this.sunCoreMesh.scale.setScalar(coreScale);

      const baseInner = spec.radiusMeters * spec.innerGlowScale * 2;
      const innerScale = Math.max(baseInner * pulse, sunDist * spec.distantAngularInner);
      this.sunSprite.scale.set(innerScale, innerScale, 1);

      const outerPulse =
        1 + Math.cos(this.timeAccum * (spec.pulseFreq * 0.68)) * (spec.pulseAmp * 1.35);
      const baseOuter = spec.radiusMeters * spec.outerGlowScale * 2;
      const outerScale = Math.max(baseOuter * outerPulse, sunDist * spec.distantAngularOuter);
      this.sunOuterSprite.scale.set(outerScale, outerScale, 1);
      this.sunOuterSpriteMat.opacity = Math.max(
        0.18,
        spec.outerOpacity +
          Math.sin(this.timeAccum * spec.pulseFreq * 0.82) * Math.max(0.03, spec.pulseAmp * 0.9)
      );

      if (this.activeCompanion) {
        computeBinaryCompanionPosition(
          this.activeCompanion,
          this.timeAccum,
          this.companionPosScratch
        );
        this.companionGroup.position.set(
          this.companionPosScratch.x,
          this.companionPosScratch.y,
          this.companionPosScratch.z
        );
        const compDist = this.companionGroup.position.distanceTo(shipPos);
        const compSpec = STAR_CATALOG[this.activeCompanion.starType] ?? STAR_CATALOG.red_dwarf;
        const compPulse =
          1 + Math.sin(this.timeAccum * compSpec.pulseFreq + 1.3) * compSpec.pulseAmp;
        const compInner = Math.max(
          this.activeCompanion.radiusMeters * compSpec.innerGlowScale * 2 * compPulse,
          compDist * 0.022
        );
        const compOuter = Math.max(
          this.activeCompanion.radiusMeters * compSpec.outerGlowScale * 2 * compPulse,
          compDist * 0.048
        );
        this.companionInnerSprite.scale.set(compInner, compInner, 1);
        this.companionOuterSprite.scale.set(compOuter, compOuter, 1);
      }
    } else if (this.currentStellarClass === 'black_hole') {
      this.blackHoleDiskMesh.rotation.z += dt * 0.35;
      this.blackHoleOuterDiskMesh.rotation.y -= dt * 0.22;
      const bhScale = Math.max(9200, sunDist * 0.095);
      this.bhHaloSprite.scale.set(bhScale, bhScale, 1);
    } else if (this.currentStellarClass === 'pulsar') {
      this.pulsarBeamAxis.rotation.y += dt * 2.45;
      const pulsarScale = Math.max(5200, sunDist * 0.085);
      this.pulsarGlowSprite.scale.set(pulsarScale, pulsarScale, 1);
    }

    // 1. Far Per-System Backdrop (micro-parallax translation only, slow drift)
    const backdropOffset = computeStarLayerOffset(shipPos, 0.001, 2000);
    this.backdropMesh.position.set(backdropOffset.x, backdropOffset.y, backdropOffset.z);
    this.backdropMat.uniforms.uTime.value = this.timeAccum;

    // 2. Layered Parallax Starfield + Smooth Cruise / Jump Star Streaks
    _relVel.copy(shipVelocity);
    const speed = _relVel.length();
    if (warpBoost > 0.05 || cruiseBoost > 0.15) {
      _travelDir.copy(shipForward).normalize();
    } else if (speed > 1) {
      _travelDir.copy(_relVel).divideScalar(speed);
    } else {
      _travelDir.copy(shipForward).normalize();
    }

    const streakIntensity = Math.min(1, cruiseBoost * 0.92 + warpBoost * 1.15);
    const pointFade = Math.max(0.28, 1 - streakIntensity * 0.62);

    for (let i = 0; i < this.starLayers.length; i++) {
      const layer = this.starLayers[i];
      const anchor = computeStarLayerOffset(shipPos, layer.parallax);
      layer.points.position.set(anchor.x, anchor.y, anchor.z);
      layer.pointsMat.uniforms.uTime.value = this.timeAccum;
      layer.pointsMat.uniforms.uStreakFade.value = pointFade;

      const showStreaks = streakIntensity > 0.02 && i < this.activeStarStreakLayers;
      layer.streaks.visible = showStreaks;
      if (showStreaks) {
        layer.streaks.position.set(anchor.x, anchor.y, anchor.z);
        const len =
          layer.baseStreakLen * (cruiseBoost * 0.85 + warpBoost * 1.55);
        (layer.streaksMat.uniforms.uStreakVec.value as THREE.Vector3)
          .copy(_travelDir)
          .multiplyScalar(-len);
        layer.streaksMat.uniforms.uOpacity.value = Math.min(0.88, streakIntensity * (0.95 - i * 0.16));
      }
    }

    // 3. Middle Depth Layer: GPU-wrapped Mote Shells (1500m & 3200m)
    for (let i = 0; i < this.moteShells.length; i++) {
      const shell = this.moteShells[i];
      if (!shell.points.visible) continue;
      (shell.mat.uniforms.uShipPos.value as THREE.Vector3).copy(shipPos);
      shell.mat.uniforms.uTime.value = this.timeAccum;
    }

    // 4. Middle Depth Layer: Sparse Flat-Shaded Tumbling Debris (780m box)
    if (!this.midDebrisSteppedThisFrame) {
      this.updateMidDebris(dt, shipPos, shipForward);
    }
    this.midDebrisSteppedThisFrame = false;

    // 5. Ambient Shooting Stars (disabled on Low quality)
    if (this.shootingStarsEnabled) {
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
    }

    // 6. Near Space Dust Streaks wrapping around player ship
    const dustParams = computeNearDustParams(speed, cruiseBoost, warpBoost, this.dustParams);
    const streakLen = dustParams.streakLength;
    this.dustMat.uniforms.uOpacity.value = dustParams.opacity;
    (this.dustMat.uniforms.uColor.value as THREE.Color)
      .copy(this.dustBaseColor)
      .lerp(this.dustCruiseColor, dustParams.colorBlend);

    if (warpBoost > 0.05 || cruiseBoost > 0.15) {
      _relVel.copy(shipForward).multiplyScalar(-streakLen);
    } else if (speed > 1) {
      _relVel.normalize().multiplyScalar(-streakLen);
    } else {
      _relVel.copy(shipForward).multiplyScalar(-streakLen);
    }

    const posAttr = this.dustLines.geometry.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;

    for (let i = 0; i < this.activeDustCount; i++) {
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

    // 7. Hyperspace Tunnel streaking star-lines during countdown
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

    // 8. Pooled burst particles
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
