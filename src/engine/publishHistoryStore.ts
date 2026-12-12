import { CoverTheme } from './coverRenderer';
import { Division, JerseyConcept, NarrationVoice } from '../types/jersey';

export type PublishedPlatformKey =
  | 'youtube'
  | 'facebook'
  | 'instagram'
  | 'instagramStory'
  | 'facebookStory';

export interface PublishedPlatformRecord {
  platform: PublishedPlatformKey;
  ok: boolean;
  id?: string;
  url?: string;
  coverApplied?: boolean;
  note?: string;
  error?: string;
}

export type HistoryEntryStatus = 'ready' | 'published';

export interface PublishedHistoryEntry {
  id: string;
  status?: HistoryEntryStatus;
  publishedAt: number;
  queuedAt?: number;
  dateLabel: string;
  clubId: string;
  clubName: string;
  division: Division;
  concept: JerseyConcept;
  previewDataUrl?: string;
  coverTheme: CoverTheme;
  coverRevealClub: boolean;
  coverHeadline: string;
  title: string;
  caption: string;
  narrationVoice: NarrationVoice;
  narrationBase64: string | null;
  platforms: PublishedPlatformRecord[];
  hasRenderedVideo?: boolean;
  videoExt?: string;
  videoMimeType?: string;
  videoSizeBytes?: number;
  videoHasNarration?: boolean;
}

const DB_NAME = 'manto-lab-history-db';
const DB_VERSION = 2;
const STORE_NAME = 'publish_history';
const VIDEO_STORE_NAME = 'video_blobs';
const MAX_HISTORY_ENTRIES = 120;

// In-memory fallback if IndexedDB is blocked (e.g., restricted private mode)
let memoryFallback: PublishedHistoryEntry[] = [];
const memoryVideoFallback = new Map<string, Blob>();
let hasSyncedWithServerOnce = false;

function openHistoryDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('publishedAt', 'publishedAt', { unique: false });
        }
        if (!db.objectStoreNames.contains(VIDEO_STORE_NAME)) {
          db.createObjectStore(VIDEO_STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readLocalHistoryEntries(): Promise<PublishedHistoryEntry[]> {
  const db = await openHistoryDb();
  if (!db) {
    return [...memoryFallback].sort((a, b) => b.publishedAt - a.publishedAt);
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? (req.result as PublishedHistoryEntry[]) : [];
        rows.sort((a, b) => b.publishedAt - a.publishedAt);
        memoryFallback = rows.slice(0, MAX_HISTORY_ENTRIES);
        resolve(memoryFallback);
      };
      req.onerror = () => {
        resolve([...memoryFallback].sort((a, b) => b.publishedAt - a.publishedAt));
      };
    } catch {
      resolve([...memoryFallback].sort((a, b) => b.publishedAt - a.publishedAt));
    }
  });
}

