/**
 * @fileoverview Pure geospatial math helpers for real-time distance, compass bearing,
 * travel time estimates, map canvas projection, and device navigation deep-links.
 */

const EARTH_RADIUS_METERS = 6371000;

/**
 * Converts degrees to radians.
 * @param {number} deg
 * @returns {number}
 */
function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Converts radians to degrees.
 * @param {number} rad
 * @returns {number}
 */
function toDegrees(rad) {
  return (rad * 180) / Math.PI;
}

/**
 * Calculates great-circle distance in meters between two WGS84 coordinates using Haversine.
 * @param {{ lat: number, lng: number }} from
 * @param {{ lat: number, lng: number }} to
 * @returns {number} Distance in meters.
 */
export function calculateDistanceMeters(from, to) {
  if (!from || !to) {
    return 0;
  }
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);
  const lat1 = toRadians(from.lat);
  const lat2 = toRadians(to.lat);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c);
}

/**
 * Formats a distance in meters into human-readable metric units (m or km).
 * @param {number} meters
 * @returns {string}
 */
export function formatDistance(meters) {
  if (!Number.isFinite(meters) || meters < 0) {
    return '0 m';
  }
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(meters < 10000 ? 2 : 1)} km`;
}

/**
 * Computes initial forward azimuth (compass bearing in degrees 0..360) from origin to destination.
 * @param {{ lat: number, lng: number }} from
 * @param {{ lat: number, lng: number }} to
 * @returns {number}
 */
export function calculateBearing(from, to) {
  if (!from || !to) {
    return 0;
  }
  const lat1 = toRadians(from.lat);
  const lat2 = toRadians(to.lat);
  const dLng = toRadians(to.lng - from.lng);

  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);

  const rawBearing = toDegrees(Math.atan2(y, x));
  return Math.round((rawBearing + 360) % 360);
}

/**
 * Converts a numeric compass bearing (0..360) into an 8-point cardinal direction label.
 * @param {number} bearing
 * @returns {string}
 */
export function bearingToCardinal(bearing) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round(((bearing % 360) / 45)) % 8;
  return dirs[idx];
}

/**
 * Estimates travel minutes for walking (~4.8 km/h) or driving (~42 km/h urban average).
 * @param {number} meters
 * @param {'walk'|'drive'} mode
 * @returns {string}
 */
export function estimateTravelTime(meters, mode = 'drive') {
  if (!Number.isFinite(meters) || meters <= 15) {
    return 'Arrived';
  }
  const speedMetersPerMin = mode === 'walk' ? 80 : 700;
  const mins = Math.max(1, Math.round(meters / speedMetersPerMin));
  if (mins < 60) {
    return `${mins} min`;
  }
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

/**
 * Builds a universal Google Maps turn-by-turn navigation URL for device handoff.
 * Works natively on iOS, Android, and desktop browsers without requiring a client Maps JS key.
 * @param {{ lat: number, lng: number }} destination
 * @param {'driving'|'walking'|'bicycling'|'transit'} [travelMode='driving']
 * @param {{ lat: number, lng: number }|null} [origin=null]
 * @returns {string}
 */
export function buildGoogleMapsNavigationUrl(destination, travelMode = 'driving', origin = null) {
  const params = new URLSearchParams({
    api: '1',
    destination: `${destination.lat},${destination.lng}`,
    travelmode: travelMode,
  });
  if (origin && Number.isFinite(origin.lat) && Number.isFinite(origin.lng)) {
    params.set('origin', `${origin.lat},${origin.lng}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/**
 * Formats coordinates into compact fixed-precision readout.
 * @param {number} lat
 * @param {number} lng
 * @returns {string}
 */
export function formatCoordinates(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return '0.0000, 0.0000';
  }
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}
