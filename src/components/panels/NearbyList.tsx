import { ChevronDown, ChevronUp, Loader2, MapPin, Radar } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CATEGORIES, TIER_STYLES, type CategoryTier } from '../../config/balance';
import { availablePercent, distanceMeters, sharePrice } from '../../engine/economy';
import type { LatLng, OwnedProperty, PropertyPOI } from '../../types/game';
import type { MarketContext } from '../../types/expansion';
import { formatDistance, formatPercent, formatVnd } from '../../utils/format';
import { CategoryIcon } from '../ui/CategoryIcon';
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

const STATUS_BADGES = {
  owned: 'bg-emerald-500/20 text-emerald-300',
  pending: 'bg-amber-500/20 text-amber-300',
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
      className={`card absolute inset-x-2 bottom-[5.25rem] z-[600] flex flex-col overflow-hidden transition-[height] duration-300 lg:bottom-24 lg:left-3 lg:right-auto lg:top-3 lg:h-auto lg:w-96 ${
        expanded ? 'h-[62%]' : 'h-[13.5rem]'
      }`}
    >
      <button className="flex items-center gap-2 px-4 pb-1 pt-3 text-left lg:pointer-events-none" onClick={() => setExpanded((value) => !value)}>
        <span className="grid h-8 w-8 place-items-center rounded-xl bg-emerald-500/20 text-emerald-300">
          <Radar size={16} />
        </span>
        <h2 className="flex flex-1 items-center gap-2 font-bold">
          Radar địa điểm
          <span className="chip num bg-emerald-500/15 text-emerald-300">{pois.length}</span>
          {loading && <Loader2 size={14} className="animate-spin text-emerald-400" />}
        </h2>
        <span className="text-slate-400 lg:hidden">{expanded ? <ChevronDown size={20} /> : <ChevronUp size={20} />}</span>
      </button>

      <div className="flex flex-wrap gap-1.5 px-4 py-2">
        {FILTERS.map((item) => {
          const active = filter === item;
          const style = item === 'all' ? null : TIER_STYLES[item];
          return (
            <button
              key={item}
              onClick={() => props.onFilter(item)}
              className={`chip shrink-0 gap-1.5 px-3 py-1.5 transition ${
                active ? 'bg-slate-100 text-slate-950' : 'border border-slate-700/70 bg-slate-800/60 text-slate-300 hover:text-white'
              }`}
            >
              {style && <span className="h-2 w-2 rounded-full" style={{ background: style.color }} />}
              {item === 'all' ? 'Tất cả' : style?.label}
              <span className="num opacity-60">{counts[item] ?? 0}</span>
            </button>
          );
        })}
      </div>

      <ul className="flex-1 space-y-1.5 overflow-y-auto px-3 pb-3" onMouseLeave={() => props.onHover(null)}>
        {items.length === 0 && !loading && <li className="py-6 text-center text-sm text-slate-500">Không có địa điểm phù hợp.</li>}
        {items.map(({ poi, distance }) => {
          const owned = properties[poi.id];
          const status = getPinStatus(poi, owned, now);
          const tier = CATEGORIES[poi.category].tier as CategoryTier;
          const tierStyle = TIER_STYLES[tier];
          const available = availablePercent(poi, owned?.ownership ?? 0);
          return (
            <li key={poi.id}>
              <button
                onClick={() => props.onSelect(poi)}
                onMouseEnter={() => props.onHover(poi.id)}
                className={`flex w-full items-center gap-3 rounded-xl border-l-4 p-2.5 text-left transition hover:bg-slate-800/80 ${tierStyle.border} ${
                  selectedId === poi.id ? 'bg-slate-800/90' : 'bg-slate-950/40'
                } ${status === 'soldout' ? 'opacity-60' : ''}`}
              >
                <CategoryIcon category={poi.category} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-semibold">{poi.name}</span>
                    {(status === 'owned' || status === 'pending') && (
                      <span className={`chip px-1.5 py-0 text-[9px] ${STATUS_BADGES[status]}`}>
                        {status === 'owned' ? `${formatPercent(owned?.ownership ?? 0)}` : 'Giấy tờ'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <span className={tierStyle.text}>{CATEGORIES[poi.category].label}</span>
                    <span className="flex items-center gap-0.5">
                      <MapPin size={10} />
                      {formatDistance(distance)}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-700/70">
                      <div className="h-full rounded-full" style={{ width: `${available}%`, background: tierStyle.color }} />
                    </div>
                    <span className="num text-[10px] text-slate-400">còn {formatPercent(available, 0)}</span>
                  </div>
                </div>
                <div className={`shrink-0 rounded-lg px-2 py-1 text-right ${tierStyle.bg}`}>
                  <div className={`num text-xs ${tierStyle.text}`}>{formatVnd(sharePrice(poi, 1, ctx), true)}</div>
                  <div className="text-[9px] text-slate-400">/ 1%</div>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
