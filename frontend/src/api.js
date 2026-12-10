// Talks to the NEXORA Azure Functions API.
//
// Where is the API? The web server's /config endpoint returns the API_BASE
// app setting (see config.js). During local development Vite proxies /api to
// the local Functions host instead.
//
// Every call except /health carries the signed-in user's access token. The
// API reads the user's id from that token, so each person only ever gets
// their own data back.

import { getConfig } from './config.js';
import { getAccessToken } from './auth.js';

async function apiBase() {
  return (await getConfig()).apiBase;
}

async function send(path, options = {}, signedIn = true) {
  const base = await apiBase();
  const headers = { Accept: 'application/json', ...options.headers };
  if (signedIn) headers.Authorization = 'Bearer ' + (await getAccessToken());
  let response;
  try {
    response = await fetch(base + path, { ...options, headers });
  } catch {
    throw new Error('Cannot reach the NEXORA API at ' + base +
      '. Check the API_BASE setting on the Web App and CORS on the Function App.');
  }
  if (response.status === 401) {
    throw new Error('Your sign-in has expired or is not valid. Please sign out and sign in again.');
  }
  return response;
}

async function request(path, options = {}, signedIn = true) {
  const response = await send(path, options, signedIn);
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
  health: () => request('/health', {}, false),
  me: () => request('/me'),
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
  // Receipt images also need the token, so they are fetched here and shown
  // from a temporary in-browser copy.
  receiptObjectUrl: async (blobName) => {
    const response = await send('/receipts/' + blobName);
    if (!response.ok) throw new Error('Could not load the receipt (HTTP ' + response.status + ').');
    return URL.createObjectURL(await response.blob());
  },

  plaidStatus: () => request('/plaid/status'),
  plaidImport: () => request('/plaid/import', { method: 'POST' }),
};
