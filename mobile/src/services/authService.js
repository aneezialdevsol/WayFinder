/**
 * @fileoverview Firebase Authentication helpers for React Native (Google credential sign-in)
 * and first-login Firestore profile provisioning.
 */

import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../config/firebase.js';
import { clampString, normalizeUsername, sanitizeMediaRef, SCHEMA_LIMITS } from '../utils/validation.js';

/**
 * Observes Firebase Auth session changes.
 * @param {(user: import('firebase/auth').User|null) => void} callback
 * @returns {() => void}
 */
export function subscribeToAuthChanges(callback) {
  return onAuthStateChanged(auth, callback);
}

/**
 * Completes Firebase sign-in using a Google ID token returned from expo-auth-session.
 * @param {string} idToken
 * @returns {Promise<import('firebase/auth').User>}
 */
export async function signInWithGoogleIdToken(idToken) {
  const credential = GoogleAuthProvider.credential(idToken);
  const result = await signInWithCredential(auth, credential);
  await ensureUserDocuments(result.user);
  return result.user;
}

/**
 * Signs out the active user.
 * @returns {Promise<void>}
 */
export async function signOutAccount() {
  await signOut(auth);
}

/**
 * Ensures split private (/users/{uid}) and public (/publicProfiles/{uid}) docs exist in Firestore.
 * @param {import('firebase/auth').User} user
 * @returns {Promise<void>}
 */
export async function ensureUserDocuments(user) {
  if (!user || !user.uid) return;

  const uid = user.uid;
  const safeName = clampString(user.displayName, SCHEMA_LIMITS.MAX_DISPLAY_NAME_LEN, 'Wayfinder User');
  const safeEmail = clampString(user.email, 254, 'user@example.com');
  const safeAvatar = sanitizeMediaRef(user.photoURL || '', SCHEMA_LIMITS.MAX_AVATAR_LEN);

  try {
    const privateRef = doc(db, 'users', uid);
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
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  try {
    const publicRef = doc(db, 'publicProfiles', uid);
    const publicSnap = await getDoc(publicRef);
    if (!publicSnap.exists()) {
      const seedHandle = user.email ? user.email.split('@')[0] : safeName;
      await setDoc(publicRef, {
        uid,
        displayName: safeName,
        username: normalizeUsername(seedHandle),
        bio: 'Exploring on Wayfinder Mobile.',
        statusText: 'Out & exploring',
        avatarDataUrl: safeAvatar,
        isDiscoverable: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `publicProfiles/${uid}`);
  }
}
