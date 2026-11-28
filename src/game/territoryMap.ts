import type { FactionName, StarSystem } from './types';

export interface TerritoryVertex {
  x: number;
  y: number;
}

export interface TerritoryCell {
  systemId: string;
  systemIndex: number;
  faction: FactionName;
  vertices: TerritoryVertex[];
}

export interface TerritoryBorderSegment {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  factionA: FactionName;
  factionB: FactionName;
}

export interface SectorTerritoryLayout {
  cells: TerritoryCell[];
  borders: TerritoryBorderSegment[];
}

interface ClipVertex {
  x: number;
  y: number;
  edgeNeighborId: string | null;
}

export interface TerritoryBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export const DEFAULT_TERRITORY_BOUNDS: TerritoryBounds = {
  minX: -1.1,
  maxX: 29.1,
  minY: -1.1,
  maxY: 23.1,
};

function clipPolygonByBisector(
  poly: ClipVertex[],
  ax: number,
  ay: number,
  bx: number,
  by: number,
  neighborId: string
): ClipVertex[] {
  if (poly.length < 3) return [];
  const dx = bx - ax;
  const dy = by - ay;
  if (dx === 0 && dy === 0) return poly;

  const mx = (ax + bx) * 0.5;
  const my = (ay + by) * 0.5;
  const eps = 1e-9;

  const evalHalfPlane = (v: ClipVertex) => (v.x - mx) * dx + (v.y - my) * dy;

  const out: ClipVertex[] = [];
  for (let i = 0; i < poly.length; i++) {
    const cur = poly[i];
    const nxt = poly[(i + 1) % poly.length];
    const fCur = evalHalfPlane(cur);
    const fNxt = evalHalfPlane(nxt);
    const inCur = fCur <= eps;
    const inNxt = fNxt <= eps;

    if (inCur && inNxt) {
      out.push(cur);
    } else if (inCur && !inNxt) {
      out.push(cur);
      const denom = fCur - fNxt;
      const t = Math.abs(denom) > 1e-12 ? Math.max(0, Math.min(1, fCur / denom)) : 0.5;
      out.push({
        x: cur.x + (nxt.x - cur.x) * t,
        y: cur.y + (nxt.y - cur.y) * t,
        edgeNeighborId: neighborId,
      });
    } else if (!inCur && inNxt) {
      const denom = fCur - fNxt;
      const t = Math.abs(denom) > 1e-12 ? Math.max(0, Math.min(1, fCur / denom)) : 0.5;
      out.push({
        x: cur.x + (nxt.x - cur.x) * t,
        y: cur.y + (nxt.y - cur.y) * t,
        edgeNeighborId: cur.edgeNeighborId,
      });
    }
  }

  // Filter degenerate zero-length edges caused by exact corner intersections
  if (out.length < 3) return [];
  const cleaned: ClipVertex[] = [];
  for (let i = 0; i < out.length; i++) {
    const cur = out[i];
    const nxt = out[(i + 1) % out.length];
    if (Math.hypot(nxt.x - cur.x, nxt.y - cur.y) > 1e-5) {
      cleaned.push(cur);
    }
  }
  return cleaned.length >= 3 ? cleaned : [];
}

/**
 * Computes clipped Voronoi territory polygons per system and deduplicated
 * inter-faction border segments across the sector map.
 */
export function computeSectorTerritoryLayout(
  systems: readonly Pick<StarSystem, 'id' | 'index' | 'x' | 'y' | 'faction'>[],
  bounds: TerritoryBounds = DEFAULT_TERRITORY_BOUNDS
): SectorTerritoryLayout {
  const byId = new Map<string, Pick<StarSystem, 'id' | 'index' | 'x' | 'y' | 'faction'>>();
  for (const s of systems) {
    byId.set(s.id, s);
  }

  const cells: TerritoryCell[] = [];
  const borders: TerritoryBorderSegment[] = [];

  for (const sys of systems) {
    let poly: ClipVertex[] = [
      { x: bounds.minX, y: bounds.minY, edgeNeighborId: null },
      { x: bounds.maxX, y: bounds.minY, edgeNeighborId: null },
      { x: bounds.maxX, y: bounds.maxY, edgeNeighborId: null },
      { x: bounds.minX, y: bounds.maxY, edgeNeighborId: null },
    ];

    for (const other of systems) {
      if (other.id === sys.id) continue;
      poly = clipPolygonByBisector(poly, sys.x, sys.y, other.x, other.y, other.id);
      if (poly.length < 3) break;
    }

    if (poly.length < 3) continue;

    cells.push({
      systemId: sys.id,
      systemIndex: sys.index,
      faction: sys.faction,
      vertices: poly.map((v) => ({ x: v.x, y: v.y })),
    });

    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      if (!a.edgeNeighborId) continue;
      const neighbor = byId.get(a.edgeNeighborId);
      if (!neighbor || neighbor.faction === sys.faction) continue;
      // Emit each shared inter-faction edge once
      if (sys.index < neighbor.index) {
        borders.push({
          id: `${sys.id}__${neighbor.id}`,
          x1: a.x,
          y1: a.y,
          x2: b.x,
          y2: b.y,
          factionA: sys.faction,
          factionB: neighbor.faction,
        });
      }
    }
  }

  return { cells, borders };
}
