import { EDUCATION_OPTIONS, PROFILE } from '../config/profile';
import type { Gender, Milestone, NewProfileInput, PlayerProfile } from '../types/game';
import { clamp } from '../utils/format';
import { uid } from '../utils/random';

function parseBirthDate(birthDate: string) {
  const [year, month, day] = birthDate.split('-').map(Number);
  return { year, month, day };
}

const isLeapYear = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

/** Tuổi tròn tại thời điểm game (ngày giờ game đọc bằng UTC). */
export function ageAt(birthDate: string, gameTime: number): number {
  const { year, month, day } = parseBirthDate(birthDate);
  const now = new Date(gameTime);
  const beforeBirthday =
    now.getUTCMonth() + 1 < month || (now.getUTCMonth() + 1 === month && now.getUTCDate() < day);
  return now.getUTCFullYear() - year - (beforeBirthday ? 1 : 0);
}

/** Ngày game có phải sinh nhật không (người sinh 29/02 mừng vào 28/02 năm không nhuận). */
export function isBirthday(birthDate: string, gameTime: number): boolean {
  const { month, day } = parseBirthDate(birthDate);
  const now = new Date(gameTime);
  const m = now.getUTCMonth() + 1;
  const d = now.getUTCDate();
  if (m === month && d === day) return true;
  return month === 2 && day === 29 && !isLeapYear(now.getUTCFullYear()) && m === 2 && d === 28;
}

const TITLES: { minWorth: number; male: string; female: string }[] = [
  { minWorth: 1e12, male: 'Tài phiệt huyền thoại', female: 'Nữ tài phiệt huyền thoại' },
  { minWorth: 200e9, male: 'Đại gia Sài Gòn', female: 'Nữ đại gia Sài Gòn' },
  { minWorth: 50e9, male: 'Ông trùm địa ốc', female: 'Bà trùm địa ốc' },
  { minWorth: 10e9, male: 'Doanh nhân bất động sản', female: 'Nữ doanh nhân bất động sản' },
  { minWorth: 3e9, male: 'Chủ nhà mới nổi', female: 'Chủ nhà mới nổi' },
  { minWorth: 0, male: 'Nhà đầu tư tập sự', female: 'Nhà đầu tư tập sự' },
];

/** Danh hiệu tự động theo tài sản ròng & tuổi. */
export function reputationTitle(netWorth: number, age: number, gender: Gender): string {
  const tier = TITLES.find((item) => netWorth >= item.minWorth) ?? TITLES[TITLES.length - 1];
  const base = gender === 'female' ? tier.female : tier.male;
  if (netWorth >= 10e9 && age < 30) return `${base} trẻ`;
  if (netWorth < 3e9 && age >= 55) return 'Nhà đầu tư lão luyện';
  return base;
}

export const clampCredit = (score: number) => Math.round(clamp(score, PROFILE.creditMin, PROFILE.creditMax));

export function createMilestone(profile: PlayerProfile, time: number, text: string, key?: string): Milestone {
  return { id: uid('ms'), key, time, age: ageAt(profile.birthDate, time), text };
}

export function createProfile(input: NewProfileInput, gameTime: number): PlayerProfile {
  const educationBonus = EDUCATION_OPTIONS.find((item) => item.id === input.education)?.creditBonus ?? 0;
  const profile: PlayerProfile = {
    ...input,
    fullName: input.fullName.trim(),
    hometown: input.hometown.trim(),
    age: ageAt(input.birthDate, gameTime),
    creditScore: clampCredit(PROFILE.creditBase + educationBonus),
    milestones: [],
  };
  return {
    ...profile,
    milestones: [createMilestone(profile, gameTime, 'Khởi nghiệp với 1,2 Tỷ ₫ tại TP. Hồ Chí Minh', 'start')],
  };
}

export const creditTone = (score: number) =>
  score >= 750 ? 'Xuất sắc' : score >= 680 ? 'Tốt' : score >= 600 ? 'Khá' : score >= 500 ? 'Trung bình' : 'Kém';
