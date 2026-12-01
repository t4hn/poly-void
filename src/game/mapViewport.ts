import type { StarSystem } from './types';

export const MAP_SVG_W = 720;
export const MAP_SVG_H = 540;
export const MAP_PAD = 38;
export const MAP_SECTOR_W = 28;
export const MAP_SECTOR_H = 22;
export const MAP_LY_PX = (MAP_SVG_W - MAP_PAD * 2) / MAP_SECTOR_W;

export const MAP_MIN_ZOOM = 1;
export const MAP_MAX_ZOOM = 6;
export const MAP_DRAG_THRESHOLD_PX = 5;

export interface MapViewport {
  centerX: number;
  centerY: number;
  zoom: number;
}

export interface MapViewBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LabelCandidate {
  system: StarSystem;
  sx: number;
  sy: number;
  isCurrent: boolean;
  isSelected: boolean;
  isHovered: boolean;
  isOnRoute: boolean;
  isNextHop: boolean;
  hasContract: boolean;
  hasLoggedMarket: boolean;
  canReach: boolean;
  inMaxRange: boolean;
  highlightFilteredMatch: boolean;
  dimmedByFilter: boolean;
  hasExoticDiscovered: boolean;
  distLY: number;
  maxFuel: number;
}

export interface LabelPlacement {
  x: number;
  y: number;
  textAnchor: 'middle' | 'start' | 'end';
}

export const DEFAULT_MAP_VIEWPORT: MapViewport = {
  centerX: MAP_SVG_W / 2,
  centerY: MAP_SVG_H / 2,
  zoom: MAP_MIN_ZOOM,
};

export function toMapSvgX(x: number): number {
  return MAP_PAD + (x / MAP_SECTOR_W) * (MAP_SVG_W - MAP_PAD * 2);
}

export function toMapSvgY(y: number): number {
  return MAP_PAD + (y / MAP_SECTOR_H) * (MAP_SVG_H - MAP_PAD * 2);
}

export function clampMapViewport(vp: MapViewport): MapViewport {
  const rawZoom = Number.isFinite(vp.zoom) ? vp.zoom : MAP_MIN_ZOOM;
  const zoom = Math.max(MAP_MIN_ZOOM, Math.min(MAP_MAX_ZOOM, rawZoom));
  if (zoom <= MAP_MIN_ZOOM + 1e-4) {
    return {
      centerX: MAP_SVG_W / 2,
      centerY: MAP_SVG_H / 2,
      zoom: MAP_MIN_ZOOM,
    };
  }
  const cx = Number.isFinite(vp.centerX) ? vp.centerX : MAP_SVG_W / 2;
  const cy = Number.isFinite(vp.centerY) ? vp.centerY : MAP_SVG_H / 2;
  return {
    centerX: Math.max(MAP_PAD, Math.min(MAP_SVG_W - MAP_PAD, cx)),
    centerY: Math.max(MAP_PAD, Math.min(MAP_SVG_H - MAP_PAD, cy)),
    zoom,
  };
}

export function getMapViewBox(vp: MapViewport): MapViewBox {
  const clamped = clampMapViewport(vp);
  const width = MAP_SVG_W / clamped.zoom;
  const height = MAP_SVG_H / clamped.zoom;
  return {
    x: clamped.centerX - width / 2,
    y: clamped.centerY - height / 2,
    width,
    height,
  };
}

export function getZoomCompensatedScale(zoom: number): {
  iconScale: number;
  labelScale: number;
} {
  const z = Math.max(MAP_MIN_ZOOM, Math.min(MAP_MAX_ZOOM, zoom));
  return {
    iconScale: 1 / Math.pow(z, 0.84),
    labelScale: 1 / z,
  };
}

export function clientToSvgWorld(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
  vp: MapViewport
): { x: number; y: number } {
  const vb = getMapViewBox(vp);
  if (rect.width <= 0 || rect.height <= 0) {
    return { x: vb.x + vb.width / 2, y: vb.y + vb.height / 2 };
  }
  // Matches SVG preserveAspectRatio="xMidYMid meet"
  const scale = Math.min(rect.width / vb.width, rect.height / vb.height);
  const renderedW = vb.width * scale;
  const renderedH = vb.height * scale;
  const offsetX = rect.left + (rect.width - renderedW) / 2;
  const offsetY = rect.top + (rect.height - renderedH) / 2;
  const worldX = vb.x + (clientX - offsetX) / scale;
  const worldY = vb.y + (clientY - offsetY) / scale;
  return { x: worldX, y: worldY };
}

export function zoomMapAtWorldPoint(
  vp: MapViewport,
  factor: number,
  worldX: number,
  worldY: number
): MapViewport {
  const current = clampMapViewport(vp);
  const nextZoom = Math.max(MAP_MIN_ZOOM, Math.min(MAP_MAX_ZOOM, current.zoom * factor));
  if (nextZoom <= MAP_MIN_ZOOM + 1e-4) {
    return { ...DEFAULT_MAP_VIEWPORT };
  }
  const oldW = MAP_SVG_W / current.zoom;
  const oldH = MAP_SVG_H / current.zoom;
  const newW = MAP_SVG_W / nextZoom;
  const newH = MAP_SVG_H / nextZoom;

  const relX = (worldX - current.centerX) / oldW;
  const relY = (worldY - current.centerY) / oldH;

  return clampMapViewport({
    centerX: worldX - relX * newW,
    centerY: worldY - relY * newH,
    zoom: nextZoom,
  });
}

