import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

export const DEFAULT_DATABASE_ID = process.env.FIELDPRO_DATABASE_ID || 'fieldpro-db';

export function getAdminApp() {
  if (getApps().length > 0) {
    return getApps()[0]!;
  }
  return initializeApp();
}

export function getAdminAuth() {
  return getAuth(getAdminApp());
}

export function getAdminDb() {
  return getFirestore(getAdminApp(), DEFAULT_DATABASE_ID);
}
