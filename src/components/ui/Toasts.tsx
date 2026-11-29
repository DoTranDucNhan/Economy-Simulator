import { AlertCircle, CheckCircle2, Coins, Info } from 'lucide-react';
import type { Toast } from '../../hooks/useGameEngine';
import type { ToastTone } from '../../types/game';

const STYLES: Record<ToastTone, { className: string; Icon: typeof Info }> = {
  success: { className: 'text-profit', Icon: CheckCircle2 },
  error: { className: 'text-loss', Icon: AlertCircle },
  info: { className: 'text-accent', Icon: Info },
  gold: { className: 'text-usd', Icon: Coins },
};

interface ToastsProps {
  toasts: Toast[];
  onDismiss: (id: number) => void;
}

export function Toasts({ toasts, onDismiss }: ToastsProps) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[4.5rem] z-[1200] flex flex-col items-center gap-2 px-4 lg:bottom-auto lg:left-auto lg:right-4 lg:top-[5rem] lg:w-[24rem] lg:items-end lg:px-0">
      {toasts.map((toast) => {
        const { className, Icon } = STYLES[toast.tone];
        return (
          <button
            key={toast.id}
            onClick={() => onDismiss(toast.id)}
            className={`pointer-events-auto flex w-full max-w-md animate-slide-up items-start gap-2 rounded-md border border-line bg-surface px-3 py-2.5 text-left text-sm text-fg`}
          >
            <Icon size={17} className={`mt-0.5 shrink-0 ${className}`} />
            <span>{toast.message}</span>
          </button>
        );
      })}
    </div>
  );
}
