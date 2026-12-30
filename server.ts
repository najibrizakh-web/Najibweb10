import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { GoogleGenAI } from '@google/genai';
import type { AppItem, Category } from './src/types.ts';
import { DEFAULT_APPS } from './src/constants.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Support running either from workspace root (tsx server.ts) or dist-server/server.mjs
const PROJECT_ROOT = path.basename(__dirname) === 'dist-server' ? path.resolve(__dirname, '..') : __dirname;

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = path.join(PROJECT_ROOT, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const APPS_FILE = path.join(DATA_DIR, 'apps.json');
const ADMIN_AUTH_FILE = path.join(DATA_DIR, 'admin-auth.json');

// Ephemeral fallback avoids any predictable hardcoded secret when SESSION_SECRET is unset
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

if (!process.env.SESSION_SECRET) {
  console.warn(
    '[auth] SESSION_SECRET is not set. Using an ephemeral in-memory secret; admin sessions will reset on restart.'
  );
}

const VALID_CATEGORIES = new Set<Category>(['AI', 'Security', 'Gaming', 'Earning', 'Iconic']);
const SAFE_STORAGE_KEY_RE = /^(icons|apks)\/[A-Za-z0-9._-]+$/;
const SAFE_HTTP_URL_RE = /^https?:\/\/.+/i;
const MAX_ICON_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_APK_BYTES = 250 * 1024 * 1024; // 250 MB
const MULTIPART_PART_SIZE = 8 * 1024 * 1024; // 8 MB (above 5MB R2 min, below 32MB proxy limit)
const MAX_PART_BYTES = 16 * 1024 * 1024; // 16 MB hard cap per part request
const APK_UPLOAD_CONTENT_TYPE = 'application/octet-stream';

const ALLOWED_ORIGINS = new Set(
  (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
);

// --- Salted scrypt password hashing ---
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, saltHex, hashHex] = parts;
  if (!saltHex || !hashHex) return false;
  try {
    const expected = Buffer.from(hashHex, 'hex');
    const derived = crypto.scryptSync(password, saltHex, expected.length);
    return expected.length === derived.length && crypto.timingSafeEqual(expected, derived);
  } catch {
    return false;
  }
}

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value).digest();
}

function safeEqualString(a: string, b: string): boolean {
  return crypto.timingSafeEqual(sha256Buffer(a), sha256Buffer(b));
}

interface AdminCredentialConfig {
  configured: boolean;
  source: 'env-hash' | 'env-password' | 'setup-file' | 'none';
  username?: string;
  passwordHash?: string;
}

function stripWrappingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function normalizeScryptHash(raw: string): string {
  const cleaned = stripWrappingQuotes(raw).replace(/^ADMIN_PASSWORD_HASH=/i, '').trim();
  return stripWrappingQuotes(cleaned);
}

function isValidScryptHash(value: string): boolean {
  return /^scrypt\$[0-9a-f]+\$[0-9a-f]+$/i.test(value);
}

// Hash env plain password once at startup so no plain password lingers in comparisons
const ENV_ADMIN_USERNAME = stripWrappingQuotes(process.env.ADMIN_USERNAME || '');
const ENV_ADMIN_PASSWORD_HASH = normalizeScryptHash(process.env.ADMIN_PASSWORD_HASH || '');
const ENV_ADMIN_HASH_IS_VALID = ENV_ADMIN_PASSWORD_HASH
  ? isValidScryptHash(ENV_ADMIN_PASSWORD_HASH)
  : null;
const ENV_ADMIN_PASSWORD_RAW = stripWrappingQuotes(process.env.ADMIN_PASSWORD || '');
const ENV_DERIVED_HASH =
  (!ENV_ADMIN_PASSWORD_HASH || !ENV_ADMIN_HASH_IS_VALID) && ENV_ADMIN_PASSWORD_RAW
    ? hashPassword(ENV_ADMIN_PASSWORD_RAW)
    : '';

if (ENV_ADMIN_PASSWORD_HASH && !ENV_ADMIN_HASH_IS_VALID) {
  console.warn(
    '[auth] ADMIN_PASSWORD_HASH is set but not in valid scrypt$<saltHex>$<hashHex> format. Generate it with: npm run hash:password'
  );
}

if ((ENV_ADMIN_PASSWORD_HASH || ENV_ADMIN_PASSWORD_RAW) && !ENV_ADMIN_USERNAME) {
  console.warn('[auth] ADMIN_PASSWORD/ADMIN_PASSWORD_HASH is set without ADMIN_USERNAME.');
}

