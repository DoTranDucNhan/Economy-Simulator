import {
  AI_INVESTORS,
  DEFAULT_POSITION,
  ECONOMY,
  INITIAL_SKILLS,
  MARKET,
  PROGRESSION,
  SAVE_VERSION,
  SKILLS,
  SKILL_EFFECTS,
  START,
  TIME,
  UPGRADE_MAP,
} from '../config/balance';
import { PROFILE } from '../config/profile';
import { REGION_NAME } from '../config/region';
import type {
  ActionResult,
  GameEvent,
  GameSpeed,
  GameState,
  LatLng,
  MarketListing,
  NewProfileInput,
  OwnedProperty,
  ProfilePatch,
  PropertyPOI,
  Rng,
  SkillId,
  TransactionKind,
  UpgradeId,
} from '../types/game';
import { formatPercent, formatUsd, formatVnd } from '../utils/format';
import { isInServiceArea } from '../utils/geo';
import { pick, randomInt, uid } from '../utils/random';
import {
  accruedCashFlow,
  availablePercent,
  bankBuybackPrice,
  chanceWithin,
  createAiListing,
  createAiOffer,
  createPlayerListing,
  isPaperworkPending,
  levelReward,
  netWorth,
  nextAiBid,
  paperworkMs,
  playerBidAmount,
  portfolioCashFlow,
  propertyValue,
  sharePrice,
  skillCost,
  speedupUsdCost,
  upgradeCost,
  usdFee,
  vaultCapacity,
  xpForLevel,
} from './economy';
import { advanceMacroDay, createMacroState, dayIndexOf, quoteBuyUsd, quoteSellUsd } from './macroEconomy';
import { ageAt, clampCredit, createMilestone, createProfile, isBirthday } from './profile';

const MINUTE_MS = 60_000;

/* -------------------------------- Helpers -------------------------------- */

const done = (state: GameState, events: GameEvent[] = []): ActionResult => ({ state, events });

const fail = (state: GameState, message: string): ActionResult => ({
  state,
  events: [
    { type: 'toast', message, tone: 'error' },
    { type: 'sound', sound: 'error' },
  ],
});

const roundPercent = (value: number) => Math.round(value * 10) / 10;
const millions = (vnd: number) => vnd / 1_000_000;
const gameNow = (state: GameState) => state.clock.gameTime;
const cpiOf = (state: GameState) => state.macro.cpi;

export function createInitialState(realNow: number, input: NewProfileInput, position: LatLng = DEFAULT_POSITION): GameState {
  const gameTime = TIME.startDate;
  return {
    version: SAVE_VERSION,
    createdAt: realNow,
    clock: { gameTime, speed: TIME.defaultSpeed, lastRealTick: realNow },
    macro: createMacroState(),
    nextOfferAt: gameTime + MARKET.offerMinIntervalMinutes * MINUTE_MS,
    profile: createProfile(input, gameTime),
    player: {
      cash: START.cash,
      usd: START.usd,
      xp: 0,
      level: START.level,
      vault: 0,
      skills: { ...INITIAL_SKILLS },
      position,
    },
    properties: {},
    aiOwnership: {},
    listings: [],
    offers: [],
    transactions: [],
    stats: {
      totalRent: 0,
      totalMaintenance: 0,
      totalInvested: 0,
      totalSales: 0,
      totalUpgrades: 0,
      auctionsWon: 0,
      offersAccepted: 0,
    },
    settings: { sound: true, gpsAsked: false, mapStyle: 'roadmap' },
  };
}

export const maxProperties = (state: GameState) => SKILL_EFFECTS.maxProperties(state.player.skills.landlord);

export const radarRadius = (state: GameState) => SKILL_EFFECTS.radarRadius(state.player.skills.explorer);

export const ownedCount = (state: GameState) => Object.keys(state.properties).length;

/** POI với tỷ lệ AI nắm giữ thực tế sau các giao dịch trong game. */
export function resolvePoi(state: GameState, poi: PropertyPOI): PropertyPOI {
  const aiOwned = state.aiOwnership[poi.id];
  return aiOwned === undefined ? poi : { ...poi, aiOwnedPercent: aiOwned };
}

function setAiOwnership(state: GameState, poi: PropertyPOI, delta: number): GameState {
  const current = resolvePoi(state, poi).aiOwnedPercent;
  const next = Math.min(100, Math.max(0, roundPercent(current + delta)));
  return { ...state, aiOwnership: { ...state.aiOwnership, [poi.id]: next } };
}

