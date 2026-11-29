import { DEFAULT_POSITION } from '../config/balance';
import { REGION_NAME, SEARCH_VIEWBOX } from '../config/region';
import { appraisePoi, distanceMeters } from '../engine/economy';
import type { LatLng, MapStyle, PoiCategory, PoiProvider, PoiSource, PropertyPOI } from '../types/game';
import { isInServiceArea } from '../utils/geo';
import { hashString, pick, randomBetween, seededRng } from '../utils/random';

/* ------------------------------- Cấu hình -------------------------------- */

const GOOGLE_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();

export const mapConfig = {
  /** Có key thì lấy POI từ Google Places, không thì từ OpenStreetMap (Overpass). */
  poiProvider: (GOOGLE_KEY ? 'google' : 'osm') as PoiProvider,
  googleApiKey: GOOGLE_KEY,
  defaultCenter: DEFAULT_POSITION,
  tileSubdomains: '0123',
  tileAttribution: 'Bản đồ &copy; Google',
};

/**
 * Ảnh tile Google Maps tải trực tiếp (không cần API key).
 * Lưu ý: đây không phải API chính thức – chỉ phù hợp demo/dự án cá nhân, Google có thể chặn bất cứ lúc nào.
 * lyrs=m: bản đồ đường phố · lyrs=y: vệ tinh kèm nhãn đường.
 */
export const MAP_TILES: Record<MapStyle, { label: string; url: string }> = {
  roadmap: { label: 'Bản đồ', url: 'https://mt{s}.google.com/vt/lyrs=m&hl=vi&gl=VN&x={x}&y={y}&z={z}' },
  satellite: { label: 'Vệ tinh', url: 'https://mt{s}.google.com/vt/lyrs=y&hl=vi&gl=VN&x={x}&y={y}&z={z}' },
};

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

const REQUEST_TIMEOUT_MS = 9000;
const MIN_REAL_POIS = 8;
const SAMPLE_COUNT = 24;
const MAX_POIS = 140;

export interface PoiResult {
  pois: PropertyPOI[];
  source: PoiSource | 'mixed';
  note: string;
}

/* ---------------------------- Google Places API ---------------------------- */

let placesLibrary: google.maps.PlacesLibrary | null = null;
let geocodingLibrary: google.maps.GeocodingLibrary | null = null;

export function registerGoogleLibraries(places: google.maps.PlacesLibrary | null, geocoding: google.maps.GeocodingLibrary | null) {
  placesLibrary = places;
  geocodingLibrary = geocoding;
}

export const isGoogleReady = () => placesLibrary !== null;

const GOOGLE_TYPE_GROUPS: string[][] = [
  ['cafe', 'coffee_shop', 'bakery', 'restaurant', 'meal_takeaway', 'bar'],
  ['supermarket', 'convenience_store', 'grocery_store', 'shopping_mall', 'gym', 'pharmacy', 'beauty_salon', 'store'],
  ['hotel', 'lodging', 'school', 'university', 'hospital', 'park', 'tourist_attraction', 'museum'],
];

const GOOGLE_CATEGORY_RULES: [string[], PoiCategory][] = [
  [['shopping_mall', 'department_store'], 'mall'],
  [['tourist_attraction', 'museum', 'historical_landmark', 'stadium', 'church', 'hindu_temple', 'place_of_worship'], 'landmark'],
  [['park', 'national_park', 'amusement_park', 'zoo'], 'park'],
  [['hospital'], 'hospital'],
  [['school', 'university', 'primary_school', 'secondary_school'], 'school'],
  [['hotel', 'lodging', 'resort_hotel', 'motel'], 'hotel'],
  [['gym', 'fitness_center', 'sports_club'], 'gym'],
  [['supermarket'], 'minimart'],
  [['restaurant'], 'restaurant'],
  [['cafe', 'coffee_shop'], 'cafe'],
  [['bakery', 'meal_takeaway', 'bar', 'fast_food_restaurant'], 'eatery'],
  [['convenience_store', 'grocery_store'], 'grocery'],
];

function categorizeGoogle(types: string[]): PoiCategory {
  const match = GOOGLE_CATEGORY_RULES.find(([keys]) => keys.some((key) => types.includes(key)));
  return match ? match[1] : 'service';
}

