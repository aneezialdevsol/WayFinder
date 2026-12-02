/**
 * @fileoverview Firestore profile service for updating user info and compressed device media avatars.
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
import {
  clampString,
  normalizeUsername,
  sanitizeMediaRef,
  SCHEMA_LIMITS,
} from '../utils/validation.js';

/**
 * Subscribes to the signed-in user's public profile document.
 */
export function subscribeToMyProfile(uid, onData) {
  return onSnapshot(
    doc(db, 'publicProfiles', uid),
    (snap) => onData(snap.exists() ? { id: snap.id, ...snap.data() } : null),
    (err) => handleFirestoreError(err, OperationType.GET, `publicProfiles/${uid}`)
  );
}

/**
 * Subscribes to all discoverable public profiles (`isDiscoverable == true`).
 */
export function subscribeToDiscoverableProfiles(onData) {
  const q = query(collection(db, 'publicProfiles'), where('isDiscoverable', '==', true));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    (err) => handleFirestoreError(err, OperationType.LIST, 'publicProfiles')
  );
}

/**
 * Stores a base64 JPEG profile picture captured from device camera or library in Firestore.
 */
export async function updateUserAvatar(uid, avatarDataUrl, hasLiveLocation = false) {
  const cleanAvatar = sanitizeMediaRef(avatarDataUrl, SCHEMA_LIMITS.MAX_AVATAR_LEN);
  try {
    await updateDoc(doc(db, 'publicProfiles', uid), {
      avatarDataUrl: cleanAvatar,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `publicProfiles/${uid}`);
  }

  if (hasLiveLocation) {
    try {
      await updateDoc(doc(db, 'liveLocations', uid), {
        avatarDataUrl: cleanAvatar,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Ignore if liveLocations record has not been created yet
    }
  }
}

/**
 * Updates profile text details and discoverability flag in Firestore.
 */
export async function saveUserProfile(uid, draft, hasLiveLocation = false) {
  const cleanName = clampString(draft.displayName, SCHEMA_LIMITS.MAX_DISPLAY_NAME_LEN, 'Wayfinder User');
  const cleanUsername = normalizeUsername(draft.username || cleanName);
  const cleanBio = clampString(draft.bio, SCHEMA_LIMITS.MAX_BIO_LEN, '');
  const cleanStatus = clampString(draft.statusText, SCHEMA_LIMITS.MAX_STATUS_LEN, '');
  const cleanAvatar = sanitizeMediaRef(draft.avatarDataUrl || '', SCHEMA_LIMITS.MAX_AVATAR_LEN);

  try {
    await updateDoc(doc(db, 'publicProfiles', uid), {
      displayName: cleanName,
      username: cleanUsername,
      bio: cleanBio,
      statusText: cleanStatus,
      avatarDataUrl: cleanAvatar,
      isDiscoverable: Boolean(draft.isDiscoverable),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'users', uid), {
      displayName: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `publicProfiles/${uid}`);
  }

  if (hasLiveLocation) {
    try {
      await updateDoc(doc(db, 'liveLocations', uid), {
        displayName: cleanName,
        avatarDataUrl: cleanAvatar,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Ignore if liveLocations doc doesn't exist yet
    }
  }
}
