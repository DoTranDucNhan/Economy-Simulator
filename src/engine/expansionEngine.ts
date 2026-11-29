import { DAY_MS, TIER_STYLES, TIME, type CategoryTier } from '../config/balance';
import {
  BANK,
  PARTNER_NAMES,
  CORPORATION,
  COUNTRY_MAP,
  COURSE_MAP,
  EXECUTIVES,
  FAMILY,
  GOSSIP_POSTS,
  INTERNATIONAL_BONUS,
  LAND_BOOM,
  NEWS_SOURCES,
  SOCIAL,
  STOCK_MAP,
  STOCK_NEWS,
  STOCK_RULES,
  STOCKS,
  TAX,
  VISA,
  VISA_TYPES,
  type CountryBuff,
} from '../config/expansionData';
import type {
  Child,
  CountryId,
  ExpansionState,
  MarketContext,
  StockId,
  StockQuote,
  TaxRecord,
  VisaType,
} from '../types/expansion';
import type { GameEvent, GameState, PlayerProfile, Rng } from '../types/game';
import { clamp, formatPercent, formatVnd, roundTo } from '../utils/format';
import { pick, randomBetween, randomInt, uid } from '../utils/random';
import { portfolioCashFlow, portfolioValue, vaultCapacity } from './economy';
import { ageAt, isBirthday } from './profile';
import {
  addMilestone,
  addPost,
  adjustCredit,
  adjustInfluence,
  adjustPlayer,
  logTx,
  recordTaxable,
} from './stateHelpers';

const pad = (value: number) => value.toString().padStart(2, '0');
export const isoDate = (time: number) => {
  const date = new Date(time);
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
};
const periodLabel = (time: number) => {
  const date = new Date(time);
  return `${pad(date.getUTCMonth() + 1)}/${date.getUTCFullYear()}`;
};

/* ------------------------------ Khởi tạo state ------------------------------ */

function createStockQuotes(): Record<StockId, StockQuote> {
  return Object.fromEntries(
    STOCKS.map((stock) => [stock.id, { id: stock.id, price: stock.startPrice, history: [stock.startPrice], trend: 0, trendDays: 0 }]),
  ) as Record<StockId, StockQuote>;
}

