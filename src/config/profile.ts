import type { Education, Gender, MaritalStatus, NewProfileInput } from '../types/game';

export const PROFILE = {
  birthdayRewardUsd: 100,
  minAge: 18,
  maxAge: 80,
  creditMin: 300,
  creditMax: 850,
  creditBase: 620,
  netWorthMilestones: [5e9, 10e9, 50e9, 100e9, 500e9, 1e12],
  maxMilestones: 120,
};

export const GENDER_LABELS: Record<Gender, string> = { male: 'Nam', female: 'Nữ', other: 'Khác' };

export const MARITAL_LABELS: Record<MaritalStatus, string> = {
  single: 'Độc thân',
  married: 'Đã kết hôn',
  divorced: 'Ly hôn',
  widowed: 'Goá',
};

export const EDUCATION_OPTIONS: { id: Education; label: string; creditBonus: number }[] = [
  { id: 'highschool', label: 'Tốt nghiệp THPT', creditBonus: 0 },
  { id: 'college', label: 'Cao đẳng', creditBonus: 10 },
  { id: 'bachelor', label: 'Đại học', creditBonus: 25 },
  { id: 'master', label: 'Thạc sĩ', creditBonus: 40 },
  { id: 'mba', label: 'MBA', creditBonus: 45 },
  { id: 'doctor', label: 'Tiến sĩ', creditBonus: 50 },
];

export const EDUCATION_LABELS = Object.fromEntries(EDUCATION_OPTIONS.map((item) => [item.id, item.label])) as Record<
  Education,
  string
>;

/** 34 tỉnh/thành sau sắp xếp đơn vị hành chính 2025. */
export const PROVINCES = [
  'TP. Hồ Chí Minh', 'Hà Nội', 'Hải Phòng', 'Đà Nẵng', 'Huế', 'Cần Thơ',
  'An Giang', 'Bắc Ninh', 'Cà Mau', 'Cao Bằng', 'Đắk Lắk', 'Điện Biên', 'Đồng Nai', 'Đồng Tháp',
  'Gia Lai', 'Hà Tĩnh', 'Hưng Yên', 'Khánh Hòa', 'Lai Châu', 'Lâm Đồng', 'Lạng Sơn', 'Lào Cai',
  'Nghệ An', 'Ninh Bình', 'Phú Thọ', 'Quảng Ngãi', 'Quảng Ninh', 'Quảng Trị', 'Sơn La', 'Tây Ninh',
  'Thái Nguyên', 'Thanh Hóa', 'Tuyên Quang', 'Vĩnh Long',
];

export const DEFAULT_PROFILE_INPUT: NewProfileInput = {
  fullName: 'Nhà đầu tư',
  avatar: 'preset:0',
  birthDate: '2000-01-01',
  gender: 'male',
  hometown: 'TP. Hồ Chí Minh',
  education: 'bachelor',
  maritalStatus: 'single',
};
