/**
 * @fileoverview Firestore service for geo-tagged media check-ins on the mobile social map.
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
  clampCoordinates,
  clampString,
  sanitizeMediaRef,
  SCHEMA_LIMITS,
} from '../utils/validation.js';

function buildCheckInId(uid) {
  const shortUid = String(uid || 'user').replace(/[^a-zA-Z0-9]/g, '').slice(0, 10);
  const rand = Math.random().toString(36).slice(2, 8);
  return `chk_${shortUid}_${Date.now()}_${rand}`;
}

/**
 * Subscribes in real time to public geo-tagged check-ins.
 */
export function subscribeToPublicCheckIns(onData) {
  const q = query(collection(db, 'checkIns'), where('visibility', '==', 'public'));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'checkIns')
  );
}

/**
 * Creates a geo-tagged check-in pin with an optional photo in Firestore.
 */
export async function createMapCheckIn({ uid, authorName, authorAvatar, draft }) {
  const id = buildCheckInId(uid);
  const coords = clampCoordinates(draft.lat, draft.lng);

  try {
    await setDoc(doc(db, 'checkIns', id), {
      id,
      authorId: uid,
      authorName: clampString(authorName, SCHEMA_LIMITS.MAX_DISPLAY_NAME_LEN, 'Wayfinder User'),
      authorAvatar: sanitizeMediaRef(authorAvatar || '', SCHEMA_LIMITS.MAX_AVATAR_LEN),
      placeLabel: clampString(draft.placeLabel, SCHEMA_LIMITS.MAX_PLACE_LABEL_LEN, 'Pinned Spot'),
      caption: clampString(draft.caption, SCHEMA_LIMITS.MAX_CAPTION_LEN, 'Checked in here'),
      photoDataUrl: sanitizeMediaRef(draft.photoDataUrl || '', SCHEMA_LIMITS.MAX_PHOTO_LEN),
      lat: coords.lat,
      lng: coords.lng,
      visibility: draft.visibility === 'private' ? 'private' : 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `checkIns/${id}`);
    return id;
  }
}

/**
 * Deletes an authored check-in pin.
 */
export async function deleteMapCheckIn(checkInId) {
  try {
    await deleteDoc(doc(db, 'checkIns', checkInId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `checkIns/${checkInId}`);
  }
}
