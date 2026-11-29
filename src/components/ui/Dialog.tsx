import type { ReactNode } from 'react';

interface DialogProps {
  open: boolean;
  icon?: ReactNode;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger' | 'gold';
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
}

const BUTTONS = { primary: 'btn-primary', danger: 'btn-danger', gold: 'btn-gold' };

export function Dialog({
  open,
  icon,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Huỷ',
  tone = 'primary',
  confirmDisabled,
  onConfirm,
  onCancel,
}: DialogProps) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[1150] grid place-items-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onCancel} />
      <div className="card relative w-full max-w-sm animate-slide-up bg-ink-900 p-5 text-center">
        {icon && <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-white/5">{icon}</div>}
        <h2 className="text-lg font-bold">{title}</h2>
        <div className="mt-2 text-sm text-slate-300">{children}</div>
        <div className="mt-5 flex gap-2">
          {onCancel && (
            <button className="btn-ghost flex-1" onClick={onCancel}>
              {cancelLabel}
            </button>
          )}
          <button className={`${BUTTONS[tone]} flex-1`} onClick={onConfirm} disabled={confirmDisabled}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
