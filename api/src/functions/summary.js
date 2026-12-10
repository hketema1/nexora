// ============================================================
// NEXORA - Dashboard numbers and budget alerts
//   GET  /api/summary?month=2026-12  -> spent vs. limit per category,
//                                       daily running total, last month's totals
//   GET  /api/alerts                 -> what the last budget check found
//   POST /api/alerts/run             -> run the budget check now
// The same check also runs every day on a timer (dailyBudgetCheck.js).
// Signed-in users only: every call reads and writes the caller's own data.
// ============================================================

const { app } = require("@azure/functions");
const store = require("../lib/store");
const check = require("../lib/validate");
const { monthSummary, runBudgetCheck } = require("../lib/reports");
const { withUser } = require("../lib/auth");

app.http("getSummary", {
  route: "summary",
  methods: ["GET"],
  authLevel: "anonymous",
  handler: withUser("getSummary", async (request, context, user) => {
    return monthSummary(store.forUser(user.userId), check.month(request.query.get("month")));
  }),
});

app.http("getAlerts", {
  route: "alerts",
  methods: ["GET"],
  authLevel: "anonymous",
  handler: withUser("getAlerts", async (request, context, user) => {
    return (await store.forUser(user.userId).get("alerts-latest")) || { ranAt: null, alerts: [] };
  }),
});

app.http("runAlerts", {
  route: "alerts/run",
  methods: ["POST"],
  authLevel: "anonymous",
  handler: withUser("runAlerts", async (request, context, user) => {
    return runBudgetCheck(store.forUser(user.userId), check.currentMonth(), "manual");
  }),
});
