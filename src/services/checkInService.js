/**
 * @fileoverview Firestore service for geo-tagged media check-ins on the social map.
 * Supports real-time public check-in streaming and private/public check-in creation.
 */

import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../config/firebase.js';
import {
  clampString,
  sanitizeCheckInInput,
  sanitizeMediaRef,
  SCHEMA_LIMITS,
} from '../utils/validation.js';

/**
 * Generates a compact Firestore-safe document ID matching `^[a-zA-Z0-9_-]+$`.
 * @param {string} uid
 * @returns {string}
 */
function buildCheckInId(uid) {
  const shortUid = String(uid || 'user').replace(/[^a-zA-Z0-9]/g, '').slice(0, 10);
  const rand = Math.random().toString(36).slice(2, 8);
  return `chk_${shortUid}_${Date.now()}_${rand}`;
}

/**
 * Subscribes in real time to public social map check-ins (`visibility == 'public'`).
 * @param {(checkIns: Array<object>) => void} onData
 * @returns {() => void} Unsubscribe function.
 */
export function subscribeToPublicCheckIns(onData) {
  const path = 'checkIns';
  const q = query(collection(db, 'checkIns'), where('visibility', '==', 'public'));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((item) => ({ id: item.id, ...item.data() }))
        .sort((a, b) => {
          const tA = a.createdAt?.toMillis?.() ?? 0;
          const tB = b.createdAt?.toMillis?.() ?? 0;
          return tB - tA;
        });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

/**
 * Subscribes in real time to all check-ins authored by the current user (including private ones).
 * @param {string} uid
 * @param {(checkIns: Array<object>) => void} onData
 * @returns {() => void} Unsubscribe function.
 */
export function subscribeToMyCheckIns(uid, onData) {
  const path = 'checkIns';
  const q = query(collection(db, 'checkIns'), where('authorId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((item) => ({ id: item.id, ...item.data() }))
        .sort((a, b) => {
          const tA = a.createdAt?.toMillis?.() ?? 0;
          const tB = b.createdAt?.toMillis?.() ?? 0;
          return tB - tA;
        });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

/**
 * Creates a new geo-tagged media check-in pin in Firestore.
 * @param {object} params
 * @param {string} params.uid
 * @param {string} params.authorName
 * @param {string} params.authorAvatar
 * @param {object} params.draft - Check-in form values (placeLabel, caption, photoDataUrl, lat, lng, visibility).
 * @returns {Promise<string>} Created document ID.
 */
export async function createMapCheckIn({ uid, authorName, authorAvatar, draft }) {
  const checkInId = buildCheckInId(uid);
  const path = `checkIns/${checkInId}`;
  const clean = sanitizeCheckInInput(draft);

  try {
    await setDoc(doc(db, 'checkIns', checkInId), {
      id: checkInId,
      authorId: uid,
      authorName: clampString(authorName, SCHEMA_LIMITS.MAX_DISPLAY_NAME_LEN, 'Wayfinder User'),
      authorAvatar: sanitizeMediaRef(authorAvatar || '', SCHEMA_LIMITS.MAX_AVATAR_LEN),
      placeLabel: clean.placeLabel,
      caption: clean.caption,
      photoDataUrl: clean.photoDataUrl,
      lat: clean.lat,
      lng: clean.lng,
      visibility: clean.visibility,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return checkInId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    return checkInId;
  }
}

/**
 * Deletes a geo-tagged check-in authored by the current user.
 * @param {string} checkInId
 * @returns {Promise<void>}
 */
export async function deleteMapCheckIn(checkInId) {
  const path = `checkIns/${checkInId}`;
  try {
    await deleteDoc(doc(db, 'checkIns', checkInId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
