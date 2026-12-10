// Sign-in with Microsoft Entra External ID, through Microsoft's MSAL library.
//
// NEXORA never sees or stores passwords. "Sign in" and "Create account" send
// the browser to the tenant's sign-in page (<subdomain>.ciamlogin.com), which
// checks the password, verifies new emails with a one-time code, enforces the
// password rules and offers password reset. It then sends the browser back
// here with tokens. The API checks the access token on every call.

import { PublicClientApplication, InteractionRequiredAuthError } from '@azure/msal-browser';
import { getConfig } from './config.js';

let msal = null;
let scopes = [];

const GUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SUBDOMAIN_RE = /^[a-z0-9-]+$/i;

// Runs once when the page loads. Finishes a sign-in that just came back from
// the sign-in page, and returns who (if anyone) is signed in.
export async function initAuth() {
  const { authTenantSubdomain: subdomain, authTenantId: tenantId, authClientId: clientId } = await getConfig();
  if (!SUBDOMAIN_RE.test(subdomain) || !GUID_RE.test(tenantId) || !GUID_RE.test(clientId)) {
    return { configured: false, account: null, error: null };
  }
  scopes = [`api://${clientId}/access_as_user`];
  msal = new PublicClientApplication({
    auth: {
      clientId,
      // The tenant id in the path: the tenant reports itself as
      // <tenant id>.ciamlogin.com, and MSAL checks that this matches.
      authority: `https://${subdomain}.ciamlogin.com/${tenantId}`,
      knownAuthorities: [`${subdomain}.ciamlogin.com`, `${tenantId}.ciamlogin.com`],
      redirectUri: window.location.origin,
      postLogoutRedirectUri: window.location.origin,
    },
    // Signed-in state lasts for this browser tab; closing it signs out.
    cache: { cacheLocation: 'sessionStorage' },
  });
  await msal.initialize();

  let error = null;
  try {
    const result = await msal.handleRedirectPromise();
    if (result && result.account) msal.setActiveAccount(result.account);
  } catch (e) {
    // e.g. the user cancelled, or the sign-in page reported a problem.
    error = e.errorMessage || e.message || 'Sign-in did not complete.';
  }
  const account = msal.getActiveAccount() || msal.getAllAccounts()[0] || null;
  if (account) msal.setActiveAccount(account);
  return { configured: true, account, error };
}

export function signIn() {
  return msal.loginRedirect({ scopes });
}

// Same page, opened on the "create account" step.
export function register() {
  return msal.loginRedirect({ scopes, prompt: 'create' });
}

export function signOut() {
  return msal.logoutRedirect({ account: msal.getActiveAccount() });
}

// The access token for API calls. MSAL keeps it fresh without a new sign-in
// for as long as the session allows; after that the user signs in again.
export async function getAccessToken() {
  const account = msal && msal.getActiveAccount();
  if (!account) throw new Error('Please sign in first.');
  try {
    const result = await msal.acquireTokenSilent({ scopes, account });
    return result.accessToken;
  } catch (e) {
    if (e instanceof InteractionRequiredAuthError) {
      await msal.acquireTokenRedirect({ scopes, account });
    }
    throw new Error('Your sign-in has expired. Please sign in again.');
  }
}
