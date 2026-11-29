import { DAY_MS } from '../config/balance';
import {
  BANK,
  CHILD_NAMES,
  CORPORATION,
  COUNTRY_MAP,
  COURSE_MAP,
  EMBLEMS,
  EXECUTIVES,
  FAMILY,
  PARTNER_NAMES,
  SOCIAL,
  STOCK_MAP,
  STOCK_RULES,
  VISA,
  VISA_TYPES,
} from '../config/expansionData';
import type { CorpEmblem, CountryId, CourseId, Currency, ExecutiveRole, Lifestyle, StockId, VisaType } from '../types/expansion';
import type { ActionResult, GameState, Rng } from '../types/game';
import { formatPercent, formatUsd, formatVnd } from '../utils/format';
import { pick, randomInt, uid } from '../utils/random';
import { netWorth } from './economy';
import {
  childAge,
  countryBuffs,
  hasCourse,
  investBonus,
  loanLimit,
  loanRate,
  marketContext,
  monthlyPayment,
  visaChance,
} from './expansionEngine';
import {
  addMilestone,
  addPost,
  adjustCredit,
  adjustInfluence,
  adjustPlayer,
  done,
  fail,
  gameNow,
  logTx,
  recordTaxable,
} from './stateHelpers';

type Patch<K extends keyof GameState['expansion']> = Partial<GameState['expansion'][K]>;

function patchExpansion<K extends keyof GameState['expansion']>(state: GameState, key: K, patch: Patch<K>): GameState {
  const current = state.expansion[key];
  const value = current && typeof current === 'object' ? { ...current, ...patch } : patch;
  return { ...state, expansion: { ...state.expansion, [key]: value } };
}

const worthOf = (state: GameState) => netWorth(state, marketContext(state));

/* ------------------------------------ Visa ------------------------------------ */

export function applyVisa(state: GameState, country: CountryId, type: VisaType, rng: Rng): ActionResult {
  const { passport } = state.expansion;
  if (passport.applications.some((app) => app.country === country)) return fail(state, 'Hồ sơ cho quốc gia này đang được xét duyệt.');
  if (passport.stamps.some((stamp) => stamp.country === country && stamp.type === type)) return fail(state, 'Bạn đã có loại visa này.');
  const chance = visaChance(state, country, type, worthOf(state));
  if (chance <= 0) return fail(state, `Visa Đầu tư cần tài sản ròng tối thiểu ${formatVnd(COUNTRY_MAP[country].investorMinWorth, true)}.`);
  const fee = VISA_TYPES[type].feeUsd;
  if (fee > state.player.usd) return fail(state, `Cần ${formatUsd(fee, true)} lệ phí visa.`);
  const now = gameNow(state);
  const application = { id: uid('visa-app'), country, type, submittedAt: now, decidesAt: now + randomInt(rng, VISA.minDays, VISA.maxDays) * DAY_MS, chance, feeUsd: fee };
  let next = patchExpansion(adjustPlayer(state, 0, -fee), 'passport', { applications: [...passport.applications, application] });
  next = logTx(next, 'visa', `Nộp hồ sơ visa ${VISA_TYPES[type].label} ${COUNTRY_MAP[country].name}`, 0, -fee);
  return done(next, [
    { type: 'toast', message: `Đã nộp hồ sơ – tỷ lệ đậu ${formatPercent(chance * 100, 0)}, kết quả sau ${VISA.minDays}-${VISA.maxDays} ngày.`, tone: 'info' },
    { type: 'sound', sound: 'click' },
  ]);
}

/* ---------------------------------- Ngân hàng ---------------------------------- */

