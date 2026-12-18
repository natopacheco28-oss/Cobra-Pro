import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Geolocation } from '@capacitor/geolocation';
import { LocateFixed, MapPin, Navigation, Trash2 } from 'lucide-react';
import { googleMapsSearchUrl } from '../lib/maps';
import { isNative, openExternalUrl } from '../lib/native';
import { useApp } from '../store/AppContext';
import { Button, Field, Input, Spinner } from './ui';

export interface LocationValue {
  lat?: number;
  lng?: number;
  accuracy?: number;
}

interface LocationPickerProps {
  lat?: number;
  lng?: number;
  accuracy?: number;
  onChange: (value: LocationValue) => void;
}

function makePinIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    html: '<div style="width:30px;height:30px;border-radius:50% 50% 50% 0;background:#4778E8;border:3px solid #fff;box-shadow:0 3px 10px rgba(32,35,43,.35);transform:rotate(-45deg)"></div>',
    iconSize: [30, 30],
    iconAnchor: [15, 30],
  });
}

function MapPicker({
  lat,
  lng,
  onPick,
}: {
  lat?: number;
  lng?: number;
  onPick: (lat: number, lng: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onPickRef = useRef(onPick);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const hasStart = typeof lat === 'number' && typeof lng === 'number';
    const start: [number, number] = hasStart ? [lat as number, lng as number] : [23.6345, -102.5528];
    const map = L.map(containerRef.current, { zoomControl: true, attributionControl: true }).setView(
      start,
      hasStart ? 16 : 5,
    );
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    }).addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => {
      onPickRef.current(e.latlng.lat, e.latlng.lng);
    });
    mapRef.current = map;
    setReady(true);
    const timer = window.setTimeout(() => map.invalidateSize(), 200);
    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // El mapa se inicializa una sola vez al montar el formulario.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready || !mapRef.current) return;
    const map = mapRef.current;
    const has = typeof lat === 'number' && typeof lng === 'number';
    if (!has) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }
    const position: [number, number] = [lat as number, lng as number];
    if (!markerRef.current) {
      const marker = L.marker(position, { draggable: true, icon: makePinIcon() }).addTo(map);
      marker.on('dragend', () => {
        const p = marker.getLatLng();
        onPickRef.current(p.lat, p.lng);
      });
      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng(position);
    }
    map.setView(position, Math.max(map.getZoom(), 15));
  }, [lat, lng, ready]);

  return (
    <div className="relative">
      <div ref={containerRef} className="h-56 w-full overflow-hidden rounded-2xl border border-outline bg-surfacevar" />
      <div className="pointer-events-none absolute left-3 top-3 z-[500] rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-medium text-muted shadow">
        Toca el mapa o arrastra el pin para ajustar
      </div>
    </div>
  );
}

/** Selector de ubicación exacta: GPS, mapa interactivo y coordenadas manuales. */
export function LocationPicker({ lat, lng, accuracy, onChange }: LocationPickerProps) {
  const { toast } = useApp();
  const [latText, setLatText] = useState(typeof lat === 'number' ? lat.toFixed(7) : '');
  const [lngText, setLngText] = useState(typeof lng === 'number' ? lng.toFixed(7) : '');
  const [locating, setLocating] = useState(false);

  function applyValue(nextLat?: number, nextLng?: number, nextAccuracy?: number) {
    setLatText(typeof nextLat === 'number' ? nextLat.toFixed(7) : '');
    setLngText(typeof nextLng === 'number' ? nextLng.toFixed(7) : '');
    onChange({ lat: nextLat, lng: nextLng, accuracy: nextAccuracy });
  }

  function handleManualChange(nextLatText: string, nextLngText: string) {
    setLatText(nextLatText);
    setLngText(nextLngText);
    const la = Number(nextLatText.trim().replace(',', '.'));
    const ln = Number(nextLngText.trim().replace(',', '.'));
    if (
      nextLatText.trim() !== '' &&
      nextLngText.trim() !== '' &&
      Number.isFinite(la) &&
      Number.isFinite(ln) &&
      la >= -90 &&
      la <= 90 &&
      ln >= -180 &&
      ln <= 180
    ) {
      onChange({ lat: la, lng: ln });
    } else if (nextLatText.trim() === '' && nextLngText.trim() === '') {
      onChange({ lat: undefined, lng: undefined });
    }
  }

  async function getCurrentLocation() {
    setLocating(true);
    try {
      if (isNative()) {
        try {
          await Geolocation.requestPermissions();
        } catch {
          // El sistema pedirá el permiso al consultar la ubicación.
        }
      }
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 0,
      });
      applyValue(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
      toast(`Ubicación capturada (±${Math.round(pos.coords.accuracy)} m)`, 'success');
    } catch {
      toast('No se pudo obtener la ubicación. Activa el GPS y permite el acceso a la ubicación.', 'error');
    } finally {
      setLocating(false);
    }
  }

  const hasCoords = typeof lat === 'number' && typeof lng === 'number';
  const latNumber = Number(latText.trim().replace(',', '.'));
  const lngNumber = Number(lngText.trim().replace(',', '.'));
  const latInvalid = latText.trim() !== '' && (!Number.isFinite(latNumber) || latNumber < -90 || latNumber > 90);
  const lngInvalid = lngText.trim() !== '' && (!Number.isFinite(lngNumber) || lngNumber < -180 || lngNumber > 180);

  return (
    <div className="space-y-3">
      <MapPicker
        lat={lat}
        lng={lng}
        onPick={(nextLat, nextLng) => applyValue(nextLat, nextLng)}
      />

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={getCurrentLocation}
          loading={locating}
          icon={locating ? undefined : <LocateFixed className="h-4 w-4" />}
        >
          {locating ? 'Obteniendo GPS…' : 'Usar mi ubicación actual (GPS)'}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!hasCoords}
          onClick={() => {
            if (hasCoords) void openExternalUrl(googleMapsSearchUrl(lat as number, lng as number));
          }}
          icon={<Navigation className="h-4 w-4" />}
        >
          Abrir en Google Maps
        </Button>
        {hasCoords && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => applyValue(undefined, undefined)}
            icon={<Trash2 className="h-4 w-4" />}
          >
            Quitar
          </Button>
        )}
      </div>

      {hasCoords && (
        <div className="flex items-center gap-2 rounded-xl bg-secondarycontainer px-3 py-2 text-xs font-medium text-[#0E5B52]">
          <MapPin className="h-4 w-4 shrink-0" />
          <span>
            {lat!.toFixed(7)}, {lng!.toFixed(7)}
            {typeof accuracy === 'number' && accuracy > 0 ? ` · precisión ±${Math.round(accuracy)} m` : ''}
          </span>
        </div>
      )}
      {locating && (
        <div className="flex items-center gap-2 text-xs text-muted">
          <Spinner className="h-4 w-4 text-electric" /> Buscando señal GPS…
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Latitud" error={latInvalid ? 'Debe estar entre -90 y 90' : undefined}>
          <Input
            value={latText}
            onChange={(e) => handleManualChange(e.target.value, lngText)}
            placeholder="19.4326080"
            inputMode="decimal"
          />
        </Field>
        <Field label="Longitud" error={lngInvalid ? 'Debe estar entre -180 y 180' : undefined}>
          <Input
            value={lngText}
            onChange={(e) => handleManualChange(latText, e.target.value)}
            placeholder="-99.1332090"
            inputMode="decimal"
          />
        </Field>
      </div>
    </div>
  );
}
