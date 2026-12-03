// Tests for the budget math and data mapping. No Azure account needed.
// Run: cd api && npm test

const test = require("node:test");
const assert = require("node:assert/strict");
const { summarize, buildAlerts, dailySpending } = require("../src/lib/summary");
const { previousMonth } = require("../src/lib/validate");
const { categoryFromPlaid, categoryFromReceipt } = require("../src/lib/categories");
const { toTransaction } = require("../src/lib/plaid-map");
const { parseReceipt } = require("../src/lib/docintel");

const budgets = [
  { id: "b1", category: "Groceries", limitCents: 30000 },
  { id: "b2", category: "Dining", limitCents: 10000 },
  { id: "b3", category: "Transportation", limitCents: 5000 },
];
const spending = [
  { category: "Groceries", amountCents: 22000, date: "2026-12-02" },
  { category: "Dining", amountCents: 12550, date: "2026-12-03" },
  { category: "Transportation", amountCents: 4100, date: "2026-12-03" },
  { category: "Shopping", amountCents: 1999, date: "2026-12-10" },
];

test("proposal example: $300 grocery limit, $220 spent leaves $80", () => {
  const s = summarize("2026-12", budgets, spending);
  const groceries = s.categories.find((c) => c.category === "Groceries");
  assert.equal(groceries.remainingCents, 8000);
  assert.equal(groceries.percentUsed, 73);
  assert.equal(groceries.status, "ok");
});

test("statuses: over, warning (80%+) and spending with no budget", () => {
  const s = summarize("2026-12", budgets, spending);
  const status = Object.fromEntries(s.categories.map((c) => [c.category, c.status]));
  assert.deepEqual(status, {
    Groceries: "ok", Dining: "over", Transportation: "warning", Shopping: "unbudgeted",
  });
  assert.equal(s.totalSpentCents, 40649);
  assert.equal(s.totalBudgetCents, 45000);
});

test("alerts list only warning and over-budget categories", () => {
  const alerts = buildAlerts(summarize("2026-12", budgets, spending));
  assert.deepEqual(alerts.map((a) => [a.category, a.level]), [["Dining", "over"], ["Transportation", "warning"]]);
  assert.match(alerts[0].message, /over budget by \$25\.50/);
});

test("compares against last month per category", () => {
  const s = summarize("2026-12", budgets, spending, [{ category: "Dining", amountCents: 5000, date: "2026-11-20" }]);
  assert.equal(s.previousTotalSpentCents, 5000);
  assert.equal(s.categories.find((c) => c.category === "Dining").previousSpentCents, 5000);
});

test("daily running total covers every day of the month", () => {
  const days = dailySpending("2026-02", [{ amountCents: 100, date: "2026-02-03" }]);
  assert.equal(days.length, 28);
  assert.equal(days[2].spentCents, 100);
  assert.equal(days[27].cumulativeCents, 100);
});

test("previous month wraps across the year", () => {
  assert.equal(previousMonth("2026-01"), "2025-12");
  assert.equal(previousMonth("2026-12"), "2026-11");
});

test("Plaid categories map to NEXORA categories; income is skipped", () => {
  assert.equal(categoryFromPlaid({ primary: "FOOD_AND_DRINK", detailed: "FOOD_AND_DRINK_GROCERIES" }), "Groceries");
  assert.equal(categoryFromPlaid({ primary: "FOOD_AND_DRINK", detailed: "FOOD_AND_DRINK_COFFEE" }), "Dining");
  assert.equal(categoryFromPlaid({ primary: "RENT_AND_UTILITIES", detailed: "RENT_AND_UTILITIES_RENT" }), "Housing");
  assert.equal(categoryFromPlaid({ primary: "INCOME" }), null);
  assert.equal(categoryFromPlaid(null, ["Travel", "Taxi"]), "Transportation");
});

test("Plaid transaction becomes a NEXORA transaction in cents", () => {
  const t = toTransaction({
    transaction_id: "abc", amount: 12.5, date: "2026-12-01", name: "UBER 063015",
    merchant_name: "Uber", personal_finance_category: { primary: "TRANSPORTATION" },
  });
  assert.equal(t.id, "plaid-abc");
  assert.equal(t.amountCents, 1250);
  assert.equal(t.month, "2026-12");
  assert.equal(t.category, "Transportation");
  // Money coming in (negative amount in Plaid) is not spending
  assert.equal(toTransaction({ transaction_id: "x", amount: -500, date: "2026-12-01" }), null);
});

test("receipt fields are read from Document Intelligence output", () => {
  const r = parseReceipt({
    documents: [{
      docType: "receipt.retailMeal",
      confidence: 0.91,
      fields: {
        MerchantName: { valueString: "Contoso Cafe" },
        Total: { valueCurrency: { amount: 23.47 } },
        TransactionDate: { valueDate: "2026-12-01" },
      },
    }],
  });
  assert.deepEqual(r, { merchant: "Contoso Cafe", amountCents: 2347, date: "2026-12-01", category: "Dining", confidence: 91 });
  assert.equal(categoryFromReceipt("Trader Joe's #552", "receipt.supplies"), "Groceries");
  assert.equal(parseReceipt({ documents: [] }).amountCents, null);
});
