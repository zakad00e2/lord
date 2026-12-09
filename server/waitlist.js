import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { json, Router } from 'express';
import { rateLimit } from 'express-rate-limit';

export function openWaitlist(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS launch_waitlist (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      sent_at INTEGER,
      retry_after INTEGER NOT NULL DEFAULT 0
    );
  `);
  const insert = db.prepare('INSERT INTO launch_waitlist (id, email) VALUES (?, ?) ON CONFLICT(email) DO NOTHING');
  const pending = db.prepare(`
    SELECT id, email FROM launch_waitlist
    WHERE sent_at IS NULL AND retry_after <= ? ORDER BY rowid LIMIT 20
  `);
  const markSent = db.prepare('UPDATE launch_waitlist SET sent_at = ? WHERE id = ?');
  const retryLater = db.prepare('UPDATE launch_waitlist SET retry_after = ? WHERE id = ?');

  return {
    add: (email) => insert.run(randomUUID(), email),
    pending: (now = Date.now()) => pending.all(now),
    markSent: (id, now) => markSent.run(now, id),
    retryLater: (id, until) => retryLater.run(until, id),
    close: () => db.close(),
  };
}

export function createLaunchRouter(waitlist, storeOpen, saveToSheet) {
  const router = Router();
  router.use((_request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  router.get('/launch-status', (_request, response) => response.json({ open: storeOpen }));
  router.post('/launch-waitlist',
    rateLimit({ windowMs: 10 * 60_000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false }),
    json({ limit: '2kb' }),
    async (request, response) => {
      if (storeOpen) return response.status(409).json({ open: true });

      const email = typeof request.body?.email === 'string' ? request.body.email.trim().toLowerCase() : '';
      if (email.length > 254 || !/^[^\s@<>]+@[^\s@<>.]+(?:\.[^\s@<>.]+)+$/.test(email)) {
        return response.status(400).json({ error: 'invalid_email' });
      }

      if (saveToSheet) {
        try {
          const result = await saveToSheet(email);
          if (result?.error === 'duplicate_email') return response.status(422).json({ error: 'duplicate_email' });
        } catch {
          return response.status(503).json({ error: 'signup_unavailable' });
        }
      }
      const result = waitlist.add(email);
      if (!saveToSheet && result.changes === 0) return response.status(422).json({ error: 'duplicate_email' });
      return response.json({ ok: true });
    },
  );
  return router;
}

export async function sendLaunchNotices(waitlist, send, now = Date.now()) {
  for (const subscriber of waitlist.pending(now)) {
    try {
      const { accepted, backOff } = await send(subscriber);
      if (accepted) {
        waitlist.markSent(subscriber.id, Date.now());
        continue;
      }
      waitlist.retryLater(subscriber.id, now + 60_000);
      if (backOff) return;
    } catch {
      waitlist.retryLater(subscriber.id, now + 60_000);
      console.error('Launch email could not be sent. The notification will be retried.');
      return;
    }
  }
}