export function openDeposit(state: GameState, currency: Currency, amount: number, termDays: number): ActionResult {
  const isUsd = currency === 'usd';
  const value = isUsd ? Math.floor(amount * 100) / 100 : Math.floor(amount);
  if (value < (isUsd ? BANK.minDepositUsd : BANK.minDepositVnd)) {
    return fail(state, `Số tiền gửi tối thiểu ${isUsd ? formatUsd(BANK.minDepositUsd, true) : formatVnd(BANK.minDepositVnd, true)}.`);
  }
  if (value > (isUsd ? state.player.usd : state.player.cash)) return fail(state, 'Số dư không đủ.');
  const now = gameNow(state);
  const rate = (isUsd ? BANK.usdRate : BANK.vndRate) + countryBuffs(state).savingsBonus;
  const deposit = { id: uid('dep'), currency, principal: value, rate, termDays, startedAt: now, maturesAt: now + termDays * DAY_MS };
  let next = adjustPlayer(state, isUsd ? 0 : -value, isUsd ? -value : 0);
  next = patchExpansion(next, 'bank', { deposits: [...next.expansion.bank.deposits, deposit] });
  next = logTx(next, 'bank', `Gửi tiết kiệm ${termDays} ngày (${formatPercent(rate * 100, 2)}/năm)`, isUsd ? 0 : -value, isUsd ? -value : 0);
  return done(next, [{ type: 'toast', message: 'Đã mở sổ tiết kiệm.', tone: 'success' }, { type: 'sound', sound: 'coin' }]);
}

/** Rút trước hạn: chỉ nhận lại gốc, mất toàn bộ lãi. */
export function withdrawDeposit(state: GameState, depositId: string): ActionResult {
  const deposit = state.expansion.bank.deposits.find((item) => item.id === depositId);
  if (!deposit) return done(state);
  const isUsd = deposit.currency === 'usd';
  let next = adjustPlayer(state, isUsd ? 0 : deposit.principal, isUsd ? deposit.principal : 0);
  next = patchExpansion(next, 'bank', { deposits: next.expansion.bank.deposits.filter((item) => item.id !== depositId) });
  next = logTx(next, 'bank', 'Rút tiết kiệm trước hạn (mất lãi)', isUsd ? 0 : deposit.principal, isUsd ? deposit.principal : 0);
  return done(next, [{ type: 'toast', message: 'Đã rút sổ trước hạn – không nhận lãi.', tone: 'info' }]);
}

export function takeLoan(state: GameState, amount: number, termMonths: number): ActionResult {
  const value = Math.floor(amount);
  const limit = loanLimit(state, marketContext(state));
  if (value <= 0) return fail(state, 'Nhập số tiền muốn vay.');
  if (value > limit) return fail(state, `Hạn mức còn lại ${formatVnd(limit, true)} (50% giá trị BĐS).`);
  const now = gameNow(state);
  const rate = loanRate(state.profile.creditScore);
  const loan = {
    id: uid('loan'),
    principal: value,
    balance: value,
    rate,
    termMonths,
    monthlyPayment: Math.round(monthlyPayment(value, rate, termMonths)),
    paymentsLeft: termMonths,
    nextDueAt: now + BANK.loanCycleDays * DAY_MS,
    startedAt: now,
    missedPayments: 0,
  };
  let next = patchExpansion(adjustPlayer(state, value), 'bank', { loans: [...state.expansion.bank.loans, loan] });
  next = logTx(next, 'bank', `Vay thế chấp ${termMonths} tháng (${formatPercent(rate * 100, 2)}/năm)`, value);
  return done(next, [{ type: 'toast', message: `Giải ngân ${formatVnd(value, true)}. Trả góp ${formatVnd(loan.monthlyPayment, true)}/tháng.`, tone: 'success' }, { type: 'sound', sound: 'coin' }]);
}

export function repayLoan(state: GameState, loanId: string): ActionResult {
  const loan = state.expansion.bank.loans.find((item) => item.id === loanId);
  if (!loan) return done(state);
  const amount = Math.round(loan.balance);
  if (amount > state.player.cash) return fail(state, `Cần ${formatVnd(amount, true)} để tất toán.`);
  let next = patchExpansion(adjustPlayer(state, -amount), 'bank', { loans: state.expansion.bank.loans.filter((item) => item.id !== loanId) });
  next = adjustCredit(next, loan.missedPayments === 0 ? 5 : 1);
  next = logTx(next, 'bank', 'Tất toán khoản vay trước hạn', -amount);
  return done(next, [{ type: 'toast', message: 'Đã tất toán khoản vay.', tone: 'success' }, { type: 'sound', sound: 'coin' }]);
}

