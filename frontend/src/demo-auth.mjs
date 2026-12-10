// Public classroom demo only. Never use these credentials for real accounts.
export const DEMO_EMAIL = 'demo@nexora.example';
export const DEMO_PASSWORD = 'NexoraDemo2026!';
const KEY = 'nexora-demo-session-v1';
export function validDemoCredentials(email, password) {
  return typeof email === 'string' && email.trim().toLowerCase() === DEMO_EMAIL && password === DEMO_PASSWORD;
}
export function hasDemoSession(storage = globalThis.sessionStorage) {
  try { return storage?.getItem(KEY) === 'active'; } catch { return false; }
}
export function startDemoSession(storage = globalThis.sessionStorage) {
  try { storage?.setItem(KEY, 'active'); } catch { /* In-memory session still works. */ }
}
export function endDemoSession(storage = globalThis.sessionStorage) {
  try { storage?.removeItem(KEY); } catch { /* Storage may be unavailable. */ }
}
