import type { ExpansionState } from './expansion';

export type PoiCategory =
  | 'cafe'
  | 'eatery'
  | 'grocery'
  | 'service'
  | 'restaurant'
  | 'minimart'
  | 'gym'
  | 'hotel'
  | 'school'
  | 'hospital'
  | 'mall'
  | 'park'
  | 'landmark';

export type PoiSource = 'google' | 'osm' | 'sample';
export type SkillId = 'landlord' | 'innovator' | 'accountant' | 'explorer' | 'tycoon';
export type UpgradeId = 'wifi' | 'security' | 'furniture' | 'ads';
export type TabId = 'buy' | 'assets' | 'markets' | 'life' | 'finance';
/** Nguồn dữ liệu địa điểm: Google Places (khi có key) hoặc OpenStreetMap. */
export type PoiProvider = 'google' | 'osm';
/** Lớp ảnh bản đồ Google: đường phố hoặc vệ tinh có nhãn. */
export type MapStyle = 'roadmap' | 'satellite';
export type ToastTone = 'success' | 'error' | 'info' | 'gold';
export type SoundId = 'coin' | 'purchase' | 'auction' | 'levelUp' | 'error' | 'click' | 'notify';
export type GameSpeed = 0 | 1 | 2 | 4 | 6 | 8;
export type Gender = 'male' | 'female' | 'other';
export type MaritalStatus = 'single' | 'married' | 'divorced' | 'widowed';
export type Education = 'highschool' | 'college' | 'bachelor' | 'master' | 'mba' | 'doctor';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface PropertyPOI extends LatLng {
  id: string;
  name: string;
  category: PoiCategory;
  address: string;
  source: PoiSource;
  /** Giá trị 100% (VNĐ) ở CPI = 1. Giá thị trường = baseValue × CPI. */
  baseValue: number;
  /** Lượt khách dự kiến mỗi ngày. */
  footTraffic: number;
  /** Phần trăm đang thuộc về nhà đầu tư AI khác. */
  aiOwnedPercent: number;
}

export interface OwnedProperty {
  poi: PropertyPOI;
  /** Phần trăm sở hữu của người chơi (0 - 100). */
  ownership: number;
  /** Tổng vốn đã bỏ ra (VNĐ danh nghĩa). */
  invested: number;
  /** Mốc thời gian trong game. */
  acquiredAt: number;
  paperworkEndsAt: number;
  upgrades: UpgradeId[];
}

export type BidLeader = 'player' | 'ai' | 'none';

export interface MarketListing {
  id: string;
  poi: PropertyPOI;
  sharePercent: number;
  upgrades: UpgradeId[];
  sellerName: string;
  isPlayerListing: boolean;
  startPrice: number;
  reservePrice: number;
  currentBid: number;
  leader: BidLeader;
  leaderName: string;
  /** Tiền người chơi đang ký quỹ cho giá trả hiện tại. */
  playerEscrow: number;
  /** Mức giá tối đa AI sẵn sàng trả (ẩn với người chơi). */
  aiCeiling: number;
  bidCount: number;
  /** Mốc kết thúc theo giờ game. */
  endsAt: number;
}

export interface BuyOffer {
  id: string;
  propertyId: string;
  poiName: string;
  buyerName: string;
  sharePercent: number;
  price: number;
  marketValue: number;
  expiresAt: number;
}

export interface Skill {
  id: SkillId;
  name: string;
  description: string;
  maxLevel: number;
  /** Giá nâng cấp (USD) ở cấp 1. */
  baseCost: number;
  costGrowth: number;
}

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  description: string;
  rentBonus: number;
  costRate: number;
}

export type TransactionKind =
  | 'buy'
  | 'sell'
  | 'rent'
  | 'upgrade'
  | 'skill'
  | 'move'
  | 'auction'
  | 'offer'
  | 'paperwork'
  | 'levelup'
  | 'exchange'
  | 'birthday'
  | 'bank'
  | 'stock'
  | 'tax'
  | 'visa'
  | 'corporation'
  | 'education'
  | 'family'
  | 'social'
  | 'system';