/* --------------------------------- Chứng khoán --------------------------------- */

export function buyStock(state: GameState, stockId: StockId, lots: number): ActionResult {
  const shares = Math.floor(lots) * STOCK_RULES.lotSize;
  if (shares <= 0) return fail(state, 'Chọn số lô muốn mua.');
  const { quotes, holdings } = state.expansion.stocks;
  const price = quotes[stockId].price;
  const cost = Math.round(shares * price * (1 + STOCK_RULES.feeRate));
  if (cost > state.player.cash) return fail(state, 'Không đủ tiền mặt.');
  const holding = holdings[stockId] ?? { shares: 0, avgCost: 0 };
  const totalShares = holding.shares + shares;
  const avgCost = (holding.shares * holding.avgCost + cost) / totalShares;
  let next = patchExpansion(adjustPlayer(state, -cost), 'stocks', { holdings: { ...holdings, [stockId]: { shares: totalShares, avgCost } } });
  next = logTx(next, 'stock', `Mua ${shares.toLocaleString('vi-VN')} CP ${stockId}`, -cost);
  return done(next, [{ type: 'toast', message: `Khớp lệnh mua ${shares.toLocaleString('vi-VN')} ${stockId}`, tone: 'success' }, { type: 'sound', sound: 'purchase' }]);
}

export function sellStock(state: GameState, stockId: StockId, shareCount: number): ActionResult {
  const { quotes, holdings, realizedGains } = state.expansion.stocks;
  const holding = holdings[stockId];
  const shares = Math.min(holding?.shares ?? 0, Math.floor(shareCount));
  if (!holding || shares <= 0) return fail(state, 'Bạn không nắm giữ cổ phiếu này.');
  const proceeds = shares * quotes[stockId].price * (1 - STOCK_RULES.feeRate);
  const gain = proceeds - shares * holding.avgCost;
  const bonus = gain > 0 ? gain * investBonus(state) : 0;
  const total = Math.round(proceeds + bonus);
  const remaining = holding.shares - shares;
  const nextHoldings = { ...holdings, [stockId]: remaining > 0 ? { ...holding, shares: remaining } : undefined };
  if (remaining <= 0) delete nextHoldings[stockId];
  let next = patchExpansion(adjustPlayer(state, total), 'stocks', { holdings: nextHoldings, realizedGains: realizedGains + gain + bonus });
  next = recordTaxable(next, gain + bonus);
  next = logTx(next, 'stock', `Bán ${shares.toLocaleString('vi-VN')} CP ${stockId}${gain >= 0 ? ' (lãi)' : ' (lỗ)'}`, total);
  return done(next, [
    { type: 'toast', message: `Bán ${STOCK_MAP[stockId].name}: ${gain >= 0 ? 'lãi' : 'lỗ'} ${formatVnd(Math.abs(gain + bonus), true)}`, tone: gain >= 0 ? 'success' : 'error' },
    { type: 'sound', sound: 'coin' },
  ]);
}

/* ------------------------------------ Thuế ------------------------------------ */

export function payTax(state: GameState, recordId: string): ActionResult {
  const tax = state.expansion.tax;
  const record = tax.records.find((item) => item.id === recordId);
  if (!record || record.status === 'paid') return done(state);
  if (record.amount > state.player.cash) return fail(state, `Cần ${formatVnd(record.amount, true)} để nộp thuế.`);
  const onTime = record.status === 'due';
  const records = tax.records.map((item) => (item.id === recordId ? { ...item, status: 'paid' as const, paidAt: gameNow(state) } : item));
  let next = patchExpansion(adjustPlayer(state, -record.amount), 'tax', {
    records,
    onTimeCount: tax.onTimeCount + (onTime ? 1 : 0),
    totalPaid: tax.totalPaid + record.amount,
  });
  if (onTime) next = adjustCredit(next, 5);
  next = logTx(next, 'tax', `Nộp thuế kỳ ${record.period}${onTime ? '' : ' (quá hạn)'}`, -record.amount);
  return done(next, [
    { type: 'toast', message: onTime ? 'Nộp thuế đúng hạn: +5 điểm tín dụng, tăng tỷ lệ đậu Visa.' : 'Đã nộp thuế quá hạn kèm phạt.', tone: onTime ? 'success' : 'info' },
    { type: 'sound', sound: 'coin' },
  ]);
}

