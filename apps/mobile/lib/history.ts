import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { Scan } from './parseScan';

const LEGACY_HISTORY_KEY = 'teag.me.scan-history.v1';
const GUEST_HISTORY_KEY = 'teag.me.scan-history.v2.guest';
const EMPTY_HISTORY: HistoryEntry[] = [];

export type CaptureSource = 'camera' | 'photo' | 'created';

export type HistoryEntry = {
  clientId: string;
  serverId?: string;
  rawValue: string;
  normalizedUrl: string;
  host: string;
  source: CaptureSource;
  capturedAt: string;
};

function createClientId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function createHistoryEntry(scan: Scan, source: CaptureSource): HistoryEntry | null {
  if (scan.kind !== 'url' || !scan.host) return null;

  let normalizedUrl: string;
  try {
    normalizedUrl = new URL(scan.raw).toString();
  } catch {
    return null;
  }

  return {
    clientId: createClientId(),
    rawValue: scan.raw,
    normalizedUrl,
    host: scan.host,
    source,
    capturedAt: new Date().toISOString(),
  };
}

function parseHistory(stored: string | null): HistoryEntry[] {
  if (!stored) return [];
  const parsed: unknown = JSON.parse(stored);
  return Array.isArray(parsed) ? parsed.filter(isHistoryEntry) : [];
}

async function loadHistory(key: string): Promise<HistoryEntry[]> {
  try {
    const stored = await AsyncStorage.getItem(key);
    if (stored !== null || key !== GUEST_HISTORY_KEY) return parseHistory(stored);

    const legacy = parseHistory(await AsyncStorage.getItem(LEGACY_HISTORY_KEY));
    // The old shared cache has no account ID. Recover confirmed cloud entries
    // from each account, and keep an entirely local legacy history in guest mode.
    const guest = legacy.some((entry) => entry.serverId) ? [] : legacy;
    await AsyncStorage.setItem(key, JSON.stringify(guest));
    return guest;
  } catch {
    return [];
  }
}

export function useScanHistory(userId?: string) {
  const key = userId ? `teag.me.scan-history.v2.account.${encodeURIComponent(userId)}` : GUEST_HISTORY_KEY;
  const [histories, setHistories] = useState<Record<string, HistoryEntry[]>>({});
  const pending = useRef(new Map<string, Promise<HistoryEntry[]>>());

  const read = useCallback(() => {
    const existing = pending.current.get(key);
    if (existing) return existing;
    const loaded = loadHistory(key).then((entries) => {
      setHistories((current) => ({ ...current, [key]: entries }));
      return entries;
    });
    pending.current.set(key, loaded);
    return loaded;
  }, [key]);

  useEffect(() => { void read(); }, [read]);

  const update = useCallback((change: (current: HistoryEntry[]) => HistoryEntry[] | Promise<HistoryEntry[]>) => {
    const previous = read();
    const operation = previous.then(async (current) => {
      const entries = await change(current);
      if (entries === current) return entries;
      await AsyncStorage.setItem(key, JSON.stringify(entries));
      setHistories((all) => ({ ...all, [key]: entries }));
      return entries;
    });
    // A failed write leaves the previous snapshot available for a retry.
    pending.current.set(key, operation.catch(() => previous));
    return operation;
  }, [key, read]);

  return { entries: histories[key] ?? EMPTY_HISTORY, ready: key in histories, update };
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Partial<HistoryEntry>;
  return (
    typeof entry.clientId === 'string' &&
    (entry.serverId === undefined || typeof entry.serverId === 'string') &&
    typeof entry.rawValue === 'string' &&
    typeof entry.normalizedUrl === 'string' &&
    typeof entry.host === 'string' &&
    (entry.source === 'camera' || entry.source === 'photo' || entry.source === 'created') &&
    typeof entry.capturedAt === 'string'
  );
}