function logTx(state: GameState, kind: TransactionKind, label: string, cash: number, usd = 0): GameState {
  const entry = { id: uid('tx'), time: gameNow(state), kind, label, cash, usd };
  return { ...state, transactions: [entry, ...state.transactions].slice(0, MARKET.maxTransactions) };
}

function adjustPlayer(state: GameState, cash: number, usd = 0): GameState {
  return { ...state, player: { ...state.player, cash: state.player.cash + cash, usd: state.player.usd + usd } };
}

function adjustCredit(state: GameState, delta: number): GameState {
  return { ...state, profile: { ...state.profile, creditScore: clampCredit(state.profile.creditScore + delta) } };
}

/** Ghi một cột mốc cuộc đời; `key` đảm bảo cột mốc một-lần không bị ghi trùng. */
function addMilestone(state: GameState, text: string, key?: string): GameState {
  if (key && state.profile.milestones.some((item) => item.key === key)) return state;
  const milestone = createMilestone(state.profile, gameNow(state), text, key);
  const milestones = [milestone, ...state.profile.milestones].slice(0, PROFILE.maxMilestones);
  return { ...state, profile: { ...state.profile, milestones } };
}

function setProperty(state: GameState, owned: OwnedProperty): GameState {
  return { ...state, properties: { ...state.properties, [owned.poi.id]: owned } };
}

function removeShares(state: GameState, propertyId: string, percent: number): GameState {
  const owned = state.properties[propertyId];
  const remaining = roundPercent(owned.ownership - percent);
  if (remaining < 0.1) {
    const { [propertyId]: _removed, ...rest } = state.properties;
    return { ...state, properties: rest };
  }
  const invested = owned.invested * (remaining / owned.ownership);
  return setProperty(state, { ...owned, ownership: remaining, invested });
}

function addShares(
  state: GameState,
  poi: PropertyPOI,
  percent: number,
  cost: number,
  paperworkEndsAt: number,
  upgrades: UpgradeId[] = [],
): GameState {
  const existing = state.properties[poi.id];
  const owned: OwnedProperty = existing
    ? {
        ...existing,
        ownership: Math.min(100, roundPercent(existing.ownership + percent)),
        invested: existing.invested + cost,
        paperworkEndsAt: Math.max(existing.paperworkEndsAt, paperworkEndsAt),
      }
    : { poi, ownership: roundPercent(percent), invested: cost, acquiredAt: gameNow(state), paperworkEndsAt, upgrades };
  const next = setProperty(state, owned);
  return existing ? next : addMilestone(next, `Sở hữu BĐS đầu tiên: ${poi.name}`, 'first-property');
}

function grantXp(state: GameState, base: number, events: GameEvent[], transactional = true): GameState {
  const bonus = transactional ? SKILL_EFFECTS.xpBonus(state.player.skills.tycoon) : 0;
  let next = { ...state, player: { ...state.player, xp: state.player.xp + Math.round(base * (1 + bonus)) } };
  while (next.player.xp >= xpForLevel(next.player.level)) {
    const level = next.player.level + 1;
    const reward = levelReward(level);
    next = {
      ...next,
      player: {
        ...next.player,
        xp: next.player.xp - xpForLevel(next.player.level),
        level,
        cash: next.player.cash + reward.cash,
        usd: next.player.usd + reward.usd,
      },
    };
    next = logTx(next, 'levelup', `Lên cấp ${level}`, reward.cash, reward.usd);
    if (level % 5 === 0) next = addMilestone(next, `Đạt cấp độ ${level}`, `level-${level}`);
    events.push(
      { type: 'toast', message: `Lên cấp ${level}! +${formatVnd(reward.cash, true)} & +${formatUsd(reward.usd, true)}`, tone: 'gold' },
      { type: 'sound', sound: 'levelUp' },
    );
  }
  return next;
}

/* ------------------------------ Hồ sơ & thời gian ------------------------------ */

export const setSpeed = (state: GameState, speed: GameSpeed): ActionResult =>
  done({ ...state, clock: { ...state.clock, speed } }, [{ type: 'sound', sound: 'click' }]);

export function updateProfile(state: GameState, patch: ProfilePatch): ActionResult {
  if (patch.fullName !== undefined && patch.fullName.trim().length < 2) return fail(state, 'Họ tên cần ít nhất 2 ký tự.');
  const profile = { ...state.profile, ...patch, fullName: (patch.fullName ?? state.profile.fullName).trim() };
  return done({ ...state, profile }, [{ type: 'toast', message: 'Đã cập nhật hồ sơ.', tone: 'success' }]);
}

