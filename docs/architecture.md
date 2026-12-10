# NEXORA architecture (as built)

## Data flow

1. The browser loads the React app from **App Service** (`nexora-webapp`). `server.js` serves the
   built files and a `/config` endpoint that returns the `API_BASE` app setting and the sign-in
   tenant's public ids, so nothing is hard-coded.
2. The user registers or signs in on **Microsoft Entra External ID** (MSAL redirects to
   `<tenant>.ciamlogin.com` and back). The React app then calls the **Azure Functions** REST API
   (`nexora-api-group10`) with the user's access token on every request. The API verifies the token
   (`api/src/lib/auth.js`) and takes the user id (`oid` claim) only from it.
3. Functions read and write **Cosmos DB**, store receipt files in **Blob Storage**, call
   **Document Intelligence** to read receipts, and call **Plaid Sandbox** for bank transactions.
4. A **timer Function** runs daily: for each user with a profile, it syncs Plaid (if that user
   connected it), recomputes this month's budget status and saves that user's alerts.
5. **GitHub Actions** tests, builds and deploys each app when its folder changes on `main`.

## API

| Method & route | What it does |
|---|---|
| `GET /api/health` | API version and which services are configured (the only route without sign-in) |
| `GET /api/me` | the signed-in user's email; creates their profile on first sign-in |
| `GET /api/summary?month=YYYY-MM` | spent vs. limit per category, daily running total, last month's totals |
| `GET/POST /api/budgets`, `DELETE /api/budgets/{id}` | monthly category limits (POST replaces an existing one) |
| `GET/POST /api/transactions`, `PATCH/DELETE /api/transactions/{id}` | spending records; PATCH changes the category |
| `POST /api/receipts` | upload a receipt; returns the fields the AI extracted for the user to confirm |
| `GET /api/receipts/{month}/{file}` | view a stored receipt |
| `POST /api/plaid/import`, `GET /api/plaid/status` | sync sample bank transactions |
| `GET /api/alerts`, `POST /api/alerts/run` | last budget check; run it now |
| timer `dailyBudgetCheck` | 13:00 UTC daily: Plaid sync + budget check, for every user |

Every route except `/api/health` needs `Authorization: Bearer <access token>`, and answers 401 without it.

## Components and why we chose them

**Azure Functions (compute).** The instructor's starter already deployed reliably from GitHub,
and Functions fits our workload: short API requests plus one scheduled job. We pay per use, and the
same app hosts both HTTP and timer triggers. Business logic lives in `api/src/lib/`. Pure
functions (budget math, category mapping, receipt parsing) are unit tested without Azure.

**Cosmos DB for NoSQL (database).** Already provisioned and connected by the starter. Budgets and
transactions are simple JSON documents. Everything is in one container (`items`), partitioned by
`userId` and told apart by a `type` field. One container keeps throughput, and so cost, at the
free-tier level. The partition key is the signed-in user's id, and every read, write and delete
goes through `store.forUser(userId)`, so a request can only ever reach its own user's partition.
Another user's item id simply returns 404.
Money is stored as **integer cents** to avoid floating-point rounding errors.

**Blob Storage (object storage).** Receipt images and PDFs are binary files that don't belong in a
database. They go to a **private** `receipts` container and are read back only through the API,
so there is no public link to anyone's receipt. Each user's files are under `<userId>/`, and the
API adds the caller's id itself.

**App Service (UI hosting).** Hosts the starter's Node `server.js`, extended to serve the React
build. It keeps the starter's `/config` pattern for the API address.

**Document Intelligence (AI).** Its prebuilt receipt model returns merchant, total and date without
any training. The user always reviews the result before saving, so an AI mistake never becomes a
wrong transaction silently.

**Plaid Sandbox (external API).** Realistic bank transactions without real bank credentials. The
`/transactions/sync` cursor is saved, so each sync fetches only what changed. Plaid categories
are mapped onto NEXORA's categories, and income and transfers are skipped.

**GitHub Actions (automation).** Separate pipelines for the web app and the API, triggered by
path, using OIDC managed identities instead of stored passwords. A Checks workflow runs both test
suites on every pull request.

## Changes from the proposal

| Proposal | As built | Why |
|---|---|---|
| FastAPI on Azure Container Apps | Node.js on Azure Functions | The course's Week 11 starter connected GitHub ↔ Azure reliably. Our FastAPI prototype was never deployed. Functions also covers the scheduled job we planned. |
| Azure Database for PostgreSQL | Azure Cosmos DB for NoSQL | Already provisioned and wired up by the starter. It has a free tier, and our data is simple documents. |
| Azure Static Web Apps | Azure App Service | The starter's App Service deployment already worked. It serves the same React UI. |

The product idea, the features and the other services (Blob Storage, Document Intelligence,
Plaid Sandbox, GitHub Actions) are unchanged.

## Security notes

- No secrets in the repository. Keys live in Function App settings, and deployment uses OIDC.
- The Plaid access token is stored server-side (Cosmos DB) and never sent to the browser.
- All input is validated server-side (months, dates, whole-cent amounts, known categories, receipt
  file type and size ≤ 4 MB, receipt names checked against a strict pattern).
- **Accounts:** Microsoft Entra External ID handles registration (email verified with a one-time
  code), password rules, lockout and password reset. NEXORA never receives passwords.
- **Every API call is authenticated:** the token's signature (tenant's public keys), issuer
  (our tenant), audience (our app), expiry and `access_as_user` scope are checked. If the sign-in
  settings are missing, the API refuses requests (503) instead of falling back to open access.
- **Per-user isolation:** the user id comes only from the verified token, never from the URL or
  body. It is the Cosmos DB partition key and the receipt folder name. Tests in
  `api/test/auth.test.js` check that one user cannot read, overwrite or delete another's data.
- **Remaining limits:** Plaid Sandbox returns the same sample bank data to every account, and there is
  no "delete my account" option yet.

## Scaling and rough cost

Functions and Cosmos DB scale automatically with requests. App Service can scale out by changing
the plan. With student-tier usage, Document Intelligence F0, Plaid Sandbox and the Cosmos DB free
tier cost $0. Storage costs cents. The App Service plans are the main cost, so check their
SKUs in the portal and keep them on Free/Basic.
