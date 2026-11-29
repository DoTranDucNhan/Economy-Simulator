import {
  AI_INVESTORS,
  CATEGORIES,
  DAY_MS,
  ECONOMY,
  MARKET,
  MOVE,
  PROGRESSION,
  SKILL_EFFECTS,
  TIME,
  UPGRADE_MAP,
} from '../config/balance';
import { LAND_BOOM } from '../config/expansionData';
import type {
  BuyOffer,
  CashFlow,
  GameState,
  LatLng,
  MarketListing,
  OwnedProperty,
  PoiCategory,
  PropertyPOI,
  Rng,
  Skill,
  SkillId,
  UpgradeId,
} from '../types/game';
import type { MarketContext } from '../types/expansion';
import { clamp, roundTo } from '../utils/format';
import { hashString, pick, randomBetween, randomInt, seededRng, uid } from '../utils/random';

type Skills = Record<SkillId, number>;

const MINUTE_MS = 60_000;
const PRICE_STEP = 100_000;

export const ZERO_FLOW: CashFlow = { rent: 0, maintenance: 0, net: 0 };

const addFlows = (a: CashFlow, b: CashFlow): CashFlow => ({
  rent: a.rent + b.rent,
  maintenance: a.maintenance + b.maintenance,
  net: a.net + b.net,
});

const scaleFlow = (flow: CashFlow, factor: number): CashFlow => ({
  rent: flow.rent * factor,
  maintenance: flow.maintenance * factor,
  net: flow.net * factor,
});

/* ---------------------------- Định giá địa điểm ---------------------------- */

/**
 * Định giá ổn định (deterministic) cho một POI dựa trên id và loại hình, ở CPI = 1.
 * `popularity` (0..1) lấy từ dữ liệu thật như lượt đánh giá Google nếu có.
 */
export function appraisePoi(
  id: string,
  category: PoiCategory,
  popularity?: number,
): Pick<PropertyPOI, 'baseValue' | 'footTraffic' | 'aiOwnedPercent'> {
  const config = CATEGORIES[category];
  const rng = seededRng(hashString(id));
  const quality = popularity ?? Math.pow(rng(), 1.4);
  const score = clamp(quality * 0.7 + rng() * 0.3, 0, 1);
  const trafficScore = clamp(score * 0.6 + rng() * 0.4, 0, 1);
  return {
    baseValue: roundTo(config.minValue + (config.maxValue - config.minValue) * score, 1_000_000),
    footTraffic: Math.round(config.minTraffic + (config.maxTraffic - config.minTraffic) * trafficScore),
    aiOwnedPercent: rng() < 0.45 ? 0 : Math.round(randomBetween(rng, 5, 55)),
  };
}

export const tierOf = (poi: PropertyPOI) => CATEGORIES[poi.category].tier;

export function trafficBonus(poi: PropertyPOI): number {
  const { minTraffic, maxTraffic } = CATEGORIES[poi.category];
  const ratio = clamp((poi.footTraffic - minTraffic) / (maxTraffic - minTraffic), 0, 1);
  return ECONOMY.maxTrafficBonus * ratio;
}

/** Ngữ cảnh chỉ có lạm phát, không buff (dùng cho test/giá trị gốc). */
export const plainContext = (cpi: number): MarketContext => ({ cpi, rentBonus: 0, maintenanceCut: 0, boomTier: null });

const boomFactor = (poi: PropertyPOI, ctx: MarketContext) => (ctx.boomTier === tierOf(poi) ? LAND_BOOM.multiplier : 1);

/** Giá trị thị trường 100% hiện tại = giá gốc × CPI × (sốt đất +15% nếu đúng hạng). */
export const marketValue = (poi: PropertyPOI, ctx: MarketContext) => poi.baseValue * ctx.cpi * boomFactor(poi, ctx);

/** BaseRentPerDay = Value × 0.08 × (1 + FootTrafficBonus), tăng theo CPI & sốt đất. */
export const baseRentPerDay = (poi: PropertyPOI, ctx: MarketContext) =>
  marketValue(poi, ctx) * ECONOMY.rentRate * (1 + trafficBonus(poi));