async function fetchGooglePois(center: LatLng, radius: number): Promise<PropertyPOI[]> {
  if (!placesLibrary) throw new Error('Google Places chưa sẵn sàng');
  const { Place, SearchNearbyRankPreference } = placesLibrary;
  const searches = GOOGLE_TYPE_GROUPS.map((includedTypes) =>
    Place.searchNearby({
      fields: ['id', 'displayName', 'location', 'types', 'formattedAddress', 'userRatingCount'],
      locationRestriction: { center, radius: Math.min(radius, 50_000) },
      includedTypes,
      maxResultCount: 20,
      rankPreference: SearchNearbyRankPreference.POPULARITY,
    }).then((response) => response.places),
  );
  const settled = await Promise.allSettled(searches);
  const places = settled.flatMap((result) => (result.status === 'fulfilled' ? result.value : []));
  if (places.length === 0 && settled.every((result) => result.status === 'rejected')) {
    throw new Error('Google Places không phản hồi');
  }
  const unique = new Map<string, PropertyPOI>();
  for (const place of places) {
    if (!place.location || !place.displayName || unique.has(place.id)) continue;
    const category = categorizeGoogle(place.types ?? []);
    const ratings = place.userRatingCount ?? 0;
    const popularity = ratings > 0 ? Math.min(1, Math.log10(ratings + 1) / 4) : undefined;
    const id = `g-${place.id}`;
    unique.set(place.id, {
      id,
      name: place.displayName,
      category,
      address: place.formattedAddress ?? '',
      source: 'google',
      lat: place.location.lat(),
      lng: place.location.lng(),
      ...appraisePoi(id, category, popularity),
    });
  }
  return [...unique.values()];
}

/* ------------------------- OpenStreetMap / Overpass ------------------------- */

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

function categorizeOsm(tags: Record<string, string>): PoiCategory | null {
  const { amenity, shop, tourism, leisure, historic } = tags;
  if (shop === 'mall' || shop === 'department_store' || amenity === 'marketplace' || amenity === 'cinema') return 'mall';
  if (historic || tourism === 'attraction' || tourism === 'museum' || tourism === 'viewpoint' || leisure === 'stadium') {
    return 'landmark';
  }
  if (leisure === 'park') return 'park';
  if (amenity === 'hospital') return 'hospital';
  if (amenity === 'school' || amenity === 'university' || amenity === 'college' || amenity === 'kindergarten') return 'school';
  if (tourism && ['hotel', 'hostel', 'guest_house', 'motel'].includes(tourism)) return 'hotel';
  if (leisure === 'fitness_centre' || leisure === 'sports_centre') return 'gym';
  if (shop === 'supermarket') return 'minimart';
  if (amenity === 'restaurant') return 'restaurant';
  if (amenity === 'cafe' || amenity === 'ice_cream') return 'cafe';
  if (amenity && ['fast_food', 'food_court', 'bar', 'pub'].includes(amenity)) return 'eatery';
  if (shop && ['convenience', 'greengrocer', 'bakery', 'kiosk', 'beverages'].includes(shop)) return 'grocery';
  if (shop || amenity) return 'service';
  return null;
}

function buildOverpassQuery(center: LatLng, radius: number): string {
  const around = `(around:${Math.round(radius)},${center.lat.toFixed(6)},${center.lng.toFixed(6)})`;
  return `[out:json][timeout:15];
(
  nwr${around}["amenity"~"^(cafe|restaurant|fast_food|food_court|bar|pub|ice_cream|school|university|college|kindergarten|hospital|clinic|pharmacy|bank|cinema|marketplace)$"]["name"];
  nwr${around}["shop"]["name"];
  nwr${around}["tourism"~"^(hotel|hostel|guest_house|motel|attraction|museum|viewpoint)$"]["name"];
  nwr${around}["leisure"~"^(park|fitness_centre|sports_centre|stadium)$"]["name"];
  nwr${around}["historic"]["name"];
);
out center ${MAX_POIS * 2};`;
}

