// ============================================================
// NEXORA - turns one Plaid transaction into a NEXORA transaction.
// Kept apart from plaid.js so it can be tested without Azure.
// ============================================================

const { categoryFromPlaid } = require("./categories");

// Plaid amount: positive = money spent. We keep only spending.
function toTransaction(t) {
  if (!(t.amount > 0)) return null;
  const category = categoryFromPlaid(t.personal_finance_category, t.category);
  if (!category) return null;
  return {
    id: "plaid-" + t.transaction_id,
    type: "transaction",
    date: t.date,
    month: t.date.slice(0, 7),
    merchant: (t.merchant_name || t.name || "Unknown").slice(0, 120),
    amountCents: Math.round(t.amount * 100),
    category,
    source: "plaid",
    receiptBlob: null,
    createdAt: new Date().toISOString(),
  };
}

module.exports = { toTransaction };