/* ---------------------------------- Tập đoàn ---------------------------------- */

export function foundCorporation(state: GameState, name: string, emblem: CorpEmblem): ActionResult {
  const trimmed = name.trim();
  if (state.expansion.corporation) return fail(state, 'Bạn đã có Tập đoàn.');
  if (trimmed.length < 3) return fail(state, 'Tên Tập đoàn cần ít nhất 3 ký tự.');
  if (!EMBLEMS.some((item) => item.id === emblem)) return fail(state, 'Biểu tượng không hợp lệ.');
  if (worthOf(state) < CORPORATION.minNetWorth) return fail(state, `Cần tài sản ròng tối thiểu ${formatVnd(CORPORATION.minNetWorth, true)}.`);
  const fee = Math.round(CORPORATION.foundingFee * state.macro.cpi);
  const fastTrack = hasCourse(state, 'mba') ? 0 : CORPORATION.fastTrackUsd;
  if (fee > state.player.cash) return fail(state, `Cần ${formatVnd(fee, true)} phí thành lập.`);
  if (fastTrack > state.player.usd) return fail(state, `Chưa có MBA: cần ${formatUsd(fastTrack, true)} phí thành lập nhanh.`);
  const corporation = { name: trimmed, emblem, foundedAt: gameNow(state), executives: { ceo: false, cfo: false }, salariesPaid: 0 };
  let next = adjustPlayer(state, -fee, -fastTrack);
  next = { ...next, expansion: { ...next.expansion, corporation } };
  next = logTx(next, 'corporation', `Thành lập ${trimmed}`, -fee, -fastTrack);
  next = adjustInfluence(next, 5);
  next = addMilestone(next, `Thành lập Tập đoàn ${trimmed}`, 'corporation');
  return done(next, [{ type: 'toast', message: `Chúc mừng! ${trimmed} chính thức ra đời.`, tone: 'gold' }, { type: 'sound', sound: 'levelUp' }]);
}

export function toggleExecutive(state: GameState, role: ExecutiveRole): ActionResult {
  const corp = state.expansion.corporation;
  if (!corp) return fail(state, 'Cần thành lập Tập đoàn trước.');
  const hired = !corp.executives[role];
  const next = { ...state, expansion: { ...state.expansion, corporation: { ...corp, executives: { ...corp.executives, [role]: hired } } } };
  return done(logTx(next, 'corporation', `${hired ? 'Bổ nhiệm' : 'Miễn nhiệm'} ${EXECUTIVES[role].title}`, 0), [
    { type: 'toast', message: hired ? `${EXECUTIVES[role].name} nhận chức ${role.toUpperCase()}. Lương trả cuối tháng.` : `Đã miễn nhiệm ${role.toUpperCase()}.`, tone: 'info' },
    { type: 'sound', sound: 'click' },
  ]);
}

/* ---------------------------------- Giáo dục ---------------------------------- */

