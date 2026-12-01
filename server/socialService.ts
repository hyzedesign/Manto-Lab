import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import type { Express, Request, Response } from 'express';
import multer from 'multer';
import {
  computeVideoSha256,
  isVideoHashFinalized,
  normalizeVideoForSocial,
} from './videoNormalizer';

const SESSION_COOKIE_NAME = 'manto_social_sid';
const VAULT_BACKUP_COOKIE_NAME = 'manto_social_vault';
const SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90 dias
const SESSION_TTL_SEC = 90 * 24 * 60 * 60;
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000; // 10 minutos
const META_GRAPH_VERSION = 'v21.0';

export type SocialPlatform = 'youtube' | 'facebook' | 'instagram';

interface YouTubeConnection {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  channelId: string;
  channelTitle: string;
  channelAvatar?: string;
  connectedAt: number;
}

interface MetaPageInfo {
  pageId: string;
  pageName: string;
  pageAccessToken: string;
  pageAvatar?: string;
  instagramId?: string;
  instagramUsername?: string;
  instagramAvatar?: string;
}

interface MetaConnection {
  userAccessToken: string;
  userTokenExpiresAt: number;
  pages: MetaPageInfo[];
  selectedPageId: string;
  connectedAt: number;
}

interface SessionRecord {
  id: string;
  createdAt: number;
  expiresAt: number;
  youtube?: YouTubeConnection;
  meta?: MetaConnection;
}

interface VaultData {
  version: 1;
  sessions: Record<string, SessionRecord>;
}

interface PendingOAuthState {
  sessionId: string;
  provider: 'youtube' | 'meta';
  redirectUri: string;
  createdAt: number;
}

// Ephemeral fallback key only when zero server-side secrets exist
const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32);

function getStableEnvSeed(): string | null {
  const explicit =
    process.env.TOKEN_ENCRYPTION_KEY?.trim() || process.env.SESSION_SECRET?.trim();
  if (explicit && explicit.length >= 16) {
    return explicit;
  }
  // Derive a deterministic server key from configured OAuth/API secrets so sessions
  // survive restarts & Hostinger Git redeploys even if SESSION_SECRET wasn't filled in yet.
  const parts = [
    process.env.META_APP_SECRET?.trim(),
    process.env.YOUTUBE_CLIENT_SECRET?.trim(),
    process.env.GEMINI_API_KEY?.trim(),
  ].filter((v): v is string => Boolean(v && v.length >= 12));
  if (parts.length > 0) {
    return parts.join('|');
  }
  return null;
}

function isPersistentKeyConfigured(): boolean {
  return Boolean(getStableEnvSeed());
}

function getEncryptionKey(): Buffer {
  const raw = process.env.TOKEN_ENCRYPTION_KEY?.trim() || getStableEnvSeed();
  if (raw && raw.length >= 12) {
    return crypto.createHash('sha256').update(`manto-lab-enc:${raw}`).digest();
  }
  return EPHEMERAL_FALLBACK_KEY;
}

function getSigningKey(): Buffer {
  const raw = process.env.SESSION_SECRET?.trim() || getStableEnvSeed();
  if (raw && raw.length >= 12) {
    return crypto.createHash('sha256').update(`manto-lab-sig:${raw}`).digest();
  }
  return EPHEMERAL_FALLBACK_KEY;
}

let cachedVaultPath: string | null = null;

function getVaultFilePath(): string {
  if (cachedVaultPath) return cachedVaultPath;

  const explicitDir = process.env.DATA_DIR?.trim();
  const candidates = [
    ...(explicitDir ? [path.resolve(explicitDir)] : []),
    // Persist OUTSIDE the Git deploy folder so Hostinger updates never wipe saved sessions
    path.join(os.homedir(), '.manto-lab-vault'),
    path.join(os.tmpdir(), 'manto-lab-vault'),
    path.join(process.cwd(), '.data'),
  ];

  for (const dir of candidates) {
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
      }
      fs.accessSync(dir, fs.constants.W_OK | fs.constants.R_OK);
      cachedVaultPath = path.join(dir, 'social-vault.enc.json');
      return cachedVaultPath;
    } catch {
      // Try next writable directory
    }
  }

  cachedVaultPath = path.join(process.cwd(), '.data', 'social-vault.enc.json');
  return cachedVaultPath;
}

function encryptVaultPayload(data: VaultData): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const plaintext = Buffer.from(JSON.stringify(data), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return JSON.stringify({
    v: 1,
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ct: encrypted.toString('base64'),
  });
}

function decryptVaultPayload(raw: string): VaultData | null {
  try {
    const parsed = JSON.parse(raw) as { v?: number; iv?: string; tag?: string; ct?: string };
    if (parsed.v !== 1 || !parsed.iv || !parsed.tag || !parsed.ct) return null;
    const iv = Buffer.from(parsed.iv, 'base64');
    const tag = Buffer.from(parsed.tag, 'base64');
    const ct = Buffer.from(parsed.ct, 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getEncryptionKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ct), decipher.final()]).toString('utf8');
    const data = JSON.parse(decrypted) as VaultData;
    if (data && data.version === 1 && typeof data.sessions === 'object') {
      return data;
    }
    return null;
  } catch {
    return null;
  }
}

let memoryVault: VaultData = { version: 1, sessions: {} };

function loadVaultFromDisk(): void {
  const legacyPath = path.join(process.cwd(), '.data', 'social-vault.enc.json');
  const primaryPath = getVaultFilePath();
  const pathsToCheck = primaryPath === legacyPath ? [primaryPath] : [primaryPath, legacyPath];

  for (const filePath of pathsToCheck) {
    try {
      if (!fs.existsSync(filePath)) continue;
      const raw = fs.readFileSync(filePath, 'utf8');
      const decoded = decryptVaultPayload(raw);
      if (decoded) {
        const now = Date.now();
        const activeSessions: Record<string, SessionRecord> = {};
        for (const [sid, rec] of Object.entries(decoded.sessions)) {
          if (rec && rec.expiresAt > now) {
            activeSessions[sid] = rec;
          }
        }
        memoryVault = { version: 1, sessions: activeSessions };
        if (filePath !== primaryPath) {
          persistVaultToDisk();
        }
        return;
      }
    } catch {
      // Try next path or start cleanly
    }
  }
}

function persistVaultToDisk(): void {
  try {
    const filePath = getVaultFilePath();
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    }
    const payload = encryptVaultPayload(memoryVault);
    const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, payload, { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    console.warn('[socialService] Could not persist encrypted vault to disk:', err);
  }
}

function signSessionId(sessionId: string): string {
  const sig = crypto
    .createHmac('sha256', getSigningKey())
    .update(sessionId)
    .digest('base64url');
  return `${sessionId}.${sig}`;
}

function verifySignedSessionCookie(cookieValue: string | undefined): string | null {
  if (!cookieValue) return null;
  const dot = cookieValue.indexOf('.');
  if (dot <= 0) return null;
  const sessionId = cookieValue.slice(0, dot);
  const sig = cookieValue.slice(dot + 1);
  if (!/^[a-f0-9]{32,64}$/i.test(sessionId)) return null;
  const expected = crypto
    .createHmac('sha256', getSigningKey())
    .update(sessionId)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  return sessionId;
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isHttpsRequest(req: Request): boolean {
  const appUrl = process.env.APP_URL?.trim() || '';
  if (appUrl.startsWith('https://')) return true;
  if (req.secure) return true;
  const xfProto = req.headers['x-forwarded-proto'];
  if (typeof xfProto === 'string' && xfProto.split(',')[0].trim() === 'https') return true;
  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin.startsWith('https://')) return true;
  return false;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 45_000
): Promise<globalThis.Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function serializeSessionBackup(session: SessionRecord): string | null {
  if (!session.youtube && !session.meta) return null;

  const selectedPage = session.meta
    ? session.meta.pages.find((p) => p.pageId === session.meta!.selectedPageId) ||
      session.meta.pages[0]
    : undefined;

  // Build compact representation prioritizing the active YouTube & Meta page so it always fits in an HttpOnly cookie (<3.6KB)
  const buildToken = (pagesToKeep: MetaPageInfo[]): string | null => {
    const compact: SessionRecord = {
      id: session.id,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
      ...(session.youtube ? { youtube: session.youtube } : {}),
      ...(session.meta
        ? {
            meta: {
              ...session.meta,
              pages: pagesToKeep,
            },
          }
        : {}),
    };
    const compressed = zlib.deflateRawSync(Buffer.from(JSON.stringify(compact), 'utf8'));
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
    const ct = Buffer.concat([cipher.update(compressed), cipher.final()]);
    const tag = cipher.getAuthTag();
    const packed = Buffer.concat([Buffer.from([1]), iv, tag, ct]).toString('base64url');
    return packed.length <= 3600 ? packed : null;
  };

  if (!session.meta) {
    return buildToken([]);
  }
  const allPages = session.meta.pages;
  const full = buildToken(allPages);
  if (full) return full;
  if (selectedPage) {
    return buildToken([selectedPage]);
  }
  return null;
}

