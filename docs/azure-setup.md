# Azure setup checklist

Everything here is done in the Azure portal, not in code. **Never paste a key or connection
string into GitHub, Teams/Discord screenshots or documents.**

Resource group: `nexora-rg`

| Resource | Type | Purpose |
|---|---|---|
| `nexora-webapp` | App Service (Node 22) | serves the website |
| `nexora-api-group10` | Function App (Node 22, Functions v4) | the API and the daily timer |
| `nexoraapp` | Azure Cosmos DB for NoSQL | each user's profile, budgets, transactions, alerts |
| `nexorarg9540` | Storage account | Function App's own storage + `receipts` container (one folder per user) |
| `ASP-nexorarg-*` | App Service plans | hosting plans for the two apps above |
| `oidc-msi-*` | Managed identities | let GitHub Actions deploy without passwords |
| *to create:* Document Intelligence | Azure AI services | reads receipts |
| *to create:* External ID tenant (e.g. `nexorausers`) | Microsoft Entra External ID | user accounts: register, email verification, passwords, sign-in |

## 0. Sign-in: Microsoft Entra External ID (do this first)

User accounts live in a separate **external tenant**: a directory just for NEXORA's customers.
It hosts the register and sign-in pages, verifies emails with a one-time code, enforces password
rules, locks out password guessing and handles password reset. NEXORA never stores passwords.
Cost: free for the first 50,000 monthly active users.