export function panMapByClientDelta(
  vp: MapViewport,
  dxPx: number,
  dyPx: number,
  rect: { width: number; height: number }
): MapViewport {
  const current = clampMapViewport(vp);
  if (rect.width <= 0 || rect.height <= 0) return current;
  const vb = getMapViewBox(current);
  const scale = Math.min(rect.width / vb.width, rect.height / vb.height);
  if (scale <= 0) return current;
  return clampMapViewport({
    centerX: current.centerX - dxPx / scale,
    centerY: current.centerY - dyPx / scale,
    zoom: current.zoom,
  });
}

export function computeFocusViewportForSystem(
  system: Pick<StarSystem, 'x' | 'y'>,
  currentZoom = MAP_MIN_ZOOM,
  minFocusZoom = 2.6
): MapViewport {
  const zoom = Math.min(MAP_MAX_ZOOM, Math.max(currentZoom, minFocusZoom));
  return clampMapViewport({
    centerX: toMapSvgX(system.x),
    centerY: toMapSvgY(system.y),
    zoom,
  });
}

export function computeFitRouteViewport(
  routeSystems: ReadonlyArray<Pick<StarSystem, 'x' | 'y'>>,
  paddingSvg = 68
): MapViewport {
  if (routeSystems.length === 0) {
    return { ...DEFAULT_MAP_VIEWPORT };
  }
  if (routeSystems.length === 1) {
    return computeFocusViewportForSystem(routeSystems[0], 2.2, 2.2);
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const s of routeSystems) {
    const sx = toMapSvgX(s.x);
    const sy = toMapSvgY(s.y);
    if (sx < minX) minX = sx;
    if (sx > maxX) maxX = sx;
    if (sy < minY) minY = sy;
    if (sy > maxY) maxY = sy;
  }
  const spanX = Math.max(96, maxX - minX + paddingSvg * 2);
  const spanY = Math.max(72, maxY - minY + paddingSvg * 2);
  const fitZoom = Math.min(MAP_SVG_W / spanX, MAP_SVG_H / spanY);
  const zoom = Math.max(MAP_MIN_ZOOM, Math.min(MAP_MAX_ZOOM, fitZoom));
  return clampMapViewport({
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
    zoom,
  });
}

export function filterAndRankSearchSystems(
  systems: readonly StarSystem[],
  query: string,
  currentSystem: StarSystem,
  distanceFn: (a: StarSystem, b: StarSystem) => number
): StarSystem[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return [];
  const matches = systems.filter(
    (s) =>
      s.name.toLowerCase().includes(trimmed) ||
      s.faction.toLowerCase().includes(trimmed) ||
      s.economy.toLowerCase().includes(trimmed)
  );
  return matches.sort((a, b) => {
    const aName = a.name.toLowerCase();
    const bName = b.name.toLowerCase();
    const aExact = aName === trimmed ? 0 : aName.startsWith(trimmed) ? 1 : aName.includes(trimmed) ? 2 : 3;
    const bExact = bName === trimmed ? 0 : bName.startsWith(trimmed) ? 1 : bName.includes(trimmed) ? 2 : 3;
    if (aExact !== bExact) return aExact - bExact;
    return distanceFn(currentSystem, a) - distanceFn(currentSystem, b);
  });
}

interface ScreenRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function rectsOverlap(a: ScreenRect, b: ScreenRect, pad = 2): boolean {
  return !(
    a.x2 + pad <= b.x1 ||
    b.x2 + pad <= a.x1 ||
    a.y2 + pad <= b.y1 ||
    b.y2 + pad <= a.y1
  );
}

/**
 * Selects which system labels are visible at the current zoom and assigns
 * collision-free anchor positions around each star dot.
 */
