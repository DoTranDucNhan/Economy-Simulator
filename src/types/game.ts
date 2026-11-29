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
export type TabId = 'buy' | 'portfolio' | 'market' | 'skills' | 'finance';
/** Nguồn dữ liệu địa điểm: Google Places (khi có key) hoặc OpenStreetMap. */
export type PoiProvider = 'google' | 'osm';
/** Lớp ảnh bản đồ Google: đường phố hoặc vệ tinh có nhãn. */
export type MapStyle = 'roadmap' | 'satellite';
export type ToastTone = 'success' | 'error' | 'info' | 'gold';
export type SoundId = 'coin' | 'purchase' | 'auction' | 'levelUp' | 'error' | 'click' | 'notify';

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
  /** Giá trị 100% bất động sản (USD). */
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
  invested: number;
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
  | 'system';

export interface Transaction {
  id: string;
  time: number;
  kind: TransactionKind;
  label: string;
  cash: number;
  gold: number;
}

export interface PlayerState {
  cash: number;
  gold: number;
  xp: number;
  level: number;
  /** Két tiền thuê đang tích luỹ, chờ thu. */
  vault: number;
  skills: Record<SkillId, number>;
  position: LatLng;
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
  seconds: number;
  rent: number;
  maintenance: number;
  net: number;
}

export interface GameState {
  version: number;
  createdAt: number;
  lastTick: number;
  nextOfferAt: number;
  player: PlayerState;
  properties: Record<string, OwnedProperty>;
  /** Tỷ lệ % AI đang nắm giữ đã thay đổi so với định giá gốc (theo POI id). */
  aiOwnership: Record<string, number>;
  listings: MarketListing[];
  offers: BuyOffer[];
  transactions: Transaction[];
  stats: GameStats;
  settings: GameSettings;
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
