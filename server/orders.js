import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { json } from 'express';
import { sanitizeImage } from './images.js';

const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const conflict = res => res.status(409).json({ error: 'stale_quote' });
const invalid = (res, error = 'invalid_input') => res.status(400).json({ error });

function calculate({ cart, regionId = '', code = '' }, catalog) {
  if (!Array.isArray(cart) || !cart.length || cart.length > 200) return { error: 'invalid_cart' };
  const seen = new Set();
  const items = [];
  let subtotal = 0;
  for (const line of cart) {
    const { slug, size, quantity } = line || {};
    const product = catalog.products.find(p => p.slug === slug && p.active);
    if (!product?.sizes.includes(size) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99
        || seen.has(slug + '/' + size)) return { error: 'invalid_cart' };
    if (quantity > (product.stock?.[size] ?? Infinity)) return { error: 'insufficient_stock' };
    seen.add(slug + '/' + size);
    const { price, name, color, image } = product;
    items.push({ slug, size, quantity, price, name, color, image });
    subtotal += price * quantity;
  }
  const region = regionId == null || regionId === '' ? null
    : catalog.regions.find(r => r.active && r.id === regionId);
  if (region === undefined) return { error: 'invalid_region' };
  if (typeof code !== 'string' || !/^[a-zA-Z0-9_-]{0,32}$/.test(code)) return { error: 'invalid_code' };
  const discountRule = code ? catalog.discounts.find(d => d.code === code.toUpperCase() && d.active
    && (!d.expiresAt || Date.parse(d.expiresAt) > Date.now())) : null;
  if (discountRule === undefined) return { error: 'invalid_code' };
  const discount = discountRule?.type === 'percent' ? Math.round(subtotal * discountRule.value / 100)
    : Math.min(subtotal, discountRule?.value ?? 0);
  const shipping = region?.fee ?? null;
  const total = subtotal - discount + (shipping ?? 0);
  return { items, region, code: code.toUpperCase(), discountRule, instructions: catalog.instructions,
    subtotal, discount, shipping, total };
}

function readBuyer(input) {
  const buyer = {};
  for (const key of ['name', 'phone', 'address', 'city', 'country', 'email']) {
    const value = key === 'email' ? (input?.email ?? '') : input?.[key];
    if (typeof value !== 'string' || value.length > (key === 'address' ? 1000 : 254)
        || (key !== 'email' && !value.trim())) return null;
    buyer[key] = value.trim();
  }
  if (buyer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyer.email)) return null;
  return buyer;
}

