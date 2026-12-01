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
const MAX_HISTORY_ENTRIES = 60;

// In-memory fallback if IndexedDB is blocked (e.g., restricted private mode)
let memoryFallback: PublishedHistoryEntry[] = [];
const memoryVideoFallback = new Map<string, Blob>();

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

export async function listPublishHistory(): Promise<PublishedHistoryEntry[]> {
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

export async function getHistoryVideoBlob(id: string): Promise<Blob | null> {
  const cached = memoryVideoFallback.get(id);
  const db = await openHistoryDb();
  if (!db) {
    return cached ?? null;
  }

  return new Promise((resolve) => {
    try {
      if (!db.objectStoreNames.contains(VIDEO_STORE_NAME)) {
        resolve(cached ?? null);
        return;
      }
      const tx = db.transaction(VIDEO_STORE_NAME, 'readonly');
      const store = tx.objectStore(VIDEO_STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => {
        const record = req.result as { id: string; blob?: Blob } | undefined;
        resolve(record?.blob ?? cached ?? null);
      };
      req.onerror = () => resolve(cached ?? null);
    } catch {
      resolve(cached ?? null);
    }
  });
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

  const db = await openHistoryDb();
  if (!db) {
    return memoryFallback;
  }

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

      // Prune oldest published records first if store exceeds MAX_HISTORY_ENTRIES (never prune ready queue items before published)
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

  return listPublishHistory();
}

export async function deletePublishHistoryEntry(id: string): Promise<PublishedHistoryEntry[]> {
  memoryFallback = memoryFallback.filter((item) => item.id !== id);
  memoryVideoFallback.delete(id);

  const db = await openHistoryDb();
  if (!db) {
    return memoryFallback;
  }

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

  return listPublishHistory();
}
