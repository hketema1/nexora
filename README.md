# NEXORA
### Cloud-based personal budgeting app · INST347 Cloud Computing · Fall 2026

NEXORA helps young adults see where their money goes. Users set monthly limits per spending
category, import transactions from a (sandbox) bank account, scan receipts with AI, and follow
their spending on a dashboard with charts and over-budget alerts. Everything runs on Microsoft Azure.

> **Prototype:** a single demo user and sample data only. Bank data comes from Plaid's
> test bank; never enter real financial information.

## Demo sign-in

Open the web application and use the public sample credentials shown on the sign-in page:
- Email: `demo@nexora.example`
- Password: `NexoraDemo2026!`

The frontend stores only a demo-session flag in sessionStorage, so a refresh preserves the demo session and sign-out clears it. This is a UI simulation, not authentication: the backend remains anonymous and all users share the same sample data. Never enter real passwords or financial information.

## Team

| Member | Role |
|---|---|
| Yerenmy Zelaya | Project Manager (planning & coordination) |
| Hawareyawe Ketema | Technical Project Lead (development & integration) |
| Abdullah Shirzoi | DevOps Lead (deployment & testing) |
| Ehimhen Okojie | Documentation Lead (documentation & reporting) |

## Features

- **Dashboard**: total spent vs. budget, money left, change vs. last month, a progress bar per
  category (green / orange at 80% / red when over), and charts for spending by category,
  spending over time, and this month vs. last month.
- **Budgets**: a monthly spending limit per category (Groceries, Dining, Transportation, …).
- **Transactions**: added by hand, imported from **Plaid Sandbox**, or saved from a receipt; change a category with one click.
- **Receipt scanning**: upload a photo or PDF. It is stored in **Azure Blob Storage**, then
  **Azure AI Document Intelligence** reads the store, total and date and suggests a category.
  The user checks the fields and saves them as a transaction.
- **Daily automation**: a timer function syncs new bank transactions and checks every budget each day.
  The results appear as alerts on the dashboard.

## Architecture

```mermaid
flowchart LR
  U[User's browser] -->|HTTPS| W["App Service: nexora-webapp<br/>Node server.js + React build"]
  W -->|"/config returns API_BASE"| U
  U -->|"REST /api/*"| F["Azure Functions: nexora-api-group10<br/>Node 22"]
  F --> C[("Cosmos DB: nexoraapp<br/>budgets, transactions, alerts")]
  F --> B[("Blob Storage<br/>receipts container")]
  F --> D["AI Document Intelligence<br/>prebuilt receipt model"]
  F --> P["Plaid Sandbox API"]
  T["Timer trigger, daily 13:00 UTC"] --> F
  G["GitHub Actions"] -->|"OIDC login, deploy on push to main"| W
  G -->|"OIDC login, deploy on push to main"| F
```

| Requirement | How NEXORA meets it |
|---|---|
| Compute | Azure Functions (`api/`) holds all business logic: budgets, transactions, budget math, receipts, Plaid sync, scheduled check |
| Database | Azure Cosmos DB for NoSQL (`nexoradb` / `items`) |
| Object storage | Azure Blob Storage, private `receipts` container for uploaded receipt images and PDFs |
| User interface | React dashboard served by Azure App Service (`frontend/`) |
| Automation | GitHub Actions CI/CD (tests, build, deploy) plus a daily timer Function, and a demo-data script |
| Additional tools | Plaid Sandbox API (bank transactions) and Azure AI Document Intelligence (receipt reading) |
| Secrets | Only in Azure app settings and GitHub secrets, never in the code |

More detail, including why each service was chosen and how this differs from the proposal, is in
[docs/architecture.md](docs/architecture.md).

## Repository layout

```
api/                  Azure Functions app (Node.js, Functions v4)
  src/functions/      HTTP + timer functions (one file per area)
  src/lib/            shared code: Cosmos DB, Blob, Plaid, Document Intelligence, budget math
  test/               unit tests (npm test)
frontend/             Web app
  src/                React dashboard (built with Vite)
  server.js           tiny Node server App Service runs: serves the build + /config
  test/               unit + render tests (npm test)
scripts/              seed-demo-data.mjs: fills the app with sample data
docs/                 architecture and Azure setup checklist
.github/workflows/    CI checks and the two deployment pipelines
```

The instructor's Week 11 counter starter is the foundation. Its `getCount` and `addOne`
functions still run, and the dashboard uses them as a visit counter in the sidebar.

## Running it locally

Requirements: **Node.js 22**, plus the [Azure Functions Core Tools v4](https://learn.microsoft.com/azure/azure-functions/functions-run-local)
(`func`) for the API.

**1. API** (terminal 1)

```bash
cd api
cp local.settings.example.json local.settings.json   # then fill in the values (never commit this file)
npm install
npm start                                             # runs on http://127.0.0.1:7071/api
```

At minimum, `CosmosDBConnection` must be set. Without the other settings, the app still runs
and says which features are not configured.

**2. Frontend** (terminal 2)

```bash
cd frontend
npm install
npm run dev                                           # open http://127.0.0.1:5173
```

Vite forwards `/api` to the local Functions host, so no extra setup is needed.

**3. Sample data (optional)**

```bash
node scripts/seed-demo-data.mjs http://127.0.0.1:7071/api
```

**Tests**: run `npm test` in `api/` and in `frontend/`. They need no Azure account.

## Deployment

Pushing to `main` deploys automatically:

- changes in `frontend/` run **main_nexora-webapp.yml**: test, build, deploy to App Service
- changes in `api/` run **main_nexora-api-group10.yml**: test, deploy to the Function App

Both log in to Azure with OpenID Connect (the `oidc-msi-*` managed identities), so no passwords
are stored in GitHub. Pull requests run **checks.yml** (tests and build for both apps).

The Azure settings each resource needs are listed in [docs/azure-setup.md](docs/azure-setup.md).

## Development workflow

1. Create an Issue for the task.
2. Branch from `main` (`feature/<short-name>`).
3. Commit small, working steps; open a pull request.
4. Checks must pass, and a teammate reviews before merging.
5. Merging to `main` deploys.

## Use of AI tools

As the course encourages, we used AI assistants during development. Claude Code
helped restructure the repository onto the Azure Functions starter, port the budget logic,
and write tests and documentation. We reviewed all AI-generated code and can explain it.
The app also uses AI as a feature: Azure AI Document Intelligence reads receipts.
