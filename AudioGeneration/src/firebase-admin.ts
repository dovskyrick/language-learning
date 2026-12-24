import admin from 'firebase-admin';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { config } from './config.js';

/** Shared Firebase Admin initialization for Storage and Firestore. */
export function initFirebaseAdmin(): admin.app.App {
  if (admin.apps.length) return admin.app();
  const serviceAccount = JSON.parse(
    readFileSync(resolve(config.firebase.serviceAccountPath), 'utf-8'),
  );
  return admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    storageBucket: config.firebase.storageBucket,
  });
}

export function getFirestore(): admin.firestore.Firestore {
  initFirebaseAdmin();
  return admin.firestore();
}
