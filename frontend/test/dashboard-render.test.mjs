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
    assert.match(html, /Spending dashboard/);
    for (const name of ['Transactions', 'Budgets', 'Receipts']) {
      const { default: Screen } = await vite.ssrLoadModule(`/src/components/${name}.jsx`);
      assert.ok(renderToString(React.createElement(Screen, { month: '2026-12', goTo: () => {} })).length > 0, name);
    }
  } finally {
    await vite.close();
  }
});
