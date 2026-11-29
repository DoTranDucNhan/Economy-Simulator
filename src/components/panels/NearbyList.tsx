import { ChevronDown, ChevronUp, Loader2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CATEGORIES, TIER_LABELS, type CategoryTier } from '../../config/balance';
import { availablePercent, distanceMeters, sharePrice } from '../../engine/economy';
import type { LatLng, OwnedProperty, PropertyPOI } from '../../types/game';
import { formatDistance, formatMoney, formatPercent } from '../../utils/format';
import { CategoryIcon } from '../ui/CategoryIcon';
import { PIN_STYLES, getPinStatus } from '../map/pins';

interface NearbyListProps {
  pois: PropertyPOI[];
  center: LatLng;
  properties: Record<string, OwnedProperty>;
  now: number;
  loading: boolean;
  selectedId: string | null;
  onSelect: (poi: PropertyPOI) => void;
}

type TierFilter = 'all' | CategoryTier;
const FILTERS: TierFilter[] = ['all', 1, 2, 3, 4];

export function NearbyList({ pois, center, properties, now, loading, selectedId, onSelect }: NearbyListProps) {
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState<TierFilter>('all');

  const items = useMemo(
    () =>
      pois
        .filter((poi) => filter === 'all' || CATEGORIES[poi.category].tier === filter)
        .map((poi) => ({ poi, distance: distanceMeters(center, poi) }))
        .sort((a, b) => a.distance - b.distance),
    [pois, center, filter],
  );

  return (
    <div
      className={`absolute inset-x-0 bottom-0 z-[600] flex flex-col rounded-t-3xl border-t border-white/10 bg-ink-900/95 shadow-2xl backdrop-blur transition-[height] duration-300 lg:inset-y-3 lg:left-3 lg:right-auto lg:h-auto lg:w-96 lg:rounded-3xl lg:border ${
        expanded ? 'h-[70%]' : 'h-[13.5rem]'
      }`}
    >
      <button className="flex items-center gap-2 px-4 pb-1 pt-3 text-left lg:pointer-events-none" onClick={() => setExpanded((value) => !value)}>
        <div className="flex-1">
          <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-white/20 lg:hidden" />
          <h2 className="flex items-center gap-2 font-bold">
            Địa điểm trong Radar
            <span className="chip bg-emerald-500/15 text-emerald-300">{pois.length}</span>
            {loading && <Loader2 size={14} className="animate-spin text-emerald-400" />}
          </h2>
        </div>
        <span className="text-slate-400 lg:hidden">{expanded ? <ChevronDown size={20} /> : <ChevronUp size={20} />}</span>
      </button>

      <div className="flex gap-1.5 overflow-x-auto px-4 py-2">
        {FILTERS.map((item) => (
          <button
            key={item}
            onClick={() => setFilter(item)}
            className={`chip shrink-0 px-3 py-1 ${filter === item ? 'bg-emerald-500 text-ink-950' : 'bg-white/5 text-slate-300'}`}
          >
            {item === 'all' ? 'Tất cả' : `${item} · ${TIER_LABELS[item]}`}
          </button>
        ))}
      </div>

      <ul className="flex-1 space-y-1.5 overflow-y-auto px-3 pb-3">
        {items.length === 0 && !loading && <li className="py-6 text-center text-sm text-slate-500">Không có địa điểm phù hợp.</li>}
        {items.map(({ poi, distance }) => {
          const owned = properties[poi.id];
          const status = getPinStatus(poi, owned, now);
          const available = availablePercent(poi, owned?.ownership ?? 0);
          return (
            <li key={poi.id}>
              <button
                onClick={() => onSelect(poi)}
                className={`flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition hover:bg-white/5 ${
                  selectedId === poi.id ? 'bg-white/10' : 'bg-white/[0.02]'
                }`}
              >
                <CategoryIcon category={poi.category} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: PIN_STYLES[status].color }} />
                    <span className="truncate text-sm font-semibold">{poi.name}</span>
                  </div>
                  <div className="truncate text-[11px] text-slate-400">
                    {CATEGORIES[poi.category].label} · {formatDistance(distance)} · còn {formatPercent(available)}
                    {owned && <span className="text-emerald-300"> · bạn {formatPercent(owned.ownership)}</span>}
                  </div>
                </div>
                <div className="text-right">
                  <div className="num text-sm font-bold text-emerald-300">{formatMoney(sharePrice(poi, 1), true)}</div>
                  <div className="text-[10px] text-slate-500">/ 1%</div>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