async function postWithTimeout(url: string, body: string): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, {
      method: 'POST',
      body: `data=${encodeURIComponent(body)}`,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchOverpassPois(center: LatLng, radius: number): Promise<PropertyPOI[]> {
  const query = buildOverpassQuery(center, radius);
  let lastError: unknown = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await postWithTimeout(endpoint, query);
      if (!response.ok) throw new Error(`Overpass HTTP ${response.status}`);
      const data = (await response.json()) as { elements?: OverpassElement[] };
      return parseOverpass(data.elements ?? []);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError ?? new Error('Overpass không phản hồi');
}

function parseOverpass(elements: OverpassElement[]): PropertyPOI[] {
  const pois: PropertyPOI[] = [];
  for (const element of elements) {
    const tags = element.tags ?? {};
    const lat = element.lat ?? element.center?.lat;
    const lng = element.lon ?? element.center?.lon;
    const name = tags['name:vi'] ?? tags.name;
    const category = categorizeOsm(tags);
    if (lat === undefined || lng === undefined || !name || !category) continue;
    const id = `osm-${element.type}-${element.id}`;
    const address = [tags['addr:housenumber'], tags['addr:street'], tags['addr:district'] ?? tags['addr:city']]
      .filter(Boolean)
      .join(', ');
    pois.push({ id, name, category, address, source: 'osm', lat, lng, ...appraisePoi(id, category) });
  }
  return pois;
}

/* -------------------------------- POI mẫu -------------------------------- */

const SAMPLE_NAMES: Record<PoiCategory, string[]> = {
  cafe: ['Cà phê Phố Cũ', 'Cà phê Sương Mai', 'Moka Corner', 'Cà phê Muối Góc Phố', 'The Bean Lab', 'Cà phê Vợt Ông Bảy'],
  eatery: ['Cơm Tấm Sài Gòn Xưa', 'Bánh Mì Hai Lúa', 'Phở Gia Truyền 24', 'Bún Bò Cô Ba', 'Hủ Tiếu Nam Vang 79'],
  grocery: ['Tạp hóa Bà Tư', 'Tiệm Tạp hóa Minh Châu', 'Cửa hàng Tiện lợi 24h', 'Tạp hóa Phú Quý'],
  service: ['Nhà thuốc An Khang Phát', 'Tiệm Tóc Sành Điệu', 'Spa Hoa Sen', 'Tiệm Giặt Sấy Nhanh', 'Shop Thời trang Mộc'],
  restaurant: ['Nhà hàng Hải Sản Biển Đông', 'Nhà hàng Ngon Phố', 'Lẩu Nấm Thiên Nhiên', 'BBQ Garden Sài Gòn'],
  minimart: ['Siêu thị mini Xanh', 'Mart Gia Đình', 'Siêu thị Tiện Ích Phúc An', 'FreshMart Express'],
  gym: ['Iron Fitness Club', 'Yoga & Gym Năng Lượng', 'Phòng tập Thể Hình Victory'],
  hotel: ['Khách sạn Hoàng Hôn', 'Saigon Riverside Hotel', 'Khách sạn Ánh Dương', 'Boutique Hotel Lotus'],
  school: ['Trường THPT Lê Quý Đôn (mẫu)', 'Trường Quốc tế Ánh Sao', 'Trường Tiểu học Hòa Bình'],
  hospital: ['Bệnh viện Đa khoa An Tâm', 'Bệnh viện Quốc tế Bình Minh', 'Phòng khám Đa khoa Sức Khỏe Vàng'],
  mall: ['Trung tâm Thương mại Ngân Hà', 'Galaxy Square Mall', 'Chợ Trung Tâm Thành Phố'],
  park: ['Công viên Bờ Sông', 'Công viên Hoa Phượng', 'Công viên Thanh Niên'],
  landmark: ['Nhà hát Thành phố (mẫu)', 'Tháp Đồng Hồ Trung Tâm', 'Bảo tàng Lịch sử Đô thị'],
};

const SAMPLE_WEIGHTS: [PoiCategory, number][] = [
  ['cafe', 5],
  ['eatery', 5],
  ['grocery', 3],
  ['service', 3],
  ['restaurant', 3],
  ['minimart', 2],
  ['gym', 1.5],
  ['hotel', 1.5],
  ['school', 1],
  ['hospital', 0.7],
  ['mall', 0.6],
  ['park', 0.6],
  ['landmark', 0.5],
];

const SAMPLE_STREETS = ['Nguyễn Huệ', 'Lê Lợi', 'Hai Bà Trưng', 'Đồng Khởi', 'Pasteur', 'Lý Tự Trọng', 'Trần Hưng Đạo', 'Nam Kỳ Khởi Nghĩa'];

function weightedCategory(roll: number): PoiCategory {
  const total = SAMPLE_WEIGHTS.reduce((sum, [, weight]) => sum + weight, 0);
  let cursor = roll * total;
  for (const [category, weight] of SAMPLE_WEIGHTS) {
    cursor -= weight;
    if (cursor <= 0) return category;
  }
  return 'cafe';
}

/** Sinh bộ POI mẫu ổn định quanh tọa độ để game không bao giờ trống. */
export function generateSamplePois(center: LatLng, radius: number, count = SAMPLE_COUNT): PropertyPOI[] {
  const cellKey = `${center.lat.toFixed(3)}:${center.lng.toFixed(3)}`;
  const rng = seededRng(hashString(cellKey));
  const metersPerDegLat = 111_320;
  const metersPerDegLng = metersPerDegLat * Math.cos((center.lat * Math.PI) / 180);
  const usedNames = new Set<string>();
  const pois: PropertyPOI[] = [];
  for (let attempt = 0; attempt < count * 4 && pois.length < count; attempt += 1) {
    const category = weightedCategory(rng());
    const angle = rng() * Math.PI * 2;
    const distance = Math.sqrt(rng()) * radius * 0.95;
    const street = pick(rng, SAMPLE_STREETS);
    const baseName = pick(rng, SAMPLE_NAMES[category]);
    const houseNumber = Math.round(randomBetween(rng, 1, 250));
    const position = {
      lat: center.lat + (Math.sin(angle) * distance) / metersPerDegLat,
      lng: center.lng + (Math.cos(angle) * distance) / metersPerDegLng,
    };
    if (!isInServiceArea(position)) continue;
    const id = `sample-${cellKey}-${attempt}`;
    const name = usedNames.has(baseName) ? `${baseName} – ${street}` : baseName;
    usedNames.add(name);
    pois.push({
      id,
      name,
      category,
      address: `${houseNumber} ${street}`,
      source: 'sample',
      ...position,
      ...appraisePoi(id, category),
    });
  }
  return pois;
}

/* --------------------------------- Public --------------------------------- */

function withinRadius(pois: PropertyPOI[], center: LatLng, radius: number): PropertyPOI[] {
  return pois
    .map((poi) => ({ poi, distance: distanceMeters(center, poi) }))
    .filter((item) => item.distance <= radius && isInServiceArea(item.poi))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, MAX_POIS)
    .map((item) => item.poi);
}

