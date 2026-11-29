import type { CorpEmblem, CountryId, CourseId, EducationCourse, ExecutiveRole, Lifestyle, StockId, VisaType } from '../types/expansion';

const TR = 1_000_000;
const TY = 1_000_000_000;

/* ------------------------------ Đông Nam Á ------------------------------ */

export interface CountryBuff {
  rentBonus?: number;
  maintenanceCut?: number;
  /** Lợi nhuận cổ phiếu, cổ tức & lãi USD cộng thêm. */
  investBonus?: number;
  /** Lãi suất tiết kiệm cộng thêm mỗi năm. */
  savingsBonus?: number;
  taxCut?: number;
}

export interface CountryConfig {
  id: CountryId;
  name: string;
  capital: string;
  /** Điều kiện tài sản ròng tối thiểu cho visa Đầu tư. */
  investorMinWorth: number;
  buff: CountryBuff;
  buffLabel: string;
  /** Vị trí nhãn trên bản đồ (kinh độ, vĩ độ). */
  label: [number, number];
}

export const COUNTRIES: CountryConfig[] = [
  { id: 'th', name: 'Thái Lan', capital: 'Bangkok', investorMinWorth: 10 * TY, buff: { rentBonus: 0.02 }, buffLabel: '+2% tiền thuê toàn hệ thống', label: [100.3, 16.2] },
  { id: 'sg', name: 'Singapore', capital: 'Singapore', investorMinWorth: 30 * TY, buff: { investBonus: 0.03 }, buffLabel: '+3% lợi nhuận cổ phiếu, cổ tức & lãi USD', label: [106.8, 2.6] },
  { id: 'my', name: 'Malaysia', capital: 'Kuala Lumpur', investorMinWorth: 15 * TY, buff: { maintenanceCut: 0.05 }, buffLabel: '-5% phí bảo trì BĐS', label: [116.2, 6.3] },
  { id: 'id', name: 'Indonesia', capital: 'Jakarta', investorMinWorth: 15 * TY, buff: { savingsBonus: 0.005 }, buffLabel: '+0,5%/năm lãi tiết kiệm', label: [113.8, -2.2] },
  { id: 'ph', name: 'Philippines', capital: 'Manila', investorMinWorth: 10 * TY, buff: { taxCut: 0.05 }, buffLabel: '-5% thuế phải nộp (hiệp định tránh đánh thuế 2 lần)', label: [122.6, 12.4] },
];

export const COUNTRY_MAP = Object.fromEntries(COUNTRIES.map((country) => [country.id, country])) as Record<CountryId, CountryConfig>;

export const VISA_TYPES: Record<VisaType, { label: string; baseChance: number; feeUsd: number; score: number }> = {
  tourist: { label: 'Du lịch', baseChance: 0.6, feeUsd: 50, score: 1 },
  business: { label: 'Công tác', baseChance: 0.42, feeUsd: 150, score: 2 },
  investor: { label: 'Đầu tư', baseChance: 0.28, feeUsd: 500, score: 3 },
};

export const VISA = {
  minDays: 3,
  maxDays: 7,
  languageBonus: 0.2,
  minChance: 0.05,
  maxChance: 0.95,
};

