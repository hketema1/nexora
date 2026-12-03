// ============================================================
// NEXORA - Cosmos DB access for the budgeting app
//
// Uses the same CosmosDBConnection app setting as the counter (db.js),
// but its own database so the counter's data stays untouched.
//
// Everything lives in ONE container, told apart by a "type" field
// (budget, transaction, plaidItem, alerts). One container keeps the
// Cosmos DB bill at the free-tier level: each extra container would
// reserve its own throughput.
//
// This prototype has a single demo user. Every document still carries a
// userId (the partition key) so real accounts can be added later.
// ============================================================

const { CosmosClient } = require("@azure/cosmos");
const { HttpError } = require("./http");

const DATABASE_NAME = "nexoradb";
const CONTAINER_NAME = "items";
const USER_ID = "demo-user";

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

// All documents of one type, optionally only for one or more months.
async function list(type, months) {
  const container = await items();
  const parameters = [
    { name: "@userId", value: USER_ID },
    { name: "@type", value: type },
  ];
  let query = "SELECT * FROM c WHERE c.userId = @userId AND c.type = @type";
  if (months && months.length) {
    query += " AND ARRAY_CONTAINS(@months, c.month)";
    parameters.push({ name: "@months", value: months });
  }
  const { resources } = await container.items.query({ query, parameters }).fetchAll();
  return resources.map(clean);
}

async function get(id) {
  const container = await items();
  try {
    const { resource } = await container.item(id, USER_ID).read();
    return resource ? clean(resource) : null;
  } catch (error) {
    if (error.code === 404) return null;
    throw error;
  }
}

async function save(doc) {
  const container = await items();
  const { resource } = await container.items.upsert({ ...doc, userId: USER_ID });
  return clean(resource);
}

async function remove(id) {
  const container = await items();
  try {
    await container.item(id, USER_ID).delete();
    return true;
  } catch (error) {
    if (error.code === 404) return false;
    throw error;
  }
}

// Hide Cosmos DB's own bookkeeping fields (_rid, _etag, ...) from the API.
function clean(doc) {
  const out = {};
  for (const [key, value] of Object.entries(doc)) {
    if (!key.startsWith("_")) out[key] = value;
  }
  return out;
}

module.exports = { list, get, save, remove, USER_ID };
