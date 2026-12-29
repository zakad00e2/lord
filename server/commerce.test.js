import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import express from 'express';
import { createCommerce } from './commerce.js';

const origin = 'https://shop.example';
const password = 'synthetic test password';

async function fixture(t, options = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'lord-'));
  const env = { STORE_DB_PATH: join(dir, 'db.sqlite'), ADMIN_PASSWORD: password,
    STORE_ORIGINS: 'https://other.example, ' + origin, ...options };
  const app = express();
  let api = createCommerce(env);
  app.use('/api', (req, res, next) => api.router(req, res, next));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.close();
    api.close();
    rmSync(dir, { recursive: true });
  });
  let cookie = '';
  function request(path, method = 'GET', body, from = origin) {
    return fetch('http://127.0.0.1:' + server.address().port + '/api' + path, {
      method, body: JSON.stringify(body), headers: { cookie, origin: from, 'content-type': 'application/json' },
    });
  }
  async function login() {
    const response = await request('/admin/session', 'POST', { password });
    assert.equal(response.status, 200);
    const header = response.headers.get('set-cookie');
    assert.match(header, /HttpOnly/);
    cookie = header.split(';')[0];
    return header;
  }
  return { request, login, dbPath: env.STORE_DB_PATH, reopen() { api.close(); api = createCommerce(env); } };
}

test('catalog is seeded once and hidden products stay private across restarts', async t => {
  const { request, login, reopen } = await fixture(t);
  const catalog = await (await request('/store/catalog')).json();
  assert.equal(catalog.products.length,12);
  assert.equal(catalog.products[0].price, 10900);
  assert.deepEqual(catalog.regions, []);
  assert.equal(catalog.instructions, '');
  const anonymous = await request('/admin/data');
  assert.equal(anonymous.status,401);
  await login();
  const edit = { ...catalog.products[0], price: 12701, active: false, sizes: ['M'] };
  assert.equal((await request('/admin/products/' + edit.slug, 'PUT', edit)).status, 200);
  reopen();
  assert.equal((await (await request('/store/catalog')).json()).products.length, 11);
  await login();
  const data = await request('/admin/data');
  assert.match(data.headers.get('cache-control'), /no-store/);
  assert.deepEqual((await data.json()).products[0], edit);
  await request('/admin/session', 'DELETE');
  assert.equal((await request('/admin/data')).status, 401);
});

test('trusted origins, hashed credential and login throttling', async t => {
  const { request, login } = await fixture(t, { NODE_ENV: 'production', ADMIN_PASSWORD: undefined,
    ADMIN_PASSWORD_HASH: createHash('sha256').update(password).digest('hex') });
  assert.equal((await request('/admin/session', 'POST', { password }, 'https://evil.example')).status, 403);
  assert.match(await login(), /Secure/);
  assert.equal((await request('/admin/session', 'DELETE', undefined, '')).status, 403);
  for (let i = 0; i < 5; i++) {
    assert.equal((await request('/admin/session', 'POST', { password: 'wrong' })).status, 401);
  }
  assert.equal((await request('/admin/session', 'POST', { password })).status, 429);
});