async function cacheEntriesLocally(entries: PublishedHistoryEntry[]): Promise<void> {
  memoryFallback = [...entries]
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .slice(0, MAX_HISTORY_ENTRIES);

  const db = await openHistoryDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const entry of memoryFallback) {
        store.put(entry);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function cacheVideoBlobLocally(id: string, blob: Blob): Promise<void> {
  memoryVideoFallback.set(id, blob);
  const db = await openHistoryDb();
  if (!db || !db.objectStoreNames.contains(VIDEO_STORE_NAME)) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(VIDEO_STORE_NAME, 'readwrite');
      tx.objectStore(VIDEO_STORE_NAME).put({ id, blob, updatedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

function mergeEntries(
  localRows: PublishedHistoryEntry[],
  serverRows: PublishedHistoryEntry[]
): PublishedHistoryEntry[] {
  const byId = new Map<string, PublishedHistoryEntry>();
  for (const item of serverRows) {
    if (item?.id) byId.set(item.id, item);
  }
  for (const item of localRows) {
    if (!item?.id) continue;
    const existing = byId.get(item.id);
    if (!existing) {
      byId.set(item.id, item);
      continue;
    }
    const localPublished = item.status === 'published' || (item.platforms?.length ?? 0) > 0;
    const serverPublished = existing.status === 'published' || (existing.platforms?.length ?? 0) > 0;
    if (localPublished && !serverPublished) {
      byId.set(item.id, item);
    } else if (serverPublished && !localPublished) {
      byId.set(item.id, existing);
    } else {
      byId.set(item.id, item.publishedAt >= existing.publishedAt ? item : existing);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .slice(0, MAX_HISTORY_ENTRIES);
}

export async function listPublishHistory(): Promise<PublishedHistoryEntry[]> {
  const localRows = await readLocalHistoryEntries();

  try {
    const endpoint = hasSyncedWithServerOnce
      ? '/api/history/publish'
      : '/api/history/publish/sync';
    const res = await fetch(endpoint, {
      method: hasSyncedWithServerOnce ? 'GET' : 'POST',
      headers: hasSyncedWithServerOnce ? undefined : { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: hasSyncedWithServerOnce ? undefined : JSON.stringify({ entries: localRows }),
    });

    if (res.ok) {
      const data = (await res.json()) as { entries?: PublishedHistoryEntry[] };
      if (Array.isArray(data.entries)) {
        hasSyncedWithServerOnce = true;
        const merged = mergeEntries(localRows, data.entries);
        await cacheEntriesLocally(merged);
        return merged;
      }
    }
  } catch {
    // Offline or server temporarily unreachable: gracefully return local IndexedDB cache
  }

  return localRows;
}

export async function getHistoryVideoBlob(id: string): Promise<Blob | null> {
  const cached = memoryVideoFallback.get(id);
  if (cached) return cached;

  const db = await openHistoryDb();
  if (db && db.objectStoreNames.contains(VIDEO_STORE_NAME)) {
    const localBlob = await new Promise<Blob | null>((resolve) => {
      try {
        const tx = db.transaction(VIDEO_STORE_NAME, 'readonly');
        const store = tx.objectStore(VIDEO_STORE_NAME);
        const req = store.get(id);
        req.onsuccess = () => {
          const record = req.result as { id: string; blob?: Blob } | undefined;
          resolve(record?.blob ?? null);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    if (localBlob) {
      memoryVideoFallback.set(id, localBlob);
      return localBlob;
    }
  }

  // Fallback to persistent server video storage (survives browser clears & project deploys)
  try {
    const res = await fetch(`/api/history/publish/${encodeURIComponent(id)}/video`, {
      credentials: 'include',
    });
    if (res.ok) {
      const blob = await res.blob();
      if (blob.size > 0) {
        await cacheVideoBlobLocally(id, blob);
        return blob;
      }
    }
  } catch {
    // ignore network error
  }

  return null;
}

export async function savePublishHistoryEntry(
  entry: PublishedHistoryEntry,
  videoBlob?: Blob | null
): Promise<PublishedHistoryEntry[]> {
  if (videoBlob) {
    memoryVideoFallback.set(entry.id, videoBlob);
  }
  memoryFallback = [entry, ...memoryFallback.filter((item) => item.id !== entry.id)]
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .slice(0, MAX_HISTORY_ENTRIES);

  // 1. Save locally to IndexedDB for instant offline access
  const db = await openHistoryDb();
  if (db) {
    await new Promise<void>((resolve, reject) => {
      try {
        const storeNames = db.objectStoreNames.contains(VIDEO_STORE_NAME)
          ? [STORE_NAME, VIDEO_STORE_NAME]
          : [STORE_NAME];
        const tx = db.transaction(storeNames, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const videoStore = storeNames.includes(VIDEO_STORE_NAME)
          ? tx.objectStore(VIDEO_STORE_NAME)
          : null;

        store.put(entry);
        if (videoBlob && videoStore) {
          videoStore.put({ id: entry.id, blob: videoBlob, updatedAt: Date.now() });
        }

        const getAllReq = store.getAll();
        getAllReq.onsuccess = () => {
          const rows = Array.isArray(getAllReq.result)
            ? (getAllReq.result as PublishedHistoryEntry[])
            : [];
          if (rows.length > MAX_HISTORY_ENTRIES) {
            const sortedForRetention = [...rows].sort((a, b) => {
              const aReady = a.status === 'ready' ? 1 : 0;
              const bReady = b.status === 'ready' ? 1 : 0;
              if (aReady !== bReady) return bReady - aReady;
              return b.publishedAt - a.publishedAt;
            });
            for (const stale of sortedForRetention.slice(MAX_HISTORY_ENTRIES)) {
              store.delete(stale.id);
              videoStore?.delete(stale.id);
              memoryVideoFallback.delete(stale.id);
            }
          }
        };

        tx.oncomplete = () => resolve();
        tx.onerror = () => {
          const err = tx.error;
          if (err && err.name === 'QuotaExceededError') {
            reject(
              new Error(
                'Espaço local cheio no navegador. Exclua alguns vídeos antigos no Histórico para salvar novos.'
              )
            );
          } else {
            resolve();
          }
        };
        tx.onabort = () => {
          const err = tx.error;
          if (err && err.name === 'QuotaExceededError') {
            reject(
              new Error(
                'Espaço local cheio no navegador. Exclua alguns vídeos antigos no Histórico para salvar novos.'
              )
            );
          } else {
            resolve();
          }
        };
      } catch (err) {
        reject(err);
      }
    });
  }

  // 2. Persist to server vault outside project directory so project updates never wipe history
  try {
    const res = await fetch('/api/history/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ entry }),
    });
    if (videoBlob && videoBlob.size > 0) {
      const ext = entry.videoExt === 'webm' ? 'webm' : 'mp4';
      await fetch(
        `/api/history/publish/${encodeURIComponent(entry.id)}/video?ext=${ext}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': videoBlob.type || (ext === 'webm' ? 'video/webm' : 'video/mp4'),
          },
          credentials: 'include',
          body: videoBlob,
        }
      ).catch(() => {});
    }
    if (res.ok) {
      const data = (await res.json()) as { entries?: PublishedHistoryEntry[] };
      if (Array.isArray(data.entries)) {
        hasSyncedWithServerOnce = true;
        const merged = mergeEntries(await readLocalHistoryEntries(), data.entries);
        await cacheEntriesLocally(merged);
        return merged;
      }
    }
  } catch {
    // Keep local save even if server sync fails temporarily
  }

  return readLocalHistoryEntries();
}

export async function deletePublishHistoryEntry(id: string): Promise<PublishedHistoryEntry[]> {
  memoryFallback = memoryFallback.filter((item) => item.id !== id);
  memoryVideoFallback.delete(id);

  const db = await openHistoryDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const storeNames = db.objectStoreNames.contains(VIDEO_STORE_NAME)
          ? [STORE_NAME, VIDEO_STORE_NAME]
          : [STORE_NAME];
        const tx = db.transaction(storeNames, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        if (storeNames.includes(VIDEO_STORE_NAME)) {
          tx.objectStore(VIDEO_STORE_NAME).delete(id);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  try {
    const res = await fetch(`/api/history/publish/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (res.ok) {
      const data = (await res.json()) as { entries?: PublishedHistoryEntry[] };
      if (Array.isArray(data.entries)) {
        hasSyncedWithServerOnce = true;
        return data.entries;
      }
    }
  } catch {
    // ignore network failure
  }

  return readLocalHistoryEntries();
}