export const upgradeRentBonus = (upgrades: UpgradeId[]) =>
  upgrades.reduce((sum, id) => sum + UPGRADE_MAP[id].rentBonus, 0);

export const propertyValue = (poi: PropertyPOI, upgrades: UpgradeId[], ctx: MarketContext) =>
  marketValue(poi, ctx) * (1 + upgradeRentBonus(upgrades) * ECONOMY.upgradeValueFactor);

export const holdingValue = (owned: OwnedProperty, ctx: MarketContext) =>
  (propertyValue(owned.poi, owned.upgrades, ctx) * owned.ownership) / 100;

export const sharePrice = (poi: PropertyPOI, percent: number, ctx: MarketContext) => (marketValue(poi, ctx) * percent) / 100;

export const usdFee = (poi: PropertyPOI, percent: number) => Math.ceil(CATEGORIES[poi.category].usdPerPercent * percent);

export const availablePercent = (poi: PropertyPOI, playerOwnership: number) =>
  Math.max(0, Math.round((100 - poi.aiOwnedPercent - playerOwnership) * 10) / 10);

export const upgradeCost = (owned: OwnedProperty, upgradeId: UpgradeId, ctx: MarketContext) =>
  Math.round((marketValue(owned.poi, ctx) * UPGRADE_MAP[upgradeId].costRate * owned.ownership) / 100);

export const bankBuybackPrice = (owned: OwnedProperty, percent: number, ctx: MarketContext) =>
  Math.round((propertyValue(owned.poi, owned.upgrades, ctx) * percent * ECONOMY.bankBuybackRate) / 100);

/* ------------------------------- Dòng tiền -------------------------------- */

/**
 * NetProfit/ngày = BaseRent × Own% × (1 + UpgradeBonus + InnovatorBonus + ContextBonus) − Maintenance × Own%
 * Maintenance = BaseRent × 0.25 × (1 − AccountantBonus) × (1 − ContextCut)
 * ContextBonus/ContextCut đến từ Visa, sức ảnh hưởng, khoá học, CFO... (xem expansionEngine.marketContext).
 */
export function projectedCashFlow(
  poi: PropertyPOI,
  ownership: number,
  upgrades: UpgradeId[],
  skills: Skills,
  ctx: MarketContext,
): CashFlow {
  const share = ownership / 100;
  const baseRent = baseRentPerDay(poi, ctx);
  const rentMultiplier = 1 + upgradeRentBonus(upgrades) + SKILL_EFFECTS.rentBonus(skills.innovator) + ctx.rentBonus;
  const maintenanceRate =
    ECONOMY.maintenanceRate * (1 - SKILL_EFFECTS.maintenanceReduction(skills.accountant)) * (1 - ctx.maintenanceCut);
  const rent = baseRent * share * rentMultiplier;
  const maintenance = baseRent * maintenanceRate * share;
  return { rent, maintenance, net: rent - maintenance };
}

export const isPaperworkPending = (owned: OwnedProperty, now: number) => now < owned.paperworkEndsAt;

export function propertyCashFlow(owned: OwnedProperty, skills: Skills, now: number, ctx: MarketContext): CashFlow {
  if (isPaperworkPending(owned, now)) return ZERO_FLOW;
  return projectedCashFlow(owned.poi, owned.ownership, owned.upgrades, skills, ctx);
}

export function portfolioCashFlow(
  properties: Record<string, OwnedProperty>,
  skills: Skills,
  now: number,
  ctx: MarketContext,
): CashFlow {
  return Object.values(properties).reduce(
    (total, owned) => addFlows(total, propertyCashFlow(owned, skills, now, ctx)),
    ZERO_FLOW,
  );
}

/** Dòng tiền tích luỹ giữa 2 mốc giờ game, tôn trọng thời điểm hoàn tất giấy tờ. */
export function accruedCashFlow(
  properties: Record<string, OwnedProperty>,
  skills: Skills,
  from: number,
  to: number,
  ctx: MarketContext,
): CashFlow {
  return Object.values(properties).reduce((total, owned) => {
    const activeMs = Math.max(0, to - Math.max(from, owned.paperworkEndsAt));
    if (activeMs === 0) return total;
    const perDay = projectedCashFlow(owned.poi, owned.ownership, owned.upgrades, skills, ctx);
    return addFlows(total, scaleFlow(perDay, activeMs / DAY_MS));
  }, ZERO_FLOW);
}

