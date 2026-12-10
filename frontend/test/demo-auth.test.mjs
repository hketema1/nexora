import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_EMAIL, DEMO_PASSWORD, validDemoCredentials, hasDemoSession, startDemoSession, endDemoSession } from '../src/demo-auth.mjs';
test('demo credentials accept correct values and reject invalid values', () => {
  assert.equal(validDemoCredentials(DEMO_EMAIL, DEMO_PASSWORD), true);
  assert.equal(validDemoCredentials(' DEMO@NEXORA.EXAMPLE ', DEMO_PASSWORD), true);
  assert.equal(validDemoCredentials(DEMO_EMAIL, 'wrong'), false);
  assert.equal(validDemoCredentials('', DEMO_PASSWORD), false);
});
test('demo session persists and logout clears it', () => {
  const values = new Map();
  const storage = { getItem: k => values.get(k), setItem: (k,v) => values.set(k,v), removeItem: k => values.delete(k) };
  assert.equal(hasDemoSession(storage), false);
  startDemoSession(storage);
  assert.equal(hasDemoSession(storage), true);
  endDemoSession(storage);
  assert.equal(hasDemoSession(storage), false);
});
test('blocked storage does not crash demo helpers', () => {
  const storage = { getItem(){throw Error('blocked')}, setItem(){throw Error('blocked')}, removeItem(){throw Error('blocked')} };
  assert.equal(hasDemoSession(storage), false);
  assert.doesNotThrow(() => startDemoSession(storage));
  assert.doesNotThrow(() => endDemoSession(storage));
});