/* ---------------------------- Mua & quản lý BĐS ---------------------------- */

export function buyShares(state: GameState, rawPoi: PropertyPOI, rawPercent: number, now: number): ActionResult {
  const existing = state.properties[rawPoi.id];
  const poi = resolvePoi(state, existing?.poi ?? rawPoi);
  const cpi = cpiOf(state);
  const percent = roundPercent(rawPercent);
  if (percent < ECONOMY.minPurchasePercent) return fail(state, 'Chọn ít nhất 0,1% cổ phần.');
  if (percent > availablePercent(poi, existing?.ownership ?? 0)) return fail(state, 'Không còn đủ cổ phần để mua.');
  if (!existing && ownedCount(state) >= maxProperties(state)) {
    return fail(state, `Đã đạt giới hạn ${maxProperties(state)} BĐS. Nâng kỹ năng Chủ đất!`);
  }
  const cost = Math.round(sharePrice(poi, percent, cpi));
  const usd = usdFee(poi, percent);
  if (cost > state.player.cash) return fail(state, 'Không đủ tiền mặt VNĐ.');
  if (usd > state.player.usd) return fail(state, `Cần ${formatUsd(usd, true)} để mua địa danh nổi tiếng.`);

  const events: GameEvent[] = [];
  let next = adjustPlayer(state, -cost, -usd);
  next = addShares(next, poi, percent, cost, now + paperworkMs(cost, cpi));
  next = { ...next, stats: { ...next.stats, totalInvested: next.stats.totalInvested + cost } };
  next = logTx(next, 'buy', `Mua ${formatPercent(percent)} ${poi.name}`, -cost, -usd);
  next = grantXp(next, millions(cost) * PROGRESSION.xpPerMillionSpent, events);
  events.unshift(
    { type: 'toast', message: `Đã mua ${formatPercent(percent)} ${poi.name}. Đang làm giấy tờ...`, tone: 'success' },
    { type: 'sound', sound: 'purchase' },
  );
  return done(next, events);
}

export function speedUpPaperwork(state: GameState, propertyId: string, now: number): ActionResult {
  const owned = state.properties[propertyId];
  if (!owned || !isPaperworkPending(owned, now)) return done(state);
  const cost = speedupUsdCost(owned.paperworkEndsAt - now);
  if (cost > state.player.usd) return fail(state, `Cần ${formatUsd(cost, true)} để hoàn tất ngay.`);
  let next = adjustPlayer(state, 0, -cost);
  next = setProperty(next, { ...owned, paperworkEndsAt: now });
  next = logTx(next, 'paperwork', `Hoàn tất giấy tờ ${owned.poi.name}`, 0, -cost);
  return done(next, [
    { type: 'toast', message: `${owned.poi.name} bắt đầu sinh lời!`, tone: 'gold' },
    { type: 'sound', sound: 'coin' },
  ]);
}

export function buyUpgrade(state: GameState, propertyId: string, upgradeId: UpgradeId): ActionResult {
  const owned = state.properties[propertyId];
  if (!owned) return fail(state, 'Không tìm thấy bất động sản.');
  if (owned.upgrades.includes(upgradeId)) return fail(state, 'Đã lắp đặt nâng cấp này.');
  const cost = upgradeCost(owned, upgradeId, cpiOf(state));
  if (cost > state.player.cash) return fail(state, 'Không đủ tiền mặt để nâng cấp.');
  const events: GameEvent[] = [];
  const name = UPGRADE_MAP[upgradeId].name;
  let next = adjustPlayer(state, -cost);
  next = setProperty(next, { ...owned, upgrades: [...owned.upgrades, upgradeId], invested: owned.invested + cost });
  next = { ...next, stats: { ...next.stats, totalUpgrades: next.stats.totalUpgrades + cost } };
  next = logTx(next, 'upgrade', `${name} – ${owned.poi.name}`, -cost);
  next = grantXp(next, millions(cost) * PROGRESSION.xpPerMillionSpent, events);
  events.unshift({ type: 'toast', message: `Đã lắp ${name}!`, tone: 'success' }, { type: 'sound', sound: 'purchase' });
  return done(next, events);
}

