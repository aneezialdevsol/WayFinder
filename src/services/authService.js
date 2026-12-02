/**
 * @fileoverview Firebase Authentication service (Google Sign-In) and first-login profile provisioning.
 * Creates split PII (/users/{uid}) and public social profile (/publicProfiles/{uid}) records safely.
 */

import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../config/firebase.js';
import { clampString, normalizeUsername, sanitizeMediaRef, SCHEMA_LIMITS } from '../utils/validation.js';

/**
 * Subscribes to Firebase Authentication state changes.
 * @param {(user: import('firebase/auth').User|null) => void} callback
 * @returns {() => void} Unsubscribe function.
 */
export function subscribeToAuthChanges(callback) {
  return onAuthStateChanged(auth, callback);
}

/**
 * Signs the user in with Google OAuth popup and provisions default Firestore documents if missing.
 * @returns {Promise<import('firebase/auth').User>}
 */
export async function signInWithGoogleAccount() {
  const credential = await signInWithPopup(auth, googleProvider);
  await ensureUserDocuments(credential.user);
  return credential.user;
}

/**
 * Signs the current user out of Firebase Authentication.
 * @returns {Promise<void>}
 */
export async function signOutAccount() {
  await signOut(auth);
}

/**
 * Ensures both the private PII user record and public discoverable social profile exist in Firestore.
 * Safe to invoke on every sign-in; only creates missing documents without overwriting customizations.
 *
 * @param {import('firebase/auth').User} user
 * @returns {Promise<void>}
 */
export async function ensureUserDocuments(user) {
  if (!user || !user.uid) {
    return;
  }

  const uid = user.uid;
  const safeName = clampString(user.displayName, SCHEMA_LIMITS.MAX_DISPLAY_NAME_LEN, 'Wayfinder Explorer');
  const safeEmail = clampString(user.email, SCHEMA_LIMITS.MAX_EMAIL_LEN, 'user@example.com');
  const safeAvatar = sanitizeMediaRef(user.photoURL || '', SCHEMA_LIMITS.MAX_AVATAR_LEN);

  // 1. Ensure Private PII User Record
  const privatePath = `users/${uid}`;
  const privateRef = doc(db, 'users', uid);
  try {
    const privateSnap = await getDoc(privateRef);
    if (!privateSnap.exists()) {
      await setDoc(privateRef, {
        uid,
        email: safeEmail,
        displayName: safeName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }

  // 2. Ensure Public Social Profile Record
  const publicPath = `publicProfiles/${uid}`;
  const publicRef = doc(db, 'publicProfiles', uid);
  try {
    const publicSnap = await getDoc(publicRef);
    if (!publicSnap.exists()) {
      const seedHandle = user.email ? user.email.split('@')[0] : safeName;
      await setDoc(publicRef, {
        uid,
        displayName: safeName,
        username: normalizeUsername(seedHandle),
        bio: 'Exploring the city on Wayfinder.',
        statusText: 'Out & exploring',
        avatarDataUrl: safeAvatar,
        isDiscoverable: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }
}
