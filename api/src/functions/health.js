// ============================================================
// NEXORA - Health check
// GET /api/health -> API version and which cloud services are configured.
// Shows only whether each setting exists, never its value.
// The one function that needs no sign-in: it holds no user data.
// ============================================================

const { app } = require("@azure/functions");
const { API_VERSION } = require("../version");
const { receiptStorageConfigured } = require("../lib/blob");
const { authConfigured } = require("../lib/auth");

app.http("health", {
  methods: ["GET"],
  authLevel: "anonymous",
  handler: async () => ({
    status: 200,
    jsonBody: {
      status: "ok",
      apiVersion: API_VERSION,
      services: {
        signIn: authConfigured(),
        database: Boolean(process.env.CosmosDBConnection),
        receiptStorage: receiptStorageConfigured(),
        receiptAI: Boolean(process.env.DOCINTEL_ENDPOINT && process.env.DOCINTEL_KEY),
        plaid: Boolean(process.env.PLAID_CLIENT_ID && process.env.PLAID_SECRET),
      },
    },
  }),
});