/** Đường viền giản lược (kinh độ, vĩ độ) cho bản đồ Đông Nam Á cách điệu. */
export const SEA_SHAPES: Record<CountryId | 'vn', [number, number][][]> = {
  vn: [
    [
      [102.1, 22.4], [104, 22.8], [105.5, 23.2], [106.7, 22.8], [108, 21.5], [106.6, 20.4], [105.9, 19.2], [106.6, 17.6],
      [107.5, 16.4], [108.8, 15.2], [109.3, 13.5], [109.2, 11.6], [108.5, 11], [107, 10.4], [106.3, 9.4], [105.1, 8.6],
      [104.8, 9.6], [104.8, 10.5], [106.1, 11.2], [107.5, 12.4], [107.6, 14], [107.5, 14.8], [106.8, 16], [105.4, 17.9],
      [104, 19.6], [103.9, 20.6], [102.9, 21], [102.1, 22.4],
    ],
  ],
  th: [
    [
      [97.6, 20.2], [99, 20.4], [100.1, 20.4], [100.6, 19.6], [101.3, 19.5], [101.1, 17.6], [102.1, 18.2], [103.4, 18.4],
      [104.6, 17.6], [104.8, 16.4], [105.5, 15], [105.1, 14.3], [103, 14.3], [102.4, 12.6], [102.8, 12], [101.4, 12.7],
      [100.9, 13.5], [100, 13.4], [99.2, 10.5], [99.9, 9.2], [100.5, 7.2], [101, 6.8], [100.2, 6.4], [99.7, 6.9],
      [98.4, 8], [98.3, 9.6], [98.7, 10.8], [99.5, 12.3], [99.1, 13.5], [98.2, 15.1], [98.6, 16.1], [97.4, 18], [97.6, 20.2],
    ],
  ],
  my: [
    [[100.2, 6.4], [101, 6.8], [102.1, 6.2], [103.4, 4.8], [103.4, 3.6], [104.2, 1.6], [103.5, 1.3], [102.6, 1.9], [101.3, 2.8], [100.7, 3.9], [100.4, 5.3]],
    [
      [109.6, 1.9], [110.4, 1.6], [111.2, 1], [112.5, 1.5], [113.8, 1.1], [114.6, 1.4], [115.4, 3], [115.6, 4.2], [116.6, 4.4],
      [117.9, 4.1], [118.6, 4.4], [119.2, 5.3], [117.3, 6.9], [116.7, 6.9], [115.5, 5.5], [114, 4.6], [113, 3.2], [111.2, 2.6],
    ],
  ],
  sg: [[[103.6, 1.45], [104.05, 1.45], [104.05, 1.2], [103.6, 1.2]]],
  id: [
    [[95.3, 5.6], [97.5, 5.2], [100.4, 2.3], [103.8, 0], [106, -3.1], [105.8, -5.8], [104.5, -5.9], [102.3, -4], [100.4, -1], [98.6, 1.7]],
    [[105.2, -6.8], [108, -6.3], [111, -6.4], [114.6, -7.6], [114.4, -8.7], [111, -8.3], [108, -7.8]],
    [
      [109, 1.8], [110.4, 1.6], [111.2, 1], [112.5, 1.5], [113.8, 1.1], [114.6, 1.4], [115.4, 3], [116.6, 4.2], [117.9, 4.1],
      [118, 1], [117.5, 0], [116.5, -1.5], [116.4, -3.8], [114.6, -4.1], [113, -3.2], [111, -3], [110.2, -2], [109, -0.4],
    ],
    [[119.4, -5.5], [120.4, -5.6], [120.5, -2.9], [121.5, -2], [123, -0.9], [121.2, -0.6], [120.1, 0.5], [121, 1.3], [124.9, 1.6], [124.3, 0.5], [120.3, 0.2], [119.6, -0.9], [118.8, -2.8]],
    [[131, -1.4], [134, -0.8], [136, -1.6], [136, -4.6], [135, -4.4], [132, -4], [131, -2.6]],
  ],
  ph: [
    [[120, 18.5], [122.3, 18.5], [122.2, 16.2], [121.5, 15.4], [122, 14], [124, 13.8], [124, 12.6], [122.6, 13.2], [121, 13.6], [120.6, 14.5], [119.8, 15.9]],
    [[122, 11.9], [123.2, 11], [124.4, 11.6], [125.3, 11.2], [124.6, 10], [123.2, 9.2], [122, 10.4]],
    [[121.9, 7], [122.8, 8], [124, 8.3], [125.3, 9.6], [126.5, 9], [126.6, 7], [125.4, 5.6], [124.2, 6.2], [123, 7.4]],
    [[117.2, 8.4], [118.6, 9.4], [119.6, 10.6], [119.4, 11], [118.4, 10], [117.2, 8.4]],
  ],
};

/* ------------------------------ Ngân hàng ------------------------------ */

export const BANK = {
  vndRate: 0.065,
  usdRate: 0.022,
  terms: [30, 90, 180],
  minDepositVnd: 10 * TR,
  minDepositUsd: 50,
  loanLtv: 0.5,
  loanMaxRate: 0.14,
  loanMinRate: 0.06,
  loanTerms: [6, 12, 24],
  loanCycleDays: 30,
  latePenalty: 0.05,
  graceDays: 7,
};

/* ----------------------------- Chứng khoán ----------------------------- */

