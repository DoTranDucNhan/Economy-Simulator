import type { ReactNode } from 'react';

type Tone = 'default' | 'profit' | 'loss' | 'gold';

const TONES: Record<Tone, string> = {
  default: 'text-fg',
  profit: 'text-profit',
  loss: 'text-loss',
  gold: 'text-usd',
};

interface StatProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: Tone;
  icon?: ReactNode;
}

export function Stat({ label, value, hint, tone = 'default', icon }: StatProps) {
  return (
    <div className="rounded-lg border border-line bg-inset p-3">
      <div className="label flex items-center gap-1">
        {icon}
        {label}
      </div>
      <div className={`num mt-1 truncate text-sm ${TONES[tone]}`}>{value}</div>
      {hint && <div className="mt-0.5 truncate text-[11px] text-muted">{hint}</div>}
    </div>
  );
}

interface ProgressBarProps {
  value: number;
  max: number;
  className?: string;
  barClassName?: string;
}

export function ProgressBar({ value, max, className = 'h-1.5', barClassName = 'bg-accent' }: ProgressBarProps) {
  const percent = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className={`overflow-hidden rounded-md bg-inset ${className}`}>
      <div className={`h-full rounded-md transition-[width] duration-500 ${barClassName}`} style={{ width: `${percent}%` }} />
    </div>
  );
}

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="card flex flex-col items-center gap-2 px-6 py-10 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-lg bg-inset text-muted">{icon}</div>
      <h3 className="font-bold">{title}</h3>
      <p className="max-w-xs text-sm text-muted">{description}</p>
      {action}
    </div>
  );
}