export function sellToBank(state: GameState, propertyId: string, rawPercent: number, now: number): ActionResult {
  const owned = state.properties[propertyId];
  if (!owned) return fail(state, 'Không tìm thấy bất động sản.');
  if (isPaperworkPending(owned, now)) return fail(state, 'Đang làm giấy tờ, chưa thể bán.');
  const percent = Math.min(owned.ownership, roundPercent(rawPercent));
  if (percent < 0.1) return fail(state, 'Chọn số % muốn bán.');
  const price = bankBuybackPrice(owned, percent, cpiOf(state));
  const events: GameEvent[] = [];
  let next = removeShares(adjustPlayer(state, price), propertyId, percent);
  next = adjustCredit(next, -5);
  next = { ...next, stats: { ...next.stats, totalSales: next.stats.totalSales + price } };
  next = logTx(next, 'sell', `Bán ${formatPercent(percent)} ${owned.poi.name} cho Ngân hàng`, price);
  next = grantXp(next, millions(price) * PROGRESSION.xpPerMillionSpent * 0.5, events);
  events.unshift(
    { type: 'toast', message: `Ngân hàng đã mua lại với giá ${formatVnd(price, true)}`, tone: 'success' },
    { type: 'sound', sound: 'coin' },
  );
  return done(next, events);
}

export function listForAuction(
  state: GameState,
  propertyId: string,
  rawPercent: number,
  reservePrice: number,
  now: number,
  rng: Rng,
): ActionResult {
  const owned = state.properties[propertyId];
  if (!owned) return fail(state, 'Không tìm thấy bất động sản.');
  if (isPaperworkPending(owned, now)) return fail(state, 'Đang làm giấy tờ, chưa thể đấu giá.');
  if (state.listings.some((listing) => listing.isPlayerListing && listing.poi.id === propertyId)) {
    return fail(state, 'Địa điểm này đã có phiên đấu giá đang chạy.');
  }
  const percent = Math.min(owned.ownership, roundPercent(rawPercent));
  if (percent < 0.1) return fail(state, 'Chọn số % muốn đấu giá.');
  if (reservePrice <= 0) return fail(state, 'Giá sàn không hợp lệ.');
  const listing = createPlayerListing(owned, percent, Math.round(reservePrice), rng, now, cpiOf(state));
  let next = removeShares(state, propertyId, percent);
  next = { ...next, listings: [...next.listings, listing] };
  next = logTx(next, 'auction', `Mở đấu giá ${formatPercent(percent)} ${owned.poi.name}`, 0);
  return done(next, [
    { type: 'toast', message: 'Đã đưa lên sàn đấu giá! Nhà đầu tư AI đang vào cuộc...', tone: 'info' },
    { type: 'sound', sound: 'auction' },
  ]);
}

/* ------------------------------ Sàn giao dịch ------------------------------ */

export function placeBid(state: GameState, listingId: string, now: number): ActionResult {
  const listing = state.listings.find((item) => item.id === listingId);
  if (!listing || listing.endsAt <= now) return fail(state, 'Phiên đấu giá đã kết thúc.');
  if (listing.isPlayerListing) return fail(state, 'Không thể trả giá cho phiên của chính bạn.');
  if (listing.leader === 'player') return fail(state, 'Bạn đang dẫn đầu phiên này.');
  if (!state.properties[listing.poi.id] && ownedCount(state) >= maxProperties(state)) {
    return fail(state, 'Danh mục đã đầy. Nâng kỹ năng Chủ đất để tham gia.');
  }
  const amount = playerBidAmount(listing);
  if (amount > state.player.cash) return fail(state, `Cần ${formatVnd(amount, true)} để trả giá.`);
  const updated: MarketListing = {
    ...listing,
    currentBid: amount,
    leader: 'player',
    leaderName: 'Bạn',
    playerEscrow: amount,
    bidCount: listing.bidCount + 1,
    endsAt: Math.max(listing.endsAt, now + MARKET.antiSnipeMinutes * MINUTE_MS),
  };
  const next = adjustPlayer(
    { ...state, listings: state.listings.map((item) => (item.id === listingId ? updated : item)) },
    -amount,
  );
  return done(next, [
    { type: 'toast', message: `Đã trả ${formatVnd(amount, true)} (ký quỹ). Bạn đang dẫn đầu!`, tone: 'info' },
    { type: 'sound', sound: 'auction' },
  ]);
}

