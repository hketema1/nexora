// ============================================================
// NEXORA - Scheduled job: every day at 13:00 UTC (8 or 9 AM Eastern)
// For EACH user who has signed in (has a profile), one at a time:
//   1. pulls new transactions from Plaid Sandbox, if that user connected it
//   2. checks this month's spending against that user's budgets
//   3. saves that user's alerts, which their dashboard shows
// One user's failure is logged and does not stop the others.
// ============================================================

const { app } = require("@azure/functions");
const store = require("../lib/store");
const plaid = require("../lib/plaid");
const { runBudgetCheck } = require("../lib/reports");
const { currentMonth } = require("../lib/validate");

async function checkUser(userId, month, context) {
  const db = store.forUser(userId);
  let plaidResult = null;
  // Only users who pressed "Import" once have a bank connection to sync.
  if (plaid.configured() && (await db.get(plaid.ITEM_ID))) {
    try {
      plaidResult = await plaid.syncTransactions(db);
    } catch (error) {
      // Still check budgets with the data we already have.
      context.warn(`Plaid sync failed for one user: ${error.message}`);
      plaidResult = { error: error.message };
    }
  }
  return runBudgetCheck(db, month, "schedule", plaidResult);
}

app.timer("dailyBudgetCheck", {
  schedule: "0 0 13 * * *",
  handler: async (timer, context) => {
    const month = currentMonth();
    const userIds = await store.listUserIds();
    let alerts = 0;
    let failed = 0;
    for (const userId of userIds) {
      try {
        const result = await checkUser(userId, month, context);
        alerts += result.alerts.length;
      } catch (error) {
        failed++;
        context.error(`Budget check failed for one user: ${error.message}`);
      }
    }
    context.log(`Budget check for ${month}: ${userIds.length} user(s), ${alerts} alert(s), ${failed} failure(s)`);
  },
});