function decryptSessionBackup(rawCookie: string | undefined): SessionRecord | null {
  if (!rawCookie || rawCookie.length < 40) return null;
  try {
    const buf = Buffer.from(rawCookie, 'base64url');
    if (buf.length < 30 || buf[0] !== 1) return null;
    const iv = buf.subarray(1, 13);
    const tag = buf.subarray(13, 29);
    const ct = buf.subarray(29);
    const decipher = crypto.createDecipheriv('aes-256-gcm', getEncryptionKey(), iv);
    decipher.setAuthTag(tag);
    const inflated = zlib.inflateRawSync(Buffer.concat([decipher.update(ct), decipher.final()]));
    const parsed = JSON.parse(inflated.toString('utf8')) as SessionRecord;
    if (!parsed || typeof parsed.id !== 'string' || typeof parsed.expiresAt !== 'number') {
      return null;
    }
    if (parsed.expiresAt <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function emitSessionCookie(
  req: Request,
  res: Response,
  sessionId: string,
  session?: SessionRecord
): void {
  const signed = signSessionId(sessionId);
  const secure = isHttpsRequest(req);
  const commonFlags = [
    'Path=/',
    'HttpOnly',
    ...(secure ? ['Secure', 'SameSite=None', 'Partitioned'] : ['SameSite=Lax']),
  ];
  res.append(
    'Set-Cookie',
    [`${SESSION_COOKIE_NAME}=${encodeURIComponent(signed)}`, `Max-Age=${SESSION_TTL_SEC}`, ...commonFlags].join(
      '; '
    )
  );

  // Also emit/update the encrypted HttpOnly 90-day vault backup cookie so Hostinger
  // Git redeploys or filesystem resets NEVER disconnect connected social accounts!
  if (session) {
    const packed = serializeSessionBackup(session);
    if (packed) {
      res.append(
        'Set-Cookie',
        [`${VAULT_BACKUP_COOKIE_NAME}=${packed}`, `Max-Age=${SESSION_TTL_SEC}`, ...commonFlags].join(
          '; '
        )
      );
    } else {
      res.append(
        'Set-Cookie',
        [`${VAULT_BACKUP_COOKIE_NAME}=`, 'Max-Age=0', ...commonFlags].join('; ')
      );
    }
  }
}

function getOrCreateSession(req: Request, res: Response, createIfMissing = true): SessionRecord | null {
  const cookies = parseCookies(req);
  const existingId = verifySignedSessionCookie(cookies[SESSION_COOKIE_NAME]);
  const now = Date.now();

  if (existingId && memoryVault.sessions[existingId]) {
    const rec = memoryVault.sessions[existingId];
    if (rec.expiresAt > now) {
      // Sliding 90-day renewal so active users stay logged in seamlessly
      if (rec.expiresAt - now < SESSION_TTL_MS - 24 * 60 * 60 * 1000) {
        rec.expiresAt = now + SESSION_TTL_MS;
        persistVaultToDisk();
      }
      emitSessionCookie(req, res, rec.id, rec);
      return rec;
    }
    delete memoryVault.sessions[existingId];
    persistVaultToDisk();
  }

  // Seamless self-healing restore from encrypted HttpOnly 90-day backup cookie if disk vault
  // was wiped during an app update / Hostinger Git redeploy!
  const restored = decryptSessionBackup(cookies[VAULT_BACKUP_COOKIE_NAME]);
  if (restored && (restored.youtube || restored.meta)) {
    const restoredId = existingId || restored.id || crypto.randomBytes(24).toString('hex');
    const revived: SessionRecord = {
      ...restored,
      id: restoredId,
      expiresAt: now + SESSION_TTL_MS,
    };
    memoryVault.sessions[restoredId] = revived;
    persistVaultToDisk();
    emitSessionCookie(req, res, restoredId, revived);
    return revived;
  }

  if (!createIfMissing) return null;

  const newId = existingId || crypto.randomBytes(24).toString('hex');
  const created: SessionRecord = {
    id: newId,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  };
  memoryVault.sessions[newId] = created;
  persistVaultToDisk();
  emitSessionCookie(req, res, newId);
  return created;
}

function verifyMutationCsrf(req: Request): boolean {
  const customHeader = req.headers['x-requested-with'];
  if (customHeader === 'MantoLab') {
    const origin = req.headers.origin;
    if (!origin) return true;
    try {
      const originHost = new URL(origin).host;
      const expectedHost =
        (typeof req.headers['x-forwarded-host'] === 'string'
          ? req.headers['x-forwarded-host'].split(',')[0].trim()
          : undefined) || req.headers.host;
      if (expectedHost && originHost === expectedHost) return true;
      const appUrl = process.env.APP_URL?.trim();
      if (appUrl && new URL(appUrl).host === originHost) return true;
    } catch {
      return false;
    }
  }
  return false;
}

function getAppBaseUrl(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  const proto = isHttpsRequest(req) ? 'https' : 'http';
  const host =
    (typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0].trim()
      : undefined) ||
    req.headers.host ||
    `localhost:${process.env.PORT || 3000}`;
  return `${proto}://${host}`.replace(/\/+$/, '');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderPopupResultHtml(
  ok: boolean,
  provider: 'youtube' | 'meta',
  message: string
): string {
  const payload = JSON.stringify({
    type: ok ? 'OAUTH_AUTH_SUCCESS' : 'OAUTH_AUTH_ERROR',
    provider,
    message,
  }).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>Manto Lab — Conexão Social</title>
    <style>
      body { font-family: system-ui, sans-serif; background: #F8F8F6; color: #111113; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; }
      .card { background: #fff; border: 1px solid #E4E4E0; border-radius: 16px; padding: 24px 28px; max-width: 420px; text-align: center; }
      h1 { font-size: 18px; margin: 0 0 8px; }
      p { font-size: 13px; color: #52525B; margin: 0; line-height: 1.5; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>${ok ? 'Conta conectada por 90 dias' : 'Não foi possível conectar'}</h1>
      <p>${escapeHtml(message)}</p>
    </div>
    <script>
      (function () {
        var msg = ${payload};
        if (window.opener) {
          window.opener.postMessage(msg, '*');
          setTimeout(function () { window.close(); }, ${ok ? 900 : 2800});
        } else {
          setTimeout(function () { window.location.href = '/'; }, ${ok ? 1200 : 3200});
        }
      })();
    </script>
  </body>
</html>`;
}

const pendingStates = new Map<string, PendingOAuthState>();

function createOAuthState(
  sessionId: string,
  provider: 'youtube' | 'meta',
  redirectUri: string
): string {
  const now = Date.now();
  for (const [k, v] of pendingStates.entries()) {
    if (now - v.createdAt > OAUTH_STATE_TTL_MS) {
      pendingStates.delete(k);
    }
  }
  const state = crypto.randomBytes(24).toString('hex');
  pendingStates.set(state, { sessionId, provider, redirectUri, createdAt: now });
  return state;
}

function consumeOAuthState(
  state: string | undefined,
  provider: 'youtube' | 'meta'
): PendingOAuthState | null {
  if (!state) return null;
  const entry = pendingStates.get(state);
  if (!entry) return null;
  pendingStates.delete(state);
  if (entry.provider !== provider) return null;
  if (Date.now() - entry.createdAt > OAUTH_STATE_TTL_MS) return null;
  return entry;
}

async function getValidYouTubeAccessToken(session: SessionRecord): Promise<string> {
  const yt = session.youtube;
  if (!yt) {
    throw new Error('YouTube não está conectado.');
  }
  if (yt.accessToken && yt.expiresAt > Date.now() + 5 * 60 * 1000) {
    return yt.accessToken;
  }
  const clientId = process.env.YOUTUBE_CLIENT_ID?.trim();
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret || !yt.refreshToken) {
    throw new Error('Token do YouTube expirou e não há refresh_token disponível. Reconecte a conta.');
  }

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: yt.refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const data = (await res.json()) as {
    access_token?: string;
    expires_in?: number;
    error_description?: string;
    error?: string;
  };
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || 'Falha ao renovar acesso do YouTube.');
  }

  yt.accessToken = data.access_token;
  yt.expiresAt = Date.now() + (data.expires_in ?? 3600) * 1000;
  persistVaultToDisk();
  return yt.accessToken;
}

async function maybeRefreshMetaLongLivedToken(session: SessionRecord): Promise<void> {
  const meta = session.meta;
  if (!meta) return;
  const fifteenDaysMs = 15 * 24 * 60 * 60 * 1000;
  if (meta.userTokenExpiresAt - Date.now() > fifteenDaysMs) return;

  const appId = process.env.META_APP_ID?.trim();
  const appSecret = process.env.META_APP_SECRET?.trim();
  if (!appId || !appSecret || !meta.userAccessToken) return;

  try {
    const params = new URLSearchParams({
      grant_type: 'fb_exchange_token',
      client_id: appId,
      client_secret: appSecret,
      fb_exchange_token: meta.userAccessToken,
    });
    const res = await fetch(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/oauth/access_token?${params}`
    );
    const data = (await res.json()) as { access_token?: string; expires_in?: number };
    if (res.ok && data.access_token) {
      meta.userAccessToken = data.access_token;
      meta.userTokenExpiresAt = Date.now() + (data.expires_in ?? 60 * 24 * 3600) * 1000;
      persistVaultToDisk();
    }
  } catch {
    // Keep existing permanent Page tokens intact even if user token refresh fails temporarily
  }
}

interface TempMediaEntry {
  buffer: Buffer;
  mimeType: string;
  ext: 'jpg' | 'mp4';
  expiresAt: number;
}

const tempMediaStore = new Map<string, TempMediaEntry>();
const TEMP_MEDIA_TTL_MS = 20 * 60 * 1000; // 20 minutes
const MAX_TEMP_MEDIA_BYTES = 200 * 1024 * 1024; // 200 MB cap across cached covers/videos

function pruneTempMediaStore(incomingBytes = 0): void {
  const now = Date.now();
  let totalBytes = 0;
  for (const [k, v] of tempMediaStore.entries()) {
    if (v.expiresAt <= now) {
      tempMediaStore.delete(k);
    } else {
      totalBytes += v.buffer.length;
    }
  }
  while (
    tempMediaStore.size >= 16 ||
    (tempMediaStore.size > 0 && totalBytes + incomingBytes > MAX_TEMP_MEDIA_BYTES)
  ) {
    const firstKey = tempMediaStore.keys().next().value;
    if (!firstKey) break;
    const removed = tempMediaStore.get(firstKey);
    if (removed) {
      totalBytes -= removed.buffer.length;
    }
    tempMediaStore.delete(firstKey);
  }
}

function storeTempMedia(
  buffer: Buffer,
  mimeType: string,
  ext: 'jpg' | 'mp4',
  baseUrl: string
): string | null {
  // Meta Graph API requires a publicly reachable HTTPS URL (never localhost/private IP)
  if (!/^https:\/\//i.test(baseUrl) || /localhost|127\.0\.0\.1/i.test(baseUrl)) {
    return null;
  }
  pruneTempMediaStore(buffer.length);
  const token = crypto.randomBytes(24).toString('hex');
  tempMediaStore.set(token, {
    buffer,
    mimeType: mimeType || (ext === 'mp4' ? 'video/mp4' : 'image/jpeg'),
    ext,
    expiresAt: Date.now() + TEMP_MEDIA_TTL_MS,
  });
  return `${baseUrl}/api/social/temp-media/${token}.${ext}`;
}

interface PublishTaskResult {
  status: 'pending' | 'running' | 'done' | 'error';
  ok: boolean;
  id?: string;
  url?: string;
  error?: string;
  coverApplied?: boolean;
  note?: string;
  stage?: string;
}

interface PublishJob {
  id: string;
  sessionId: string;
  videoHash: string;
  status: 'running' | 'completed';
  createdAt: number;
  updatedAt: number;
  results: Record<string, PublishTaskResult>;
}

const publishJobs = new Map<string, PublishJob>();
const recentPlatformPublishes = new Map<
  string,
  { result: PublishTaskResult; expiresAt: number }
>();
const PUBLISH_JOB_TTL_MS = 30 * 60 * 1000; // 30 minutes

function prunePublishStores(): void {
  const now = Date.now();
  for (const [id, job] of publishJobs.entries()) {
    if (now - job.updatedAt > PUBLISH_JOB_TTL_MS && job.status === 'completed') {
      publishJobs.delete(id);
    }
  }
  while (publishJobs.size > 50) {
    const firstKey = publishJobs.keys().next().value;
    if (!firstKey) break;
    publishJobs.delete(firstKey);
  }
  for (const [key, entry] of recentPlatformPublishes.entries()) {
    if (entry.expiresAt <= now) {
      recentPlatformPublishes.delete(key);
    }
  }
  while (recentPlatformPublishes.size > 200) {
    const firstKey = recentPlatformPublishes.keys().next().value;
    if (!firstKey) break;
    recentPlatformPublishes.delete(firstKey);
  }
}

async function publishToYouTube(
  session: SessionRecord,
  videoBuffer: Buffer,
  mimeType: string,
  title: string,
  description: string,
  privacyStatus: 'public' | 'unlisted' | 'private',
  coverBuffer?: Buffer,
  coverMimeType?: string,
  onStage?: (stage: string) => void
): Promise<{ id: string; url: string; coverApplied: boolean; coverNote?: string }> {
  onStage?.('Autenticando canal YouTube...');
  const accessToken = await getValidYouTubeAccessToken(session);
  const safeTitle = title.trim().slice(0, 100) || 'Manto Lab — Conceito 2D';
  const safeVideoMime = (mimeType || '').toLowerCase().includes('webm')
    ? 'video/webm'
    : 'video/mp4';
  const finalDescription = description.includes('#Shorts')
    ? description.slice(0, 4900)
    : `${description.trim()}\n\n#Shorts`.slice(0, 4900);

  const metadata = {
    snippet: {
      title: safeTitle,
      description: finalDescription,
      categoryId: '17', // Sports
      defaultLanguage: 'pt-BR',
    },
    status: {
      privacyStatus,
      selfDeclaredMadeForKids: false,
    },
  };

  // Step 1: Initiate YouTube Resumable Upload
  onStage?.('Iniciando envio ao YouTube...');
  const initRes = await fetchWithTimeout(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Length': String(videoBuffer.length),
        'X-Upload-Content-Type': safeVideoMime,
      },
      body: JSON.stringify(metadata),
    },
    30_000
  );

  if (!initRes.ok) {
    const errText = await initRes.text();
    throw new Error(`YouTube recusou o início do envio (${initRes.status}): ${errText.slice(0, 200)}`);
  }

  const uploadUrl = initRes.headers.get('location');
  if (!uploadUrl) {
    throw new Error('YouTube não retornou URL de upload resumível.');
  }

  // Step 2: Upload video bytes
  onStage?.('Enviando vídeo ao YouTube...');
  const uploadRes = await fetchWithTimeout(
    uploadUrl,
    {
      method: 'PUT',
      headers: {
        'Content-Length': String(videoBuffer.length),
        'Content-Type': safeVideoMime,
      },
      body: new Uint8Array(videoBuffer),
    },
    120_000
  );

  const result = (await uploadRes.json().catch(() => ({}))) as {
    id?: string;
    error?: { message?: string };
  };
  if (!uploadRes.ok || !result.id) {
    throw new Error(result.error?.message || `Falha no envio do vídeo ao YouTube (${uploadRes.status}).`);
  }

  // Step 3: Apply custom cover thumbnail via YouTube thumbnails.set API
  let coverApplied = false;
  let coverNote: string | undefined;
  if (coverBuffer && coverBuffer.length > 500) {
    onStage?.('Aplicando capa no YouTube...');
    try {
      const thumbRes = await fetchWithTimeout(
        `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(result.id)}&uploadType=media`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': coverMimeType || 'image/jpeg',
            'Content-Length': String(coverBuffer.length),
          },
          body: new Uint8Array(coverBuffer),
        },
        30_000
      );
      if (thumbRes.ok) {
        coverApplied = true;
      } else {
        const thumbErr = (await thumbRes.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        coverNote =
          thumbErr.error?.message ||
          'Capa aplicada no 1º quadro do vídeo (miniatura customizada exige canal verificado no YouTube).';
      }
    } catch {
      coverNote = 'Capa aplicada no 1º quadro do vídeo.';
    }
  }

  // Step 4: Verify YouTube actually accepted and processed the file (prevents false success on corrupt files)
  onStage?.('YouTube validando arquivo...');
  for (let attempt = 0; attempt < 10; attempt++) {
    await new Promise((r) => setTimeout(r, 3000));
    try {
      const checkRes = await fetchWithTimeout(
        `https://www.googleapis.com/youtube/v3/videos?part=status,processingDetails&id=${encodeURIComponent(result.id)}`,
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        },
        15_000
      );
      const checkData = (await checkRes.json().catch(() => ({}))) as {
        items?: Array<{
          status?: {
            uploadStatus?: string;
            failureReason?: string;
            rejectionReason?: string;
          };
          processingDetails?: {
            processingStatus?: string;
            processingFailureReason?: string;
          };
        }>;
      };
      const item = checkData.items?.[0];
      const uploadStatus = item?.status?.uploadStatus;
      const procStatus = item?.processingDetails?.processingStatus;
      if (uploadStatus === 'failed' || uploadStatus === 'rejected' || procStatus === 'failed') {
        const reason =
          item?.status?.failureReason ||
          item?.status?.rejectionReason ||
          item?.processingDetails?.processingFailureReason ||
          'não é possível processar o arquivo';
        throw new Error(`YouTube recusou o arquivo após envio (${reason}).`);
      }
      if (uploadStatus === 'processed' || procStatus === 'succeeded') {
        break;
      }
    } catch (checkErr) {
      if (checkErr instanceof Error && checkErr.message.startsWith('YouTube recusou')) {
        throw checkErr;
      }
      // Transient check network error; video is already uploaded
    }
  }

  return {
    id: result.id,
    url: `https://youtube.com/shorts/${result.id}`,
    coverApplied,
    coverNote,
  };
}

