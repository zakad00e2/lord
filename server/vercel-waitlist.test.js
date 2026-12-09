import test from 'node:test';
import assert from 'node:assert/strict';
import { submitSignup } from '../api/launch-waitlist.js';

test('Vercel signup rejects invalid input before sending to the sheet', async () => {
  const result = await submitSignup('bad-address', { WAITLIST_SHEET_URL: 'https://example.com', WAITLIST_SHEET_SECRET: 'secret' }, () => { throw new Error('unexpected call'); });
  assert.equal(result.status, 400);
});

test('Vercel signup requires the sheet to confirm the save', async () => {
  const result = await submitSignup('visitor@example.com', { WAITLIST_SHEET_URL: 'https://example.com', WAITLIST_SHEET_SECRET: 'secret' }, async () => ({ ok: true, json: async () => ({ ok: false }) }));
  assert.equal(result.status, 503);
});

test('Vercel signup reports an email already in the sheet', async () => {
  const result = await submitSignup('visitor@example.com', { WAITLIST_SHEET_URL: 'https://example.com', WAITLIST_SHEET_SECRET: 'secret' }, async () => ({ok:true,json:async () => ({ok:false,error:'duplicate_email'})}));
  assert.equal(result.status, 422);
  assert.equal(result.body.error, 'duplicate_email');
});
