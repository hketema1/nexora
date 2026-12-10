// ============================================================
// NEXORA - Monthly budgets (a spending limit per category per month)
//   GET    /api/budgets?month=2026-12
//   POST   /api/budgets        { month, category, limitCents }  (creates or replaces)
//   DELETE /api/budgets/{id}
// Signed-in users only: every call reads and writes the caller's own data.
// ============================================================

const { app } = require("@azure/functions");
const store = require("../lib/store");
const check = require("../lib/validate");
const { readJson, HttpError } = require("../lib/http");
const { withUser } = require("../lib/auth");

function budgetId(month, category) {
  return "budget-" + month + "-" + category.toLowerCase();
}

app.http("listBudgets", {
  route: "budgets",
  methods: ["GET"],
  authLevel: "anonymous",
  handler: withUser("listBudgets", async (request, context, user) => {
    const month = check.month(request.query.get("month"));
    const budgets = await store.forUser(user.userId).list("budget", [month]);
    return budgets.sort((a, b) => a.category.localeCompare(b.category));
  }),
});

app.http("saveBudget", {
  route: "budgets",
  methods: ["POST"],
  authLevel: "anonymous",
  handler: withUser("saveBudget", async (request, context, user) => {
    const body = await readJson(request);
    const month = check.month(body.month);
    const category = check.category(body.category);
    const limitCents = check.cents(body.limitCents, "limitCents");
    const saved = await store.forUser(user.userId).save({
      id: budgetId(month, category),
      type: "budget",
      month,
      category,
      limitCents,
      updatedAt: new Date().toISOString(),
    });
    return { status: 200, jsonBody: saved };
  }),
});

app.http("deleteBudget", {
  route: "budgets/{id}",
  methods: ["DELETE"],
  authLevel: "anonymous",
  handler: withUser("deleteBudget", async (request, context, user) => {
    const id = request.params.id;
    if (!id.startsWith("budget-")) throw new HttpError(400, "Not a budget id");
    if (!(await store.forUser(user.userId).remove(id))) throw new HttpError(404, "Budget not found");
    return { status: 204 };
  }),
});
