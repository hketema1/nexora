import { defineConfig } from 'vite';

// Local development only: `npm run dev` serves the React app on :5173 and
// forwards /api/* to the Azure Functions host started with `func start`
// (port 7071). Sign-in settings come from frontend/.env.local (see .env.example).
// In Azure, the page gets the API address from /config instead.
export default defineConfig({
  server: {
    // "localhost" (not 127.0.0.1): it is the address registered for sign-in.
    host: 'localhost',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://127.0.0.1:7071', changeOrigin: true },
    },
  },
});