export function createExpansionState(profile: PlayerProfile, gameTime: number): ExpansionState {
  const married = profile.maritalStatus === 'married';
  return {
    passport: { applications: [], stamps: [], visaScore: 0, rejections: 0 },
    bank: { deposits: [], loans: [], onTimePayments: 0 },
    stocks: { quotes: createStockQuotes(), holdings: {}, realizedGains: 0, dividendsReceived: 0 },
    tax: { periodIncome: 0, records: [], onTimeCount: 0, totalPaid: 0 },
    corporation: null,
    landBoom: null,
    nextBoomAt: gameTime + LAND_BOOM.everyDays * DAY_MS,
    education: { active: null, completed: profile.education === 'mba' ? ['mba'] : [] },
    family: {
      relationship: married ? 'married' : 'single',
      partnerName: married ? pick(Math.random, PARTNER_NAMES[profile.gender === 'female' ? 'female' : 'male']) : '',
      relationshipSince: gameTime,
      children: [],
      lifestyle: 'standard',
      happiness: 60,
    },
    social: { posts: [], influence: 0, lastPostAt: 0 },
  };
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const arrayOr = <T,>(value: unknown, fallback: T[]): T[] => (Array.isArray(value) ? (value as T[]) : fallback);

/** Merge sâu dữ liệu mở rộng của save (có thể thiếu hoặc từ bản cũ) với giá trị mặc định. */
export function mergeExpansion(raw: unknown, profile: PlayerProfile, gameTime: number): ExpansionState {
  const base = createExpansionState(profile, gameTime);
  if (!isObject(raw)) return base;
  const data = raw as Partial<ExpansionState>;
  const quotes = { ...base.stocks.quotes };
  if (isObject(data.stocks) && isObject(data.stocks.quotes)) {
    for (const id of Object.keys(quotes) as StockId[]) {
      const quote = (data.stocks.quotes as Record<string, StockQuote>)[id];
      if (quote && typeof quote.price === 'number') quotes[id] = { ...quotes[id], ...quote };
    }
  }
  return {
    passport: { ...base.passport, ...data.passport, applications: arrayOr(data.passport?.applications, []), stamps: arrayOr(data.passport?.stamps, []) },
    bank: { ...base.bank, ...data.bank, deposits: arrayOr(data.bank?.deposits, []), loans: arrayOr(data.bank?.loans, []) },
    stocks: { ...base.stocks, ...data.stocks, quotes, holdings: isObject(data.stocks?.holdings) ? data.stocks.holdings : {} },
    tax: { ...base.tax, ...data.tax, records: arrayOr(data.tax?.records, []) },
    corporation: isObject(data.corporation) ? (data.corporation as unknown as ExpansionState['corporation']) : null,
    landBoom: isObject(data.landBoom) ? (data.landBoom as unknown as ExpansionState['landBoom']) : null,
    nextBoomAt: typeof data.nextBoomAt === 'number' ? data.nextBoomAt : base.nextBoomAt,
    education: { ...base.education, ...data.education, completed: arrayOr(data.education?.completed, base.education.completed) },
    family: { ...base.family, ...data.family, children: arrayOr(data.family?.children, []) },
    social: { ...base.social, ...data.social, posts: arrayOr(data.social?.posts, []) },
  };
}

/* ------------------------------ Chỉ số dẫn xuất ------------------------------ */

export const hasCourse = (state: GameState, id: keyof typeof COURSE_MAP) => state.expansion.education.completed.includes(id);

/** Tổng buff từ các quốc gia đã có visa (mỗi quốc gia tính một lần). */
export function countryBuffs(state: GameState): Required<CountryBuff> {
  const countries = new Set(state.expansion.passport.stamps.map((stamp) => stamp.country));
  const total = { rentBonus: 0, maintenanceCut: 0, investBonus: 0, savingsBonus: 0, taxCut: 0 };
  for (const id of countries) {
    const buff = COUNTRY_MAP[id].buff;
    total.rentBonus += buff.rentBonus ?? 0;
    total.maintenanceCut += buff.maintenanceCut ?? 0;
    total.investBonus += buff.investBonus ?? 0;
    total.savingsBonus += buff.savingsBonus ?? 0;
    total.taxCut += buff.taxCut ?? 0;
  }
  return total;
}

export function influenceRentBonus(influence: number): number {
  if (influence <= 0) return 0;
  return SOCIAL.minRentBonus + (SOCIAL.maxRentBonus - SOCIAL.minRentBonus) * Math.min(1, influence / 100);
}

export const childrenAbroad = (state: GameState) =>
  state.expansion.corporation ? state.expansion.family.children.filter((child) => child.studiedAbroad).length : 0;

/** Lợi nhuận đầu tư (cổ tức, lãi cổ phiếu, lãi USD) cộng thêm. */
export const investBonus = (state: GameState) =>
  countryBuffs(state).investBonus + (hasCourse(state, 'international') ? INTERNATIONAL_BONUS : 0);

export function activeBoomTier(state: GameState, time = state.clock.gameTime): CategoryTier | null {
  const boom = state.expansion.landBoom;
  return boom && time >= boom.startsAt && time < boom.endsAt ? boom.tier : null;
}

/** Ngữ cảnh thị trường hiện tại: CPI + mọi buff từ Visa, khoá học, sức ảnh hưởng, CFO, sốt đất. */
export function marketContext(state: GameState): MarketContext {
  const buffs = countryBuffs(state);
  const corp = state.expansion.corporation;
  const rentBonus =
    buffs.rentBonus +
    influenceRentBonus(state.expansion.social.influence) +
    (hasCourse(state, 'international') ? INTERNATIONAL_BONUS : 0) +
    childrenAbroad(state) * CORPORATION.childAbroadRentBonus;
  const cfoCut = corp?.executives.cfo ? CORPORATION.cfoMaintenanceCut : 0;
  return {
    cpi: state.macro.cpi,
    rentBonus,
    maintenanceCut: 1 - (1 - cfoCut) * (1 - buffs.maintenanceCut),
    boomTier: activeBoomTier(state),
  };
}

export function visaChance(state: GameState, country: CountryId, type: VisaType, worth: number): number {
  if (type === 'investor' && worth < COUNTRY_MAP[country].investorMinWorth) return 0;
  const { profile, player, expansion } = state;
  const credit = (profile.creditScore - 600) / 800;
  const wealth = Math.min(0.2, Math.max(0, Math.log10(Math.max(worth, 1) / 1e9)) * 0.1);
  const dollars = Math.min(0.15, (player.usd / 20_000) * 0.15);
  const language = hasCourse(state, 'language') ? VISA.languageBonus : 0;
  const tax = Math.min(TAX.maxVisaBonus, expansion.tax.onTimeCount * TAX.visaBonusPerOnTime);
  return clamp(VISA_TYPES[type].baseChance + credit + wealth + dollars + language + tax, VISA.minChance, VISA.maxChance);
}

export function taxRate(state: GameState): number {
  const cfo = state.expansion.corporation?.executives.cfo ? TAX.cfoCut : 0;
  const accountant = TAX.accountantCutPerLevel * (state.player.skills.accountant - 1);
  return TAX.rate * (1 - cfo) * (1 - accountant) * (1 - countryBuffs(state).taxCut);
}

export const loanRate = (creditScore: number) =>
  BANK.loanMaxRate - ((creditScore - 300) / 550) * (BANK.loanMaxRate - BANK.loanMinRate);

export function loanLimit(state: GameState, ctx: MarketContext): number {
  const used = state.expansion.bank.loans.reduce((sum, loan) => sum + loan.balance, 0);
  return Math.max(0, portfolioValue(state.properties, ctx) * BANK.loanLtv - used);
}

export function monthlyPayment(principal: number, annualRate: number, months: number): number {
  const r = annualRate / 12;
  return r === 0 ? principal / months : (principal * r) / (1 - Math.pow(1 + r, -months));
}

export const childAge = (child: Child, time: number) => ageAt(isoDate(child.birthTime), time);

export function familyMembers(state: GameState): number {
  const family = state.expansion.family;
  return 1 + (family.relationship === 'married' ? 1 : 0) + family.children.filter((child) => !child.studiedAbroad).length;
}

export const monthlyLivingCost = (state: GameState) =>
  FAMILY.lifestyle[state.expansion.family.lifestyle].perMember * familyMembers(state) * state.macro.cpi;

export function monthlyPayroll(state: GameState): number {
  const corp = state.expansion.corporation;
  if (!corp) return 0;
  return (Object.keys(EXECUTIVES) as (keyof typeof EXECUTIVES)[]).reduce(
    (sum, role) => sum + (corp.executives[role] ? EXECUTIVES[role].salary * state.macro.cpi : 0),
    0,
  );
}

export const stockSignal = (quote: StockQuote): 'up' | 'down' | 'flat' =>
  quote.trendDays > 0 && quote.trend > 0 ? 'up' : quote.trendDays > 0 && quote.trend < 0 ? 'down' : 'flat';

/* ------------------------------ Mỗi nhịp tick ------------------------------ */

/** CEO tự thu tiền thuê khi két đầy trên 80%. */
export function applyCeoAutoCollect(state: GameState, ctx: MarketContext, events: GameEvent[]): GameState {
  if (!state.expansion.corporation?.executives.ceo) return state;
  const net = portfolioCashFlow(state.properties, state.player.skills, state.clock.gameTime, ctx).net;
  const capacity = vaultCapacity(net, state.player.skills.tycoon);
  const amount = Math.floor(state.player.vault);
  if (amount < 1 || state.player.vault < capacity * CORPORATION.ceoAutoCollectRatio) return state;
  const next = logTx({ ...state, player: { ...state.player, cash: state.player.cash + amount, vault: state.player.vault - amount } }, 'rent', 'CEO tự thu tiền thuê', amount);
  events.push({ type: 'toast', message: `CEO đã thu ${formatVnd(amount, true)} tiền thuê`, tone: 'success' }, { type: 'sound', sound: 'coin' });
  return next;
}

/* ------------------------------ Xử lý theo ngày ------------------------------ */

function processVisas(state: GameState, dayTime: number, rng: Rng, events: GameEvent[]): GameState {
  const { passport } = state.expansion;
  const decided = passport.applications.filter((app) => app.decidesAt <= dayTime);
  if (decided.length === 0) return state;
  let next: GameState = {
    ...state,
    expansion: { ...state.expansion, passport: { ...passport, applications: passport.applications.filter((app) => app.decidesAt > dayTime) } },
  };
  for (const app of decided) {
    const country = COUNTRY_MAP[app.country];
    const visa = VISA_TYPES[app.type];
    const current = next.expansion.passport;
    if (rng() < app.chance) {
      const stamp = { id: uid('visa'), country: app.country, type: app.type, issuedAt: dayTime };
      next = { ...next, expansion: { ...next.expansion, passport: { ...current, stamps: [...current.stamps, stamp], visaScore: current.visaScore + visa.score } } };
      next = addMilestone(next, `Đậu visa ${visa.label} ${country.name} – sẵn sàng mở rộng`, `visa-${app.country}-${app.type}`);
      events.push({ type: 'toast', message: `Đậu visa ${visa.label} ${country.name}! ${country.buffLabel}`, tone: 'gold' }, { type: 'sound', sound: 'levelUp' });
    } else {
      next = { ...next, expansion: { ...next.expansion, passport: { ...current, rejections: current.rejections + 1 } } };
      events.push({ type: 'toast', message: `Hồ sơ visa ${visa.label} ${country.name} bị từ chối.`, tone: 'error' }, { type: 'sound', sound: 'error' });
    }
  }
  return next;
}

function processDeposits(state: GameState, dayTime: number, events: GameEvent[]): GameState {
  const { bank } = state.expansion;
  const matured = bank.deposits.filter((deposit) => deposit.maturesAt <= dayTime);
  if (matured.length === 0) return state;
  let next: GameState = { ...state, expansion: { ...state.expansion, bank: { ...bank, deposits: bank.deposits.filter((d) => d.maturesAt > dayTime) } } };
  const bonus = investBonus(state);
  for (const deposit of matured) {
    const interest = deposit.principal * deposit.rate * (deposit.termDays / 365) * (deposit.currency === 'usd' ? 1 + bonus : 1);
    const isUsd = deposit.currency === 'usd';
    next = adjustPlayer(next, isUsd ? 0 : deposit.principal + interest, isUsd ? deposit.principal + interest : 0);
    next = logTx(next, 'bank', `Đáo hạn tiết kiệm ${deposit.termDays} ngày`, isUsd ? 0 : deposit.principal + interest, isUsd ? deposit.principal + interest : 0);
    next = recordTaxable(next, isUsd ? interest * next.macro.usdRate : interest);
    events.push({ type: 'toast', message: `Sổ tiết kiệm ${deposit.termDays} ngày đáo hạn – đã cộng gốc & lãi`, tone: 'success' });
  }
  return next;
}

function processLoans(state: GameState, dayTime: number, events: GameEvent[]): GameState {
  let next = state;
  for (const loan of state.expansion.bank.loans) {
    if (loan.nextDueAt > dayTime) continue;
    const interest = (loan.balance * loan.rate) / 12;
    const payment = Math.min(loan.monthlyPayment, loan.balance + interest);
    const bank = next.expansion.bank;
    if (next.player.cash >= payment) {
      const balance = Math.max(0, loan.balance - (payment - interest));
      const paymentsLeft = loan.paymentsLeft - 1;
      const finished = paymentsLeft <= 0 || balance < 1000;
      const loans = finished
        ? bank.loans.filter((item) => item.id !== loan.id)
        : bank.loans.map((item) => (item.id === loan.id ? { ...item, balance, paymentsLeft, nextDueAt: loan.nextDueAt + BANK.loanCycleDays * DAY_MS } : item));
      next = adjustPlayer({ ...next, expansion: { ...next.expansion, bank: { ...bank, loans, onTimePayments: bank.onTimePayments + 1 } } }, -payment);
      next = adjustCredit(next, 2);
      next = logTx(next, 'bank', finished ? 'Tất toán khoản vay thế chấp' : 'Trả góp khoản vay thế chấp', -payment);
      if (finished) events.push({ type: 'toast', message: 'Đã tất toán khoản vay – điểm tín dụng tăng!', tone: 'success' });
    } else {
      const penalty = payment * BANK.latePenalty;
      const loans = bank.loans.map((item) =>
        item.id === loan.id
          ? { ...item, balance: item.balance + penalty, missedPayments: item.missedPayments + 1, nextDueAt: dayTime + BANK.graceDays * DAY_MS }
          : item,
      );
      next = adjustCredit({ ...next, expansion: { ...next.expansion, bank: { ...bank, loans } } }, -20);
      events.push(
        { type: 'toast', message: `Quá hạn trả nợ! Phạt ${formatVnd(penalty, true)} và trừ 20 điểm tín dụng.`, tone: 'error' },
        { type: 'sound', sound: 'error' },
      );
    }
  }
  return next;
}

function processStocks(state: GameState, dayTime: number, rng: Rng, events: GameEvent[]): GameState {
  const stocks = state.expansion.stocks;
  const quotes = { ...stocks.quotes };
  for (const config of STOCKS) {
    const quote = quotes[config.id];
    const trend = quote.trendDays > 0 ? quote.trend : 0;
    const change = clamp(config.drift / 365 + trend + randomBetween(rng, -config.volatility, config.volatility), -STOCK_RULES.dailyLimit, STOCK_RULES.dailyLimit);
    const price = Math.max(1000, roundTo(quote.price * (1 + change), STOCK_RULES.priceTick));
    quotes[config.id] = {
      ...quote,
      price,
      history: [...quote.history, price].slice(-(STOCK_RULES.historyDays + 1)),
      trendDays: Math.max(0, quote.trendDays - 1),
      trend: quote.trendDays > 1 ? quote.trend : 0,
    };
  }
  let next: GameState = { ...state, expansion: { ...state.expansion, stocks: { ...stocks, quotes } } };

  const dayNumber = Math.floor((dayTime - TIME.startDate) / DAY_MS);
  if (dayNumber > 0 && dayNumber % STOCK_RULES.dividendEveryDays === 0) {
    const bonus = investBonus(state);
    const dividend = Object.entries(next.expansion.stocks.holdings).reduce((sum, [id, holding]) => {
      const config = STOCK_MAP[id as StockId];
      return sum + (holding?.shares ?? 0) * quotes[config.id].price * (config.dividendYield / 12) * (1 + bonus);
    }, 0);
    if (dividend > 0) {
      const amount = Math.round(dividend);
      next = adjustPlayer(next, amount);
      next = { ...next, expansion: { ...next.expansion, stocks: { ...next.expansion.stocks, dividendsReceived: next.expansion.stocks.dividendsReceived + amount } } };
      next = recordTaxable(logTx(next, 'stock', 'Nhận cổ tức cổ phiếu', amount), amount);
      events.push({ type: 'toast', message: `Nhận cổ tức ${formatVnd(amount, true)}`, tone: 'success' }, { type: 'sound', sound: 'coin' });
    }
  }
  return next;
}

function processNews(state: GameState, rng: Rng): GameState {
  let next = state;
  if (rng() < SOCIAL.stockNewsChance) {
    const config = pick(rng, STOCKS);
    const up = rng() < 0.55;
    const template = pick(rng, up ? STOCK_NEWS.up : STOCK_NEWS.down);
    const text = template.replace('{name}', config.name).replace(/\{id\}/g, config.id).replace('{sector}', config.sector);
    const stocks = next.expansion.stocks;
    const quote = { ...stocks.quotes[config.id], trend: up ? STOCK_RULES.newsTrend : -STOCK_RULES.newsTrend, trendDays: randomInt(rng, 3, 6) };
    next = { ...next, expansion: { ...next.expansion, stocks: { ...stocks, quotes: { ...stocks.quotes, [config.id]: quote } } } };
    next = addPost(next, { kind: 'stock', author: pick(rng, NEWS_SOURCES), text, stockId: config.id });
  }
  if (rng() < SOCIAL.gossipChance) next = addPost(next, { kind: 'gossip', author: pick(rng, NEWS_SOURCES), text: pick(rng, GOSSIP_POSTS) });
  return adjustInfluence(next, -SOCIAL.dailyDecay);
}

function processLandBoom(state: GameState, dayTime: number, rng: Rng, events: GameEvent[]): GameState {
  const { landBoom, nextBoomAt } = state.expansion;
  if (landBoom && dayTime >= landBoom.endsAt) {
    events.push({ type: 'toast', message: `Cơn sốt đất ${TIER_STYLES[landBoom.tier].label} đã hạ nhiệt.`, tone: 'info' });
    return { ...state, expansion: { ...state.expansion, landBoom: null, nextBoomAt: landBoom.startsAt + LAND_BOOM.everyDays * DAY_MS } };
  }
  if (landBoom && dayTime >= landBoom.startsAt && dayTime < landBoom.startsAt + DAY_MS) {
    events.push({ type: 'toast', message: `Sốt đất ${TIER_STYLES[landBoom.tier].label}: +15% giá trị & tiền thuê trong 15 ngày!`, tone: 'gold' }, { type: 'sound', sound: 'notify' });
  }
  if (landBoom || dayTime < nextBoomAt - LAND_BOOM.noticeDays * DAY_MS) return state;
  const tier = randomInt(rng, 1, 4) as CategoryTier;
  const boom = { tier, announcedAt: dayTime, startsAt: nextBoomAt, endsAt: nextBoomAt + LAND_BOOM.durationDays * DAY_MS };
  const next = { ...state, expansion: { ...state.expansion, landBoom: boom } };
  return addPost(next, {
    kind: 'boom',
    author: pick(rng, NEWS_SOURCES),
    text: `Dự báo: nhóm BĐS "${TIER_STYLES[tier].label}" sắp sốt đất trong ${LAND_BOOM.noticeDays} ngày tới – giá trị & tiền thuê có thể tăng 15%.`,
  });
}

function processEducation(state: GameState, dayTime: number, events: GameEvent[]): GameState {
  const { active, completed } = state.expansion.education;
  if (!active || active.endsAt > dayTime) return state;
  const course = COURSE_MAP[active.courseId];
  const next = { ...state, expansion: { ...state.expansion, education: { active: null, completed: [...completed, active.courseId] } } };
  events.push({ type: 'toast', message: `Hoàn thành khoá ${course.name}: ${course.benefit}`, tone: 'gold' }, { type: 'sound', sound: 'levelUp' });
  return addMilestone(next, `Tốt nghiệp khoá ${course.name}`, `course-${course.id}`);
}

function processChildren(state: GameState, dayTime: number): GameState {
  let next = state;
  for (const child of state.expansion.family.children) {
    if (isBirthday(isoDate(child.birthTime), dayTime) && childAge(child, dayTime) === FAMILY.abroadAge) {
      next = addMilestone(next, `Con ${child.name} tròn 18 tuổi – sẵn sàng du học`, `child-18-${child.id}`);
    }
  }
  return next;
}

function processOverdueTaxes(state: GameState, dayTime: number, events: GameEvent[]): GameState {
  const tax = state.expansion.tax;
  const overdue = tax.records.filter((record) => record.status === 'due' && record.dueAt <= dayTime);
  if (overdue.length === 0) return state;
  const records = tax.records.map((record) =>
    overdue.some((item) => item.id === record.id) ? { ...record, status: 'overdue' as const, amount: Math.round(record.amount * (1 + TAX.latePenalty)) } : record,
  );
  events.push({ type: 'toast', message: `Quá hạn nộp thuế! Phạt ${formatPercent(TAX.latePenalty * 100, 0)} và trừ điểm tín dụng.`, tone: 'error' }, { type: 'sound', sound: 'error' });
  return adjustCredit({ ...state, expansion: { ...state.expansion, tax: { ...tax, records } } }, TAX.lateCredit * overdue.length);
}

/** Chốt sổ cuối tháng: hoá đơn thuế, lương nhân sự, chi phí gia đình, bản tin vĩ mô. */
function processMonthEnd(state: GameState, dayTime: number, events: GameEvent[]): GameState {
  const closedPeriod = periodLabel(dayTime - DAY_MS);
  let next = state;

  const tax = next.expansion.tax;
  if (tax.periodIncome > 0) {
    const rate = taxRate(next);
    const record: TaxRecord = {
      id: uid('tax'),
      period: closedPeriod,
      taxableIncome: Math.round(tax.periodIncome),
      rate,
      amount: Math.round(tax.periodIncome * rate),
      issuedAt: dayTime,
      dueAt: dayTime + TAX.dueDays * DAY_MS,
      status: 'due',
    };
    next = { ...next, expansion: { ...next.expansion, tax: { ...tax, periodIncome: 0, records: [record, ...tax.records].slice(0, 36) } } };
    events.push({ type: 'toast', message: `Hoá đơn thuế tháng ${closedPeriod}: ${formatVnd(record.amount, true)} – hạn ${TAX.dueDays} ngày`, tone: 'info' }, { type: 'sound', sound: 'notify' });
  }

  const payroll = monthlyPayroll(next);
  const corp = next.expansion.corporation;
  if (corp && payroll > 0) {
    if (next.player.cash >= payroll) {
      next = logTx(adjustPlayer(next, -payroll), 'corporation', `Trả lương nhân sự ${corp.name}`, -payroll);
      next = { ...next, expansion: { ...next.expansion, corporation: { ...corp, salariesPaid: corp.salariesPaid + payroll } } };
    } else {
      next = { ...next, expansion: { ...next.expansion, corporation: { ...corp, executives: { ceo: false, cfo: false } } } };
      events.push({ type: 'toast', message: 'Không đủ tiền trả lương – CEO/CFO đã nghỉ việc.', tone: 'error' });
    }
  }

  const living = monthlyLivingCost(next);
  const family = next.expansion.family;
  const lifestyle = FAMILY.lifestyle[family.lifestyle];
  if (next.player.cash >= living) {
    next = logTx(adjustPlayer(next, -living), 'family', `Chi phí sinh hoạt ${lifestyle.label}`, -living);
    next = { ...next, expansion: { ...next.expansion, family: { ...family, happiness: Math.min(100, family.happiness + lifestyle.happiness) } } };
    next = adjustInfluence(next, lifestyle.influence);
  } else {
    next = { ...next, expansion: { ...next.expansion, family: { ...family, happiness: Math.max(0, family.happiness + FAMILY.unpaidHappiness) } } };
    events.push({ type: 'toast', message: 'Không đủ tiền chi tiêu gia đình – chỉ số hạnh phúc giảm.', tone: 'error' });
  }

  return addPost(next, {
    kind: 'macro',
    author: 'Tổng cục Thống kê (mô phỏng)',
    text: `Tổng kết tháng ${closedPeriod}: lạm phát ${formatPercent(next.macro.inflationRate * 100, 2)}/năm, CPI ${next.macro.cpi.toFixed(3)}, tỉ giá USD ${formatVnd(next.macro.usdRate)}.`,
  });
}

/** Toàn bộ sự kiện mở rộng diễn ra khi lịch game sang một ngày mới. */
export function runExpansionDay(state: GameState, dayTime: number, rng: Rng, events: GameEvent[]): GameState {
  let next = processVisas(state, dayTime, rng, events);
  next = processDeposits(next, dayTime, events);
  next = processLoans(next, dayTime, events);
  next = processStocks(next, dayTime, rng, events);
  next = processNews(next, rng);
  next = processLandBoom(next, dayTime, rng, events);
  next = processEducation(next, dayTime, events);
  next = processChildren(next, dayTime);
  next = processOverdueTaxes(next, dayTime, events);
  if (new Date(dayTime).getUTCDate() === 1) next = processMonthEnd(next, dayTime, events);
  return next;
}
