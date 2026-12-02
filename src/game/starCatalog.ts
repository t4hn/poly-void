import { BLACK_HOLE_EVENT_HORIZON_M, BLACK_HOLE_PULL_RADIUS_M } from './phenomena';
import type {
  BinaryCompanionSpec,
  StarSystem,
  StarTypeId,
  StellarClass,
  Vec3Like,
} from './types';

export type StarGlowSoftness = 'crisp' | 'medium' | 'soft' | 'diffuse';

export interface StarTypeSpec {
  id: StarTypeId;
  label: string;
  shortLabel: string;
  radiusMeters: number;
  thermalClearanceMeters: number;
  coronaScoopDepthMeters: number;
  coreColorHex: number;
  coronaColorHex: number;
  lightColorHex: number;
  lightIntensity: number;
  cssColor: string;
  skyTintHex: number;
  backdropBoost: number;
  innerGlowScale: number;
  outerGlowScale: number;
  glowSoftness: StarGlowSoftness;
  innerOpacity: number;
  outerOpacity: number;
  distantAngularInner: number;
  distantAngularOuter: number;
  pulseFreq: number;
  pulseAmp: number;
}

export const STAR_CATALOG: Record<StarTypeId, StarTypeSpec> = {
  yellow_star: {
    id: 'yellow_star',
    label: 'Yellow Star',
    shortLabel: 'Yellow Star',
    radiusMeters: 1400,
    thermalClearanceMeters: 350,
    coronaScoopDepthMeters: 2050,
    coreColorHex: 0xfff3d1,
    coronaColorHex: 0xffd188,
    lightColorHex: 0xffe7c2,
    lightIntensity: 2.75,
    cssColor: '#ffd97d',
    skyTintHex: 0x161b2e,
    backdropBoost: 1.0,
    innerGlowScale: 2.0,
    outerGlowScale: 4.0,
    glowSoftness: 'medium',
    innerOpacity: 0.96,
    outerOpacity: 0.46,
    distantAngularInner: 0.042,
    distantAngularOuter: 0.088,
    pulseFreq: 1.45,
    pulseAmp: 0.04,
  },
  orange_star: {
    id: 'orange_star',
    label: 'Orange Star',
    shortLabel: 'Orange Dwarf',
    radiusMeters: 1180,
    thermalClearanceMeters: 350,
    coronaScoopDepthMeters: 2050,
    coreColorHex: 0xffedd5,
    coronaColorHex: 0xfb923c,
    lightColorHex: 0xfed7aa,
    lightIntensity: 2.45,
    cssColor: '#fb923c',
    skyTintHex: 0x261620,
    backdropBoost: 1.02,
    innerGlowScale: 2.1,
    outerGlowScale: 4.25,
    glowSoftness: 'medium',
    innerOpacity: 0.94,
    outerOpacity: 0.48,
    distantAngularInner: 0.038,
    distantAngularOuter: 0.082,
    pulseFreq: 1.15,
    pulseAmp: 0.035,
  },
  red_dwarf: {
    id: 'red_dwarf',
    label: 'Red Dwarf',
    shortLabel: 'Red Dwarf',
    radiusMeters: 860,
    thermalClearanceMeters: 350,
    coronaScoopDepthMeters: 2050,
    coreColorHex: 0xfca5a5,
    coronaColorHex: 0xdc2626,
    lightColorHex: 0xfca5a5,
    lightIntensity: 1.65,
    cssColor: '#ef4444',
    skyTintHex: 0x280d18,
    backdropBoost: 0.94,
    innerGlowScale: 1.9,
    outerGlowScale: 3.55,
    glowSoftness: 'soft',
    innerOpacity: 0.88,
    outerOpacity: 0.4,
    distantAngularInner: 0.028,
    distantAngularOuter: 0.062,
    pulseFreq: 2.15,
    pulseAmp: 0.08,
  },
  blue_giant: {
    id: 'blue_giant',
    label: 'Blue-White Giant',
    shortLabel: 'Blue-White',
    radiusMeters: 2320,
    thermalClearanceMeters: 350,
    coronaScoopDepthMeters: 2050,
    coreColorHex: 0xe0f2fe,
    coronaColorHex: 0x60a5fa,
    lightColorHex: 0xdbeafe,
    lightIntensity: 3.35,
    cssColor: '#7dd3fc',
    skyTintHex: 0x0b1f3b,
    backdropBoost: 1.16,
    innerGlowScale: 2.45,
    outerGlowScale: 5.2,
    glowSoftness: 'medium',
    innerOpacity: 1.0,
    outerOpacity: 0.62,
    distantAngularInner: 0.056,
    distantAngularOuter: 0.118,
    pulseFreq: 2.4,
    pulseAmp: 0.055,
  },
  red_giant: {
    id: 'red_giant',
    label: 'Red Giant',
    shortLabel: 'Red Giant',
    radiusMeters: 3050,
    thermalClearanceMeters: 350,
    coronaScoopDepthMeters: 2050,
    coreColorHex: 0xffd7b5,
    coronaColorHex: 0xea580c,
    lightColorHex: 0xfdba74,
    lightIntensity: 2.05,
    cssColor: '#f97316',
    skyTintHex: 0x2d1414,
    backdropBoost: 1.1,
    innerGlowScale: 2.65,
    outerGlowScale: 6.1,
    glowSoftness: 'diffuse',
    innerOpacity: 0.9,
    outerOpacity: 0.56,
    distantAngularInner: 0.064,
    distantAngularOuter: 0.136,
    pulseFreq: 0.72,
    pulseAmp: 0.095,
  },
  white_dwarf: {
    id: 'white_dwarf',
    label: 'White Dwarf',
    shortLabel: 'White Dwarf',
    radiusMeters: 540,
    thermalClearanceMeters: 350,
    coronaScoopDepthMeters: 2050,
    coreColorHex: 0xf0fdfa,
    coronaColorHex: 0x67e8f9,
    lightColorHex: 0xe0f2fe,
    lightIntensity: 2.95,
    cssColor: '#67e8f9',
    skyTintHex: 0x0d2130,
    backdropBoost: 1.04,
    innerGlowScale: 1.75,
    outerGlowScale: 2.85,
    glowSoftness: 'crisp',
    innerOpacity: 1.0,
    outerOpacity: 0.36,
    distantAngularInner: 0.025,
    distantAngularOuter: 0.05,
    pulseFreq: 3.25,
    pulseAmp: 0.045,
  },
  black_hole: {
    id: 'black_hole',
    label: 'Black Hole Singularity',
    shortLabel: 'Black Hole',
    radiusMeters: 1400,
    thermalClearanceMeters: 350,
    coronaScoopDepthMeters: 0,
    coreColorHex: 0x05030a,
    coronaColorHex: 0xf59e0b,
    lightColorHex: 0xc4b5fd,
    lightIntensity: 1.95,
    cssColor: '#a855f7',
    skyTintHex: 0x1b0b2e,
    backdropBoost: 1.24,
    innerGlowScale: 2.0,
    outerGlowScale: 3.4,
    glowSoftness: 'soft',
    innerOpacity: 0.9,
    outerOpacity: 0.45,
    distantAngularInner: 0.04,
    distantAngularOuter: 0.095,
    pulseFreq: 1.8,
    pulseAmp: 0.04,
  },
  pulsar: {
    id: 'pulsar',
    label: 'Spinning Pulsar',
    shortLabel: 'Pulsar',
    radiusMeters: 920,
    thermalClearanceMeters: 350,
    coronaScoopDepthMeters: 2050,
    coreColorHex: 0xf0f9ff,
    coronaColorHex: 0x38bdf8,
    lightColorHex: 0xbae6fd,
    lightIntensity: 2.95,
    cssColor: '#38bdf8',
    skyTintHex: 0x081d33,
    backdropBoost: 1.18,
    innerGlowScale: 1.9,
    outerGlowScale: 3.6,
    glowSoftness: 'crisp',
    innerOpacity: 0.95,
    outerOpacity: 0.55,
    distantAngularInner: 0.042,
    distantAngularOuter: 0.085,
    pulseFreq: 4.5,
    pulseAmp: 0.06,
  },
};

