import type { GameSpeed, LatLng, PoiCategory, Skill, SkillId, UpgradeDef, UpgradeId } from '../types/game';

export const SAVE_KEY = 'landlord-empire-save-v2';
export const SAVE_VERSION = 2;

export const DEFAULT_POSITION: LatLng = { lat: 10.7769, lng: 106.7009 };

export const START = {
  cash: 1_200_000_000,
  usd: 500,
  level: 1,
};

const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

export const TIME = {
  /** 01/01/2026 08:00 (giờ game đọc bằng getter UTC). */
  startDate: Date.UTC(2026, 0, 1, 8, 0, 0),
  /** Ở 1x: 1 ngày game = 6 phút thực => 1 ms thực = 240 ms game. */
  gameMsPerRealMs: 240,
  speeds: [0, 1, 2, 4, 6, 8] as GameSpeed[],
  defaultSpeed: 1 as GameSpeed,
  tickMs: 500,
  /** Khoảng trống thực lớn hơn mức này giữa 2 tick được coi là "vắng mặt". */
  offlineThresholdRealSec: 120,
  /** Khi vắng mặt, lịch chạy ở tốc độ 1x và tối đa 12 giờ game. */
  offlineCapGameMs: 12 * HOUR_MS,
  autoSaveMs: 5000,
};

export const ECONOMY = {
  /** BaseRentPerDay = Value × 8% × (1 + FootTrafficBonus). */
  rentRate: 0.08,
  maxTrafficBonus: 0.5,
  maintenanceRate: 0.25,
  bankBuybackRate: 0.8,
  minPurchasePercent: 0.1,
  upgradeValueFactor: 0.5,
  paperworkMinMs: 40 * MINUTE_MS,
  paperworkMaxMs: 240 * MINUTE_MS,
  paperworkFullValue: 15_000_000_000,
  /** 1 USD rút ngắn 24 phút game giấy tờ (= 6 giây thực ở 1x). */
  speedupMsPerUsd: 24 * MINUTE_MS,
  /** Két tối thiểu (VNĐ). */
  minVault: 100_000_000,
};

export const MOVE = {
  freeKm: 2,
  costPerKm: 3_000_000,
  maxCost: 500_000_000,
};

export type CategoryTier = 1 | 2 | 3 | 4;

export interface CategoryConfig {
  label: string;
  tier: CategoryTier;
  minValue: number;
  maxValue: number;
  minTraffic: number;
  maxTraffic: number;
  /** USD cần cho mỗi 1% cổ phần (địa danh nổi tiếng). */
  usdPerPercent: number;
}

export interface TierStyle {
  label: string;
  color: string;
  border: string;
  text: string;
  bg: string;
}

/** Màu phân hạng dùng chung cho ghim bản đồ, thẻ danh sách và danh mục. */
export const TIER_STYLES: Record<CategoryTier, TierStyle> = {
  1: { label: 'Quán nhỏ', color: '#38bdf8', border: 'border-l-sky-400', text: 'text-sky-300', bg: 'bg-sky-400/15' },
  2: { label: 'Kinh doanh vừa', color: '#c084fc', border: 'border-l-purple-400', text: 'text-purple-300', bg: 'bg-purple-400/15' },
  3: { label: 'Tổ chức lớn', color: '#fb923c', border: 'border-l-orange-400', text: 'text-orange-300', bg: 'bg-orange-400/15' },
  4: { label: 'Landmark', color: '#fbbf24', border: 'border-l-amber-400', text: 'text-amber-300', bg: 'bg-amber-400/15' },
};

const TR = 1_000_000;
const TY = 1_000_000_000;

