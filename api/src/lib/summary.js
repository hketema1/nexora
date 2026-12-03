// ============================================================
// NEXORA - budget math. Pure functions (no database), so they are
// easy to test: see api/test/summary.test.js
// ============================================================

const WARNING_PERCENT = 80;

// budgets: [{category, limitCents}] for the month
// transactions: [{category, amountCents, date}] for the month
// previous: transactions for the month before (for the comparison chart)
function summarize(month, budgets, transactions, previous = []) {
  const spentBy = totalsByCategory(transactions);
  const previousBy = totalsByCategory(previous);
  const names = new Set([...budgets.map((b) => b.category), ...Object.keys(spentBy)]);

  const categories = [...names].map((name) => {
    const budget = budgets.find((b) => b.category === name);
    const limitCents = budget ? budget.limitCents : 0;
    const spentCents = spentBy[name] || 0;
    const percentUsed = limitCents ? Math.round((spentCents / limitCents) * 100) : null;
    let status = "ok";
    if (!limitCents) status = "unbudgeted";
    else if (spentCents > limitCents) status = "over";
    else if (percentUsed >= WARNING_PERCENT) status = "warning";
    return {
      category: name,
      budgetId: budget ? budget.id : null,
      limitCents,
      spentCents,
      remainingCents: limitCents - spentCents,
      percentUsed,
      previousSpentCents: previousBy[name] || 0,
      status,
    };
  });
  categories.sort((a, b) => b.spentCents - a.spentCents || b.limitCents - a.limitCents);

  const totalSpentCents = sum(transactions.map((t) => t.amountCents));
  const totalBudgetCents = sum(budgets.map((b) => b.limitCents));

  return {
    month,
    totalSpentCents,
    totalBudgetCents,
    remainingCents: totalBudgetCents - totalSpentCents,
    previousTotalSpentCents: sum(previous.map((t) => t.amountCents)),
    transactionCount: transactions.length,
    categories,
    daily: dailySpending(month, transactions),
  };
}

// Running total for each day of the month, for the "spending over time" chart.
function dailySpending(month, transactions) {
  const [year, monthNumber] = month.split("-").map(Number);
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const byDay = new Array(days).fill(0);
  for (const t of transactions) {
    const day = Number(t.date.slice(8, 10));
    if (day >= 1 && day <= days) byDay[day - 1] += t.amountCents;
  }
  let running = 0;
  return byDay.map((cents, i) => {
    running += cents;
    return { day: i + 1, spentCents: cents, cumulativeCents: running };
  });
}

// Alerts for categories that are close to or over their limit.
function buildAlerts(summary) {
  return summary.categories
    .filter((c) => c.status === "over" || c.status === "warning")
    .map((c) => ({
      category: c.category,
      level: c.status,
      percentUsed: c.percentUsed,
      message:
        c.status === "over"
          ? `${c.category} is over budget by ${dollars(-c.remainingCents)} (${c.percentUsed}% used).`
          : `${c.category} has used ${c.percentUsed}% of its budget; ${dollars(c.remainingCents)} left.`,
    }));
}

function totalsByCategory(transactions) {
  const out = {};
  for (const t of transactions) out[t.category] = (out[t.category] || 0) + t.amountCents;
  return out;
}

function sum(values) {
  return values.reduce((a, b) => a + b, 0);
}

function dollars(cents) {
  return "$" + (cents / 100).toFixed(2);
}

module.exports = { summarize, dailySpending, buildAlerts, WARNING_PERCENT };
