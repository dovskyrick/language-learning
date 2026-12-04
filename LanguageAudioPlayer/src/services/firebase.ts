/**
 * Lesson files straight from Firebase Storage, authorised with the signed-in user's token.
 * Storage rules only let the admin account read them (AudioGeneration/storage.rules).
 */
import { FIREBASE } from '../../firebaseConfig';
import { Manifest } from '../types';
import { errorText, token } from './auth';

export interface AudioSource { uri: string; headers: Record<string, string> }

const objectUrl = (path: string) =>
  `https://firebasestorage.googleapis.com/v0/b/${FIREBASE.storageBucket}/o/${encodeURIComponent(path)}?alt=media`;

async function authHeaders(): Promise<Record<string, string>> {
  return { Authorization: `Firebase ${await token()}` };
}

/** Fetch manifest.json: all languages, levels and lessons. */
export async function fetchManifest(): Promise<Manifest> {
  let res: Response;
  try {
    res = await fetch(objectUrl('manifest.json'), { headers: await authHeaders() });
  } catch (e) {
    if (e instanceof Error && /Sign in|Not signed in/.test(e.message)) throw e;
    throw new Error('Could not reach the server. Check your internet connection.');
  }
  if (res.status === 401 || res.status === 403) {
    throw new Error('No access. Is your account an admin (npm run set-admin) and are the Storage rules published?');
  }
  if (res.status === 404) throw new Error('No manifest.json in Storage yet.');
  if (!res.ok) throw new Error(await errorText(res));
  return res.json();
}

/** Playable source for a lesson or vocab file: URL plus auth header. */
export async function getAudioSource(storagePath: string): Promise<AudioSource> {
  if (!storagePath.startsWith('audio-lessons/') && !storagePath.startsWith('vocab-audio/')) {
    throw new Error('Invalid storage path');
  }
  return { uri: objectUrl(storagePath), headers: await authHeaders() };
}
