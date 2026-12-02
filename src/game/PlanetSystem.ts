import * as THREE from 'three';
import {
  attachFacetOutlines,
  createDistantCueTexture,
  createFlatMaterial,
} from './LowPolyHelpers';
import {
  computeLandmarkCueOpacityAndScale,
  computePlanetRotationRates,
  computeRingWobbleAndDrift,
  getPlanetVisualQualityConfig,
  type PlanetVisualQualityConfig,
  type RingWobbleAndDrift,
} from './spaceDepth';
import type { PlanetSpec, SystemLayoutPlan } from './systemLayout';
import type { VisualQuality } from './types';

interface PlanetRuntime {
  spec: PlanetSpec;
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  bodyMat: THREE.ShaderMaterial;
  baseRimStrength: number;
  cloudMesh: THREE.Mesh | null;
  cloudGeo: THREE.BufferGeometry | null;
  cloudTriCount: number;
  cloudMat: THREE.ShaderMaterial | null;
  atmoMesh: THREE.Mesh;
  atmoMat: THREE.ShaderMaterial;
  baseHaloStrength: number;
  ringGroup: THREE.Group | null;
  ringBandMeshes: THREE.Mesh[];
  ringMats: THREE.ShaderMaterial[];
  cueSprite: THREE.Sprite;
  cueMat: THREE.SpriteMaterial;
  moonPivot: THREE.Group | null;
  moonMesh: THREE.Mesh | null;
  moonMat: THREE.ShaderMaterial | null;
  spinSpeed: number;
  cloudSpinSpeed: number;
}

interface ShuttleRuntime {
  group: THREE.Group;
  center: THREE.Vector3;
  radiusA: number;
  radiusB: number;
  tiltY: number;
  phase: number;
  angularSpeed: number;
  prevPos: THREE.Vector3;
  trailMesh: THREE.Mesh;
  trailMat: THREE.MeshBasicMaterial;
}

const _nextPos = new THREE.Vector3();
const _lookAhead = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _lookMat = new THREE.Matrix4();
const _targetQuat = new THREE.Quaternion();
const _ringOut: RingWobbleAndDrift = {
  tiltX: 0,
  tiltZ: 0,
  bandAngles: [0, 0, 0],
};

function createSeededRand(seed: number): () => number {
  let a = (seed + 79193) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createPlanetSurfaceMaterial(params: {
  sunPos: THREE.Vector3;
  sunColor: THREE.Color;
  atmoColorHex: number;
  isGasGiant: boolean;
  rimStrength: number;
  twilightStrength: number;
  isVolcanic?: boolean;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunPos: { value: params.sunPos.clone() },
      uSunColor: { value: params.sunColor.clone() },
      uAtmoColor: { value: new THREE.Color(params.atmoColorHex) },
      uInvScaleSq: {
        value: params.isGasGiant
          ? new THREE.Vector3(1, 1 / (0.91 * 0.91), 1)
          : new THREE.Vector3(1, 1, 1),
      },
      uRimStrength: { value: params.rimStrength },
      uTwilightStrength: { value: params.twilightStrength },
      uVolcanicGlow: { value: params.isVolcanic ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      uniform vec3 uInvScaleSq;

      varying vec3 vColor;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vColor = color;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * (normal * uInvScaleSq));
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunPos;
      uniform vec3 uSunColor;
      uniform vec3 uAtmoColor;
      uniform float uRimStrength;
      uniform float uTwilightStrength;
      uniform float uVolcanicGlow;

      varying vec3 vColor;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunPos - vWorldPos);
        vec3 V = normalize(cameraPosition - vWorldPos);

        float ndotl = dot(N, L);
        float dayFactor = smoothstep(-0.14, 0.28, ndotl);
        float twilight = exp(-pow((ndotl - 0.03) / 0.16, 2.0)) * uTwilightStrength;

        vec3 nightBase = vColor * 0.065;
        vec3 dayLit = vColor * uSunColor * (1.04 + 0.24 * max(ndotl, 0.0));
        vec3 col = mix(nightBase, dayLit, dayFactor);

        col += mix(uAtmoColor, uSunColor, 0.34) * twilight * (0.35 + 0.65 * vColor);

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.7);
        float sunMask = smoothstep(-0.22, 0.55, ndotl);
        col += mix(uAtmoColor, uSunColor, 0.22) * fresnel * sunMask * uRimStrength;

        if (uVolcanicGlow > 0.5 && vColor.r > 0.32 && vColor.r > vColor.b * 2.4) {
          col += vColor * 0.42 * (1.0 - dayFactor * 0.55);
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    fog: false,
  });
}

