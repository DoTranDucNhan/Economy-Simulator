import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

interface ModalProps {
  title: ReactNode;
  icon?: ReactNode;
  size?: 'md' | 'lg';
  onClose: () => void;
  children: ReactNode;
}

/** Hộp thoại giữa màn hình, cuộn được khi nội dung dài. */
export function Modal({ title, icon, size = 'md', onClose, children }: ModalProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[1150] flex items-end justify-center sm:items-center sm:p-4">
      <button aria-label="Đóng" className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <section
        className={`relative flex max-h-[92vh] w-full animate-slide-up flex-col overflow-hidden rounded-t-3xl border border-slate-800/80 bg-slate-900/95 shadow-2xl sm:rounded-3xl ${
          size === 'lg' ? 'sm:max-w-4xl' : 'sm:max-w-lg'
        }`}
      >
        <header className="flex items-center gap-3 border-b border-slate-800/80 px-5 py-4">
          {icon}
          <h2 className="flex-1 truncate text-lg font-bold">{title}</h2>
          <button className="btn-ghost h-9 w-9 p-0" onClick={onClose} aria-label="Đóng">
            <X size={18} />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </section>
    </div>
  );
}