/** Số ngày game để hoàn vốn. */
export const roiDays = (cost: number, netPerDay: number) =>
  netPerDay > 0 ? cost / netPerDay : Number.POSITIVE_INFINITY;

export const vaultCapacity = (netPerDay: number, tycoonLevel: number) =>
  Math.max(ECONOMY.minVault, netPerDay * SKILL_EFFECTS.vaultDays(tycoonLevel));

/* --------------------------- Thời gian & di chuyển --------------------------- */

/** Đổi khoảng thời gian game (ms) sang giây thực ở tốc độ đang chạy (pause tính như 1x). */
export const realSecondsFor = (gameMs: number, speed: number) =>
  gameMs / TIME.gameMsPerRealMs / Math.max(1, speed) / 1000;

/** Thời gian làm giấy tờ (ms game): 40 - 240 phút game tuỳ giá trị (10 - 60 giây thực ở 1x). */
export function paperworkMs(cost: number, cpi: number): number {
  const ratio = clamp(cost / (ECONOMY.paperworkFullValue * cpi), 0, 1);
  return Math.round(ECONOMY.paperworkMinMs + (ECONOMY.paperworkMaxMs - ECONOMY.paperworkMinMs) * Math.sqrt(ratio));
}

export const speedupUsdCost = (remainingMs: number) => Math.max(1, Math.ceil(remainingMs / ECONOMY.speedupMsPerUsd));

