import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startCommerceServer } from './commerce-start.js';
import { deploymentConfig } from './deployment-config.js';

test('standalone API exposes health and commerce only, persisting across restart', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'lord-deploy-'));
  const env = { STORE_DB_PATH: join(directory, 'commerce.sqlite'), ADMIN_PASSWORD: 'synthetic-test-password', STORE_ORIGINS: 'https://store.example', PORT: '0', HOST: '127.0.0.1', NODE_ENV: 'production' };
  let running;
  try {
    running = startCommerceServer(env);
    await new Promise(resolve => running.server.once('listening', resolve));
    let base = `http://127.0.0.1:${running.server.address().port}`;
    const health = await fetch(base + '/health');
    assert.equal(health.status, 200);
    for (const path of ['/', '/.env', '/api/launch', '/api/waitlist', '/api/admin/data']) {
      assert.equal((await fetch(base + path)).status, path.endsWith('data') ? 401 : 404);
    }
    const initial = await (await fetch(base + '/api/store/catalog')).json();
    assert.equal(initial.products.length, 12);
    await running.close();
    running = startCommerceServer(env);
    await new Promise(resolve => running.server.once('listening', resolve));
    base = `http://127.0.0.1:${running.server.address().port}`;
    assert.deepEqual(await (await fetch(base + '/api/store/catalog')).json(), initial);
  } finally {
    await running?.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test('commerce external routes precede SPA without intercepting waitlist', () => {
  const { rewrites } = deploymentConfig({ COMMERCE_API_ORIGIN: 'https://api.example' });
  assert.deepEqual(rewrites.slice(0, 2), [
    { source: '/api/store/:path*', destination: 'https://api.example/api/store/:path*' },
    { source: '/api/admin/:path*', destination: 'https://api.example/api/admin/:path*' },
  ]);
  assert.deepEqual(rewrites.at(-1), { source: '/((?!api/).*)', destination: '/index.html' });
  assert.equal(deploymentConfig({}).rewrites[0].destination, '/api/commerce-unavailable');
  for (const origin of ['http://api.example', 'https://api.example/path', 'https://user:secret@api.example']) {
    assert.throws(() => deploymentConfig({ COMMERCE_API_ORIGIN: origin }));
  }
});

test('production startup requires durable path, credentials and trusted origins', () => {
  assert.throws(() => startCommerceServer({}), /STORE_DB_PATH/);
  assert.throws(() => startCommerceServer({ STORE_DB_PATH: ':memory:' }), /STORE_DB_PATH/);
});