export function enrollCourse(state: GameState, courseId: CourseId): ActionResult {
  const { education } = state.expansion;
  if (education.active) return fail(state, 'Bạn đang học một khoá khác.');
  if (education.completed.includes(courseId)) return fail(state, 'Bạn đã hoàn thành khoá này.');
  const course = COURSE_MAP[courseId];
  const cost = Math.round(course.cost * state.macro.cpi);
  if (cost > state.player.cash) return fail(state, `Cần ${formatVnd(cost, true)} học phí.`);
  const now = gameNow(state);
  let next = patchExpansion(adjustPlayer(state, -cost), 'education', { active: { courseId, startedAt: now, endsAt: now + course.days * DAY_MS } });
  next = logTx(next, 'education', `Ghi danh khoá ${course.name}`, -cost);
  return done(next, [{ type: 'toast', message: `Bắt đầu khoá ${course.name} (${course.days} ngày).`, tone: 'info' }, { type: 'sound', sound: 'click' }]);
}

/* ---------------------------------- Gia đình ---------------------------------- */

function chargeVnd(state: GameState, amount: number, label: string): GameState | null {
  const cost = Math.round(amount * state.macro.cpi);
  return cost > state.player.cash ? null : logTx(adjustPlayer(state, -cost), 'family', label, -cost);
}

export function advanceRelationship(state: GameState, rng: Rng): ActionResult {
  const family = state.expansion.family;
  const now = gameNow(state);
  if (family.relationship === 'single') {
    const charged = chargeVnd(state, FAMILY.datingCost, 'Bắt đầu hẹn hò');
    if (!charged) return fail(state, 'Không đủ tiền cho buổi hẹn đầu tiên.');
    const partnerName = pick(rng, PARTNER_NAMES[state.profile.gender === 'female' ? 'female' : 'male']);
    const next = patchExpansion(charged, 'family', { relationship: 'dating', partnerName, relationshipSince: now, happiness: Math.min(100, family.happiness + 10) });
    return done(next, [{ type: 'toast', message: `Bạn đang hẹn hò với ${partnerName}.`, tone: 'success' }]);
  }
  if (family.relationship === 'dating') {
    if (now - family.relationshipSince < FAMILY.minDatingDays * DAY_MS) return fail(state, `Cần hẹn hò ít nhất ${FAMILY.minDatingDays} ngày trước khi cưới.`);
    const charged = chargeVnd(state, FAMILY.weddingCost, `Đám cưới với ${family.partnerName}`);
    if (!charged) return fail(state, 'Không đủ tiền tổ chức đám cưới.');
    let next = patchExpansion(charged, 'family', { relationship: 'married', relationshipSince: now, happiness: Math.min(100, family.happiness + 20) });
    next = { ...next, profile: { ...next.profile, maritalStatus: 'married' } };
    next = addMilestone(adjustInfluence(next, 5), `Kết hôn với ${family.partnerName}`, 'married');
    return done(next, [{ type: 'toast', message: 'Chúc mừng đám cưới!', tone: 'gold' }, { type: 'sound', sound: 'levelUp' }]);
  }
  return fail(state, 'Hai bạn đã kết hôn.');
}

export function haveChild(state: GameState, rng: Rng): ActionResult {
  const family = state.expansion.family;
  const now = gameNow(state);
  if (family.relationship !== 'married') return fail(state, 'Cần kết hôn trước.');
  if (family.children.length >= FAMILY.maxChildren) return fail(state, `Tối đa ${FAMILY.maxChildren} con.`);
  const last = family.children[family.children.length - 1];
  if (last && now - last.birthTime < FAMILY.childCooldownDays * DAY_MS) return fail(state, `Cần cách lần sinh trước ${FAMILY.childCooldownDays} ngày.`);
  const charged = chargeVnd(state, FAMILY.childCost, 'Chi phí sinh con');
  if (!charged) return fail(state, 'Không đủ tiền chi phí sinh nở.');
  const gender = rng() < 0.5 ? 'male' : 'female';
  const child = { id: uid('child'), name: pick(rng, CHILD_NAMES[gender]), gender, birthTime: now, studiedAbroad: false } as const;
  let next = patchExpansion(charged, 'family', { children: [...family.children, child], happiness: Math.min(100, family.happiness + 15) });
  next = addMilestone(next, `Chào đón bé ${child.name}`);
  return done(next, [{ type: 'toast', message: `Chào đón bé ${child.name}!`, tone: 'gold' }, { type: 'sound', sound: 'levelUp' }]);
}

