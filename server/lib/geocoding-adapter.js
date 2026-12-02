// Geocoding adapter — NOT_CONFIGURED.
// Requires geocoding provider (e.g. Google Maps, Mapbox, Nominatim).
// Frontend map uses OpenStreetMap tiles (free) but address-to-coords needs a provider.

export const GeocodingStatus = 'NOT_CONFIGURED';

export function geocodeAddress(/* address */) {
  throw new Error('Servicio de geocodificación no configurado. Integración pendiente.');
}

export function reverseGeocode(/* lat, lng */) {
  throw new Error('Servicio de geocodificación no configurado. Integración pendiente.');
}
