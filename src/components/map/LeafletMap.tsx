import L from 'leaflet';
import { useEffect, useMemo, useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Circle, MapContainer, Marker, Polygon, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { REGION_BOUNDS, REGION_MIN_ZOOM, REGION_POLYGONS } from '../../config/region';
import { MAP_TILES, mapConfig, metersToPixels, radarViewPadding } from '../../services/mapService';
import type { LatLng, MapStyle } from '../../types/game';
import { MapPinSvg } from '../icons/GameSvgs';
import { isOwnedStatus, pinTier, type MapPin } from './pins';

interface LeafletMapProps {
  center: LatLng;
  radius: number;
  pins: MapPin[];
  selectedId: string | null;
  hoveredId: string | null;
  mapStyle: MapStyle;
  onSelect: (pin: MapPin) => void;
  onMapClick: (position: LatLng) => void;
}

const MAX_SWEEP_PX = 3000;

const MAX_BOUNDS = L.latLngBounds([REGION_BOUNDS.south, REGION_BOUNDS.west], [REGION_BOUNDS.north, REGION_BOUNDS.east]);

/** Vòng ngoài phủ tối mọi thứ, các đa giác TP.HCM là "lỗ" để vùng chơi sáng rõ. */
const OUTSIDE_RING: [number, number][] = [
  [REGION_BOUNDS.south - 3, REGION_BOUNDS.west - 3],
  [REGION_BOUNDS.south - 3, REGION_BOUNDS.east + 3],
  [REGION_BOUNDS.north + 3, REGION_BOUNDS.east + 3],
  [REGION_BOUNDS.north + 3, REGION_BOUNDS.west - 3],
];
const REGION_MASK: [number, number][][] = [
  OUTSIDE_RING,
  ...REGION_POLYGONS.map((polygon) => polygon.map((point): [number, number] => [point.lat, point.lng])),
];

const stationIcon = L.divIcon({ className: '', html: '<div class="station-pin"></div>', iconSize: [22, 22], iconAnchor: [11, 11] });

const iconCache = new Map<string, L.DivIcon>();

const PIN_SIZE = 30;
const PIN_HEIGHT = PIN_SIZE * 1.2;

/** Ghim SVG 4 cấp (MapPinSvg) render sẵn thành HTML cho L.divIcon, cache theo tổ hợp trạng thái. */
function pinIcon(pin: MapPin, highlight: 'selected' | 'hover' | null): L.DivIcon {
  const tier = pinTier(pin.poi);
  const owned = isOwnedStatus(pin.status);
  const key = `${tier}-${pin.status}-${highlight}`;
  const cached = iconCache.get(key);
  if (cached) return cached;
  const classes = ['map-pin', `is-${pin.status}`, highlight ? `is-${highlight}` : ''].join(' ');
  const svg = renderToStaticMarkup(<MapPinSvg tier={tier} owned={owned} size={PIN_SIZE} />);
  const icon = L.divIcon({
    className: '',
    html: `<div class="${classes}">${svg}</div>`,
    iconSize: [PIN_SIZE, PIN_HEIGHT],
    iconAnchor: [PIN_SIZE / 2, PIN_HEIGHT * (40 / 44)],
  });
  iconCache.set(key, icon);
  return icon;
}

function ViewController({ center, radius }: { center: LatLng; radius: number }) {
  const map = useMap();
  useEffect(() => {
    const { top, right, bottom, left } = radarViewPadding();
    map.flyToBounds(L.latLng(center.lat, center.lng).toBounds(radius * 2), {
      duration: 0.8,
      paddingTopLeft: [left, top],
      paddingBottomRight: [right, bottom],
    });
  }, [map, center.lat, center.lng, radius]);
  return null;
}

function ClickHandler({ onMapClick }: { onMapClick: (position: LatLng) => void }) {
  useMapEvents({ click: (event) => onMapClick({ lat: event.latlng.lat, lng: event.latlng.lng }) });
  return null;
}

function RadarSweep({ center, radius }: { center: LatLng; radius: number }) {
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());
  useMapEvents({ zoomend: () => setZoom(map.getZoom()) });
  const diameter = Math.round(metersToPixels(radius, center.lat, zoom) * 2);
  const icon = useMemo(
    () =>
      L.divIcon({
        className: '',
        html: `<div class="radar-sweep" style="width:${diameter}px;height:${diameter}px"></div>`,
        iconSize: [diameter, diameter],
        iconAnchor: [diameter / 2, diameter / 2],
      }),
    [diameter],
  );
  if (diameter > MAX_SWEEP_PX || diameter < 10) return null;
  return <Marker position={[center.lat, center.lng]} icon={icon} interactive={false} zIndexOffset={-1000} />;
}

export function LeafletMap({ center, radius, pins, selectedId, hoveredId, mapStyle, onSelect, onMapClick }: LeafletMapProps) {
  return (
    <MapContainer
      center={[center.lat, center.lng]}
      zoom={15}
      minZoom={REGION_MIN_ZOOM}
      maxBounds={MAX_BOUNDS}
      maxBoundsViscosity={1}
      zoomControl={false}
      className="h-full w-full"
    >
      <TileLayer
        key={mapStyle}
        url={MAP_TILES[mapStyle].url}
        attribution={mapConfig.tileAttribution}
        subdomains={mapConfig.tileSubdomains}
        maxZoom={20}
        bounds={MAX_BOUNDS}
      />
      <Polygon
        positions={REGION_MASK}
        interactive={false}
        pathOptions={{ color: '#9CA3AF', weight: 1.5, dashArray: '6 6', fillColor: '#12151B', fillOpacity: 0.55 }}
      />
      <ViewController center={center} radius={radius} />
      <ClickHandler onMapClick={onMapClick} />
      <Circle
        center={[center.lat, center.lng]}
        radius={radius}
        interactive={false}
        pathOptions={{ color: '#3B82F6', weight: 1.5, dashArray: '4 6', fillColor: '#3B82F6', fillOpacity: 0.05 }}
      />
      <RadarSweep center={center} radius={radius} />
      <Marker position={[center.lat, center.lng]} icon={stationIcon} interactive={false} zIndexOffset={1000} />
      {pins.map((pin) => (
        <Marker
          key={pin.poi.id}
          position={[pin.poi.lat, pin.poi.lng]}
          icon={pinIcon(pin, pin.poi.id === selectedId ? 'selected' : pin.poi.id === hoveredId ? 'hover' : null)}
          zIndexOffset={pin.poi.id === selectedId || pin.poi.id === hoveredId ? 900 : pin.status === 'available' ? 0 : 500}
          eventHandlers={{
            click: (event) => {
              L.DomEvent.stopPropagation(event);
              onSelect(pin);
            },
          }}
        >
          <Tooltip direction="top" offset={[0, -PIN_HEIGHT * 0.85]} className="poi-tooltip">
            {pin.poi.name}
          </Tooltip>
        </Marker>
      ))}
    </MapContainer>
  );
}
