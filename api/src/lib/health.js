// NEXORA - Backend service readiness checks
// Checks cloud connectivity without modifying application data.

const { CosmosClient } = require("@azure/cosmos");
const { BlobServiceClient } = require("@azure/storage-blob");
const { authConfigured } = require("./auth");

async function checkDatabase() {
  const connection = process.env.CosmosDBConnection;

  if (!connection) return false;

  const client = new CosmosClient(connection);

  try {
    await client
      .database("nexoradb")
      .container("items")
      .read();

    return true;
  } finally {
    client.dispose();
  }
}

async function checkStorage() {
  const connection =
    process.env.STORAGE_CONNECTION ||
    process.env.AzureWebJobsStorage;

  if (!connection) return false;

  const client =
    BlobServiceClient.fromConnectionString(connection);

  return await client
    .getContainerClient("receipts")
    .exists();
}

// Return false if a service fails or takes too long.
async function safeCheck(check, timeoutMs = 5000) {
  let timer;

  try {
    return await Promise.race([
      Promise.resolve().then(check).then(Boolean),
      new Promise((resolve) => {
        timer = setTimeout(() => resolve(false), timeoutMs);
      }),
    ]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function checkReadiness() {
  const [database, receiptStorage] = await Promise.all([
    safeCheck(checkDatabase),
    safeCheck(checkStorage),
  ]);

  const services = {
    signIn: authConfigured(),
    database,
    receiptStorage,
    receiptAI: Boolean(
      process.env.DOCINTEL_ENDPOINT &&
      process.env.DOCINTEL_KEY
    ),
    plaid: Boolean(
      process.env.PLAID_CLIENT_ID &&
      process.env.PLAID_SECRET
    ),
  };

  return {
    ready: Object.values(services).every(Boolean),
    services,
  };
}

module.exports = {
  checkDatabase,
  checkStorage,
  safeCheck,
  checkReadiness,
};
