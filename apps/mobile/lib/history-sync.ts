import { getNetworkStateAsync } from 'expo-network';

import { fetchForAccount } from './auth-client';
import type { HistoryEntry } from './history';

type RemoteCapture = {
  id: string;
  clientId: string;
  rawValue: string;
  normalizedUrl: string;
  host: string;
  source: 'camera' | 'photo' | 'web' | 'created';
  capturedAt: string;
};

type HistoryResponse = {
  capturedCodes: RemoteCapture[];
  nextCursor?: string | null;
  pagination: { totalPages: number; totalCount: number };
  plan: 'FREE' | 'PRO';
  cloudLimit: number;
};

export type SyncSummary = {
  state: 'idle' | 'syncing' | 'synced' | 'offline' | 'limit' | 'error';
  total: number;
  limit: number;
  plan: 'FREE' | 'PRO';
};

type NextPage = { cursor: string } | { page: number };
type AccountFetch = Awaited<ReturnType<typeof fetchForAccount>>;

async function readHistoryPage(request: AccountFetch, next: NextPage = { cursor: '' }) {
  const query = 'cursor' in next ? `cursor=${encodeURIComponent(next.cursor)}` : `page=${next.page}`;
  const response = await request(`/api/captured-codes?${query}&limit=50`);
  if (!response.ok) throw new Error(`History fetch failed (${response.status})`);
  const data = await response.json() as HistoryResponse;
  const currentPage = 'page' in next ? next.page : 1;
  const nextPage = data.nextCursor !== undefined
    ? (data.nextCursor ? { cursor: data.nextCursor } : null)
    : (currentPage < data.pagination.totalPages ? { page: currentPage + 1 } : null);
  return { data, nextPage };
}

function mergeHistory(local: HistoryEntry[], remote: RemoteCapture[]) {
  const merged = new Map(local.map((entry) => [entry.clientId, entry]));
  for (const item of remote) {
    merged.set(item.clientId, {
      clientId: item.clientId,
      serverId: item.id,
      rawValue: item.rawValue,
      normalizedUrl: item.normalizedUrl,
      host: item.host,
      source: item.source === 'photo' || item.source === 'created' ? item.source : 'camera',
      capturedAt: item.capturedAt,
    });
  }
  return [...merged.values()].sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
}

export async function loadHistoryPage(userId: string, entries: HistoryEntry[], next: NextPage) {
  const { data, nextPage } = await readHistoryPage(await fetchForAccount(userId), next);
  return { entries: mergeHistory(entries, data.capturedCodes), nextPage };
}

export type HistoryPage = NextPage;

export async function syncHistory(userId: string, localEntries: HistoryEntry[]) {
  const network = await getNetworkStateAsync();
  if (!network.isConnected || network.isInternetReachable === false) {
    return { entries: localEntries, nextPage: null, summary: { state: 'offline', total: localEntries.length, limit: 0, plan: 'FREE' } as SyncSummary };
  }

  const request = await fetchForAccount(userId);
  const pending = localEntries.filter((entry) => !entry.serverId);
  const saved = new Map<string, string>();
  let limitReached = false;
  for (let offset = 0; offset < pending.length; offset += 50) {
    const batch = pending.slice(offset, offset + 50);
    const response = await request('/api/captured-codes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ captures: batch }),
    });
    if (!response.ok && response.status !== 403) throw new Error(`Upload failed (${response.status})`);
    const result = await response.json() as {
      saved?: { clientId: string; id: string }[];
      created?: { clientId: string; id: string }[];
      accepted?: number;
    };
    for (const entry of result.saved ?? result.created ?? []) saved.set(entry.clientId, entry.id);
    if (response.status === 403 || (result.accepted ?? batch.length) < batch.length) {
      limitReached = true;
      break;
    }
  }

  const { data, nextPage } = await readHistoryPage(request);
  const local = localEntries.map((entry) => {
    const serverId = saved.get(entry.clientId);
    return serverId ? { ...entry, serverId } : entry;
  });
  return {
    entries: mergeHistory(local, data.capturedCodes),
    nextPage,
    summary: {
      state: limitReached ? 'limit' : 'synced',
      total: data.pagination.totalCount,
      limit: data.cloudLimit,
      plan: data.plan,
    } as SyncSummary,
  };
}

export async function deleteCloudEntry(userId: string, serverId: string) {
  const authenticatedFetch = await fetchForAccount(userId);
  const response = await authenticatedFetch(`/api/captured-codes/${encodeURIComponent(serverId)}`, { method: 'DELETE' });
  if (!response.ok && response.status !== 404) throw new Error('Cloud delete failed');
}

export async function clearCloudHistory(userId: string) {
  const authenticatedFetch = await fetchForAccount(userId);
  const response = await authenticatedFetch('/api/captured-codes', { method: 'DELETE' });
  if (!response.ok) throw new Error('Cloud clear failed');
}
