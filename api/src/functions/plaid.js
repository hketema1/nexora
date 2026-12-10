// ============================================================
// NEXORA - Import sample bank transactions from Plaid Sandbox
//   POST /api/plaid/import -> { imported, skipped, removed }
// The daily timer (dailyBudgetCheck.js) runs the same sync automatically.
// Signed-in users only: every call reads and writes the caller's own data.
// ============================================================

const { app } = require("@azure/functions");
const plaid = require("../lib/plaid");
const store = require("../lib/store");
const { HttpError } = require("../lib/http");
const { withUser } = require("../lib/auth");

app.http("plaidImport", {
  route: "plaid/import",
  methods: ["POST"],
  authLevel: "anonymous",
  handler: withUser("plaidImport", async (request, context, user) => {
    if (!plaid.configured()) {
      throw new HttpError(503, "Plaid is not configured: add PLAID_CLIENT_ID and PLAID_SECRET app settings.");
    }
    return plaid.syncTransactions(store.forUser(user.userId));
  }),
});

app.http("plaidStatus", {
  route: "plaid/status",
  methods: ["GET"],
  authLevel: "anonymous",
  handler: withUser("plaidStatus", async (request, context, user) => {
    const item = plaid.configured() ? await store.forUser(user.userId).get(plaid.ITEM_ID) : null;
    return {
      configured: plaid.configured(),
      connected: Boolean(item),
      lastSyncAt: item ? item.lastSyncAt || null : null,
    };
  }),
});
