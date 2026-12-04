import { defineConfig } from 'vite';

// Local development only: `npm run dev` serves the React app on :5173 and
// forwards /api/* to the Azure Functions host started with `func start`
// (port 7071). In Azure, the page gets the API address from /config instead.
export default defineConfig({
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://127.0.0.1:7071', changeOrigin: true },
    },
  },
});
