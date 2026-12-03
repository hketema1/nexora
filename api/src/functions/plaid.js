// ============================================================
// NEXORA - Import sample bank transactions from Plaid Sandbox
//   POST /api/plaid/import -> { imported, skipped, removed }
// The daily timer (dailyBudgetCheck.js) runs the same sync automatically.
// ============================================================

const { app } = require("@azure/functions");
const plaid = require("../lib/plaid");
const store = require("../lib/store");
const { handle, HttpError } = require("../lib/http");

app.http("plaidImport", {
  route: "plaid/import",
  methods: ["POST"],
  authLevel: "anonymous",
  handler: handle("plaidImport", async () => {
    if (!plaid.configured()) {
      throw new HttpError(503, "Plaid is not configured: add PLAID_CLIENT_ID and PLAID_SECRET app settings.");
    }
    return plaid.syncTransactions();
  }),
});

app.http("plaidStatus", {
  route: "plaid/status",
  methods: ["GET"],
  authLevel: "anonymous",
  handler: handle("plaidStatus", async () => {
    const item = plaid.configured() ? await store.get(plaid.ITEM_ID) : null;
    return {
      configured: plaid.configured(),
      connected: Boolean(item),
      lastSyncAt: item ? item.lastSyncAt || null : null,
    };
  }),
});
