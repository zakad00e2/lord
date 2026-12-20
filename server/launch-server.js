import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import express from 'express';
import { createCommerce } from './commerce.js';
import { createLaunchRouter, openWaitlist, sendLaunchNotices } from './waitlist.js';

export function createLaunchApp(env) {
  if (Boolean(env.WAITLIST_SHEET_URL) !== Boolean(env.WAITLIST_SHEET_SECRET)) {
    throw new Error('Set both WAITLIST_SHEET_URL and WAITLIST_SHEET_SECRET.');
  }
  const storeOpen = env.STORE_OPEN === 'true';
  const defaultDatabase = fileURLToPath(new URL('../.data/launch.sqlite', import.meta.url));
  const waitlist = openWaitlist(env.STORE_DB_PATH || defaultDatabase);
  const commerce = createCommerce({ ...env, STORE_DB_PATH: env.STORE_DB_PATH || defaultDatabase });
  const app = express();
  app.disable('x-powered-by');
  if (env.TRUST_PROXY_HOPS) app.set('trust proxy', Number(env.TRUST_PROXY_HOPS));
  const saveToSheet = env.WAITLIST_SHEET_URL && env.WAITLIST_SHEET_SECRET
    ? async (email) => {
      const response = await fetch(env.WAITLIST_SHEET_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, secret: env.WAITLIST_SHEET_SECRET }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error('Sheet signup failed');
      const result = await response.json();
      if (result.error === 'duplicate_email') return result;
      if (result.ok !== true) throw new Error('Sheet signup failed');
      return result;
    }
    : undefined;
  app.use('/api', createLaunchRouter(waitlist, storeOpen, saveToSheet));
  app.use('/api', commerce.router);
  app.use('/api', (_request, response) => response.status(404).json({ error: 'not_found' }));
  const close = () => {
    commerce.close();
    waitlist.close();
  };
  return { app, waitlist: { ...waitlist, close }, storeOpen };
}

function createSender(env) {
  const { RESEND_API_KEY, LAUNCH_FROM, STORE_URL } = env;
  const storeUrl = URL.canParse(STORE_URL) ? new URL(STORE_URL) : null;
  if (!RESEND_API_KEY || !LAUNCH_FROM || storeUrl?.protocol !== 'https:') {
    throw new Error('Set RESEND_API_KEY, LAUNCH_FROM, and a public HTTPS STORE_URL before opening the store.');
  }

  return async ({ id, email }) => {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `lord-store-opening/${id}`,
      },
      body: JSON.stringify({
        from: LAUNCH_FROM,
        to: [email],
        subject: 'افتتح متجر لورد',
        text: `متجر لورد مفتوح الآن. تصفّح التشكيلة من هنا:\n${storeUrl.href}\n\nوصلك هذا البريد لأنك طلبت إشعار الإطلاق.`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const backOff = response.status === 429 || response.status >= 500
      || response.status === 401 || response.status === 403;
    if (!response.ok) console.error(`Launch email API returned HTTP ${response.status}.`);
    await response.body?.cancel();
    await delay(1000);
    return { accepted: response.ok, backOff };
  };
}

export function startProductionServer(env) {
  const dist = fileURLToPath(new URL('../dist', import.meta.url));
  const index = fileURLToPath(new URL('../dist/index.html', import.meta.url));
  if (!existsSync(index)) throw new Error('Run npm run build before starting the store.');

  const send = env.STORE_OPEN === 'true' ? createSender(env) : null;
  const { app, waitlist } = createLaunchApp(env);
  app.use(express.static(dist, { index: false, redirect: false }));
  app.get('/{*path}', (_request, response) => {
    response.set('Cache-Control', 'no-store').sendFile(index);
  });

  const port = Number(env.PORT ?? 4173);
  const server = app.listen(port, env.HOST || '0.0.0.0', () => {
    console.log(`LORD listening on port ${server.address().port}.`);
    if (send) void deliverNotices();
  });

  async function deliverNotices() {
    try {
      await sendLaunchNotices(waitlist, send);
    } finally {
      setTimeout(() => void deliverNotices(), 15_000).unref();
    }
  }
}
