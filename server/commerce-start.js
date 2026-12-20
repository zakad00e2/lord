import express from 'express';
import { isAbsolute, resolve, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createCommerce } from './commerce.js';

export function startCommerceServer(env = process.env) {
  if (!env.STORE_DB_PATH || !isAbsolute(env.STORE_DB_PATH)) {
    throw new Error('STORE_DB_PATH must be an absolute path on a private persistent volume.');
  }
  for (const root of ['public', 'dist', 'src']) {
    const child = relative(resolve(root), resolve(env.STORE_DB_PATH));
    if (!child.startsWith('..') && !isAbsolute(child)) throw new Error('STORE_DB_PATH must be outside static roots.');
  }
  if (!env.ADMIN_PASSWORD || env.ADMIN_PASSWORD.length < 16) throw new Error('ADMIN_PASSWORD must have at least 16 characters.');
  const origins = (env.STORE_ORIGINS || '').split(',').map(value => value.trim());
  if (!origins.length || origins.some(value => {
    try { const url = new URL(value); return url.protocol !== 'https:' || url.origin !== value; } catch { return true; }
  })) throw new Error('STORE_ORIGINS must list exact trusted HTTPS storefront origins.');
  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid PORT.');
  const app = express();
  app.disable('x-powered-by');
  if (!/^[1-9][0-9]*$/.test(env.TRUST_PROXY_HOPS || '') || !Number.isSafeInteger(Number(env.TRUST_PROXY_HOPS))) {
    throw new Error('TRUST_PROXY_HOPS must be an explicit positive integer verified against every ingress path.');
  }
  app.set('trust proxy', Number(env.TRUST_PROXY_HOPS));
  const commerce = createCommerce({ ...env, NODE_ENV: 'production' });
  app.get('/health', (_req, res) => res.set('Cache-Control', 'no-store').json({ ok: true }));
  app.use('/api', commerce.router);
  app.use((_req, res) => res.status(404).json({ error: 'not_found' }));
  const server = app.listen(port, env.HOST || '0.0.0.0');
  let closed = false;
  const close = () => new Promise((resolveClose, reject) => {
    if (closed) return resolveClose();
    closed = true;
    server.close(error => {
      commerce.close();
      if (error) reject(error); else resolveClose();
    });
    server.closeIdleConnections();
  });
  return { app, server, close };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const running = startCommerceServer();
  for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => {
    void running.close().catch(() => { process.exitCode = 1; });
  });
}
