import { Briefcase, Gavel, Map, PieChart, Sparkles, type LucideIcon } from 'lucide-react';
import type { TabId } from '../../types/game';

interface BottomNavProps {
  active: TabId;
  onChange: (tab: TabId) => void;
  badges: Partial<Record<TabId, number>>;
}

const TABS: { id: TabId; label: string; Icon: LucideIcon }[] = [
  { id: 'buy', label: 'Bản đồ', Icon: Map },
  { id: 'portfolio', label: 'Danh mục', Icon: Briefcase },
  { id: 'market', label: 'Sàn GD', Icon: Gavel },
  { id: 'skills', label: 'Kỹ năng', Icon: Sparkles },
  { id: 'finance', label: 'Tài chính', Icon: PieChart },
];

export function BottomNav({ active, onChange, badges }: BottomNavProps) {
  return (
    <nav className="z-[900] border-t border-white/5 bg-ink-900/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="mx-auto grid max-w-2xl grid-cols-5">
        {TABS.map(({ id, label, Icon }) => {
          const isActive = id === active;
          const badge = badges[id] ?? 0;
          return (
            <button
              key={id}
              onClick={() => onChange(id)}
              className={`relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold transition ${
                isActive ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {isActive && <span className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-emerald-400" />}
              <span className="relative">
                <Icon size={21} strokeWidth={isActive ? 2.5 : 2} />
                {badge > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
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