export const CATEGORIES: Record<PoiCategory, CategoryConfig> = {
  cafe: { label: 'Cà phê', tier: 1, minValue: 250 * TR, maxValue: 800 * TR, minTraffic: 80, maxTraffic: 450, usdPerPercent: 0 },
  eatery: { label: 'Quán ăn', tier: 1, minValue: 250 * TR, maxValue: 750 * TR, minTraffic: 100, maxTraffic: 600, usdPerPercent: 0 },
  grocery: { label: 'Tiệm tạp hóa', tier: 1, minValue: 250 * TR, maxValue: 600 * TR, minTraffic: 60, maxTraffic: 350, usdPerPercent: 0 },
  service: { label: 'Cửa hàng & Dịch vụ', tier: 1, minValue: 300 * TR, maxValue: 800 * TR, minTraffic: 40, maxTraffic: 300, usdPerPercent: 0 },
  restaurant: { label: 'Nhà hàng', tier: 2, minValue: 1 * TY, maxValue: 3.5 * TY, minTraffic: 150, maxTraffic: 900, usdPerPercent: 0 },
  minimart: { label: 'Siêu thị mini', tier: 2, minValue: 1.2 * TY, maxValue: 3.5 * TY, minTraffic: 300, maxTraffic: 1500, usdPerPercent: 0 },
  gym: { label: 'Phòng gym', tier: 2, minValue: 1 * TY, maxValue: 3 * TY, minTraffic: 120, maxTraffic: 700, usdPerPercent: 0 },
  hotel: { label: 'Khách sạn', tier: 3, minValue: 5 * TY, maxValue: 15 * TY, minTraffic: 200, maxTraffic: 1200, usdPerPercent: 0 },
  school: { label: 'Trường học', tier: 3, minValue: 5 * TY, maxValue: 12 * TY, minTraffic: 500, maxTraffic: 3000, usdPerPercent: 0 },
  hospital: { label: 'Bệnh viện', tier: 3, minValue: 7 * TY, maxValue: 15 * TY, minTraffic: 800, maxTraffic: 5000, usdPerPercent: 0 },
  mall: { label: 'Trung tâm thương mại', tier: 4, minValue: 30 * TY, maxValue: 100 * TY, minTraffic: 3000, maxTraffic: 30000, usdPerPercent: 0 },
  park: { label: 'Công viên lớn', tier: 4, minValue: 20 * TY, maxValue: 60 * TY, minTraffic: 2000, maxTraffic: 20000, usdPerPercent: 0 },
  landmark: { label: 'Địa danh nổi tiếng', tier: 4, minValue: 25 * TY, maxValue: 100 * TY, minTraffic: 5000, maxTraffic: 40000, usdPerPercent: 1 },
};

export const UPGRADES: UpgradeDef[] = [
  { id: 'wifi', name: 'Wi-Fi tốc độ cao', description: 'Khách ở lại lâu hơn, chi tiêu nhiều hơn.', rentBonus: 0.1, costRate: 0.06 },
  { id: 'security', name: 'Hệ thống an ninh', description: 'Camera & bảo vệ 24/7, giảm rủi ro.', rentBonus: 0.15, costRate: 0.09 },
  { id: 'furniture', name: 'Nội thất sang trọng', description: 'Nâng hạng trải nghiệm, tăng giá thuê.', rentBonus: 0.2, costRate: 0.13 },
  { id: 'ads', name: 'Quảng cáo địa phương', description: 'Biển hiệu & quảng cáo số kéo khách.', rentBonus: 0.25, costRate: 0.17 },
];

export const UPGRADE_MAP: Record<UpgradeId, UpgradeDef> = Object.fromEntries(
  UPGRADES.map((upgrade) => [upgrade.id, upgrade]),
) as Record<UpgradeId, UpgradeDef>;

