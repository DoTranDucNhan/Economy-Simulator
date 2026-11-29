import { REGION_POLYGONS } from '../config/region';
import type { LatLng } from '../types/game';

/** Ray casting: điểm có nằm trong đa giác không. */
function insidePolygon(point: LatLng, polygon: LatLng[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i];
    const b = polygon[j];
    const crosses = a.lat > point.lat !== b.lat > point.lat;
    if (crosses && point.lng < ((b.lng - a.lng) * (point.lat - a.lat)) / (b.lat - a.lat) + a.lng) {
      inside = !inside;
    }
  }
  return inside;
}

export const isInServiceArea = (point: LatLng) => REGION_POLYGONS.some((polygon) => insidePolygon(point, polygon));
