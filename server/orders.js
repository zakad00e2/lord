import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { json } from 'express';
import { sanitizeImage } from './images.js';
import { paymentMethods } from '../src/payment-methods.js';

const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const quoteFingerprint = terms => digest({ terms, paymentMethods });
const conflict = res => res.status(409).json({ error: 'stale_quote' });
const invalid = (res, error = 'invalid_input') => res.status(400).json({ error });
const orderIdentity = ({ id, status, number }) => ({ id, status, reference: String(number).padStart(4, '0') });

function calculateDiscount(subtotal, rule) {
  if (rule?.type !== 'percent') return Math.min(subtotal, rule?.value ?? 0);
  if (rule.value === 100) return subtotal;
  // Round to whole shekels, then convert back to minor units for checkout.
  const shekels = Math.round(subtotal * rule.value / 10_000);
  return Math.min(subtotal, shekels * 100);
}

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
  const discount = calculateDiscount(subtotal, discountRule);
  const shipping = region?.fee ?? null;
  const total = subtotal - discount + (shipping ?? 0);
  return { items, region, code: code.toUpperCase(), discountRule, instructions: catalog.instructions,
    subtotal, discount, shipping, total };
}

function readBuyer(input) {
  const buyer = {};
  for (const key of ['name', 'phone', 'address']) {
    const value = input?.[key];
    if (typeof value !== 'string' || value.length > (key === 'address' ? 1000 : 254) || !value.trim()) return null;
    buyer[key] = value.trim();
  }
  // Keep the normalized shape for clients that retry orders with the older fields.
  for (const key of ['city', 'country', 'email']) {
    const value = input?.[key] ?? '';
    if (typeof value !== 'string' || value.length > 254) return null;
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
    CREATE TABLE IF NOT EXISTS order_references (
      number INTEGER PRIMARY KEY, order_id TEXT NOT NULL UNIQUE REFERENCES orders(id)
    );
    INSERT INTO order_references (order_id)
      SELECT id FROM orders WHERE NOT EXISTS (
        SELECT 1 FROM order_references WHERE order_id = orders.id
      ) ORDER BY orders.rowid;
  `);
  const findOrder = db.prepare(`
    SELECT orders.id, orders.status, orders.fingerprint, order_references.number
    FROM orders JOIN order_references ON order_references.order_id = orders.id
    WHERE orders.token = ?
  `);
  const addReference = db.prepare('INSERT INTO order_references (order_id) VALUES (?)');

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
      db.prepare('INSERT INTO quotes VALUES (?,?,?)').run(digest(token), quoteFingerprint(terms), expiry);
    }
    res.json({ subtotal, discount, shipping, total, instructions, code, token, expiresAt });
  });

  router.post('/store/recover', limit(60), json({ limit: '2kb' }), (req, res) => {
    const token = req.body?.token;
    if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return invalid(res);
    const key = digest(token);
    let order;
    transaction(() => {
      order = findOrder.get(key);
      // A late image decode must fail the quote check in the submission transaction.
      if (!order) db.prepare('DELETE FROM quotes WHERE token=?').run(key);
    });
    res.json(order ? orderIdentity(order) : { status: 'cancelled' });
  });

  router.post('/store/orders', limit(30), json({ limit: '7mb' }), async (req, res) => {
    const { token, total, image, cart, code, regionId, paymentMethod: methodId } = req.body || {};
    const buyer = readBuyer(req.body?.buyer);
    if (!buyer || typeof image !== 'string') return invalid(res);
    if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return conflict(res);
    const key = digest(token);
    const fingerprint = digest({ cart, regionId, code, total, buyer, image, paymentMethod: methodId });
    const reply = row => row?.fingerprint === fingerprint
      ? res.json(orderIdentity(row)) : conflict(res);
    const previous = findOrder.get(key);
    if (previous) return reply(previous);
    const paymentMethod = paymentMethods.find(method => method.id === methodId);
    if (!paymentMethod) return invalid(res, 'invalid_payment_method');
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
      result = findOrder.get(key);
      if (result) return;
      const terms = calculate(req.body, catalog(true));
      if (terms.error || !terms.region || !terms.instructions || terms.total <= 0
          || total !== terms.total || quote()?.terms !== quoteFingerprint(terms)) return;
      const reservations = [];
      for (const { slug, size, quantity } of terms.items) {
        const product = getProduct(slug);
        if (product.stock?.[size] === undefined) continue;
        product.stock[size] -= quantity;
        saveProduct(product);
        reservations.push({ slug, size, quantity });
      }
      const snapshot = JSON.stringify({ ...terms, paymentMethod, buyer, reservations, createdAt: new Date().toISOString() });
      result = { id: randomUUID(), status: 'pending', fingerprint };
      db.prepare('INSERT INTO orders VALUES (?,?,?,?,?,?)')
        .run(result.id, key, fingerprint, snapshot, receipt, result.status);
      result.number = addReference.run(result.id).lastInsertRowid;
      db.prepare('DELETE FROM quotes WHERE token=?').run(key);
    });
    reply(result);
  });

  router.get('/admin/orders', (_req, res) => {
    const rows = db.prepare(`
      SELECT orders.id, orders.status, orders.snapshot, order_references.number
      FROM orders JOIN order_references ON order_references.order_id = orders.id
      ORDER BY orders.rowid DESC
    `).all();
    res.json({ orders: rows.map(order => {
      const { reservations, ...details } = JSON.parse(order.snapshot);
      return { ...orderIdentity(order), ...details };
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