export const SKILLS: Skill[] = [
  { id: 'landlord', name: 'Chủ đất', description: 'Tăng số bất động sản tối đa được sở hữu.', maxLevel: 10, baseCost: 10, costGrowth: 1.45 },
  { id: 'innovator', name: 'Nhà cải tiến', description: 'Tăng tiền thuê thu được từ mọi bất động sản.', maxLevel: 10, baseCost: 12, costGrowth: 1.5 },
  { id: 'accountant', name: 'Kế toán', description: 'Giảm chi phí bảo trì & thuế hàng ngày.', maxLevel: 10, baseCost: 10, costGrowth: 1.45 },
  { id: 'explorer', name: 'Thám hiểm', description: 'Mở rộng bán kính Radar quét địa điểm.', maxLevel: 10, baseCost: 8, costGrowth: 1.4 },
  { id: 'tycoon', name: 'Tài phiệt', description: 'Tăng sức chứa két tiền thuê & thưởng XP khi giao dịch.', maxLevel: 10, baseCost: 15, costGrowth: 1.5 },
];

export const INITIAL_SKILLS: Record<SkillId, number> = {
  landlord: 1,
  innovator: 1,
  accountant: 1,
  explorer: 1,
  tycoon: 1,
};

/** Hiệu ứng kỹ năng: cấp 1 là mức mặc định, mỗi cấp tiếp theo cộng thêm. */
export const SKILL_EFFECTS = {
  maxProperties: (level: number) => 5 + 3 * (level - 1),
  rentBonus: (level: number) => 0.03 * (level - 1),
  maintenanceReduction: (level: number) => 0.03 * (level - 1),
  radarRadius: (level: number) => 500 + 300 * (level - 1),
  /** Sức chứa két tính theo số ngày lợi nhuận ròng. */
  vaultDays: (level: number) => 2 + 0.5 * (level - 1),
  xpBonus: (level: number) => 0.1 * (level - 1),
};

export const PROGRESSION = {
  xpBase: 100,
  xpExponent: 1.5,
  levelCashReward: 50_000_000,
  levelUsdBase: 15,
  levelUsdPerLevel: 5,
  xpPerMillionSpent: 0.1,
  xpPerMillionCollected: 0.05,
  xpPerSkillLevel: 25,
};

/** Mọi mốc thời gian sàn giao dịch tính bằng phút game (1x: 4 phút game = 1 giây thực). */
export const MARKET = {
  minListings: 5,
  maxListings: 8,
  listingMinMinutes: 360,
  listingMaxMinutes: 1200,
  playerListingMinutes: 480,
  playerBidStep: 0.05,
  aiBidChancePerMinute: 0.055,
  /** Xác suất AI khác trả đè khi AI đang dẫn đầu (phiên của AI / của người chơi). */
  aiCounterChanceAiListing: 0.0125,
  aiCounterChancePlayerListing: 0.045,
  aiBidStepMin: 0.02,
  aiBidStepMax: 0.06,
  antiSnipeMinutes: 40,
  spawnChancePerMinute: 0.005,
  offerMinIntervalMinutes: 160,
  offerMaxIntervalMinutes: 400,
  offerLifetimeMinutes: 360,
  offerMinMultiplier: 1.1,
  offerMaxMultiplier: 1.5,
  maxOffers: 4,
  maxTransactions: 300,
  playerListingStartRatio: 0.85,
};

export const EXCHANGE = {
  startRate: 25_400,
  feeRate: 0.015,
  dailyMinChange: -0.003,
  dailyMaxChange: 0.004,
  historyDays: 7,
  /** Tỉ giá có xu hướng tăng theo CPI^0.6 (VNĐ mất giá một phần theo lạm phát). */
  inflationElasticity: 0.6,
  meanReversion: 0.05,
};

export const MACRO = {
  minInflation: 0.03,
  maxInflation: 0.055,
  startInflation: 0.04,
  cycleDays: 365 * 4,
  inflationNoise: 0.002,
};

export const AI_INVESTORS = [
  'Sao Mai Capital',
  'Quỹ Hoàng Gia Holdings',
  'Ông Lâm Đại Phát',
  'Bà Trần Kim Ngân',
  'Phương Nam Ventures',
  'Golden Lotus REIT',
  'Tập đoàn Thịnh Vượng',
  'Ông Vũ Minh Khang',
  'Mekong Estate Fund',
  'Lucky Dragon Group',
  'Bà Lê Ngọc Châu',
  'Skyline Asia Partners',
];
