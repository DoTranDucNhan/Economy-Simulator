import { Earth, Info, Loader2, LocateFixed, Map as MapIcon, Radar, RefreshCw, Satellite, Search, Stamp } from 'lucide-react';
import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { TIER_STYLES, type CategoryTier } from '../../config/balance';
import { MapPinSvg } from '../icons/GameSvgs';
import { REGION_NAME } from '../../config/region';
import { MAP_TILES, geocodeAddress, mapConfig } from '../../services/mapService';
import type { LatLng, MapStyle, OwnedProperty, PropertyPOI } from '../../types/game';
import { formatDistance } from '../../utils/format';
import { GooglePlacesBridge } from './GooglePlacesBridge';
import type { SeaTab } from './SeaRegionModal';
import { LeafletMap } from './LeafletMap';
import { MAX_PINS, PIN_STATUS_LABELS, TIER_PINS, buildPins, type MapPin, type TierFilter } from './pins';

interface WorldMapProps {
  /** Có nạp Google Places (khi có API key và chưa lỗi). */
  useGooglePlaces: boolean;
  mapStyle: MapStyle;
  onToggleMapStyle: () => void;
  center: LatLng;
  radius: number;
  pois: PropertyPOI[];
  properties: Record<string, OwnedProperty>;
  now: number;
  selectedId: string | null;
  hoveredId: string | null;
  tierFilter: TierFilter;
  loading: boolean;
  note: string;
  onSelectPoi: (poi: PropertyPOI) => void;
  onRequestMove: (position: LatLng, label?: string) => void;
  onLocate: () => void;
  onRefresh: () => void;
  onProviderReady: () => void;
  onProviderFailed: () => void;
  onOpenSea: (tab: SeaTab) => void;
}

export function WorldMap(props: WorldMapProps) {
  const { useGooglePlaces, mapStyle, center, radius, pois, properties, now, selectedId, hoveredId, tierFilter, loading, note } = props;
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [showLegend, setShowLegend] = useState(false);

  const pins = useMemo(() => buildPins(pois, properties, now, tierFilter, center), [pois, properties, now, tierFilter, center]);
  const onSelect = (pin: MapPin) => props.onSelectPoi(pin.poi);

  const onSearch = async (event: FormEvent) => {
    event.preventDefault();
    setSearching(true);
    setSearchError('');
    try {
      const result = await geocodeAddress(query);
      if (result) props.onRequestMove(result, result.label);
      else setSearchError(`Không tìm thấy địa điểm trong ${REGION_NAME}.`);
    } catch {
      setSearchError('Lỗi tìm kiếm, thử lại sau.');
    } finally {
      setSearching(false);
    }
  };

  const nextStyle: MapStyle = mapStyle === 'roadmap' ? 'satellite' : 'roadmap';

  return (
    <div className="relative h-full w-full overflow-hidden">
      <LeafletMap
        center={center}
        radius={radius}
        pins={pins}
        selectedId={selectedId}
        hoveredId={hoveredId}
        mapStyle={mapStyle}
        onSelect={onSelect}
        onMapClick={(position) => props.onRequestMove(position)}
      />
      {useGooglePlaces && mapConfig.googleApiKey && (
        <GooglePlacesBridge onReady={props.onProviderReady} onFailed={props.onProviderFailed} />
      )}

      <form onSubmit={onSearch} className="absolute left-3 right-16 top-3 z-[500] max-w-md lg:left-[25.5rem]">
        <div className="glass flex items-center gap-2 rounded-2xl px-3 py-2.5">
          <Search size={16} className="text-slate-200" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Tìm địa chỉ trong TP.HCM để di chuyển..."
            className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-300/70"
          />
          {searching && <Loader2 size={16} className="animate-spin text-emerald-400" />}
        </div>
        {searchError && <p className="mt-1 rounded-lg bg-rose-500/90 px-2 py-1 text-xs">{searchError}</p>}
        <div className="mt-2 flex gap-2">
          <button type="button" onClick={() => props.onOpenSea('map')} className="glass flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-cyan-100 hover:bg-white/20">
            <Earth size={14} className="text-cyan-300" /> Đông Nam Á
          </button>
          <button type="button" onClick={() => props.onOpenSea('embassy')} className="glass flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-white/20">
            <Stamp size={14} className="text-amber-300" /> Visa & Hộ chiếu
          </button>
        </div>
      </form>

      <div className="absolute right-3 top-3 z-[500] flex flex-col gap-2">
        <MapButton label="Định vị của tôi" onClick={props.onLocate}>
          <LocateFixed size={18} />
        </MapButton>
        <MapButton label="Quét lại Radar" onClick={props.onRefresh}>
          <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
        </MapButton>
        <MapButton label={`Chuyển sang ${MAP_TILES[nextStyle].label}`} onClick={props.onToggleMapStyle}>
          {nextStyle === 'satellite' ? <Satellite size={18} /> : <MapIcon size={18} />}
        </MapButton>
        <MapButton label="Chú thích" onClick={() => setShowLegend((value) => !value)}>
          <Info size={18} />
        </MapButton>
      </div>

      {showLegend && (
        <div className="card absolute right-16 top-[9.75rem] z-[500] max-w-[16rem] space-y-1.5 p-3 text-xs">
          <p className="label">Màu ghim theo phân hạng</p>
          {([1, 2, 3, 4] as CategoryTier[]).map((tier) => (
            <div key={tier} className="flex items-center gap-2">
              <MapPinSvg tier={TIER_PINS[tier]} size={16} />
              {tier} · {TIER_STYLES[tier].label}
            </div>
          ))}
          <p className="label pt-1">Trạng thái</p>
          <div className="flex items-center gap-2 text-slate-300">
            <MapPinSvg tier="small" owned size={16} /> {PIN_STATUS_LABELS.owned}
          </div>
          <div className="text-slate-300">{PIN_STATUS_LABELS.pending}</div>
          <div className="text-slate-300">{PIN_STATUS_LABELS.soldout}</div>
          <div className="flex items-center gap-2">
            <span className="h-0 w-3 border-t-2 border-dashed border-amber-400" />
            Ranh giới {REGION_NAME} (gần đúng)
          </div>
          <p className="pt-1 text-[10px] text-slate-400">Hiển thị tối đa {MAX_PINS} ghim nổi bật nhất theo bộ lọc.</p>
        </div>
      )}

      <div className="glass absolute bottom-[19.75rem] left-3 z-[500] flex max-w-[85%] items-center gap-2 rounded-full lg:bottom-24 lg:left-[25.5rem] lg:max-w-md px-3 py-1.5 text-[11px] text-slate-300 shadow backdrop-blur">
        {loading ? <Loader2 size={13} className="animate-spin text-emerald-400" /> : <Radar size={13} className="text-emerald-400" />}
        <span className="truncate">
          Radar {formatDistance(radius)} · {loading ? 'Đang quét...' : note || 'Sẵn sàng'}
        </span>
      </div>
    </div>
  );
}

function MapButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className="glass grid h-11 w-11 place-items-center rounded-xl text-slate-100 transition hover:bg-white/20 active:scale-95"
    >
      {children}
    </button>
  );
}
