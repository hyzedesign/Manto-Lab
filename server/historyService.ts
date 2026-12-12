import express, { Express } from 'express';
import fs from 'fs';
import path from 'path';
import { getPersistentDataDir } from './socialService';

const MAX_PUBLISH_HISTORY = 120;
const MAX_STORED_VIDEOS = 25;
const MAX_ARCHIVE_CONCEPTS = 60;

interface StoredPublishEntry {
  id: string;
  status?: 'ready' | 'published';
  publishedAt: number;
  queuedAt?: number;
  [key: string]: unknown;
}

interface StoredArchiveEntry {
  id: string;
  dateKey: string;
  concept: Record<string, unknown>;
  previewDataUrl?: string;
}

function sanitizeId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!/^[a-zA-Z0-9_-]{3,96}$/.test(trimmed)) return null;
  return trimmed;
}

function sanitizeVideoExt(raw: unknown): 'mp4' | 'webm' {
  return raw === 'webm' ? 'webm' : 'mp4';
}

function getHistoryDir(): string {
  const dir = getPersistentDataDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  return dir;
}

function getVideosDir(): string {
  const dir = path.join(getHistoryDir(), 'videos');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  return dir;
}

function getPublishHistoryPath(): string {
  return path.join(getHistoryDir(), 'publish-history.json');
}

function getArchivePath(): string {
  return path.join(getHistoryDir(), 'concepts-archive.json');
}

function atomicWriteJson(filePath: string, payload: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload), { mode: 0o600 });
  fs.renameSync(tmpPath, filePath);
}

function loadPublishEntries(): StoredPublishEntry[] {
  const filePath = getPublishHistoryPath();
  try {
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as { entries?: StoredPublishEntry[] } | StoredPublishEntry[];
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.entries)
        ? parsed.entries
        : [];
    return list
      .filter((item) => item && sanitizeId(item.id) !== null)
      .sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0))
      .slice(0, MAX_PUBLISH_HISTORY);
  } catch (err) {
    console.warn('[historyService] Falha ao ler publish-history.json:', err);
    return [];
  }
}

function savePublishEntries(entries: StoredPublishEntry[]): StoredPublishEntry[] {
  const retained = [...entries]
    .filter((item) => item && sanitizeId(item.id) !== null)
    .sort((a, b) => {
      const aReady = a.status === 'ready' ? 1 : 0;
      const bReady = b.status === 'ready' ? 1 : 0;
      if (entries.length > MAX_PUBLISH_HISTORY && aReady !== bReady) {
        return bReady - aReady;
      }
      return (b.publishedAt || 0) - (a.publishedAt || 0);
    })
    .slice(0, MAX_PUBLISH_HISTORY)
    .sort((a, b) => (b.publishedAt || 0) - (a.publishedAt || 0));

  try {
    atomicWriteJson(getPublishHistoryPath(), {
      version: 1,
      updatedAt: Date.now(),
      entries: retained,
    });
  } catch (err) {
    console.warn('[historyService] Falha ao salvar publish-history.json:', err);
  }
  return retained;
}

function pickPreferredPublishEntry(
  existing: StoredPublishEntry,
  incoming: StoredPublishEntry
): StoredPublishEntry {
  const existingPublished =
    existing.status === 'published' ||
    (Array.isArray(existing.platforms) && existing.platforms.length > 0);
  const incomingPublished =
    incoming.status === 'published' ||
    (Array.isArray(incoming.platforms) && incoming.platforms.length > 0);

  if (incomingPublished && !existingPublished) return incoming;
  if (existingPublished && !incomingPublished) return existing;
  return (incoming.publishedAt || 0) >= (existing.publishedAt || 0) ? incoming : existing;
}

function removeVideoFileForId(safeId: string): void {
  const videosDir = getVideosDir();
  for (const ext of ['mp4', 'webm'] as const) {
    const filePath = path.join(videosDir, `${safeId}.${ext}`);
    try {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    } catch {
      // ignore
    }
  }
}