test('settings, discounts and product writes validate and filter private data', async t => {
  const { request, login } = await fixture(t);
  await login();
  const region = { id: 'west', name: 'West', fee: 1500, active: true };
  const settings = { instructions: 'Example', regions: [region, { ...region, id: 'east', active: false }] };
  const discount = { type: 'percent', value: 10, active: true, expiresAt: null };
  const put = async (path, body) => (await request('/admin/' + path, 'PUT', body)).status;
  assert.equal(await put('settings', { ...settings, regions: [region, region] }), 400);
  assert.equal(await put('settings', settings), 200);
  assert.equal(await put('discounts/lord', { ...discount, value: 101 }), 400);
  assert.equal(await put('discounts/lord', { ...discount, expiresAt: '2026-02-30T00:00:00.000Z' }), 400);
  assert.equal(await put('discounts/next', { ...discount, active: 'false' }), 400);
  assert.equal(await put('discounts/lord', discount), 200);
  const catalog = await (await request('/store/catalog')).json();
  assert.deepEqual(catalog.regions, [region]);
  assert.equal(catalog.instructions, 'Example');
  assert.equal(catalog.discounts, undefined);
  assert.deepEqual((await (await request('/admin/data')).json()).discounts, [{ ...discount, code: 'LORD' }]);
  const product = { ...catalog.products[0], slug: 'new' };
  assert.equal(await put('products/new', { ...product, price: 1.1 }), 400);
  assert.equal(await put('products/new', { ...product, image: 'data:image/png;base64,YWJj' }), 400);
  const sharp = (await import('sharp')).default;
  const png = await sharp({ create: { width: 3, height: 4, channels: 3, background: 'red' } }).png().toBuffer();
  assert.equal(await put('products/new', { ...product, image: 'data:image/png;base64,' + png.toString('base64') }), 200);
  const added = (await (await request('/store/catalog')).json()).products.at(-1);
  assert.match(added.image, /^\/api\/store\/images\//);
  const image = await request(added.image.slice(4));
  assert.equal(image.headers.get('content-type'), 'image/webp');
});

test('local launch app serves commerce next to the closed waitlist', async t => {
  const { createLaunchApp } = await import('./launch-server.js');
  const { app, waitlist } = createLaunchApp({ STORE_DB_PATH: ':memory:', ADMIN_PASSWORD: password });
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.close();
    waitlist.close();
  });
  const api = 'http://127.0.0.1:' + server.address().port + '/api';
  assert.deepEqual(await (await fetch(api + '/launch-status')).json(), { open: false });
  assert.equal((await fetch(api + '/admin/session', {
    method: 'POST', headers: { origin: 'http://localhost:5173', 'content-type': 'application/json' },
    body: JSON.stringify({ password }),
  })).status, 200);
});

async function checkout(t) {
  const api = await fixture(t);
  const { request } = api;
  await api.login();
  const product = (await (await request('/store/catalog')).json()).products[0];
  const region = { id: 'west', name: 'West', fee: 1500, active: true };
  const settings = { instructions: 'Test only', regions: [region, { ...region, id: 'east' }] };
  const rule = { type: 'percent', value: 10, active: true };
  await request('/admin/settings', 'PUT', settings);
  await request('/admin/discounts/test', 'PUT', rule);
  const input = { cart: [{ slug: product.slug, size: 'M', quantity: 1 }], regionId: 'west', code: 'tEst' };
  const quote = changes => request('/store/quote', 'POST', { ...input, ...changes });
  const response = await quote();
  assert.equal(response.status, 200);
  const terms = await response.json();
  const sharp = (await import('sharp')).default;
  const bytes = await sharp({ create: { width: 4, height: 3, channels: 3, background: 'blue' } }).png().toBuffer();
  const buyer = { name: 'Example', phone: '0123456789', address: 'Street' };
  const body = {
    ...input, total: terms.total, token: terms.token, buyer, paymentMethod: 'palpay',
    image: 'data:image/png;base64,' + bytes.toString('base64'),
  };
  const submit = changes => request('/store/orders', 'POST', { ...body, ...changes });
  return { ...api, quote, submit, product, region, settings, terms, body, rule };
}

test('stock quantities survive restart and reject invalid or stale edits', async t => {
  const { request, login, reopen, product } = await checkout(t);
  const path = '/admin/products/' + product.slug;
  for (const stock of [{ M: -1 }, { M: 2.5 }, { M: '2' }, { XXL: 2 }]) {
    assert.equal((await request(path, 'PUT', { ...product, stock })).status, 400);
  }
  assert.equal((await request(path, 'PUT', { ...product, stock: { M: 4, L: 0 } })).status, 200);
  assert.equal((await request(path, 'PUT', { ...product, stock: { M: 2 }, expectedStock: { M: 3 } })).status, 409);
  assert.equal((await request(path, 'PUT', { ...product, price: 10100 })).status, 200);
  reopen();
  await login();
  const data = await (await request('/admin/data')).json();
  assert.deepEqual(data.products[0].stock, { M: 4, L: 0 });
});