function starProfileRand(index: number, seed: number): () => number {
  let a = (seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface DerivedStarProfile {
  starType: StarTypeId;
  primary: StarTypeSpec;
  binaryCompanion: BinaryCompanionSpec | null;
}

export function deriveStarProfile(
  index: number,
  stellarClass: StellarClass,
  seed = 1984
): DerivedStarProfile {
  if (stellarClass === 'black_hole') {
    return {
      starType: 'black_hole',
      primary: STAR_CATALOG.black_hole,
      binaryCompanion: null,
    };
  }
  if (stellarClass === 'pulsar') {
    return {
      starType: 'pulsar',
      primary: STAR_CATALOG.pulsar,
      binaryCompanion: null,
    };
  }
  if (index === 0) {
    return {
      starType: 'yellow_star',
      primary: STAR_CATALOG.yellow_star,
      binaryCompanion: null,
    };
  }

  const rand = starProfileRand(index, seed);
  const typeRoll = rand();
  let starType: StarTypeId;
  if (typeRoll < 0.25) {
    starType = 'red_dwarf';
  } else if (typeRoll < 0.45) {
    starType = 'yellow_star';
  } else if (typeRoll < 0.63) {
    starType = 'orange_star';
  } else if (typeRoll < 0.77) {
    starType = 'blue_giant';
  } else if (typeRoll < 0.9) {
    starType = 'red_giant';
  } else {
    starType = 'white_dwarf';
  }

  const primary = STAR_CATALOG[starType];
  let binaryCompanion: BinaryCompanionSpec | null = null;

  // Binary companions pair with larger/intermediate primaries (~26% of eligible systems => ~10-12 binaries in sector)
  const canHostBinary =
    starType === 'blue_giant' ||
    starType === 'red_giant' ||
    starType === 'yellow_star' ||
    starType === 'orange_star';

  const binaryRoll = rand();
  if (canHostBinary && binaryRoll < 0.28) {
    const compRoll = rand();
    let compType: 'red_dwarf' | 'orange_star' | 'white_dwarf';
    if (starType === 'orange_star') {
      compType = compRoll < 0.65 ? 'red_dwarf' : 'white_dwarf';
    } else if (compRoll < 0.52) {
      compType = 'red_dwarf';
    } else if (compRoll < 0.8) {
      compType = 'orange_star';
    } else {
      compType = 'white_dwarf';
    }

    const compSpec = STAR_CATALOG[compType];
    const orbitRadiusMeters = 64000 + Math.round(rand() * 7500);
    const orbitPhaseRad = rand() * Math.PI * 2;
    const sign = rand() < 0.5 ? 1 : -1;
    const orbitInclinationRad = sign * (0.36 + rand() * 0.2);
    const orbitAngularSpeed = 0.0022 + rand() * 0.0016;
    const radiusMeters = Math.min(
      compSpec.radiusMeters,
      Math.round(primary.radiusMeters * 0.52)
    );

    binaryCompanion = {
      starType: compType,
      label: compSpec.label,
      shortLabel: compSpec.shortLabel,
      radiusMeters,
      coreColorHex: compSpec.coreColorHex,
      coronaColorHex: compSpec.coronaColorHex,
      cssColor: compSpec.cssColor,
      orbitRadiusMeters,
      orbitPhaseRad,
      orbitInclinationRad,
      orbitAngularSpeed,
    };
  }

  return {
    starType,
    primary,
    binaryCompanion,
  };
}

export function resolveSystemStarProfile(
  system: Pick<StarSystem, 'index' | 'stellarClass' | 'starType' | 'binaryCompanion'>,
  seed = 1984
): DerivedStarProfile {
  if (system.starType && STAR_CATALOG[system.starType]) {
    return {
      starType: system.starType,
      primary: STAR_CATALOG[system.starType],
      binaryCompanion: system.binaryCompanion ?? null,
    };
  }
  return deriveStarProfile(system.index, system.stellarClass, seed);
}

export function formatStarTypeLabel(
  system: Pick<StarSystem, 'index' | 'stellarClass' | 'starType' | 'binaryCompanion'>
): string {
  const profile = resolveSystemStarProfile(system);
  if (profile.binaryCompanion) {
    return `Binary: ${profile.primary.shortLabel} + ${profile.binaryCompanion.shortLabel}`;
  }
  return profile.primary.label;
}

export function computeStarRadii(
  stellarClass: StellarClass,
  starType: StarTypeId
): {
  sunRadius: number;
  sunThermalRadius: number;
  sunScoopRadius: number;
  sunGravityRadius: number;
} {
  if (stellarClass === 'black_hole') {
    return {
      sunRadius: STAR_CATALOG.black_hole.radiusMeters,
      sunThermalRadius: BLACK_HOLE_EVENT_HORIZON_M,
      sunScoopRadius: 0,
      sunGravityRadius: BLACK_HOLE_PULL_RADIUS_M,
    };
  }

  const spec = STAR_CATALOG[starType] ?? STAR_CATALOG.yellow_star;
  const sunRadius = spec.radiusMeters;
  const sunThermalRadius = sunRadius + spec.thermalClearanceMeters;
  const sunScoopRadius = sunThermalRadius + spec.coronaScoopDepthMeters;
  return {
    sunRadius,
    sunThermalRadius,
    sunScoopRadius,
    sunGravityRadius: 0,
  };
}

export function lerpHexColor(hexA: number, hexB: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  const ar = (hexA >> 16) & 0xff;
  const ag = (hexA >> 8) & 0xff;
  const ab = hexA & 0xff;
  const br = (hexB >> 16) & 0xff;
  const bg = (hexB >> 8) & 0xff;
  const bb = hexB & 0xff;
  const r = Math.round(ar + (br - ar) * clamped);
  const g = Math.round(ag + (bg - ag) * clamped);
  const b = Math.round(ab + (bb - ab) * clamped);
  return (r << 16) | (g << 8) | b;
}

export const BASE_SPACE_VOID_HEX = 0x090d16;

export function computeStarSkyVoidHex(
  starType: StarTypeId,
  companionType?: StarTypeId | null
): number {
  const spec = STAR_CATALOG[starType] ?? STAR_CATALOG.yellow_star;
  let blended = lerpHexColor(BASE_SPACE_VOID_HEX, spec.skyTintHex, 0.34);
  if (companionType && STAR_CATALOG[companionType]) {
    blended = lerpHexColor(blended, STAR_CATALOG[companionType].skyTintHex, 0.14);
  }
  return blended;
}

export function computeBinaryCompanionPosition(
  companion: BinaryCompanionSpec,
  elapsedSec: number,
  out: Vec3Like = { x: 0, y: 0, z: 0 }
): Vec3Like {
  const angle = companion.orbitPhaseRad + elapsedSec * companion.orbitAngularSpeed;
  const cosInc = Math.cos(companion.orbitInclinationRad);
  const sinInc = Math.sin(companion.orbitInclinationRad);
  const horiz = companion.orbitRadiusMeters * cosInc;
  out.x = Math.cos(angle) * horiz;
  out.y = companion.orbitRadiusMeters * sinInc + Math.sin(angle * 0.7) * 2400;
  out.z = Math.sin(angle) * horiz;
  return out;
}
