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

export interface PublishedHistoryEntry {
  id: string;
  publishedAt: number;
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
}

const DB_NAME = 'manto-lab-history-db';
const DB_VERSION = 1;
const STORE_NAME = 'publish_history';
const MAX_HISTORY_ENTRIES = 60;

// In-memory fallback if IndexedDB is blocked (e.g., restricted private mode)
let memoryFallback: PublishedHistoryEntry[] = [];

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

export async function savePublishHistoryEntry(
  entry: PublishedHistoryEntry
): Promise<PublishedHistoryEntry[]> {
  memoryFallback = [entry, ...memoryFallback.filter((item) => item.id !== entry.id)]
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .slice(0, MAX_HISTORY_ENTRIES);

  const db = await openHistoryDb();
  if (!db) {
    return memoryFallback;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(entry);

      // Prune oldest records if store exceeds MAX_HISTORY_ENTRIES
      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const rows = Array.isArray(getAllReq.result)
          ? (getAllReq.result as PublishedHistoryEntry[])
          : [];
        if (rows.length > MAX_HISTORY_ENTRIES) {
          rows.sort((a, b) => b.publishedAt - a.publishedAt);
          for (const stale of rows.slice(MAX_HISTORY_ENTRIES)) {
            store.delete(stale.id);
          }
        }
      };

      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });

  return listPublishHistory();
}

export async function deletePublishHistoryEntry(id: string): Promise<PublishedHistoryEntry[]> {
  memoryFallback = memoryFallback.filter((item) => item.id !== id);

  const db = await openHistoryDb();
  if (!db) {
    return memoryFallback;
  }

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });

  return listPublishHistory();
}
