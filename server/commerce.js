import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { json, Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { products, sizes, categories } from '../src/catalog.js';
import { sanitizeImage } from './images.js';
import { registerOrders } from './orders.js';

const hash = value => createHash('sha256').update(value).digest();
const validId = id => typeof id === 'string' && /^[a-z0-9][a-z0-9_-]{0,79}$/.test(id);
const money = n => Number.isSafeInteger(n) && n >= 0 && n <= 100000000;
const text = (s, max = 120) => typeof s === 'string' && s.length <= max && !!s.trim();
const pair = a => Array.isArray(a) && a.length === 2 && a.every(s => text(s));
const isoTime = value => typeof value === 'string' && Number.isFinite(Date.parse(value))
  && new Date(value).toISOString() === value;
const invalid = res => res.status(400).json({ error: 'invalid_input' });
const unauthorized = res => res.status(401).json({ error: 'unauthorized' });
const limit = (count, options) => rateLimit({
  windowMs: 15 * 60_000, limit: count, message: { error: 'rate_limited' }, ...options,
});

function validStock(stock, allowUnset = false) {
  return stock && typeof stock === 'object' && !Array.isArray(stock)
    && Object.entries(stock).every(([size, quantity]) =>
      sizes.includes(size) && ((allowUnset && quantity === null)
        || (Number.isSafeInteger(quantity) && quantity >= 0 && (allowUnset || quantity <= 1000000))));
}

function validSettings({ instructions, regions }) {
  return typeof instructions === 'string' && instructions.length <= 4000
    && Array.isArray(regions) && regions.length <= 100
    && regions.every(r => validId(r?.id) && text(r.name) && money(r.fee) && typeof r.active === 'boolean')
    && new Set(regions.map(r => r.id)).size === regions.length;
}

function validProduct(p) {
  return validId(p.slug) && pair(p.name) && pair(p.color)
    && typeof p.swatch === 'string' && /^#[0-9a-f]{6}$/i.test(p.swatch)
    && typeof p.category === 'string' && Object.hasOwn(categories, p.category)
    && ['embroidered', 'basics'].includes(p.collection)
    && typeof p.description === 'string' && p.description.length <= 3000
    && money(p.price) && p.price > 0 && typeof p.active === 'boolean'
    && Array.isArray(p.sizes) && p.sizes.every(s => sizes.includes(s))
    && new Set(p.sizes).size === p.sizes.length && typeof p.image === 'string';
}

function openCatalog(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS catalog (
      kind TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY(kind,id)
    );
    CREATE TABLE IF NOT EXISTS product_images (id TEXT PRIMARY KEY, bytes BLOB NOT NULL);
  `);
  const save = db.prepare(`INSERT INTO catalog VALUES (?, ?, ?)
    ON CONFLICT(kind,id) DO UPDATE SET data=excluded.data`);
  const put = (kind, id, data) => save.run(kind, id, JSON.stringify(data));
  const list = db.prepare('SELECT data FROM catalog WHERE kind=? ORDER BY rowid');
  const all = kind => list.all(kind).map(row => JSON.parse(row.data));
  function transaction(write) {
    db.exec('BEGIN IMMEDIATE');
    try {
      write();
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  transaction(() => {
    if (all('settings').length) return;
    put('settings', 'store', { instructions: '', regions: [] });
    for (const p of products) {
      put('product', p.slug, { ...p, price: Math.round(p.price * 100), sizes, active: true, description: '' });
    }
  });
  function catalog(admin = false) {
    const { instructions, regions } = all('settings')[0];
    const visible = item => admin || item.active;
    return {
      instructions, regions: regions.filter(visible), products: all('product').filter(visible),
      ...(admin ? { discounts: all('discount') } : {}),
    };
  }
  return { db, put, transaction, catalog };
}

function sessions(router, env) {
  const secure = env.NODE_ENV === 'production';
  const origins = (env.STORE_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const expected = env.ADMIN_PASSWORD_HASH
    ? Buffer.from(env.ADMIN_PASSWORD_HASH, 'hex')
    : env.ADMIN_PASSWORD && hash(env.ADMIN_PASSWORD);
  const sessions = new Map();
  const ttl = 8 * 3600000;
  const cookie = { httpOnly: true, secure, sameSite: 'strict', path: '/api/admin' };
  const token = req => /(?:^|;\s*)lord_session=([0-9a-f]{64})(?:;|$)/.exec(req.headers.cookie)?.[1];

  router.use((req, res, next) => {
    res.set({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
    const origin = req.headers.origin;
    const local = !secure && !origins.length && /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);
    if (!['GET', 'HEAD'].includes(req.method) && !local && !origins.includes(origin)) {
      return res.status(403).json({ error: 'untrusted_origin' });
    }
    next();
  });
  router.post('/admin/session', limit(5, { skipSuccessfulRequests: true }), json({ limit: '2kb' }), (req, res) => {
    const password = req.body?.password;
    if (!expected || expected.length !== 32 || typeof password !== 'string' || !password
        || !timingSafeEqual(expected, hash(password))) return unauthorized(res);
    for (const [id, expiry] of sessions) if (expiry <= Date.now()) sessions.delete(id);
    sessions.delete(token(req));
    const id = randomBytes(32).toString('hex');
    sessions.set(id, Date.now() + ttl);
    res.cookie('lord_session', id, { ...cookie, maxAge: ttl }).json({ ok: true });
  });
  router.use('/admin', (req, res, next) => {
    if (sessions.get(token(req)) > Date.now()) return next();
    unauthorized(res);
  });
  router.delete('/admin/session', (req, res) => {
    sessions.delete(token(req));
    res.clearCookie('lord_session', cookie).json({ ok: true });
  });
}

export function createCommerce(env) {
  const { db, put, transaction, catalog } = openCatalog(env.STORE_DB_PATH);
  const readProduct = db.prepare("SELECT data FROM catalog WHERE kind='product' AND id=?");
  const getProduct = slug => {
    const row = readProduct.get(slug);
    return row && JSON.parse(row.data);
  };
  const router = Router();
  sessions(router, env);
  router.get('/store/catalog', (_req, res) => res.json(catalog()));
  router.get('/admin/data', (_req, res) => res.json(catalog(true)));
  router.put('/admin/settings', json(), (req, res) => {
    if (!validSettings(req.body || {})) return invalid(res);
    const settings = {
      instructions: req.body.instructions.trim(),
      regions: req.body.regions.map(({ id, name, fee, active }) => ({ id, name, fee, active })),
    };
    put('settings', 'store', settings);
    res.json(settings);
  });
  router.put('/admin/discounts/:code', json(), (req, res) => {
    if (!/^[a-zA-Z0-9_-]{1,32}$/.test(req.params.code)) return invalid(res);
    const code = req.params.code.toUpperCase();
    const { type, value, active, expiresAt = null } = req.body || {};
    if (typeof active !== 'boolean'
        || !['fixed', 'percent'].includes(type) || !money(value) || !value
        || (type === 'percent' && value > 100)
        || (expiresAt !== null && !isoTime(expiresAt))) return invalid(res);
    const discount = { code, type, value, active, expiresAt };
    put('discount', code, discount);
    res.json(discount);
  });
  router.get('/store/images/:id', (req, res) => {
    const row = db.prepare('SELECT bytes FROM product_images WHERE id=?').get(req.params.id);
    if (!row) return res.status(404).end();
    res.type('image/webp').send(Buffer.from(row.bytes));
  });
  router.put('/admin/products/:slug', limit(100), json({ limit: '7mb' }), async (req, res) => {
    const { slug } = req.params;
    const { name, color, swatch, category, collection, description, price, sizes, active, image,
      stock, expectedStock } = req.body || {};
    const product = { slug, name, color, swatch, category, collection, description, price, sizes, active, image };
    if (!validProduct(product)) return invalid(res);
    if ((stock !== undefined && !validStock(stock))
        || (expectedStock !== undefined && (!validStock(expectedStock, true) || !stock
          || Object.keys(stock).some(size => !Object.hasOwn(expectedStock, size))))) return invalid(res);
    let bytes, id;
    if (image.startsWith('data:')) {
      try {
        bytes = await sanitizeImage(image);
      } catch {
        return invalid(res);
      }
      id = randomUUID();
      product.image = '/api/store/images/' + id;
    } else if (!products.some(p => p.image === image)) {
      const match = /^\/api\/store\/images\/([a-f0-9-]{36})$/.exec(image);
      if (!match || !db.prepare('SELECT 1 FROM product_images WHERE id=?').get(match[1])) return invalid(res);
    }
    let stockChanged = false;
    transaction(() => {
      const previous = getProduct(slug)?.stock;
      stockChanged = expectedStock !== undefined && Object.keys(stock)
        .some(size => (previous?.[size] ?? null) !== expectedStock[size]);
      if (stockChanged) return;
      if (previous || stock) product.stock = { ...previous, ...stock };
      if (bytes) db.prepare('INSERT INTO product_images VALUES (?,?)').run(id, bytes);
      put('product', slug, product);
    });
    if (stockChanged) return res.status(409).json({ error: 'stock_changed' });
    res.json(product);
  });
  registerOrders(router, { db, transaction, catalog, getProduct,
    saveProduct: product => put('product', product.slug, product), limit });
  router.use((error, _req, res, _next) => {
    if (error.status === 413) return res.status(413).json({ error: 'too_large' });
    if (error.status === 400) return invalid(res);
    res.status(500).json({ error: 'server_error' });
  });
  return { router, close: () => db.close() };
}
