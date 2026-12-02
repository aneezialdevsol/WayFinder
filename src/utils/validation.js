/**
 * @fileoverview Client-side schema constants and sanitization helpers synchronized with firebase-blueprint.json.
 * Guarantees outgoing Firestore writes satisfy length, regex, and coordinate invariants before submission.
 */

export const SCHEMA_LIMITS = Object.freeze({
  MAX_ID_LEN: 128,
  MAX_EMAIL_LEN: 254,
  MIN_DISPLAY_NAME_LEN: 1,
  MAX_DISPLAY_NAME_LEN: 60,
  MIN_USERNAME_LEN: 2,
  MAX_USERNAME_LEN: 32,
  MAX_BIO_LEN: 160,
  MAX_STATUS_LEN: 80,
  MAX_PLACE_LABEL_LEN: 80,
  MAX_CAPTION_LEN: 240,
  MAX_AVATAR_LEN: 300000,
  MAX_PHOTO_LEN: 350000,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  USERNAME_PATTERN: /^[a-zA-Z0-9_]+$/,
});

/**
 * Truncates and trims a string value safely to the blueprint's max length.
 * @param {unknown} value
 * @param {number} maxLen
 * @param {string} [fallback='']
 * @returns {string}
 */
export function clampString(value, maxLen, fallback = '') {
  if (typeof value !== 'string') {
    return fallback;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return fallback;
  }
  return trimmed.slice(0, maxLen);
}

/**
 * Generates a valid alphanumeric/underscore username handle from a display name or email.
 * @param {string} rawSeed
 * @returns {string}
 */
export function normalizeUsername(rawSeed) {
  const cleaned = String(rawSeed || 'explorer')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, SCHEMA_LIMITS.MAX_USERNAME_LEN);

  if (cleaned.length >= SCHEMA_LIMITS.MIN_USERNAME_LEN) {
    return cleaned;
  }
  return `user_${Math.floor(1000 + Math.random() * 9000)}`;
}

/**
 * Validates and clamps latitude and longitude coordinates.
 * @param {number} lat
 * @param {number} lng
 * @returns {{ lat: number, lng: number }}
 */
export function clampCoordinates(lat, lng) {
  const safeLat = Number.isFinite(Number(lat))
    ? Math.min(90, Math.max(-90, Number(lat)))
    : 37.7749;
  const safeLng = Number.isFinite(Number(lng))
    ? Math.min(180, Math.max(-180, Number(lng)))
    : -122.4194;

  return {
    lat: Number(safeLat.toFixed(6)),
    lng: Number(safeLng.toFixed(6)),
  };
}

/**
 * Validates a media reference (either compressed base64 image data URL or HTTPS URL).
 * @param {unknown} value
 * @param {number} maxLen
 * @returns {string}
 */
export function sanitizeMediaRef(value, maxLen) {
  if (typeof value !== 'string' || value.length === 0) {
    return '';
  }
  if (value.length > maxLen) {
    throw new Error('Selected media exceeds maximum allowed Firestore payload size.');
  }
  const isDataImg = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
  const isHttpsUrl = value.length <= 1024 && /^https:\/\/[^\s]+$/.test(value);
  if (!isDataImg && !isHttpsUrl) {
    return '';
  }
  return value;
}

/**
 * Sanitizes outgoing PublicProfile fields before Firestore writes.
 * @param {object} input
 * @returns {object}
 */
export function sanitizePublicProfile(input) {
  const displayName = clampString(
    input.displayName,
    SCHEMA_LIMITS.MAX_DISPLAY_NAME_LEN,
    'Wayfinder User'
  );
  const username = normalizeUsername(input.username || displayName);
  const bio = clampString(input.bio, SCHEMA_LIMITS.MAX_BIO_LEN, '');
  const statusText = clampString(input.statusText, SCHEMA_LIMITS.MAX_STATUS_LEN, '');
  const avatarDataUrl = sanitizeMediaRef(input.avatarDataUrl, SCHEMA_LIMITS.MAX_AVATAR_LEN);

  return {
    displayName,
    username,
    bio,
    statusText,
    avatarDataUrl,
    isDiscoverable: Boolean(input.isDiscoverable),
  };
}

/**
 * Sanitizes outgoing MapCheckIn fields before Firestore creation.
 * @param {object} input
 * @returns {object}
 */
export function sanitizeCheckInInput(input) {
  const coords = clampCoordinates(input.lat, input.lng);
  const placeLabel = clampString(
    input.placeLabel,
    SCHEMA_LIMITS.MAX_PLACE_LABEL_LEN,
    'Pinned Location'
  );
  const caption = clampString(input.caption, SCHEMA_LIMITS.MAX_CAPTION_LEN, 'Checked in here');
  const photoDataUrl = sanitizeMediaRef(input.photoDataUrl, SCHEMA_LIMITS.MAX_PHOTO_LEN);

  return {
    placeLabel,
    caption,
    photoDataUrl,
    lat: coords.lat,
    lng: coords.lng,
    visibility: input.visibility === 'private' ? 'private' : 'public',
  };
}
