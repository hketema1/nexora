// ============================================================
// NEXORA - Scheduled job: every day at 13:00 UTC (8 or 9 AM Eastern)
//   1. pulls new transactions from Plaid Sandbox (if Plaid is set up)
//   2. checks this month's spending against each budget
//   3. saves the alerts, which the dashboard shows
// ============================================================

const { app } = require("@azure/functions");
const plaid = require("../lib/plaid");
const { runBudgetCheck } = require("../lib/reports");
const { currentMonth } = require("../lib/validate");

app.timer("dailyBudgetCheck", {
  schedule: "0 0 13 * * *",
  handler: async (timer, context) => {
    let plaidResult = null;
    if (plaid.configured()) {
      try {
        plaidResult = await plaid.syncTransactions();
      } catch (error) {
        // Still check budgets with the data we already have.
        context.warn("Plaid sync failed: " + error.message);
        plaidResult = { error: error.message };
      }
    }
    const result = await runBudgetCheck(currentMonth(), "schedule", plaidResult);
    context.log(`Budget check for ${result.month}: ${result.alerts.length} alert(s)`);
  },
});
