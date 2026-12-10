// ============================================================
// NEXORA - Cosmos DB access for the budgeting app
//
// Uses the CosmosDBConnection app setting, database "nexoradb".
//
// Everything lives in ONE container, told apart by a "type" field
// (profile, budget, transaction, plaidItem, alerts). One container keeps the
// Cosmos DB bill at the free-tier level: each extra container would
// reserve its own throughput.
//
// Every user has their own data. Each document carries the owner's userId
// (from their verified sign-in token), and userId is the partition key, so
// every read, write and delete below only ever reaches ONE user's partition:
//     const db = store.forUser(user.userId);
//     db.list("transaction", ["2026-12"]);   // only this user's
//     db.remove("txn-...");                  // 404 for anyone else's id
// ============================================================

const { CosmosClient } = require("@azure/cosmos");
const { HttpError } = require("./http");

const DATABASE_NAME = "nexoradb";
const CONTAINER_NAME = "items";
const USER_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let containerPromise = null;

async function connect() {
  const connectionString = process.env.CosmosDBConnection;
  if (!connectionString) {
    throw new HttpError(503, "CosmosDBConnection app setting is not set on the Function App.");
  }
  const client = new CosmosClient(connectionString);
  const { database } = await client.databases.createIfNotExists({ id: DATABASE_NAME });
  const { container } = await database.containers.createIfNotExists({
    id: CONTAINER_NAME,
    partitionKey: { paths: ["/userId"] },
  });
  return container;
}

function items() {
  if (!containerPromise) {
    containerPromise = connect().catch((error) => {
      containerPromise = null;
      throw error;
    });
  }
  return containerPromise;
}

// Tests swap in an in-memory container.
function useContainerForTests(container) {
  containerPromise = Promise.resolve(container);
}

function checkUserId(userId) {
  if (typeof userId !== "string" || !USER_ID_RE.test(userId)) {
    throw new Error("store.forUser needs the signed-in user's id");
  }
  return userId;
}

// All data access goes through this: the userId is fixed here and cannot be
// changed by a document's contents.
function forUser(userId) {
  checkUserId(userId);
  return {
    userId,

    // All of this user's documents of one type, optionally for some months.
    async list(type, months) {
      const container = await items();
      const parameters = [
        { name: "@userId", value: userId },
        { name: "@type", value: type },
      ];
      let query = "SELECT * FROM c WHERE c.userId = @userId AND c.type = @type";
      if (months && months.length) {
        query += " AND ARRAY_CONTAINS(@months, c.month)";
        parameters.push({ name: "@months", value: months });
      }
      const { resources } = await container.items
        .query({ query, parameters }, { partitionKey: userId })
        .fetchAll();
      return resources.map(clean);
    },

    async get(id) {
      const container = await items();
      try {
        const { resource } = await container.item(id, userId).read();
        return resource ? clean(resource) : null;
      } catch (error) {
        if (error.code === 404) return null;
        throw error;
      }
    },

    async save(doc) {
      const container = await items();
      // userId is written last so a document can never be saved for someone else.
      const { resource } = await container.items.upsert({ ...doc, userId });
      return clean(resource);
    },

    async remove(id) {
      const container = await items();
      try {
        await container.item(id, userId).delete();
        return true;
      } catch (error) {
        if (error.code === 404) return false;
        throw error;
      }
    },
  };
}

// Everyone who has signed in at least once (they get a "profile" document
// on first sign-in). Used only by the daily timer, which has no caller.
async function listUserIds() {
  const container = await items();
  const { resources } = await container.items
    .query({
      query: "SELECT VALUE c.userId FROM c WHERE c.type = @type",
      parameters: [{ name: "@type", value: "profile" }],
    })
    .fetchAll();
  return [...new Set(resources)].filter((id) => typeof id === "string" && USER_ID_RE.test(id));
}

// Hide Cosmos DB's own bookkeeping fields (_rid, _etag, ...) and the owner id
// from the API.
function clean(doc) {
  const out = {};
  for (const [key, value] of Object.entries(doc)) {
    if (!key.startsWith("_") && key !== "userId") out[key] = value;
  }
  return out;
}

module.exports = { forUser, listUserIds, useContainerForTests };