export function acceptOffer(state: GameState, offerId: string, now: number): ActionResult {
  const offer = state.offers.find((item) => item.id === offerId);
  if (!offer) return done(state);
  const withoutOffer = { ...state, offers: state.offers.filter((item) => item.id !== offerId) };
  const owned = state.properties[offer.propertyId];
  if (!owned || owned.ownership < offer.sharePercent) return fail(withoutOffer, 'Bạn không còn đủ cổ phần cho đề nghị này.');
  if (isPaperworkPending(owned, now)) return fail(state, 'Đang làm giấy tờ, chưa thể bán.');
  const events: GameEvent[] = [];
  let next = removeShares(adjustPlayer(withoutOffer, offer.price), owned.poi.id, offer.sharePercent);
  next = setAiOwnership(next, owned.poi, offer.sharePercent);
  next = adjustCredit(next, 3);
  next = {
    ...next,
    stats: { ...next.stats, totalSales: next.stats.totalSales + offer.price, offersAccepted: next.stats.offersAccepted + 1 },
  };
  next = logTx(next, 'offer', `Bán ${formatPercent(offer.sharePercent)} ${offer.poiName} cho ${offer.buyerName}`, offer.price);
  next = addMilestone(next, `Chốt thương vụ đầu tiên với ${offer.buyerName}`, 'first-offer');
  next = grantXp(next, millions(offer.price) * PROGRESSION.xpPerMillionSpent, events);
  events.unshift(
    { type: 'toast', message: `Chốt deal ${formatVnd(offer.price, true)} với ${offer.buyerName}!`, tone: 'success' },
    { type: 'sound', sound: 'coin' },
  );
  return done(next, events);
}

export const rejectOffer = (state: GameState, offerId: string): ActionResult =>
  done({ ...state, offers: state.offers.filter((item) => item.id !== offerId) }, [{ type: 'sound', sound: 'click' }]);

/* -------------------------------- Ngoại tệ -------------------------------- */

export function buyUsd(state: GameState, vndAmount: number): ActionResult {
  const vnd = Math.floor(vndAmount);
  if (vnd <= 0) return fail(state, 'Nhập số VNĐ muốn đổi.');
  if (vnd > state.player.cash) return fail(state, 'Không đủ tiền mặt VNĐ.');
  const usd = Math.floor(quoteBuyUsd(vnd, state.macro.usdRate) * 100) / 100;
  let next = adjustPlayer(state, -vnd, usd);
  next = logTx(next, 'exchange', `Mua USD tỉ giá ${formatVnd(state.macro.usdRate)}`, -vnd, usd);
  return done(next, [
    { type: 'toast', message: `Đã mua ${formatUsd(usd, true)}`, tone: 'gold' },
    { type: 'sound', sound: 'coin' },
  ]);
}

export function sellUsd(state: GameState, usdAmount: number): ActionResult {
  const usd = Math.floor(usdAmount * 100) / 100;
  if (usd <= 0) return fail(state, 'Nhập số USD muốn bán.');
  if (usd > state.player.usd + 1e-9) return fail(state, 'Không đủ USD.');
  const vnd = Math.floor(quoteSellUsd(usd, state.macro.usdRate));
  let next = adjustPlayer(state, vnd, -usd);
  next = logTx(next, 'exchange', `Bán USD tỉ giá ${formatVnd(state.macro.usdRate)}`, vnd, -usd);
  return done(next, [
    { type: 'toast', message: `Đã bán ${formatUsd(usd, true)} nhận ${formatVnd(vnd, true)}`, tone: 'success' },
    { type: 'sound', sound: 'coin' },
  ]);
}

/* --------------------------- Kỹ năng, két, di chuyển --------------------------- */

export function upgradeSkill(state: GameState, skillId: SkillId): ActionResult {
  const skill = SKILLS.find((item) => item.id === skillId);
  const level = state.player.skills[skillId];
  if (!skill || level >= skill.maxLevel) return fail(state, 'Kỹ năng đã đạt cấp tối đa.');
  const cost = skillCost(skill, level);
  if (cost > state.player.usd) return fail(state, `Cần ${formatUsd(cost, true)} để nâng cấp.`);
  const events: GameEvent[] = [];
  let next: GameState = {
    ...state,
    player: { ...state.player, usd: state.player.usd - cost, skills: { ...state.player.skills, [skillId]: level + 1 } },
  };
  next = logTx(next, 'skill', `${skill.name} lên Lv.${level + 1}`, 0, -cost);
  if (level + 1 === skill.maxLevel) next = addMilestone(next, `Thành thạo tối đa kỹ năng ${skill.name}`, `skill-max-${skillId}`);
  next = grantXp(next, PROGRESSION.xpPerSkillLevel * level, events, false);
  events.unshift(
    { type: 'toast', message: `${skill.name} đạt Lv.${level + 1}!`, tone: 'gold' },
    { type: 'sound', sound: 'levelUp' },
  );
  return done(next, events);
}

