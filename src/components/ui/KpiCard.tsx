import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export type KpiTone = 'sky' | 'emerald' | 'cyan' | 'violet' | 'amber' | 'blue' | 'rose' | 'purple' | 'orange' | 'slate';

/** Class Tailwind viết đầy đủ (không ghép chuỗi động) để JIT nhận diện được. */
export const TONE_CLASSES: Record<KpiTone, { card: string; icon: string; text: string; bar: string }> = {
  sky: { card: 'from-sky-500/15 border-sky-500/30', icon: 'bg-sky-500/20 text-sky-300', text: 'text-sky-200', bar: 'bg-sky-400' },
  emerald: { card: 'from-emerald-500/15 border-emerald-500/30', icon: 'bg-emerald-500/20 text-emerald-300', text: 'text-emerald-300', bar: 'bg-emerald-400' },
  cyan: { card: 'from-cyan-500/15 border-cyan-500/30', icon: 'bg-cyan-500/20 text-cyan-300', text: 'text-cyan-200', bar: 'bg-cyan-400' },
  violet: { card: 'from-violet-500/15 border-violet-500/30', icon: 'bg-violet-500/20 text-violet-300', text: 'text-violet-200', bar: 'bg-violet-400' },
  amber: { card: 'from-amber-500/15 border-amber-500/30', icon: 'bg-amber-500/20 text-amber-300', text: 'text-amber-200', bar: 'bg-amber-400' },
  blue: { card: 'from-blue-500/15 border-blue-500/30', icon: 'bg-blue-500/20 text-blue-300', text: 'text-blue-200', bar: 'bg-blue-400' },
  rose: { card: 'from-rose-500/15 border-rose-500/30', icon: 'bg-rose-500/20 text-rose-300', text: 'text-rose-300', bar: 'bg-rose-400' },
  purple: { card: 'from-purple-500/15 border-purple-500/30', icon: 'bg-purple-500/20 text-purple-300', text: 'text-purple-200', bar: 'bg-purple-400' },
  orange: { card: 'from-orange-500/15 border-orange-500/30', icon: 'bg-orange-500/20 text-orange-300', text: 'text-orange-200', bar: 'bg-orange-400' },
  slate: { card: 'from-slate-500/10 border-slate-700/60', icon: 'bg-slate-700/60 text-slate-300', text: 'text-slate-100', bar: 'bg-slate-400' },
};

export function IconBadge({ icon: Icon, tone, size = 'md' }: { icon: LucideIcon; tone: KpiTone; size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'h-7 w-7 rounded-lg' : 'h-9 w-9 rounded-xl';
  return (
    <span className={`grid shrink-0 place-items-center ${box} ${TONE_CLASSES[tone].icon}`}>
      <Icon size={size === 'sm' ? 14 : 18} strokeWidth={2.2} />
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
  const classes = TONE_CLASSES[tone];
  return (
    <div className={`rounded-2xl border bg-gradient-to-br to-slate-900/80 p-3 shadow-xl shadow-black/20 ${classes.card}`}>
      <div className="flex items-center gap-2">
        {iconNode ? <span className="grid h-7 w-7 shrink-0 place-items-center">{iconNode}</span> : <IconBadge icon={icon} tone={tone} size="sm" />}
        <span className="label truncate">{label}</span>
      </div>
      <div className={`num mt-2 truncate text-lg ${classes.text}`}>{value}</div>
      {hint && <div className="mt-0.5 truncate text-[11px] text-slate-400">{hint}</div>}
      {children}
    </div>
  );
}

/** Thanh chia vạch (vd. 10 nấc cấp kỹ năng, sức chứa BĐS). */
export function SegmentBar({ value, max, tone, segments }: { value: number; max: number; tone: KpiTone; segments?: number }) {
  const count = segments ?? max;
  const filled = Math.round((value / Math.max(1, max)) * count);
  return (
    <div className="flex gap-1">
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          className={`h-1.5 flex-1 rounded-full ${index < filled ? `${TONE_CLASSES[tone].bar} shadow-[0_0_6px_currentColor]` : 'bg-slate-700/70'}`}
        />
      ))}
    </div>
  );
}
