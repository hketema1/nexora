// ============================================================
// NEXORA - Transactions (money spent)
//   GET    /api/transactions?month=2026-12
//   POST   /api/transactions        { date, merchant, amountCents, category, receiptBlob? }
//   PATCH  /api/transactions/{id}   { category }   (re-categorize)
//   DELETE /api/transactions/{id}
// Transactions also arrive from Plaid (plaid.js); this file covers the
// ones a user types in or saves from a scanned receipt.
// Signed-in users only: every call reads and writes the caller's own data.
// ============================================================

const crypto = require("crypto");
const { app } = require("@azure/functions");
const store = require("../lib/store");
const check = require("../lib/validate");
const { readJson, HttpError } = require("../lib/http");
const { withUser } = require("../lib/auth");

const RECEIPT_BLOB_RE = /^\d{4}-\d{2}\/[0-9a-f-]{36}\.(jpg|png|pdf)$/;

app.http("listTransactions", {
  route: "transactions",
  methods: ["GET"],
  authLevel: "anonymous",
  handler: withUser("listTransactions", async (request, context, user) => {
    const month = check.month(request.query.get("month"));
    const transactions = await store.forUser(user.userId).list("transaction", [month]);
    return transactions.sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || "").localeCompare(a.createdAt || ""));
  }),
});

app.http("addTransaction", {
  route: "transactions",
  methods: ["POST"],
  authLevel: "anonymous",
  handler: withUser("addTransaction", async (request, context, user) => {
    const body = await readJson(request);
    const date = check.date(body.date);
    let receiptBlob = null;
    if (body.receiptBlob != null) {
      if (typeof body.receiptBlob !== "string" || !RECEIPT_BLOB_RE.test(body.receiptBlob)) {
        throw new HttpError(400, "receiptBlob is not a valid receipt name");
      }
      receiptBlob = body.receiptBlob;
    }
    const saved = await store.forUser(user.userId).save({
      id: "txn-" + crypto.randomUUID(),
      type: "transaction",
      date,
      month: date.slice(0, 7),
      merchant: check.text(body.merchant, "merchant"),
      amountCents: check.cents(body.amountCents),
      category: check.category(body.category),
      source: receiptBlob ? "receipt" : "manual",
      receiptBlob,
      createdAt: new Date().toISOString(),
    });
    return { status: 201, jsonBody: saved };
  }),
});

app.http("updateTransaction", {
  route: "transactions/{id}",
  methods: ["PATCH"],
  authLevel: "anonymous",
  handler: withUser("updateTransaction", async (request, context, user) => {
    const body = await readJson(request);
    const db = store.forUser(user.userId);
    const existing = await db.get(request.params.id);
    if (!existing || existing.type !== "transaction") throw new HttpError(404, "Transaction not found");
    return db.save({ ...existing, category: check.category(body.category) });
  }),
});

app.http("deleteTransaction", {
  route: "transactions/{id}",
  methods: ["DELETE"],
  authLevel: "anonymous",
  handler: withUser("deleteTransaction", async (request, context, user) => {
    // Only looks in the caller's own data: another user's id is simply "not found".
    const db = store.forUser(user.userId);
    const existing = await db.get(request.params.id);
    if (!existing || existing.type !== "transaction") throw new HttpError(404, "Transaction not found");
    await db.remove(existing.id);
    return { status: 204 };
  }),
});
