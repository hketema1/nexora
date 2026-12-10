// Settings the page needs at start-up, read once from the web server's
// /config endpoint (App Service app settings, so nothing is hard-coded).
// During local development /config does not exist, so the VITE_* values from
// frontend/.env.local are used instead (see frontend/.env.example).

let configPromise = null;

export function getConfig() {
  if (!configPromise) {
    configPromise = fetch('/config')
      .then((response) => (response.ok ? response.json() : {}))
      .catch(() => ({}))
      .then((config) => {
        const env = import.meta.env || {};
        return {
          apiBase: (config.apiBase || env.VITE_API_BASE_URL || '/api').replace(/\/+$/, ''),
          authTenantSubdomain: config.authTenantSubdomain || env.VITE_AUTH_TENANT_SUBDOMAIN || '',
          authTenantId: config.authTenantId || env.VITE_AUTH_TENANT_ID || '',
          authClientId: config.authClientId || env.VITE_AUTH_CLIENT_ID || '',
        };
      });
  }
  return configPromise;
}
