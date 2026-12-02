/**
 * @fileoverview Real-time GPS tracking and Firestore liveLocations synchronization service.
 * Streams active user coordinates via browser Geolocation API (with optional desktop route simulation)
 * and listens to all sharing users via Firestore onSnapshot.
 */

import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../config/firebase.js';
import { clampCoordinates, clampString, sanitizeMediaRef, SCHEMA_LIMITS } from '../utils/validation.js';

/**
 * Default fallback center (San Francisco Embarcadero) used only when browser geolocation
 * is denied or unavailable, allowing immediate interactive testing.
 */
export const DEFAULT_FALLBACK_COORDS = Object.freeze({
  lat: 37.7955,
  lng: -122.3937,
  heading: 45,
  speed: 0,
  accuracy: 25,
});

/**
 * Subscribes in real time to all users currently sharing their live location (`isSharing == true`).
 * @param {(locations: Array<object>) => void} onData
 * @returns {() => void} Unsubscribe function.
 */
export function subscribeToActiveLocations(onData) {
  const path = 'liveLocations';
  const locQuery = query(collection(db, 'liveLocations'), where('isSharing', '==', true));

  return onSnapshot(
    locQuery,
    (snapshot) => {
      const items = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

/**
 * Subscribes in real time to the current user's own liveLocation document (even when sharing is paused).
 * @param {string} uid
 * @param {(location: object|null) => void} onData
 * @returns {() => void} Unsubscribe function.
 */
export function subscribeToMyLocation(uid, onData) {
  const path = `liveLocations/${uid}`;
  return onSnapshot(
    doc(db, 'liveLocations', uid),
    (snapshot) => {
      onData(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

/**
 * Creates or updates the signed-in user's real-time coordinate document in Firestore.
 * Enforces exact schema keys and clamps coordinates/heading/speed bounds.
 *
 * @param {object} params
 * @param {string} params.uid
 * @param {string} params.displayName
 * @param {string} params.avatarDataUrl
 * @param {number} params.lat
 * @param {number} params.lng
 * @param {number} [params.heading=0]
 * @param {number} [params.speed=0]
 * @param {number} [params.accuracy=15]
 * @param {boolean} [params.isSharing=true]
 * @param {'real_gps'|'simulated'} [params.mode='real_gps']
 * @returns {Promise<void>}
 */
export async function publishUserLocation({
  uid,
  displayName,
  avatarDataUrl,
  lat,
  lng,
  heading = 0,
  speed = 0,
  accuracy = 15,
  isSharing = true,
  mode = 'real_gps',
}) {
  if (!uid) {
    return;
  }

  const path = `liveLocations/${uid}`;
  const coords = clampCoordinates(lat, lng);
  const safeName = clampString(displayName, SCHEMA_LIMITS.MAX_DISPLAY_NAME_LEN, 'Explorer');
  const safeAvatar = sanitizeMediaRef(avatarDataUrl || '', SCHEMA_LIMITS.MAX_AVATAR_LEN);
  const safeHeading = Number.isFinite(Number(heading))
    ? Math.min(360, Math.max(0, Number(heading)))
    : 0;
  const safeSpeed = Number.isFinite(Number(speed))
    ? Math.min(500, Math.max(0, Number(speed)))
    : 0;
  const safeAccuracy = Number.isFinite(Number(accuracy))
    ? Math.min(100000, Math.max(0, Number(accuracy)))
    : 15;
  const safeMode = mode === 'simulated' ? 'simulated' : 'real_gps';

  const docRef = doc(db, 'liveLocations', uid);

  try {
    const existing = await getDoc(docRef);
    if (!existing.exists()) {
      await setDoc(docRef, {
        uid,
        displayName: safeName,
        avatarDataUrl: safeAvatar,
        lat: coords.lat,
        lng: coords.lng,
        heading: safeHeading,
        speed: safeSpeed,
        accuracy: safeAccuracy,
        isSharing: Boolean(isSharing),
        mode: safeMode,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        displayName: safeName,
        avatarDataUrl: safeAvatar,
        lat: coords.lat,
        lng: coords.lng,
        heading: safeHeading,
        speed: safeSpeed,
        accuracy: safeAccuracy,
        isSharing: Boolean(isSharing),
        mode: safeMode,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Toggles live location visibility (`isSharing`) without altering stored coordinates.
 * @param {string} uid
 * @param {boolean} isSharing
 * @returns {Promise<void>}
 */
export async function setLocationSharingEnabled(uid, isSharing) {
  const path = `liveLocations/${uid}`;
  try {
    await updateDoc(doc(db, 'liveLocations', uid), {
      isSharing: Boolean(isSharing),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Starts watching the physical device GPS using `navigator.geolocation.watchPosition`.
 * Returns a cleanup handle to stop watching on unmount or mode change.
 *
 * @param {(coords: { lat: number, lng: number, heading: number, speed: number, accuracy: number }) => void} onPosition
 * @param {(errorMessage: string) => void} onError
 * @returns {() => void} Stop watching function.
 */
export function startDeviceGeolocationWatch(onPosition, onError) {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    onError('Geolocation is not supported by this device or browser.');
    return () => {};
  }

  const watchId = navigator.geolocation.watchPosition(
    (pos) => {
      onPosition({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        heading: Number.isFinite(pos.coords.heading) ? pos.coords.heading : 0,
        speed: Number.isFinite(pos.coords.speed) ? pos.coords.speed : 0,
        accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : 18,
      });
    },
    (err) => {
      onError(err.message || 'Location permission was declined.');
    },
    {
      enableHighAccuracy: true,
      maximumAge: 4000,
      timeout: 12000,
    }
  );

  return () => {
    navigator.geolocation.clearWatch(watchId);
  };
}
