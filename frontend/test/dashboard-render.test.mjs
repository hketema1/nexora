import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';

// Catches "white screen" errors: every screen must render without throwing.
test('app shell and every screen render without a React runtime error', async () => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' });
  try {
    const { default: App } = await vite.ssrLoadModule('/src/App.jsx');
    const html = renderToString(React.createElement(App));
    assert.match(html, /NEXORA/);
    assert.match(html, /Sign in to demo/);
    assert.doesNotMatch(html, /Spending dashboard/);
    const { startDemoSession, endDemoSession } = await vite.ssrLoadModule('/src/demo-auth.mjs');
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
    const values = new Map();
    const storage = { getItem: k => values.get(k), setItem: (k,v) => values.set(k,v), removeItem: k => values.delete(k) };
    Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: storage });
    try {
      startDemoSession(storage);
      const dashboard = renderToString(React.createElement(App));
      assert.match(dashboard, /Spending dashboard/);
      assert.match(dashboard, /Sign out/);
      endDemoSession(storage);
      assert.match(renderToString(React.createElement(App)), /Sign in to demo/);
    } finally {
      if (previous) Object.defineProperty(globalThis, 'sessionStorage', previous);
      else delete globalThis.sessionStorage;
    }
    for (const name of ['Transactions', 'Budgets', 'Receipts']) {
      const { default: Screen } = await vite.ssrLoadModule(`/src/components/${name}.jsx`);
      assert.ok(renderToString(React.createElement(Screen, { month: '2026-12', goTo: () => {} })).length > 0, name);
    }
  } finally {
    await vite.close();
  }
});
