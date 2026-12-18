import type { Client } from '../types';
import { CobraNative, isNative, openExternalUrl } from './native';

export async function reverseGeocode(lat: number, lng: number): Promise<string> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`;
    const res = await fetch(url, { headers: { 'Accept-Language': 'es' } });
    if (!res.ok) return '';
    const data = (await res.json()) as { display_name?: string };
    return data.display_name ?? '';
  } catch {
    return '';
  }
}

export function hasLocation(client: Pick<Client, 'lat' | 'lng'>): boolean {
  return typeof client.lat === 'number' && typeof client.lng === 'number';
}

export function googleMapsSearchUrl(lat: number, lng: number, label?: string): string {
  const coords = `${lat.toFixed(7)},${lng.toFixed(7)}`;
  const query = label ? `${coords} (${label})` : coords;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function googleMapsAddressUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

export function googleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(7)},${lng.toFixed(7)}&travelmode=driving`;
}

export async function openClientInGoogleMaps(client: Client): Promise<void> {
  if (hasLocation(client)) {
    const label = client.name.trim() || undefined;
    try {
      if (isNative()) {
        await CobraNative.openMaps({ lat: client.lat!, lng: client.lng!, label: label ?? '' });
        return;
      }
    } catch {
      // Si falla el mapa nativo, abre el enlace de Google Maps.
    }
    await openExternalUrl(googleMapsSearchUrl(client.lat!, client.lng!, label));
    return;
  }
  if (client.address.trim()) {
    await openExternalUrl(googleMapsAddressUrl(client.address.trim()));
    return;
  }
  throw new Error('Agrega dirección o ubicación GPS al cliente');
}

export async function openDirectionsToClient(client: Client): Promise<void> {
  if (hasLocation(client)) {
    await openExternalUrl(googleMapsDirectionsUrl(client.lat!, client.lng!));
    return;
  }
  if (client.address.trim()) {
    await openExternalUrl(googleMapsAddressUrl(client.address.trim()));
    return;
  }
  throw new Error('Agrega dirección o ubicación GPS al cliente');
}
