// ============================================================
// NEXORA - The signed-in user's profile
//   GET /api/me -> { email, createdAt }
// The website calls this right after sign-in. The first call creates the
// user's "profile" document, which is how the daily timer knows the user
// exists. A brand-new account starts with no budgets or transactions.
// ============================================================

const { app } = require("@azure/functions");
const store = require("../lib/store");
const { withUser } = require("../lib/auth");

app.http("me", {
  route: "me",
  methods: ["GET"],
  authLevel: "anonymous",
  handler: withUser("me", async (request, context, user) => {
    const db = store.forUser(user.userId);
    const existing = await db.get("profile");
    const now = new Date().toISOString();
    const profile = await db.save({
      id: "profile",
      type: "profile",
      email: user.email || (existing && existing.email) || null,
      createdAt: (existing && existing.createdAt) || now,
      lastSignInAt: now,
    });
    return { email: profile.email, createdAt: profile.createdAt };
  }),
});