export interface StockConfig {
  id: StockId;
  name: string;
  sector: string;
  startPrice: number;
  /** Tăng trưởng kỳ vọng mỗi năm. */
  drift: number;
  /** Biên độ dao động ngẫu nhiên mỗi ngày. */
  volatility: number;
  /** Tỷ suất cổ tức mỗi năm (chia mỗi 30 ngày). */
  dividendYield: number;
}

export const STOCKS: StockConfig[] = [
  { id: 'ELH', name: 'Empire Land Holdings', sector: 'Bất động sản', startPrice: 42_500, drift: 0.1, volatility: 0.025, dividendYield: 0.04 },
  { id: 'MKB', name: 'Ngân hàng Mekong', sector: 'Ngân hàng', startPrice: 28_300, drift: 0.08, volatility: 0.015, dividendYield: 0.06 },
  { id: 'NXT', name: 'NexTech Việt', sector: 'Công nghệ', startPrice: 96_000, drift: 0.16, volatility: 0.032, dividendYield: 0.015 },
  { id: 'LTM', name: 'Lotus Mart', sector: 'Bán lẻ', startPrice: 61_200, drift: 0.09, volatility: 0.02, dividendYield: 0.035 },
  { id: 'SNE', name: 'Sun Energy', sector: 'Năng lượng', startPrice: 35_800, drift: 0.07, volatility: 0.018, dividendYield: 0.05 },
  { id: 'SKA', name: 'Sky Airways', sector: 'Hàng không', startPrice: 24_600, drift: 0.06, volatility: 0.035, dividendYield: 0.01 },
];

export const STOCK_MAP = Object.fromEntries(STOCKS.map((stock) => [stock.id, stock])) as Record<StockId, StockConfig>;

export const STOCK_RULES = {
  lotSize: 100,
  feeRate: 0.0015,
  /** Biên độ trần/sàn mỗi phiên (HOSE ±7%). */
  dailyLimit: 0.07,
  historyDays: 14,
  dividendEveryDays: 30,
  newsTrend: 0.012,
  priceTick: 50,
};

/* --------------------------------- Thuế --------------------------------- */

export const TAX = {
  rate: 0.1,
  dueDays: 15,
  latePenalty: 0.1,
  onTimeCredit: 5,
  lateCredit: -15,
  cfoCut: 0.25,
  /** Mỗi cấp Kế toán (từ Lv.2) giảm thêm 2% số thuế. */
  accountantCutPerLevel: 0.02,
  visaBonusPerOnTime: 0.02,
  maxVisaBonus: 0.12,
};

/* ------------------------------- Tập đoàn ------------------------------- */

export const CORPORATION = {
  minNetWorth: 20 * TY,
  foundingFee: 1 * TY,
  fastTrackUsd: 2_000,
  ceoAutoCollectRatio: 0.8,
  cfoMaintenanceCut: 0.1,
  childAbroadRentBonus: 0.03,
};

export const EMBLEMS: { id: CorpEmblem; label: string }[] = [
  { id: 'crown', label: 'Vương miện' },
  { id: 'gem', label: 'Kim cương' },
  { id: 'landmark', label: 'Toà nhà' },
  { id: 'rocket', label: 'Tên lửa' },
  { id: 'shield', label: 'Khiên' },
  { id: 'sun', label: 'Mặt trời' },
];

export const EXECUTIVES: Record<ExecutiveRole, { title: string; name: string; salary: number; perk: string }> = {
  ceo: { title: 'CEO – Giám đốc điều hành', name: 'Ông Hoàng Gia Bảo', salary: 80 * TR, perk: 'Tự động thu tiền thuê khi két đầy trên 80%' },
  cfo: { title: 'CFO – Giám đốc tài chính', name: 'Bà Phạm Thu Hà', salary: 60 * TR, perk: 'Giảm 25% thuế phải nộp & 10% phí bảo trì BĐS' },
};

export const LAND_BOOM = {
  everyDays: 45,
  durationDays: 15,
  noticeDays: 3,
  multiplier: 1.15,
};

/* ------------------------------- Giáo dục ------------------------------- */

