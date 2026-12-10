// ============================================================
// NEXORA - Who is calling? (Microsoft Entra External ID sign-in)
//
// The website signs people in with Entra External ID (register with an
// email that gets a verification code, password rules, password reset).
// The website then sends an access token with every API call:
//     Authorization: Bearer <token>
//
// Every API function except /api/health checks that token here:
//   - signed by our External ID tenant (its public keys, fetched once)
//   - issued for our API (audience) by our tenant (issuer)
//   - not expired, and granted the "access_as_user" permission
// The user's id comes ONLY from the checked token (the "oid" claim), never
// from the URL or body, so nobody can ask for another person's data.
//
// The functions keep authLevel "anonymous": that only means "no Azure
// Functions key". The token check below is what controls access.
//
// App settings on the Function App (no secrets: only public ids):
//   AUTH_TENANT_SUBDOMAIN  e.g. "nexorausers" (from nexorausers.ciamlogin.com)
//   AUTH_TENANT_ID         the external tenant's Tenant ID (a GUID)
//   AUTH_CLIENT_ID         the app registration's Application (client) ID
// ============================================================

const { jwtVerify, createRemoteJWKSet } = require("jose");
const { HttpError, handle } = require("./http");

const SCOPE = "access_as_user";
const GUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function settings() {
  const subdomain = (process.env.AUTH_TENANT_SUBDOMAIN || "").trim();
  const tenantId = (process.env.AUTH_TENANT_ID || "").trim();
  const clientId = (process.env.AUTH_CLIENT_ID || "").trim();
  if (!subdomain || !GUID_RE.test(tenantId) || !GUID_RE.test(clientId)) return null;
  return { subdomain, tenantId, clientId };
}

function authConfigured() {
  return Boolean(settings());
}

// The tenant's public signing keys. jose caches them and refetches when
// Microsoft rotates them.
let keys = null;
let keysFor = null;
function tenantKeys(s) {
  const url = `https://${s.subdomain}.ciamlogin.com/${s.tenantId}/discovery/v2.0/keys`;
  if (!keys || keysFor !== url) {
    keys = createRemoteJWKSet(new URL(url));
    keysFor = url;
  }
  return keys;
}

// Checks one token. `options` lets the tests use their own keys.
async function verifyToken(token, options) {
  let payload;
  try {
    ({ payload } = await jwtVerify(token, options.keys, {
      issuer: options.issuer,
      audience: options.audience,
      algorithms: ["RS256"],
      clockTolerance: 60,
    }));
  } catch {
    throw new HttpError(401, "Your sign-in is not valid or has expired. Please sign in again.");
  }
  const scopes = typeof payload.scp === "string" ? payload.scp.split(" ") : [];
  if (!scopes.includes(SCOPE)) {
    throw new HttpError(403, "This sign-in does not grant access to the NEXORA API.");
  }
  const userId = payload.oid;
  if (typeof userId !== "string" || !GUID_RE.test(userId)) {
    throw new HttpError(401, "The sign-in token has no user id.");
  }
  const email = [payload.email, payload.preferred_username, payload.upn]
    .find((value) => typeof value === "string" && value.includes("@")) || null;
  return { userId: userId.toLowerCase(), email };
}

async function requireUser(request) {
  const s = settings();
  if (!s) {
    // Never fall back to anonymous access: refuse until sign-in is set up.
    throw new HttpError(503, "Sign-in is not configured on the API: add AUTH_TENANT_SUBDOMAIN, AUTH_TENANT_ID and AUTH_CLIENT_ID.");
  }
  const header = request.headers.get("authorization") || "";
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  if (!match) throw new HttpError(401, "Please sign in first.");
  return verifyToken(match[1], {
    keys: tenantKeys(s),
    // Tokens from our tenant only. Which form appears depends on the token
    // version the app registration asks for; all are our tenant's keys.
    issuer: [
      `https://${s.tenantId}.ciamlogin.com/${s.tenantId}/v2.0`,
      `https://login.microsoftonline.com/${s.tenantId}/v2.0`,
      `https://sts.windows.net/${s.tenantId}/`,
    ],
    audience: [s.clientId, `api://${s.clientId}`],
  });
}

// Like handle() in http.js, but only for signed-in users. The handler gets
// the caller as a third argument: { userId, email }.
function withUser(name, handler) {
  return handle(name, async (request, context) => {
    const user = await requireUser(request);
    return handler(request, context, user);
  });
}

module.exports = { withUser, requireUser, verifyToken, authConfigured, SCOPE };
