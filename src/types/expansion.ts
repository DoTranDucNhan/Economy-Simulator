import type { CategoryTier } from '../config/balance';

/* --------------------------- Hộ chiếu & Visa --------------------------- */

export type CountryId = 'th' | 'sg' | 'my' | 'id' | 'ph';
export type VisaType = 'tourist' | 'business' | 'investor';

export interface VisaApplication {
  id: string;
  country: CountryId;
  type: VisaType;
  submittedAt: number;
  decidesAt: number;
  /** Xác suất đậu chốt tại thời điểm nộp (0..1). */
  chance: number;
  feeUsd: number;
}

export interface VisaStamp {
  id: string;
  country: CountryId;
  type: VisaType;
  issuedAt: number;
}

export interface PassportState {
  applications: VisaApplication[];
  stamps: VisaStamp[];
  visaScore: number;
  rejections: number;
}

/* ------------------------------ Ngân hàng ------------------------------ */

export type Currency = 'vnd' | 'usd';

export interface SavingsDeposit {
  id: string;
  currency: Currency;
  principal: number;
  /** Lãi suất năm (0.065 = 6.5%). */
  rate: number;
  termDays: number;
  startedAt: number;
  maturesAt: number;
}

export interface Loan {
  id: string;
  principal: number;
  /** Dư nợ gốc còn lại (VNĐ). */
  balance: number;
  rate: number;
  termMonths: number;
  monthlyPayment: number;
  paymentsLeft: number;
  nextDueAt: number;
  startedAt: number;
  missedPayments: number;
}

export interface BankState {
  deposits: SavingsDeposit[];
  loans: Loan[];
  onTimePayments: number;
}

/* ----------------------------- Chứng khoán ----------------------------- */

export type StockId = 'ELH' | 'MKB' | 'NXT' | 'LTM' | 'SNE' | 'SKA';

export interface StockQuote {
  id: StockId;
  price: number;
  /** 14 ngày gần nhất + hôm nay. */
  history: number[];
  /** Xu hướng ngắn hạn do tin tức (biến động thêm mỗi ngày). */
  trend: number;
  trendDays: number;
}

export interface StockHolding {
  shares: number;
  /** Giá vốn bình quân (VNĐ/cổ phiếu). */
  avgCost: number;
}

export interface StockMarketState {
  quotes: Record<StockId, StockQuote>;
  holdings: Partial<Record<StockId, StockHolding>>;
  realizedGains: number;
  dividendsReceived: number;
}

/* --------------------------------- Thuế --------------------------------- */

export type TaxStatus = 'due' | 'paid' | 'overdue';

export interface TaxRecord {
  id: string;
  /** Kỳ thuế dạng MM/YYYY. */
  period: string;
  taxableIncome: number;
  rate: number;
  amount: number;
  issuedAt: number;
  dueAt: number;
  paidAt?: number;
  status: TaxStatus;
}

export interface TaxState {
  /** Thu nhập chịu thuế tích luỹ trong tháng hiện tại. */
  periodIncome: number;
  records: TaxRecord[];
  onTimeCount: number;
  totalPaid: number;
}

/* ------------------------------- Tập đoàn ------------------------------- */

export type CorpEmblem = 'crown' | 'gem' | 'landmark' | 'rocket' | 'shield' | 'sun';
export type ExecutiveRole = 'ceo' | 'cfo';

export interface Corporation {
  name: string;
  emblem: CorpEmblem;
  foundedAt: number;
  executives: Record<ExecutiveRole, boolean>;
  salariesPaid: number;
}

export interface LandBoom {
  tier: CategoryTier;
  announcedAt: number;
  startsAt: number;
  endsAt: number;
}

/* ------------------------------- Giáo dục ------------------------------- */

export type CourseId = 'language' | 'finance' | 'mba' | 'international';

export interface EducationCourse {
  id: CourseId;
  name: string;
  days: number;
  /** Học phí VNĐ ở CPI = 1. */
  cost: number;
  benefit: string;
}

export interface CourseProgress {
  courseId: CourseId;
  startedAt: number;
  endsAt: number;
}

export interface EducationState {
  active: CourseProgress | null;
  completed: CourseId[];
}

/* ------------------------------- Gia đình ------------------------------- */

export type Relationship = 'single' | 'dating' | 'married';
export type Lifestyle = 'standard' | 'luxury';

export interface Child {
  id: string;
  name: string;
  gender: 'male' | 'female';
  birthTime: number;
  studiedAbroad: boolean;
}

export interface FamilyState {
  relationship: Relationship;
  partnerName: string;
  relationshipSince: number;
  children: Child[];
  lifestyle: Lifestyle;
  /** Chỉ số hạnh phúc 0 - 100. */
  happiness: number;
}

/* ----------------------------- Mạng xã hội ----------------------------- */

export type PostKind = 'macro' | 'stock' | 'boom' | 'player' | 'gossip';

export interface SocialPost {
  id: string;
  time: number;
  kind: PostKind;
  author: string;
  text: string;
  stockId?: StockId;
  likes: number;
}

export interface SocialState {
  posts: SocialPost[];
  /** Sức ảnh hưởng 0 - 100. */
  influence: number;
  lastPostAt: number;
}

/* --------------------------- Gộp state mở rộng --------------------------- */

export interface ExpansionState {
  passport: PassportState;
  bank: BankState;
  stocks: StockMarketState;
  tax: TaxState;
  corporation: Corporation | null;
  landBoom: LandBoom | null;
  nextBoomAt: number;
  education: EducationState;
  family: FamilyState;
  social: SocialState;
}

/** Ngữ cảnh thị trường dùng cho mọi phép định giá & dòng tiền. */
export interface MarketContext {
  cpi: number;
  /** Cộng thêm vào hệ số tiền thuê (0.05 = +5%). */
  rentBonus: number;
  /** Giảm thêm phí bảo trì (0.1 = -10%). */
  maintenanceCut: number;
  /** Hạng BĐS đang sốt đất (+15% giá trị & tiền thuê). */
  boomTier: CategoryTier | null;
}
