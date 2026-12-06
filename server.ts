import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  flushCloudSync,
  hashPassword,
  initializeStore,
  isValidSafeImageUrl,
  readStore,
  slugify,
  UPLOADS_DIR,
  verifyEnvPasscode,
  verifyPasswordAgainstRecord,
  writeStore,
} from './server/store.ts';
import { queueCloudUploadSync } from './server/cloudSync.ts';
import { collectProjectSourceEntries, createZipBuffer } from './server/zip.ts';
import { publishProjectToGitHub } from './server/github.ts';
import type { Category, Product, ShopSettings } from './src/types.ts';

const PORT = Number(process.env.PORT || 3000);

// Ephemeral fallback secret per process if SESSION_SECRET is unset
const SESSION_SECRET = process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
  ? process.env.SESSION_SECRET
  : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

interface TokenPayload {
  role: 'owner';
  iat: number;
  exp: number;
}

function signToken(): string {
  const now = Date.now();
  const payload: TokenPayload = {
    role: 'owner',
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [body, sig] = parts;
  if (!body || !sig) return false;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as TokenPayload;
    return parsed.role === 'owner' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

// Simple in-memory rate limiter for auth routes
const authAttempts = new Map<string, { count: number; resetAt: number }>();
const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_ATTEMPTS = 15;

function checkAuthRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = authAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    authAttempts.set(ip, { count: 1, resetAt: now + AUTH_WINDOW_MS });
    return true;
  }
  if (entry.count >= AUTH_MAX_ATTEMPTS) {
    return false;
  }
  entry.count += 1;
  return true;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!verifyToken(token)) {
    res.status(401).json({ error: 'Invalid or expired session token' });
    return;
  }
  next();
}

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function extractGoogleVerificationCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let trimmed = raw.trim();
  if (!trimmed) return '';
  const metaMatch = /content\s*=\s*["']([^"']+)["']/i.exec(trimmed);
  if (metaMatch?.[1]) {
    trimmed = metaMatch[1].trim();
  }
  return /^[A-Za-z0-9_-]{8,128}$/.test(trimmed) ? trimmed : '';
}

