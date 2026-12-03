# Azure setup checklist

Everything here is done in the Azure portal, not in code. **Never paste a key or connection
string into GitHub, Teams/Discord screenshots or documents.**

Resource group: `nexora-rg`

| Resource | Type | Purpose |
|---|---|---|
| `nexora-webapp` | App Service (Node 22) | serves the website |
| `nexora-api-group10` | Function App (Node 22, Functions v4) | the API and the daily timer |
| `nexoraapp` | Azure Cosmos DB for NoSQL | budgets, transactions, alerts, counter |
| `nexorarg9540` | Storage account | Function App's own storage + `receipts` container |
| `ASP-nexorarg-*` | App Service plans | hosting plans for the two apps above |
| `oidc-msi-*` | Managed identities | let GitHub Actions deploy without passwords |
| *to create:* Document Intelligence | Azure AI services | reads receipts |

## 1. Function App: `nexora-api-group10`

**Settings → Environment variables → App settings**:

| Name | Value | Where to get it |
|---|---|---|
| `CosmosDBConnection` | *(already set for the counter)* | Cosmos DB → Settings → Keys → Primary connection string |
| `STORAGE_CONNECTION` | storage connection string | Storage account → Security + networking → Access keys → Connection string. *Optional:* if not set, the Function App's `AzureWebJobsStorage` is used. |
| `DOCINTEL_ENDPOINT` | `https://<name>.cognitiveservices.azure.com/` | Document Intelligence resource → Keys and Endpoint |
| `DOCINTEL_KEY` | key 1 | same page |
| `PLAID_CLIENT_ID` | client id | dashboard.plaid.com → Developers → Keys |
| `PLAID_SECRET` | **Sandbox** secret | same page (use the Sandbox one) |

**API → CORS**: allowed origins must include the web app's URL
(`https://nexora-webapp….azurewebsites.net`, copied from the Web App overview page).

Check it: open `https://<function-app-url>/api/health`. Each service listed should show `true`.

## 2. Web App: `nexora-webapp`

| Name | Value |
|---|---|
| `API_BASE` | `https://<function-app-url>/api` *(already set for the counter)* |

Startup command: leave empty (App Service runs `npm start`).

## 3. Create Document Intelligence (receipt reading)

1. Portal → **Create a resource** → search **Document Intelligence** → Create.
2. Resource group `nexora-rg`, region **East US** or **West US 2** (or any region that offers the free tier), pricing tier **Free F0**.
3. After it deploys: **Keys and Endpoint** → copy into the Function App settings above.

Free F0: 500 pages/month, files up to 4 MB, which is plenty for a demo.

## 4. Plaid Sandbox (sample bank data)

1. Sign up at https://dashboard.plaid.com/signup (free, no credit card).
2. **Developers → Keys**: copy `client_id` and the **Sandbox** secret into the Function App.
3. In the app: Transactions → **Import from bank**. The first import connects Plaid's test bank and can
   take about 20 seconds.

## 5. Blob Storage container

Nothing to do: the API creates a **private** `receipts` container the first time someone uploads
a receipt. To show it in the demo: Storage account → Data storage → Containers → `receipts`.

## 6. Cost safety

- **Cost Management → Budgets**: create a monthly budget on `nexora-rg` (for example $20) with an
  email alert at 80%.
- Cosmos DB: the app uses one extra container (not one per data type) to stay within the free-tier throughput.
- Document Intelligence F0 and Plaid Sandbox are free.
