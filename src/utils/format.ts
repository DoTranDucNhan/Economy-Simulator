const vndFormatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const decimalFormatter = (digits: number) =>
  new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: digits });
const usdFormatter = new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

const TY = 1_000_000_000;
const TR = 1_000_000;

/** VNĐ kiểu Việt Nam: `500.000 ₫`, gọn: `12,5 Tr ₫`, `1,25 Tỷ ₫`. */
export function formatVnd(value: number, compact = false): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  if (compact && abs >= TY) return `${sign}${decimalFormatter(2).format(abs / TY)} Tỷ ₫`;
  if (compact && abs >= TR) return `${sign}${decimalFormatter(1).format(abs / TR)} Tr ₫`;
  return `${sign}${vndFormatter.format(Math.round(abs))} ₫`;
}

export const formatVndSigned = (value: number, compact = true) => `${value >= 0 ? '+' : ''}${formatVnd(value, compact)}`;

export function formatUsd(value: number, withCode = false): string {
  const sign = value < 0 ? '-' : '';
  return `${sign}$${usdFormatter.format(Math.abs(value))}${withCode ? ' USD' : ''}`;
}

export const formatUsdSigned = (value: number) => `${value >= 0 ? '+' : ''}${formatUsd(value)}`;

export function formatPercent(value: number, digits = 1): string {
  return `${decimalFormatter(digits).format(Number(value.toFixed(digits)))}%`;
}

export function formatNumber(value: number): string {
  return vndFormatter.format(value);
}

/** Thời lượng thực tế (giây). */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.ceil(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}g ${m.toString().padStart(2, '0')}p`;
  if (m > 0) return `${m}p ${s.toString().padStart(2, '0')}s`;
  return `${s}s`;
}

/** Thời lượng trong game (ms) dạng "2 ngày 4 giờ" / "3 giờ 20 phút". */
export function formatGameDuration(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return `${days} ngày ${hours} giờ`;
  if (hours > 0) return `${hours} giờ ${mins} phút`;
  return `${mins} phút`;
}

const pad = (value: number) => value.toString().padStart(2, '0');

/** Lịch game dùng getter UTC để không phụ thuộc múi giờ máy. */
export function formatGameDate(time: number): string {
  const date = new Date(time);
  return `${pad(date.getUTCDate())}/${pad(date.getUTCMonth() + 1)}/${date.getUTCFullYear()}`;
}

export function formatGameClock(time: number): string {
  const date = new Date(time);
  return `${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
}

export const formatGameDateTime = (time: number) => `${formatGameDate(time)} ${formatGameClock(time)}`;

export function formatDistance(meters: number): string {
  return meters >= 1000 ? `${decimalFormatter(1).format(meters / 1000)} km` : `${Math.round(meters)} m`;
}

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const roundTo = (value: number, step: number) => Math.round(value / step) * step;
