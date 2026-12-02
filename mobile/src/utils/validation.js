/**
 * @fileoverview Client-side schema constants and sanitization helpers matching firebase-blueprint.json.
 */

export const SCHEMA_LIMITS = Object.freeze({
  MAX_DISPLAY_NAME_LEN: 60,
  MIN_USERNAME_LEN: 2,
  MAX_USERNAME_LEN: 32,
  MAX_BIO_LEN: 160,
  MAX_STATUS_LEN: 80,
  MAX_PLACE_LABEL_LEN: 80,
  MAX_CAPTION_LEN: 240,
  MAX_AVATAR_LEN: 300000,
  MAX_PHOTO_LEN: 350000,
});

/**
 * Trims and truncates string input to the allowed schema length.
 * @param {unknown} value
 * @param {number} maxLen
 * @param {string} [fallback='']
 * @returns {string}
 */
export function clampString(value, maxLen, fallback = '') {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : fallback;
}

/**
 * Formats a clean alphanumeric/underscore username handle.
 * @param {string} seed
 * @returns {string}
 */
export function normalizeUsername(seed) {
  const cleaned = String(seed || 'explorer')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, SCHEMA_LIMITS.MAX_USERNAME_LEN);

  return cleaned.length >= SCHEMA_LIMITS.MIN_USERNAME_LEN
    ? cleaned
    : `user_${Math.floor(1000 + Math.random() * 9000)}`;
}

/**
 * Clamps latitude/longitude to valid WGS84 ranges.
 * @param {number} lat
 * @param {number} lng
 * @returns {{ lat: number, lng: number }}
 */
export function clampCoordinates(lat, lng) {
  const safeLat = Number.isFinite(Number(lat)) ? Math.min(90, Math.max(-90, Number(lat))) : 37.7955;
  const safeLng = Number.isFinite(Number(lng))
    ? Math.min(180, Math.max(-180, Number(lng)))
    : -122.3937;
  return {
    lat: Number(safeLat.toFixed(6)),
    lng: Number(safeLng.toFixed(6)),
  };
}

/**
 * Validates that media strings are either HTTPS URLs or bounded image Data URLs.
 * @param {unknown} value
 * @param {number} maxLen
 * @returns {string}
 */
export function sanitizeMediaRef(value, maxLen) {
  if (typeof value !== 'string' || value.length === 0) return '';
  if (value.length > maxLen) {
    throw new Error('Selected photo exceeds the Firestore document size limit.');
  }
  const isDataImg = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
  const isHttps = value.length <= 1024 && /^https:\/\/[^\s]+$/.test(value);
  return isDataImg || isHttps ? value : '';
}