function findVideoFileForId(safeId: string): { filePath: string; mimeType: string } | null {
  const videosDir = getVideosDir();
  for (const ext of ['mp4', 'webm'] as const) {
    const filePath = path.join(videosDir, `${safeId}.${ext}`);
    if (fs.existsSync(filePath)) {
      return {
        filePath,
        mimeType: ext === 'webm' ? 'video/webm' : 'video/mp4',
      };
    }
  }
  return null;
}

function pruneStoredVideos(entries: StoredPublishEntry[]): void {
  try {
    const videosDir = getVideosDir();
    const files = fs.readdirSync(videosDir);
    if (files.length <= MAX_STORED_VIDEOS) return;

    const statusById = new Map(entries.map((e) => [e.id, e.status ?? 'published']));
    const stats = files
      .map((name) => {
        const fullPath = path.join(videosDir, name);
        const id = name.replace(/\.(mp4|webm)$/i, '');
        const st = fs.statSync(fullPath);
        return {
          name,
          fullPath,
          isReady: statusById.get(id) === 'ready' ? 1 : 0,
          mtimeMs: st.mtimeMs,
        };
      })
      .sort((a, b) => {
        if (a.isReady !== b.isReady) return b.isReady - a.isReady;
        return b.mtimeMs - a.mtimeMs;
      });

    for (const stale of stats.slice(MAX_STORED_VIDEOS)) {
      try {
        fs.unlinkSync(stale.fullPath);
      } catch {
        // ignore
      }
    }
  } catch {
    // ignore
  }
}

function loadArchiveEntries(): StoredArchiveEntry[] {
  const filePath = getArchivePath();
  try {
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as { entries?: StoredArchiveEntry[] } | StoredArchiveEntry[];
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.entries)
        ? parsed.entries
        : [];
    return list
      .filter(
        (item) =>
          item && typeof item.id === 'string' && item.concept && typeof item.concept === 'object'
      )
      .slice(0, MAX_ARCHIVE_CONCEPTS);
  } catch (err) {
    console.warn('[historyService] Falha ao ler concepts-archive.json:', err);
    return [];
  }
}

function saveArchiveEntries(entries: StoredArchiveEntry[]): StoredArchiveEntry[] {
  const deduped: StoredArchiveEntry[] = [];
  const seen = new Set<string>();
  for (const item of entries) {
    if (!item || typeof item.id !== 'string' || !item.id.trim() || !item.concept) continue;
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    deduped.push(item);
    if (deduped.length >= MAX_ARCHIVE_CONCEPTS) break;
  }

  try {
    atomicWriteJson(getArchivePath(), {
      version: 1,
      updatedAt: Date.now(),
      entries: deduped,
    });
  } catch (err) {
    console.warn('[historyService] Falha ao salvar concepts-archive.json:', err);
  }
  return deduped;
}

