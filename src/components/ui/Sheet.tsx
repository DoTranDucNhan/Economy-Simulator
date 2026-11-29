import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

interface SheetProps {
  open: boolean;
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}

/** Bottom sheet trên mobile, panel nổi bên phải trên desktop. */
export function Sheet({ open, title, subtitle, icon, onClose, children, footer }: SheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[1100] flex items-end justify-center sm:items-center lg:justify-end lg:p-4">
      <button aria-label="Đóng" className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <section className="relative flex max-h-[92vh] w-full animate-slide-up flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-ink-900 sm:max-w-lg sm:rounded-3xl lg:h-full lg:max-h-none">
        <header className="flex items-start gap-3 border-b border-white/5 p-4">
          {icon}
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-bold">{title}</h2>
            {subtitle && <div className="mt-0.5 text-xs text-slate-400">{subtitle}</div>}
          </div>
          <button className="btn-ghost h-9 w-9 shrink-0 p-0" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </header>
        <div className="flex-1 space-y-4 overflow-y-auto p-4">{children}</div>
        {footer && <footer className="border-t border-white/5 bg-ink-900/95 p-4">{footer}</footer>}
      </section>
    </div>
  );
}
