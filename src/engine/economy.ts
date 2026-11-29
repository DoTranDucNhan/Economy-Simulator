import {
  AI_INVESTORS,
  CATEGORIES,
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
 * Định giá ổn định (deterministic) cho một POI dựa trên id và loại hình.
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
    baseValue: roundTo(config.minValue + (config.maxValue - config.minValue) * score, 100),
    footTraffic: Math.round(config.minTraffic + (config.maxTraffic - config.minTraffic) * trafficScore),
    aiOwnedPercent: rng() < 0.45 ? 0 : Math.round(randomBetween(rng, 5, 55)),
  };
}

export function trafficBonus(poi: PropertyPOI): number {
  const { minTraffic, maxTraffic } = CATEGORIES[poi.category];
  const ratio = clamp((poi.footTraffic - minTraffic) / (maxTraffic - minTraffic), 0, 1);
  return ECONOMY.maxTrafficBonus * ratio;
}

/** BaseRentPerDay = PropertyValue * 0.08 * (1 + FootTrafficBonus). 1 ngày = 1 giờ thực. */
export const baseRentPerCycle = (poi: PropertyPOI) =>
  poi.baseValue * ECONOMY.rentRate * (1 + trafficBonus(poi));

export const upgradeRentBonus = (upgrades: UpgradeId[]) =>
  upgrades.reduce((sum, id) => sum + UPGRADE_MAP[id].rentBonus, 0);

export const propertyValue = (poi: PropertyPOI, upgrades: UpgradeId[]) =>
  poi.baseValue * (1 + upgradeRentBonus(upgrades) * ECONOMY.upgradeValueFactor);

export const holdingValue = (owned: OwnedProperty) =>
  (propertyValue(owned.poi, owned.upgrades) * owned.ownership) / 100;

export const sharePrice = (poi: PropertyPOI, percent: number) => (poi.baseValue * percent) / 100;

export const goldFee = (poi: PropertyPOI, percent: number) =>
  Math.ceil(CATEGORIES[poi.category].goldPerPercent * percent);

export const availablePercent = (poi: PropertyPOI, playerOwnership: number) =>
  Math.max(0, Math.round((100 - poi.aiOwnedPercent - playerOwnership) * 10) / 10);

export const upgradeCost = (owned: OwnedProperty, upgradeId: UpgradeId) =>
  Math.round((owned.poi.baseValue * UPGRADE_MAP[upgradeId].costRate * owned.ownership) / 100);

export const bankBuybackPrice = (owned: OwnedProperty, percent: number) =>
  Math.round((propertyValue(owned.poi, owned.upgrades) * percent * ECONOMY.bankBuybackRate) / 100);

/* ------------------------------- Dòng tiền -------------------------------- */

/**
 * NetProfit = BaseRent * Own% * (1 + UpgradeBonus + InnovatorBonus) - Maintenance * Own%
 * Maintenance = BaseRent * 0.25 * (1 - AccountantBonus)
 */
export function projectedCashFlow(
  poi: PropertyPOI,
  ownership: number,
  upgrades: UpgradeId[],
  skills: Skills,
): CashFlow {
  const share = ownership / 100;
  const baseRent = baseRentPerCycle(poi);
  const rentMultiplier = 1 + upgradeRentBonus(upgrades) + SKILL_EFFECTS.rentBonus(skills.innovator);
  const maintenanceRate = ECONOMY.maintenanceRate * (1 - SKILL_EFFECTS.maintenanceReduction(skills.accountant));
  const rent = baseRent * share * rentMultiplier;
  const maintenance = baseRent * maintenanceRate * share;
  return { rent, maintenance, net: rent - maintenance };
}

export const isPaperworkPending = (owned: OwnedProperty, now: number) => now < owned.paperworkEndsAt;

export function propertyCashFlow(owned: OwnedProperty, skills: Skills, now: number): CashFlow {
  if (isPaperworkPending(owned, now)) return ZERO_FLOW;
  return projectedCashFlow(owned.poi, owned.ownership, owned.upgrades, skills);
}

export function portfolioCashFlow(properties: Record<string, OwnedProperty>, skills: Skills, now: number): CashFlow {
  return Object.values(properties).reduce(
    (total, owned) => addFlows(total, propertyCashFlow(owned, skills, now)),
    ZERO_FLOW,
  );
}

/** Dòng tiền tích luỹ giữa 2 mốc thời gian, tôn trọng thời điểm hoàn tất giấy tờ. */
export function accruedCashFlow(
  properties: Record<string, OwnedProperty>,
  skills: Skills,
  from: number,
  to: number,
): CashFlow {
  return Object.values(properties).reduce((total, owned) => {
    const activeMs = Math.max(0, to - Math.max(from, owned.paperworkEndsAt));
    if (activeMs === 0) return total;
    const perCycle = projectedCashFlow(owned.poi, owned.ownership, owned.upgrades, skills);
    return addFlows(total, scaleFlow(perCycle, activeMs / 1000 / TIME.secondsPerCycle));
  }, ZERO_FLOW);
}

export function offlineWindow(lastTick: number, now: number): { from: number; seconds: number } {
  const capMs = TIME.offlineCapHours * 3600 * 1000;
  const from = Math.max(lastTick, now - capMs);
  return { from, seconds: Math.max(0, (now - from) / 1000) };
}

