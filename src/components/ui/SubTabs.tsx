import type { LucideIcon } from 'lucide-react';

export interface SubTab<T extends string> {
  id: T;
  label: string;
  icon: LucideIcon;
  badge?: number;
}

interface SubTabsProps<T extends string> {
  tabs: SubTab<T>[];
  active: T;
  onChange: (id: T) => void;
}

/** Thanh tab con phẳng: tab đang chọn gạch chân màu nhấn. */
export function SubTabs<T extends string>({ tabs, active, onChange }: SubTabsProps<T>) {
  return (
    <div className="sticky top-0 z-[40] mb-4 border-b border-line bg-app">
      <div className="mx-auto flex max-w-5xl px-4">
        {tabs.map(({ id, label, icon: Icon, badge = 0 }) => (
          <button
            key={id}
            onClick={() => onChange(id)}
            className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 border-b-2 px-2 py-3 text-xs font-semibold transition-colors sm:text-sm ${
              active === id ? 'border-accent text-fg' : 'border-transparent text-muted hover:text-fg'
            }`}
          >
            <Icon size={15} className="shrink-0" />
            <span className="truncate">{label}</span>
            {badge > 0 && <span className="num rounded bg-loss/15 px-1.5 text-[10px] text-loss">{badge}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
