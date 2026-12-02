/**
 * @fileoverview Native React Native GPS location tracking via expo-location and real-time Firestore sync.
 */

import * as Location from 'expo-location';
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
 * Subscribes in real time to all users actively sharing their GPS coordinates.
 */
export function subscribeToActiveLocations(onData) {
  const q = query(collection(db, 'liveLocations'), where('isSharing', '==', true));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'liveLocations')
  );
}

/**
 * Subscribes to the signed-in user's own location document.
 */
export function subscribeToMyLocation(uid, onData) {
  return onSnapshot(
    doc(db, 'liveLocations', uid),
    (snap) => onData(snap.exists() ? { id: snap.id, ...snap.data() } : null),
    (err) => handleFirestoreError(err, OperationType.GET, `liveLocations/${uid}`)
  );
}

/**
 * Publishes or updates the user's real-time GPS coordinates in Firestore.
 */
export async function publishUserLocation({
  uid,
  displayName,
  avatarDataUrl,
  lat,
  lng,
  heading = 0,
  speed = 0,
  accuracy = 12,
  isSharing = true,
}) {
  if (!uid) return;
  const coords = clampCoordinates(lat, lng);
  const payload = {
    uid,
    displayName: clampString(displayName, SCHEMA_LIMITS.MAX_DISPLAY_NAME_LEN, 'Explorer'),
    avatarDataUrl: sanitizeMediaRef(avatarDataUrl || '', SCHEMA_LIMITS.MAX_AVATAR_LEN),
    lat: coords.lat,
    lng: coords.lng,
    heading: Math.min(360, Math.max(0, Number(heading) || 0)),
    speed: Math.min(500, Math.max(0, Number(speed) || 0)),
    accuracy: Math.min(100000, Math.max(0, Number(accuracy) || 12)),
    isSharing: Boolean(isSharing),
    mode: 'real_gps',
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'liveLocations', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, payload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `liveLocations/${uid}`);
  }
}

/**
 * Toggles live location visibility on/off in Firestore.
 */
export async function setLocationSharingEnabled(uid, isSharing) {
  try {
    await updateDoc(doc(db, 'liveLocations', uid), {
      isSharing: Boolean(isSharing),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `liveLocations/${uid}`);
  }
}

/**
 * Requests foreground GPS permission and starts continuous Expo Location watching.
 * @param {(coords: object) => void} onCoords
 * @param {(message: string) => void} onError
 * @returns {Promise<() => void>} Cleanup function to stop watching.
 */
export async function startExpoLocationWatch(onCoords, onError) {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    onError('Location permission denied. Enable GPS in device settings for live tracking.');
    return () => {};
  }

  const subscription = await Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.High,
      timeInterval: 3000,
      distanceInterval: 5,
    },
    (pos) => {
      onCoords({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        heading: Number.isFinite(pos.coords.heading) && pos.coords.heading >= 0 ? pos.coords.heading : 0,
        speed: Number.isFinite(pos.coords.speed) && pos.coords.speed >= 0 ? pos.coords.speed : 0,
        accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : 15,
      });
    }
  );

  return () => subscription.remove();
}
