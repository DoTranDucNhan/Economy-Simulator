import { Briefcase, ChartCandlestick, Heart, Map as MapIcon, PieChart, type LucideIcon } from 'lucide-react';
import type { TabId } from '../../types/game';

interface BottomNavProps {
  active: TabId;
  onChange: (tab: TabId) => void;
  badges: Partial<Record<TabId, number>>;
}

const TABS: { id: TabId; label: string; Icon: LucideIcon }[] = [
  { id: 'buy', label: 'Bản đồ', Icon: MapIcon },
  { id: 'assets', label: 'Tài sản', Icon: Briefcase },
  { id: 'markets', label: 'Thị trường', Icon: ChartCandlestick },
  { id: 'life', label: 'Đời sống', Icon: Heart },
  { id: 'finance', label: 'Tài chính', Icon: PieChart },
];

/** Floating Dock bo tròn nổi giữa đáy màn hình. */
export function BottomNav({ active, onChange, badges }: BottomNavProps) {
  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[950] flex justify-center px-3">
      <div className="pointer-events-auto flex w-full max-w-md gap-1 rounded-2xl border border-slate-700/60 bg-slate-900/75 p-1.5 shadow-2xl shadow-black/50 backdrop-blur-md">
        {TABS.map(({ id, label, Icon }) => {
          const isActive = id === active;
          const badge = badges[id] ?? 0;
          return (
            <button
              key={id}
              onClick={() => onChange(id)}
              className={`relative flex flex-1 flex-col items-center gap-0.5 rounded-xl py-2 text-[10px] font-semibold transition sm:text-[11px] ${
                isActive
                  ? 'bg-gradient-to-b from-emerald-400 to-teal-600 text-slate-950 shadow-[0_0_18px_rgba(16,185,129,0.55)]'
                  : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
              }`}
            >
              <span className="relative">
                <Icon size={19} strokeWidth={isActive ? 2.6 : 2} />
                {badge > 0 && (
                  <span className="num absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] text-white ring-2 ring-slate-900">
                    {badge}
                  </span>
                )}
              </span>
              {label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
