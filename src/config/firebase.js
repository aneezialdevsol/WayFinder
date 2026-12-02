/**
 * @fileoverview Firebase initialization, connection health check, and structured Firestore error handler.
 * Loads project credentials from firebase-applet-config.json and targets the provisioned Firestore database ID.
 */

import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize the core Firebase application instance
const app = initializeApp(firebaseConfig);

// Connect to the specific provisioned Firestore database (mandatory for multi-database projects)
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

// Initialize Firebase Authentication and Google OAuth provider
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

/**
 * Enumerates Firestore operation types for structured error diagnostics.
 * @readonly
 * @enum {string}
 */
export const OperationType = Object.freeze({
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
});

/**
 * Verifies live network connectivity to Firestore on application boot.
 * Logs a clear configuration warning if the Firestore client reports being offline.
 * @returns {Promise<void>}
 */
export async function testFirestoreConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration: Firestore client is offline.');
    }
  }
}

// Run startup connectivity probe once on module load
testFirestoreConnection();

/**
 * Wraps Firestore permission or write errors into a structured JSON diagnostic payload
 * containing authenticated user context, operation type, and collection path.
 *
 * @param {unknown} error - Raw error caught from Firestore SDK or onSnapshot callback.
 * @param {string} operationType - One of OperationType values.
 * @param {string|null} path - Firestore document or collection path.
 * @throws {Error} Always throws an Error whose message is serialized FirestoreErrorInfo JSON.
 */
export function handleFirestoreError(error, operationType, path) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };

  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
