/**
 * @fileoverview Firestore service for managing user profile info, compressed profile pictures,
 * and real-time discoverable social user feeds.
 */

import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../config/firebase.js';
import { sanitizeMediaRef, sanitizePublicProfile, SCHEMA_LIMITS } from '../utils/validation.js';

/**
 * Subscribes in real time to the signed-in user's own public profile document.
 * @param {string} uid
 * @param {(profile: object|null) => void} onData
 * @returns {() => void} Unsubscribe function.
 */
export function subscribeToMyProfile(uid, onData) {
  const path = `publicProfiles/${uid}`;
  return onSnapshot(
    doc(db, 'publicProfiles', uid),
    (snapshot) => {
      onData(snapshot.exists() ? { id: snapshot.id, ...snapshot.data() } : null);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

/**
 * Subscribes in real time to all discoverable user profiles on the social mapping platform.
 * Uses explicit `isDiscoverable == true` constraint required by Firestore security rules.
 *
 * @param {(profiles: Array<object>) => void} onData
 * @returns {() => void} Unsubscribe function.
 */
export function subscribeToDiscoverableProfiles(onData) {
  const path = 'publicProfiles';
  const profilesQuery = query(
    collection(db, 'publicProfiles'),
    where('isDiscoverable', '==', true)
  );

  return onSnapshot(
    profilesQuery,
    (snapshot) => {
      const profiles = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }));
      onData(profiles);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

/**
 * Updates the user's profile picture in Firestore (and mirrors it onto their liveLocation marker if present).
 * @param {string} uid
 * @param {string} avatarDataUrl - Compressed JPEG Data URL or HTTPS URL.
 * @param {boolean} [hasLiveLocation=false]
 * @returns {Promise<void>}
 */
export async function updateUserAvatar(uid, avatarDataUrl, hasLiveLocation = false) {
  const cleanAvatar = sanitizeMediaRef(avatarDataUrl, SCHEMA_LIMITS.MAX_AVATAR_LEN);
  const profilePath = `publicProfiles/${uid}`;

  try {
    await updateDoc(doc(db, 'publicProfiles', uid), {
      avatarDataUrl: cleanAvatar,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, profilePath);
  }

  if (hasLiveLocation) {
    const locPath = `liveLocations/${uid}`;
    try {
      await updateDoc(doc(db, 'liveLocations', uid), {
        avatarDataUrl: cleanAvatar,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Live location doc may not exist yet; ignore non-critical sync error
    }
  }
}

/**
 * Updates the user's public social profile fields (display name, username, bio, status, discoverability).
 * Also syncs displayName onto private /users/{uid} and active /liveLocations/{uid}.
 *
 * @param {string} uid
 * @param {object} profileDraft
 * @param {boolean} [hasLiveLocation=false]
 * @returns {Promise<void>}
 */
export async function saveUserProfile(uid, profileDraft, hasLiveLocation = false) {
  const clean = sanitizePublicProfile(profileDraft);
  const publicPath = `publicProfiles/${uid}`;

  try {
    await updateDoc(doc(db, 'publicProfiles', uid), {
      displayName: clean.displayName,
      username: clean.username,
      bio: clean.bio,
      statusText: clean.statusText,
      avatarDataUrl: clean.avatarDataUrl,
      isDiscoverable: clean.isDiscoverable,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, publicPath);
  }

  // Keep private display name aligned
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clean.displayName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }

  // Keep live map pin metadata aligned if user has an active location document
  if (hasLiveLocation) {
    try {
      await updateDoc(doc(db, 'liveLocations', uid), {
        displayName: clean.displayName,
        avatarDataUrl: clean.avatarDataUrl,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Safe fallback when user hasn't published a location yet
    }
  }
}
