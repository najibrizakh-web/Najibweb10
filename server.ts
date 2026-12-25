import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import type { AppItem, Category } from './src/types.ts';
import { DEFAULT_APPS } from './src/constants.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const APPS_FILE = path.join(DATA_DIR, 'apps.json');

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Najibweb';
const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  crypto.createHash('sha256').update(`${ADMIN_USERNAME}:${ADMIN_PASSWORD}:najib-market`).digest('hex');

const VALID_CATEGORIES = new Set<Category>(['AI', 'Security', 'Gaming', 'Earning', 'Iconic']);

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value).digest();
}

function safeEqual(a: string, b: string): boolean {
  return crypto.timingSafeEqual(sha256Buffer(a), sha256Buffer(b));
}

function signToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: username,
      role: 'admin',
      exp: Date.now() + 1000 * 60 * 60 * 24, // 24 hours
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

async function ensureAppsFile(): Promise<AppItem[]> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(APPS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Seed initial apps file if missing or unreadable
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
  app.use(express.json({ limit: '8mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR));

  // Public: Fetch marketplace apps
  app.get('/api/apps', async (_req: Request, res: Response) => {
    try {
      const apps = await ensureAppsFile();
      res.json({ apps });
    } catch {
      res.status(500).json({ error: 'Failed to load apps' });
    }
  });

  // Admin: Login
  app.post('/api/admin/login', (req: Request, res: Response) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Username and password are required' });
      return;
    }

    const userMatch = safeEqual(username.trim().toLowerCase(), ADMIN_USERNAME.trim().toLowerCase());
    const passMatch = safeEqual(password, ADMIN_PASSWORD);

    if (!userMatch || !passMatch) {
      res.status(401).json({ error: 'Invalid username or password' });
      return;
    }

    const token = signToken(ADMIN_USERNAME);
    res.json({ authenticated: true, username: ADMIN_USERNAME, token });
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

  // Admin Protected: Upload custom app icon image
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
      if (buffer.length > 5 * 1024 * 1024) {
        res.status(400).json({ error: 'Icon image must be 5MB or smaller.' });
        return;
      }

      await fs.mkdir(UPLOADS_DIR, { recursive: true });
      const fileName = `icon-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
      await fs.writeFile(path.join(UPLOADS_DIR, fileName), buffer);

      res.status(201).json({ url: `/uploads/${fileName}` });
    } catch {
      res.status(500).json({ error: 'Failed to upload icon image' });
    }
  });

  // Admin Protected: Add new app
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
        rawIconImage.startsWith('/uploads/') || rawIconImage.startsWith('https://')
          ? rawIconImage
          : undefined;

      const ratingNum = Math.min(5, Math.max(1, Number(body.rating) || 4.8));
      const newApp: AppItem = {
        id: `custom-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        name: name.toUpperCase(),
        category,
        rating: Number(ratingNum.toFixed(1)),
        downloads: typeof body.downloads === 'string' && body.downloads.trim() ? body.downloads.trim() : '1.0K',
        icon: typeof body.icon === 'string' && body.icon.trim() ? body.icon.trim() : 'apps',
        iconImage: safeIconImage,
        gradient:
          typeof body.gradient === 'string' && body.gradient.trim()
            ? body.gradient.trim()
            : 'from-blue-600 to-cyan-400',
        iconColor:
          typeof body.iconColor === 'string' && body.iconColor.trim() ? body.iconColor.trim() : 'text-white',
        version: typeof body.version === 'string' && body.version.trim() ? body.version.trim() : '1.0.0',
        size: typeof body.size === 'string' && body.size.trim() ? body.size.trim() : '32 MB',
        description:
          typeof body.description === 'string' && body.description.trim()
            ? body.description.trim()
            : `${name} — curated ${category} protocol optimized for high-speed performance.`,
        downloadUrl:
          typeof body.downloadUrl === 'string' && body.downloadUrl.trim() ? body.downloadUrl.trim() : undefined,
      };

      const apps = await ensureAppsFile();
      const updated = [newApp, ...apps];
      await saveAppsFile(updated);

      res.status(201).json({ app: newApp, apps: updated });
    } catch {
      res.status(500).json({ error: 'Failed to publish app' });
    }
  });

  // Admin Protected: Delete app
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

  // Admin Protected: Restore defaults
  app.post('/api/apps/reset', requireAdmin, async (_req: Request, res: Response) => {
    try {
      await saveAppsFile(DEFAULT_APPS);
      res.json({ apps: DEFAULT_APPS });
    } catch {
      res.status(500).json({ error: 'Failed to restore default apps' });
    }
  });

  // Vite middleware in dev, static serving in production
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