async function resolveAdminCredentials(): Promise<AdminCredentialConfig> {
  if (ENV_ADMIN_USERNAME && ENV_ADMIN_PASSWORD_HASH && ENV_ADMIN_HASH_IS_VALID) {
    return {
      configured: true,
      source: 'env-hash',
      username: ENV_ADMIN_USERNAME,
      passwordHash: ENV_ADMIN_PASSWORD_HASH,
    };
  }
  if (ENV_ADMIN_USERNAME && ENV_DERIVED_HASH) {
    return {
      configured: true,
      source: 'env-password',
      username: ENV_ADMIN_USERNAME,
      passwordHash: ENV_DERIVED_HASH,
    };
  }
  try {
    const raw = await fs.readFile(ADMIN_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.username === 'string' &&
      parsed.username.trim() &&
      typeof parsed.passwordHash === 'string' &&
      parsed.passwordHash.startsWith('scrypt$')
    ) {
      return {
        configured: true,
        source: 'setup-file',
        username: parsed.username.trim(),
        passwordHash: parsed.passwordHash,
      };
    }
  } catch {
    // Not claimed yet
  }
  return { configured: false, source: 'none' };
}

// --- Per-IP in-memory rate limiter for auth endpoints ---
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 8;
const rateBuckets = new Map<string, number[]>();

function checkAuthRateLimit(req: Request, res: Response): boolean {
  const ip = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 100);
  const now = Date.now();
  const timestamps = (rateBuckets.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_ATTEMPTS) {
    const oldest = timestamps[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    res.status(429).json({
      error: 'Too many authentication attempts. Please try again in a few minutes.',
    });
    return false;
  }
  timestamps.push(now);
  rateBuckets.set(ip, timestamps);
  return true;
}

function clearAuthRateLimit(req: Request): void {
  const ip = (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 100);
  rateBuckets.delete(ip);
}

// --- Bearer token signing ---
function signToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: username,
      role: 'admin',
      exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): { sub: string; role: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!decoded || decoded.role !== 'admin' || typeof decoded.exp !== 'number' || decoded.exp < Date.now()) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice('Bearer '.length).trim();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const session = verifyToken(token);
  if (!session) {
    res.status(401).json({ error: 'Invalid or expired session' });
    return;
  }
  next();
}

// --- Cloudflare R2 S3 client (server-side credentials only) ---
const R2_ACCOUNT_ID = stripWrappingQuotes(process.env.R2_ACCOUNT_ID || '')
  .replace(/^https?:\/\//i, '')
  .replace(/\.r2\.cloudflarestorage\.com.*$/i, '')
  .trim();
const R2_ACCESS_KEY_ID = stripWrappingQuotes(process.env.R2_ACCESS_KEY_ID || '');
const R2_SECRET_ACCESS_KEY = stripWrappingQuotes(process.env.R2_SECRET_ACCESS_KEY || '');
const R2_BUCKET_NAME = stripWrappingQuotes(process.env.R2_BUCKET_NAME || '');
const R2_PUBLIC_URL = stripWrappingQuotes(process.env.R2_PUBLIC_URL || '').replace(/\/+$/, '');

const R2_CONFIGURED = Boolean(
  R2_ACCOUNT_ID && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY && R2_BUCKET_NAME && R2_PUBLIC_URL
);

const r2Client = R2_CONFIGURED
  ? new S3Client({
      region: 'auto',
      endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: R2_ACCESS_KEY_ID,
        secretAccessKey: R2_SECRET_ACCESS_KEY,
      },
      // Avoid automatic x-amz-checksum-* query params/headers that break R2 presigned PUTs and CORS
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
      forcePathStyle: true,
    })
  : null;

function formatR2Error(err: unknown): { status: number; message: string } {
  const e = err as { name?: string; message?: string; $metadata?: { httpStatusCode?: number } };
  const httpStatus = Number(e?.$metadata?.httpStatusCode);
  const status = Number.isFinite(httpStatus) && httpStatus >= 400 && httpStatus < 600 ? httpStatus : 502;
  const code = typeof e?.name === 'string' && e.name !== 'Error' ? e.name : 'StorageError';
  const detail =
    typeof e?.message === 'string' && e.message.trim()
      ? e.message.trim().slice(0, 180)
      : 'R2 storage request failed';
  return { status, message: `${code} (HTTP ${status}): ${detail}` };
}

function buildApkStorageKey(fileName: string): { key: string; baseSlug: string } {
  const baseSlug =
    fileName
      .toLowerCase()
      .replace(/\.apk$/i, '')
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'app';
  return {
    key: `apks/${Date.now()}-${crypto.randomBytes(6).toString('hex')}-${baseSlug}.apk`,
    baseSlug,
  };
}

function isSafeApkKey(value: unknown): value is string {
  return typeof value === 'string' && /^apks\/[A-Za-z0-9._-]+$/.test(value) && !value.includes('..');
}

