const compactFormatter = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const fullFormatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export function formatMoney(value: number, compact = false): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(value);
  const body = compact && abs >= 10_000 ? compactFormatter.format(abs) : fullFormatter.format(abs);
  return `${sign}$${body}`;
}

export const formatSigned = (value: number, compact = true) =>
  `${value >= 0 ? '+' : ''}${formatMoney(value, compact)}`;

export function formatPercent(value: number, digits = 1): string {
  return `${Number(value.toFixed(digits))}%`;
}

export function formatNumber(value: number): string {
  return fullFormatter.format(value);
}

export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.ceil(totalSeconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}g ${m.toString().padStart(2, '0')}p`;
  if (m > 0) return `${m}p ${s.toString().padStart(2, '0')}s`;
  return `${s}s`;
}

export function formatDistance(meters: number): string {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

export function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    day: '2-digit',
    month: '2-digit',
  });
}

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const roundTo = (value: number, step: number) => Math.round(value / step) * step;