export interface Transaction {
  id: string;
  /** Mốc thời gian trong game. */
  time: number;
  kind: TransactionKind;
  label: string;
  /** Biến động VNĐ. */
  cash: number;
  /** Biến động USD. */
  usd: number;
}

export interface Milestone {
  id: string;
  /** Khoá chống ghi trùng cột mốc một lần duy nhất. */
  key?: string;
  time: number;
  age: number;
  text: string;
}

export interface PlayerProfile {
  fullName: string;
  /** `preset:<n>` hoặc data URL ảnh 128×128. */
  avatar: string;
  /** YYYY-MM-DD */
  birthDate: string;
  age: number;
  gender: Gender;
  hometown: string;
  education: Education;
  maritalStatus: MaritalStatus;
  creditScore: number;
  milestones: Milestone[];
}

export type NewProfileInput = Pick<
  PlayerProfile,
  'fullName' | 'avatar' | 'birthDate' | 'gender' | 'hometown' | 'education' | 'maritalStatus'
>;

export type ProfilePatch = Partial<Pick<PlayerProfile, 'fullName' | 'avatar' | 'hometown' | 'education' | 'maritalStatus'>>;

export interface PlayerState {
  /** Tiền mặt VNĐ. */
  cash: number;
  /** Đô la Mỹ. */
  usd: number;
  xp: number;
  level: number;
  /** Két tiền thuê VNĐ đang tích luỹ, chờ thu. */
  vault: number;
  skills: Record<SkillId, number>;
  position: LatLng;
}

export interface GameClock {
  /** Thời điểm trong game (ms, đọc bằng getter UTC như giờ địa phương). */
  gameTime: number;
  speed: GameSpeed;
  /** Thời điểm thực của tick gần nhất. */
  lastRealTick: number;
}

export interface MacroState {
  cpi: number;
  /** Lạm phát năm hiện tại (0.03 = 3%). */
  inflationRate: number;
  cyclePhase: number;
  /** Số VNĐ cho 1 USD. */
  usdRate: number;
  /** Tỉ giá 7 ngày gần nhất + hôm nay. */
  rateHistory: number[];
  /** Chỉ số ngày game đã xử lý biến động vĩ mô. */
  dayIndex: number;
}

export interface GameStats {
  totalRent: number;
  totalMaintenance: number;
  totalInvested: number;
  totalSales: number;
  totalUpgrades: number;
  auctionsWon: number;
  offersAccepted: number;
}

export interface GameSettings {
  sound: boolean;
  gpsAsked: boolean;
  mapStyle: MapStyle;
}

export interface OfflineReport {
  realSeconds: number;
  gameMs: number;
  rent: number;
  maintenance: number;
  net: number;
}

export interface GameState {
  version: number;
  createdAt: number;
  clock: GameClock;
  macro: MacroState;
  nextOfferAt: number;
  profile: PlayerProfile;
  player: PlayerState;
  properties: Record<string, OwnedProperty>;
  /** Tỷ lệ % AI đang nắm giữ đã thay đổi so với định giá gốc (theo POI id). */
  aiOwnership: Record<string, number>;
  listings: MarketListing[];
  offers: BuyOffer[];
  transactions: Transaction[];
  stats: GameStats;
  settings: GameSettings;
  /** Hệ sinh thái mở rộng: Visa, Ngân hàng, Chứng khoán, Thuế, Tập đoàn, Đời sống. */
  expansion: ExpansionState;
}

export interface CashFlow {
  rent: number;
  maintenance: number;
  net: number;
}

export type GameEvent =
  | { type: 'toast'; message: string; tone: ToastTone }
  | { type: 'sound'; sound: SoundId }
  | { type: 'offline'; report: OfflineReport };

export interface ActionResult {
  state: GameState;
  events: GameEvent[];
}

export type Rng = () => number;
