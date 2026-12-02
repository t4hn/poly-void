import { computeStarSkyVoidHex, resolveSystemStarProfile } from './starCatalog';
import type {
  EconomyType,
  FactionName,
  PlanetArchetype,
  StarSystem,
  StellarClass,
  Vec3Like,
  VisualQuality,
} from './types';

export interface VisualQualityConfig {
  id: VisualQuality;
  label: string;
  nearDustCount: number;
  midDebrisCount: number;
  midMoteNearCount: number;
  midMoteFarCount: number;
  starLayerCounts: readonly [number, number, number];
  starStreakLayers: 1 | 2 | 3;
  backdropOctaves: 1 | 2 | 3;
  shootingStarsEnabled: boolean;
  pixelRatioCap: number;
}

export const VISUAL_QUALITY_ORDER: readonly VisualQuality[] = ['low', 'medium', 'high'];

export const VISUAL_QUALITY_CONFIGS: Record<VisualQuality, VisualQualityConfig> = {
  low: {
    id: 'low',
    label: 'Low',
    nearDustCount: 56,
    midDebrisCount: 16,
    midMoteNearCount: 70,
    midMoteFarCount: 0,
    starLayerCounts: [220, 320, 420],
    starStreakLayers: 1,
    backdropOctaves: 1,
    shootingStarsEnabled: false,
    pixelRatioCap: 1,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    nearDustCount: 96,
    midDebrisCount: 38,
    midMoteNearCount: 140,
    midMoteFarCount: 90,
    starLayerCounts: [320, 480, 620],
    starStreakLayers: 2,
    backdropOctaves: 2,
    shootingStarsEnabled: true,
    pixelRatioCap: 1.5,
  },
  high: {
    id: 'high',
    label: 'High',
    nearDustCount: 130,
    midDebrisCount: 64,
    midMoteNearCount: 220,
    midMoteFarCount: 160,
    starLayerCounts: [440, 660, 880],
    starStreakLayers: 3,
    backdropOctaves: 3,
    shootingStarsEnabled: true,
    pixelRatioCap: 2,
  },
};

export function isVisualQuality(value: unknown): value is VisualQuality {
  return value === 'low' || value === 'medium' || value === 'high';
}

export function getVisualQualityConfig(quality: VisualQuality): VisualQualityConfig {
  return VISUAL_QUALITY_CONFIGS[quality];
}

export function detectDefaultVisualQuality(
  isSoftwareGl?: boolean,
  hardwareConcurrency?: number
): VisualQuality {
  if (isSoftwareGl) return 'low';
  if (
    typeof hardwareConcurrency === 'number' &&
    Number.isFinite(hardwareConcurrency) &&
    hardwareConcurrency > 0 &&
    hardwareConcurrency <= 4
  ) {
    return 'medium';
  }
  return 'high';
}

export const STAR_LAYER_RADII: readonly [number, number, number] = [76000, 96000, 118000];
export const STAR_LAYER_PARALLAX: readonly [number, number, number] = [0.032, 0.013, 0.004];

/**
 * Computes translation-only parallax anchor position for a distant star sphere.
 * Because this depends solely on ship translation (never ship orientation/rotation),
 * stars remain completely steady without wobble when turning.
 */
export function computeStarLayerOffset(
  shipPos: Vec3Like,
  parallaxFactor: number,
  maxShift = 16000
): Vec3Like {
  let sx = shipPos.x * parallaxFactor;
  let sy = shipPos.y * parallaxFactor;
  let sz = shipPos.z * parallaxFactor;
  const len = Math.hypot(sx, sy, sz);
  if (len > maxShift && len > 0.0001) {
    const scale = maxShift / len;
    sx *= scale;
    sy *= scale;
    sz *= scale;
  }
  return {
    x: shipPos.x - sx,
    y: shipPos.y - sy,
    z: shipPos.z - sz,
  };
}