export function collectVault(state: GameState): ActionResult {
  const amount = Math.floor(state.player.vault);
  if (amount < 1) return done(state, [{ type: 'toast', message: 'Két đang trống.', tone: 'info' }]);
  const events: GameEvent[] = [];
  let next: GameState = { ...state, player: { ...state.player, cash: state.player.cash + amount, vault: state.player.vault - amount } };
  next = logTx(next, 'rent', 'Thu tiền thuê từ két', amount);
  next = grantXp(next, millions(amount) * PROGRESSION.xpPerMillionCollected, events);
  events.unshift({ type: 'toast', message: `+${formatVnd(amount, true)} tiền thuê`, tone: 'success' }, { type: 'sound', sound: 'coin' });
  return done(next, events);
}

export function moveStation(state: GameState, position: LatLng, cost: number): ActionResult {
  if (!isInServiceArea(position)) return fail(state, `Game chỉ hoạt động trong ${REGION_NAME}.`);
  if (cost > state.player.cash) return fail(state, `Cần ${formatVnd(cost, true)} để di chuyển xa như vậy.`);
  let next: GameState = { ...state, player: { ...state.player, cash: state.player.cash - cost, position } };
  if (cost > 0) next = logTx(next, 'move', 'Di chuyển trạm quản lý', -cost);
  return done(next, [
    { type: 'toast', message: cost > 0 ? `Đã di chuyển (phí ${formatVnd(cost, true)})` : 'Đã di chuyển trạm quản lý', tone: 'info' },
    { type: 'sound', sound: 'click' },
  ]);
}

/* ---------------------------------- Tick ---------------------------------- */

function applyOfflineIncome(state: GameState, from: number, to: number, realSeconds: number, events: GameEvent[]): GameState {
  const flow = accruedCashFlow(state.properties, state.player.skills, from, to, cpiOf(state));
  if (flow.net <= 0) return state;
  let next: GameState = {
    ...state,
    player: { ...state.player, cash: state.player.cash + flow.net },
    stats: {
      ...state.stats,
      totalRent: state.stats.totalRent + flow.rent,
      totalMaintenance: state.stats.totalMaintenance + flow.maintenance,
    },
  };
  next = logTx(next, 'rent', 'Thu nhập khi vắng mặt', flow.net);
  events.push({ type: 'offline', report: { realSeconds, gameMs: to - from, ...flow } }, { type: 'sound', sound: 'coin' });
  return next;
}

function accrueVault(state: GameState, from: number, to: number, events: GameEvent[]): GameState {
  const { player, properties } = state;
  const cpi = cpiOf(state);
  for (const owned of Object.values(properties)) {
    if (owned.paperworkEndsAt > from && owned.paperworkEndsAt <= to) {
      events.push(
        { type: 'toast', message: `Hoàn tất giấy tờ: ${owned.poi.name} bắt đầu thu tiền thuê`, tone: 'success' },
        { type: 'sound', sound: 'notify' },
      );
    }
  }
  const flow = accruedCashFlow(properties, player.skills, from, to, cpi);
  const capacity = vaultCapacity(portfolioCashFlow(properties, player.skills, to, cpi).net, player.skills.tycoon);
  const added = Math.min(Math.max(0, flow.net), Math.max(0, capacity - player.vault));
  if (added <= 0) return state;
  const ratio = added / flow.net;
  return {
    ...state,
    player: { ...player, vault: player.vault + added },
    stats: {
      ...state.stats,
      totalRent: state.stats.totalRent + flow.rent * ratio,
      totalMaintenance: state.stats.totalMaintenance + flow.maintenance * ratio,
    },
  };
}

/** Sự kiện mỗi khi sang ngày mới: kinh tế vĩ mô, sinh nhật, điểm tín dụng, cột mốc tài sản. */
function runDailyEvents(state: GameState, to: number, rng: Rng, events: GameEvent[]): GameState {
  let next = state;
  const targetDay = dayIndexOf(to);
  while (next.macro.dayIndex < targetDay) {
    const macro = advanceMacroDay(next.macro, rng);
    const dayTime = macro.dayIndex * 86_400_000;
    next = { ...next, macro };

    if (isBirthday(next.profile.birthDate, dayTime)) {
      const age = ageAt(next.profile.birthDate, dayTime);
      const reward = PROFILE.birthdayRewardUsd;
      next = adjustPlayer({ ...next, profile: { ...next.profile, age } }, 0, reward);
      next = logTx(next, 'birthday', `Quà sinh nhật tuổi ${age}`, 0, reward);
      next = addMilestone(next, `Đón sinh nhật tuổi ${age}`);
      events.push(
        { type: 'toast', message: `Chúc mừng sinh nhật tuổi ${age}! Quà tặng ${formatUsd(reward, true)}`, tone: 'gold' },
        { type: 'sound', sound: 'levelUp' },
      );
    }

    const daily = portfolioCashFlow(next.properties, next.player.skills, to, next.macro.cpi).net;
    if (daily > 0) next = adjustCredit(next, 1);

    const worth = netWorth(next);
    for (const threshold of PROFILE.netWorthMilestones) {
      if (worth >= threshold) next = addMilestone(next, `Tài sản ròng vượt ${formatVnd(threshold, true)}`, `worth-${threshold}`);
    }
  }
  return next;
}

