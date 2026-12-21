import { signupAvatar } from '../../web/lib/avatars';
import { expoClient } from '@better-auth/expo/client';
import { createAuthClient } from 'better-auth/react';
import * as SecureStore from 'expo-secure-store';

export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'https://teag.me').replace(/\/$/, '');

const secureSessionStorage = {
  getItem(key: string) {
    try {
      return SecureStore.getItem(key);
    } catch {
      // A locked or unavailable Keychain must not prevent offline scanning.
      return null;
    }
  },
  setItem: SecureStore.setItem,
};

export const authClient = createAuthClient({
  baseURL: API_BASE_URL,
  plugins: [
    expoClient({
      scheme: 'teagme-scanner',
      storagePrefix: 'teagme-scanner',
      storage: secureSessionStorage,
    }),
  ],
});

export type Preference = '' | 'woman' | 'man';
export type SocialProvider = 'apple' | 'google' | 'github';

export async function signInWithProvider(provider: SocialProvider, portraitPreference: Preference) {
  return authClient.signIn.social({ provider, callbackURL: '/', additionalData: portraitPreference ? { portraitPreference } : undefined });
}

export async function signInWithEmail(email: string, password: string) {
  return authClient.signIn.email({ email: email.trim(), password });
}

export async function signUpWithEmail(name: string, email: string, password: string, preference: Preference) {
  return authClient.signUp.email({ image: signupAvatar(preference), name: name.trim(), email: email.trim(), password });
}

async function fetchWithCookie(cookie: string, path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (cookie) headers.set('Cookie', cookie);
  return fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: 'omit',
  });
}

export function authenticatedFetch(path: string, init?: RequestInit) {
  return fetchWithCookie(authClient.getCookie(), path, init);
}

export async function fetchForAccount(userId: string) {
  const cookie = authClient.getCookie();
  if (!cookie) throw new Error('Sign in to sync history.');
  const request = (path: string, init?: RequestInit) => fetchWithCookie(cookie, path, init);
  const response = await request('/api/auth/get-session');
  const session = response.ok ? await response.json() as { user?: { id?: string } } | null : null;
  if (session?.user?.id !== userId) throw new Error('The signed-in account changed.');
  return request;
}
