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
    const render = (props) => renderToString(React.createElement(App, props));

    // Nobody signed in: the sign-in page with Sign in and Create account.
    const signedOut = render({ auth: { configured: true, account: null, error: null } });
    assert.match(signedOut, /NEXORA/);
    assert.match(signedOut, /Sign in/);
    assert.match(signedOut, /Create account/);
    assert.doesNotMatch(signedOut, /Spending dashboard/);

    // Sign-in not set up: the buttons are disabled and the page says why.
    const notConfigured = render({});
    assert.match(notConfigured, /Sign-in is not set up yet/);
    assert.match(notConfigured, /disabled/);

    // Signed in: that user's workspace, with their email and Sign out.
    const signedIn = render({ auth: { configured: true, account: { username: 'ana@example.com', name: 'Ana' }, error: null } });
    assert.match(signedIn, /Spending dashboard/);
    assert.match(signedIn, /ana@example\.com/);
    assert.match(signedIn, /Sign out/);
    assert.doesNotMatch(signedIn, /DEMO USER/);

    for (const name of ['Transactions', 'Budgets', 'Receipts']) {
      const { default: Screen } = await vite.ssrLoadModule(`/src/components/${name}.jsx`);
      assert.ok(renderToString(React.createElement(Screen, { month: '2026-12', goTo: () => {} })).length > 0, name);
    }
  } finally {
    await vite.close();
  }
});
