import L from 'leaflet';
import { useEffect, useMemo, useState } from 'react';
import { Circle, MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import { mapConfig, metersToPixels, radarViewPadding } from '../../services/mapService';
import type { LatLng } from '../../types/game';
import { PIN_STYLES, pinGlyph, type MapPin } from './pins';

interface LeafletMapProps {
  center: LatLng;
  radius: number;
  pins: MapPin[];
  selectedId: string | null;
  onSelect: (pin: MapPin) => void;
  onMapClick: (position: LatLng) => void;
}

const MAX_SWEEP_PX = 3000;

const stationIcon = L.divIcon({ className: '', html: '<div class="station-pin"></div>', iconSize: [22, 22], iconAnchor: [11, 11] });

const iconCache = new Map<string, L.DivIcon>();

function pinIcon(pin: MapPin, selected: boolean): L.DivIcon {
  const glyph = pinGlyph(pin.poi, pin.status);
  const key = `${pin.status}-${glyph}-${selected}`;
  const cached = iconCache.get(key);
  if (cached) return cached;
  const icon = L.divIcon({
    className: '',
    html: `<div class="poi-pin${selected ? ' is-selected' : ''}" style="background:${PIN_STYLES[pin.status].color}">${glyph}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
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

export function LeafletMap({ center, radius, pins, selectedId, onSelect, onMapClick }: LeafletMapProps) {
  return (
    <MapContainer center={[center.lat, center.lng]} zoom={15} zoomControl={false} className="h-full w-full" worldCopyJump>
      <TileLayer url={mapConfig.tileUrl} attribution={mapConfig.tileAttribution} subdomains="abcd" maxZoom={20} />
      <ViewController center={center} radius={radius} />
      <ClickHandler onMapClick={onMapClick} />
      <Circle
        center={[center.lat, center.lng]}
        radius={radius}
        interactive={false}
        pathOptions={{ color: '#10b981', weight: 2, dashArray: '6 6', fillColor: '#10b981', fillOpacity: 0.07 }}
      />
      <RadarSweep center={center} radius={radius} />
      <Marker position={[center.lat, center.lng]} icon={stationIcon} interactive={false} zIndexOffset={1000} />
      {pins.map((pin) => (
        <Marker
          key={pin.poi.id}
          position={[pin.poi.lat, pin.poi.lng]}
          icon={pinIcon(pin, pin.poi.id === selectedId)}
          zIndexOffset={pin.poi.id === selectedId ? 900 : pin.status === 'available' ? 0 : 500}
          eventHandlers={{
            click: (event) => {
              L.DomEvent.stopPropagation(event);
              onSelect(pin);
            },
          }}
        >
          <Tooltip direction="top" offset={[0, -14]} className="poi-tooltip">
            {pin.poi.name}
          </Tooltip>
        </Marker>
      ))}
    </MapContainer>
  );
}
