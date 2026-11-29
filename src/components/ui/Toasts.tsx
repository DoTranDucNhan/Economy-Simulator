import { AlertCircle, CheckCircle2, Coins, Info } from 'lucide-react';
import type { Toast } from '../../hooks/useGameEngine';
import type { ToastTone } from '../../types/game';

const STYLES: Record<ToastTone, { className: string; Icon: typeof Info }> = {
  success: { className: 'border-emerald-500/40 text-emerald-200', Icon: CheckCircle2 },
  error: { className: 'border-rose-500/40 text-rose-200', Icon: AlertCircle },
  info: { className: 'border-sky-500/40 text-sky-200', Icon: Info },
  gold: { className: 'border-amber-400/50 text-amber-200', Icon: Coins },
};

interface ToastsProps {
  toasts: Toast[];
  onDismiss: (id: number) => void;
}

export function Toasts({ toasts, onDismiss }: ToastsProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[5.75rem] z-[1200] flex flex-col items-center gap-2 px-4 lg:bottom-auto lg:left-auto lg:right-4 lg:top-[7.25rem] lg:w-[24rem] lg:items-end lg:px-0">
      {toasts.map((toast) => {
        const { className, Icon } = STYLES[toast.tone];
        return (
          <button
            key={toast.id}
            onClick={() => onDismiss(toast.id)}
            className={`pointer-events-auto flex w-full max-w-md animate-slide-up items-start gap-2 rounded-xl border bg-slate-900/95 px-3 py-2.5 text-left text-sm font-medium shadow-xl backdrop-blur ${className}`}
          >
            <Icon size={18} className="mt-0.5 shrink-0" />
            <span>{toast.message}</span>
          </button>
        );
      })}
    </div>
  );
}
