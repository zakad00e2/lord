import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import { createLaunchRouter, openWaitlist, sendLaunchNotices } from './waitlist.js';

async function startApi(t, waitlist, storeOpen) {
  const server = express().use('/api', createLaunchRouter(waitlist, storeOpen))
    .listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  return {
    status: () => fetch(`${base}/launch-status`),
    signUp: (email) => fetch(`${base}/launch-waitlist`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    }),
  };
}

test('the closed store accepts valid addresses once and retains them after a restart', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'lord-waitlist-'));
  t.after(() => rmSync(folder, { force: true, recursive: true }));
  const path = join(folder, 'test.sqlite');
  const waitlist = openWaitlist(path);
  const api = await startApi(t, waitlist, false);
  assert.deepEqual(await (await api.status()).json(), { open: false });
  assert.equal((await api.signUp('invalid')).status, 400);
  assert.equal((await api.signUp('  Visitor@example.com  ')).status, 200);
  assert.equal((await api.signUp('visitor@example.com')).status, 422);
  waitlist.close();

  const reopened = openWaitlist(path);
  try {
    assert.deepEqual(reopened.pending().map(({ email }) => email), ['visitor@example.com']);
  } finally {
    reopened.close();
  }
});

test('the open store declines waitlist signups', async (t) => {
  const waitlist = openWaitlist(':memory:');
  t.after(() => waitlist.close());
  const api = await startApi(t, waitlist, true);
  assert.deepEqual(await (await api.status()).json(), { open: true });
  assert.equal((await api.signUp('visitor@example.com')).status, 409);
  assert.equal(waitlist.pending().length, 0);
});

test('the launch worker skips accepted messages and retries failed messages with the same ID', async (t) => {
  const waitlist = openWaitlist(':memory:');
  t.after(() => waitlist.close());
  waitlist.add('retry@example.com');
  waitlist.add('delivered@example.com');
  const requests = [];
  const send = async (subscriber) => {
    requests.push(subscriber);
    return { accepted: subscriber.email !== 'retry@example.com' || requests.length > 2 };
  };
  const startedAt = Date.now();
  await sendLaunchNotices(waitlist, send, startedAt);
  assert.equal(waitlist.pending(startedAt).length, 0);
  await sendLaunchNotices(waitlist, send, startedAt + 60_000);
  assert.equal(requests.length, 3);
  assert.deepEqual(requests[2], requests[0]);
  assert.equal(waitlist.pending(startedAt + 60_000).length, 0);
});

test('signup reports failure when the sheet rejects a registration', async (t) => {
  const waitlist = openWaitlist(':memory:');
  t.after(() => waitlist.close());
  const server = express().use('/api', createLaunchRouter(waitlist, false, async () => { throw new Error('unavailable'); })).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/launch-waitlist`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email:'visitor@example.com'})});
  assert.equal(response.status, 503);
  assert.equal(waitlist.pending().length, 0);
});
