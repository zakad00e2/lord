import test from 'node:test';
import assert from 'node:assert/strict';
import { reconcileCart } from '../src/commerce-client.js';

test('reconcile lines independently against live visibility and sizes', () => {
  const hidden = { slug: 'hidden', size: 'S', quantity: 1 };
  const valid = { slug: 'live', size: 'M', quantity: 2 };
  const products = [{ slug: 'live', sizes: ['M'], active: true }, { slug: 'hidden', sizes: ['S'], active: false }];
  assert.deepEqual(reconcileCart([hidden, valid], products), [valid]);
  assert.deepEqual(reconcileCart([null, { ...valid, size: 'L' }, valid, valid], products), [valid]);
});

test('pending checkout remembers only the token and never replaces an unresolved attempt', async () => {
  const { rememberSubmission, forgetSubmission } = await import('../src/commerce-client.js');
  const values = new Map();
  const storage = { getItem: k => values.get(k), setItem: (k,v) => values.set(k,v), removeItem: k => values.delete(k) };
  assert.equal(rememberSubmission(storage, 'first'), true);
  assert.equal(rememberSubmission(storage, 'first'), true);
  assert.equal(rememberSubmission(storage, 'next'), false);
  forgetSubmission(storage, 'next');
  assert.deepEqual([...values.values()], ['first']);
  forgetSubmission(storage, 'first');
  assert.equal(rememberSubmission(storage, 'next'), true);
});
