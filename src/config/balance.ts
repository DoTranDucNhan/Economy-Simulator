import type { LatLng, PoiCategory, Skill, SkillId, UpgradeDef, UpgradeId } from '../types/game';

export const SAVE_KEY = 'landlord-empire-save-v1';
export const SAVE_VERSION = 1;

export const DEFAULT_POSITION: LatLng = { lat: 10.7769, lng: 106.7009 };

export const START = {
  cash: 50_000,
  gold: 100,
  level: 1,
};

export const TIME = {
  /** 1 giờ thực tế = 1 chu kỳ thu tiền (1 "ngày kinh doanh"). */
  secondsPerCycle: 3600,
  offlineCapHours: 12,
  /** Khoảng trống lớn hơn mức này giữa 2 tick được coi là "vắng mặt". */
  offlineThresholdSec: 60,
  tickMs: 1000,
  autoSaveMs: 5000,
};

export const ECONOMY = {
  rentRate: 0.08,
  maxTrafficBonus: 0.5,
  maintenanceRate: 0.25,
  bankBuybackRate: 0.8,
  minPurchasePercent: 0.1,
  upgradeValueFactor: 0.5,
  paperworkMinSec: 10,
  paperworkMaxSec: 60,
  paperworkFullValue: 500_000,
  speedupSecondsPerGold: 6,
  minVault: 5_000,
};

export const MOVE = {
  freeKm: 2,
  costPerKm: 120,
  maxCost: 20_000,
};

export type CategoryTier = 1 | 2 | 3 | 4;

export interface CategoryConfig {
  label: string;
  tier: CategoryTier;
  minValue: number;
  maxValue: number;
  minTraffic: number;
  maxTraffic: number;
  color: string;
  /** Xu vàng cần cho mỗi 1% cổ phần (địa điểm nổi tiếng). */
  goldPerPercent: number;
}

export const TIER_LABELS: Record<CategoryTier, string> = {
  1: 'Quán nhỏ',
  2: 'Kinh doanh vừa',
  3: 'Tổ chức lớn',
  4: 'Biểu tượng',
};

export const CATEGORIES: Record<PoiCategory, CategoryConfig> = {
  cafe: { label: 'Cà phê', tier: 1, minValue: 10_000, maxValue: 35_000, minTraffic: 80, maxTraffic: 450, color: '#a16207', goldPerPercent: 0 },
  eatery: { label: 'Quán ăn', tier: 1, minValue: 10_000, maxValue: 35_000, minTraffic: 100, maxTraffic: 600, color: '#ea580c', goldPerPercent: 0 },
  grocery: { label: 'Tiệm tạp hóa', tier: 1, minValue: 10_000, maxValue: 30_000, minTraffic: 60, maxTraffic: 350, color: '#65a30d', goldPerPercent: 0 },
  service: { label: 'Cửa hàng & Dịch vụ', tier: 1, minValue: 12_000, maxValue: 35_000, minTraffic: 40, maxTraffic: 300, color: '#0891b2', goldPerPercent: 0 },
  restaurant: { label: 'Nhà hàng', tier: 2, minValue: 40_000, maxValue: 120_000, minTraffic: 150, maxTraffic: 900, color: '#dc2626', goldPerPercent: 0 },
  minimart: { label: 'Siêu thị mini', tier: 2, minValue: 40_000, maxValue: 120_000, minTraffic: 300, maxTraffic: 1500, color: '#16a34a', goldPerPercent: 0 },
  gym: { label: 'Phòng gym', tier: 2, minValue: 40_000, maxValue: 110_000, minTraffic: 120, maxTraffic: 700, color: '#7c3aed', goldPerPercent: 0 },
  hotel: { label: 'Khách sạn', tier: 3, minValue: 150_000, maxValue: 500_000, minTraffic: 200, maxTraffic: 1200, color: '#2563eb', goldPerPercent: 0 },
  school: { label: 'Trường học', tier: 3, minValue: 150_000, maxValue: 450_000, minTraffic: 500, maxTraffic: 3000, color: '#0d9488', goldPerPercent: 0 },
  hospital: { label: 'Bệnh viện', tier: 3, minValue: 200_000, maxValue: 500_000, minTraffic: 800, maxTraffic: 5000, color: '#e11d48', goldPerPercent: 0 },
  mall: { label: 'Trung tâm thương mại', tier: 4, minValue: 600_000, maxValue: 2_500_000, minTraffic: 3000, maxTraffic: 30000, color: '#db2777', goldPerPercent: 0 },
  park: { label: 'Công viên lớn', tier: 4, minValue: 600_000, maxValue: 1_800_000, minTraffic: 2000, maxTraffic: 20000, color: '#15803d', goldPerPercent: 0 },
  landmark: { label: 'Địa danh nổi tiếng', tier: 4, minValue: 800_000, maxValue: 2_500_000, minTraffic: 5000, maxTraffic: 40000, color: '#9333ea', goldPerPercent: 1 },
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
  { id: 'tycoon', name: 'Tài phiệt', description: 'Tăng sức chứa két tiền mặt & thưởng XP giao dịch.', maxLevel: 10, baseCost: 15, costGrowth: 1.5 },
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
  vaultHours: (level: number) => 2 + 0.5 * (level - 1),
  xpBonus: (level: number) => 0.1 * (level - 1),
};

export const PROGRESSION = {
  xpBase: 100,
  xpExponent: 1.5,
  levelCashReward: 5_000,
  levelGoldBase: 15,
  levelGoldPerLevel: 5,
  xpPerDollarSpent: 1 / 400,
  xpPerDollarCollected: 1 / 800,
  xpPerSkillLevel: 25,
};

export const MARKET = {
  minListings: 5,
  maxListings: 8,
  listingMinSec: 90,
  listingMaxSec: 300,
  playerListingSec: 120,
  playerBidStep: 0.05,
  aiBidChancePerSec: 0.22,
  /** Xác suất AI khác trả đè khi AI đang dẫn đầu (phiên của AI / của người chơi). */
  aiCounterChanceAiListing: 0.05,
  aiCounterChancePlayerListing: 0.18,
  playerListingStartRatio: 0.85,
  aiBidStepMin: 0.02,
  aiBidStepMax: 0.06,
  antiSnipeSec: 10,
  offerMinIntervalSec: 40,
  offerMaxIntervalSec: 100,
  offerLifetimeSec: 90,
  offerMinMultiplier: 1.1,
  offerMaxMultiplier: 1.5,
  maxOffers: 4,
  maxTransactions: 300,
};

export const AI_INVESTORS = [
  'Sao Mai Capital',
  'Quỹ Hoàng Gia Holdings',
  'Mr. Lâm Đại Phát',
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