function getSelectedMetaPage(session: SessionRecord): MetaPageInfo {
  const meta = session.meta;
  if (!meta || meta.pages.length === 0) {
    throw new Error('Nenhuma Página do Facebook conectada.');
  }
  const found = meta.pages.find((p) => p.pageId === meta.selectedPageId);
  return found || meta.pages[0];
}

async function publishToFacebookPage(
  session: SessionRecord,
  videoBuffer: Buffer,
  mimeType: string,
  title: string,
  caption: string,
  coverBuffer?: Buffer,
  coverMimeType?: string,
  videoPublicUrl?: string | null,
  onStage?: (stage: string) => void
): Promise<{ id: string; url: string; coverApplied: boolean }> {
  onStage?.('Conectando à Página do Facebook...');
  await maybeRefreshMetaLongLivedToken(session);
  const page = getSelectedMetaPage(session);
  const isWebm = (mimeType || '').toLowerCase().includes('webm');
  const ext = isWebm ? 'webm' : 'mp4';
  const safeVideoMime = isWebm ? 'video/webm' : 'video/mp4';
  const safeTitle = title.trim().slice(0, 120);
  const safeCaption = caption.trim().slice(0, 2200);
  const endpoint = `https://graph-video.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(page.pageId)}/videos`;

  // Step 1: Upload video WITHOUT legacy deprecated `thumb` field and with explicit published=true
  onStage?.('Enviando vídeo ao Facebook...');
  const form = new FormData();
  form.append('access_token', page.pageAccessToken);
  form.append('published', 'true');
  form.append('title', safeTitle);
  form.append('description', safeCaption);
  form.append(
    'source',
    new Blob([new Uint8Array(videoBuffer)], { type: safeVideoMime }),
    `manto-lab-9x16.${ext}`
  );

  let videoId: string | undefined;
  let lastErrorMsg = '';

  try {
    const res = await fetchWithTimeout(
      endpoint,
      {
        method: 'POST',
        body: form,
      },
      120_000
    );
    const data = (await res.json().catch(() => ({}))) as {
      id?: string;
      error?: { message?: string };
    };
    if (res.ok && data.id) {
      videoId = data.id;
    } else {
      lastErrorMsg = data.error?.message || `Facebook recusou a publicação (${res.status}).`;
    }
  } catch (err) {
    lastErrorMsg = err instanceof Error ? err.message : 'Tempo esgotado no envio ao Facebook.';
  }

  // Fallback: if multipart upload failed and we have a public HTTPS MP4 URL, let Facebook pull via file_url
  if (!videoId && videoPublicUrl) {
    onStage?.('Reenviando vídeo ao Facebook via link seguro...');
    const urlRes = await fetchWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          access_token: page.pageAccessToken,
          published: true,
          title: safeTitle,
          description: safeCaption,
          file_url: videoPublicUrl,
        }),
      },
      45_000
    );
    const urlData = (await urlRes.json().catch(() => ({}))) as {
      id?: string;
      error?: { message?: string };
    };
    if (urlRes.ok && urlData.id) {
      videoId = urlData.id;
    } else if (urlData.error?.message) {
      lastErrorMsg = urlData.error.message;
    }
  }

  if (!videoId) {
    throw new Error(lastErrorMsg || 'Facebook recusou a publicação do vídeo.');
  }

  // Step 2: Poll Facebook video status so we NEVER claim success if Facebook fails transcoding!
  let finalPermalink = `https://www.facebook.com/${page.pageId}/videos/${videoId}`;
  let fbReady = false;
  for (let attempt = 0; attempt < 25; attempt++) {
    onStage?.(`Facebook processando vídeo (${(attempt + 1) * 3}s)...`);
    await new Promise((r) => setTimeout(r, 3000));
    try {
      const statusRes = await fetchWithTimeout(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(videoId)}?fields=status,permalink_url,published&access_token=${encodeURIComponent(page.pageAccessToken)}`,
        {},
        20_000
      );
      const statusData = (await statusRes.json().catch(() => ({}))) as {
        permalink_url?: string;
        published?: boolean;
        status?: {
          video_status?: string;
          processing_phase?: { status?: string; errors?: Array<{ message?: string }> };
          uploading_phase?: { status?: string; errors?: Array<{ message?: string }> };
          publishing_phase?: { status?: string; errors?: Array<{ message?: string }> };
        };
      };
      if (statusData.permalink_url) {
        finalPermalink = statusData.permalink_url.startsWith('http')
          ? statusData.permalink_url
          : `https://www.facebook.com${statusData.permalink_url}`;
      }
      const vStatus = statusData.status?.video_status;
      const errDetail =
        statusData.status?.processing_phase?.errors?.[0]?.message ||
        statusData.status?.publishing_phase?.errors?.[0]?.message ||
        statusData.status?.uploading_phase?.errors?.[0]?.message;

      if (
        vStatus === 'error' ||
        statusData.status?.processing_phase?.status === 'error' ||
        statusData.status?.publishing_phase?.status === 'error'
      ) {
        throw new Error(
          `Facebook não conseguiu processar o vídeo (${errDetail || 'erro na conversão'}).`
        );
      }
      if (vStatus === 'ready') {
        fbReady = true;
        break;
      }
    } catch (pollErr) {
      if (pollErr instanceof Error && pollErr.message.startsWith('Facebook não conseguiu')) {
        throw pollErr;
      }
    }
  }

  if (!fbReady) {
    throw new Error(
      'O vídeo foi enviado ao Facebook, mas o processamento não concluiu dentro do tempo esperado. Verifique a Página antes de reenviar.'
    );
  }

  // Step 3: Apply custom cover cleanly via /{video-id}/thumbnails AFTER video is ready
  let coverApplied = false;
  if (coverBuffer && coverBuffer.length > 500) {
    onStage?.('Aplicando capa no Facebook...');
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt > 0) {
        await new Promise((r) => setTimeout(r, 2000));
      }
      try {
        const thumbForm = new FormData();
        thumbForm.append('access_token', page.pageAccessToken);
        thumbForm.append('is_preferred', 'true');
        thumbForm.append(
          'source',
          new Blob([new Uint8Array(coverBuffer)], { type: coverMimeType || 'image/jpeg' }),
          'capa-sem-spoiler.jpg'
        );
        const tRes = await fetchWithTimeout(
          `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(videoId)}/thumbnails`,
          {
            method: 'POST',
            body: thumbForm,
          },
          30_000
        );
        if (tRes.ok) {
          coverApplied = true;
          break;
        }
      } catch {
        // Retry once on transient network issue
      }
    }
  }

  return {
    id: videoId,
    url: finalPermalink,
    coverApplied,
  };
}

