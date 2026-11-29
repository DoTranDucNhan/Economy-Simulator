import { CATEGORIES, type CategoryTier } from '../../config/balance';
import { availablePercent, distanceMeters } from '../../engine/economy';
import type { LatLng, OwnedProperty, PropertyPOI } from '../../types/game';
import type { PinTier } from '../icons/GameSvgs';

export type PinStatus = 'available' | 'owned' | 'pending' | 'soldout';
export type TierFilter = 'all' | CategoryTier;

/** Số ghim tối đa hiển thị (ngoài các BĐS đang sở hữu) để bản đồ không bị chồng chéo. */
export const MAX_PINS = 40;

export const PIN_STATUS_LABELS: Record<PinStatus, string> = {
  available: 'Có thể mua',
  owned: 'Đang sở hữu (ghim xanh lá ✓)',
  pending: 'Đang làm giấy tờ (✓ nhấp nháy vàng)',
  soldout: 'Hết cổ phần (mờ)',
};

export function getPinStatus(poi: PropertyPOI, owned: OwnedProperty | undefined, now: number): PinStatus {
  if (owned) return now < owned.paperworkEndsAt ? 'pending' : 'owned';
  return availablePercent(poi, 0) > 0 ? 'available' : 'soldout';
}

export const TIER_PINS: Record<CategoryTier, PinTier> = { 1: 'small', 2: 'medium', 3: 'org', 4: 'landmark' };

export const pinTier = (poi: PropertyPOI): PinTier => TIER_PINS[CATEGORIES[poi.category].tier];

export const isOwnedStatus = (status: PinStatus) => status === 'owned' || status === 'pending';

export const matchesFilter = (poi: PropertyPOI, filter: TierFilter) => filter === 'all' || CATEGORIES[poi.category].tier === filter;

export interface MapPin {
  poi: PropertyPOI;
  status: PinStatus;
}

/** Độ nổi bật: địa điểm hạng cao & gần trạm được ưu tiên hiển thị. */
const prominence = (poi: PropertyPOI, center: LatLng) => Math.sqrt(poi.baseValue) / (1 + distanceMeters(center, poi) / 300);

/**
 * Gộp POI quanh radar (lọc theo hạng, tối đa MAX_PINS ghim nổi bật nhất)
 * với các BĐS đang sở hữu (luôn hiển thị, kể cả ngoài vùng quét).
 */
export function buildPins(
  pois: PropertyPOI[],
  properties: Record<string, OwnedProperty>,
  now: number,
  filter: TierFilter,
  center: LatLng,
): MapPin[] {
  const ownedPois = Object.values(properties).map((owned) => owned.poi);
  const ownedIds = new Set(ownedPois.map((poi) => poi.id));
  const featured = pois
    .filter((poi) => !ownedIds.has(poi.id) && matchesFilter(poi, filter))
    .sort((a, b) => prominence(b, center) - prominence(a, center))
    .slice(0, MAX_PINS);
  const ownedVisible = ownedPois.map((poi) => pois.find((item) => item.id === poi.id) ?? poi);
  return [...featured, ...ownedVisible].map((poi) => ({ poi, status: getPinStatus(poi, properties[poi.id], now) }));
}