export const setLifestyle = (state: GameState, lifestyle: Lifestyle): ActionResult =>
  done(patchExpansion(state, 'family', { lifestyle }), [{ type: 'sound', sound: 'click' }]);

export function sendChildAbroad(state: GameState, childId: string): ActionResult {
  const family = state.expansion.family;
  const child = family.children.find((item) => item.id === childId);
  if (!child || child.studiedAbroad) return done(state);
  if (childAge(child, gameNow(state)) < FAMILY.abroadAge) return fail(state, `Con cần đủ ${FAMILY.abroadAge} tuổi.`);
  if (FAMILY.abroadCostUsd > state.player.usd) return fail(state, `Cần ${formatUsd(FAMILY.abroadCostUsd, true)} chi phí du học.`);
  let next = adjustPlayer(state, 0, -FAMILY.abroadCostUsd);
  next = patchExpansion(next, 'family', { children: family.children.map((item) => (item.id === childId ? { ...item, studiedAbroad: true } : item)) });
  next = logTx(next, 'family', `Cho ${child.name} đi du học`, 0, -FAMILY.abroadCostUsd);
  next = addMilestone(next, `Con ${child.name} lên đường du học`, `abroad-${child.id}`);
  return done(next, [{ type: 'toast', message: `${child.name} đã lên đường du học – buff vĩnh viễn cho Tập đoàn.`, tone: 'gold' }]);
}

/* -------------------------------- Mạng xã hội -------------------------------- */

const PLAYER_POST_TEMPLATES = [
  'Chia sẻ bí quyết chọn mặt bằng kinh doanh tại TP.HCM.',
  'Một ngày làm việc tại văn phòng – cảm ơn đội ngũ đã đồng hành!',
  'Đầu tư dài hạn, kiên nhẫn là chìa khoá.',
  'Vừa ký thêm hợp đồng thuê mới, khởi đầu tuần thật năng lượng!',
];

export function publishPost(state: GameState, text: string, rng: Rng): ActionResult {
  const { social } = state.expansion;
  const now = gameNow(state);
  if (now - social.lastPostAt < SOCIAL.postCooldownDays * DAY_MS) return fail(state, 'Mỗi ngày chỉ đăng 1 bài để giữ tương tác.');
  const content = text.trim() || pick(rng, PLAYER_POST_TEMPLATES);
  let next = addPost(state, { kind: 'player', author: state.profile.fullName, text: content.slice(0, 280), likes: Math.round(30 + social.influence * 20 * rng()) });
  next = patchExpansion(next, 'social', { lastPostAt: now });
  next = adjustInfluence(next, SOCIAL.postInfluence);
  return done(next, [{ type: 'toast', message: `Đã đăng bài: +${SOCIAL.postInfluence} sức ảnh hưởng`, tone: 'success' }, { type: 'sound', sound: 'notify' }]);
}

export function donateCharity(state: GameState): ActionResult {
  const cost = Math.round(SOCIAL.charityCost * state.macro.cpi);
  if (cost > state.player.cash) return fail(state, `Cần ${formatVnd(cost, true)} để làm từ thiện.`);
  let next = logTx(adjustPlayer(state, -cost), 'social', 'Quyên góp từ thiện', -cost);
  next = adjustCredit(adjustInfluence(next, SOCIAL.charityInfluence), 2);
  next = addPost(next, { kind: 'player', author: state.profile.fullName, text: `Quyên góp ${formatVnd(cost, true)} cho quỹ học bổng & nhà ở xã hội TP.HCM.`, likes: 500 + Math.round(state.expansion.social.influence * 30) });
  next = addMilestone(next, 'Lần đầu làm từ thiện', 'first-charity');
  return done(next, [{ type: 'toast', message: `Từ thiện: +${SOCIAL.charityInfluence} sức ảnh hưởng, +2 tín dụng`, tone: 'gold' }, { type: 'sound', sound: 'coin' }]);
}