async function pollAndPublishInstagramReel(
  igUserId: string,
  creationId: string,
  token: string,
  instagramUsername?: string,
  onStage?: (stage: string) => void
): Promise<{ id: string; url: string }> {
  // Poll container processing status (up to ~105s)
  let ready = false;
  for (let attempt = 0; attempt < 35; attempt++) {
    onStage?.(`Instagram processando Reel (${(attempt + 1) * 3}s)...`);
    await new Promise((r) => setTimeout(r, 3000));
    const statusRes = await fetchWithTimeout(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(creationId)}?fields=status_code,status&access_token=${encodeURIComponent(token)}`,
      {},
      20_000
    );
    const statusData = (await statusRes.json().catch(() => ({}))) as {
      status_code?: string;
      status?: string;
    };
    if (statusData.status_code === 'FINISHED' || statusData.status_code === 'PUBLISHED') {
      ready = true;
      break;
    }
    if (statusData.status_code === 'ERROR' || statusData.status_code === 'EXPIRED') {
      throw new Error(
        `Instagram não conseguiu processar o vídeo (${statusData.status || statusData.status_code}).`
      );
    }
  }

  if (!ready) {
    throw new Error('O processamento do Reel no Instagram excedeu o tempo limite.');
  }

  // Publish container
  onStage?.('Publicando Reel no perfil...');
  const pubRes = await fetchWithTimeout(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/${igUserId}/media_publish`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        creation_id: creationId,
        access_token: token,
      }),
    },
    30_000
  );

  const pubData = (await pubRes.json().catch(() => ({}))) as {
    id?: string;
    error?: { message?: string };
  };
  if (!pubRes.ok || !pubData.id) {
    throw new Error(
      pubData.error?.message || `Falha ao publicar o Reel no Instagram (${pubRes.status}).`
    );
  }

  let permalink = instagramUsername
    ? `https://www.instagram.com/${instagramUsername}/reels/`
    : 'https://www.instagram.com/';
  try {
    const linkRes = await fetchWithTimeout(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(pubData.id)}?fields=permalink&access_token=${encodeURIComponent(token)}`,
      {},
      15_000
    );
    const linkData = (await linkRes.json().catch(() => ({}))) as { permalink?: string };
    if (linkData.permalink && /^https:\/\//i.test(linkData.permalink)) {
      permalink = linkData.permalink;
    }
  } catch {
    // fallback profile reels link is fine
  }

  return { id: pubData.id, url: permalink };
}

async function publishToInstagramReels(
  session: SessionRecord,
  videoBuffer: Buffer,
  mimeType: string,
  caption: string,
  coverPublicUrl?: string | null,
  videoPublicUrl?: string | null,
  onStage?: (stage: string) => void
): Promise<{ id: string; url: string; coverApplied: boolean }> {
  onStage?.('Conectando ao Instagram...');
  await maybeRefreshMetaLongLivedToken(session);
  const page = getSelectedMetaPage(session);
  if (!page.instagramId) {
    throw new Error(
      'Esta Página do Facebook não possui uma conta Profissional do Instagram vinculada.'
    );
  }

  if ((mimeType || '').toLowerCase().includes('webm')) {
    throw new Error(
      'O Instagram Reels aceita apenas MP4 (H.264/AAC). Use o botão Renderizar Vídeo MP4 no painel.'
    );
  }

  const igUserId = encodeURIComponent(page.instagramId);
  const token = page.pageAccessToken;
  const safeCaption = caption.trim().slice(0, 2200);
  let lastError: Error | null = null;

  // Primary strategy (public HTTPS server like Hostinger): asynchronous video_url ingestion.
  // Avoids Meta rupload.facebook.com 400 ProcessingFailedError and supports cover_url cleanly.
  if (videoPublicUrl) {
    const coverModes = coverPublicUrl ? [true, false] : [false];
    for (const useCoverUrl of coverModes) {
      try {
        onStage?.(
          useCoverUrl
            ? 'Criando Reel com capa no Instagram...'
            : 'Criando Reel no Instagram (capa 1º quadro)...'
        );
        const bodyPayload: Record<string, unknown> = {
          media_type: 'REELS',
          video_url: videoPublicUrl,
          caption: safeCaption,
          share_to_feed: true,
          access_token: token,
        };
        // Never send cover_url and thumb_offset together
        if (useCoverUrl && coverPublicUrl) {
          bodyPayload.cover_url = coverPublicUrl;
        } else {
          bodyPayload.thumb_offset = 0;
        }

        const createRes = await fetchWithTimeout(
          `https://graph.facebook.com/${META_GRAPH_VERSION}/${igUserId}/media`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bodyPayload),
          },
          30_000
        );
        const createData = (await createRes.json().catch(() => ({}))) as {
          id?: string;
          error?: { message?: string };
        };

        if (!createRes.ok || !createData.id) {
          throw new Error(
            createData.error?.message ||
              `Instagram não autorizou o container de Reels (${createRes.status}).`
          );
        }

        const published = await pollAndPublishInstagramReel(
          igUserId,
          createData.id,
          token,
          page.instagramUsername,
          onStage
        );
        return { ...published, coverApplied: true };
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
      }
    }
  }

  // Fallback strategy: resumable binary upload (used on localhost or if video_url ingestion fails).
  // Omit cover_url in resumable mode (uses Frame 0 via thumb_offset: 0) to avoid rupload conflicts.
  try {
    onStage?.('Enviando MP4 direto ao servidor do Instagram...');
    const createRes = await fetchWithTimeout(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/${igUserId}/media`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          media_type: 'REELS',
          upload_type: 'resumable',
          caption: safeCaption,
          share_to_feed: true,
          thumb_offset: 0,
          access_token: token,
        }),
      },
      30_000
    );
    const createData = (await createRes.json().catch(() => ({}))) as {
      id?: string;
      uri?: string;
      error?: { message?: string };
    };
    if (!createRes.ok || !createData.id || !createData.uri) {
      throw new Error(
        createData.error?.message ||
          `Instagram não autorizou o upload resumível (${createRes.status}).`
      );
    }

    const uploadRes = await fetchWithTimeout(
      createData.uri,
      {
        method: 'POST',
        headers: {
          Authorization: `OAuth ${token}`,
          offset: '0',
          file_size: String(videoBuffer.length),
        },
        body: new Uint8Array(videoBuffer),
      },
      120_000
    );

    if (!uploadRes.ok) {
      const errText = await uploadRes.text();
      throw new Error(
        `Falha ao enviar o vídeo ao Instagram (${uploadRes.status}): ${errText.slice(0, 180)}`
      );
    }

    const published = await pollAndPublishInstagramReel(
      igUserId,
      createData.id,
      token,
      page.instagramUsername,
      onStage
    );
    return { ...published, coverApplied: true };
  } catch (fallbackErr) {
    if (lastError) {
      throw lastError;
    }
    throw fallbackErr;
  }
}

async function publishToInstagramStory(
  session: SessionRecord,
  storyImagePublicUrl: string | null
): Promise<{ id: string; url: string }> {
  await maybeRefreshMetaLongLivedToken(session);
  const page = getSelectedMetaPage(session);
  if (!page.instagramId) {
    throw new Error('Conta Profissional do Instagram não vinculada à Página.');
  }
  if (!storyImagePublicUrl) {
    throw new Error(
      'Stories do Instagram exigem APP_URL pública em HTTPS (configure no servidor Hostinger).'
    );
  }

  const igUserId = encodeURIComponent(page.instagramId);
  const token = page.pageAccessToken;

  // Step 1: Create STORIES image container
  const createRes = await fetch(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/${igUserId}/media`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        media_type: 'STORIES',
        image_url: storyImagePublicUrl,
        access_token: token,
      }),
    }
  );
  const createData = (await createRes.json()) as {
    id?: string;
    error?: { message?: string };
  };
  if (!createRes.ok || !createData.id) {
    throw new Error(
      createData.error?.message || `Instagram recusou o container do Story (${createRes.status}).`
    );
  }

  // Step 2: Poll image container status (normally completes in 2-6s)
  let ready = false;
  for (let attempt = 0; attempt < 15; attempt++) {
    await new Promise((r) => setTimeout(r, 2000));
    const statusRes = await fetch(
      `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(createData.id)}?fields=status_code,status&access_token=${encodeURIComponent(token)}`
    );
    const statusData = (await statusRes.json()) as { status_code?: string; status?: string };
    if (statusData.status_code === 'FINISHED' || statusData.status_code === 'PUBLISHED') {
      ready = true;
      break;
    }
    if (statusData.status_code === 'ERROR' || statusData.status_code === 'EXPIRED') {
      throw new Error(
        `Instagram não conseguiu processar o Story (${statusData.status || statusData.status_code}).`
      );
    }
  }
  if (!ready) {
    throw new Error('Tempo limite excedido ao processar o Story no Instagram.');
  }

  // Step 3: Publish Story
  const pubRes = await fetch(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/${igUserId}/media_publish`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        creation_id: createData.id,
        access_token: token,
      }),
    }
  );
  const pubData = (await pubRes.json()) as { id?: string; error?: { message?: string } };
  if (!pubRes.ok || !pubData.id) {
    throw new Error(pubData.error?.message || `Falha ao publicar Story no Instagram (${pubRes.status}).`);
  }

  const storyUrl = page.instagramUsername
    ? `https://www.instagram.com/stories/${page.instagramUsername}/`
    : 'https://www.instagram.com/';
  return { id: pubData.id, url: storyUrl };
}

async function publishToFacebookStory(
  session: SessionRecord,
  coverBuffer: Buffer,
  coverMimeType?: string
): Promise<{ id: string; url: string }> {
  await maybeRefreshMetaLongLivedToken(session);
  const page = getSelectedMetaPage(session);

  // Step 1: Upload cover as an unpublished photo on the Facebook Page
  const photoForm = new FormData();
  photoForm.append('access_token', page.pageAccessToken);
  photoForm.append('published', 'false');
  photoForm.append(
    'source',
    new Blob([new Uint8Array(coverBuffer)], { type: coverMimeType || 'image/jpeg' }),
    'story-misterio-total.jpg'
  );

  const photoRes = await fetch(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(page.pageId)}/photos`,
    {
      method: 'POST',
      body: photoForm,
    }
  );
  const photoData = (await photoRes.json()) as { id?: string; error?: { message?: string } };
  if (!photoRes.ok || !photoData.id) {
    throw new Error(
      photoData.error?.message || `Facebook recusou a foto do Story (${photoRes.status}).`
    );
  }

  // Step 2: Publish Photo Story on the Facebook Page
  const storyRes = await fetch(
    `https://graph.facebook.com/${META_GRAPH_VERSION}/${encodeURIComponent(page.pageId)}/photo_stories`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        photo_id: photoData.id,
        access_token: page.pageAccessToken,
      }),
    }
  );
  const storyData = (await storyRes.json()) as {
    post_id?: string;
    success?: boolean;
    error?: { message?: string };
  };
  if (!storyRes.ok || (!storyData.post_id && !storyData.success)) {
    throw new Error(
      storyData.error?.message || `Facebook recusou a publicação do Story (${storyRes.status}).`
    );
  }

  return {
    id: storyData.post_id || photoData.id,
    url: `https://www.facebook.com/${page.pageId}`,
  };
}

