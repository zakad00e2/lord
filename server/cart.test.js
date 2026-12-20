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
