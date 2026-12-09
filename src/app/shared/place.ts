// Modelo de lugar que usan la lista de resultados y la ficha de detalle,
// armado a partir de la respuesta de Places API (New).

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Place {
  id: string;
  name: string;
  address: string;
  fullAddress: string;
  position: LatLng;
  /** Metros desde la ubicación buscada (undefined si no se conoce) */
  distance?: number;
  rating?: number;
  ratingCount?: number;
  price?: string;
  type?: string;
  openNow?: boolean;
  closesAt?: string;
  photoUrl?: string;
  raw: any;
}

/** Atributo de servicio de Google Places que se puede usar como filtro */
export interface ServiceFilter {
  id: string;
  label: string;
  icon: string;
  matches: (raw: any) => boolean;
}

export const SERVICE_FILTERS: ServiceFilter[] = [
  { id: 'abierto', label: 'Abierto ahora', icon: 'time', matches: (r) => r.currentOpeningHours?.openNow === true },
  { id: 'delivery', label: 'Delivery', icon: 'bicycle', matches: (r) => r.delivery === true },
  { id: 'llevar', label: 'Para llevar', icon: 'bag-handle', matches: (r) => r.takeout === true },
  { id: 'reservas', label: 'Reservas', icon: 'calendar', matches: (r) => r.reservable === true },
  { id: 'afuera', label: 'Mesas afuera', icon: 'sunny', matches: (r) => r.outdoorSeating === true },
  { id: 'chicos', label: 'Para chicos', icon: 'happy', matches: (r) => r.goodForChildren === true },
  { id: 'mascotas', label: 'Pet friendly', icon: 'paw', matches: (r) => r.allowsDogs === true },
];

const PRICE_LEVELS: Record<string, string> = {
  PRICE_LEVEL_FREE: 'Gratis',
  PRICE_LEVEL_INEXPENSIVE: '$',
  PRICE_LEVEL_MODERATE: '$$',
  PRICE_LEVEL_EXPENSIVE: '$$$',
  PRICE_LEVEL_VERY_EXPENSIVE: '$$$$',
};

export function toPlace(raw: any, center: LatLng | undefined, photoUrl: (name: string) => string): Place {
  const position = { lat: raw.location?.latitude, lng: raw.location?.longitude };
  const hours = raw.currentOpeningHours;
  const price = typeof raw.priceLevel === 'number' ? '$'.repeat(raw.priceLevel) : PRICE_LEVELS[raw.priceLevel];

  return {
    id: raw.id || raw.name,
    name: raw.displayName?.text || 'Sin nombre',
    address: raw.shortFormattedAddress || raw.formattedAddress || '',
    fullAddress: raw.formattedAddress || raw.shortFormattedAddress || '',
    position,
    distance: center && raw.location ? distanceMeters(center, position) : undefined,
    rating: raw.rating,
    ratingCount: raw.userRatingCount,
    price: price || undefined,
    type: raw.primaryTypeDisplayName?.text,
    openNow: hours?.openNow,
    closesAt: hours?.openNow && hours.nextCloseTime ? formatTime(hours.nextCloseTime) : undefined,
    photoUrl: raw.photos?.[0]?.name ? photoUrl(raw.photos[0].name) : undefined,
    raw,
  };
}

/** Ubicación guardada por la pantalla de ubicación, si tiene coordenadas */
export function savedCenter(): LatLng | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem('userLocation') || 'null');
    return typeof saved?.lat === 'number' && typeof saved?.lng === 'number'
      ? { lat: saved.lat, lng: saved.lng }
      : undefined;
  } catch {
    return undefined;
  }
}

export function distanceMeters(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} m`;
  return `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}

export function formatCount(count: number): string {
  return new Intl.NumberFormat('es', { notation: 'compact', maximumFractionDigits: 1 }).format(count);
}

export function formatTime(iso: string): string | undefined {
  const date = new Date(iso);
  if (isNaN(date.getTime())) return undefined;
  return date.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function directionsUrl(place: Place): string {
  return (
    `https://www.google.com/maps/dir/?api=1&destination=${place.position.lat},${place.position.lng}` +
    `&destination_place_id=${encodeURIComponent(place.id)}`
  );
}
