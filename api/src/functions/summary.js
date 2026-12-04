// ============================================================
// NEXORA - Dashboard numbers and budget alerts
//   GET  /api/summary?month=2026-12  -> spent vs. limit per category,
//                                       daily running total, last month's totals
//   GET  /api/alerts                 -> what the last budget check found
//   POST /api/alerts/run             -> run the budget check now
// The same check also runs every day on a timer (dailyBudgetCheck.js).
// ============================================================

const { app } = require("@azure/functions");
const store = require("../lib/store");
const check = require("../lib/validate");
const { monthSummary, runBudgetCheck } = require("../lib/reports");
const { handle } = require("../lib/http");

app.http("getSummary", {
  route: "summary",
  methods: ["GET"],
  authLevel: "anonymous",
  handler: handle("getSummary", async (request) => {
    return monthSummary(check.month(request.query.get("month")));
  }),
});

app.http("getAlerts", {
  route: "alerts",
  methods: ["GET"],
  authLevel: "anonymous",
  handler: handle("getAlerts", async () => {
    return (await store.get("alerts-latest")) || { ranAt: null, alerts: [] };
  }),
});

app.http("runAlerts", {
  route: "alerts/run",
  methods: ["POST"],
  authLevel: "anonymous",
  handler: handle("runAlerts", async () => {
    return runBudgetCheck(check.currentMonth(), "manual");
  }),
});