function resolvePublicBaseUrl(req: Request, settings: ShopSettings): string {
  if (settings.qrBaseUrl) {
    try {
      const parsed = new URL(settings.qrBaseUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // fallback to request host
    }
  }
  const proto = req.protocol === 'https' ? 'https' : 'http';
  const host = (req.get('host') || 'localhost:3000').replace(/[^a-zA-Z0-9.:-]/g, '');
  return `${proto}://${host}`;
}

function detectImageExtension(buf: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  // Ensure initial store exists on boot (restores from private cloud repo if configured)
  await initializeStore();

  // Lightweight health endpoint for free uptime pingers (prevents 15-min cold sleep)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // Serve uploaded product images safely with path confinement
  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const filename = req.params.filename;
    if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(filename)) {
      res.status(400).json({ error: 'Invalid filename' });
      return;
    }
    const resolvedPath = path.resolve(UPLOADS_DIR, filename);
    if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    if (!fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolvedPath);
  });

  // Public Catalogue API (Never returns adminAuth or any price fields)
  app.get('/api/catalogue', (_req: Request, res: Response) => {
    const store = readStore();
    const sortedCategories = [...store.categories].sort((a, b) => a.displayOrder - b.displayOrder);
    const sortedProducts = [...store.products].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    res.json({
      categories: sortedCategories,
      products: sortedProducts,
      settings: store.settings,
    });
  });

  // Auth status check
  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const store = readStore();
    res.json({
      needsSetup: !envPasscode && !store.adminAuth,
      usingEnvPasscode: Boolean(envPasscode),
    });
  });

  // First-run owner password claim (locked once claimed or if ADMIN_PASSCODE is set)
  app.post('/api/auth/setup', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAuthRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode) {
      res.status(403).json({ error: 'Admin passcode is managed via server secrets.' });
      return;
    }
    const store = readStore();
    if (store.adminAuth) {
      res.status(403).json({ error: 'Owner password has already been configured.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }
    store.adminAuth = hashPassword(password);
    writeStore(store);
    await flushCloudSync();
    res.json({ token: signToken() });
  });

  // Owner login
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAuthRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a few minutes.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Password is required.' });
      return;
    }
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode) {
      if (!verifyEnvPasscode(password, envPasscode)) {
        res.status(401).json({ error: 'Incorrect owner password.' });
        return;
      }
      res.json({ token: signToken() });
      return;
    }
    const store = readStore();
    if (!store.adminAuth) {
      res.status(400).json({ error: 'Owner password is not set up yet.' });
      return;
    }
    if (!verifyPasswordAgainstRecord(password, store.adminAuth)) {
      res.status(401).json({ error: 'Incorrect owner password.' });
      return;
    }
    res.json({ token: signToken() });
  });

  app.get('/api/admin/verify', requireAdmin, (_req: Request, res: Response) => {
    res.json({ valid: true });
  });

  app.post('/api/admin/change-password', requireAdmin, async (req: Request, res: Response) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode) {
      res.status(400).json({ error: 'Password is controlled by the ADMIN_PASSCODE environment secret.' });
      return;
    }
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 8 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be 8 to 128 characters.' });
      return;
    }
    const store = readStore();
    if (!store.adminAuth || !verifyPasswordAgainstRecord(currentPassword, store.adminAuth)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    store.adminAuth = hashPassword(newPassword);
    writeStore(store);
    await flushCloudSync();
    res.json({ ok: true });
  });

  // Photo upload endpoint for mobile & desktop admin
  app.post('/api/admin/upload', requireAdmin, async (req: Request, res: Response) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Please upload a valid JPEG, PNG, or WebP image.' });
      return;
    }
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: 'Image size must be under 5 MB.' });
      return;
    }
    const ext = detectImageExtension(buffer);
    if (!ext) {
      res.status(400).json({ error: 'Unsupported or corrupted image file.' });
      return;
    }
    const filename = `jmv-${crypto.randomUUID()}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, filename);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }
    fs.writeFileSync(targetPath, buffer);
    await queueCloudUploadSync(filename, buffer);
    res.json({ imageUrl: `/uploads/${filename}` });
  });

  // Admin Products CRUD
  app.post('/api/admin/products', requireAdmin, async (req: Request, res: Response) => {
    const store = readStore();
    const designCode = cleanString(req.body?.designCode, 40).toUpperCase();
    const name = cleanString(req.body?.name, 140);
    const categoryId = cleanString(req.body?.categoryId, 80);
    const purity = cleanString(req.body?.purity, 100);
    const weight = cleanString(req.body?.weight, 60);
    const description = cleanString(req.body?.description, 1000);
    const imageUrl = cleanString(req.body?.imageUrl, 500);
    const isFeatured = Boolean(req.body?.isFeatured);
    const isLatest = req.body?.isLatest !== undefined ? Boolean(req.body.isLatest) : true;

    if (!designCode || !name || !categoryId || !purity || !weight) {
      res.status(400).json({ error: 'Design code, name, category, purity, and weight are required.' });
      return;
    }
    if (!store.categories.some((c) => c.id === categoryId)) {
      res.status(400).json({ error: 'Selected category does not exist.' });
      return;
    }
    if (store.products.some((p) => p.designCode.toLowerCase() === designCode.toLowerCase())) {
      res.status(409).json({ error: `Design code "${designCode}" already exists.` });
      return;
    }
    const finalImageUrl = imageUrl && isValidSafeImageUrl(imageUrl)
      ? imageUrl
      : store.categories.find((c) => c.id === categoryId)?.coverImage || '/src/assets/images/jewel_gold_necklace_1795632935135.jpg';

    const now = new Date().toISOString();
    const product: Product = {
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      designCode,
      name,
      categoryId,
      purity,
      weight,
      description,
      imageUrl: finalImageUrl,
      isFeatured,
      isLatest,
      createdAt: now,
      updatedAt: now,
    };

    store.products.unshift(product);
    writeStore(store);
    await flushCloudSync();
    res.status(201).json(product);
  });

  app.put('/api/admin/products/:id', requireAdmin, async (req: Request, res: Response) => {
    const store = readStore();
    const idx = store.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const existing = store.products[idx];
    const designCode = cleanString(req.body?.designCode ?? existing.designCode, 40).toUpperCase();
    const name = cleanString(req.body?.name ?? existing.name, 140);
    const categoryId = cleanString(req.body?.categoryId ?? existing.categoryId, 80);
    const purity = cleanString(req.body?.purity ?? existing.purity, 100);
    const weight = cleanString(req.body?.weight ?? existing.weight, 60);
    const description = cleanString(req.body?.description ?? existing.description, 1000);
    const imageUrl = cleanString(req.body?.imageUrl ?? existing.imageUrl, 500);
    const isFeatured = req.body?.isFeatured !== undefined ? Boolean(req.body.isFeatured) : existing.isFeatured;
    const isLatest = req.body?.isLatest !== undefined ? Boolean(req.body.isLatest) : existing.isLatest;

    if (!designCode || !name || !categoryId || !purity || !weight) {
      res.status(400).json({ error: 'Design code, name, category, purity, and weight are required.' });
      return;
    }
    if (!store.categories.some((c) => c.id === categoryId)) {
      res.status(400).json({ error: 'Selected category does not exist.' });
      return;
    }
    if (
      store.products.some(
        (p) => p.id !== existing.id && p.designCode.toLowerCase() === designCode.toLowerCase()
      )
    ) {
      res.status(409).json({ error: `Design code "${designCode}" is already used by another design.` });
      return;
    }
    if (!isValidSafeImageUrl(imageUrl)) {
      res.status(400).json({ error: 'Invalid product image URL.' });
      return;
    }

    const updated: Product = {
      ...existing,
      designCode,
      name,
      categoryId,
      purity,
      weight,
      description,
      imageUrl,
      isFeatured,
      isLatest,
      updatedAt: new Date().toISOString(),
    };

    store.products[idx] = updated;
    writeStore(store);
    await flushCloudSync();
    res.json(updated);
  });

  app.delete('/api/admin/products/:id', requireAdmin, async (req: Request, res: Response) => {
    const store = readStore();
    const idx = store.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    store.products.splice(idx, 1);
    writeStore(store);
    await flushCloudSync();
    res.json({ ok: true });
  });

  // Admin Categories CRUD
  app.post('/api/admin/categories', requireAdmin, async (req: Request, res: Response) => {
    const store = readStore();
    const name = cleanString(req.body?.name, 80);
    const description = cleanString(req.body?.description, 320);
    const coverImage = cleanString(req.body?.coverImage, 500);

    if (!name) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    if (store.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      res.status(409).json({ error: 'Category already exists.' });
      return;
    }

    const finalCover = coverImage && isValidSafeImageUrl(coverImage)
      ? coverImage
      : '/src/assets/images/jewel_gold_necklace_1795632935135.jpg';

    const maxOrder = store.categories.reduce((max, c) => Math.max(max, c.displayOrder), 0);
    const category: Category = {
      id: `cat-${slugify(name)}-${crypto.randomBytes(2).toString('hex')}`,
      name,
      slug: slugify(name),
      description: description || `Curated ${name} collection from JAY MAA VAISHNO JEWELER’S.`,
      coverImage: finalCover,
      displayOrder: maxOrder + 1,
      createdAt: new Date().toISOString(),
    };

    store.categories.push(category);
    writeStore(store);
    await flushCloudSync();
    res.status(201).json(category);
  });

  app.put('/api/admin/categories/:id', requireAdmin, async (req: Request, res: Response) => {
    const store = readStore();
    const idx = store.categories.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    const existing = store.categories[idx];
    const name = cleanString(req.body?.name ?? existing.name, 80);
    const description = cleanString(req.body?.description ?? existing.description, 320);
    const coverImage = cleanString(req.body?.coverImage ?? existing.coverImage, 500);

    if (!name) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    if (coverImage && !isValidSafeImageUrl(coverImage)) {
      res.status(400).json({ error: 'Invalid category cover image URL.' });
      return;
    }

    const updated: Category = {
      ...existing,
      name,
      slug: slugify(name),
      description,
      coverImage: coverImage || existing.coverImage,
    };

    store.categories[idx] = updated;
    writeStore(store);
    await flushCloudSync();
    res.json(updated);
  });

  app.delete('/api/admin/categories/:id', requireAdmin, async (req: Request, res: Response) => {
    const store = readStore();
    const idx = store.categories.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    const inUse = store.products.some((p) => p.categoryId === req.params.id);
    if (inUse) {
      res.status(400).json({
        error: 'This category still has jewellery designs assigned. Move or delete those designs first.',
      });
      return;
    }
    store.categories.splice(idx, 1);
    writeStore(store);
    await flushCloudSync();
    res.json({ ok: true });
  });

  // Admin Settings
  app.put('/api/admin/settings', requireAdmin, async (req: Request, res: Response) => {
    const store = readStore();
    const incoming = req.body as Partial<ShopSettings>;
    const qrBaseUrl = cleanString(incoming.qrBaseUrl ?? store.settings.qrBaseUrl, 300);
    if (qrBaseUrl) {
      try {
        const parsed = new URL(qrBaseUrl);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          res.status(400).json({ error: 'QR Base URL must start with https:// or http://' });
          return;
        }
      } catch {
        res.status(400).json({ error: 'Invalid QR Base URL format.' });
        return;
      }
    }

    const rawVerification =
      incoming.googleVerificationCode !== undefined
        ? incoming.googleVerificationCode
        : store.settings.googleVerificationCode || '';
    const googleVerificationCode = cleanString(rawVerification, 300)
      ? extractGoogleVerificationCode(rawVerification)
      : '';
    if (cleanString(rawVerification, 300) && !googleVerificationCode) {
      res.status(400).json({ error: 'Invalid Google verification code or meta tag.' });
      return;
    }

    const logoUrl = incoming.logoUrl !== undefined
      ? cleanString(incoming.logoUrl, 500)
      : (store.settings.logoUrl || '');
    if (logoUrl && !isValidSafeImageUrl(logoUrl)) {
      res.status(400).json({ error: 'Invalid logo image URL.' });
      return;
    }

    const nextSettings: ShopSettings = {
      shopName: cleanString(incoming.shopName ?? store.settings.shopName, 100) || store.settings.shopName,
      tagline: cleanString(incoming.tagline ?? store.settings.tagline, 140),
      whatsappNumber: cleanString(incoming.whatsappNumber ?? store.settings.whatsappNumber, 20).replace(/[^0-9]/g, ''),
      phoneDisplay: cleanString(incoming.phoneDisplay ?? store.settings.phoneDisplay, 30),
      email: cleanString(incoming.email ?? store.settings.email, 120),
      address: cleanString(incoming.address ?? store.settings.address, 220),
      city: cleanString(incoming.city ?? store.settings.city, 80),
      hours: cleanString(incoming.hours ?? store.settings.hours, 120),
      whatsappGreeting: cleanString(incoming.whatsappGreeting ?? store.settings.whatsappGreeting, 240),
      qrBaseUrl,
      googleVerificationCode,
      logoUrl,
      dailyRates: store.settings.dailyRates,
    };

    store.settings = nextSettings;
    writeStore(store);
    await flushCloudSync();
    res.json(nextSettings);
  });

  // Admin Daily Gold & Silver Rates Update
  app.put('/api/admin/rates', requireAdmin, async (req: Request, res: Response) => {
    const store = readStore();
    const body = req.body as Record<string, unknown>;
    const nextRates = {
      enabled: body?.enabled !== undefined ? Boolean(body.enabled) : store.settings.dailyRates.enabled,
      gold24k: cleanString(body?.gold24k ?? store.settings.dailyRates.gold24k, 40),
      silver100: cleanString(body?.silver100 ?? body?.silver1kg ?? store.settings.dailyRates.silver100, 40),
      updatedAt: new Date().toISOString(),
    };
    store.settings = {
      ...store.settings,
      dailyRates: nextRates,
    };
    writeStore(store);
    await flushCloudSync();
    res.json(nextRates);
  });

  // Backup Export & Restore
  app.get('/api/admin/backup', requireAdmin, (_req: Request, res: Response) => {
    const store = readStore();
    res.json({
      version: '1.0',
      exportedAt: new Date().toISOString(),
      categories: store.categories,
      products: store.products,
      settings: store.settings,
    });
  });

  // Download full website source code as a clean .zip (excludes .env secrets & data/auth)
  app.get('/api/admin/download-source', requireAdmin, (_req: Request, res: Response) => {
    const entries = collectProjectSourceEntries(process.cwd());
    const zipBuffer = createZipBuffer(entries);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="jay-maa-vaishno-jewelers-website.zip"`
    );
    res.send(zipBuffer);
  });

  // Direct 1-click GitHub publish (token used once in memory, never saved or logged)
  app.post('/api/admin/publish-github', requireAdmin, async (req: Request, res: Response) => {
    const githubToken = typeof req.body?.githubToken === 'string' ? req.body.githubToken.trim() : '';
    const repoInput = typeof req.body?.repo === 'string' ? req.body.repo.trim() : '';
    if (!githubToken || githubToken.length > 300) {
      res.status(400).json({ error: 'Please paste a valid GitHub token.' });
      return;
    }
    try {
      const store = readStore();
      const result = await publishProjectToGitHub({
        token: githubToken,
        repoInput,
        rootDir: process.cwd(),
        uploadsDir: UPLOADS_DIR,
        sanitizedStoreSnapshot: {
          categories: store.categories,
          products: store.products,
          settings: store.settings,
        },
      });
      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not publish website to GitHub.';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/admin/restore', requireAdmin, async (req: Request, res: Response) => {
    const body = req.body as {
      categories?: unknown;
      products?: unknown;
      settings?: unknown;
    };
    if (!Array.isArray(body?.categories) || !Array.isArray(body?.products)) {
      res.status(400).json({ error: 'Invalid backup file: categories and products arrays are required.' });
      return;
    }

    const validatedCategories: Category[] = [];
    for (const rawCat of body.categories) {
      if (!rawCat || typeof rawCat !== 'object') continue;
      const c = rawCat as Record<string, unknown>;
      const id = cleanString(c.id, 80);
      const name = cleanString(c.name, 80);
      if (!id || !name) continue;
      const cover = cleanString(c.coverImage, 500);
      validatedCategories.push({
        id,
        name,
        slug: cleanString(c.slug, 80) || slugify(name),
        description: cleanString(c.description, 320),
        coverImage: isValidSafeImageUrl(cover)
          ? cover
          : '/src/assets/images/jewel_gold_necklace_1795632935135.jpg',
        displayOrder: typeof c.displayOrder === 'number' ? c.displayOrder : validatedCategories.length + 1,
        createdAt: cleanString(c.createdAt, 40) || new Date().toISOString(),
      });
    }

    const catIds = new Set(validatedCategories.map((c) => c.id));
    const validatedProducts: Product[] = [];
    for (const rawProd of body.products) {
      if (!rawProd || typeof rawProd !== 'object') continue;
      const p = rawProd as Record<string, unknown>;
      const id = cleanString(p.id, 80);
      const designCode = cleanString(p.designCode, 40).toUpperCase();
      const name = cleanString(p.name, 140);
      const categoryId = cleanString(p.categoryId, 80);
      const purity = cleanString(p.purity, 100);
      const weight = cleanString(p.weight, 60);
      const imageUrl = cleanString(p.imageUrl, 500);
      if (!id || !designCode || !name || !catIds.has(categoryId)) continue;
      validatedProducts.push({
        id,
        designCode,
        name,
        categoryId,
        purity: purity || 'Certified',
        weight: weight || '0 g',
        description: cleanString(p.description, 1000),
        imageUrl: isValidSafeImageUrl(imageUrl)
          ? imageUrl
          : '/src/assets/images/jewel_gold_necklace_1795632935135.jpg',
        isFeatured: Boolean(p.isFeatured),
        isLatest: Boolean(p.isLatest),
        createdAt: cleanString(p.createdAt, 40) || new Date().toISOString(),
        updatedAt: cleanString(p.updatedAt, 40) || new Date().toISOString(),
      });
    }

    if (validatedCategories.length === 0) {
      res.status(400).json({ error: 'Backup contained no valid categories.' });
      return;
    }

    const store = readStore();
    const rawSettings = (body.settings && typeof body.settings === 'object' ? body.settings : {}) as Record<string, unknown>;
    store.categories = validatedCategories;
    store.products = validatedProducts;
    store.settings = {
      ...store.settings,
      shopName: cleanString(rawSettings.shopName, 100) || store.settings.shopName,
      tagline: cleanString(rawSettings.tagline, 140) || store.settings.tagline,
      whatsappNumber: cleanString(rawSettings.whatsappNumber, 20).replace(/[^0-9]/g, '') || store.settings.whatsappNumber,
      phoneDisplay: cleanString(rawSettings.phoneDisplay, 30) || store.settings.phoneDisplay,
      email: cleanString(rawSettings.email, 120) || store.settings.email,
      address: cleanString(rawSettings.address, 220) || store.settings.address,
      city: cleanString(rawSettings.city, 80) || store.settings.city,
      hours: cleanString(rawSettings.hours, 120) || store.settings.hours,
      whatsappGreeting: cleanString(rawSettings.whatsappGreeting, 240) || store.settings.whatsappGreeting,
      qrBaseUrl: cleanString(rawSettings.qrBaseUrl, 300),
      googleVerificationCode: extractGoogleVerificationCode(rawSettings.googleVerificationCode),
      logoUrl: isValidSafeImageUrl(cleanString(rawSettings.logoUrl, 500))
        ? cleanString(rawSettings.logoUrl, 500)
        : '',
      dailyRates: store.settings.dailyRates,
    };
    writeStore(store);
    await flushCloudSync();
    res.json({
      categoriesCount: validatedCategories.length,
      productsCount: validatedProducts.length,
    });
  });

  // SEO: robots.txt and dynamic sitemap.xml for Google indexing
  app.get('/robots.txt', (req: Request, res: Response) => {
    const store = readStore();
    const baseUrl = resolvePublicBaseUrl(req, store.settings);
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /api/admin/\n\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const store = readStore();
    const baseUrl = resolvePublicBaseUrl(req, store.settings);
    const urls = [
      { loc: `${baseUrl}/`, lastmod: new Date().toISOString().slice(0, 10), priority: '1.0' },
      ...store.products.map((p) => ({
        loc: `${baseUrl}/?design=${encodeURIComponent(p.designCode)}`,
        lastmod: (p.updatedAt || p.createdAt || new Date().toISOString()).slice(0, 10),
        priority: '0.8',
      })),
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map(
        (u) =>
          `  <url>\n    <loc>${escapeHtmlAttr(u.loc)}</loc>\n    <lastmod>${escapeHtmlAttr(u.lastmod)}</lastmod>\n    <priority>${u.priority}</priority>\n  </url>`
      )
      .join('\n')}\n</urlset>\n`;
    res.type('application/xml').send(xml);
  });

  // Frontend serving (Vite dev middleware in dev, static dist in production)
  const distDir = path.resolve(process.cwd(), 'dist');
  const distIndex = path.resolve(distDir, 'index.html');
  const useDevVite = process.env.APP_MODE === 'dev' || !fs.existsSync(distIndex);

  if (useDevVite) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req: Request, res: Response) => {
      const store = readStore();
      const baseUrl = resolvePublicBaseUrl(req, store.settings);
      const canonical = escapeHtmlAttr(`${baseUrl}${req.path === '/' ? '/' : req.path}`);
      const extraHeadTags = [
        `<link rel="canonical" href="${canonical}" />`,
        `<meta property="og:url" content="${canonical}" />`,
        store.settings.googleVerificationCode
          ? `<meta name="google-site-verification" content="${escapeHtmlAttr(store.settings.googleVerificationCode)}" />`
          : '',
      ]
        .filter(Boolean)
        .join('\n    ');

      let html = fs.readFileSync(distIndex, 'utf8');
      html = html.replace('</head>', `    ${extraHeadTags}\n  </head>`);
      res.type('html').send(html);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JAY MAA VAISHNO JEWELER'S showroom running on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
