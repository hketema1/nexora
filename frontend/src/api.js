// Talks to the NEXORA Azure Functions API.
//
// Where is the API? Same idea as the instructor's counter page: the web
// server's /config endpoint returns the API_BASE app setting, so the address
// lives in Azure, not in the code. During local development /config does not
// exist and Vite proxies /api to the local Functions host instead.

let apiBasePromise = null;

function apiBase() {
  if (!apiBasePromise) {
    apiBasePromise = fetch('/config')
      .then((response) => (response.ok ? response.json() : {}))
      .catch(() => ({}))
      .then((config) => (config.apiBase || import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, ''));
  }
  return apiBasePromise;
}

async function request(path, options = {}) {
  const base = await apiBase();
  let response;
  try {
    response = await fetch(base + path, {
      ...options,
      headers: { Accept: 'application/json', ...options.headers },
    });
  } catch {
    throw new Error('Cannot reach the NEXORA API at ' + base +
      '. Check the API_BASE setting on the Web App and CORS on the Function App.');
  }
  if (response.status === 204) return null;

  let body = null;
  try {
    body = await response.json();
  } catch {
    // Not JSON: fall through to a generic message below.
  }
  if (!response.ok) {
    throw new Error((body && body.error) || 'Request failed (HTTP ' + response.status + ').');
  }
  return body;
}

const json = (method, body) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
const q = (month) => '?month=' + encodeURIComponent(month);

export const api = {
  health: () => request('/health'),
  summary: (month) => request('/summary' + q(month)),
  alerts: () => request('/alerts'),
  runAlerts: () => request('/alerts/run', { method: 'POST' }),

  budgets: (month) => request('/budgets' + q(month)),
  saveBudget: (budget) => request('/budgets', json('POST', budget)),
  deleteBudget: (id) => request('/budgets/' + encodeURIComponent(id), { method: 'DELETE' }),

  transactions: (month) => request('/transactions' + q(month)),
  addTransaction: (txn) => request('/transactions', json('POST', txn)),
  recategorize: (id, category) => request('/transactions/' + encodeURIComponent(id), json('PATCH', { category })),
  deleteTransaction: (id) => request('/transactions/' + encodeURIComponent(id), { method: 'DELETE' }),

  uploadReceipt: (file) => request('/receipts', {
    method: 'POST',
    headers: { 'Content-Type': file.type },
    body: file,
  }),
  receiptUrl: async (blobName) => (await apiBase()) + '/receipts/' + blobName,

  plaidStatus: () => request('/plaid/status'),
  plaidImport: () => request('/plaid/import', { method: 'POST' }),

  // The instructor's counter, kept as a page-visit counter.
  countVisit: () => request('/addOne', { method: 'POST' }),
  visits: () => request('/getCount'),
};
