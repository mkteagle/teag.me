import { openBrowserAsync } from 'expo-web-browser';
import { Linking, Platform } from 'react-native';

import { API_BASE_URL } from './auth-client';
import { parseScan, type Scan } from './parseScan';

const TEAG_ME_HOSTS = new Set(['teag.me', 'www.teag.me']);

export function getTeagMeQrId(scan: Scan) {
  if (scan.kind !== 'url') return null;

  try {
    const url = new URL(scan.raw);
    if (!TEAG_ME_HOSTS.has(url.hostname.toLowerCase()) || url.username || url.password) return null;
    return /^\/(?:r\/)?([A-Za-z0-9_-]{1,50})\/?$/.exec(url.pathname)?.[1] ?? null;
  } catch {
    return null;
  }
}

export function isCameraUniversalLink(value: string) {
  try {
    const url = new URL(value);
    if (url.origin !== 'https://teag.me' || url.pathname === '/assets' || url.searchParams.get('open') === 'web') return false;
    return Boolean(getTeagMeQrId(parseScan(value))) && (url.pathname.startsWith('/r/') || /^\/[A-Za-z0-9_-]{6}$/.test(url.pathname));
  } catch {
    return false;
  }
}

export function isAndroidScannerLink(value: string) {
  try {
    const url = new URL(value);
    return url.origin === 'https://teag.me' && (url.pathname.startsWith('/r/') || /^\/.{6}$/.test(url.pathname));
  } catch {
    return false;
  }
}

export function cameraWebFallback(scan: Scan, invocationId: string) {
  const id = getTeagMeQrId(scan);
  return id ? `https://teag.me/r/${encodeURIComponent(id)}?open=web&scan=${invocationId}` : null;
}

export async function openScanLink(value: string) {
  if (Platform.OS === 'android' && isAndroidScannerLink(value)) {
    // Opening an App Link through Android's default intent can reopen the scanner.
    await openBrowserAsync(value);
  } else {
    await Linking.openURL(value);
  }
}

export async function resolveScan(scan: Scan, invocationId?: string): Promise<Scan> {
  const id = getTeagMeQrId(scan);
  if (!id) return scan;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4_000);

  try {
    const request = invocationId ? {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invocationId }),
    } : undefined;
    const response = await fetch(`${API_BASE_URL}/api/qr-code/${encodeURIComponent(id)}/resolve`, {
      ...request,
      signal: controller.signal,
    });
    if (!response.ok) return scan;

    const payload: unknown = await response.json();
    if (
      !payload ||
      typeof payload !== 'object' ||
      typeof (payload as { redirectUrl?: unknown }).redirectUrl !== 'string'
    ) {
      return scan;
    }

    return parseScan((payload as { redirectUrl: string }).redirectUrl);
  } catch {
    return scan;
  } finally {
    clearTimeout(timeout);
  }
}