export const roiCycles = (cost: number, netPerCycle: number) =>
  netPerCycle > 0 ? cost / netPerCycle : Number.POSITIVE_INFINITY;

export const vaultCapacity = (netPerCycle: number, tycoonLevel: number) =>
  Math.max(ECONOMY.minVault, netPerCycle * SKILL_EFFECTS.vaultHours(tycoonLevel));

/* ------------------------------ Giấy tờ & GPS ------------------------------ */

export function paperworkSeconds(cost: number): number {
  const ratio = clamp(cost / ECONOMY.paperworkFullValue, 0, 1);
  return Math.round(ECONOMY.paperworkMinSec + (ECONOMY.paperworkMaxSec - ECONOMY.paperworkMinSec) * Math.sqrt(ratio));
}

export const speedupGoldCost = (remainingSec: number) =>
  Math.max(1, Math.ceil(remainingSec / ECONOMY.speedupSecondsPerGold));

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
  return Math.min(MOVE.maxCost, Math.round((km - MOVE.freeKm) * MOVE.costPerKm));
}

/* ------------------------------- Tiến trình ------------------------------- */

export const xpForLevel = (level: number) => Math.round(PROGRESSION.xpBase * Math.pow(level, PROGRESSION.xpExponent));

export const levelReward = (level: number) => ({
  cash: PROGRESSION.levelCashReward * level,
  gold: PROGRESSION.levelGoldBase + PROGRESSION.levelGoldPerLevel * level,
});

export const skillCost = (skill: Skill, level: number) => Math.round(skill.baseCost * Math.pow(skill.costGrowth, level - 1));

export function portfolioValue(properties: Record<string, OwnedProperty>): number {
  return Object.values(properties).reduce((sum, owned) => sum + holdingValue(owned), 0);
}

export function netWorth(state: GameState): number {
  const listed = state.listings.reduce((sum, listing) => {
    const escrow = listing.playerEscrow;
    const shares = listing.isPlayerListing ? (propertyValue(listing.poi, listing.upgrades) * listing.sharePercent) / 100 : 0;
    return sum + escrow + shares;
  }, 0);
  return state.player.cash + state.player.vault + portfolioValue(state.properties) + listed;
}

/* ------------------------------ Sàn giao dịch ------------------------------ */

export function createAiListing(poi: PropertyPOI, rng: Rng, now: number): MarketListing | null {
  if (poi.aiOwnedPercent < 2) return null;
  const sharePercent = Math.min(poi.aiOwnedPercent, randomInt(rng, 5, 35));
  const value = (propertyValue(poi, []) * sharePercent) / 100;
  const startPrice = roundTo(value * randomBetween(rng, 0.8, 1), 10);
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
    endsAt: now + randomInt(rng, MARKET.listingMinSec, MARKET.listingMaxSec) * 1000,
  };
}

export function createPlayerListing(
  owned: OwnedProperty,
  sharePercent: number,
  reservePrice: number,
  rng: Rng,
  now: number,
): MarketListing {
  const value = (propertyValue(owned.poi, owned.upgrades) * sharePercent) / 100;
  const startPrice = roundTo(value * MARKET.playerListingStartRatio, 10);
  return {
    id: uid('lst'),
    poi: owned.poi,
    sharePercent,
    upgrades: owned.upgrades,
    sellerName: 'Bạn',
    isPlayerListing: true,
    startPrice,
    reservePrice,
    currentBid: startPrice,
    leader: 'none',
    leaderName: '',
    playerEscrow: 0,
    aiCeiling: value * randomBetween(rng, 0.95, 1.4),
    bidCount: 0,
    endsAt: now + MARKET.playerListingSec * 1000,
  };
}

export const playerBidAmount = (listing: MarketListing) =>
  listing.leader === 'none' ? listing.currentBid : roundTo(listing.currentBid * (1 + MARKET.playerBidStep), 10);

/** Giá AI sẽ trả tiếp theo, hoặc null nếu vượt ngân sách của AI. */
export function nextAiBid(listing: MarketListing, rng: Rng): number | null {
  const step = randomBetween(rng, MARKET.aiBidStepMin, MARKET.aiBidStepMax);
  const bid = listing.leader === 'none' ? listing.startPrice : roundTo(listing.currentBid * (1 + step), 10);
  return bid > listing.aiCeiling ? null : bid;
}

export function createAiOffer(owned: OwnedProperty, rng: Rng, now: number): BuyOffer {
  const portion = pick(rng, [0.25, 0.5, 0.5, 1]);
  const sharePercent = Math.max(0.1, Math.round(owned.ownership * portion * 10) / 10);
  const marketValue = (propertyValue(owned.poi, owned.upgrades) * sharePercent) / 100;
  const multiplier = randomBetween(rng, MARKET.offerMinMultiplier, MARKET.offerMaxMultiplier);
  return {
    id: uid('ofr'),
    propertyId: owned.poi.id,
    poiName: owned.poi.name,
    buyerName: pick(rng, AI_INVESTORS),
    sharePercent,
    price: roundTo(marketValue * multiplier, 10),
    marketValue,
    expiresAt: now + MARKET.offerLifetimeSec * 1000,
  };
}