> If **Create** is greyed out or refused (for example "does not have authorization to perform
> action 'Microsoft.AzureActiveDirectory/register/action'"), your account is not Owner of the
> subscription. Ask its owner to register the `Microsoft.AzureActiveDirectory` resource provider
> once, **or** use the External ID free trial (https://aka.ms/ciam-free-trial): it needs no Azure
> subscription and lasts about 30 days. With the trial, skip part A, find the subdomain and
> Tenant ID as described in A.3 and A.7, and continue from part B. When the trial ends, sign-in
> stops working until the tenant is linked to a subscription.

**A. Create the tenant** (about 5–30 minutes)

1. Go to **https://entra.microsoft.com** (Microsoft Entra admin center) and sign in with the account you use for Azure.
2. **Entra ID → Overview → Manage tenants → + Create**. Choose **External** → **Continue**.
3. **Basics:** Tenant name `NEXORA Users`. Domain name: something unique like `nexorausers`
   (this becomes `nexorausers.ciamlogin.com`: **write it down: it is `AUTH_TENANT_SUBDOMAIN`**).
   Location: United States.
4. **Add a subscription:** your Azure subscription, resource group `nexora-rg`.
5. **Review + create → Create**. Wait until it says it finished.
6. Switch into the new tenant: gear icon (top right) → **Directories + subscriptions** → **Switch**
   next to *NEXORA Users*.
7. **Entra ID → Overview**: copy the **Tenant ID** (a GUID): **this is `AUTH_TENANT_ID`**.

All of B–E below happen **inside the new tenant**.

**B. Register the app**

1. **Entra ID → App registrations → + New registration**.
   - Name: `nexora`
   - Supported account types: **Accounts in this organizational directory only**
   - Redirect URI: platform **Single-page application (SPA)**, value
     `https://<your-web-app>.azurewebsites.net` (the Web App's URL from its Overview page, no
     trailing slash).
   - **Register**.
2. On the app's **Overview**, copy **Application (client) ID**: **this is `AUTH_CLIENT_ID`**.
3. **Authentication** → under *Single-page application* → **Add URI** → `http://localhost:5173` →
   **Save** (for running it on your laptop).
4. **Expose an API** → *Application ID URI* → **Add** → keep `api://<client id>` → **Save**.
   Then **+ Add a scope**:
   - Scope name: `access_as_user` (exactly this)
   - Who can consent: **Admins and users**
   - Admin consent display name: `Access NEXORA data as the signed-in user`
   - Admin consent description: `Lets NEXORA read and change your own budgets and transactions.`
   - State: Enabled → **Add scope**.
5. **API permissions** → **+ Add a permission**:
   - **My APIs** → `nexora` → *Delegated* → tick `access_as_user` → **Add permissions**.
   - **+ Add a permission** again → **Microsoft Graph** → *Delegated* → tick `openid` and
     `offline_access` → **Add permissions**.
   - Click **Grant admin consent for NEXORA Users** → **Yes**. Every row should show a green tick.
6. **Token configuration** → **+ Add optional claim** → Token type **Access** → tick `email` →
   **Add** (if asked to turn on the Microsoft Graph email permission, tick it). This lets the API
   show which email an account belongs to.

**C. Create the sign-up / sign-in flow**

1. **Entra ID → External Identities → User flows → + New user flow**.
2. Name: `signupsignin`. Identity providers: **Email with password**.
   User attributes: tick **Display Name** (optional). **Create**.
3. Open the new flow → **Applications** → **+ Add application** → `nexora` → **Select**.

With *Email with password*, a new user must type the one-time code emailed to them before the
account is created, so every account has a real email address. Passwords must be 8+ characters with
three of: lowercase, uppercase, number, symbol. Repeated wrong passwords trigger lockout.

**D. Turn on "Forgot password?"**

1. **Entra ID → Authentication methods → Policies → Email OTP** → Enable → target **All users** → **Save**.
2. **Entra ID → Company branding → Default sign-in → Edit → Sign-in form** → tick
   **Show self-service password reset** → **Save**.

**E. Branding (optional, nice for the demo)**

**Company branding → Default sign-in → Edit**: upload the NEXORA logo, set the background color
(for example `#0e1831`), and save. The register and sign-in pages then look like part of NEXORA.

**F. Put the three values into Azure** (switch back to your normal directory first)

| Where | Name | Value |
|---|---|---|
| Function App `nexora-api-group10` | `AUTH_TENANT_SUBDOMAIN` | e.g. `nexorausers` (no `.ciamlogin.com`) |
| Function App `nexora-api-group10` | `AUTH_TENANT_ID` | Tenant ID from A.7 |
| Function App `nexora-api-group10` | `AUTH_CLIENT_ID` | Application (client) ID from B.2 |
| Web App `nexora-webapp` | `AUTH_TENANT_SUBDOMAIN` | same as above |
| Web App `nexora-webapp` | `AUTH_TENANT_ID` | same as above |
| Web App `nexora-webapp` | `AUTH_CLIENT_ID` | same as above |

These are public ids, not secrets. Add them **before** the new code is deployed: until they exist,
the API refuses every data request (503) and the sign-in buttons are disabled. It never falls back
to open access.

**G. Run it on your laptop**

- `api/local.settings.json`: fill in the same three `AUTH_*` values.
- `frontend/.env.local` (copy `frontend/.env.example`): `VITE_AUTH_TENANT_SUBDOMAIN`,
  `VITE_AUTH_TENANT_ID` and `VITE_AUTH_CLIENT_ID`.
- Open **http://localhost:5173** (not 127.0.0.1: only `localhost` is registered for sign-in).

**H. Check that accounts are separate**

1. **Create account** with email A, type the code from the email, pick a password. Add a budget
   and a transaction.
2. **Sign out**, **Create account** with email B. The dashboard must be empty.
   Tip: Gmail ignores `+anything`, so `you+a@gmail.com` and `you+b@gmail.com` are two NEXORA
   accounts that both deliver to your inbox.
3. Add something as B, sign out, sign in as A: A sees only A's data.
4. Users appear in the tenant under **Entra ID → Users**. In Cosmos DB **Data Explorer**, each
   user's documents share one `userId` (their Entra object ID).

**I. Remove the old single-user data (optional)**

- Cosmos DB → Data Explorer → `nexoradb` / `items` → query
  `SELECT * FROM c WHERE c.userId = "demo-user"` and delete those items. No account can reach them.
- Storage → `receipts`: the old files at the top level (folders named like `2026-12`) belong to the
  old demo user and can be deleted. New receipts are stored under `<userId>/2026-12/...`.
- The instructor's counter database `counterdb` is no longer used and can be deleted.

## 1. Function App: `nexora-api-group10`

**Settings → Environment variables → App settings**:

| Name | Value | Where to get it |
|---|---|---|
| `CosmosDBConnection` | *(already set)* | Cosmos DB → Settings → Keys → Primary connection string |
| `STORAGE_CONNECTION` | storage connection string | Storage account → Security + networking → Access keys → Connection string. *Optional:* if not set, the Function App's `AzureWebJobsStorage` is used. |
| `DOCINTEL_ENDPOINT` | `https://<name>.cognitiveservices.azure.com/` | Document Intelligence resource → Keys and Endpoint |
| `DOCINTEL_KEY` | key 1 | same page |
| `PLAID_CLIENT_ID` | client id | dashboard.plaid.com → Developers → Keys |
| `PLAID_SECRET` | **Sandbox** secret | same page (use the Sandbox one) |
| `AUTH_TENANT_SUBDOMAIN`, `AUTH_TENANT_ID`, `AUTH_CLIENT_ID` | see step 0 | External ID tenant |

**API → CORS**: allowed origins must include the web app's URL
(`https://nexora-webapp….azurewebsites.net`, copied from the Web App overview page).

Check it: open `https://<function-app-url>/api/health`. Each service listed should show `true`
(`signIn: true` means the three `AUTH_*` settings are there).

## 2. Web App: `nexora-webapp`

| Name | Value |
|---|---|
| `API_BASE` | `https://<function-app-url>/api` *(already set)* |
| `AUTH_TENANT_SUBDOMAIN`, `AUTH_TENANT_ID`, `AUTH_CLIENT_ID` | see step 0 |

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
   take about 20 seconds. Each account connects separately. Plaid's test bank returns the same
   sample transactions to every account, so imported data looks alike across accounts (it is
   still stored separately, and typed or scanned transactions are each user's own).

## 5. Blob Storage container

Nothing to do: the API creates a **private** `receipts` container the first time someone uploads
a receipt. Each user's files go in their own folder, `<userId>/<month>/<file>`. To show it in the demo: Storage account → Data storage → Containers → `receipts`.

## 6. Cost safety

- **Cost Management → Budgets**: create a monthly budget on `nexora-rg` (for example $20) with an
  email alert at 80%.
- Cosmos DB: the app uses one extra container (not one per data type) to stay within the free-tier throughput.
- Document Intelligence F0 and Plaid Sandbox are free.
