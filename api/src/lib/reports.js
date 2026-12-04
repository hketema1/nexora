// ============================================================
// NEXORA - loads a month's data from Cosmos DB and runs the budget math.
// Used by the summary endpoint and by the daily scheduled check.
// ============================================================

const store = require("./store");
const { summarize, buildAlerts } = require("./summary");
const { previousMonth } = require("./validate");

async function monthSummary(month) {
  const prev = previousMonth(month);
  const [budgets, transactions] = await Promise.all([
    store.list("budget", [month]),
    store.list("transaction", [month, prev]),
  ]);
  return summarize(
    month,
    budgets,
    transactions.filter((t) => t.month === month),
    transactions.filter((t) => t.month === prev)
  );
}

// Checks the month's budgets and saves the result, so the dashboard can
// show what the last scheduled run found.
async function runBudgetCheck(month, trigger, plaidResult) {
  const summary = await monthSummary(month);
  return store.save({
    id: "alerts-latest",
    type: "alerts",
    month,
    trigger,
    ranAt: new Date().toISOString(),
    plaid: plaidResult || null,
    alerts: buildAlerts(summary),
  });
}

module.exports = { monthSummary, runBudgetCheck };
