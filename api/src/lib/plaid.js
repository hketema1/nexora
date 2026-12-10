// ============================================================
// NEXORA - Plaid Sandbox: sample bank transactions, no real bank account
//
// App settings: PLAID_CLIENT_ID, PLAID_SECRET (from dashboard.plaid.com,
// Sandbox keys). Only the sandbox environment is ever called.
//
// Flow: create a sandbox bank login -> exchange it for an access token
// (kept in Cosmos DB) -> /transactions/sync pulls new transactions, and a
// saved cursor means each run only fetches what changed since the last one.
//
// Each user has their own sandbox bank connection ("plaid-item" document in
// their own partition). The functions below take that user's `db`
// (store.forUser(userId)), so one user's import never touches another's data.
// Note: Plaid's sandbox test bank returns the same sample transactions to
// everyone; real per-person bank data would need Plaid Link + production keys.
// ============================================================

const { toTransaction } = require("./plaid-map");

const BASE_URL = "https://sandbox.plaid.com";
const SANDBOX_BANK = "ins_109508"; // "First Platypus Bank", Plaid's test bank
const ITEM_ID = "plaid-item";

function configured() {
  return Boolean(process.env.PLAID_CLIENT_ID && process.env.PLAID_SECRET);
}

async function plaid(path, body) {
  const response = await fetch(BASE_URL + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.PLAID_CLIENT_ID,
      secret: process.env.PLAID_SECRET,
      ...body,
    }),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(`Plaid ${path} failed: ${data.error_code || response.status} ${data.error_message || ""}`.trim());
  }
  return data;
}

// Creates the sandbox bank connection once and remembers it.
async function getOrCreateItem(db) {
  const existing = await db.get(ITEM_ID);
  if (existing) return existing;
  const { public_token } = await plaid("/sandbox/public_token/create", {
    institution_id: SANDBOX_BANK,
    initial_products: ["transactions"],
  });
  const { access_token, item_id } = await plaid("/item/public_token/exchange", { public_token });
  return db.save({
    id: ITEM_ID,
    type: "plaidItem",
    accessToken: access_token, // sandbox-only token; never sent to the browser
    itemId: item_id,
    cursor: null,
    connectedAt: new Date().toISOString(),
  });
}

async function syncTransactions(db) {
  const item = await getOrCreateItem(db);
  let cursor = item.cursor;
  const added = [];
  const removed = [];

  // A brand-new sandbox item needs a few seconds before its data is ready.
  for (let attempt = 0; attempt < 10; attempt++) {
    let hasMore = true;
    let status = null;
    while (hasMore) {
      const page = await plaid("/transactions/sync", {
        access_token: item.accessToken,
        cursor: cursor || undefined,
        count: 250,
      });
      added.push(...page.added, ...page.modified);
      removed.push(...page.removed);
      cursor = page.next_cursor;
      hasMore = page.has_more;
      status = page.transactions_update_status;
    }
    if (added.length || removed.length || item.cursor || status !== "NOT_READY") break;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  let imported = 0;
  let skipped = 0;
  for (const t of added) {
    const doc = toTransaction(t);
    if (!doc) {
      skipped++;
      continue;
    }
    // Keep a category the user changed by hand.
    const previous = await db.get(doc.id);
    if (previous) doc.category = previous.category;
    await db.save(doc);
    imported++;
  }
  for (const r of removed) await db.remove("plaid-" + r.transaction_id);

  await db.save({ ...item, cursor, lastSyncAt: new Date().toISOString() });
  return { imported, skipped, removed: removed.length };
}

module.exports = { configured, syncTransactions, ITEM_ID };