function resolveListing(state: GameState, listing: MarketListing, now: number, events: GameEvent[]): GameState {
  const { poi, sharePercent, currentBid } = listing;
  const cpi = cpiOf(state);
  let next = state;

  if (!listing.isPlayerListing) {
    if (listing.leader !== 'player') return next;
    if (!next.properties[poi.id] && ownedCount(next) >= maxProperties(next)) {
      next = adjustPlayer(next, listing.playerEscrow);
      events.push({ type: 'toast', message: `Danh mục đầy – hoàn tiền phiên ${poi.name}.`, tone: 'error' });
      return next;
    }
    next = addShares(next, resolvePoi(next, poi), sharePercent, currentBid, now + paperworkMs(currentBid, cpi));
    next = setAiOwnership(next, poi, -sharePercent);
    next = adjustCredit(next, 2);
    next = {
      ...next,
      stats: { ...next.stats, totalInvested: next.stats.totalInvested + currentBid, auctionsWon: next.stats.auctionsWon + 1 },
    };
    next = logTx(next, 'auction', `Thắng đấu giá ${formatPercent(sharePercent)} ${poi.name}`, -currentBid);
    next = addMilestone(next, `Thắng phiên đấu giá đầu tiên: ${poi.name}`, 'first-auction');
    events.push(
      { type: 'toast', message: `Thắng đấu giá ${poi.name}!`, tone: 'gold' },
      { type: 'sound', sound: 'levelUp' },
    );
    return grantXp(next, millions(currentBid) * PROGRESSION.xpPerMillionSpent, events);
  }

  if (listing.leader === 'ai' && currentBid >= listing.reservePrice) {
    next = adjustPlayer(next, currentBid);
    next = setAiOwnership(next, poi, sharePercent);
    next = { ...next, stats: { ...next.stats, totalSales: next.stats.totalSales + currentBid } };
    next = logTx(next, 'auction', `Bán đấu giá ${formatPercent(sharePercent)} ${poi.name} cho ${listing.leaderName}`, currentBid);
    events.push(
      { type: 'toast', message: `Đã bán ${poi.name} giá ${formatVnd(currentBid, true)}!`, tone: 'success' },
      { type: 'sound', sound: 'coin' },
    );
    return grantXp(next, millions(currentBid) * PROGRESSION.xpPerMillionSpent, events);
  }

  const returnedValue = (propertyValue(poi, listing.upgrades, cpi) * sharePercent) / 100;
  next = addShares(next, resolvePoi(next, poi), sharePercent, returnedValue, now, listing.upgrades);
  events.push({ type: 'toast', message: `Phiên ${poi.name} không đạt giá sàn – cổ phần đã trả lại.`, tone: 'info' });
  return next;
}

function runAiBidding(
  listing: MarketListing,
  now: number,
  minutes: number,
  rng: Rng,
  events: GameEvent[],
): { listing: MarketListing; refund: number } {
  const counter = listing.isPlayerListing ? MARKET.aiCounterChancePlayerListing : MARKET.aiCounterChanceAiListing;
  const perMinute = listing.leader === 'ai' ? counter : MARKET.aiBidChancePerMinute;
  if (rng() > chanceWithin(perMinute, minutes)) return { listing, refund: 0 };
  const bid = nextAiBid(listing, rng);
  if (bid === null) return { listing, refund: 0 };
  const refund = listing.leader === 'player' ? listing.playerEscrow : 0;
  if (refund > 0) {
    events.push(
      { type: 'toast', message: `Bị trả giá cao hơn tại ${listing.poi.name} – đã hoàn ký quỹ.`, tone: 'error' },
      { type: 'sound', sound: 'notify' },
    );
  }
  return {
    refund,
    listing: {
      ...listing,
      currentBid: bid,
      leader: 'ai',
      leaderName: pick(rng, AI_INVESTORS.filter((name) => name !== listing.sellerName)),
      playerEscrow: 0,
      bidCount: listing.bidCount + 1,
      endsAt: Math.max(listing.endsAt, now + MARKET.antiSnipeMinutes * MINUTE_MS),
    },
  };
}

