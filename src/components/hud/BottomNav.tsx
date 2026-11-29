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

/** Thanh điều hướng phẳng gắn đáy màn hình; tab đang chọn có gạch xanh phía trên. */
export function BottomNav({ active, onChange, badges }: BottomNavProps) {
  return (
    <nav className="z-[950] border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-2xl grid-cols-5">
        {TABS.map(({ id, label, Icon }) => {
          const isActive = id === active;
          const badge = badges[id] ?? 0;
          return (
            <button
              key={id}
              onClick={() => onChange(id)}
              className={`-mt-px flex flex-col items-center gap-1 border-t-2 py-2 text-[11px] font-semibold transition-colors ${
                isActive ? 'border-accent text-fg' : 'border-transparent text-muted hover:text-fg'
              }`}
            >
              <span className="relative">
                <Icon size={19} strokeWidth={2} />
                {badge > 0 && <span className="num absolute -right-3 -top-1 rounded bg-loss px-1 text-[9px] leading-4 text-app">{badge}</span>}
              </span>
              {label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