export interface SystemBackdropPalette {
  baseVoidHex: number;
  bandPrimaryHex: number;
  bandSecondaryHex: number;
  coreGlowHex: number;
  bandTiltX: number;
  bandTiltY: number;
  bandTiltZ: number;
  bandIntensity: number;
  nebulaIntensity: number;
  dustLaneContrast: number;
}

const ECONOMY_BACKDROP: Record<
  EconomyType,
  { primary: number; secondary: number; core: number }
> = {
  'Rich Industrial': { primary: 0x1e3a5f, secondary: 0x475569, core: 0x94a3b8 },
  'Poor Industrial': { primary: 0x2b2d42, secondary: 0x6b4f3a, core: 0x8d7b68 },
  'Rich Agricultural': { primary: 0x134e4a, secondary: 0x1d4ed8, core: 0x5eead4 },
  'Poor Agricultural': { primary: 0x1f3a3d, secondary: 0x4d7c0f, core: 0xa3b18a },
  Mining: { primary: 0x432818, secondary: 0x581c87, core: 0xd97706 },
  'High-Tech': { primary: 0x1e1b4b, secondary: 0x0284c7, core: 0x67e8f9 },
};

const FACTION_ACCENT: Record<FactionName, number> = {
  'The Terran Directorate': 0x38bdf8,
  'The Auroran Assembly': 0xfbbf24,
  'The Veil': 0xa855f7,
  'The Elysian Commonwealth': 0x34d399,
  'The Corellian Bloc': 0xf97316,
  'The Reach Federation': 0x60a5fa,
  'The Unaligned': 0xc084fc,
};

const STELLAR_ACCENT: Record<StellarClass, { primary: number; secondary: number; boost: number }> = {
  standard: { primary: 0x1e293b, secondary: 0x334155, boost: 1.0 },
  black_hole: { primary: 0x3b0764, secondary: 0xb45309, boost: 1.24 },
  pulsar: { primary: 0x0c4a6e, secondary: 0x22d3ee, boost: 1.18 },
};

