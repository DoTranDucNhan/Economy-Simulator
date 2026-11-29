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

/** Giá trị thị trường 100% hiện tại = giá gốc × CPI. */
export const marketValue = (poi: PropertyPOI, cpi: number) => poi.baseValue * cpi;

/** BaseRentPerDay = Value × 0.08 × (1 + FootTrafficBonus), tăng theo CPI. */
export const baseRentPerDay = (poi: PropertyPOI, cpi: number) =>
  marketValue(poi, cpi) * ECONOMY.rentRate * (1 + trafficBonus(poi));

export const upgradeRentBonus = (upgrades: UpgradeId[]) =>
  upgrades.reduce((sum, id) => sum + UPGRADE_MAP[id].rentBonus, 0);

export const propertyValue = (poi: PropertyPOI, upgrades: UpgradeId[], cpi: number) =>
  marketValue(poi, cpi) * (1 + upgradeRentBonus(upgrades) * ECONOMY.upgradeValueFactor);

export const holdingValue = (owned: OwnedProperty, cpi: number) =>
  (propertyValue(owned.poi, owned.upgrades, cpi) * owned.ownership) / 100;

export const sharePrice = (poi: PropertyPOI, percent: number, cpi: number) => (marketValue(poi, cpi) * percent) / 100;

export const usdFee = (poi: PropertyPOI, percent: number) => Math.ceil(CATEGORIES[poi.category].usdPerPercent * percent);

export const availablePercent = (poi: PropertyPOI, playerOwnership: number) =>
  Math.max(0, Math.round((100 - poi.aiOwnedPercent - playerOwnership) * 10) / 10);

export const upgradeCost = (owned: OwnedProperty, upgradeId: UpgradeId, cpi: number) =>
  Math.round((marketValue(owned.poi, cpi) * UPGRADE_MAP[upgradeId].costRate * owned.ownership) / 100);

export const bankBuybackPrice = (owned: OwnedProperty, percent: number, cpi: number) =>
  Math.round((propertyValue(owned.poi, owned.upgrades, cpi) * percent * ECONOMY.bankBuybackRate) / 100);

/* ------------------------------- Dòng tiền -------------------------------- */

/**
 * NetProfit/ngày = BaseRent × Own% × (1 + UpgradeBonus + InnovatorBonus) − Maintenance × Own%
 * Maintenance = BaseRent × 0.25 × (1 − AccountantBonus)
 */
export function projectedCashFlow(
  poi: PropertyPOI,
  ownership: number,
  upgrades: UpgradeId[],
  skills: Skills,
  cpi: number,
): CashFlow {
  const share = ownership / 100;
  const baseRent = baseRentPerDay(poi, cpi);
  const rentMultiplier = 1 + upgradeRentBonus(upgrades) + SKILL_EFFECTS.rentBonus(skills.innovator);
  const maintenanceRate = ECONOMY.maintenanceRate * (1 - SKILL_EFFECTS.maintenanceReduction(skills.accountant));
  const rent = baseRent * share * rentMultiplier;
  const maintenance = baseRent * maintenanceRate * share;
  return { rent, maintenance, net: rent - maintenance };
}

export const isPaperworkPending = (owned: OwnedProperty, now: number) => now < owned.paperworkEndsAt;

export function propertyCashFlow(owned: OwnedProperty, skills: Skills, now: number, cpi: number): CashFlow {
  if (isPaperworkPending(owned, now)) return ZERO_FLOW;
  return projectedCashFlow(owned.poi, owned.ownership, owned.upgrades, skills, cpi);
}

export function portfolioCashFlow(
  properties: Record<string, OwnedProperty>,
  skills: Skills,
  now: number,
  cpi: number,
): CashFlow {
  return Object.values(properties).reduce(
    (total, owned) => addFlows(total, propertyCashFlow(owned, skills, now, cpi)),
    ZERO_FLOW,
  );
}

/** Dòng tiền tích luỹ giữa 2 mốc giờ game, tôn trọng thời điểm hoàn tất giấy tờ. */
export function accruedCashFlow(
  properties: Record<string, OwnedProperty>,
  skills: Skills,
  from: number,
  to: number,
  cpi: number,
): CashFlow {
  return Object.values(properties).reduce((total, owned) => {
    const activeMs = Math.max(0, to - Math.max(from, owned.paperworkEndsAt));
    if (activeMs === 0) return total;
    const perDay = projectedCashFlow(owned.poi, owned.ownership, owned.upgrades, skills, cpi);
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

export function portfolioValue(properties: Record<string, OwnedProperty>, cpi: number): number {
  return Object.values(properties).reduce((sum, owned) => sum + holdingValue(owned, cpi), 0);
}

/** Tài sản ròng (VNĐ) = tiền mặt + két + USD quy đổi + BĐS + tiền/cổ phần đang nằm trên sàn. */
export function netWorth(state: GameState): number {
  const { cpi, usdRate } = state.macro;
  const listed = state.listings.reduce((sum, listing) => {
    const shares = listing.isPlayerListing ? (propertyValue(listing.poi, listing.upgrades, cpi) * listing.sharePercent) / 100 : 0;
    return sum + listing.playerEscrow + shares;
  }, 0);
  return state.player.cash + state.player.vault + state.player.usd * usdRate + portfolioValue(state.properties, cpi) + listed;
}

/* ------------------------------ Sàn giao dịch ------------------------------ */

/** Xác suất một sự kiện xảy ra trong `minutes` phút game với tần suất mỗi phút cho trước. */
export const chanceWithin = (perMinute: number, minutes: number) => 1 - Math.pow(1 - perMinute, Math.max(0, minutes));

export function createAiListing(poi: PropertyPOI, rng: Rng, now: number, cpi: number): MarketListing | null {
  if (poi.aiOwnedPercent < 2) return null;
  const sharePercent = Math.min(poi.aiOwnedPercent, randomInt(rng, 5, 35));
  const value = (propertyValue(poi, [], cpi) * sharePercent) / 100;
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
  cpi: number,
): MarketListing {
  const value = (propertyValue(owned.poi, owned.upgrades, cpi) * sharePercent) / 100;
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

export function createAiOffer(owned: OwnedProperty, rng: Rng, now: number, cpi: number): BuyOffer {
  const portion = pick(rng, [0.25, 0.5, 0.5, 1]);
  const sharePercent = Math.max(0.1, Math.round(owned.ownership * portion * 10) / 10);
  const value = (propertyValue(owned.poi, owned.upgrades, cpi) * sharePercent) / 100;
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
