import type { Polygon } from "geojson"

export type MappedFieldRow = { id: string; name: string | null; geometry: unknown }

export function savedFieldBoundary(raw: unknown): Polygon | null {
  if (typeof raw === "string") {
    try { raw = JSON.parse(raw) } catch { return null }
  }
  if (!raw || typeof raw !== "object" || !("type" in raw) || raw.type !== "Polygon" || !("coordinates" in raw)) return null
  const rings = raw.coordinates
  if (!Array.isArray(rings) || !rings.length) return null
  for (const ring of rings) {
    if (!Array.isArray(ring) || ring.length < 4) return null
    for (const point of ring) {
      if (!Array.isArray(point) || point.length < 2 || !Number.isFinite(point[0]) || !Number.isFinite(point[1]) ||
          Math.abs(point[0]) > 180 || Math.abs(point[1]) > 90) return null
    }
    const first = ring[0], last = ring[ring.length - 1]
    if (first[0] !== last[0] || first[1] !== last[1]) return null
  }
  return { type: "Polygon", coordinates: rings }
}
