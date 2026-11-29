import { APILoadingStatus, APIProvider, useApiLoadingStatus, useMapsLibrary } from '@vis.gl/react-google-maps';
import { useEffect } from 'react';
import { mapConfig, registerGoogleLibraries } from '../../services/mapService';

interface GooglePlacesBridgeProps {
  onReady: () => void;
  onFailed: () => void;
}

function LibraryLoader({ onReady, onFailed }: GooglePlacesBridgeProps) {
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

/**
 * Không vẽ gì: chỉ nạp Google Places + Geocoding (khi có API key) để lấy địa điểm thật.
 * Bản đồ hiển thị luôn là ảnh tile Google trong Leaflet.
 */
export function GooglePlacesBridge({ onReady, onFailed }: GooglePlacesBridgeProps) {
  return (
    <APIProvider apiKey={mapConfig.googleApiKey} language="vi" region="VN" onError={onFailed}>
      <LibraryLoader onReady={onReady} onFailed={onFailed} />
    </APIProvider>
  );
}
