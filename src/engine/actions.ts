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
import type {
  ActionResult,
  GameEvent,
  GameState,
  LatLng,
  MarketListing,
  OwnedProperty,
  PropertyPOI,
  Rng,
  SkillId,
  TransactionKind,
  UpgradeId,
} from '../types/game';
import { REGION_NAME } from '../config/region';
import { formatMoney, formatPercent } from '../utils/format';
import { isInServiceArea } from '../utils/geo';
import { pick, randomInt, uid } from '../utils/random';
import {
  accruedCashFlow,
  availablePercent,
  bankBuybackPrice,
  createAiListing,
  createAiOffer,
  createPlayerListing,
  goldFee,
  isPaperworkPending,
  levelReward,
  nextAiBid,
  offlineWindow,
  paperworkSeconds,
  playerBidAmount,
  portfolioCashFlow,
  propertyValue,
  sharePrice,
  skillCost,
  speedupGoldCost,
  upgradeCost,
  vaultCapacity,
  xpForLevel,
} from './economy';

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

export function createInitialState(now: number, position: LatLng = DEFAULT_POSITION): GameState {
  return {
    version: SAVE_VERSION,
    createdAt: now,
    lastTick: now,
    nextOfferAt: now + MARKET.offerMinIntervalSec * 1000,
    player: {
      cash: START.cash,
      gold: START.gold,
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

function logTx(state: GameState, kind: TransactionKind, label: string, cash: number, gold = 0): GameState {
  const entry = { id: uid('tx'), time: Date.now(), kind, label, cash, gold };
  return { ...state, transactions: [entry, ...state.transactions].slice(0, MARKET.maxTransactions) };
}

function adjustPlayer(state: GameState, cash: number, gold = 0): GameState {
  return { ...state, player: { ...state.player, cash: state.player.cash + cash, gold: state.player.gold + gold } };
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
    : { poi, ownership: roundPercent(percent), invested: cost, acquiredAt: Date.now(), paperworkEndsAt, upgrades };
  return setProperty(state, owned);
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
        gold: next.player.gold + reward.gold,
      },
    };
    next = logTx(next, 'levelup', `Lên cấp ${level}`, reward.cash, reward.gold);
    events.push(
      { type: 'toast', message: `🎉 Lên cấp ${level}! +${formatMoney(reward.cash)} & +${reward.gold} 🪙`, tone: 'gold' },
      { type: 'sound', sound: 'levelUp' },
    );
  }
  return next;
}

/* ---------------------------- Mua & quản lý BĐS ---------------------------- */

export function buyShares(state: GameState, rawPoi: PropertyPOI, rawPercent: number, now: number): ActionResult {
  const existing = state.properties[rawPoi.id];
  const poi = resolvePoi(state, existing?.poi ?? rawPoi);
  const percent = roundPercent(rawPercent);
  if (percent < ECONOMY.minPurchasePercent) return fail(state, 'Chọn ít nhất 0.1% cổ phần.');
  if (percent > availablePercent(poi, existing?.ownership ?? 0)) return fail(state, 'Không còn đủ cổ phần để mua.');
  if (!existing && ownedCount(state) >= maxProperties(state)) {
    return fail(state, `Đã đạt giới hạn ${maxProperties(state)} BĐS. Nâng kỹ năng Chủ đất!`);
  }
  const cost = Math.round(sharePrice(poi, percent));
  const gold = goldFee(poi, percent);
  if (cost > state.player.cash) return fail(state, 'Không đủ tiền mặt.');
  if (gold > state.player.gold) return fail(state, `Cần ${gold} 🪙 để mua địa danh nổi tiếng.`);

  const events: GameEvent[] = [];
  let next = adjustPlayer(state, -cost, -gold);
  next = addShares(next, poi, percent, cost, now + paperworkSeconds(cost) * 1000);
  next = { ...next, stats: { ...next.stats, totalInvested: next.stats.totalInvested + cost } };
  next = logTx(next, 'buy', `Mua ${formatPercent(percent)} ${poi.name}`, -cost, -gold);
  next = grantXp(next, cost * PROGRESSION.xpPerDollarSpent, events);
  events.unshift(
    { type: 'toast', message: `Đã mua ${formatPercent(percent)} ${poi.name}. Đang làm giấy tờ...`, tone: 'success' },
    { type: 'sound', sound: 'purchase' },
  );
  return done(next, events);
}