test('reserving the final piece is atomic and rejecting restores it once', async t => {
  const { request, quote, submit, body, product } = await checkout(t);
  assert.equal((await request('/admin/products/' + product.slug, 'PUT', { ...product, stock: { M: 1, L: 4 } })).status, 200);
  const { token } = await (await quote()).json();
  const responses = await Promise.all([submit(), submit({ token })]);
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 409]);
  const order = await responses.find(r => r.ok).json();
  const catalog = async () => (await (await request('/store/catalog')).json()).products[0].stock;
  assert.deepEqual(await catalog(), { M: 0, L: 4 });
  assert.equal((await quote()).status, 400);
  const review = '/admin/orders/' + order.id;
  assert.equal((await request(review, 'PATCH', { status: 'rejected' })).status, 200);
  assert.equal((await request(review, 'PATCH', { status: 'rejected' })).status, 200);
  assert.deepEqual(await catalog(), { M: 1, L: 4 });
  const next = await (await quote()).json();
  const placed = await (await submit({ token: next.token })).json();
  assert.equal((await submit({ token: next.token, total: body.total })).status, 200);
  assert.equal((await request('/admin/orders/' + placed.id, 'PATCH', { status: 'confirmed' })).status, 200);
  assert.deepEqual(await catalog(), { M: 0, L: 4 });
});

test('quote previews, rounding, fixed discount cap, expiry and ASCII codes', async t => {
  const { request, quote, product, settings, rule, terms } = await checkout(t);
  assert.equal(terms.discount, 1100);
  assert.equal(terms.total, 11300);
  assert.ok(terms.token);
  const preview = await (await quote({ regionId: '' })).json();
  assert.equal(preview.total, 9800);
  assert.equal(preview.shipping, null);
  assert.equal(preview.token, null);
  assert.equal((await quote({ code: 'teſt' })).status, 400);
  assert.equal((await request('/admin/discounts/teſt', 'PUT', rule)).status, 400);
  await request('/admin/products/' + product.slug, 'PUT', { ...product, price: 10905 });
  assert.equal((await (await quote()).json()).discount, 1100);
  await request('/admin/discounts/test', 'PUT', { ...rule, value: 100 });
  assert.equal((await (await quote()).json()).total, 1500);
  await request('/admin/discounts/test', 'PUT', { ...rule, type: 'fixed', value: 20000 });
  assert.equal((await (await quote()).json()).total, 1500);
  await request('/admin/settings', 'PUT', { ...settings, instructions: '' });
  assert.equal((await (await quote()).json()).token, null);
  await request('/admin/discounts/test', 'PUT', { ...rule, expiresAt: new Date(0).toISOString() });
  assert.equal((await quote()).status, 400);
});

test('submit binds region, instructions, availability, price, code, cart and expiry', async t => {
  const { request, submit, product, settings, region, body, rule } = await checkout(t);
  for (const changes of [{ regionId: 'east' }, { total: 1 }, { total: undefined }, { code: '' },
    { cart: [{ ...body.cart[0], quantity: 2 }] }]) {
    assert.equal((await submit(changes)).status, 409);
  }
  for (const changes of [{ regions: [{ ...region, active: false }] }, { instructions: 'Changed' }]) {
    await request('/admin/settings', 'PUT', { ...settings, ...changes });
    assert.equal((await submit()).status, 409);
  }
  await request('/admin/settings', 'PUT', settings);
  for (const changes of [{ sizes: [] }, { price: 11100 }]) {
    await request('/admin/products/' + product.slug, 'PUT', { ...product, ...changes });
    assert.equal((await submit()).status, 409);
  }
  await request('/admin/products/' + product.slug, 'PUT', product);
  await request('/admin/discounts/test', 'PUT', { ...rule, active: false });
  assert.equal((await submit()).status, 409);
  await request('/admin/discounts/test', 'PUT', rule);
  t.mock.method(Date, 'now', () => Date.parse('2099-01-01'));
  assert.equal((await submit()).status, 409);
});