export function registerHistoryRoutes(app: Express): void {
  const largeJson = express.json({ limit: '50mb' });

  // ==================== PUBLISH HISTORY & READY QUEUE ====================
  app.get('/api/history/publish', (_req, res) => {
    const entries = loadPublishEntries();
    res.json({ ok: true, entries });
  });

  app.post('/api/history/publish', largeJson, (req, res) => {
    const entry = req.body?.entry as StoredPublishEntry | undefined;
    const safeId = sanitizeId(entry?.id);
    if (!entry || !safeId) {
      res.status(400).json({ error: 'Registro de histórico inválido.' });
      return;
    }

    const current = loadPublishEntries();
    const byId = new Map(current.map((item) => [item.id, item]));
    byId.set(safeId, { ...entry, id: safeId });
    const saved = savePublishEntries(Array.from(byId.values()));
    res.json({ ok: true, entries: saved });
  });

  app.post('/api/history/publish/sync', largeJson, (req, res) => {
    const incoming = Array.isArray(req.body?.entries)
      ? (req.body.entries as StoredPublishEntry[])
      : [];

    const current = loadPublishEntries();
    const byId = new Map(current.map((item) => [item.id, item]));

    for (const item of incoming) {
      const safeId = sanitizeId(item?.id);
      if (!safeId) continue;
      const normalized = { ...item, id: safeId };
      const existing = byId.get(safeId);
      byId.set(safeId, existing ? pickPreferredPublishEntry(existing, normalized) : normalized);
    }

    const saved = savePublishEntries(Array.from(byId.values()));
    res.json({ ok: true, entries: saved });
  });

  app.delete('/api/history/publish/:id', (req, res) => {
    const safeId = sanitizeId(req.params.id);
    if (!safeId) {
      res.status(400).json({ error: 'ID inválido.' });
      return;
    }

    const current = loadPublishEntries();
    const filtered = current.filter((item) => item.id !== safeId);
    const saved = savePublishEntries(filtered);
    removeVideoFileForId(safeId);
    res.json({ ok: true, entries: saved });
  });

  app.put(
    '/api/history/publish/:id/video',
    express.raw({ type: ['video/*', 'application/octet-stream'], limit: '160mb' }),
    (req, res) => {
      const safeId = sanitizeId(req.params.id);
      if (!safeId) {
        res.status(400).json({ error: 'ID inválido.' });
        return;
      }
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'Arquivo de vídeo vazio.' });
        return;
      }

      const contentType = String(req.headers['content-type'] || '').toLowerCase();
      const ext = sanitizeVideoExt(
        req.query.ext === 'webm' || contentType.includes('webm') ? 'webm' : 'mp4'
      );

      try {
        removeVideoFileForId(safeId);
        const targetPath = path.join(getVideosDir(), `${safeId}.${ext}`);
        const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
        fs.writeFileSync(tmpPath, req.body, { mode: 0o600 });
        fs.renameSync(tmpPath, targetPath);

        pruneStoredVideos(loadPublishEntries());
        res.json({ ok: true, id: safeId, ext, sizeBytes: req.body.length });
      } catch (err) {
        console.warn('[historyService] Falha ao gravar vídeo persistente:', err);
        res.status(500).json({ error: 'Não foi possível salvar o vídeo no servidor.' });
      }
    }
  );

  app.get('/api/history/publish/:id/video', (req, res) => {
    const safeId = sanitizeId(req.params.id);
    if (!safeId) {
      res.status(400).end();
      return;
    }

    const found = findVideoFileForId(safeId);
    if (!found) {
      res.status(404).end();
      return;
    }

    res.setHeader('Content-Type', found.mimeType);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    const stream = fs.createReadStream(found.filePath);
    stream.on('error', () => {
      if (!res.headersSent) res.status(500).end();
    });
    stream.pipe(res);
  });

  // ==================== SAVED CONCEPTS ARCHIVE (ACERVO) ====================
  app.get('/api/history/archive', (_req, res) => {
    res.json({ ok: true, entries: loadArchiveEntries() });
  });

  app.post('/api/history/archive/sync', largeJson, (req, res) => {
    const incoming = Array.isArray(req.body?.entries)
      ? (req.body.entries as StoredArchiveEntry[])
      : [];
    const current = loadArchiveEntries();

    const byId = new Map<string, StoredArchiveEntry>();
    for (const item of current) {
      if (item?.id) byId.set(item.id, item);
    }
    for (const item of incoming) {
      if (item?.id && !byId.has(item.id)) {
        byId.set(item.id, item);
      }
    }

    const saved = saveArchiveEntries(Array.from(byId.values()));
    res.json({ ok: true, entries: saved });
  });

  app.put('/api/history/archive', largeJson, (req, res) => {
    const entries = Array.isArray(req.body?.entries)
      ? (req.body.entries as StoredArchiveEntry[])
      : [];
    const saved = saveArchiveEntries(entries);
    res.json({ ok: true, entries: saved });
  });
}