export function speedUpPaperwork(state: GameState, propertyId: string, now: number): ActionResult {
  const owned = state.properties[propertyId];
  if (!owned || !isPaperworkPending(owned, now)) return done(state);
  const cost = speedupGoldCost((owned.paperworkEndsAt - now) / 1000);
  if (cost > state.player.gold) return fail(state, `Cần ${cost} 🪙 để hoàn tất ngay.`);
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
  const cost = upgradeCost(owned, upgradeId);
  if (cost > state.player.cash) return fail(state, 'Không đủ tiền mặt để nâng cấp.');
  const events: GameEvent[] = [];
  const name = UPGRADE_MAP[upgradeId].name;
  let next = adjustPlayer(state, -cost);
  next = setProperty(next, { ...owned, upgrades: [...owned.upgrades, upgradeId], invested: owned.invested + cost });
  next = { ...next, stats: { ...next.stats, totalUpgrades: next.stats.totalUpgrades + cost } };
  next = logTx(next, 'upgrade', `${name} – ${owned.poi.name}`, -cost);
  next = grantXp(next, cost * PROGRESSION.xpPerDollarSpent, events);
  events.unshift({ type: 'toast', message: `Đã lắp ${name}!`, tone: 'success' }, { type: 'sound', sound: 'purchase' });
  return done(next, events);
}

