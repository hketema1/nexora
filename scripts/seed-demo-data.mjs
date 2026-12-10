#!/usr/bin/env node
// ============================================================
// NEXORA - fill the app with realistic sample data for a demo.
// Creates budgets for this month and sample transactions for this month
// and last month (so the "vs. last month" chart has something to show).
//
// The data goes into ONE account: the one whose sign-in token you give.
// To get it: sign in to the website, open the browser's developer tools ->
// Network, click any request to /api/..., and copy the long value after
// "Authorization: Bearer ". It is valid for about an hour. Keep it private.
//
// Usage:
//   NEXORA_TOKEN=<token> node scripts/seed-demo-data.mjs https://<your-function-app>.azurewebsites.net/api
//   NEXORA_TOKEN=<token> node scripts/seed-demo-data.mjs http://localhost:7071/api      (local)
//
// Safe to run more than once: budgets are replaced, not duplicated.
// Transactions are added each time, so run it once per fresh database.
// ============================================================

const apiBase = (process.argv[2] || process.env.API_BASE || '').replace(/\/+$/, '');
if (!apiBase) {
  console.error('Give the API address, e.g.: node scripts/seed-demo-data.mjs https://<app>.azurewebsites.net/api');
  process.exit(1);
}
const token = (process.env.NEXORA_TOKEN || '').trim();
if (!token) {
  console.error('Set NEXORA_TOKEN to your sign-in token (see the comment at the top of this file).');
  process.exit(1);
}

const now = new Date();
const ym = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
const thisMonth = ym(now);
const lastMonth = ym(new Date(now.getFullYear(), now.getMonth() - 1, 1));
// Never put sample spending in the future.
const day = (month, n) => month + '-' + String(month === thisMonth ? Math.min(n, now.getDate()) : n).padStart(2, '0');

const budgets = {
  Housing: 90000, Groceries: 30000, Dining: 12000, Transportation: 8000,
  Utilities: 9000, Entertainment: 6000, Subscriptions: 3000,
};

const sample = [
  [1, 'Campus Apartments', 90000, 'Housing'],
  [2, 'Giant', 8423, 'Groceries'],
  [3, 'Chipotle', 1450, 'Dining'],
  [4, 'Metro SmarTrip', 4000, 'Transportation'],
  [5, 'Netflix', 1549, 'Subscriptions'],
  [6, 'Spotify', 1199, 'Subscriptions'],
  [8, "Trader Joe's", 6312, 'Groceries'],
  [9, 'Starbucks', 675, 'Dining'],
  [11, 'Pepco', 7420, 'Utilities'],
  [12, 'AMC Theatres', 3200, 'Entertainment'],
  [14, 'Uber', 2310, 'Transportation'],
  [16, 'Sweetgreen', 1588, 'Dining'],
  [18, 'Safeway', 5799, 'Groceries'],
  [21, 'Target', 4299, 'Shopping'],
  [24, 'Shake Shack', 2140, 'Dining'],
];

async function call(path, body) {
  const response = await fetch(apiBase + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`${path} -> HTTP ${response.status}: ${await response.text()}`);
  }
}

for (const [category, limitCents] of Object.entries(budgets)) {
  await call('/budgets', { month: thisMonth, category, limitCents });
  await call('/budgets', { month: lastMonth, category, limitCents });
}
console.log(`Saved ${Object.keys(budgets).length} budgets for ${lastMonth} and ${thisMonth}`);

let count = 0;
for (const [n, merchant, amountCents, category] of sample) {
  // Last month: the full list, a bit cheaper. This month: only days so far.
  await call('/transactions', { date: day(lastMonth, n), merchant, amountCents: Math.round(amountCents * 0.85), category });
  count++;
  if (n <= now.getDate()) {
    await call('/transactions', { date: day(thisMonth, n), merchant, amountCents, category });
    count++;
  }
}
await call('/alerts/run', {});
console.log(`Added ${count} transactions and ran the budget check. Open the dashboard!`);