export function registerSocialRoutes(app: Express): void {
  loadVaultFromDisk();

  // Serves temporary signed JPEG covers & MP4 videos with full HTTP Range (206) support for Meta crawlers
  const serveTempMedia = (req: Request, res: Response) => {
    const filename = typeof req.params.filename === 'string' ? req.params.filename : '';
    const parsed = /^([a-f0-9]{48})\.(jpg|mp4)$/i.exec(filename);
    if (!parsed) {
      res.status(404).end();
      return;
    }
    const token = parsed[1].toLowerCase();
    const ext = parsed[2].toLowerCase() as 'jpg' | 'mp4';
    const entry = tempMediaStore.get(token);
    if (!entry || entry.ext !== ext || entry.expiresAt <= Date.now()) {
      if (entry && entry.expiresAt <= Date.now()) {
        tempMediaStore.delete(token);
      }
      res.status(404).end();
      return;
    }

    const total = entry.buffer.length;
    res.setHeader('Content-Type', entry.mimeType);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=600');

    const rangeHeader = typeof req.headers.range === 'string' ? req.headers.range.trim() : '';
    if (rangeHeader) {
      const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader);
      if (!match) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }
      let start: number;
      let end: number;
      if (match[1] === '' && match[2] !== '') {
        const suffixLen = Number.parseInt(match[2], 10);
        if (!Number.isFinite(suffixLen) || suffixLen <= 0) {
          res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
          return;
        }
        start = Math.max(0, total - suffixLen);
        end = total - 1;
      } else {
        start = Number.parseInt(match[1], 10);
        end = match[2] !== '' ? Number.parseInt(match[2], 10) : total - 1;
      }

      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        start < 0 ||
        start >= total ||
        end < start
      ) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }
      end = Math.min(end, total - 1);
      const chunkLen = end - start + 1;
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
      res.setHeader('Content-Length', String(chunkLen));
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      res.send(entry.buffer.subarray(start, end + 1));
      return;
    }

    res.setHeader('Content-Length', String(total));
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.send(entry.buffer);
  };

  app.get('/api/social/temp-media/:filename', serveTempMedia);
  app.head('/api/social/temp-media/:filename', serveTempMedia);

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 85 * 1024 * 1024, // 85 MB max for video + cover images
      files: 3,
    },
    fileFilter: (_req, file, cb) => {
      if (file.fieldname === 'video') {
        if (file.mimetype && file.mimetype.startsWith('video/')) {
          cb(null, true);
        } else {
          cb(new Error('Envie um arquivo de vídeo válido (MP4 ou WebM).'));
        }
      } else if (file.fieldname === 'cover' || file.fieldname === 'storyCover') {
        if (
          file.mimetype === 'image/jpeg' ||
          file.mimetype === 'image/png' ||
          file.mimetype === 'image/webp'
        ) {
          cb(null, true);
        } else {
          cb(new Error('A capa deve ser uma imagem JPEG ou PNG.'));
        }
      } else if (file.fieldname === 'audio') {
        if (file.mimetype && file.mimetype.startsWith('audio/')) {
          cb(null, true);
        } else {
          cb(new Error('Faixa de áudio inválida (esperado WAV).'));
        }
      } else {
        cb(null, false);
      }
    },
  });

  // --- Server-side FFmpeg Finalizer: muxes iOS Safari WebCodecs H.264 + WAV audio and certifies 1080x1920 MP4 ---
  app.post('/api/video/finalize', (req, res) => {
    if (!verifyMutationCsrf(req)) {
      res.status(403).json({ error: 'Origem da requisição não autorizada.' });
      return;
    }

    const finalizeUpload = upload.fields([
      { name: 'video', maxCount: 1 },
      { name: 'audio', maxCount: 1 },
    ]);

    finalizeUpload(req, res, async (uploadErr: unknown) => {
      if (uploadErr) {
        const msg =
          uploadErr instanceof Error ? uploadErr.message : 'Erro ao receber vídeo para padronização.';
        res.status(400).json({ error: msg });
        return;
      }

      const filesMap = (req.files ?? {}) as Record<string, Express.Multer.File[]>;
      const videoFile = filesMap.video?.[0];
      const audioFile = filesMap.audio?.[0];

      if (!videoFile || !videoFile.buffer || videoFile.buffer.length < 5000) {
        res.status(400).json({ error: 'Vídeo inválido enviado para padronização.' });
        return;
      }

      try {
        const normalized = await normalizeVideoForSocial(videoFile.buffer, {
          videoMimeType: videoFile.mimetype,
          audioWavBuffer: audioFile?.buffer ?? null,
          forceNormalize: true,
        });
        res.setHeader('Content-Type', 'video/mp4');
        res.setHeader('Content-Length', String(normalized.buffer.length));
        res.setHeader('Cache-Control', 'no-store');
        res.send(normalized.buffer);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Não foi possível finalizar o vídeo MP4 no servidor.';
        console.error('[/api/video/finalize] Error:', msg);
        res.status(500).json({ error: msg });
      }
    });
  });

  // Returns current 90-day session status & connected accounts (NEVER returns access/refresh tokens!)
  app.get('/api/social/status', (req, res) => {
    const session = getOrCreateSession(req, res, true)!;
    const baseUrl = getAppBaseUrl(req);
    const metaConfigured = Boolean(
      process.env.META_APP_ID?.trim() && process.env.META_APP_SECRET?.trim()
    );
    const youtubeConfigured = Boolean(
      process.env.YOUTUBE_CLIENT_ID?.trim() && process.env.YOUTUBE_CLIENT_SECRET?.trim()
    );

    const selectedPage = session.meta
      ? session.meta.pages.find((p) => p.pageId === session.meta!.selectedPageId) ||
        session.meta.pages[0]
      : undefined;

    res.json({
      sessionExpiresAt: session.expiresAt,
      sessionDaysRemaining: Math.max(
        1,
        Math.ceil((session.expiresAt - Date.now()) / (24 * 60 * 60 * 1000))
      ),
      persistentKeyConfigured: isPersistentKeyConfigured(),
      callbacks: {
        meta: `${baseUrl}/api/auth/meta/callback`,
        youtube: `${baseUrl}/api/auth/youtube/callback`,
      },
      configured: {
        meta: metaConfigured,
        youtube: youtubeConfigured,
      },
      youtube: session.youtube
        ? {
            connected: true,
            channelId: session.youtube.channelId,
            channelTitle: session.youtube.channelTitle,
            channelAvatar: session.youtube.channelAvatar,
            connectedAt: session.youtube.connectedAt,
          }
        : { connected: false },
      facebook: selectedPage
        ? {
            connected: true,
            pageId: selectedPage.pageId,
            pageName: selectedPage.pageName,
            pageAvatar: selectedPage.pageAvatar,
            connectedAt: session.meta!.connectedAt,
          }
        : { connected: false },
      instagram:
        selectedPage && selectedPage.instagramId
          ? {
              connected: true,
              instagramId: selectedPage.instagramId,
              username: selectedPage.instagramUsername || 'Instagram Profissional',
              avatar: selectedPage.instagramAvatar,
              connectedAt: session.meta!.connectedAt,
            }
          : { connected: false },
      metaPages: session.meta
        ? session.meta.pages.map((p) => ({
            pageId: p.pageId,
            pageName: p.pageName,
            instagramUsername: p.instagramUsername,
            hasInstagram: Boolean(p.instagramId),
          }))
        : [],
      selectedPageId: selectedPage?.pageId || null,
    });
  });

  // --- YouTube OAuth URL ---
  app.get('/api/auth/youtube/url', (req, res) => {
    const clientId = process.env.YOUTUBE_CLIENT_ID?.trim();
    const clientSecret = process.env.YOUTUBE_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) {
      res.status(400).json({
        error:
          'Configure YOUTUBE_CLIENT_ID e YOUTUBE_CLIENT_SECRET nas variáveis de ambiente do servidor.',
      });
      return;
    }

    const session = getOrCreateSession(req, res, true)!;
    const redirectUri = `${getAppBaseUrl(req)}/api/auth/youtube/callback`;
    const state = createOAuthState(session.id, 'youtube', redirectUri);

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: [
        'https://www.googleapis.com/auth/youtube.upload',
        'https://www.googleapis.com/auth/youtube.readonly',
        'https://www.googleapis.com/auth/youtube.force-ssl',
      ].join(' '),
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'true',
      state,
    });

    res.json({
      url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
      redirectUri,
    });
  });

  // --- YouTube OAuth Callback ---
  app.get(['/api/auth/youtube/callback', '/api/auth/youtube/callback/'], async (req, res) => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const errorParam = typeof req.query.error === 'string' ? req.query.error : '';

    if (errorParam) {
      res
        .status(400)
        .send(renderPopupResultHtml(false, 'youtube', 'Autorização cancelada ou recusada no Google.'));
      return;
    }

    const stateEntry = consumeOAuthState(state, 'youtube');
    if (!stateEntry || !code) {
      res
        .status(400)
        .send(renderPopupResultHtml(false, 'youtube', 'Sessão de autenticação inválida ou expirada. Tente conectar novamente.'));
      return;
    }

    const clientId = process.env.YOUTUBE_CLIENT_ID?.trim();
    const clientSecret = process.env.YOUTUBE_CLIENT_SECRET?.trim();
    if (!clientId || !clientSecret) {
      res
        .status(500)
        .send(renderPopupResultHtml(false, 'youtube', 'Credenciais do YouTube não configuradas no servidor.'));
      return;
    }

    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: stateEntry.redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      const tokenData = (await tokenRes.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        error_description?: string;
      };

      if (!tokenRes.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || 'Falha ao trocar código por token do YouTube.');
      }

      // Fetch channel title & avatar
      let channelId = 'mine';
      let channelTitle = 'Canal YouTube';
      let channelAvatar: string | undefined;

      const chRes = await fetch(
        'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true',
        {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        }
      );
      const chData = (await chRes.json()) as {
        items?: Array<{
          id?: string;
          snippet?: { title?: string; thumbnails?: { default?: { url?: string } } };
        }>;
      };
      const firstChannel = chData.items?.[0];
      if (firstChannel) {
        channelId = firstChannel.id || channelId;
        channelTitle = firstChannel.snippet?.title || channelTitle;
        channelAvatar = firstChannel.snippet?.thumbnails?.default?.url;
      }

      const now = Date.now();
      const session =
        memoryVault.sessions[stateEntry.sessionId] ||
        ({
          id: stateEntry.sessionId,
          createdAt: now,
          expiresAt: now + SESSION_TTL_MS,
        } satisfies SessionRecord);

      session.expiresAt = now + SESSION_TTL_MS;
      session.youtube = {
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token || session.youtube?.refreshToken || '',
        expiresAt: now + (tokenData.expires_in ?? 3600) * 1000,
        channelId,
        channelTitle,
        channelAvatar,
        connectedAt: now,
      };
      memoryVault.sessions[session.id] = session;
      persistVaultToDisk();
      emitSessionCookie(req, res, session.id, session);

      res.send(
        renderPopupResultHtml(
          true,
          'youtube',
          `Canal "${channelTitle}" conectado com renovação automática por 90 dias. Esta janela será fechada.`
        )
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao conectar YouTube.';
      res.status(500).send(renderPopupResultHtml(false, 'youtube', msg));
    }
  });

  // --- Meta (Facebook + Instagram) OAuth URL ---
  app.get('/api/auth/meta/url', (req, res) => {
    const appId = process.env.META_APP_ID?.trim();
    const appSecret = process.env.META_APP_SECRET?.trim();
    if (!appId || !appSecret) {
      res.status(400).json({
        error:
          'Configure META_APP_ID e META_APP_SECRET nas variáveis de ambiente do servidor.',
      });
      return;
    }

    const session = getOrCreateSession(req, res, true)!;
    const redirectUri = `${getAppBaseUrl(req)}/api/auth/meta/callback`;
    const state = createOAuthState(session.id, 'meta', redirectUri);

    const params = new URLSearchParams({
      client_id: appId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: [
        'pages_show_list',
        'pages_read_engagement',
        'pages_manage_posts',
        'instagram_basic',
        'instagram_content_publish',
      ].join(','),
      state,
    });

    res.json({
      url: `https://www.facebook.com/${META_GRAPH_VERSION}/dialog/oauth?${params.toString()}`,
      redirectUri,
    });
  });

  // --- Meta (Facebook + Instagram) OAuth Callback ---
  app.get(['/api/auth/meta/callback', '/api/auth/meta/callback/'], async (req, res) => {
    const code = typeof req.query.code === 'string' ? req.query.code : '';
    const state = typeof req.query.state === 'string' ? req.query.state : '';
    const errorParam = typeof req.query.error === 'string' ? req.query.error : '';

    if (errorParam) {
      res
        .status(400)
        .send(renderPopupResultHtml(false, 'meta', 'Autorização cancelada ou recusada na Meta.'));
      return;
    }

    const stateEntry = consumeOAuthState(state, 'meta');
    if (!stateEntry || !code) {
      res
        .status(400)
        .send(renderPopupResultHtml(false, 'meta', 'Sessão de autenticação inválida ou expirada. Tente novamente.'));
      return;
    }

    const appId = process.env.META_APP_ID?.trim();
    const appSecret = process.env.META_APP_SECRET?.trim();
    if (!appId || !appSecret) {
      res
        .status(500)
        .send(renderPopupResultHtml(false, 'meta', 'Credenciais da Meta não configuradas no servidor.'));
      return;
    }

    try {
      // 1. Exchange code for short-lived user token
      const shortParams = new URLSearchParams({
        client_id: appId,
        client_secret: appSecret,
        redirect_uri: stateEntry.redirectUri,
        code,
      });
      const shortRes = await fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/oauth/access_token?${shortParams}`
      );
      const shortData = (await shortRes.json()) as {
        access_token?: string;
        error?: { message?: string };
      };
      if (!shortRes.ok || !shortData.access_token) {
        throw new Error(shortData.error?.message || 'Falha ao obter token inicial da Meta.');
      }

      // 2. Exchange for 60-day Long-Lived User Token (which yields never-expiring Page Access Tokens!)
      const longParams = new URLSearchParams({
        grant_type: 'fb_exchange_token',
        client_id: appId,
        client_secret: appSecret,
        fb_exchange_token: shortData.access_token,
      });
      const longRes = await fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/oauth/access_token?${longParams}`
      );
      const longData = (await longRes.json()) as {
        access_token?: string;
        expires_in?: number;
      };
      const longToken = longData.access_token || shortData.access_token;
      const longExpiresAt = Date.now() + (longData.expires_in ?? 60 * 24 * 3600) * 1000;

      // 3. Fetch Facebook Pages + Permanent Page Tokens + linked Instagram Professional accounts
      const pagesParams = new URLSearchParams({
        fields:
          'id,name,access_token,picture{url},instagram_business_account{id,username,profile_picture_url}',
        access_token: longToken,
      });
      const pagesRes = await fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/me/accounts?${pagesParams}`
      );
      const pagesJson = (await pagesRes.json()) as {
        data?: Array<{
          id: string;
          name: string;
          access_token: string;
          picture?: { data?: { url?: string } };
          instagram_business_account?: {
            id: string;
            username?: string;
            profile_picture_url?: string;
          };
        }>;
        error?: { message?: string };
      };

      if (!pagesRes.ok || !Array.isArray(pagesJson.data) || pagesJson.data.length === 0) {
        throw new Error(
          pagesJson.error?.message ||
            'Nenhuma Página do Facebook foi encontrada nesta conta. Crie ou vincule uma Página do Facebook e conta Profissional do Instagram.'
        );
      }

      const pages: MetaPageInfo[] = pagesJson.data
        .filter((p) => Boolean(p.id && p.access_token))
        .map((p) => ({
          pageId: p.id,
          pageName: p.name || 'Página Facebook',
          pageAccessToken: p.access_token,
          pageAvatar: p.picture?.data?.url,
          instagramId: p.instagram_business_account?.id,
          instagramUsername: p.instagram_business_account?.username,
          instagramAvatar: p.instagram_business_account?.profile_picture_url,
        }));

      const preferredPage = pages.find((p) => p.instagramId) || pages[0];
      const now = Date.now();
      const session =
        memoryVault.sessions[stateEntry.sessionId] ||
        ({
          id: stateEntry.sessionId,
          createdAt: now,
          expiresAt: now + SESSION_TTL_MS,
        } satisfies SessionRecord);

      session.expiresAt = now + SESSION_TTL_MS;
      session.meta = {
        userAccessToken: longToken,
        userTokenExpiresAt: longExpiresAt,
        pages,
        selectedPageId: preferredPage.pageId,
        connectedAt: now,
      };
      memoryVault.sessions[session.id] = session;
      persistVaultToDisk();
      emitSessionCookie(req, res, session.id, session);

      const igNote = preferredPage.instagramUsername
        ? ` e Instagram @${preferredPage.instagramUsername}`
        : '';
      res.send(
        renderPopupResultHtml(
          true,
          'meta',
          `Página "${preferredPage.pageName}"${igNote} conectada por 90 dias. Esta janela será fechada.`
        )
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao conectar Facebook/Instagram.';
      res.status(500).send(renderPopupResultHtml(false, 'meta', msg));
    }
  });

  // --- Select active Facebook Page (and its linked Instagram account) ---
  app.post('/api/social/select-page', (req, res) => {
    if (!verifyMutationCsrf(req)) {
      res.status(403).json({ error: 'Origem da requisição não autorizada.' });
      return;
    }
    const session = getOrCreateSession(req, res, false);
    if (!session || !session.meta) {
      res.status(401).json({ error: 'Nenhuma conta Meta conectada nesta sessão.' });
      return;
    }
    const { pageId } = req.body as { pageId?: string };
    const found = session.meta.pages.find((p) => p.pageId === pageId);
    if (!found) {
      res.status(400).json({ error: 'Página não encontrada nesta conta.' });
      return;
    }
    session.meta.selectedPageId = found.pageId;
    persistVaultToDisk();
    emitSessionCookie(req, res, session.id, session);
    res.json({ ok: true, selectedPageId: found.pageId });
  });

  // --- Disconnect Provider ---
  app.post('/api/social/disconnect', (req, res) => {
    if (!verifyMutationCsrf(req)) {
      res.status(403).json({ error: 'Origem da requisição não autorizada.' });
      return;
    }
    const session = getOrCreateSession(req, res, false);
    if (!session) {
      res.json({ ok: true });
      return;
    }
    const { provider } = req.body as { provider?: 'youtube' | 'meta' };
    if (provider === 'youtube') {
      delete session.youtube;
    } else if (provider === 'meta') {
      delete session.meta;
    } else {
      res.status(400).json({ error: 'Provedor inválido.' });
      return;
    }
    persistVaultToDisk();
    emitSessionCookie(req, res, session.id, session);
    res.json({ ok: true });
  });

  // --- Poll live status of an asynchronous background publish job (strictly scoped to caller's session) ---
  app.get('/api/social/publish-status/:jobId', (req, res) => {
    const session = getOrCreateSession(req, res, false);
    if (!session) {
      res.status(401).json({ error: 'Sessão expirada. Recarregue a página.' });
      return;
    }
    const jobId = typeof req.params.jobId === 'string' ? req.params.jobId : '';
    if (!/^[a-f0-9]{32}$/.test(jobId)) {
      res.status(404).json({ error: 'Publicação não encontrada.' });
      return;
    }
    const job = publishJobs.get(jobId);
    if (!job || job.sessionId !== session.id) {
      res.status(404).json({ error: 'Publicação não encontrada ou expirada.' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      jobId: job.id,
      status: job.status,
      results: job.results,
    });
  });

  // --- Direct Multi-Platform Video Publish (Instant 202 Async Job — immune to proxy 504 timeouts & duplicate uploads!) ---
  app.post('/api/social/publish', (req, res) => {
    if (!verifyMutationCsrf(req)) {
      res.status(403).json({ error: 'Origem da requisição não autorizada.' });
      return;
    }
    const session = getOrCreateSession(req, res, false);
    if (!session) {
      res.status(401).json({ error: 'Conecte ao menos uma rede social antes de publicar.' });
      return;
    }

    const multiUpload = upload.fields([
      { name: 'video', maxCount: 1 },
      { name: 'cover', maxCount: 1 },
      { name: 'storyCover', maxCount: 1 },
    ]);

    multiUpload(req, res, (uploadErr: unknown) => {
      if (uploadErr) {
        const msg =
          uploadErr instanceof Error
            ? uploadErr.message
            : 'Erro ao receber os arquivos de publicação.';
        res.status(400).json({ error: msg });
        return;
      }

      const filesMap = (req.files ?? {}) as Record<string, Express.Multer.File[]>;
      const file = filesMap.video?.[0];
      const coverFile = filesMap.cover?.[0];
      const storyCoverFile = filesMap.storyCover?.[0] || coverFile;

      if (!file || !file.buffer || file.buffer.length < 1000) {
        res.status(400).json({ error: 'Nenhum vídeo válido foi enviado para publicação.' });
        return;
      }

      const rawPlatforms = typeof req.body.platforms === 'string' ? req.body.platforms : '[]';
      let parsedPlatforms: SocialPlatform[] = [];
      try {
        const arr = JSON.parse(rawPlatforms);
        if (Array.isArray(arr)) {
          const seen = new Set<SocialPlatform>();
          for (const p of arr) {
            if ((p === 'youtube' || p === 'facebook' || p === 'instagram') && !seen.has(p)) {
              seen.add(p);
              parsedPlatforms.push(p);
            }
          }
        }
      } catch {
        res.status(400).json({ error: 'Lista de redes selecionadas inválida.' });
        return;
      }

      if (parsedPlatforms.length === 0) {
        res.status(400).json({ error: 'Selecione pelo menos uma rede social para publicar.' });
        return;
      }

      const title =
        typeof req.body.title === 'string' && req.body.title.trim()
          ? req.body.title.trim().slice(0, 120)
          : 'Manto Lab — Conceito 2D';
      const caption =
        typeof req.body.caption === 'string' && req.body.caption.trim()
          ? req.body.caption.trim().slice(0, 2200)
          : title;
      const rawPrivacy = typeof req.body.privacy === 'string' ? req.body.privacy : 'public';
      const privacy: 'public' | 'unlisted' | 'private' =
        rawPrivacy === 'unlisted' || rawPrivacy === 'private' ? rawPrivacy : 'public';
      const publishStory =
        req.body.publishStory === 'true' ||
        req.body.publishStory === '1' ||
        req.body.publishStory === true;

      prunePublishStores();

      // Deterministic SHA-256 hash + normalized title key to guarantee ZERO duplicate YouTube/Meta uploads
      const fullVideoSha256 = computeVideoSha256(file.buffer);
      const videoHash = fullVideoSha256.slice(0, 24);
      const titleKey =
        title
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 64) || videoHash;
      const forceRepublish =
        req.body.forceRepublish === 'true' || req.body.forceRepublish === '1';

      // If this exact video (or same title) already has an active running job for this session, attach to it!
      for (const existingJob of publishJobs.values()) {
        if (
          existingJob.sessionId === session.id &&
          (existingJob.videoHash === videoHash || existingJob.videoHash === titleKey) &&
          existingJob.status === 'running'
        ) {
          res.status(202).json({
            ok: true,
            jobId: existingJob.id,
            status: existingJob.status,
            results: existingJob.results,
          });
          return;
        }
      }

      const baseUrl = getAppBaseUrl(req);
      const coverPublicUrl = coverFile?.buffer
        ? storeTempMedia(coverFile.buffer, coverFile.mimetype || 'image/jpeg', 'jpg', baseUrl)
        : null;
      const storyCoverPublicUrl = storyCoverFile?.buffer
        ? storyCoverFile === coverFile && coverPublicUrl
          ? coverPublicUrl
          : storeTempMedia(
              storyCoverFile.buffer,
              storyCoverFile.mimetype || 'image/jpeg',
              'jpg',
              baseUrl
            )
        : null;

      const requestedTasks: string[] = [...parsedPlatforms];
      if (publishStory && storyCoverFile?.buffer) {
        if (parsedPlatforms.includes('instagram')) requestedTasks.push('instagramStory');
        if (parsedPlatforms.includes('facebook')) requestedTasks.push('facebookStory');
      }

      const now = Date.now();
      const jobId = crypto.randomBytes(16).toString('hex');
      const initialResults: Record<string, PublishTaskResult> = {};
      const tasksToRun: string[] = [];

      for (const taskKey of requestedTasks) {
        const hashDedupeKey = `${session.id}:hash:${videoHash}:${taskKey}`;
        const titleDedupeKey = `${session.id}:title:${titleKey}:${taskKey}`;
        const previous =
          !forceRepublish
            ? recentPlatformPublishes.get(hashDedupeKey) ||
              recentPlatformPublishes.get(titleDedupeKey)
            : undefined;
        if (previous && previous.expiresAt > now && previous.result.ok) {
          initialResults[taskKey] = {
            ...previous.result,
            status: 'done',
            note: previous.result.note || 'Já publicado anteriormente (duplicata evitada).',
          };
        } else {
          initialResults[taskKey] = {
            status: 'running',
            ok: false,
            stage: isVideoHashFinalized(fullVideoSha256)
              ? 'Na fila de envio...'
              : 'Padronizando MP4 (H.264/AAC)...',
          };
          tasksToRun.push(taskKey);
        }
      }

      const job: PublishJob = {
        id: jobId,
        sessionId: session.id,
        videoHash: titleKey,
        status: tasksToRun.length === 0 ? 'completed' : 'running',
        createdAt: now,
        updatedAt: now,
        results: initialResults,
      };
      publishJobs.set(jobId, job);

      // Respond IMMEDIATELY with 202 Accepted so Hostinger/Cloudflare reverse proxies NEVER time out (504)!
      res.status(202).json({
        ok: true,
        jobId: job.id,
        status: job.status,
        results: job.results,
      });

      if (tasksToRun.length === 0) {
        return;
      }

      // Run FFmpeg certification (if needed) + all requested platform uploads asynchronously in background
      const updateTask = (taskKey: string, patch: Partial<PublishTaskResult>) => {
        job.results[taskKey] = {
          ...(job.results[taskKey] || { status: 'running', ok: false }),
          ...patch,
        };
        job.updatedAt = Date.now();
      };

      const recordSuccess = (taskKey: string, finalResult: PublishTaskResult) => {
        job.results[taskKey] = finalResult;
        job.updatedAt = Date.now();
        const expiresAt = Date.now() + PUBLISH_JOB_TTL_MS;
        recentPlatformPublishes.set(`${session.id}:hash:${videoHash}:${taskKey}`, {
          result: finalResult,
          expiresAt,
        });
        recentPlatformPublishes.set(`${session.id}:title:${titleKey}:${taskKey}`, {
          result: finalResult,
          expiresAt,
        });
      };

      const runBackgroundPublish = async () => {
        const needsVideo = tasksToRun.some(
          (k) => k === 'youtube' || k === 'facebook' || k === 'instagram'
        );

        let readyVideoBuffer = file.buffer;
        let readyVideoMime = 'video/mp4';

        if (needsVideo) {
          try {
            if (!isVideoHashFinalized(fullVideoSha256)) {
              for (const k of tasksToRun) {
                if (k === 'youtube' || k === 'facebook' || k === 'instagram') {
                  updateTask(k, { stage: 'Convertendo MP4 padrão H.264/AAC...' });
                }
              }
            }
            const normalized = await normalizeVideoForSocial(file.buffer, {
              videoMimeType: file.mimetype,
            });
            readyVideoBuffer = normalized.buffer;
            readyVideoMime = normalized.mimeType;
          } catch (normErr) {
            const msg =
              normErr instanceof Error
                ? `Erro ao padronizar o vídeo MP4: ${normErr.message}`
                : 'Erro ao padronizar o vídeo MP4 no servidor.';
            for (const k of tasksToRun) {
              if (k === 'youtube' || k === 'facebook' || k === 'instagram') {
                updateTask(k, { status: 'error', ok: false, error: msg, stage: undefined });
              }
            }
            // Still allow image Stories to proceed if requested
          }
        }

        const needsPublicVideoUrl =
          tasksToRun.includes('instagram') || tasksToRun.includes('facebook');
        const videoPublicUrl = needsPublicVideoUrl
          ? storeTempMedia(readyVideoBuffer, 'video/mp4', 'mp4', baseUrl)
          : null;

        const runners = tasksToRun.map(async (taskKey) => {
          if (job.results[taskKey]?.status === 'error') {
            return;
          }
          try {
            if (taskKey === 'youtube') {
              const r = await publishToYouTube(
                session,
                readyVideoBuffer,
                readyVideoMime,
                title,
                caption,
                privacy,
                coverFile?.buffer,
                coverFile?.mimetype,
                (stage) => updateTask('youtube', { stage })
              );
              recordSuccess('youtube', {
                status: 'done',
                ok: true,
                id: r.id,
                url: r.url,
                coverApplied: r.coverApplied,
                note: r.coverNote,
              });
            } else if (taskKey === 'facebook') {
              const r = await publishToFacebookPage(
                session,
                readyVideoBuffer,
                readyVideoMime,
                title,
                caption,
                coverFile?.buffer,
                coverFile?.mimetype,
                videoPublicUrl,
                (stage) => updateTask('facebook', { stage })
              );
              recordSuccess('facebook', {
                status: 'done',
                ok: true,
                id: r.id,
                url: r.url,
                coverApplied: r.coverApplied,
              });
            } else if (taskKey === 'instagram') {
              const r = await publishToInstagramReels(
                session,
                readyVideoBuffer,
                readyVideoMime,
                caption,
                coverPublicUrl,
                videoPublicUrl,
                (stage) => updateTask('instagram', { stage })
              );
              recordSuccess('instagram', {
                status: 'done',
                ok: true,
                id: r.id,
                url: r.url,
                coverApplied: r.coverApplied,
              });
            } else if (taskKey === 'instagramStory') {
              updateTask('instagramStory', { stage: 'Publicando Story no Instagram...' });
              const r = await publishToInstagramStory(session, storyCoverPublicUrl);
              recordSuccess('instagramStory', {
                status: 'done',
                ok: true,
                id: r.id,
                url: r.url,
                coverApplied: true,
              });
            } else if (taskKey === 'facebookStory' && storyCoverFile?.buffer) {
              updateTask('facebookStory', { stage: 'Publicando Story no Facebook...' });
              const r = await publishToFacebookStory(
                session,
                storyCoverFile.buffer,
                storyCoverFile.mimetype
              );
              recordSuccess('facebookStory', {
                status: 'done',
                ok: true,
                id: r.id,
                url: r.url,
                coverApplied: true,
              });
            }
          } catch (err) {
            const msg =
              err instanceof Error
                ? err.name === 'AbortError'
                  ? 'Tempo limite esgotado na comunicação com a rede social.'
                  : err.message
                : 'Erro inesperado ao publicar.';
            updateTask(taskKey, {
              status: 'error',
              ok: false,
              error: msg,
              stage: undefined,
            });
          }
        });

        await Promise.allSettled(runners);
      };

      void runBackgroundPublish().finally(() => {
        job.status = 'completed';
        job.updatedAt = Date.now();
      });
    });
  });

  // --- Live Social Metrics (YouTube, Instagram, Facebook) for 3x3 Instagram-style Profile Cards ---
  interface SocialVideoItem {
    id: string;
    title: string;
    thumbnail: string | null;
    views: number | null;
    likes: number | null;
    url: string;
    publishedAt?: string;
  }

  interface SocialProfileMetrics {
    platform: 'youtube' | 'instagram' | 'facebook';
    connected: boolean;
    name: string;
    handle?: string;
    bio?: string;
    avatar?: string;
    profileUrl?: string;
    videosCount: number | null;
    followersCount: number | null;
    viewsCount: number | null;
    videos: SocialVideoItem[];
    error?: string;
  }

  async function fetchYouTubeMetrics(session: SessionRecord): Promise<SocialProfileMetrics> {
    if (!session.youtube) {
      return {
        platform: 'youtube',
        connected: false,
        name: 'YouTube',
        videosCount: null,
        followersCount: null,
        viewsCount: null,
        videos: [],
      };
    }

    try {
      const accessToken = await getValidYouTubeAccessToken(session);
      const chRes = await fetch(
        'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&mine=true',
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      const chData = (await chRes.json()) as {
        items?: Array<{
          id?: string;
          snippet?: {
            title?: string;
            customUrl?: string;
            description?: string;
            thumbnails?: { high?: { url?: string }; medium?: { url?: string }; default?: { url?: string } };
          };
          statistics?: {
            viewCount?: string;
            subscriberCount?: string;
            videoCount?: string;
          };
          contentDetails?: {
            relatedPlaylists?: { uploads?: string };
          };
        }>;
        error?: { message?: string };
      };

      if (!chRes.ok) {
        throw new Error(chData.error?.message || 'Erro ao carregar dados do canal YouTube.');
      }

      const ch = chData.items?.[0];
      const channelId = ch?.id || session.youtube.channelId;
      const customUrl = ch?.snippet?.customUrl;
      const uploadsPlaylistId = ch?.contentDetails?.relatedPlaylists?.uploads;

      let videos: SocialVideoItem[] = [];
      if (uploadsPlaylistId) {
        const plRes = await fetch(
          `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&playlistId=${encodeURIComponent(uploadsPlaylistId)}&maxResults=9`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        const plData = (await plRes.json()) as {
          items?: Array<{
            contentDetails?: { videoId?: string };
            snippet?: {
              title?: string;
              publishedAt?: string;
              resourceId?: { videoId?: string };
              thumbnails?: {
                maxres?: { url?: string };
                standard?: { url?: string };
                high?: { url?: string };
                medium?: { url?: string };
                default?: { url?: string };
              };
            };
          }>;
        };

        const videoIds = (plData.items ?? [])
          .map((item) => item.contentDetails?.videoId || item.snippet?.resourceId?.videoId)
          .filter((id): id is string => Boolean(id))
          .slice(0, 9);

        if (videoIds.length > 0) {
          const statsRes = await fetch(
            `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${encodeURIComponent(videoIds.join(','))}`,
            { headers: { Authorization: `Bearer ${accessToken}` } }
          );
          const statsData = (await statsRes.json()) as {
            items?: Array<{
              id?: string;
              snippet?: {
                title?: string;
                publishedAt?: string;
                thumbnails?: {
                  maxres?: { url?: string };
                  standard?: { url?: string };
                  high?: { url?: string };
                  medium?: { url?: string };
                  default?: { url?: string };
                };
              };
              statistics?: {
                viewCount?: string;
                likeCount?: string;
              };
            }>;
          };

          const byId = new Map((statsData.items ?? []).map((v) => [v.id, v]));
          videos = videoIds.map((vid) => {
            const detail = byId.get(vid);
            const thumbs = detail?.snippet?.thumbnails;
            return {
              id: vid,
              title: detail?.snippet?.title || 'Vídeo YouTube',
              thumbnail:
                thumbs?.high?.url ||
                thumbs?.standard?.url ||
                thumbs?.medium?.url ||
                thumbs?.default?.url ||
                `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
              views:
                detail?.statistics?.viewCount !== undefined
                  ? Number(detail.statistics.viewCount)
                  : null,
              likes:
                detail?.statistics?.likeCount !== undefined
                  ? Number(detail.statistics.likeCount)
                  : null,
              url: `https://www.youtube.com/watch?v=${vid}`,
              publishedAt: detail?.snippet?.publishedAt,
            };
          });
        }
      }

      return {
        platform: 'youtube',
        connected: true,
        name: ch?.snippet?.title || session.youtube.channelTitle,
        handle: customUrl || undefined,
        bio: ch?.snippet?.description?.trim().slice(0, 110) || undefined,
        avatar:
          ch?.snippet?.thumbnails?.medium?.url ||
          ch?.snippet?.thumbnails?.default?.url ||
          session.youtube.channelAvatar,
        profileUrl: customUrl
          ? `https://www.youtube.com/${customUrl}`
          : channelId && channelId !== 'mine'
            ? `https://www.youtube.com/channel/${channelId}`
            : 'https://studio.youtube.com',
        videosCount:
          ch?.statistics?.videoCount !== undefined ? Number(ch.statistics.videoCount) : videos.length,
        followersCount:
          ch?.statistics?.subscriberCount !== undefined
            ? Number(ch.statistics.subscriberCount)
            : null,
        viewsCount:
          ch?.statistics?.viewCount !== undefined ? Number(ch.statistics.viewCount) : null,
        videos,
      };
    } catch (err) {
      return {
        platform: 'youtube',
        connected: true,
        name: session.youtube.channelTitle,
        avatar: session.youtube.channelAvatar,
        videosCount: null,
        followersCount: null,
        viewsCount: null,
        videos: [],
        error: err instanceof Error ? err.message : 'Erro ao atualizar métricas do YouTube.',
      };
    }
  }

  async function fetchInstagramMetrics(session: SessionRecord): Promise<SocialProfileMetrics> {
    let page: MetaPageInfo;
    try {
      page = getSelectedMetaPage(session);
    } catch {
      return {
        platform: 'instagram',
        connected: false,
        name: 'Instagram',
        videosCount: null,
        followersCount: null,
        viewsCount: null,
        videos: [],
      };
    }

    if (!page.instagramId) {
      return {
        platform: 'instagram',
        connected: false,
        name: 'Instagram',
        videosCount: null,
        followersCount: null,
        viewsCount: null,
        videos: [],
        error: 'Nenhuma conta Instagram Profissional vinculada à página Facebook selecionada.',
      };
    }

    try {
      const profileRes = await fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/${page.instagramId}?` +
          new URLSearchParams({
            fields: 'id,username,name,biography,profile_picture_url,followers_count,media_count',
            access_token: page.pageAccessToken,
          })
      );
      const profileData = (await profileRes.json()) as {
        username?: string;
        name?: string;
        biography?: string;
        profile_picture_url?: string;
        followers_count?: number;
        media_count?: number;
        error?: { message?: string };
      };
      if (!profileRes.ok) {
        throw new Error(profileData.error?.message || 'Erro ao carregar perfil do Instagram.');
      }

      const mediaRes = await fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/${page.instagramId}/media?` +
          new URLSearchParams({
            fields:
              'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count',
            limit: '15',
            access_token: page.pageAccessToken,
          })
      );
      const mediaData = (await mediaRes.json()) as {
        data?: Array<{
          id: string;
          caption?: string;
          media_type?: string;
          media_product_type?: string;
          media_url?: string;
          thumbnail_url?: string;
          permalink?: string;
          timestamp?: string;
          like_count?: number;
        }>;
      };

      const allItems = mediaData.data ?? [];
      const videoItems = allItems.filter(
        (m) => m.media_type === 'VIDEO' || m.media_product_type === 'REELS'
      );
      const chosen = (videoItems.length > 0 ? videoItems : allItems).slice(0, 9);

      // Attempt to read per-reel views via insights (gracefully degrades if insights scope not granted)
      const enrichedVideos: SocialVideoItem[] = await Promise.all(
        chosen.map(async (item) => {
          let views: number | null = null;
          if (item.media_type === 'VIDEO' || item.media_product_type === 'REELS') {
            try {
              const insRes = await fetch(
                `https://graph.facebook.com/${META_GRAPH_VERSION}/${item.id}/insights?` +
                  new URLSearchParams({
                    metric: 'views',
                    access_token: page.pageAccessToken,
                  })
              );
              const insData = (await insRes.json()) as {
                data?: Array<{ values?: Array<{ value?: number }> }>;
              };
              const val = insData.data?.[0]?.values?.[0]?.value;
              if (typeof val === 'number') {
                views = val;
              }
            } catch {
              // Ignore insights permission fallback
            }
          }
          return {
            id: item.id,
            title: item.caption?.trim().slice(0, 80) || 'Reel Instagram',
            thumbnail: item.thumbnail_url || item.media_url || null,
            views,
            likes: typeof item.like_count === 'number' ? item.like_count : null,
            url: item.permalink || `https://www.instagram.com/${profileData.username || page.instagramUsername || ''}/`,
            publishedAt: item.timestamp,
          };
        })
      );

      const knownViews = enrichedVideos
        .map((v) => v.views)
        .filter((n): n is number => typeof n === 'number');
      const totalViews =
        knownViews.length > 0 ? knownViews.reduce((acc, n) => acc + n, 0) : null;

      const username = profileData.username || page.instagramUsername;

      return {
        platform: 'instagram',
        connected: true,
        name: profileData.name || (username ? `@${username}` : 'Instagram'),
        handle: username ? `@${username}` : undefined,
        bio: profileData.biography?.trim().slice(0, 110) || undefined,
        avatar: profileData.profile_picture_url || page.instagramAvatar,
        profileUrl: username ? `https://www.instagram.com/${username}/` : 'https://www.instagram.com',
        videosCount:
          typeof profileData.media_count === 'number'
            ? profileData.media_count
            : enrichedVideos.length,
        followersCount:
          typeof profileData.followers_count === 'number' ? profileData.followers_count : null,
        viewsCount: totalViews,
        videos: enrichedVideos,
      };
    } catch (err) {
      return {
        platform: 'instagram',
        connected: true,
        name: page.instagramUsername ? `@${page.instagramUsername}` : 'Instagram',
        handle: page.instagramUsername ? `@${page.instagramUsername}` : undefined,
        avatar: page.instagramAvatar,
        videosCount: null,
        followersCount: null,
        viewsCount: null,
        videos: [],
        error: err instanceof Error ? err.message : 'Erro ao atualizar métricas do Instagram.',
      };
    }
  }

  async function fetchFacebookMetrics(session: SessionRecord): Promise<SocialProfileMetrics> {
    let page: MetaPageInfo;
    try {
      page = getSelectedMetaPage(session);
    } catch {
      return {
        platform: 'facebook',
        connected: false,
        name: 'Facebook',
        videosCount: null,
        followersCount: null,
        viewsCount: null,
        videos: [],
      };
    }

    try {
      const pageRes = await fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/${page.pageId}?` +
          new URLSearchParams({
            fields: 'id,name,username,about,fan_count,followers_count,link,picture.type(large){url}',
            access_token: page.pageAccessToken,
          })
      );
      const pageData = (await pageRes.json()) as {
        name?: string;
        username?: string;
        about?: string;
        fan_count?: number;
        followers_count?: number;
        link?: string;
        picture?: { data?: { url?: string } };
        error?: { message?: string };
      };
      if (!pageRes.ok) {
        throw new Error(pageData.error?.message || 'Erro ao carregar dados da Página Facebook.');
      }

      const videosRes = await fetch(
        `https://graph.facebook.com/${META_GRAPH_VERSION}/${page.pageId}/videos?` +
          new URLSearchParams({
            fields:
              'id,title,description,permalink_url,picture,thumbnails{uri,is_preferred},created_time,views,likes.summary(true)',
            limit: '9',
            access_token: page.pageAccessToken,
          })
      );
      const videosData = (await videosRes.json()) as {
        data?: Array<{
          id: string;
          title?: string;
          description?: string;
          permalink_url?: string;
          picture?: string;
          thumbnails?: { data?: Array<{ uri?: string; is_preferred?: boolean }> };
          created_time?: string;
          views?: number;
          likes?: { summary?: { total_count?: number } };
        }>;
      };

      let rawVideos = videosData.data ?? [];

      if (rawVideos.length === 0) {
        const reelsRes = await fetch(
          `https://graph.facebook.com/${META_GRAPH_VERSION}/${page.pageId}/video_reels?` +
            new URLSearchParams({
              fields: 'id,description,permalink_url,picture,created_time,views,likes.summary(true)',
              limit: '9',
              access_token: page.pageAccessToken,
            })
        );
        const reelsData = (await reelsRes.json()) as {
          data?: typeof rawVideos;
        };
        rawVideos = reelsData.data ?? [];
      }

      const videos: SocialVideoItem[] = rawVideos.slice(0, 9).map((v) => {
        const preferredThumb =
          v.thumbnails?.data?.find((t) => t.is_preferred)?.uri ||
          v.thumbnails?.data?.[0]?.uri ||
          v.picture ||
          null;
        const permalink = v.permalink_url
          ? v.permalink_url.startsWith('http')
            ? v.permalink_url
            : `https://www.facebook.com${v.permalink_url}`
          : `https://www.facebook.com/${page.pageId}/videos/${v.id}/`;
        return {
          id: v.id,
          title: (v.title || v.description || 'Vídeo Facebook').trim().slice(0, 80),
          thumbnail: preferredThumb,
          views: typeof v.views === 'number' ? v.views : null,
          likes:
            typeof v.likes?.summary?.total_count === 'number'
              ? v.likes.summary.total_count
              : null,
          url: permalink,
          publishedAt: v.created_time,
        };
      });

      const knownViews = videos
        .map((v) => v.views)
        .filter((n): n is number => typeof n === 'number');
      const totalViews =
        knownViews.length > 0 ? knownViews.reduce((acc, n) => acc + n, 0) : null;

      return {
        platform: 'facebook',
        connected: true,
        name: pageData.name || page.pageName,
        handle: pageData.username ? `@${pageData.username}` : undefined,
        bio: pageData.about?.trim().slice(0, 110) || undefined,
        avatar: pageData.picture?.data?.url || page.pageAvatar,
        profileUrl: pageData.link || `https://www.facebook.com/${page.pageId}`,
        videosCount: videos.length,
        followersCount:
          typeof pageData.followers_count === 'number'
            ? pageData.followers_count
            : typeof pageData.fan_count === 'number'
              ? pageData.fan_count
              : null,
        viewsCount: totalViews,
        videos,
      };
    } catch (err) {
      return {
        platform: 'facebook',
        connected: true,
        name: page.pageName,
        avatar: page.pageAvatar,
        videosCount: null,
        followersCount: null,
        viewsCount: null,
        videos: [],
        error: err instanceof Error ? err.message : 'Erro ao atualizar métricas do Facebook.',
      };
    }
  }

  app.get('/api/social/metrics', async (req, res) => {
    const session = getOrCreateSession(req, res, false);
    if (!session) {
      res.json({
        updatedAt: Date.now(),
        profiles: {
          youtube: {
            platform: 'youtube',
            connected: false,
            name: 'YouTube',
            videosCount: null,
            followersCount: null,
            viewsCount: null,
            videos: [],
          },
          instagram: {
            platform: 'instagram',
            connected: false,
            name: 'Instagram',
            videosCount: null,
            followersCount: null,
            viewsCount: null,
            videos: [],
          },
          facebook: {
            platform: 'facebook',
            connected: false,
            name: 'Facebook',
            videosCount: null,
            followersCount: null,
            viewsCount: null,
            videos: [],
          },
        },
      });
      return;
    }

    await maybeRefreshMetaLongLivedToken(session);

    const [youtube, instagram, facebook] = await Promise.all([
      fetchYouTubeMetrics(session),
      fetchInstagramMetrics(session),
      fetchFacebookMetrics(session),
    ]);

    res.json({
      updatedAt: Date.now(),
      profiles: { youtube, instagram, facebook },
    });
  });
}

