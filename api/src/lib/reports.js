// ============================================================
// NEXORA - loads a month's data from Cosmos DB and runs the budget math.
// Used by the summary endpoint and by the daily scheduled check.
// `db` is one user's data: store.forUser(userId).
// ============================================================

const { summarize, buildAlerts } = require("./summary");
const { previousMonth } = require("./validate");

async function monthSummary(db, month) {
  const prev = previousMonth(month);
  const [budgets, transactions] = await Promise.all([
    db.list("budget", [month]),
    db.list("transaction", [month, prev]),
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
async function runBudgetCheck(db, month, trigger, plaidResult) {
  const summary = await monthSummary(db, month);
  return db.save({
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
