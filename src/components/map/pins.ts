import { CATEGORIES } from '../../config/balance';
import { availablePercent } from '../../engine/economy';
import type { OwnedProperty, PropertyPOI } from '../../types/game';

export type PinStatus = 'available' | 'owned' | 'pending' | 'soldout';

export const PIN_STYLES: Record<PinStatus, { color: string; label: string }> = {
  available: { color: '#0ea5e9', label: 'Có thể mua' },
  owned: { color: '#10b981', label: 'Đang sở hữu' },
  pending: { color: '#f59e0b', label: 'Đang làm giấy tờ' },
  soldout: { color: '#64748b', label: 'Hết cổ phần' },
};

export function getPinStatus(poi: PropertyPOI, owned: OwnedProperty | undefined, now: number): PinStatus {
  if (owned) return now < owned.paperworkEndsAt ? 'pending' : 'owned';
  return availablePercent(poi, 0) > 0 ? 'available' : 'soldout';
}

const GLYPHS: Record<PinStatus, string> = { available: '', owned: '$', pending: '…', soldout: '×' };

export const pinGlyph = (poi: PropertyPOI, status: PinStatus) => GLYPHS[status] || String(CATEGORIES[poi.category].tier);

export interface MapPin {
  poi: PropertyPOI;
  status: PinStatus;
}

/** Gộp POI quanh radar với các BĐS đang sở hữu nằm ngoài vùng quét. */
export function buildPins(pois: PropertyPOI[], properties: Record<string, OwnedProperty>, now: number): MapPin[] {
  const seen = new Set(pois.map((poi) => poi.id));
  const extra = Object.values(properties)
    .filter((owned) => !seen.has(owned.poi.id))
    .map((owned) => owned.poi);
  return [...pois, ...extra].map((poi) => ({ poi, status: getPinStatus(poi, properties[poi.id], now) }));
}
