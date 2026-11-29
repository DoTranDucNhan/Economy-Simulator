import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export type KpiTone = 'sky' | 'emerald' | 'cyan' | 'violet' | 'amber' | 'blue' | 'rose' | 'purple' | 'orange' | 'slate';

/**
 * Giao diện tối giản: mọi ô KPI dùng chung nền phẳng.
 * `tone` chỉ còn quyết định màu số liệu cho 3 nghĩa: lợi nhuận, chi phí, USD.
 */
const TONE_TEXT: Record<KpiTone, string> = {
  emerald: 'text-profit',
  rose: 'text-loss',
  amber: 'text-usd',
  sky: 'text-fg',
  cyan: 'text-fg',
  violet: 'text-fg',
  blue: 'text-fg',
  purple: 'text-fg',
  orange: 'text-fg',
  slate: 'text-fg',
};

const TONE_BAR: Partial<Record<KpiTone, string>> = { emerald: 'bg-profit', rose: 'bg-loss', amber: 'bg-usd' };

export function IconBadge({ icon: Icon, size = 'md' }: { icon: LucideIcon; tone?: KpiTone; size?: 'sm' | 'md' }) {
  return (
    <span className={`grid shrink-0 place-items-center text-muted ${size === 'sm' ? 'h-6 w-6' : 'h-8 w-8'}`}>
      <Icon size={size === 'sm' ? 15 : 18} strokeWidth={2} />
    </span>
  );
}

interface KpiCardProps {
  tone: KpiTone;
  icon: LucideIcon;
  /** SVG tài nguyên game (tờ tiền, két...) thay cho icon lucide. */
  iconNode?: ReactNode;
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  children?: ReactNode;
}

export function KpiCard({ tone, icon, iconNode, label, value, hint, children }: KpiCardProps) {
  return (
    <div className="card p-3">
      <div className="flex items-center gap-1.5">
        {iconNode ? <span className="grid h-6 w-6 shrink-0 place-items-center">{iconNode}</span> : <IconBadge icon={icon} size="sm" />}
        <span className="label truncate">{label}</span>
      </div>
      <div className={`num mt-2 truncate text-lg ${TONE_TEXT[tone]}`}>{value}</div>
      {hint && <div className="mt-0.5 truncate text-xs text-muted">{hint}</div>}
      {children}
    </div>
  );
}

/** Thanh chia vạch (vd. 10 nấc cấp kỹ năng, sức chứa BĐS). */
export function SegmentBar({ value, max, tone, segments }: { value: number; max: number; tone: KpiTone; segments?: number }) {
  const count = segments ?? max;
  const filled = Math.round((value / Math.max(1, max)) * count);
  const bar = TONE_BAR[tone] ?? 'bg-accent';
  return (
    <div className="flex gap-1">
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className={`h-1.5 flex-1 rounded-sm ${index < filled ? bar : 'bg-line'}`} />
      ))}
    </div>
  );
}