function updateMarket(state: GameState, now: number, minutes: number, pois: PropertyPOI[], rng: Rng, events: GameEvent[]): GameState {
  let next: GameState = { ...state, listings: [] };
  const active: MarketListing[] = [];
  let refunds = 0;

  for (const listing of state.listings) {
    if (listing.endsAt <= now) {
      next = resolveListing(next, listing, now, events);
      continue;
    }
    const result = runAiBidding(listing, now, minutes, rng, events);
    refunds += result.refund;
    active.push(result.listing);
  }
  next = adjustPlayer({ ...next, listings: [...next.listings, ...active] }, refunds);

  const aiListings = active.filter((listing) => !listing.isPlayerListing).length;
  const shouldSpawn =
    aiListings < MARKET.minListings || (aiListings < MARKET.maxListings && rng() < chanceWithin(MARKET.spawnChancePerMinute, minutes));
  if (!shouldSpawn) return next;
  const listed = new Set(next.listings.map((listing) => listing.poi.id));
  const candidates = pois.map((poi) => resolvePoi(next, poi)).filter((poi) => poi.aiOwnedPercent >= 2 && !listed.has(poi.id));
  if (candidates.length === 0) return next;
  const created = createAiListing(candidates[Math.floor(rng() * candidates.length)], rng, now, cpiOf(next));
  return created ? { ...next, listings: [...next.listings, created] } : next;
}

function updateOffers(state: GameState, now: number, rng: Rng, events: GameEvent[]): GameState {
  const offers = state.offers.filter((offer) => offer.expiresAt > now && state.properties[offer.propertyId]);
  let next: GameState = offers.length === state.offers.length ? state : { ...state, offers };
  if (now < next.nextOfferAt) return next;
  const nextOfferAt = now + randomInt(rng, MARKET.offerMinIntervalMinutes, MARKET.offerMaxIntervalMinutes) * MINUTE_MS;
  const eligible = Object.values(next.properties).filter(
    (owned) => !isPaperworkPending(owned, now) && !next.offers.some((offer) => offer.propertyId === owned.poi.id),
  );
  if (eligible.length === 0 || next.offers.length >= MARKET.maxOffers) return { ...next, nextOfferAt };
  const offer = createAiOffer(eligible[Math.floor(rng() * eligible.length)], rng, now, cpiOf(next));
  events.push(
    { type: 'toast', message: `${offer.buyerName} muốn mua ${offer.poiName} giá ${formatVnd(offer.price, true)}`, tone: 'gold' },
    { type: 'sound', sound: 'notify' },
  );
  next = { ...next, nextOfferAt, offers: [...next.offers, offer] };
  return next;
}

/**
 * Một nhịp đồng hồ thực:
 * - Online: giờ game tiến = thời gian thực × 240 × tốc độ (pause = 0).
 * - Vắng mặt (> 2 phút thực): giờ game tiến ở tốc độ 1x, tối đa 12 giờ game, thu nhập cộng thẳng tiền mặt.
 */
export function tick(state: GameState, realNow: number, pois: PropertyPOI[], rng: Rng): ActionResult {
  const events: GameEvent[] = [];
  const { clock } = state;
  const realDelta = Math.max(0, realNow - clock.lastRealTick);
  const offline = realDelta / 1000 > TIME.offlineThresholdRealSec;
  const gameDelta =
    clock.speed === 0
      ? 0
      : offline
        ? Math.min(realDelta * TIME.gameMsPerRealMs, TIME.offlineCapGameMs)
        : realDelta * TIME.gameMsPerRealMs * clock.speed;
  let next: GameState = { ...state, clock: { ...clock, lastRealTick: realNow } };
  if (gameDelta <= 0) return done(next, events);

  const from = clock.gameTime;
  const to = from + gameDelta;
  next = offline ? applyOfflineIncome(next, from, to, realDelta / 1000, events) : accrueVault(next, from, to, events);
  next = { ...next, clock: { ...next.clock, gameTime: to } };
  next = runDailyEvents(next, to, rng, events);
  next = updateMarket(next, to, gameDelta / MINUTE_MS, pois, rng, events);
  next = updateOffers(next, to, rng, events);
  return done(next, events);
}
