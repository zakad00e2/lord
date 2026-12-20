import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
  return { request, login, reopen() { api.close(); api = createCommerce(env); } };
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
