import type { LatLng } from '../types/game';

/**
 * Vùng chơi: TP.HCM mới (sau sáp nhập 1/7/2025) = TP.HCM cũ + Bình Dương + Bà Rịa – Vũng Tàu.
 * Ranh giới được vẽ gần đúng bằng đa giác đơn giản (sai số vài km ở vùng giáp ranh),
 * đủ để giới hạn gameplay chứ không phải dữ liệu hành chính chính xác.
 */
export const REGION_NAME = 'TP. Hồ Chí Minh';

/** Đất liền: TP.HCM cũ, Bình Dương (phía bắc), Bà Rịa – Vũng Tàu (phía đông nam). */
const MAINLAND: LatLng[] = [
  { lat: 11.5, lng: 106.35 },
  { lat: 11.5, lng: 106.8 },
  { lat: 11.25, lng: 106.97 },
  { lat: 11.05, lng: 106.9 },
  { lat: 10.97, lng: 106.8 },
  { lat: 10.89, lng: 106.82 },
  { lat: 10.8, lng: 106.87 },
  { lat: 10.72, lng: 106.8 },
  { lat: 10.66, lng: 106.78 },
  { lat: 10.6, lng: 106.95 },
  { lat: 10.5, lng: 107.0 },
  { lat: 10.66, lng: 107.03 },
  { lat: 10.72, lng: 107.1 },
  { lat: 10.75, lng: 107.3 },
  { lat: 10.8, lng: 107.58 },
  { lat: 10.48, lng: 107.6 },
  { lat: 10.38, lng: 107.25 },
  { lat: 10.3, lng: 107.07 },
  { lat: 10.37, lng: 106.95 },
  { lat: 10.36, lng: 106.78 },
  { lat: 10.55, lng: 106.7 },
  { lat: 10.65, lng: 106.55 },
  { lat: 10.85, lng: 106.38 },
  { lat: 11.15, lng: 106.35 },
];

/** Đặc khu Côn Đảo. */
const CON_DAO: LatLng[] = [
  { lat: 8.8, lng: 106.5 },
  { lat: 8.8, lng: 106.72 },
  { lat: 8.55, lng: 106.72 },
  { lat: 8.55, lng: 106.5 },
];

export const REGION_POLYGONS: LatLng[][] = [MAINLAND, CON_DAO];

/** Khung bản đồ tối đa (có lề) để người chơi không kéo ra ngoài vùng chơi. */
export const REGION_BOUNDS = {
  south: 8.4,
  west: 106.1,
  north: 11.7,
  east: 107.8,
};

/** Khung tìm kiếm địa chỉ (bỏ phần biển Côn Đảo để kết quả gọn). */
export const SEARCH_VIEWBOX = { south: 8.5, west: 106.3, north: 11.55, east: 107.65 };

export const REGION_MIN_ZOOM = 9;
