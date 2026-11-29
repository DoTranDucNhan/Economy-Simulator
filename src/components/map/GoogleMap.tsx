import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  AdvancedMarkerAnchorPoint,
  Circle,
  ColorScheme,
  Map,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { useEffect, useState } from 'react';
import { mapConfig, metersToPixels, radarViewPadding, registerGoogleLibraries } from '../../services/mapService';
import type { LatLng } from '../../types/game';
import { PIN_STYLES, pinGlyph, type MapPin } from './pins';

interface GoogleMapProps {
  center: LatLng;
  radius: number;
  pins: MapPin[];
  selectedId: string | null;
  onSelect: (pin: MapPin) => void;
  onMapClick: (position: LatLng) => void;
  onReady: () => void;
  onFailed: () => void;
}

const MAX_SWEEP_PX = 3000;

function LibraryBridge({ onReady, onFailed }: Pick<GoogleMapProps, 'onReady' | 'onFailed'>) {
  const places = useMapsLibrary('places');
  const geocoding = useMapsLibrary('geocoding');
  const status = useApiLoadingStatus();

  useEffect(() => {
    if (!places || !geocoding) return;
    registerGoogleLibraries(places, geocoding);
    onReady();
  }, [places, geocoding, onReady]);

  useEffect(() => {
    if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
      registerGoogleLibraries(null, null);
      onFailed();
    }
  }, [status, onFailed]);

  return null;
}

function ViewController({ center, radius }: { center: LatLng; radius: number }) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    const bounds = new google.maps.Circle({ center, radius }).getBounds();
    if (bounds) map.fitBounds(bounds, radarViewPadding());
  }, [map, center, radius]);
  return null;
}

function MapLayers({ center, radius, pins, selectedId, onSelect, onMapClick }: Omit<GoogleMapProps, 'onReady' | 'onFailed'>) {
  const [zoom, setZoom] = useState(15);
  const diameter = Math.round(metersToPixels(radius, center.lat, zoom) * 2);

  return (
    <Map
      mapId={mapConfig.googleMapId}
      defaultCenter={center}
      defaultZoom={15}
      colorScheme={ColorScheme.DARK}
      disableDefaultUI
      clickableIcons={false}
      gestureHandling="greedy"
      className="h-full w-full"
      onZoomChanged={(event) => setZoom(event.detail.zoom)}
      onClick={(event) => {
        const position = event.detail.latLng;
        if (position) onMapClick(position);
      }}
    >
      <ViewController center={center} radius={radius} />
      <Circle
        center={center}
        radius={radius}
        clickable={false}
        strokeColor="#10b981"
        strokeWeight={2}
        fillColor="#10b981"
        fillOpacity={0.08}
      />
      {diameter <= MAX_SWEEP_PX && diameter >= 10 && (
        <AdvancedMarker position={center} anchorPoint={AdvancedMarkerAnchorPoint.CENTER} zIndex={0}>
          <div className="radar-sweep" style={{ width: diameter, height: diameter }} />
        </AdvancedMarker>
      )}
      <AdvancedMarker position={center} anchorPoint={AdvancedMarkerAnchorPoint.CENTER} zIndex={2000}>
        <div className="station-pin" />
      </AdvancedMarker>
      {pins.map((pin) => {
        const selected = pin.poi.id === selectedId;
        return (
          <AdvancedMarker
            key={pin.poi.id}
            position={pin.poi}
            title={pin.poi.name}
            anchorPoint={AdvancedMarkerAnchorPoint.CENTER}
            zIndex={selected ? 1500 : pin.status === 'available' ? 10 : 500}
            onClick={() => onSelect(pin)}
          >
            <div className={`poi-pin${selected ? ' is-selected' : ''}`} style={{ background: PIN_STYLES[pin.status].color }}>
              {pinGlyph(pin.poi, pin.status)}
            </div>
          </AdvancedMarker>
        );
      })}
    </Map>
  );
}

export function GoogleMap(props: GoogleMapProps) {
  const { onReady, onFailed, ...layerProps } = props;
  return (
    <APIProvider apiKey={mapConfig.googleApiKey} language="vi" region="VN" onError={onFailed}>
      <LibraryBridge onReady={onReady} onFailed={onFailed} />
      <MapLayers {...layerProps} />
    </APIProvider>
  );
}