export function sellToBank(state: GameState, propertyId: string, rawPercent: number, now: number): ActionResult {
  const owned = state.properties[propertyId];
  if (!owned) return fail(state, 'Không tìm thấy bất động sản.');
  if (isPaperworkPending(owned, now)) return fail(state, 'Đang làm giấy tờ, chưa thể bán.');
  const percent = Math.min(owned.ownership, roundPercent(rawPercent));
  if (percent < 0.1) return fail(state, 'Chọn số % muốn bán.');
  const price = bankBuybackPrice(owned, percent);
  const events: GameEvent[] = [];
  let next = removeShares(adjustPlayer(state, price), propertyId, percent);
  next = { ...next, stats: { ...next.stats, totalSales: next.stats.totalSales + price } };
  next = logTx(next, 'sell', `Bán ${formatPercent(percent)} ${owned.poi.name} cho Ngân hàng`, price);
  next = grantXp(next, price * PROGRESSION.xpPerDollarSpent * 0.5, events);
  events.unshift(
    { type: 'toast', message: `Ngân hàng đã mua lại với giá ${formatMoney(price)}`, tone: 'success' },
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
  const listing = createPlayerListing(owned, percent, Math.round(reservePrice), rng, now);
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
  if (amount > state.player.cash) return fail(state, `Cần ${formatMoney(amount)} để trả giá.`);
  const updated: MarketListing = {
    ...listing,
    currentBid: amount,
    leader: 'player',
    leaderName: 'Bạn',
    playerEscrow: amount,
    bidCount: listing.bidCount + 1,
    endsAt: Math.max(listing.endsAt, now + MARKET.antiSnipeSec * 1000),
  };
  const next = adjustPlayer(
    { ...state, listings: state.listings.map((item) => (item.id === listingId ? updated : item)) },
    -amount,
  );
  return done(next, [
    { type: 'toast', message: `Đã trả ${formatMoney(amount)} (ký quỹ). Bạn đang dẫn đầu!`, tone: 'info' },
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
  next = {
    ...next,
    stats: { ...next.stats, totalSales: next.stats.totalSales + offer.price, offersAccepted: next.stats.offersAccepted + 1 },
  };
  next = logTx(next, 'offer', `Bán ${formatPercent(offer.sharePercent)} ${offer.poiName} cho ${offer.buyerName}`, offer.price);
  next = grantXp(next, offer.price * PROGRESSION.xpPerDollarSpent, events);
  events.unshift(
    { type: 'toast', message: `Chốt deal ${formatMoney(offer.price)} với ${offer.buyerName}!`, tone: 'success' },
    { type: 'sound', sound: 'coin' },
  );
  return done(next, events);
}

export const rejectOffer = (state: GameState, offerId: string): ActionResult =>
  done({ ...state, offers: state.offers.filter((item) => item.id !== offerId) }, [{ type: 'sound', sound: 'click' }]);

/* --------------------------- Kỹ năng, két, di chuyển --------------------------- */

export function upgradeSkill(state: GameState, skillId: SkillId): ActionResult {
  const skill = SKILLS.find((item) => item.id === skillId);
  const level = state.player.skills[skillId];
  if (!skill || level >= skill.maxLevel) return fail(state, 'Kỹ năng đã đạt cấp tối đa.');
  const cost = skillCost(skill, level);
  if (cost > state.player.gold) return fail(state, `Cần ${cost} 🪙 để nâng cấp.`);
  const events: GameEvent[] = [];
  let next: GameState = {
    ...state,
    player: { ...state.player, gold: state.player.gold - cost, skills: { ...state.player.skills, [skillId]: level + 1 } },
  };
  next = logTx(next, 'skill', `${skill.name} lên Lv.${level + 1}`, 0, -cost);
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
  next = grantXp(next, amount * PROGRESSION.xpPerDollarCollected, events);
  events.unshift({ type: 'toast', message: `+${formatMoney(amount)} tiền thuê`, tone: 'success' }, { type: 'sound', sound: 'coin' });
  return done(next, events);
}

export function moveStation(state: GameState, position: LatLng, cost: number): ActionResult {
  if (!isInServiceArea(position)) return fail(state, `Game chỉ hoạt động trong ${REGION_NAME}.`);
  if (cost > state.player.cash) return fail(state, `Cần ${formatMoney(cost)} để di chuyển xa như vậy.`);
  let next: GameState = { ...state, player: { ...state.player, cash: state.player.cash - cost, position } };
  if (cost > 0) next = logTx(next, 'move', 'Di chuyển trạm quản lý', -cost);
  return done(next, [
    { type: 'toast', message: cost > 0 ? `Đã di chuyển (phí ${formatMoney(cost)})` : 'Đã di chuyển trạm quản lý', tone: 'info' },
    { type: 'sound', sound: 'click' },
  ]);
}

/* ---------------------------------- Tick ---------------------------------- */

function accrueIncome(state: GameState, now: number, events: GameEvent[]): GameState {
  const { player, properties, lastTick } = state;
  const gapSec = (now - lastTick) / 1000;

  if (gapSec > TIME.offlineThresholdSec) {
    const window = offlineWindow(lastTick, now);
    const flow = accruedCashFlow(properties, player.skills, window.from, now);
    if (flow.net <= 0) return state;
    let next: GameState = {
      ...state,
      player: { ...player, cash: player.cash + flow.net },
      stats: {
        ...state.stats,
        totalRent: state.stats.totalRent + flow.rent,
        totalMaintenance: state.stats.totalMaintenance + flow.maintenance,
      },
    };
    next = logTx(next, 'rent', 'Thu nhập khi vắng mặt', flow.net);
    events.push({ type: 'offline', report: { seconds: window.seconds, ...flow } }, { type: 'sound', sound: 'coin' });
    return next;
  }

  for (const owned of Object.values(properties)) {
    if (owned.paperworkEndsAt > lastTick && owned.paperworkEndsAt <= now) {
      events.push(
        { type: 'toast', message: `✅ Hoàn tất giấy tờ: ${owned.poi.name} bắt đầu thu tiền thuê`, tone: 'success' },
        { type: 'sound', sound: 'notify' },
      );
    }
  }

  const flow = accruedCashFlow(properties, player.skills, lastTick, now);
  const capacity = vaultCapacity(portfolioCashFlow(properties, player.skills, now).net, player.skills.tycoon);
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

function resolveListing(state: GameState, listing: MarketListing, now: number, events: GameEvent[]): GameState {
  const { poi, sharePercent, currentBid } = listing;
  let next = state;

  if (!listing.isPlayerListing) {
    if (listing.leader !== 'player') return next;
    if (!next.properties[poi.id] && ownedCount(next) >= maxProperties(next)) {
      next = adjustPlayer(next, listing.playerEscrow);
      events.push({ type: 'toast', message: `Danh mục đầy – hoàn tiền phiên ${poi.name}.`, tone: 'error' });
      return next;
    }
    next = addShares(next, resolvePoi(next, poi), sharePercent, currentBid, now + paperworkSeconds(currentBid) * 1000);
    next = setAiOwnership(next, poi, -sharePercent);
    next = {
      ...next,
      stats: { ...next.stats, totalInvested: next.stats.totalInvested + currentBid, auctionsWon: next.stats.auctionsWon + 1 },
    };
    next = logTx(next, 'auction', `Thắng đấu giá ${formatPercent(sharePercent)} ${poi.name}`, -currentBid);
    events.push(
      { type: 'toast', message: `🏆 Thắng đấu giá ${poi.name}!`, tone: 'gold' },
      { type: 'sound', sound: 'levelUp' },
    );
    return grantXp(next, currentBid * PROGRESSION.xpPerDollarSpent, events);
  }

  if (listing.leader === 'ai' && currentBid >= listing.reservePrice) {
    next = adjustPlayer(next, currentBid);
    next = setAiOwnership(next, poi, sharePercent);
    next = { ...next, stats: { ...next.stats, totalSales: next.stats.totalSales + currentBid } };
    next = logTx(next, 'auction', `Bán đấu giá ${formatPercent(sharePercent)} ${poi.name} cho ${listing.leaderName}`, currentBid);
    events.push(
      { type: 'toast', message: `🔨 Đã bán ${poi.name} giá ${formatMoney(currentBid)}!`, tone: 'success' },
      { type: 'sound', sound: 'coin' },
    );
    return grantXp(next, currentBid * PROGRESSION.xpPerDollarSpent, events);
  }

  const returnedValue = (propertyValue(poi, listing.upgrades) * sharePercent) / 100;
  next = addShares(next, resolvePoi(next, poi), sharePercent, returnedValue, now, listing.upgrades);
  events.push({ type: 'toast', message: `Phiên ${poi.name} không đạt giá sàn – cổ phần đã trả lại.`, tone: 'info' });
  return next;
}

function runAiBidding(listing: MarketListing, now: number, rng: Rng, events: GameEvent[]): { listing: MarketListing; refund: number } {
  const counterChance = listing.isPlayerListing ? MARKET.aiCounterChancePlayerListing : MARKET.aiCounterChanceAiListing;
  const chance = listing.leader === 'ai' ? counterChance : MARKET.aiBidChancePerSec;
  if (rng() > chance) return { listing, refund: 0 };
  const bid = nextAiBid(listing, rng);
  if (bid === null) return { listing, refund: 0 };
  const refund = listing.leader === 'player' ? listing.playerEscrow : 0;
  if (refund > 0) {
    events.push(
      { type: 'toast', message: `⚠️ Bị trả giá cao hơn tại ${listing.poi.name} – đã hoàn ký quỹ.`, tone: 'error' },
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
      endsAt: Math.max(listing.endsAt, now + MARKET.antiSnipeSec * 1000),
    },
  };
}

function updateMarket(state: GameState, now: number, pois: PropertyPOI[], rng: Rng, events: GameEvent[]): GameState {
  let next: GameState = { ...state, listings: [] };
  const active: MarketListing[] = [];
  let refunds = 0;

  for (const listing of state.listings) {
    if (listing.endsAt <= now) {
      next = resolveListing(next, listing, now, events);
      continue;
    }
    const result = runAiBidding(listing, now, rng, events);
    refunds += result.refund;
    active.push(result.listing);
  }
  next = adjustPlayer({ ...next, listings: active }, refunds);

  const aiListings = active.filter((listing) => !listing.isPlayerListing).length;
  const shouldSpawn = aiListings < MARKET.minListings || (aiListings < MARKET.maxListings && rng() < 0.02);
  if (!shouldSpawn) return next;
  const listed = new Set(active.map((listing) => listing.poi.id));
  const candidates = pois.map((poi) => resolvePoi(next, poi)).filter((poi) => poi.aiOwnedPercent >= 2 && !listed.has(poi.id));
  if (candidates.length === 0) return next;
  const created = createAiListing(candidates[Math.floor(rng() * candidates.length)], rng, now);
  return created ? { ...next, listings: [...next.listings, created] } : next;
}

function updateOffers(state: GameState, now: number, rng: Rng, events: GameEvent[]): GameState {
  const offers = state.offers.filter((offer) => offer.expiresAt > now && state.properties[offer.propertyId]);
  let next: GameState = offers.length === state.offers.length ? state : { ...state, offers };
  if (now < next.nextOfferAt) return next;
  const nextOfferAt = now + randomInt(rng, MARKET.offerMinIntervalSec, MARKET.offerMaxIntervalSec) * 1000;
  const eligible = Object.values(next.properties).filter(
    (owned) => !isPaperworkPending(owned, now) && !next.offers.some((offer) => offer.propertyId === owned.poi.id),
  );
  if (eligible.length === 0 || next.offers.length >= MARKET.maxOffers) return { ...next, nextOfferAt };
  const offer = createAiOffer(eligible[Math.floor(rng() * eligible.length)], rng, now);
  events.push(
    { type: 'toast', message: `📩 ${offer.buyerName} muốn mua ${offer.poiName} giá ${formatMoney(offer.price)}`, tone: 'gold' },
    { type: 'sound', sound: 'notify' },
  );
  next = { ...next, nextOfferAt, offers: [...next.offers, offer] };
  return next;
}

export function tick(state: GameState, now: number, pois: PropertyPOI[], rng: Rng): ActionResult {
  const events: GameEvent[] = [];
  let next = accrueIncome(state, now, events);
  next = { ...next, lastTick: now };
  next = updateMarket(next, now, pois, rng, events);
  next = updateOffers(next, now, rng, events);
  return done(next, events);
}