function readRawBodyWithLimit(req: Request, maxBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      reject(err);
    };

    req.on('data', (chunk: Buffer | string) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > maxBytes) {
        fail(new Error(`Chunk exceeds maximum allowed size (${Math.round(maxBytes / (1024 * 1024))} MB).`));
        req.destroy();
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks, total));
    });
    req.on('error', (err) => fail(err));
  });
}

function isValidHttpUrl(url: string): boolean {
  if (!SAFE_HTTP_URL_RE.test(url)) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function hasValidImageSignature(buffer: Buffer, ext: string): boolean {
  if (buffer.length < 12) return false;
  if (ext === 'png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (ext === 'jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === 'gif') {
    const header = buffer.subarray(0, 6).toString('ascii');
    return header === 'GIF87a' || header === 'GIF89a';
  }
  if (ext === 'webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

async function ensureAppsFile(): Promise<AppItem[]> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(APPS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Seed initial local fallback file if missing or unreadable
  }
  await fs.writeFile(APPS_FILE, JSON.stringify(DEFAULT_APPS, null, 2), 'utf8');
  return DEFAULT_APPS;
}

async function saveAppsFile(apps: AppItem[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(APPS_FILE, JSON.stringify(apps, null, 2), 'utf8');
}

async function startServer() {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline response hardening headers
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

    const origin = req.headers.origin;
    if (origin && ALLOWED_ORIGINS.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
    }
    next();
  });

  app.use(express.json({ limit: '8mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR));

  // Public: Health check (exposes no credentials or internal paths)
  app.get('/api/health', async (_req: Request, res: Response) => {
    const creds = await resolveAdminCredentials();
    res.json({
      ok: true,
      storage: {
        r2Configured: R2_CONFIGURED,
      },
      auth: {
        configured: creds.configured,
        source: creds.source,
        hashFormatValid: ENV_ADMIN_HASH_IS_VALID,
      },
    });
  });

  // Public: Fetch legacy/backup apps JSON (used for one-time Firestore migration or fallback)
  app.get('/api/apps', async (_req: Request, res: Response) => {
    try {
      const apps = await ensureAppsFile();
      res.json({ apps });
    } catch {
      res.status(500).json({ error: 'Failed to load apps' });
    }
  });

  // Public: Check whether admin credentials are configured
  app.get('/api/admin/status', async (_req: Request, res: Response) => {
    const creds = await resolveAdminCredentials();
    res.json({ configured: creds.configured });
  });

  // One-time first-run admin setup (disabled permanently once env vars or claimed hash exist)
  app.post('/api/admin/setup', async (req: Request, res: Response) => {
    if (!checkAuthRateLimit(req, res)) return;
    const creds = await resolveAdminCredentials();
    if (creds.configured) {
      res.status(409).json({ error: 'Admin account is already configured.' });
      return;
    }

    const { username, password } = req.body ?? {};
    const cleanUser = typeof username === 'string' ? username.trim() : '';
    if (!cleanUser || cleanUser.length < 3 || cleanUser.length > 64) {
      res.status(400).json({ error: 'Username must be between 3 and 64 characters.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const passwordHash = hashPassword(password);
      await fs.writeFile(
        ADMIN_AUTH_FILE,
        JSON.stringify(
          {
            username: cleanUser,
            passwordHash,
            createdAt: new Date().toISOString(),
          },
          null,
          2
        ),
        { encoding: 'utf8', mode: 0o600 }
      );
      clearAuthRateLimit(req);
      const token = signToken(cleanUser);
      res.status(201).json({ authenticated: true, username: cleanUser, token });
    } catch {
      res.status(500).json({ error: 'Failed to save admin credentials.' });
    }
  });

  // Admin: Login with salted scrypt verification
  app.post('/api/admin/login', async (req: Request, res: Response) => {
    if (!checkAuthRateLimit(req, res)) return;
    const creds = await resolveAdminCredentials();
    if (!creds.configured || !creds.username || !creds.passwordHash) {
      res.status(503).json({
        error: 'Admin credentials are not configured yet. Complete first-run setup or set ADMIN_USERNAME and ADMIN_PASSWORD_HASH.',
      });
      return;
    }

    const { username, password } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Username and password are required' });
      return;
    }

    const userMatch = safeEqualString(username.trim().toLowerCase(), creds.username.trim().toLowerCase());
    const passMatch = verifyPassword(password, creds.passwordHash);

    if (!userMatch || !passMatch) {
      res.status(401).json({ error: 'Invalid username or password' });
      return;
    }

    clearAuthRateLimit(req);
    const token = signToken(creds.username);
    res.json({ authenticated: true, username: creds.username, token });
  });

  // Admin: Verify session
  app.get('/api/admin/session', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    const session = token ? verifyToken(token) : null;
    if (!session) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({ authenticated: true, username: session.sub });
  });

  // Admin Protected: Upload custom app icon image to Cloudflare R2 (or local dev fallback)
  app.post('/api/upload-icon', requireAdmin, async (req: Request, res: Response) => {
    try {
      const { dataUrl } = req.body ?? {};
      if (typeof dataUrl !== 'string') {
        res.status(400).json({ error: 'Image file data is required' });
        return;
      }

      const match = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!match) {
        res.status(400).json({ error: 'Unsupported image format. Please use PNG, JPG, WEBP, or GIF.' });
        return;
      }

      const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > MAX_ICON_BYTES) {
        res.status(400).json({ error: 'Icon image must be 5MB or smaller.' });
        return;
      }
      if (!hasValidImageSignature(buffer, ext)) {
        res.status(400).json({ error: 'File content does not match the declared image type.' });
        return;
      }

      const fileName = `icon-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
      const mimeType = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;

      if (r2Client && R2_CONFIGURED) {
        const key = `icons/${fileName}`;
        await r2Client.send(
          new PutObjectCommand({
            Bucket: R2_BUCKET_NAME,
            Key: key,
            Body: buffer,
            ContentType: mimeType,
            CacheControl: 'public, max-age=31536000, immutable',
          })
        );
        res.status(201).json({
          url: `${R2_PUBLIC_URL}/${key}`,
          key,
          storage: 'r2',
        });
        return;
      }

      if (IS_PROD) {
        res.status(503).json({
          error:
            'Cloudflare R2 is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, and R2_PUBLIC_URL.',
        });
        return;
      }

      await fs.mkdir(UPLOADS_DIR, { recursive: true });
      await fs.writeFile(path.join(UPLOADS_DIR, fileName), buffer);
      res.status(201).json({
        url: `/uploads/${fileName}`,
        key: `icons/${fileName}`,
        storage: 'local',
      });
    } catch {
      res.status(500).json({ error: 'Failed to upload icon image' });
    }
  });

  // Admin Protected: Issue a short-lived presigned Cloudflare R2 PUT URL for direct .apk upload
  app.post('/api/upload-apk-url', requireAdmin, async (req: Request, res: Response) => {
    if (!r2Client || !R2_CONFIGURED) {
      res.status(503).json({
        error:
          'Cloudflare R2 is not configured for direct APK uploads yet. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, and R2_PUBLIC_URL in your server environment, or paste an external Download Link.',
      });
      return;
    }

    try {
      const { fileName, sizeBytes } = req.body ?? {};
      const cleanName = typeof fileName === 'string' ? fileName.trim() : '';
      if (!cleanName || !cleanName.toLowerCase().endsWith('.apk')) {
        res.status(400).json({ error: 'Only .apk files are allowed for direct APK uploads.' });
        return;
      }

      const size = Number(sizeBytes);
      if (!Number.isFinite(size) || size <= 0 || size > MAX_APK_BYTES) {
        res.status(400).json({ error: 'APK file size must be between 1 byte and 250 MB.' });
        return;
      }

      const { key } = buildApkStorageKey(cleanName);

      // Sign ONLY Bucket, Key, and ContentType (application/octet-stream) so browser PUT headers match strictly
      // without extra unsigned/modified Content-Length or Content-Disposition signature mismatches.
      const command = new PutObjectCommand({
        Bucket: R2_BUCKET_NAME,
        Key: key,
        ContentType: APK_UPLOAD_CONTENT_TYPE,
      });

      const expiresIn = 900; // 15 minutes for larger APK uploads on slower connections
      const uploadUrl = await getSignedUrl(r2Client, command, { expiresIn });
      res.status(200).json({
        uploadUrl,
        publicUrl: `${R2_PUBLIC_URL}/${key}`,
        key,
        expiresIn,
        contentType: APK_UPLOAD_CONTENT_TYPE,
      });
    } catch (err) {
      const info = formatR2Error(err);
      res.status(info.status).json({ error: `Failed to prepare presigned upload URL: ${info.message}` });
    }
  });

  // Admin Protected: Multipart upload fallback via backend (bypasses iframe/R2 CORS & Cloud Run 32MB body cap)
  app.post('/api/upload-apk/multipart/start', requireAdmin, async (req: Request, res: Response) => {
    if (!r2Client || !R2_CONFIGURED) {
      res.status(503).json({
        error:
          'Cloudflare R2 is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, and R2_PUBLIC_URL.',
      });
      return;
    }

    try {
      const { fileName, sizeBytes } = req.body ?? {};
      const cleanName = typeof fileName === 'string' ? fileName.trim() : '';
      if (!cleanName || !cleanName.toLowerCase().endsWith('.apk')) {
        res.status(400).json({ error: 'Only .apk files are allowed.' });
        return;
      }
      const size = Number(sizeBytes);
      if (!Number.isFinite(size) || size <= 0 || size > MAX_APK_BYTES) {
        res.status(400).json({ error: 'APK file size must be between 1 byte and 250 MB.' });
        return;
      }

      const { key, baseSlug } = buildApkStorageKey(cleanName);
      const created = await r2Client.send(
        new CreateMultipartUploadCommand({
          Bucket: R2_BUCKET_NAME,
          Key: key,
          ContentType: APK_UPLOAD_CONTENT_TYPE,
          ContentDisposition: `attachment; filename="${baseSlug}.apk"`,
        })
      );

      if (!created.UploadId) {
        res.status(502).json({ error: 'R2 did not return a multipart upload ID.' });
        return;
      }

      res.status(200).json({
        uploadId: created.UploadId,
        key,
        publicUrl: `${R2_PUBLIC_URL}/${key}`,
        partSize: MULTIPART_PART_SIZE,
        contentType: APK_UPLOAD_CONTENT_TYPE,
      });
    } catch (err) {
      const info = formatR2Error(err);
      res.status(info.status).json({ error: `Failed to start server relay upload: ${info.message}` });
    }
  });

  app.post('/api/upload-apk/multipart/part', requireAdmin, async (req: Request, res: Response) => {
    if (!r2Client || !R2_CONFIGURED) {
      res.status(503).json({ error: 'Cloudflare R2 is not configured.' });
      return;
    }

    const uploadId = typeof req.query.uploadId === 'string' ? req.query.uploadId.trim() : '';
    const key = typeof req.query.key === 'string' ? req.query.key.trim() : '';
    const partNumber = Number(req.query.partNumber);

    if (!uploadId || uploadId.length > 512) {
      res.status(400).json({ error: 'Invalid multipart uploadId.' });
      return;
    }
    if (!isSafeApkKey(key)) {
      res.status(400).json({ error: 'Invalid storage key.' });
      return;
    }
    if (!Number.isInteger(partNumber) || partNumber < 1 || partNumber > 1000) {
      res.status(400).json({ error: 'Invalid partNumber (must be an integer 1–1000).' });
      return;
    }

    try {
      const body = await readRawBodyWithLimit(req, MAX_PART_BYTES);
      if (body.length === 0) {
        res.status(400).json({ error: 'Empty upload chunk.' });
        return;
      }

      const uploaded = await r2Client.send(
        new UploadPartCommand({
          Bucket: R2_BUCKET_NAME,
          Key: key,
          UploadId: uploadId,
          PartNumber: partNumber,
          Body: body,
          ContentLength: body.length,
        })
      );

      if (!uploaded.ETag) {
        res.status(502).json({ error: `R2 did not return an ETag for part ${partNumber}.` });
        return;
      }

      res.status(200).json({ partNumber, etag: uploaded.ETag });
    } catch (err) {
      const info = formatR2Error(err);
      res.status(info.status).json({ error: `Part ${partNumber} upload failed: ${info.message}` });
    }
  });

  app.post('/api/upload-apk/multipart/complete', requireAdmin, async (req: Request, res: Response) => {
    if (!r2Client || !R2_CONFIGURED) {
      res.status(503).json({ error: 'Cloudflare R2 is not configured.' });
      return;
    }

    const { uploadId, key, parts } = req.body ?? {};
    if (typeof uploadId !== 'string' || !uploadId.trim() || uploadId.length > 512) {
      res.status(400).json({ error: 'Invalid multipart uploadId.' });
      return;
    }
    if (!isSafeApkKey(key)) {
      res.status(400).json({ error: 'Invalid storage key.' });
      return;
    }
    if (!Array.isArray(parts) || parts.length === 0 || parts.length > 1000) {
      res.status(400).json({ error: 'Missing uploaded parts list.' });
      return;
    }

    const validParts: Array<{ PartNumber: number; ETag: string }> = [];
    for (const p of parts) {
      const num = Number(p?.partNumber);
      const etag = typeof p?.etag === 'string' ? p.etag.trim() : '';
      if (!Number.isInteger(num) || num < 1 || num > 1000 || !etag) {
        res.status(400).json({ error: 'Invalid part metadata in complete request.' });
        return;
      }
      validParts.push({ PartNumber: num, ETag: etag });
    }
    validParts.sort((a, b) => a.PartNumber - b.PartNumber);

    try {
      await r2Client.send(
        new CompleteMultipartUploadCommand({
          Bucket: R2_BUCKET_NAME,
          Key: key,
          UploadId: uploadId.trim(),
          MultipartUpload: { Parts: validParts },
        })
      );
      res.status(200).json({
        url: `${R2_PUBLIC_URL}/${key}`,
        key,
        storage: 'r2',
      });
    } catch (err) {
      const info = formatR2Error(err);
      res.status(info.status).json({ error: `Failed to finalize APK upload: ${info.message}` });
    }
  });

  app.post('/api/upload-apk/multipart/abort', requireAdmin, async (req: Request, res: Response) => {
    if (!r2Client || !R2_CONFIGURED) {
      res.json({ aborted: false });
      return;
    }
    const { uploadId, key } = req.body ?? {};
    if (typeof uploadId !== 'string' || !uploadId.trim() || !isSafeApkKey(key)) {
      res.status(400).json({ error: 'Invalid abort parameters.' });
      return;
    }
    try {
      await r2Client.send(
        new AbortMultipartUploadCommand({
          Bucket: R2_BUCKET_NAME,
          Key: key,
          UploadId: uploadId.trim(),
        })
      );
      res.json({ aborted: true });
    } catch {
      res.json({ aborted: false });
    }
  });

  // Admin Protected: Delete an uploaded icon or APK object from R2 (or local dev uploads)
  app.post('/api/storage/delete', requireAdmin, async (req: Request, res: Response) => {
    const { key } = req.body ?? {};
    if (typeof key !== 'string' || !SAFE_STORAGE_KEY_RE.test(key) || key.includes('..')) {
      res.status(400).json({ error: 'Invalid storage key' });
      return;
    }

    try {
      if (r2Client && R2_CONFIGURED) {
        await r2Client.send(
          new DeleteObjectCommand({
            Bucket: R2_BUCKET_NAME,
            Key: key,
          })
        );
        res.json({ deleted: true, storage: 'r2' });
        return;
      }

      if (!IS_PROD && key.startsWith('icons/')) {
        const fileName = key.slice('icons/'.length);
        const resolved = path.resolve(UPLOADS_DIR, fileName);
        if (resolved.startsWith(`${path.resolve(UPLOADS_DIR)}${path.sep}`)) {
          await fs.unlink(resolved).catch(() => undefined);
        }
        res.json({ deleted: true, storage: 'local' });
        return;
      }

      res.json({ deleted: false, storage: 'unconfigured' });
    } catch {
      res.status(500).json({ error: 'Failed to remove stored file' });
    }
  });

  // Admin Protected: Legacy local JSON endpoints preserved for compatibility
  app.post('/api/apps', requireAdmin, async (req: Request, res: Response) => {
    try {
      const body = req.body ?? {};
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const category = body.category as Category;

      if (!name) {
        res.status(400).json({ error: 'App name is required' });
        return;
      }
      if (!VALID_CATEGORIES.has(category)) {
        res.status(400).json({ error: 'Invalid app category' });
        return;
      }

      const rawIconImage = typeof body.iconImage === 'string' ? body.iconImage.trim() : '';
      const safeIconImage =
        (rawIconImage.startsWith('/uploads/') && !rawIconImage.includes('..')) || isValidHttpUrl(rawIconImage)
          ? rawIconImage
          : undefined;

      const rawDownloadUrl = typeof body.downloadUrl === 'string' ? body.downloadUrl.trim() : '';
      const safeDownloadUrl = rawDownloadUrl && isValidHttpUrl(rawDownloadUrl) ? rawDownloadUrl : undefined;

      const ratingNum = Math.min(5, Math.max(1, Number(body.rating) || 4.8));
      const newApp: AppItem = {
        id: `custom-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        name: name.toUpperCase().slice(0, 100),
        category,
        rating: Number(ratingNum.toFixed(1)),
        downloads:
          typeof body.downloads === 'string' && body.downloads.trim()
            ? body.downloads.trim().slice(0, 40)
            : '1.0K',
        icon: typeof body.icon === 'string' && body.icon.trim() ? body.icon.trim().slice(0, 60) : 'apps',
        iconImage: safeIconImage,
        gradient:
          typeof body.gradient === 'string' && body.gradient.trim()
            ? body.gradient.trim().slice(0, 120)
            : 'from-blue-600 to-cyan-400',
        iconColor:
          typeof body.iconColor === 'string' && body.iconColor.trim()
            ? body.iconColor.trim().slice(0, 80)
            : 'text-white',
        version:
          typeof body.version === 'string' && body.version.trim()
            ? body.version.trim().slice(0, 40)
            : '1.0.0',
        size:
          typeof body.size === 'string' && body.size.trim() ? body.size.trim().slice(0, 40) : '32 MB',
        description:
          typeof body.description === 'string' && body.description.trim()
            ? body.description.trim().slice(0, 1500)
            : `${name} — curated ${category} protocol optimized for high-speed performance.`,
        downloadUrl: safeDownloadUrl,
      };

      const apps = await ensureAppsFile();
      const updated = [newApp, ...apps];
      await saveAppsFile(updated);

      res.status(201).json({ app: newApp, apps: updated });
    } catch {
      res.status(500).json({ error: 'Failed to publish app' });
    }
  });

  app.delete('/api/apps/:id', requireAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const apps = await ensureAppsFile();
      const updated = apps.filter((item) => item.id !== id);
      await saveAppsFile(updated);
      res.json({ apps: updated });
    } catch {
      res.status(500).json({ error: 'Failed to remove app' });
    }
  });

  app.post('/api/apps/reset', requireAdmin, async (_req: Request, res: Response) => {
    try {
      await saveAppsFile(DEFAULT_APPS);
      res.json({ apps: DEFAULT_APPS });
    } catch {
      res.status(500).json({ error: 'Failed to restore default apps' });
    }
  });

  // --- Server-side Gemini AI Assistant (GEMINI_API_KEY stays strictly on server) ---
  function getGeminiClient(): GoogleGenAI | null {
    const key = process.env.GEMINI_API_KEY?.trim();
    if (!key) return null;
    return new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }

  // Admin Protected: Generate promo banner title, subtitle, and badge from a product image
  app.post('/api/ai/banner-copy', requireAdmin, async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
      });
      return;
    }

    try {
      const { dataUrl, imageUrl, hint } = req.body ?? {};
      let mimeType = '';
      let base64Data = '';

      if (typeof dataUrl === 'string' && dataUrl.length > 0) {
        const match = /^data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
        if (!match) {
          res.status(400).json({ error: 'Unsupported image format. Use PNG, JPG, WEBP, or GIF.' });
          return;
        }
        mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
        base64Data = match[2];
        const estimatedBytes = Math.floor((base64Data.length * 3) / 4);
        if (estimatedBytes > MAX_ICON_BYTES) {
          res.status(413).json({ error: 'Image must be 5 MB or smaller.' });
          return;
        }
      } else if (typeof imageUrl === 'string' && /^\/(uploads|assets)\/[A-Za-z0-9._/-]+$/.test(imageUrl) && !imageUrl.includes('..')) {
        const filePath = imageUrl.startsWith('/uploads/')
          ? path.join(UPLOADS_DIR, path.basename(imageUrl))
          : path.join(PROJECT_ROOT, 'public', imageUrl.slice(1));
        const buf = await fs.readFile(filePath);
        if (buf.length > MAX_ICON_BYTES) {
          res.status(413).json({ error: 'Image must be 5 MB or smaller.' });
          return;
        }
        const ext = path.extname(filePath).toLowerCase();
        mimeType =
          ext === '.png'
            ? 'image/png'
            : ext === '.webp'
            ? 'image/webp'
            : ext === '.gif'
            ? 'image/gif'
            : 'image/jpeg';
        base64Data = buf.toString('base64');
      } else {
        res.status(400).json({ error: 'Please upload a product image first before generating with AI.' });
        return;
      }

      const cleanHint = typeof hint === 'string' ? hint.trim().slice(0, 200) : '';
      const prompt = [
        'Inspect this product photo carefully and write concise, attractive marketplace banner copy.',
        'Keep the title short (3-6 words), punchy, and accurate to what is visible in the photo.',
        'Keep the subtitle to 1 short line (6-12 words) highlighting the key style, features, or material.',
        'Pick a short uppercase badge (1 word, e.g. SPONSORED, FEATURED, NEW, HOT).',
        'Do not invent prices, fake discounts, or brand names not visible in the image.',
        cleanHint ? `Owner hint: ${cleanHint}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: base64Data,
          },
          {
            type: 'text',
            text: prompt,
          },
        ],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Short punchy banner headline (3-6 words).' },
              subtitle: { type: 'string', description: 'One concise tagline describing the product.' },
              badge: { type: 'string', description: 'Short uppercase label such as SPONSORED, FEATURED, or NEW.' },
            },
            required: ['title', 'subtitle', 'badge'],
          },
        },
      });

      const rawText = interaction.output_text?.trim() || '';
      const parsed = JSON.parse(rawText);
      res.json({
        title: String(parsed.title || '').trim().slice(0, 120),
        subtitle: String(parsed.subtitle || '').trim().slice(0, 300),
        badge: String(parsed.badge || 'SPONSORED').trim().slice(0, 30).toUpperCase(),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI banner copy generation failed.';
      console.error('[ai/banner-copy]', message);
      res.status(502).json({ error: message });
    }
  });

  // Admin Protected: Look up live Google Play Store app details via Gemini + Google Search grounding
  app.post('/api/ai/playstore-info', requireAdmin, async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
      });
      return;
    }

    const { url } = req.body ?? {};
    const rawUrl = typeof url === 'string' ? url.trim() : '';
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Please paste a valid Google Play Store link.' });
      return;
    }

    if (
      parsedUrl.protocol !== 'https:' ||
      !/(^|\.)play\.google\.com$/i.test(parsedUrl.hostname)
    ) {
      res.status(400).json({ error: 'Link must be from https://play.google.com/store/apps/...' });
      return;
    }

    const packageId = parsedUrl.searchParams.get('id')?.trim() || '';
    if (!packageId || !/^[A-Za-z0-9._-]+$/.test(packageId)) {
      res.status(400).json({ error: 'Could not find a valid app package id (?id=...) in that Play Store link.' });
      return;
    }

    try {
      const canonicalPlayUrl = `https://play.google.com/store/apps/details?id=${encodeURIComponent(packageId)}`;
      const prompt = [
        `Search the web for the official Android app with Google Play package ID "${packageId}" (${canonicalPlayUrl}).`,
        'Return accurate, real details found in search results:',
        '- name: official app name',
        '- category: pick the single closest marketplace category from ONLY: AI, Security, Gaming, Earning, Iconic',
        '- version: latest Android version string if found (e.g. "2.4.1"), else empty string',
        '- size: Android APK/app size formatted cleanly (e.g. "48 MB"), else empty string',
        '- downloads: Google Play install count label (e.g. "10M+", "500K+"), else empty string',
        '- rating: star rating number between 1.0 and 5.0 (default 4.5 if unavailable)',
        '- description: concise 2-3 sentence summary of what the app does (plain text, no markdown)',
        '- icon: one fitting Google Material Symbols Rounded name (e.g. psychology, shield_lock, sports_esports, payments, apps, auto_awesome)',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        tools: [{ type: 'google_search' }],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              category: { type: 'string', enum: ['AI', 'Security', 'Gaming', 'Earning', 'Iconic'] },
              version: { type: 'string' },
              size: { type: 'string' },
              downloads: { type: 'string' },
              rating: { type: 'number' },
              description: { type: 'string' },
              icon: { type: 'string' },
            },
            required: ['name', 'category', 'version', 'size', 'downloads', 'rating', 'description', 'icon'],
          },
        },
      });

      const rawText = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(rawText);

      const sources: Array<{ url: string; title?: string }> = [];
      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (ann.type === 'url_citation' && ann.url) {
                  if (!sources.some((s) => s.url === ann.url)) {
                    sources.push({ url: ann.url, title: ann.title });
                  }
                }
              }
            }
          }
        }
      }

      const category = VALID_CATEGORIES.has(parsed.category) ? parsed.category : 'Iconic';
      const ratingNum = Math.min(5, Math.max(1, Number(parsed.rating) || 4.5));

      res.json({
        data: {
          name: String(parsed.name || packageId).trim().slice(0, 100),
          category,
          version: String(parsed.version || '').trim().slice(0, 40),
          size: String(parsed.size || '').trim().slice(0, 40),
          downloads: String(parsed.downloads || '').trim().slice(0, 40),
          rating: Number(ratingNum.toFixed(1)),
          description: String(parsed.description || '').trim().slice(0, 1500),
          icon: String(parsed.icon || 'apps').trim().toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 40) || 'apps',
          downloadUrl: canonicalPlayUrl,
        },
        sources: sources.slice(0, 5),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to fetch Play Store app details.';
      console.error('[ai/playstore-info]', message);
      res.status(502).json({ error: message });
    }
  });

  // Serve /ads.txt directly as plain text before Vite middleware / SPA fallback
  app.get('/ads.txt', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.status(200).send('google.com, pub-7258496817211339, DIRECT, f08c47fec0942fa0');
  });

  // Vite middleware in dev, static serving in production
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    // Vite 8's /@vite/client still calls transport.connect(...) even with hmr/ws disabled,
    // which causes "WebSocket closed without opened." behind the preview reverse proxy.
    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          return next();
        }
        const patched = result.code
          .replace(
            /\btransport\.connect\(createHMRHandler\(handleMessage\)\);?/g,
            '/* HMR WebSocket disabled */'
          )
          .replace(
            /throw new SendBeforeConnectError\("send was called before connect"\)/g,
            'return'
          );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(patched);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(PROJECT_ROOT, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `Server listening on http://0.0.0.0:${PORT} (R2: ${R2_CONFIGURED ? 'configured' : 'not configured'})`
    );
  });
}

startServer();
