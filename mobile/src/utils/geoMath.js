/**
 * @fileoverview Pure JavaScript geospatial math helpers and native device Google Maps navigation launcher.
 */

import { Linking, Platform } from 'react-native';

const EARTH_RADIUS_METERS = 6371000;

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

function toDegrees(rad) {
  return (rad * 180) / Math.PI;
}

/**
 * Calculates great-circle distance in meters between two coordinates using Haversine.
 * @param {{ lat: number, lng: number }} from
 * @param {{ lat: number, lng: number }} to
 * @returns {number}
 */
export function calculateDistanceMeters(from, to) {
  if (!from || !to) return 0;
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);
  const lat1 = toRadians(from.lat);
  const lat2 = toRadians(to.lat);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);

  return Math.round(EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/**
 * Formats distance in meters or kilometers.
 * @param {number} meters
 * @returns {string}
 */
export function formatDistance(meters) {
  if (!Number.isFinite(meters) || meters < 0) return '0 m';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(meters < 10000 ? 2 : 1)} km`;
}

/**
 * Calculates initial compass bearing (0..360 degrees) from origin to destination.
 * @param {{ lat: number, lng: number }} from
 * @param {{ lat: number, lng: number }} to
 * @returns {number}
 */
export function calculateBearing(from, to) {
  if (!from || !to) return 0;
  const lat1 = toRadians(from.lat);
  const lat2 = toRadians(to.lat);
  const dLng = toRadians(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return Math.round((toDegrees(Math.atan2(y, x)) + 360) % 360);
}

/**
 * Converts numeric bearing to cardinal direction (N, NE, E, etc.).
 * @param {number} bearing
 * @returns {string}
 */
export function bearingToCardinal(bearing) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round((bearing % 360) / 45) % 8];
}

/**
 * Estimates travel duration for driving or walking.
 * @param {number} meters
 * @param {'driving'|'walking'} mode
 * @returns {string}
 */
export function estimateTravelTime(meters, mode = 'driving') {
  if (!Number.isFinite(meters) || meters <= 15) return 'Arrived';
  const speedMetersPerMin = mode === 'walking' ? 80 : 700;
  const mins = Math.max(1, Math.round(meters / speedMetersPerMin));
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

/**
 * Opens native Google Maps turn-by-turn navigation on iOS or Android devices.
 * @param {{ lat: number, lng: number }} destination
 * @param {'driving'|'walking'} travelMode
 * @returns {Promise<void>}
 */
export async function launchDeviceNavigation(destination, travelMode = 'driving') {
  const coords = `${destination.lat},${destination.lng}`;
  const modeParam = travelMode === 'walking' ? 'walking' : 'driving';
  const universalUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    coords
  )}&travelmode=${modeParam}`;

  if (Platform.OS === 'android') {
    const androidNavUri = `google.navigation:q=${coords}&mode=${
      travelMode === 'walking' ? 'w' : 'd'
    }`;
    const canOpenNative = await Linking.canOpenURL(androidNavUri);
    if (canOpenNative) {
      await Linking.openURL(androidNavUri);
      return;
    }
  }

  await Linking.openURL(universalUrl);
}