export const COURSES: EducationCourse[] = [
  { id: 'language', name: 'Ngoại ngữ Thương mại', days: 30, cost: 40 * TR, benefit: '+20% tỷ lệ đậu Visa' },
  { id: 'finance', name: 'Phân tích Tài chính', days: 45, cost: 80 * TR, benefit: 'Hiện chỉ báo xu hướng cổ phiếu (Tăng/Giảm)' },
  { id: 'mba', name: 'Quản trị Kinh doanh (MBA)', days: 60, cost: 250 * TR, benefit: 'Mở khoá thành lập Tập đoàn' },
  { id: 'international', name: 'Đầu tư Quốc tế', days: 90, cost: 400 * TR, benefit: '+5% lợi nhuận toàn bộ tài sản' },
];

export const COURSE_MAP = Object.fromEntries(COURSES.map((course) => [course.id, course])) as Record<CourseId, EducationCourse>;

export const INTERNATIONAL_BONUS = 0.05;

/* ------------------------------- Gia đình ------------------------------- */

export const FAMILY = {
  datingCost: 20 * TR,
  weddingCost: 500 * TR,
  childCost: 150 * TR,
  minDatingDays: 30,
  childCooldownDays: 300,
  maxChildren: 3,
  abroadAge: 18,
  abroadCostUsd: 30_000,
  /** Chi phí sinh hoạt mỗi tháng cho mỗi thành viên (ở CPI = 1). */
  lifestyle: {
    standard: { label: 'Tiêu chuẩn', perMember: 15 * TR, happiness: 2, influence: 0 },
    luxury: { label: 'Thượng lưu', perMember: 60 * TR, happiness: 6, influence: 2 },
  } satisfies Record<Lifestyle, { label: string; perMember: number; happiness: number; influence: number }>,
  unpaidHappiness: -15,
};

export const PARTNER_NAMES = {
  male: ['Nguyễn Thảo Vy', 'Trần Minh Thư', 'Lê Bảo Ngọc', 'Phạm Khánh Linh', 'Võ Thanh Trúc'],
  female: ['Nguyễn Đức Anh', 'Trần Quốc Huy', 'Lê Hoàng Nam', 'Phạm Gia Khánh', 'Võ Minh Quân'],
};

export const CHILD_NAMES = {
  male: ['Gia Bảo', 'Minh Khang', 'Đức Huy', 'Bảo Long', 'An Khang'],
  female: ['Bảo Anh', 'Khánh An', 'Minh Châu', 'Ngọc Hân', 'Tuệ Lâm'],
};

/* ----------------------------- Mạng xã hội ----------------------------- */

export const SOCIAL = {
  maxPosts: 60,
  postCooldownDays: 1,
  postInfluence: 2,
  charityCost: 100 * TR,
  charityInfluence: 8,
  dailyDecay: 0.3,
  stockNewsChance: 0.35,
  gossipChance: 0.2,
  /** Tiền thuê cộng thêm theo sức ảnh hưởng: +1% (có ảnh hưởng) đến +10% (tối đa). */
  minRentBonus: 0.01,
  maxRentBonus: 0.1,
};

export const NEWS_SOURCES = ['VnFinance Daily', 'Saigon Investor', 'Thời báo Địa ốc', 'Market Pulse VN', 'Kênh Tài chính 24h'];

export const STOCK_NEWS = {
  up: [
    '{name} ({id}) được đồn sắp công bố lợi nhuận quý kỷ lục.',
    'Khối ngoại gom mạnh cổ phiếu {id} – {sector} đang hút dòng tiền.',
    '{name} trúng thầu dự án lớn, giới phân tích nâng giá mục tiêu {id}.',
  ],
  down: [
    '{name} ({id}) đối mặt thanh tra, nhà đầu tư lo ngại.',
    'Ngành {sector} gặp khó, {id} có thể chịu áp lực bán.',
    'Lãnh đạo {name} bán bớt cổ phiếu {id}, thị trường dè chừng.',
  ],
};

export const GOSSIP_POSTS = [
  'Giá thuê mặt bằng trung tâm TP.HCM tiếp tục neo cao trong mùa lễ hội.',
  'Khách du lịch quốc tế đổ về Sài Gòn tăng mạnh, quán cà phê kín chỗ cuối tuần.',
  'Ngân hàng Nhà nước giữ nguyên lãi suất điều hành – thị trường thở phào.',
  'Giới trẻ chuộng mô hình cà phê làm việc, nhà đầu tư nhỏ lẻ hưởng lợi.',
  'Chuyên gia: tích trữ USD là cách phòng vệ lạm phát phổ biến của giới đầu tư.',
];
