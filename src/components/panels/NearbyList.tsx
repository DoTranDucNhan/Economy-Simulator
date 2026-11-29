import { ChevronDown, ChevronUp, Loader2, Radar } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CATEGORIES, TIER_STYLES, type CategoryTier } from '../../config/balance';
import { availablePercent, distanceMeters, sharePrice } from '../../engine/economy';
import type { LatLng, OwnedProperty, PropertyPOI } from '../../types/game';
import type { MarketContext } from '../../types/expansion';
import { formatDistance, formatPercent, formatVnd } from '../../utils/format';
import { getPinStatus, matchesFilter, type TierFilter } from '../map/pins';

interface NearbyListProps {
  pois: PropertyPOI[];
  center: LatLng;
  properties: Record<string, OwnedProperty>;
  now: number;
  ctx: MarketContext;
  loading: boolean;
  selectedId: string | null;
  filter: TierFilter;
  onFilter: (filter: TierFilter) => void;
  onHover: (id: string | null) => void;
  onSelect: (poi: PropertyPOI) => void;
}

const FILTERS: TierFilter[] = ['all', 1, 2, 3, 4];

const STATUS_TEXT = {
  owned: 'text-profit',
  pending: 'text-usd',
};

export function NearbyList(props: NearbyListProps) {
  const { pois, center, properties, now, ctx, loading, selectedId, filter } = props;
  const [expanded, setExpanded] = useState(false);

  const counts = useMemo(() => {
    const result: Record<string, number> = { all: pois.length };
    for (const poi of pois) {
      const tier = CATEGORIES[poi.category].tier;
      result[tier] = (result[tier] ?? 0) + 1;
    }
    return result;
  }, [pois]);

  const items = useMemo(
    () =>
      pois
        .filter((poi) => matchesFilter(poi, filter))
        .map((poi) => ({ poi, distance: distanceMeters(center, poi) }))
        .sort((a, b) => a.distance - b.distance),
    [pois, center, filter],
  );

  return (
    <aside
      className={`absolute inset-x-0 bottom-0 z-[600] flex flex-col overflow-hidden border-t border-line bg-surface transition-[height] duration-300 lg:inset-y-0 lg:left-0 lg:right-auto lg:h-auto lg:w-96 lg:border-r lg:border-t-0 ${
        expanded ? 'h-[62%]' : 'h-[13.5rem]'
      }`}
    >
      <button className="flex items-center gap-2 border-b border-line px-4 py-3 text-left lg:pointer-events-none" onClick={() => setExpanded((value) => !value)}>
        <Radar size={16} className="text-muted" />
        <h2 className="flex flex-1 items-center gap-2 text-sm font-bold">
          Radar địa điểm <span className="num font-normal text-muted">({pois.length})</span>
          {loading && <Loader2 size={14} className="animate-spin text-muted" />}
        </h2>
        <span className="text-muted lg:hidden">{expanded ? <ChevronDown size={18} /> : <ChevronUp size={18} />}</span>
      </button>

      <div className="flex flex-wrap gap-x-4 gap-y-1 border-b border-line px-4 py-2">
        {FILTERS.map((item) => {
          const active = filter === item;
          const style = item === 'all' ? null : TIER_STYLES[item];
          return (
            <button
              key={item}
              onClick={() => props.onFilter(item)}
              className={`flex items-center gap-1.5 border-b-2 py-1 text-xs font-semibold transition-colors ${
                active ? 'border-accent text-fg' : 'border-transparent text-muted hover:text-fg'
              }`}
            >
              {style && <span className="h-2 w-2 rounded-full" style={{ background: style.color }} />}
              {item === 'all' ? 'Tất cả' : style?.label}
              <span className="num font-normal text-subtle">{counts[item] ?? 0}</span>
            </button>
          );
        })}
      </div>

      <ul className="flex-1 divide-y divide-line overflow-y-auto" onMouseLeave={() => props.onHover(null)}>
        {items.length === 0 && !loading && <li className="py-6 text-center text-sm text-muted">Không có địa điểm phù hợp.</li>}
        {items.map(({ poi, distance }) => {
          const owned = properties[poi.id];
          const status = getPinStatus(poi, owned, now);
          const tierStyle = TIER_STYLES[CATEGORIES[poi.category].tier as CategoryTier];
          const available = availablePercent(poi, owned?.ownership ?? 0);
          return (
            <li key={poi.id}>
              <button
                onClick={() => props.onSelect(poi)}
                onMouseEnter={() => props.onHover(poi.id)}
                className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-inset ${
                  selectedId === poi.id ? 'bg-inset' : ''
                } ${status === 'soldout' ? 'opacity-50' : ''}`}
              >
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: tierStyle.color }} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm">{poi.name}</span>
                    {(status === 'owned' || status === 'pending') && (
                      <span className={`shrink-0 text-[11px] font-semibold ${STATUS_TEXT[status]}`}>
                        {status === 'owned' ? `Sở hữu ${formatPercent(owned?.ownership ?? 0)}` : 'Giấy tờ'}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-muted">
                    {CATEGORIES[poi.category].label} · {formatDistance(distance)} · còn <span className="num">{formatPercent(available, 0)}</span>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="num text-sm">{formatVnd(sharePrice(poi, 1, ctx), true)}</div>
                  <div className="text-[10px] text-subtle">/ 1%</div>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
