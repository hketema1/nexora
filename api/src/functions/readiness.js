// NEXORA - Backend readiness endpoint
// GET /api/readiness
// Checks whether required backend services are ready.

const { app } = require("@azure/functions");
const { checkReadiness } = require("../lib/health");

app.http("readiness", {
  methods: ["GET"],
  authLevel: "anonymous",
  handler: async () => {
    try {
      const result = await checkReadiness();

      return {
        status: result.ready ? 200 : 503,
        headers: {
          "Cache-Control": "no-store",
        },
        jsonBody: {
          status: result.ready ? "ready" : "not ready",
        },
      };
    } catch {
      return {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
        },
        jsonBody: {
          status: "not ready",
        },
      };
    }
  },
});
