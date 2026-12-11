const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
  safeCheck,
  checkDatabase,
  checkStorage,
} = require("../src/lib/health");

test("Successful health check returns true", async () => {
  const result = await safeCheck(async () => true);
  assert.equal(result, true);
});

test("Failed health check returns false", async () => {
  const result = await safeCheck(async () => false);
  assert.equal(result, false);
});

test("Health check handles service errors", async () => {
  const result = await safeCheck(async () => {
    throw new Error("Service unavailable");
  });

  assert.equal(result, false);
});

test("Health check handles timeouts", async () => {
  const result = await safeCheck(
    () => new Promise(() => {}),
    20
  );

  assert.equal(result, false);
});

test("Database check fails when configuration is missing", async () => {
  const original = process.env.CosmosDBConnection;

  try {
    delete process.env.CosmosDBConnection;
    assert.equal(await checkDatabase(), false);
  } finally {
    if (original === undefined) {
      delete process.env.CosmosDBConnection;
    } else {
      process.env.CosmosDBConnection = original;
    }
  }
});

test("Storage check fails when configuration is missing", async () => {
  const storage = process.env.STORAGE_CONNECTION;
  const fallback = process.env.AzureWebJobsStorage;

  try {
    delete process.env.STORAGE_CONNECTION;
    delete process.env.AzureWebJobsStorage;

    assert.equal(await checkStorage(), false);
  } finally {
    if (storage === undefined) {
      delete process.env.STORAGE_CONNECTION;
    } else {
      process.env.STORAGE_CONNECTION = storage;
    }

    if (fallback === undefined) {
      delete process.env.AzureWebJobsStorage;
    } else {
      process.env.AzureWebJobsStorage = fallback;
    }
  }
});