test('atomic private review, concurrent retries, restart and logout', async t => {
  const { request, login, submit, body, reopen, product } = await checkout(t);
  for (const paymentMethod of [undefined, 'unknown']) {
    const response = await submit({ paymentMethod });
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), { error: 'invalid_payment_method' });
  }
  assert.equal((await submit({ image: 'data:image/png;base64,YWJj' })).status, 400);
  assert.equal((await submit({ buyer: {} })).status, 400);
  const [order, concurrent] = await Promise.all([submit(), submit()].map(async r => (await r).json()));
  assert.equal(order.status, 'pending');
  assert.match(order.reference, /^\d{4}$/);
  assert.deepEqual(order, concurrent);
  await request('/admin/products/' + product.slug, 'PUT', { ...product, active: false });
  reopen();
  const retry = await (await submit()).json();
  assert.deepEqual(retry, order);
  assert.equal((await submit({ buyer: { ...body.buyer, name: 'Other' } })).status, 409);
  assert.equal((await submit({ paymentMethod: 'jawwal-pay' })).status, 409);
  assert.equal((await request('/admin/orders')).status, 401);
  await login();
  const { orders } = await (await request('/admin/orders')).json();
  assert.equal(orders.length, 1);
  assert.equal(orders[0].reference, order.reference);
  assert.equal(orders[0].items[0].price, 10900);
  assert.equal(orders[0].region.name, 'West');
  assert.deepEqual(orders[0].paymentMethod, { id: 'palpay', label: 'بال باي', number: '0597986160' });
  assert.equal(orders[0].receipt, undefined);
  const path = '/admin/orders/' + order.id;
  const receipt = await request(path + '/receipt');
  assert.match(receipt.headers.get('cache-control'), /no-store/);
  assert.equal(receipt.headers.get('content-type'), 'image/webp');
  assert.equal((await request('/store/images/' + order.id)).status, 404);
  assert.equal((await request(path, 'PATCH', { status: 'paid' })).status, 400);
  assert.equal((await request(path, 'PATCH', { status: 'confirmed' })).status, 200);
  assert.equal((await request(path, 'PATCH', { status: 'rejected' })).status, 409);
  await request('/admin/session', 'DELETE');
  const afterLogout = await request(path + '/receipt');
  assert.equal(afterLogout.status,401);
});

test('free checkout cannot be submitted and oversized receipts fail without consuming a quote', async t => {
  const { request, settings, region, submit, quote, rule } = await checkout(t);
  const image = 'data:image/png;base64,' + Buffer.alloc(5 * 1024 * 1024 + 1).toString('base64');
  assert.equal((await submit({ image })).status, 400);
  const order = await (await submit()).json();
  const rejected = await request('/admin/orders/' + order.id, 'PATCH', { status: 'rejected' });
  assert.equal((await rejected.json()).status, 'rejected');
  await request('/admin/settings', 'PUT', { ...settings, regions: [{ ...region, fee: 0 }] });
  await request('/admin/discounts/test', 'PUT', { ...rule, value: 100 });
  const free = await (await quote()).json();
  assert.equal(free.total, 0);
  assert.equal(free.token, null);
  assert.equal((await submit({ token: free.token, total: free.total })).status, 409);
});

test('recovery returns only order identity or cancels an outstanding quote before a late write', async t => {
  const { request, submit, terms, quote, reopen } = await checkout(t);
  const recover = token => request('/store/recover', 'POST', { token });
  assert.equal((await recover('bad')).status, 400);
  assert.deepEqual(await (await recover(terms.token)).json(), { status: 'cancelled' });
  assert.equal((await submit()).status, 409);
  const next = await (await quote()).json();
  const saved = await (await submit({ token: next.token })).json();
  reopen();
  assert.deepEqual(await (await recover(next.token)).json(), {
    id: saved.id, status: 'pending', reference: saved.reference,
  });
});

test('existing orders receive unique short references on upgrade', async t => {
  const { request, submit, quote, dbPath, reopen, login } = await checkout(t);
  const first = await (await submit()).json();
  const next = await (await quote()).json();
  const second = await (await submit({ token: next.token })).json();
  assert.notEqual(first.reference, second.reference);

  const db = new DatabaseSync(dbPath);
  try {
    db.exec('DROP TABLE order_references');
  } finally {
    db.close();
  }
  reopen();
  const recovered = await (await request('/store/recover', 'POST', { token: next.token })).json();
  assert.deepEqual(recovered, second);
  await login();
  const { orders } = await (await request('/admin/orders')).json();
  assert.deepEqual(orders.map(({ id, reference }) => [id, reference]), [
    [second.id, second.reference], [first.id, first.reference],
  ]);
});