export function distanceMeters(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function moveCost(meters: number): number {
  const km = meters / 1000;
  if (km <= MOVE.freeKm) return 0;
  return Math.min(MOVE.maxCost, roundTo((km - MOVE.freeKm) * MOVE.costPerKm, 1000));
}

/* ------------------------------- Tiến trình ------------------------------- */

export const xpForLevel = (level: number) => Math.round(PROGRESSION.xpBase * Math.pow(level, PROGRESSION.xpExponent));

export const levelReward = (level: number) => ({
  cash: PROGRESSION.levelCashReward * level,
  usd: PROGRESSION.levelUsdBase + PROGRESSION.levelUsdPerLevel * level,
});

export const skillCost = (skill: Skill, level: number) => Math.round(skill.baseCost * Math.pow(skill.costGrowth, level - 1));

export function portfolioValue(properties: Record<string, OwnedProperty>, ctx: MarketContext): number {
  return Object.values(properties).reduce((sum, owned) => sum + holdingValue(owned, ctx), 0);
}

/** Giá trị tài sản tài chính (VNĐ): tiền gửi, cổ phiếu trừ đi dư nợ vay. */
export function financialAssets(state: GameState): { deposits: number; stocks: number; loans: number } {
  const { bank, stocks } = state.expansion;
  const rate = state.macro.usdRate;
  const deposits = bank.deposits.reduce((sum, item) => sum + (item.currency === 'usd' ? item.principal * rate : item.principal), 0);
  const stockValue = Object.entries(stocks.holdings).reduce(
    (sum, [id, holding]) => sum + (holding?.shares ?? 0) * stocks.quotes[id as keyof typeof stocks.quotes].price,
    0,
  );
  const loans = bank.loans.reduce((sum, loan) => sum + loan.balance, 0);
  return { deposits, stocks: stockValue, loans };
}

/**
 * Tài sản ròng (VNĐ) = tiền mặt + két + USD quy đổi + BĐS + tiền/cổ phần đang trên sàn
 * + tiền gửi + cổ phiếu − dư nợ vay.
 */
export function netWorth(state: GameState, ctx: MarketContext): number {
  const { usdRate } = state.macro;
  const listed = state.listings.reduce((sum, listing) => {
    const shares = listing.isPlayerListing ? (propertyValue(listing.poi, listing.upgrades, ctx) * listing.sharePercent) / 100 : 0;
    return sum + listing.playerEscrow + shares;
  }, 0);
  const finance = financialAssets(state);
  return (
    state.player.cash +
    state.player.vault +
    state.player.usd * usdRate +
    portfolioValue(state.properties, ctx) +
    listed +
    finance.deposits +
    finance.stocks -
    finance.loans
  );
}

/* ------------------------------ Sàn giao dịch ------------------------------ */

/** Xác suất một sự kiện xảy ra trong `minutes` phút game với tần suất mỗi phút cho trước. */
export const chanceWithin = (perMinute: number, minutes: number) => 1 - Math.pow(1 - perMinute, Math.max(0, minutes));

export function createAiListing(poi: PropertyPOI, rng: Rng, now: number, ctx: MarketContext): MarketListing | null {
  if (poi.aiOwnedPercent < 2) return null;
  const sharePercent = Math.min(poi.aiOwnedPercent, randomInt(rng, 5, 35));
  const value = (propertyValue(poi, [], ctx) * sharePercent) / 100;
  const startPrice = roundTo(value * randomBetween(rng, 0.8, 1), PRICE_STEP);
  return {
    id: uid('lst'),
    poi,
    sharePercent,
    upgrades: [],
    sellerName: pick(rng, AI_INVESTORS),
    isPlayerListing: false,
    startPrice,
    reservePrice: startPrice,
    currentBid: startPrice,
    leader: 'none',
    leaderName: '',
    playerEscrow: 0,
    aiCeiling: value * randomBetween(rng, 1, 1.35),
    bidCount: 0,
    endsAt: now + randomInt(rng, MARKET.listingMinMinutes, MARKET.listingMaxMinutes) * MINUTE_MS,
  };
}

export function createPlayerListing(
  owned: OwnedProperty,
  sharePercent: number,
  reservePrice: number,
  rng: Rng,
  now: number,
  ctx: MarketContext,
): MarketListing {
  const value = (propertyValue(owned.poi, owned.upgrades, ctx) * sharePercent) / 100;
  return {
    id: uid('lst'),
    poi: owned.poi,
    sharePercent,
    upgrades: owned.upgrades,
    sellerName: 'Bạn',
    isPlayerListing: true,
    startPrice: roundTo(value * MARKET.playerListingStartRatio, PRICE_STEP),
    reservePrice,
    currentBid: roundTo(value * MARKET.playerListingStartRatio, PRICE_STEP),
    leader: 'none',
    leaderName: '',
    playerEscrow: 0,
    aiCeiling: value * randomBetween(rng, 0.95, 1.4),
    bidCount: 0,
    endsAt: now + MARKET.playerListingMinutes * MINUTE_MS,
  };
}

export const playerBidAmount = (listing: MarketListing) =>
  listing.leader === 'none' ? listing.currentBid : roundTo(listing.currentBid * (1 + MARKET.playerBidStep), PRICE_STEP);

/** Giá AI sẽ trả tiếp theo, hoặc null nếu vượt ngân sách của AI. */
export function nextAiBid(listing: MarketListing, rng: Rng): number | null {
  const step = randomBetween(rng, MARKET.aiBidStepMin, MARKET.aiBidStepMax);
  const bid = listing.leader === 'none' ? listing.startPrice : roundTo(listing.currentBid * (1 + step), PRICE_STEP);
  return bid > listing.aiCeiling ? null : bid;
}

export function createAiOffer(owned: OwnedProperty, rng: Rng, now: number, ctx: MarketContext): BuyOffer {
  const portion = pick(rng, [0.25, 0.5, 0.5, 1]);
  const sharePercent = Math.max(0.1, Math.round(owned.ownership * portion * 10) / 10);
  const value = (propertyValue(owned.poi, owned.upgrades, ctx) * sharePercent) / 100;
  const multiplier = randomBetween(rng, MARKET.offerMinMultiplier, MARKET.offerMaxMultiplier);
  return {
    id: uid('ofr'),
    propertyId: owned.poi.id,
    poiName: owned.poi.name,
    buyerName: pick(rng, AI_INVESTORS),
    sharePercent,
    price: roundTo(value * multiplier, PRICE_STEP),
    marketValue: value,
    expiresAt: now + MARKET.offerLifetimeMinutes * MINUTE_MS,
  };
}