function createAtmosphereHaloMaterial(params: {
  sunPos: THREE.Vector3;
  sunColor: THREE.Color;
  atmoColorHex: number;
  isGasGiant: boolean;
  haloStrength: number;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunPos: { value: params.sunPos.clone() },
      uSunColor: { value: params.sunColor.clone() },
      uAtmoColor: { value: new THREE.Color(params.atmoColorHex) },
      uInvScaleSq: {
        value: params.isGasGiant
          ? new THREE.Vector3(1, 1 / (0.91 * 0.91), 1)
          : new THREE.Vector3(1, 1, 1),
      },
      uHaloStrength: { value: params.haloStrength },
    },
    vertexShader: /* glsl */ `
      uniform vec3 uInvScaleSq;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * (normal * uInvScaleSq));
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunPos;
      uniform vec3 uSunColor;
      uniform vec3 uAtmoColor;
      uniform float uHaloStrength;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunPos - vWorldPos);
        vec3 V = normalize(cameraPosition - vWorldPos);

        float ndotl = dot(N, L);
        float sunMask = smoothstep(-0.26, 0.45, ndotl);
        float limb = smoothstep(0.0, 0.33, -dot(N, V));
        vec3 haloCol = mix(uAtmoColor, uSunColor, 0.24);
        float alpha = limb * sunMask * uHaloStrength;

        gl_FragColor = vec4(haloCol, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
}

function createCloudLayerMaterial(params: {
  sunPos: THREE.Vector3;
  sunColor: THREE.Color;
  atmoColorHex: number;
  isGasGiant: boolean;
  twilightStrength: number;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunPos: { value: params.sunPos.clone() },
      uSunColor: { value: params.sunColor.clone() },
      uAtmoColor: { value: new THREE.Color(params.atmoColorHex) },
      uInvScaleSq: {
        value: params.isGasGiant
          ? new THREE.Vector3(1, 1 / (0.91 * 0.91), 1)
          : new THREE.Vector3(1, 1, 1),
      },
      uTwilightStrength: { value: params.twilightStrength },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute float aAlpha;
      uniform vec3 uInvScaleSq;

      varying vec3 vColor;
      varying float vAlpha;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vColor = color;
        vAlpha = aAlpha;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * (normal * uInvScaleSq));
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunPos;
      uniform vec3 uSunColor;
      uniform vec3 uAtmoColor;
      uniform float uTwilightStrength;

      varying vec3 vColor;
      varying float vAlpha;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunPos - vWorldPos);

        float ndotl = dot(N, L);
        float dayFactor = smoothstep(-0.14, 0.28, ndotl);
        float twilight = exp(-pow((ndotl - 0.03) / 0.16, 2.0)) * uTwilightStrength;

        vec3 nightCol = vColor * 0.08;
        vec3 dayCol = vColor * uSunColor * (1.04 + 0.16 * max(ndotl, 0.0));
        vec3 col = mix(nightCol, dayCol, dayFactor);
        col += mix(uAtmoColor, uSunColor, 0.42) * twilight * 0.48;

        float alpha = vAlpha * mix(0.08, 1.0, clamp(dayFactor + twilight * 0.72, 0.0, 1.0));
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
}

function createRingBandMaterial(params: {
  sunPos: THREE.Vector3;
  sunColor: THREE.Color;
  planetPos: THREE.Vector3;
  planetRadius: number;
  isGasGiant: boolean;
  opacity: number;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunPos: { value: params.sunPos.clone() },
      uSunColor: { value: params.sunColor.clone() },
      uPlanetPos: { value: params.planetPos.clone() },
      uPlanetRadius: { value: params.planetRadius },
      uPlanetInvY: { value: params.isGasGiant ? 1 / 0.91 : 1 },
      uOpacity: { value: params.opacity },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;

      varying vec3 vColor;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vColor = color;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunPos;
      uniform vec3 uSunColor;
      uniform vec3 uPlanetPos;
      uniform float uPlanetRadius;
      uniform float uPlanetInvY;
      uniform float uOpacity;

      varying vec3 vColor;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunPos - vWorldPos);

        vec3 rel = vWorldPos - uPlanetPos;
        vec3 relNorm = vec3(rel.x, rel.y * uPlanetInvY, rel.z);
        vec3 lNorm = normalize(vec3(L.x, L.y * uPlanetInvY, L.z));
        float proj = dot(relNorm, lNorm);

        float planetLight = 1.0;
        if (proj < 0.0) {
          float perpSq = max(0.0, dot(relNorm, relNorm) - proj * proj);
          planetLight = smoothstep(uPlanetRadius * 0.94, uPlanetRadius * 1.09, sqrt(perpSq));
        }

        float scatter = 0.78 + 0.24 * abs(dot(N, L));
        vec3 nightRing = vColor * 0.085;
        vec3 dayRing = vColor * uSunColor * scatter;
        vec3 col = mix(nightRing, dayRing, planetLight);

        gl_FragColor = vec4(col, uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: true,
    fog: false,
  });
}

function createCloudPatchGeometry(spec: PlanetSpec): {
  geo: THREE.BufferGeometry;
  triCount: number;
} | null {
  if (spec.archetype !== 'terrestrial' && spec.archetype !== 'gas_giant') {
    return null;
  }

  const baseGeo = new THREE.IcosahedronGeometry(spec.radius * 1.022, 3);
  const srcGeo = baseGeo.index ? baseGeo.toNonIndexed() : baseGeo;
  if (srcGeo !== baseGeo) baseGeo.dispose();

  const srcPos = srcGeo.attributes.position as THREE.BufferAttribute;
  const totalTris = Math.floor(srcPos.count / 3);
  const s = spec.seed * 0.271;

  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const vc = new THREE.Vector3();
  const center = new THREE.Vector3();

  const baseCloudColor =
    spec.archetype === 'terrestrial'
      ? new THREE.Color(0xf1f5f9).lerp(new THREE.Color(spec.atmosphereColorHex), 0.16)
      : new THREE.Color(spec.accentColorHex).lerp(new THREE.Color(0xf8fafc), 0.35);
  const secondaryTint = new THREE.Color(spec.atmosphereColorHex).lerp(
    new THREE.Color(0xf8fafc),
    0.45
  );

  const accepted: number[] = [];
  const weights: number[] = [];
  const tints: number[] = [];

  for (let t = 0; t < totalTris; t++) {
    const i = t * 3;
    va.fromBufferAttribute(srcPos, i);
    vb.fromBufferAttribute(srcPos, i + 1);
    vc.fromBufferAttribute(srcPos, i + 2);
    center.copy(va).add(vb).add(vc).multiplyScalar(1 / 3).normalize();

    let signal: number;
    let threshold: number;
    if (spec.archetype === 'terrestrial') {
      const n1 =
        Math.sin(center.x * 3.4 + s) * Math.cos(center.y * 2.9 - s * 0.7) +
        0.55 * Math.cos(center.z * 5.3 + center.y * 3.8 + s * 1.2) +
        0.35 * Math.sin((center.x - center.z) * 7.1 - s);
      signal = n1;
      threshold = 0.36;
    } else {
      const jet = Math.sin(
        center.y * 14.5 + s * 0.8 + Math.sin(center.x * 3.2 - center.z * 2.8) * 0.9
      );
      const cell = Math.cos(center.x * 5.2 + center.z * 4.7 - s * 1.3);
      signal = jet * 0.65 + cell * 0.45;
      threshold = 0.43;
    }

    if (signal > threshold) {
      accepted.push(t);
      const strength = Math.min(1, (signal - threshold) / 0.85);
      weights.push(
        spec.archetype === 'terrestrial' ? 0.22 + strength * 0.2 : 0.16 + strength * 0.17
      );
      tints.push(0.5 + 0.5 * Math.sin(center.y * 5.0 + s + t * 0.17));
    }
  }

  if (accepted.length === 0) {
    srcGeo.dispose();
    return null;
  }

  // Deterministic Fisher-Yates shuffle of triangle indices so setDrawRange trims patches evenly
  const rand = createSeededRand(spec.seed + 409);
  for (let i = accepted.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmpA = accepted[i];
    accepted[i] = accepted[j];
    accepted[j] = tmpA;

    const tmpW = weights[i];
    weights[i] = weights[j];
    weights[j] = tmpW;

    const tmpT = tints[i];
    tints[i] = tints[j];
    tints[j] = tmpT;
  }

  const triCount = accepted.length;
  const positions = new Float32Array(triCount * 9);
  const colors = new Float32Array(triCount * 9);
  const alphas = new Float32Array(triCount * 3);
  const tmpCol = new THREE.Color();

  for (let k = 0; k < triCount; k++) {
    const srcTri = accepted[k];
    const srcIdx = srcTri * 3;
    const dstIdx = k * 3;
    tmpCol.copy(baseCloudColor).lerp(secondaryTint, tints[k] * 0.45);
    const alpha = weights[k];

    for (let v = 0; v < 3; v++) {
      const sv = srcIdx + v;
      const dv = dstIdx + v;
      positions[dv * 3] = srcPos.getX(sv);
      positions[dv * 3 + 1] = srcPos.getY(sv);
      positions[dv * 3 + 2] = srcPos.getZ(sv);

      colors[dv * 3] = tmpCol.r;
      colors[dv * 3 + 1] = tmpCol.g;
      colors[dv * 3 + 2] = tmpCol.b;

      alphas[dv] = alpha;
    }
  }

  srcGeo.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  return { geo, triCount };
}

function createPlanetMesh(
  spec: PlanetSpec,
  sunPos: THREE.Vector3,
  sunColor: THREE.Color
): {
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  bodyMat: THREE.ShaderMaterial;
  baseRimStrength: number;
  cloudMesh: THREE.Mesh | null;
  cloudGeo: THREE.BufferGeometry | null;
  cloudTriCount: number;
  cloudMat: THREE.ShaderMaterial | null;
  atmoMesh: THREE.Mesh;
  atmoMat: THREE.ShaderMaterial;
  baseHaloStrength: number;
  ringGroup: THREE.Group | null;
  ringBandMeshes: THREE.Mesh[];
  ringMats: THREE.ShaderMaterial[];
  disposables: Array<{ dispose: () => void }>;
} {
  const disposables: Array<{ dispose: () => void }> = [];
  const group = new THREE.Group();
  group.position.set(spec.position.x, spec.position.y, spec.position.z);

  const detail = 3;
  const geo = new THREE.IcosahedronGeometry(spec.radius, detail);
  // Convert to non-indexed so every triangle gets crisp flat-shaded per-facet colors
  const flatGeo = geo.index ? geo.toNonIndexed() : geo;
  if (flatGeo !== geo) geo.dispose();

  const posAttr = flatGeo.attributes.position as THREE.BufferAttribute;
  const vertCount = posAttr.count;
  const colors = new Float32Array(vertCount * 3);

  const cPrimary = new THREE.Color(spec.primaryColorHex);
  const cSecondary = new THREE.Color(spec.secondaryColorHex);
  const cAccent = new THREE.Color(spec.accentColorHex);
  const tmpColor = new THREE.Color();
  const va = new THREE.Vector3();
  const vb = new THREE.Vector3();
  const vc = new THREE.Vector3();
  const center = new THREE.Vector3();

  const elevationAt = (nx: number, ny: number, nz: number): number => {
    const s = spec.seed * 0.137;
    const n1 = Math.sin(nx * 3.1 + s) * Math.cos(ny * 2.7 - s * 0.6) * Math.sin(nz * 3.4 + s * 0.4);
    const n2 = Math.sin(nx * 6.7 - s * 1.4) * Math.cos(nz * 5.9 + s * 0.8) * 0.45;
    return n1 + n2;
  };

  const vertexScaleAt = (v: THREE.Vector3): number => {
    if (spec.archetype === 'gas_giant') return 1;
    const len = v.length() || 1;
    const n = elevationAt(v.x / len, v.y / len, v.z / len);
    if (spec.archetype === 'terrestrial') {
      return n > 0.08 ? 1 + Math.min(0.036, (n - 0.08) * 0.05) : 1;
    }
    if (spec.archetype === 'volcanic') {
      return n < -0.18 ? 0.968 : 1 + Math.max(0, n) * 0.03;
    }
    return 1 + n * 0.034;
  };

  for (let i = 0; i < vertCount; i += 3) {
    va.fromBufferAttribute(posAttr, i);
    vb.fromBufferAttribute(posAttr, i + 1);
    vc.fromBufferAttribute(posAttr, i + 2);
    center.copy(va).add(vb).add(vc).multiplyScalar(1 / 3).normalize();

    const lat = Math.abs(center.y);
    const n = elevationAt(center.x, center.y, center.z);

    if (spec.archetype !== 'gas_giant') {
      va.multiplyScalar(vertexScaleAt(va));
      vb.multiplyScalar(vertexScaleAt(vb));
      vc.multiplyScalar(vertexScaleAt(vc));
      posAttr.setXYZ(i, va.x, va.y, va.z);
      posAttr.setXYZ(i + 1, vb.x, vb.y, vb.z);
      posAttr.setXYZ(i + 2, vc.x, vc.y, vc.z);
    }

    if (spec.archetype === 'terrestrial') {
      if (lat > 0.82) {
        tmpColor.copy(cAccent);
      } else if (n > 0.08) {
        tmpColor.copy(cSecondary).lerp(cAccent, Math.max(0, (n - 0.45) * 0.55));
      } else {
        tmpColor.copy(cPrimary);
      }
    } else if (spec.archetype === 'volcanic') {
      if (n < -0.18) {
        tmpColor.copy(cAccent);
      } else {
        tmpColor.copy(n > 0.25 ? cSecondary : cPrimary);
      }
    } else if (spec.archetype === 'gas_giant') {
      const band = Math.sin(center.y * 11.5 + n * 0.65);
      if (band > 0.35) {
        tmpColor.copy(cAccent);
      } else if (band < -0.25) {
        tmpColor.copy(cSecondary);
      } else {
        tmpColor.copy(cPrimary);
      }
    } else {
      tmpColor.copy(n > 0.22 ? cAccent : n < -0.15 ? cSecondary : cPrimary);
    }

    for (let k = 0; k < 3; k++) {
      colors[(i + k) * 3] = tmpColor.r;
      colors[(i + k) * 3 + 1] = tmpColor.g;
      colors[(i + k) * 3 + 2] = tmpColor.b;
    }
  }

  flatGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  flatGeo.computeVertexNormals();
  flatGeo.computeBoundingSphere();

  const isGasGiant = spec.archetype === 'gas_giant';
  const baseRimStrength =
    spec.archetype === 'terrestrial'
      ? 0.46
      : spec.archetype === 'gas_giant'
        ? 0.36
        : spec.archetype === 'volcanic'
          ? 0.22
          : 0.16;
  const twilightStrength =
    spec.archetype === 'terrestrial'
      ? 0.32
      : spec.archetype === 'gas_giant'
        ? 0.26
        : 0.14;

  const bodyMat = createPlanetSurfaceMaterial({
    sunPos,
    sunColor,
    atmoColorHex: spec.atmosphereColorHex,
    isGasGiant,
    rimStrength: baseRimStrength,
    twilightStrength,
    isVolcanic: spec.archetype === 'volcanic',
  });

  const bodyMesh = new THREE.Mesh(flatGeo, bodyMat);
  if (isGasGiant) {
    bodyMesh.scale.set(1, 0.91, 1);
  }
  const bodyOutlines = attachFacetOutlines(bodyMesh, 0x050811, 24, 0.16);
  group.add(bodyMesh);
  disposables.push(flatGeo, bodyMat, bodyOutlines.geometry);

  // Glowing molten core underneath volcanic rifts
  if (spec.archetype === 'volcanic') {
    const magmaGeo = new THREE.IcosahedronGeometry(spec.radius * 0.978, 2);
    const magmaMat = new THREE.MeshBasicMaterial({
      color: spec.accentColorHex,
      fog: false,
    });
    const magmaMesh = new THREE.Mesh(magmaGeo, magmaMat);
    group.add(magmaMesh);
    disposables.push(magmaGeo, magmaMat);
  }

  // Sparse translucent low-poly cloud patches for terrestrial & gas_giant worlds
  let cloudMesh: THREE.Mesh | null = null;
  let cloudGeo: THREE.BufferGeometry | null = null;
  let cloudTriCount = 0;
  let cloudMat: THREE.ShaderMaterial | null = null;
  const cloudBuilt = createCloudPatchGeometry(spec);
  if (cloudBuilt) {
    cloudGeo = cloudBuilt.geo;
    cloudTriCount = cloudBuilt.triCount;
    cloudMat = createCloudLayerMaterial({
      sunPos,
      sunColor,
      atmoColorHex: spec.atmosphereColorHex,
      isGasGiant,
      twilightStrength: twilightStrength * 1.15,
    });
    cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    if (isGasGiant) {
      cloudMesh.scale.set(1, 0.91, 1);
    }
    cloudMesh.renderOrder = 2;
    group.add(cloudMesh);
    disposables.push(cloudGeo, cloudMat);
  }

  // Sun-facing atmospheric rim halo shell
  const atmoGeo = new THREE.IcosahedronGeometry(spec.radius * 1.055, 2);
  const baseHaloStrength =
    spec.archetype === 'terrestrial'
      ? 0.24
      : spec.archetype === 'gas_giant'
        ? 0.18
        : 0.1;
  const atmoMat = createAtmosphereHaloMaterial({
    sunPos,
    sunColor,
    atmoColorHex: spec.atmosphereColorHex,
    isGasGiant,
    haloStrength: baseHaloStrength,
  });
  const atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
  if (isGasGiant) {
    atmoMesh.scale.set(1, 0.91, 1);
  }
  atmoMesh.renderOrder = 1;
  group.add(atmoMesh);
  disposables.push(atmoGeo, atmoMat);

  // Flat-shaded concentric ring meshes for ringed gas giants with sector variation + shadow + differential drift
  let ringGroup: THREE.Group | null = null;
  const ringBandMeshes: THREE.Mesh[] = [];
  const ringMats: THREE.ShaderMaterial[] = [];

  if (spec.hasRings) {
    ringGroup = new THREE.Group();
    ringGroup.rotation.x = Math.PI / 2 + spec.ringTiltX;
    ringGroup.rotation.z = spec.ringTiltZ;

    const planetPosVec = new THREE.Vector3(spec.position.x, spec.position.y, spec.position.z);
    const span = spec.ringOuterRadius - spec.ringInnerRadius;
    const bands = [
      {
        inner: spec.ringInnerRadius,
        outer: spec.ringInnerRadius + span * 0.34,
        color: spec.ringColorB,
        opacity: 0.78,
      },
      {
        inner: spec.ringInnerRadius + span * 0.4,
        outer: spec.ringInnerRadius + span * 0.78,
        color: spec.ringColorA,
        opacity: 0.86,
      },
      {
        inner: spec.ringInnerRadius + span * 0.84,
        outer: spec.ringOuterRadius,
        color: spec.ringColorB,
        opacity: 0.56,
      },
    ];

    const thetaSegments = 36;
    const bandBaseColor = new THREE.Color();
    const sectorColor = new THREE.Color();

    for (let bIdx = 0; bIdx < bands.length; bIdx++) {
      const band = bands[bIdx];
      const indexedRing = new THREE.RingGeometry(band.inner, band.outer, thetaSegments, 1);
      const flatRing = indexedRing.index ? indexedRing.toNonIndexed() : indexedRing;
      if (flatRing !== indexedRing) indexedRing.dispose();

      const rPos = flatRing.attributes.position as THREE.BufferAttribute;
      const rVertCount = rPos.count;
      const rColors = new Float32Array(rVertCount * 3);
      bandBaseColor.setHex(band.color);

      // Each sector of a single-phi-segment RingGeometry is 2 triangles = 6 vertices.
      // Giving each angular sector a subtle deterministic shade makes ring drift clearly readable.
      for (let i = 0; i < rVertCount; i += 6) {
        const sectorIdx = Math.floor(i / 6);
        const angle = (sectorIdx / thetaSegments) * Math.PI * 2;
        const clump =
          0.95 +
          0.14 * Math.sin(angle * 3 + spec.seed * 0.37 + bIdx * 1.9) +
          0.08 * Math.cos(angle * 7 - spec.seed * 0.61 + bIdx * 2.7);
        sectorColor.copy(bandBaseColor).multiplyScalar(Math.max(0.74, Math.min(1.2, clump)));
        for (let v = 0; v < 6 && i + v < rVertCount; v++) {
          rColors[(i + v) * 3] = sectorColor.r;
          rColors[(i + v) * 3 + 1] = sectorColor.g;
          rColors[(i + v) * 3 + 2] = sectorColor.b;
        }
      }

      flatRing.setAttribute('color', new THREE.BufferAttribute(rColors, 3));
      flatRing.computeVertexNormals();
      flatRing.computeBoundingSphere();

      const rMat = createRingBandMaterial({
        sunPos,
        sunColor,
        planetPos: planetPosVec,
        planetRadius: spec.radius,
        isGasGiant,
        opacity: band.opacity,
      });

      const rMesh = new THREE.Mesh(flatRing, rMat);
      const ringOutlines = attachFacetOutlines(rMesh, 0x050811, 20, 0.42);
      ringGroup.add(rMesh);
      ringBandMeshes.push(rMesh);
      ringMats.push(rMat);
      disposables.push(flatRing, rMat, ringOutlines.geometry);
    }

    group.add(ringGroup);
  }

  return {
    group,
    bodyMesh,
    bodyMat,
    baseRimStrength,
    cloudMesh,
    cloudGeo,
    cloudTriCount,
    cloudMat,
    atmoMesh,
    atmoMat,
    baseHaloStrength,
    ringGroup,
    ringBandMeshes,
    ringMats,
    disposables,
  };
}

export class PlanetSystem {
  public readonly group = new THREE.Group();
  public planets: PlanetRuntime[] = [];
  public navBeaconGroup: THREE.Group | null = null;
  public shuttles: ShuttleRuntime[] = [];

  private beaconStrobeMat: THREE.MeshStandardMaterial | null = null;
  private beaconRingMat: THREE.MeshStandardMaterial | null = null;
  private readonly distantCueTex: THREE.CanvasTexture;
  private disposables: Array<{ dispose: () => void }> = [];
  private elapsed = 0;

  private readonly sunPos = new THREE.Vector3(0, 0, 0);
  private readonly sunColor = new THREE.Color(0xffe7c2);
  private visualQuality: VisualQuality = 'high';
  private planetQualityCfg: PlanetVisualQualityConfig = getPlanetVisualQualityConfig('high');

  constructor(
    layout: SystemLayoutPlan,
    sunLightHex = 0xffe7c2,
    initialQuality: VisualQuality = 'high'
  ) {
    this.distantCueTex = createDistantCueTexture();
    this.visualQuality = initialQuality;
    this.planetQualityCfg = getPlanetVisualQualityConfig(initialQuality);
    this.reset(layout, sunLightHex);
  }

  public setVisualQuality(quality: VisualQuality): void {
    this.visualQuality = quality;
    this.planetQualityCfg = getPlanetVisualQualityConfig(quality);
    this.applyQualityToPlanets();
  }

  public setSunColor(sunLightHex: number): void {
    this.sunColor.setHex(sunLightHex);
    for (const p of this.planets) {
      (p.bodyMat.uniforms.uSunColor.value as THREE.Color).copy(this.sunColor);
      (p.atmoMat.uniforms.uSunColor.value as THREE.Color).copy(this.sunColor);
      if (p.cloudMat) {
        (p.cloudMat.uniforms.uSunColor.value as THREE.Color).copy(this.sunColor);
      }
      for (const rMat of p.ringMats) {
        (rMat.uniforms.uSunColor.value as THREE.Color).copy(this.sunColor);
      }
      if (p.moonMat) {
        (p.moonMat.uniforms.uSunColor.value as THREE.Color).copy(this.sunColor);
      }
    }
  }

  private applyQualityToPlanets(): void {
    const cfg = this.planetQualityCfg;
    for (const p of this.planets) {
      const rates = computePlanetRotationRates(p.spec.archetype, cfg.cloudDensityScale);
      p.spinSpeed = rates.surfaceSpinRadPerSec;
      p.cloudSpinSpeed = rates.cloudSpinRadPerSec;

      p.bodyMat.uniforms.uRimStrength.value = p.baseRimStrength * cfg.rimGlowScale;
      p.atmoMat.uniforms.uHaloStrength.value = p.baseHaloStrength * cfg.rimGlowScale;

      if (p.cloudMesh && p.cloudGeo) {
        if (!cfg.cloudsEnabled || cfg.cloudDensityScale <= 0) {
          p.cloudMesh.visible = false;
        } else {
          const activeTris = Math.max(1, Math.floor(p.cloudTriCount * cfg.cloudDensityScale));
          p.cloudGeo.setDrawRange(0, activeTris * 3);
          p.cloudMesh.visible = true;
        }
      }
    }
  }

  public reset(layout: SystemLayoutPlan, sunLightHex?: number): void {
    if (typeof sunLightHex === 'number') {
      this.sunColor.setHex(sunLightHex);
    }
    this.sunPos.set(layout.sunPosition.x, layout.sunPosition.y, layout.sunPosition.z);

    // Clean up previous meshes & geometries/materials
    for (const p of this.planets) {
      this.group.remove(p.group);
    }
    if (this.navBeaconGroup) {
      this.group.remove(this.navBeaconGroup);
      this.navBeaconGroup = null;
    }
    for (const s of this.shuttles) {
      this.group.remove(s.group);
    }
    for (const d of this.disposables) {
      d.dispose();
    }
    this.planets = [];
    this.shuttles = [];
    this.disposables = [];
    this.beaconStrobeMat = null;
    this.beaconRingMat = null;

    // 1. Build 1..3 procedural low-poly planets (+ moons, clouds, rings)
    for (const spec of layout.planets) {
      const built = createPlanetMesh(spec, this.sunPos, this.sunColor);
      let moonPivot: THREE.Group | null = null;
      let moonMesh: THREE.Mesh | null = null;
      let moonMat: THREE.ShaderMaterial | null = null;

      if (spec.hasMoon) {
        moonPivot = new THREE.Group();
        moonPivot.rotation.z = 0.22;
        const baseMoonGeo = new THREE.IcosahedronGeometry(spec.moonRadius, 2);
        const flatMoonGeo = baseMoonGeo.index ? baseMoonGeo.toNonIndexed() : baseMoonGeo;
        if (flatMoonGeo !== baseMoonGeo) baseMoonGeo.dispose();

        const mPos = flatMoonGeo.attributes.position as THREE.BufferAttribute;
        const mVertCount = mPos.count;
        const mColors = new Float32Array(mVertCount * 3);
        const moonBase = new THREE.Color(spec.moonColorHex);
        const moonFacet = new THREE.Color();
        const mRand = createSeededRand(spec.seed + 911);

        for (let i = 0; i < mVertCount; i += 3) {
          const shade = 0.88 + mRand() * 0.22;
          moonFacet.copy(moonBase).multiplyScalar(shade);
          for (let v = 0; v < 3; v++) {
            mColors[(i + v) * 3] = moonFacet.r;
            mColors[(i + v) * 3 + 1] = moonFacet.g;
            mColors[(i + v) * 3 + 2] = moonFacet.b;
          }
        }
        flatMoonGeo.setAttribute('color', new THREE.BufferAttribute(mColors, 3));
        flatMoonGeo.computeVertexNormals();
        flatMoonGeo.computeBoundingSphere();

        moonMat = createPlanetSurfaceMaterial({
          sunPos: this.sunPos,
          sunColor: this.sunColor,
          atmoColorHex: spec.moonColorHex,
          isGasGiant: false,
          rimStrength: 0.05,
          twilightStrength: 0.08,
        });
        moonMesh = new THREE.Mesh(flatMoonGeo, moonMat);
        moonMesh.position.set(spec.moonOrbitRadius, 120, 0);
        const moonOutlines = attachFacetOutlines(moonMesh, 0x050811, 18, 0.4);
        moonPivot.add(moonMesh);
        built.group.add(moonPivot);
        this.disposables.push(flatMoonGeo, moonMat, moonOutlines.geometry);
      }

      const cueColor = new THREE.Color(spec.atmosphereColorHex).lerp(
        new THREE.Color(spec.primaryColorHex),
        0.28
      );
      const cueMat = new THREE.SpriteMaterial({
        map: this.distantCueTex,
        color: cueColor,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      });
      const cueSprite = new THREE.Sprite(cueMat);
      cueSprite.visible = false;
      cueSprite.scale.setScalar(spec.radius * 2.8);
      built.group.add(cueSprite);
      this.disposables.push(cueMat);

      this.group.add(built.group);
      this.disposables.push(...built.disposables);
      this.planets.push({
        spec,
        group: built.group,
        bodyMesh: built.bodyMesh,
        bodyMat: built.bodyMat,
        baseRimStrength: built.baseRimStrength,
        cloudMesh: built.cloudMesh,
        cloudGeo: built.cloudGeo,
        cloudTriCount: built.cloudTriCount,
        cloudMat: built.cloudMat,
        atmoMesh: built.atmoMesh,
        atmoMat: built.atmoMat,
        baseHaloStrength: built.baseHaloStrength,
        ringGroup: built.ringGroup,
        ringBandMeshes: built.ringBandMeshes,
        ringMats: built.ringMats,
        cueSprite,
        cueMat,
        moonPivot,
        moonMesh,
        moonMat,
        spinSpeed: spec.archetype === 'gas_giant' ? 0.018 : 0.011,
        cloudSpinSpeed: 0,
      });
    }

    this.applyQualityToPlanets();

    // 2. Build Blinking Nav Beacon Buoy near the Station approach corridor
    this.buildNavBeacon(layout.navBeaconPosition);

    // 3. Build 3 peaceful NPC Cargo Shuttles on orbital trade loops near the Station
    this.buildCargoShuttles(layout);
  }

  private buildNavBeacon(pos: { x: number; y: number; z: number }): void {
    const beacon = new THREE.Group();
    beacon.position.set(pos.x, pos.y, pos.z);

    const hullGeo = new THREE.CylinderGeometry(5.5, 5.5, 16, 8);
    const hullMat = createFlatMaterial(0x334155, { roughness: 0.5, metalness: 0.65 });
    const hull = new THREE.Mesh(hullGeo, hullMat);
    const hullOutlines = attachFacetOutlines(hull, 0x050811, 15, 0.85);
    beacon.add(hull);

    const collarGeo = new THREE.TorusGeometry(8.5, 1.3, 6, 8);
    this.beaconRingMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.5,
      roughness: 0.3,
      flatShading: true,
    });
    const collar = new THREE.Mesh(collarGeo, this.beaconRingMat);
    collar.rotation.x = Math.PI / 2;
    beacon.add(collar);

    const finGeo = new THREE.BoxGeometry(22, 1.2, 4.5);
    const finMat = createFlatMaterial(0x1e3a5f, { roughness: 0.35, metalness: 0.7 });
    for (let i = 0; i < 2; i++) {
      const fin = new THREE.Mesh(finGeo, finMat);
      fin.rotation.y = (i * Math.PI) / 2;
      const finOutlines = attachFacetOutlines(fin, 0x050811, 15, 0.8);
      this.disposables.push(finOutlines.geometry);
      beacon.add(fin);
    }

    const mastGeo = new THREE.CylinderGeometry(0.8, 1.8, 22, 6);
    const mast = new THREE.Mesh(mastGeo, hullMat);
    mast.position.y = 16;
    beacon.add(mast);

    const strobeGeo = new THREE.OctahedronGeometry(4.2, 0);
    this.beaconStrobeMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.8,
      roughness: 0.2,
      flatShading: true,
    });
    const strobe = new THREE.Mesh(strobeGeo, this.beaconStrobeMat);
    strobe.position.y = 28;
    beacon.add(strobe);

    this.disposables.push(
      hullGeo,
      hullMat,
      hullOutlines.geometry,
      collarGeo,
      this.beaconRingMat,
      finGeo,
      finMat,
      mastGeo,
      strobeGeo,
      this.beaconStrobeMat
    );
    this.navBeaconGroup = beacon;
    this.group.add(beacon);
  }

  private buildCargoShuttles(layout: SystemLayoutPlan): void {
    const bodyGeo = new THREE.BoxGeometry(7.2, 5.2, 18);
    const prowGeo = new THREE.ConeGeometry(4.6, 8.5, 4);
    prowGeo.rotateX(-Math.PI / 2);
    prowGeo.rotateZ(Math.PI / 4);
    const wingGeo = new THREE.BoxGeometry(19, 1.2, 6.2);
    const podGeo = new THREE.CylinderGeometry(1.6, 1.9, 9, 6);
    podGeo.rotateX(Math.PI / 2);
    const trailGeo = new THREE.ConeGeometry(1.4, 28, 6);
    trailGeo.rotateX(Math.PI / 2);

    const hullColors = [0x94a3b8, 0xcbd5e1, 0xd97706];
    const trimColors = [0x0284c7, 0x10b981, 0xf59e0b];

    const stationPos = new THREE.Vector3(
      layout.stationPosition.x,
      layout.stationPosition.y,
      layout.stationPosition.z
    );
    const facing = new THREE.Vector3(
      layout.stationBayFacing.x,
      layout.stationBayFacing.y,
      layout.stationBayFacing.z
    );

    this.disposables.push(bodyGeo, prowGeo, wingGeo, podGeo, trailGeo);

    for (let i = 0; i < 3; i++) {
      const shuttle = new THREE.Group();
      const hullMat = createFlatMaterial(hullColors[i], { roughness: 0.65, metalness: 0.35 });
      const accentMat = createFlatMaterial(trimColors[i], { roughness: 0.4, metalness: 0.6 });
      const trailMat = new THREE.MeshBasicMaterial({
        color: i === 2 ? 0xfbbf24 : 0x38bdf8,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const body = new THREE.Mesh(bodyGeo, hullMat);
      const bodyOutlines = attachFacetOutlines(body, 0x050811, 15, 0.8);
      shuttle.add(body);

      const prow = new THREE.Mesh(prowGeo, accentMat);
      prow.position.z = -12.5;
      const prowOutlines = attachFacetOutlines(prow, 0x050811, 15, 0.8);
      shuttle.add(prow);

      const wing = new THREE.Mesh(wingGeo, accentMat);
      wing.position.set(0, -0.5, 2.5);
      const wingOutlines = attachFacetOutlines(wing, 0x050811, 15, 0.8);
      shuttle.add(wing);

      this.disposables.push(bodyOutlines.geometry, prowOutlines.geometry, wingOutlines.geometry);

      [-7.6, 7.6].forEach((px) => {
        const pod = new THREE.Mesh(podGeo, hullMat);
        pod.position.set(px, -0.4, 3.5);
        const podOutlines = attachFacetOutlines(pod, 0x050811, 15, 0.75);
        this.disposables.push(podOutlines.geometry);
        shuttle.add(pod);

        const trail = new THREE.Mesh(trailGeo, trailMat);
        trail.position.set(px, -0.4, 21.5);
        shuttle.add(trail);
      });

      const centerTrail = new THREE.Mesh(trailGeo, trailMat);
      centerTrail.position.set(0, 0, 22);
      centerTrail.scale.set(1.2, 1.2, 1.35);
      shuttle.add(centerTrail);

      const center = stationPos.clone().addScaledVector(facing, 420 + i * 240);
      const radiusA = 360 + i * 190;
      const radiusB = 260 + i * 145;
      const tiltY = (i - 1) * 0.24;
      const phase = i * 2.1;
      const angularSpeed = (i % 2 === 0 ? 1 : -1) * (0.095 - i * 0.015);

      shuttle.position.set(
        center.x + Math.cos(phase) * radiusA,
        center.y + Math.sin(phase * 2) * 85,
        center.z + Math.sin(phase) * radiusB
      );

      this.disposables.push(hullMat, accentMat, trailMat);
      this.group.add(shuttle);

      this.shuttles.push({
        group: shuttle,
        center,
        radiusA,
        radiusB,
        tiltY,
        phase,
        angularSpeed,
        prevPos: shuttle.position.clone(),
        trailMesh: centerTrail,
        trailMat,
      });
    }
  }

  public update(dt: number, cameraPos?: THREE.Vector3): void {
    this.elapsed += dt;
    const cfg = this.planetQualityCfg;

    for (const p of this.planets) {
      p.bodyMesh.rotation.y += p.spinSpeed * dt;
      if (p.cloudMesh && p.cloudMesh.visible) {
        p.cloudMesh.rotation.y += p.cloudSpinSpeed * dt;
      }
      if (p.ringGroup && p.ringBandMeshes.length >= 3) {
        computeRingWobbleAndDrift(
          p.spec.ringTiltX,
          p.spec.ringTiltZ,
          this.elapsed,
          p.spec.seed,
          cfg.ringWobbleScale,
          cfg.ringDriftScale,
          _ringOut
        );
        p.ringGroup.rotation.x = Math.PI / 2 + _ringOut.tiltX;
        p.ringGroup.rotation.z = _ringOut.tiltZ;
        p.ringBandMeshes[0].rotation.z = _ringOut.bandAngles[0];
        p.ringBandMeshes[1].rotation.z = _ringOut.bandAngles[1];
        p.ringBandMeshes[2].rotation.z = _ringOut.bandAngles[2];
      }
      if (p.moonPivot && p.moonMesh) {
        p.moonPivot.rotation.y += p.spec.moonOrbitSpeed * dt;
        p.moonMesh.rotation.y += 0.05 * dt;
      }
      if (cameraPos) {
        const dist = cameraPos.distanceTo(p.group.position);
        const cue = computeLandmarkCueOpacityAndScale({
          distanceMeters: dist,
          bodyRadiusMeters: p.spec.radius,
          baseScaleMeters: p.spec.radius * 2.8,
          nearFadeStart: p.spec.radius * 2.4,
          nearFadeEnd: p.spec.radius * 7.2,
          maxOpacity: p.spec.isPrimary ? 0.34 : 0.28,
          minAngularFactor: p.spec.isPrimary ? 0.036 : 0.028,
        });
        p.cueSprite.visible = cue.opacity > 0.004;
        if (p.cueSprite.visible) {
          p.cueMat.opacity = cue.opacity;
          p.cueSprite.scale.set(cue.scale, cue.scale, 1);
        }
      }
    }

    if (this.navBeaconGroup && this.beaconStrobeMat && this.beaconRingMat) {
      this.navBeaconGroup.rotation.y += 0.45 * dt;
      const blink = Math.sin(this.elapsed * 5.2) > 0.25;
      this.beaconStrobeMat.emissiveIntensity = blink ? 3.6 : 0.25;
      this.beaconRingMat.emissiveIntensity = 1.1 + 0.65 * Math.sin(this.elapsed * 2.8);
    }

    for (let i = 0; i < this.shuttles.length; i++) {
      const s = this.shuttles[i];
      s.phase += s.angularSpeed * dt;
      const cos = Math.cos(s.phase);
      const sin = Math.sin(s.phase);
      _nextPos.set(
        s.center.x + cos * s.radiusA,
        s.center.y + Math.sin(s.phase * 2) * 90 + cos * s.radiusA * s.tiltY,
        s.center.z + sin * s.radiusB
      );

      // Compute forward tangent for shuttle nose orientation
      _tangent.copy(_nextPos).sub(s.prevPos);
      if (_tangent.lengthSq() > 0.0001) {
        _tangent.normalize();
        _lookAhead.copy(_nextPos).add(_tangent);
        _lookMat.lookAt(_nextPos, _lookAhead, _up);
        _targetQuat.setFromRotationMatrix(_lookMat);
        s.group.quaternion.slerp(_targetQuat, 1 - Math.exp(-6 * dt));
      }
      s.prevPos.copy(_nextPos);
      s.group.position.copy(_nextPos);

      const flicker = 0.88 + Math.sin(this.elapsed * 18 + i * 2) * 0.14;
      s.trailMesh.scale.set(1.15, 1.15, 1.3 * flicker);
      s.trailMat.opacity = 0.58 + Math.sin(this.elapsed * 14 + i) * 0.16;
    }
  }
}
