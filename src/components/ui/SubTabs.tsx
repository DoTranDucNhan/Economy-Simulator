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

/** Segmented control cho các tab con trong mỗi mục lớn của Dock. */
export function SubTabs<T extends string>({ tabs, active, onChange }: SubTabsProps<T>) {
  return (
    <div className="sticky top-0 z-[40] bg-[#070B14]/90 px-4 pb-2 pt-4 backdrop-blur">
      <div className="card mx-auto flex max-w-5xl gap-1 p-1">
        {tabs.map(({ id, label, icon: Icon, badge = 0 }) => (
          <button
            key={id}
            onClick={() => onChange(id)}
            className={`relative flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-semibold transition sm:text-sm ${
              active === id
                ? 'bg-gradient-to-b from-slate-100 to-slate-300 text-slate-950 shadow-[0_0_14px_rgba(226,232,240,0.25)]'
                : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
            }`}
          >
            <Icon size={15} className="shrink-0" />
            <span className="truncate">{label}</span>
            {badge > 0 && (
              <span className="num absolute -top-1.5 right-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] text-white">
                {badge}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