export function selectVisibleSystemLabels(
  candidates: readonly LabelCandidate[],
  vp: MapViewport
): Map<string, LabelPlacement> {
  const clamped = clampMapViewport(vp);
  const vb = getMapViewBox(clamped);
  const { iconScale, labelScale } = getZoomCompensatedScale(clamped.zoom);
  const zoom = clamped.zoom;

  const isEligible = (c: LabelCandidate): boolean => {
    if (c.isCurrent || c.isSelected || c.isHovered || c.hasContract || c.isOnRoute) {
      return true;
    }
    if (c.dimmedByFilter) {
      return zoom >= 3.2;
    }
    if (c.highlightFilteredMatch || c.hasLoggedMarket || c.canReach || c.inMaxRange) {
      return true;
    }
    if (zoom >= 2.05) {
      return true;
    }
    if (zoom >= 1.45) {
      return c.hasExoticDiscovered || c.system.techLevel >= 8 || c.distLY <= c.maxFuel * 1.5;
    }
    return false;
  };

  const getPriority = (c: LabelCandidate): number => {
    if (c.isCurrent) return 1000;
    if (c.isSelected) return 950;
    if (c.isHovered) return 920;
    if (c.hasContract) return 860;
    if (c.isNextHop) return 820;
    if (c.isOnRoute) return 780;
    if (c.highlightFilteredMatch) return 700;
    if (c.hasLoggedMarket) return 640;
    if (c.canReach) return 560;
    if (c.inMaxRange) return 500;
    const centerDist = Math.hypot(c.sx - clamped.centerX, c.sy - clamped.centerY);
    return 360 - centerDist * 0.25 - c.distLY * 1.5;
  };

  const viewPad = 46 * labelScale;
  const inViewport = (c: LabelCandidate) =>
    c.sx >= vb.x - viewPad &&
    c.sx <= vb.x + vb.width + viewPad &&
    c.sy >= vb.y - viewPad &&
    c.sy <= vb.y + vb.height + viewPad;

  // Reserve small boxes around visible star cores so labels avoid stamping over neighboring stars
  const starBoxes: Array<{ id: string; rect: ScreenRect }> = candidates
    .filter(inViewport)
    .map((c) => {
      const rPx = 6.5 * iconScale * zoom;
      const cx = c.sx * zoom;
      const cy = c.sy * zoom;
      return {
        id: c.system.id,
        rect: { x1: cx - rPx, y1: cy - rPx, x2: cx + rPx, y2: cy + rPx },
      };
    });

  const sorted = candidates
    .filter((c) => inViewport(c) && isEligible(c))
    .sort((a, b) => getPriority(b) - getPriority(a));

  const placedLabels: ScreenRect[] = [];
  const placements = new Map<string, LabelPlacement>();

  const offsetVertPx = 14.5 * iconScale * zoom;
  const offsetAbovePx = 10.5 * iconScale * zoom;
  const offsetSidePx = 9.5 * iconScale * zoom;

  for (const c of sorted) {
    const labelW = Math.max(26, c.system.name.length * 6.1 + 8);
    const labelH = 12.5;
    const sxScreen = c.sx * zoom;
    const syScreen = c.sy * zoom;

    const slots: Array<{
      placement: LabelPlacement;
      rect: ScreenRect;
    }> = [
      // Below
      {
        placement: {
          x: c.sx,
          y: c.sy + offsetVertPx / zoom,
          textAnchor: 'middle',
        },
        rect: {
          x1: sxScreen - labelW / 2,
          y1: syScreen + offsetVertPx - labelH + 2,
          x2: sxScreen + labelW / 2,
          y2: syScreen + offsetVertPx + 2,
        },
      },
      // Above
      {
        placement: {
          x: c.sx,
          y: c.sy - offsetAbovePx / zoom,
          textAnchor: 'middle',
        },
        rect: {
          x1: sxScreen - labelW / 2,
          y1: syScreen - offsetAbovePx - labelH + 2,
          x2: sxScreen + labelW / 2,
          y2: syScreen - offsetAbovePx + 2,
        },
      },
      // Right
      {
        placement: {
          x: c.sx + offsetSidePx / zoom,
          y: c.sy + 3.2 / zoom,
          textAnchor: 'start',
        },
        rect: {
          x1: sxScreen + offsetSidePx,
          y1: syScreen - labelH / 2,
          x2: sxScreen + offsetSidePx + labelW,
          y2: syScreen + labelH / 2,
        },
      },
      // Left
      {
        placement: {
          x: c.sx - offsetSidePx / zoom,
          y: c.sy + 3.2 / zoom,
          textAnchor: 'end',
        },
        rect: {
          x1: sxScreen - offsetSidePx - labelW,
          y1: syScreen - labelH / 2,
          x2: sxScreen - offsetSidePx,
          y2: syScreen + labelH / 2,
        },
      },
    ];

    let chosen: { placement: LabelPlacement; rect: ScreenRect } | null = null;
    for (const slot of slots) {
      const hitsPlaced = placedLabels.some((r) => rectsOverlap(slot.rect, r, 2));
      if (hitsPlaced) continue;
      const hitsStar = starBoxes.some(
        (sb) => sb.id !== c.system.id && rectsOverlap(slot.rect, sb.rect, 1)
      );
      if (hitsStar) continue;
      chosen = slot;
      break;
    }

    // Always force-show critical focal anchors (current, selected, hovered) even in ultra-tight clusters
    if (!chosen && (c.isCurrent || c.isSelected || c.isHovered)) {
      const nonLabelOverlap = slots.find(
        (slot) => !placedLabels.some((r) => rectsOverlap(slot.rect, r, 1))
      );
      chosen = nonLabelOverlap ?? slots[0];
    }

    if (chosen) {
      placedLabels.push(chosen.rect);
      placements.set(c.system.id, chosen.placement);
    }
  }

  return placements;
}
