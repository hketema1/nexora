import assert from "node:assert/strict";

const WEB_URL =
  "https://nexora-webapp-c4egdjacd6h5gbgd.centralus-01.azurewebsites.net";

const API_URL =
  "https://nexora-api-group10-b6g7cna6dyddhyck.centralus-01.azurewebsites.net/api";

async function smokeTest() {
  // Test 1: Website availability
  const website = await fetch(WEB_URL, {
    signal: AbortSignal.timeout(30000),
  });

  assert.equal(website.status, 200);
  assert.ok((await website.text()).includes('<div id="root">'));
  console.log("PASS: Website is running");

  // Test 2: Frontend API configuration
  const configResponse = await fetch(`${WEB_URL}/config`, {
    signal: AbortSignal.timeout(30000),
  });

  assert.equal(configResponse.status, 200);

  const config = await configResponse.json();
  assert.equal(config.apiBase.replace(/\/+$/, ""), API_URL);
  console.log("PASS: Frontend API configuration is correct");

  // Test 3: Authentication configuration
  for (const setting of [
    "authTenantSubdomain",
    "authTenantId",
    "authClientId",
  ]) {
    assert.ok(config[setting]?.trim(), `${setting} is missing`);
  }

  console.log("PASS: Authentication settings are configured");

  // Test 4: Backend API availability
  const healthResponse = await fetch(`${API_URL}/health`, {
    signal: AbortSignal.timeout(30000),
  });

  assert.equal(healthResponse.status, 200);

  const health = await healthResponse.json();
  assert.equal(health.status, "ok");
  assert.ok(health.apiVersion);
  console.log("PASS: Backend API is running");

  // Test 5: Cloud service configuration
  for (const service of [
    "signIn",
    "database",
    "receiptStorage",
    "receiptAI",
    "plaid",
  ]) {
    assert.equal(
      health.services[service],
      true,
      `${service} is not configured`
    );

    console.log(`PASS: ${service} is configured`);
  }

  // Test 6: Unauthenticated access
  const protectedResponse = await fetch(`${API_URL}/me`, {
    redirect: "manual",
    signal: AbortSignal.timeout(30000),
  });

  assert.ok(
    [401, 403].includes(protectedResponse.status),
    `Unexpected authentication response: ${protectedResponse.status}`
  );

  console.log("PASS: Unauthenticated access is rejected");

  // Test 7: Backend service readiness
  if (process.env.CHECK_READINESS === "true") {
    const readinessResponse = await fetch(`${API_URL}/readiness`, {
      signal: AbortSignal.timeout(30000),
    });

    assert.equal(
      readinessResponse.status,
      200,
      "Backend services are not ready"
    );

    const readiness = await readinessResponse.json();
    assert.equal(readiness.status, "ready");

    console.log("PASS: Backend services are ready");
  }

  console.log("All post-deployment smoke tests passed.");
}

// Retry while Azure finishes starting the application
for (let attempt = 1; attempt <= 5; attempt++) {
  try {
    console.log(`Smoke test attempt ${attempt}/5`);
    await smokeTest();
    break;
  } catch (error) {
    console.error(`FAIL: ${error.message}`);

    if (attempt === 5) {
      process.exit(1);
    }

    await new Promise(resolve => setTimeout(resolve, 15000));
  }
}