function lerpHexColor(hexA: number, hexB: number, t: number): number {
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

export function computeSystemBackdropPalette(system: StarSystem): SystemBackdropPalette {
  const eco = ECONOMY_BACKDROP[system.economy];
  const factionHex = FACTION_ACCENT[system.faction] ?? 0x38bdf8;
  const stellar = STELLAR_ACCENT[system.stellarClass];
  const starProfile = resolveSystemStarProfile(system);
  const starSpec = starProfile.primary;
  const companion = starProfile.binaryCompanion;

  let bandPrimaryHex = lerpHexColor(eco.primary, factionHex, 0.22);
  bandPrimaryHex = lerpHexColor(bandPrimaryHex, starSpec.skyTintHex, 0.28);
  let bandSecondaryHex = lerpHexColor(eco.secondary, starSpec.coronaColorHex, 0.34);
  let coreGlowHex = lerpHexColor(eco.core, starSpec.coronaColorHex, 0.38);

  if (companion) {
    bandSecondaryHex = lerpHexColor(bandSecondaryHex, companion.coronaColorHex, 0.22);
  }

  if (system.stellarClass !== 'standard') {
    bandPrimaryHex = lerpHexColor(bandPrimaryHex, stellar.primary, 0.55);
    bandSecondaryHex = lerpHexColor(bandSecondaryHex, stellar.secondary, 0.45);
    coreGlowHex = lerpHexColor(coreGlowHex, stellar.secondary, 0.4);
  }

  if (typeof system.anomalyPaletteHex === 'number') {
    bandSecondaryHex = lerpHexColor(bandSecondaryHex, system.anomalyPaletteHex, 0.34);
  }

  // Deterministic orientation & subtle per-system strength variation
  const s = system.index * 1.6180339 + system.techLevel * 0.37;
  const bandTiltX = 0.34 + Math.sin(s * 1.7) * 0.48;
  const bandTiltY = (s * 0.91) % (Math.PI * 2);
  const bandTiltZ = Math.cos(s * 1.13) * 0.52;

  const techRatio = Math.max(0, Math.min(1, (system.techLevel - 1) / 11));
  const typeBoost = system.stellarClass === 'standard' ? starSpec.backdropBoost : stellar.boost;
  const bandIntensity = Math.min(0.56, Math.max(0.24, (0.3 + techRatio * 0.08) * typeBoost));
  const nebulaIntensity = Math.min(
    0.45,
    (system.anomalyType === 'nebula' ? 0.28 : 0.16 + (system.index % 4) * 0.025) * typeBoost
  );
  const dustLaneContrast = system.stellarClass === 'black_hole' ? 0.58 : 0.44;
  const baseVoidHex = computeStarSkyVoidHex(starProfile.starType, companion?.starType ?? null);

  return {
    baseVoidHex,
    bandPrimaryHex,
    bandSecondaryHex,
    coreGlowHex,
    bandTiltX,
    bandTiltY,
    bandTiltZ,
    bandIntensity,
    nebulaIntensity,
    dustLaneContrast,
  };
}

export interface LandmarkCueParams {
  distanceMeters: number;
  bodyRadiusMeters: number;
  baseScaleMeters: number;
  nearFadeStart: number;
  nearFadeEnd: number;
  maxOpacity: number;
  minAngularFactor: number;
}

export function computeLandmarkCueOpacityAndScale(params: LandmarkCueParams): {
  opacity: number;
  scale: number;
} {
  const {
    distanceMeters,
    nearFadeStart,
    nearFadeEnd,
    baseScaleMeters,
    maxOpacity,
    minAngularFactor,
  } = params;

  const span = Math.max(1, nearFadeEnd - nearFadeStart);
  const t = Math.max(0, Math.min(1, (distanceMeters - nearFadeStart) / span));
  const smooth = t * t * (3 - 2 * t);
  const opacity = maxOpacity * smooth;
  const scale = Math.max(baseScaleMeters, distanceMeters * minAngularFactor);

  return { opacity, scale };
}

export interface HighSpeedCameraInputs {
  speedMps: number;
  maxSpeedMps: number;
  cruiseBlend: number;
  warpBoost: number;
  timeAccum: number;
  reducedMotion: boolean;
}

export interface HighSpeedCameraEffects {
  targetFov: number;
  swayPitch: number;
  swayYaw: number;
  swayRoll: number;
  chaseLateral: number;
  chaseVertical: number;
}

export const BASE_CAMERA_FOV = 66;

export function computeHighSpeedCameraEffects(
  inputs: HighSpeedCameraInputs
): HighSpeedCameraEffects {
  if (inputs.reducedMotion) {
    return {
      targetFov: BASE_CAMERA_FOV,
      swayPitch: 0,
      swayYaw: 0,
      swayRoll: 0,
      chaseLateral: 0,
      chaseVertical: 0,
    };
  }

  const safeMax = Math.max(1, inputs.maxSpeedMps);
  const speedRatio = Math.max(0, Math.min(1, inputs.speedMps / safeMax));
  const cruise = Math.max(0, Math.min(1, inputs.cruiseBlend));
  const warp = Math.max(0, Math.min(1, inputs.warpBoost));

  const targetFov = BASE_CAMERA_FOV + speedRatio * 7 + cruise * 11.5 + warp * 14.5;

  const highSpeedDrive = Math.max(
    0,
    Math.min(1.4, Math.max(0, speedRatio - 0.72) * 0.4 + cruise * 0.85 + warp * 1.15)
  );
  if (highSpeedDrive <= 0) {
    return {
      targetFov,
      swayPitch: 0,
      swayYaw: 0,
      swayRoll: 0,
      chaseLateral: 0,
      chaseVertical: 0,
    };
  }
  const t = inputs.timeAccum;
  const swayPitch =
    highSpeedDrive * (Math.sin(t * 2.7) * 0.0028 + Math.sin(t * 6.3) * 0.0014);
  const swayYaw =
    highSpeedDrive * (Math.cos(t * 2.1) * 0.0024 + Math.sin(t * 5.2) * 0.0011);
  const swayRoll =
    highSpeedDrive * (Math.sin(t * 1.65) * 0.0075 + Math.cos(t * 4.4) * 0.003);

  const chaseLateral = highSpeedDrive * Math.sin(t * 1.9) * 0.55;
  const chaseVertical = highSpeedDrive * Math.cos(t * 2.5) * 0.32;

  return {
    targetFov,
    swayPitch,
    swayYaw,
    swayRoll,
    chaseLateral,
    chaseVertical,
  };
}

export const NEAR_DUST_TUNING = {
  fadeStartSpeedMps: 6,
  fadeFullSpeedMps: 160,
  stationaryOpacity: 0.012,
  normalMaxOpacity: 0.15,
  cruiseMaxOpacity: 0.8,
  stationaryLengthMeters: 0.15,
  normalLengthPerMps: 0.028,
  normalMaxLengthMeters: 6.5,
  cruiseBonusLengthMeters: 44,
  warpBonusLengthMeters: 48,
  baseColorHex: 0x6b9bb5,
  cruiseColorHex: 0x38bdf8,
} as const;

export interface NearDustParams {
  streakLength: number;
  opacity: number;
  colorBlend: number;
}

export function computeNearDustParams(
  speedMps: number,
  cruiseBoost: number,
  warpBoost: number,
  out: NearDustParams = { streakLength: 0, opacity: 0, colorBlend: 0 }
): NearDustParams {
  const safeSpeed = Math.max(0, speedMps);
  const cruise = Math.max(0, Math.min(1, cruiseBoost));
  const warp = Math.max(0, Math.min(1, warpBoost));
  const driveBoost = Math.max(cruise, warp);

  const fadeSpan = Math.max(
    1,
    NEAR_DUST_TUNING.fadeFullSpeedMps - NEAR_DUST_TUNING.fadeStartSpeedMps
  );
  const t = Math.max(
    0,
    Math.min(1, (safeSpeed - NEAR_DUST_TUNING.fadeStartSpeedMps) / fadeSpan)
  );
  const speedFade = t * t * (3 - 2 * t);

  const normalOpacity =
    NEAR_DUST_TUNING.stationaryOpacity +
    (NEAR_DUST_TUNING.normalMaxOpacity - NEAR_DUST_TUNING.stationaryOpacity) * speedFade;
  out.opacity =
    normalOpacity + (NEAR_DUST_TUNING.cruiseMaxOpacity - normalOpacity) * driveBoost;

  const normalStreak = Math.max(
    NEAR_DUST_TUNING.stationaryLengthMeters,
    Math.min(
      NEAR_DUST_TUNING.normalMaxLengthMeters,
      safeSpeed * NEAR_DUST_TUNING.normalLengthPerMps
    )
  );
  out.streakLength =
    normalStreak +
    cruise * NEAR_DUST_TUNING.cruiseBonusLengthMeters +
    warp * NEAR_DUST_TUNING.warpBonusLengthMeters;

  out.colorBlend = driveBoost;
  return out;
}

export const DEBRIS_CONTACT_SHIP_RADIUS_M = 5.5;
export const DEBRIS_HIT_COOLDOWN_SEC = 1.5;
export const DEBRIS_STATION_SAFE_RADIUS_M = 900;

export const DEBRIS_DAMAGE_TUNING = {
  noDamageSpeedMps: 25,
  maxScaleSpeedMps: 240,
  minImpactDamage: 1,
  maxImpactDamage: 6,
  hitCooldownSec: DEBRIS_HIT_COOLDOWN_SEC,
  stationSafeRadiusM: DEBRIS_STATION_SAFE_RADIUS_M,
  shipRadiusM: DEBRIS_CONTACT_SHIP_RADIUS_M,
} as const;

export interface DebrisContactInputs {
  speedMps: number;
  cruiseActive: boolean;
  autoDockActive: boolean;
  isDocked: boolean;
  inDockingApproach: boolean;
  stationDistanceM: number;
  rockCooldownRemainingSec: number;
  currentShield: number;
  currentHull: number;
  reducedMotion?: boolean;
}

export interface DebrisContactResult {
  canTrigger: boolean;
  shatterRock: boolean;
  damage: number;
  vaporizeEffect: boolean;
  cameraTrauma: number;
}

export function evaluateDebrisContact(
  inputs: DebrisContactInputs,
  out: DebrisContactResult = {
    canTrigger: false,
    shatterRock: false,
    damage: 0,
    vaporizeEffect: false,
    cameraTrauma: 0,
  }
): DebrisContactResult {
  if (inputs.rockCooldownRemainingSec > 0) {
    out.canTrigger = false;
    out.shatterRock = false;
    out.damage = 0;
    out.vaporizeEffect = false;
    out.cameraTrauma = 0;
    return out;
  }

  out.canTrigger = true;
  out.shatterRock = true;

  if (inputs.cruiseActive) {
    out.damage = 0;
    out.vaporizeEffect = true;
    out.cameraTrauma = 0;
    return out;
  }

  const isSafeStationZone =
    inputs.isDocked ||
    inputs.autoDockActive ||
    inputs.inDockingApproach ||
    inputs.stationDistanceM <= DEBRIS_DAMAGE_TUNING.stationSafeRadiusM;

  if (isSafeStationZone) {
    out.damage = 0;
    out.vaporizeEffect = false;
    out.cameraTrauma = 0;
    return out;
  }

  const safeSpeed = Math.max(0, inputs.speedMps);
  let rawDamage = 0;
  if (safeSpeed > DEBRIS_DAMAGE_TUNING.noDamageSpeedMps) {
    const span = Math.max(
      1,
      DEBRIS_DAMAGE_TUNING.maxScaleSpeedMps - DEBRIS_DAMAGE_TUNING.noDamageSpeedMps
    );
    const t = Math.max(
      0,
      Math.min(1, (safeSpeed - DEBRIS_DAMAGE_TUNING.noDamageSpeedMps) / span)
    );
    rawDamage = Math.round(
      DEBRIS_DAMAGE_TUNING.minImpactDamage +
        t * (DEBRIS_DAMAGE_TUNING.maxImpactDamage - DEBRIS_DAMAGE_TUNING.minImpactDamage)
    );
  }

  // Rocks at normal speeds must never destroy the ship on their own: keep hull >= 1
  const nonLethalPool = Math.floor(
    Math.max(0, Math.max(0, inputs.currentShield) + Math.max(0, inputs.currentHull - 1))
  );
  const damage = Math.min(rawDamage, nonLethalPool);

  out.damage = damage;
  out.vaporizeEffect = false;

  if (inputs.reducedMotion) {
    out.cameraTrauma = 0;
  } else if (damage <= 0) {
    out.cameraTrauma = 0.06;
  } else {
    out.cameraTrauma =
      0.12 + Math.min(0.16, (damage / DEBRIS_DAMAGE_TUNING.maxImpactDamage) * 0.16);
  }

  return out;
}

export interface PlanetVisualQualityConfig {
  cloudsEnabled: boolean;
  cloudDensityScale: number;
  ringWobbleScale: number;
  ringDriftScale: number;
  rimGlowScale: number;
}

export const PLANET_VISUAL_QUALITY_CONFIGS: Record<VisualQuality, PlanetVisualQualityConfig> = {
  low: {
    cloudsEnabled: false,
    cloudDensityScale: 0,
    ringWobbleScale: 0.75,
    ringDriftScale: 1,
    rimGlowScale: 0.85,
  },
  medium: {
    cloudsEnabled: true,
    cloudDensityScale: 0.7,
    ringWobbleScale: 1,
    ringDriftScale: 1,
    rimGlowScale: 1,
  },
  high: {
    cloudsEnabled: true,
    cloudDensityScale: 1,
    ringWobbleScale: 1,
    ringDriftScale: 1,
    rimGlowScale: 1,
  },
};

export function getPlanetVisualQualityConfig(quality: VisualQuality): PlanetVisualQualityConfig {
  return PLANET_VISUAL_QUALITY_CONFIGS[quality];
}

function smoothstepRange(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export interface PlanetTerminatorResponse {
  dayFactor: number;
  twilightFactor: number;
  nightFloor: number;
  rimGlowFactor: number;
}

export function computePlanetTerminatorResponse(
  ndotl: number,
  viewDotNormal: number,
  rimStrength: number,
  twilightStrength: number
): PlanetTerminatorResponse {
  const dayFactor = smoothstepRange(-0.14, 0.28, ndotl);
  const twilightFactor = Math.exp(-Math.pow((ndotl - 0.03) / 0.16, 2)) * twilightStrength;
  const nightFloor = 0.065;
  const clampedV = Math.max(0, Math.min(1, viewDotNormal));
  const fresnel = Math.pow(1 - clampedV, 2.7);
  const sunFacingMask = smoothstepRange(-0.22, 0.55, ndotl);
  const rimGlowFactor = fresnel * sunFacingMask * Math.max(0, rimStrength);
  return {
    dayFactor,
    twilightFactor,
    nightFloor,
    rimGlowFactor,
  };
}

export interface PlanetRotationRates {
  surfaceSpinRadPerSec: number;
  cloudSpinRadPerSec: number;
}

export function computePlanetRotationRates(
  archetype: PlanetArchetype,
  cloudDensityScale: number
): PlanetRotationRates {
  const surfaceSpinRadPerSec = archetype === 'gas_giant' ? 0.018 : 0.011;
  if (cloudDensityScale <= 0 || (archetype !== 'terrestrial' && archetype !== 'gas_giant')) {
    return {
      surfaceSpinRadPerSec,
      cloudSpinRadPerSec: 0,
    };
  }
  const cloudSpinRadPerSec =
    archetype === 'gas_giant' ? surfaceSpinRadPerSec * 1.5 : surfaceSpinRadPerSec * 1.78;
  return {
    surfaceSpinRadPerSec,
    cloudSpinRadPerSec,
  };
}

export interface RingWobbleAndDrift {
  tiltX: number;
  tiltZ: number;
  bandAngles: [number, number, number];
}

export function computeRingWobbleAndDrift(
  baseTiltX: number,
  baseTiltZ: number,
  elapsedSec: number,
  seed: number,
  wobbleScale: number,
  driftScale: number,
  out: RingWobbleAndDrift = { tiltX: 0, tiltZ: 0, bandAngles: [0, 0, 0] }
): RingWobbleAndDrift {
  const phase = seed * 0.47;
  const wScale = Math.max(0, wobbleScale);
  const dScale = Math.max(0, driftScale);

  out.tiltX =
    baseTiltX +
    wScale *
      (Math.sin(elapsedSec * 0.28 + phase) * 0.026 +
        Math.sin(elapsedSec * 0.61 + phase * 1.7) * 0.008);
  out.tiltZ =
    baseTiltZ +
    wScale *
      (Math.cos(elapsedSec * 0.22 + phase * 1.3) * 0.021 +
        Math.cos(elapsedSec * 0.53 + phase * 0.6) * 0.006);

  out.bandAngles[0] = phase * 0.7 + elapsedSec * 0.024 * dScale;
  out.bandAngles[1] = phase * 1.3 - elapsedSec * 0.013 * dScale;
  out.bandAngles[2] = phase * 2.1 + elapsedSec * 0.009 * dScale;
  return out;
}
