// Tests for sign-in checks and per-user data separation. No Azure needed:
// tokens are signed with a key made here, and Cosmos DB is replaced by an
// in-memory stand-in that keeps data in partitions like the real one.
// Run: cd api && npm test

const test = require("node:test");
const assert = require("node:assert/strict");
const { generateKeyPair, SignJWT } = require("jose");
const { verifyToken, requireUser } = require("../src/lib/auth");
const store = require("../src/lib/store");

const TENANT = "11111111-2222-3333-4444-555555555555";
const CLIENT = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const ISSUER = `https://${TENANT}.ciamlogin.com/${TENANT}/v2.0`;
const USER_A = "0a0a0a0a-0000-4000-8000-00000000000a";
const USER_B = "0b0b0b0b-0000-4000-8000-00000000000b";

let keyPair;
async function keys() {
  if (!keyPair) keyPair = await generateKeyPair("RS256");
  return keyPair;
}

async function token(claims = {}, { expiresIn = "1h", key } = {}) {
  const { privateKey } = await keys();
  return new SignJWT({ scp: "access_as_user", oid: USER_A, email: "a@example.com", ...claims })
    .setProtectedHeader({ alg: "RS256" })
    .setIssuer(claims.iss || ISSUER)
    .setAudience(claims.aud || CLIENT)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(key || privateKey);
}

async function verify(jwt) {
  const { publicKey } = await keys();
  return verifyToken(jwt, { keys: publicKey, issuer: [ISSUER], audience: [CLIENT, `api://${CLIENT}`] });
}

async function rejects(promise, status) {
  await assert.rejects(promise, (error) => error.status === status);
}

test("a valid token gives the user's id and email", async () => {
  assert.deepEqual(await verify(await token()), { userId: USER_A, email: "a@example.com" });
});

test("tokens that must be refused", async () => {
  const other = (await generateKeyPair("RS256")).privateKey;
  await rejects(verify(await token({}, { key: other })), 401); // signed by someone else
  await rejects(verify(await token({ iss: "https://evil.example/v2.0" })), 401); // other tenant
  await rejects(verify(await token({ aud: "some-other-app" })), 401); // made for another app
  await rejects(verify(await token({}, { expiresIn: "-10m" })), 401); // expired
  await rejects(verify(await token({ scp: "User.Read" })), 403); // no access to this API
  await rejects(verify(await token({ oid: "not-a-guid" })), 401); // no usable user id
  await rejects(verify("not.a.token"), 401);
});

test("requests without a token are refused, and missing settings never mean open access", async () => {
  const request = (auth) => ({ headers: new Map(auth ? [["authorization", auth]] : []) });
  const saved = { ...process.env };
  try {
    delete process.env.AUTH_TENANT_SUBDOMAIN;
    await rejects(requireUser(request("Bearer x")), 503);
    Object.assign(process.env, { AUTH_TENANT_SUBDOMAIN: "nexora", AUTH_TENANT_ID: TENANT, AUTH_CLIENT_ID: CLIENT });
    await rejects(requireUser(request(null)), 401);
    await rejects(requireUser(request("Basic abc")), 401);
  } finally {
    process.env = saved;
  }
});

// --- per-user data -------------------------------------------------------

// Behaves like a Cosmos DB container partitioned on /userId.
function memoryContainer() {
  const docs = new Map(); // key: userId + "|" + id
  const key = (id, pk) => pk + "|" + id;
  return {
    docs,
    item(id, pk) {
      return {
        async read() {
          const doc = docs.get(key(id, pk));
          if (!doc) throw Object.assign(new Error("Not found"), { code: 404 });
          return { resource: { ...doc } };
        },
        async delete() {
          if (!docs.delete(key(id, pk))) throw Object.assign(new Error("Not found"), { code: 404 });
        },
      };
    },
    items: {
      async upsert(doc) {
        docs.set(key(doc.id, doc.userId), { ...doc, _etag: "x" });
        return { resource: { ...doc, _etag: "x" } };
      },
      query({ parameters }, options = {}) {
        const p = Object.fromEntries(parameters.map((x) => [x.name, x.value]));
        return {
          async fetchAll() {
            let found = [...docs.values()].filter((d) => d.type === p["@type"]);
            if (p["@userId"]) {
              assert.equal(options.partitionKey, p["@userId"], "per-user queries stay in one partition");
              found = found.filter((d) => d.userId === p["@userId"]);
            }
            if (p["@months"]) found = found.filter((d) => p["@months"].includes(d.month));
            const selectsUserId = parameters.length === 1;
            return { resources: selectsUserId ? found.map((d) => d.userId) : found };
          },
        };
      },
    },
  };
}

test("each user sees, changes and deletes only their own data", async () => {
  const container = memoryContainer();
  store.useContainerForTests(container);
  const a = store.forUser(USER_A);
  const b = store.forUser(USER_B);

  const txn = { id: "txn-1", type: "transaction", month: "2026-12", merchant: "Giant", amountCents: 500 };
  await a.save(txn);
  await b.save({ ...txn, id: "txn-2", merchant: "Safeway" });

  // Lists are separate.
  assert.deepEqual((await a.list("transaction", ["2026-12"])).map((t) => t.merchant), ["Giant"]);
  assert.deepEqual((await b.list("transaction", ["2026-12"])).map((t) => t.merchant), ["Safeway"]);

  // B cannot read or delete A's item, even knowing its id.
  assert.equal(await b.get("txn-1"), null);
  assert.equal(await b.remove("txn-1"), false);
  assert.ok(await a.get("txn-1"), "A's transaction is still there");

  // A document cannot be saved into someone else's account.
  await b.save({ id: "txn-3", type: "transaction", month: "2026-12", userId: USER_A });
  assert.equal(container.docs.get(USER_B + "|txn-3").userId, USER_B);
  assert.equal(container.docs.has(USER_A + "|txn-3"), false);

  // The owner id is not sent back to the browser.
  assert.equal("userId" in (await a.get("txn-1")), false);

  // Deleting your own item works and leaves the other user's data alone.
  assert.equal(await a.remove("txn-1"), true);
  assert.equal((await b.list("transaction")).length, 2);

  // The daily timer finds everyone who has a profile.
  await a.save({ id: "profile", type: "profile" });
  await b.save({ id: "profile", type: "profile" });
  assert.deepEqual((await store.listUserIds()).sort(), [USER_A, USER_B]);
});

test("store refuses to work without a real user id", () => {
  assert.throws(() => store.forUser("demo-user"));
  assert.throws(() => store.forUser(undefined));
});