export function registerOrders(router, { db, transaction, catalog, getProduct, saveProduct, limit }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS quotes (
      token TEXT PRIMARY KEY, terms TEXT NOT NULL, expiry INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS quote_expiry ON quotes(expiry);
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, token TEXT UNIQUE NOT NULL, fingerprint TEXT NOT NULL,
      snapshot TEXT NOT NULL, receipt BLOB NOT NULL, status TEXT NOT NULL
    );
  `);
  router.post('/store/quote', limit(300), json(), (req, res) => {
    const terms = calculate(req.body || {}, catalog(true));
    if (terms.error) return invalid(res, terms.error);
    const { subtotal, discount, shipping, total, instructions, code } = terms;
    let token = null, expiresAt = null;
    if (terms.region && instructions && total > 0) {
      token = randomBytes(32).toString('hex');
      const expiry = Date.now() + 30 * 60_000;
      expiresAt = new Date(expiry).toISOString();
      db.prepare('DELETE FROM quotes WHERE expiry <= ?').run(Date.now());
      db.prepare('INSERT INTO quotes VALUES (?,?,?)').run(digest(token), digest(terms), expiry);
    }
    res.json({ subtotal, discount, shipping, total, instructions, code, token, expiresAt });
  });

  router.post('/store/recover', limit(60), json({ limit: '2kb' }), (req, res) => {
    const token = req.body?.token;
    if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return invalid(res);
    const key = digest(token);
    let order;
    transaction(() => {
      order = db.prepare('SELECT id,status FROM orders WHERE token=?').get(key);
      // A late image decode must fail the quote check in the submission transaction.
      if (!order) db.prepare('DELETE FROM quotes WHERE token=?').run(key);
    });
    res.json(order || { status: 'cancelled' });
  });

  router.post('/store/orders', limit(30), json({ limit: '7mb' }), async (req, res) => {
    const { token, total, image, cart, code, regionId } = req.body || {};
    const buyer = readBuyer(req.body?.buyer);
    if (!buyer || typeof image !== 'string') return invalid(res);
    if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return conflict(res);
    const key = digest(token);
    const fingerprint = digest({ cart, regionId, code, total, buyer, image });
    const existing = () => db.prepare('SELECT id,status,fingerprint FROM orders WHERE token=?').get(key);
    const reply = row => row?.fingerprint === fingerprint
      ? res.json({ id: row.id, status: row.status }) : conflict(res);
    const previous = existing();
    if (previous) return reply(previous);
    const quote = () => db.prepare('SELECT terms FROM quotes WHERE token=? AND expiry>?').get(key, Date.now());
    if (!quote()) return conflict(res);
    let receipt;
    try {
      receipt = await sanitizeImage(image);
    } catch {
      return invalid(res, 'invalid_image');
    }

    // A concurrent submission or catalog update may have finished during image decoding.
    let result;
    transaction(() => {
      result = existing();
      if (result) return;
      const terms = calculate(req.body, catalog(true));
      if (terms.error || !terms.region || !terms.instructions || terms.total <= 0
          || total !== terms.total || quote()?.terms !== digest(terms)) return;
      const reservations = [];
      for (const { slug, size, quantity } of terms.items) {
        const product = getProduct(slug);
        if (product.stock?.[size] === undefined) continue;
        product.stock[size] -= quantity;
        saveProduct(product);
        reservations.push({ slug, size, quantity });
      }
      const snapshot = JSON.stringify({ ...terms, buyer, reservations, createdAt: new Date().toISOString() });
      result = { id: randomUUID(), status: 'pending', fingerprint };
      db.prepare('INSERT INTO orders VALUES (?,?,?,?,?,?)')
        .run(result.id, key, fingerprint, snapshot, receipt, result.status);
      db.prepare('DELETE FROM quotes WHERE token=?').run(key);
    });
    reply(result);
  });

  router.get('/admin/orders', (_req, res) => {
    const rows = db.prepare('SELECT id,status,snapshot FROM orders ORDER BY rowid DESC').all();
    res.json({ orders: rows.map(({ id, status, snapshot }) => {
      const { reservations, ...details } = JSON.parse(snapshot);
      return { id, status, ...details };
    }) });
  });
  router.get('/admin/orders/:id/receipt', (req, res) => {
    const row = db.prepare('SELECT receipt FROM orders WHERE id=?').get(req.params.id);
    if (!row) return res.status(404).end();
    res.type('image/webp').send(Buffer.from(row.receipt));
  });
  router.patch('/admin/orders/:id', json({ limit: '2kb' }), (req, res) => {
    const { id } = req.params;
    const status = req.body?.status;
    if (!['confirmed', 'rejected'].includes(status)) return invalid(res);
    let order;
    transaction(() => {
      order = db.prepare('SELECT status,snapshot FROM orders WHERE id=?').get(id);
      if (order?.status !== 'pending') return;
      if (status === 'rejected') {
        for (const { slug, size, quantity } of JSON.parse(order.snapshot).reservations || []) {
          const product = getProduct(slug);
          if (product?.stock?.[size] === undefined) continue;
          product.stock[size] += quantity;
          saveProduct(product);
        }
      }
      db.prepare('UPDATE orders SET status=? WHERE id=?').run(status, id);
      order.status = status;
    });
    if (!order) return res.status(404).end();
    if (order.status !== status) return res.status(409).json({ error: 'already_reviewed' });
    res.json({ id, status });
  });
}