export async function fetchNearbyPois(center: LatLng, radius: number): Promise<PoiResult> {
  const realSource: PoiSource = isGoogleReady() ? 'google' : 'osm';
  try {
    const raw = realSource === 'google' ? await fetchGooglePois(center, radius) : await fetchOverpassPois(center, radius);
    const real = withinRadius(raw, center, radius);
    if (real.length >= MIN_REAL_POIS) {
      return { pois: real, source: realSource, note: `${real.length} địa điểm thật từ ${realSource === 'google' ? 'Google Places' : 'OpenStreetMap'}` };
    }
    const samples = generateSamplePois(center, radius, SAMPLE_COUNT - real.length);
    return {
      pois: [...real, ...samples],
      source: 'mixed',
      note: `${real.length} địa điểm thật + ${samples.length} địa điểm mẫu (khu vực ít dữ liệu)`,
    };
  } catch {
    return {
      pois: generateSamplePois(center, radius),
      source: 'sample',
      note: 'Không tải được dữ liệu bản đồ – đang dùng địa điểm mẫu',
    };
  }
}

export interface GeocodeResult extends LatLng {
  label: string;
}

/** Tìm địa chỉ, chỉ trả về kết quả nằm trong TP.HCM. */
export async function geocodeAddress(query: string): Promise<GeocodeResult | null> {
  const text = query.trim();
  if (!text) return null;
  const { south, west, north, east } = SEARCH_VIEWBOX;
  if (geocodingLibrary) {
    const geocoder = new geocodingLibrary.Geocoder();
    const { results } = await geocoder.geocode({
      address: `${text}, ${REGION_NAME}`,
      bounds: { south, west, north, east },
      componentRestrictions: { country: 'VN' },
    });
    const found = results
      .map((item) => ({ lat: item.geometry.location.lat(), lng: item.geometry.location.lng(), label: item.formatted_address }))
      .find(isInServiceArea);
    return found ?? null;
  }
  const params = new URLSearchParams({
    format: 'json',
    limit: '5',
    'accept-language': 'vi',
    countrycodes: 'vn',
    bounded: '1',
    viewbox: `${west},${north},${east},${south}`,
    q: text,
  });
  const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, { headers: { Accept: 'application/json' } });
  if (!response.ok) return null;
  const data = (await response.json()) as { lat: string; lon: string; display_name: string }[];
  const found = data
    .map((item) => ({ lat: Number(item.lat), lng: Number(item.lon), label: item.display_name }))
    .find(isInServiceArea);
  return found ?? null;
}

export function getBrowserPosition(): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('Trình duyệt không hỗ trợ GPS'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
      (error) => reject(new Error(error.message || 'Không lấy được vị trí')),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  });
}

/** Đổi bán kính (mét) sang pixel ở mức zoom hiện tại (Web Mercator, tile 256px). */
export function metersToPixels(meters: number, lat: number, zoom: number): number {
  const metersPerPixel = (40_075_016.686 * Math.cos((lat * Math.PI) / 180)) / Math.pow(2, zoom + 8);
  return meters / metersPerPixel;
}

/** Khoảng đệm khi căn khung Radar, tránh bị danh sách địa điểm che (dưới trên mobile, trái trên desktop). */
export function radarViewPadding(): { top: number; right: number; bottom: number; left: number } {
  const desktop = window.innerWidth >= 1024;
  return desktop ? { top: 110, right: 70, bottom: 40, left: 420 } : { top: 110, right: 60, bottom: 250, left: 16 };
}
