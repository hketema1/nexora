// ============================================================
// NEXORA - Monthly budgets (a spending limit per category per month)
//   GET    /api/budgets?month=2026-12
//   POST   /api/budgets        { month, category, limitCents }  (creates or replaces)
//   DELETE /api/budgets/{id}
// ============================================================

const { app } = require("@azure/functions");
const store = require("../lib/store");
const check = require("../lib/validate");
const { handle, readJson, HttpError } = require("../lib/http");

function budgetId(month, category) {
  return "budget-" + month + "-" + category.toLowerCase();
}

app.http("listBudgets", {
  route: "budgets",
  methods: ["GET"],
  authLevel: "anonymous",
  handler: handle("listBudgets", async (request) => {
    const month = check.month(request.query.get("month"));
    const budgets = await store.list("budget", [month]);
    return budgets.sort((a, b) => a.category.localeCompare(b.category));
  }),
});

app.http("saveBudget", {
  route: "budgets",
  methods: ["POST"],
  authLevel: "anonymous",
  handler: handle("saveBudget", async (request) => {
    const body = await readJson(request);
    const month = check.month(body.month);
    const category = check.category(body.category);
    const limitCents = check.cents(body.limitCents, "limitCents");
    const saved = await store.save({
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
  handler: handle("deleteBudget", async (request) => {
    const id = request.params.id;
    if (!id.startsWith("budget-")) throw new HttpError(400, "Not a budget id");
    if (!(await store.remove(id))) throw new HttpError(404, "Budget not found");
    return { status: 204 };
  }),
});
