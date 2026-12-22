/**
 * Email + password sign-in over plain HTTPS (Firebase Auth REST API).
 * Same approach as BackOffice: no Firebase SDK, session kept in AsyncStorage.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FIREBASE } from '../../firebaseConfig';

interface Session { email: string; idToken: string; refreshToken: string; expiresAt: number }
const SESSION_KEY = 'session-v1';
let session: Session | null = null;

function makeSession(email: string, idToken: string, refreshToken: string, expiresIn: string): Session {
  return { email, idToken, refreshToken, expiresAt: Date.now() + (Number(expiresIn) - 60) * 1000 };
}

export async function errorText(res: Response): Promise<string> {
  try {
    const j = await res.json();
    const msg: string = j?.error?.message ?? `HTTP ${res.status}`;
    if (/INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND/.test(msg)) return 'Wrong email or password.';
    if (/TOO_MANY_ATTEMPTS/.test(msg)) return 'Too many attempts. Wait a few minutes.';
    return msg;
  } catch { return `HTTP ${res.status}`; }
}

export async function signIn(email: string, password: string): Promise<void> {
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE.apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  if (!res.ok) throw new Error(await errorText(res));
  const j = await res.json();
  session = makeSession(j.email, j.idToken, j.refreshToken, j.expiresIn);
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

async function refresh(): Promise<void> {
  if (!session) throw new Error('Not signed in');
  const res = await fetch(`https://securetoken.googleapis.com/v1/token?key=${FIREBASE.apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(session.refreshToken)}`,
  });
  if (res.status === 400 || res.status === 401 || res.status === 403) {
    await signOut();
    throw new Error('Session expired. Sign in again.');
  }
  if (!res.ok) throw new Error(await errorText(res));
  const j = await res.json();
  session = makeSession(session.email, j.id_token, j.refresh_token, j.expires_in);
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

/** Load the saved session, if any. Works offline: the token is refreshed when first needed. */
export async function restore(): Promise<boolean> {
  const raw = await AsyncStorage.getItem(SESSION_KEY).catch(() => null);
  session = raw ? JSON.parse(raw) : null;
  return session !== null;
}

export async function signOut(): Promise<void> {
  session = null;
  await AsyncStorage.removeItem(SESSION_KEY);
}

/** A valid ID token, refreshed when expired. */
export async function token(): Promise<string> {
  if (!session) throw new Error('Not signed in');
  if (Date.now() > session.expiresAt) await refresh();
  return session.idToken;
}

export const currentEmail = () => session?.email ?? '';
