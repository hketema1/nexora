# NEXORA frontend

React dashboard (built with Vite) plus `server.js`, the small Node server that App Service runs.

```bash
npm install
npm run dev      # development, http://127.0.0.1:5173 (forwards /api to func on :7071)
npm test         # unit tests + a check that every screen renders
npm run build    # production build into dist/
npm start        # serve dist/ like App Service does (set PORT and API_BASE)
```

- `src/App.jsx`: layout and navigation
- `src/components/`: Dashboard, Transactions, Budgets, Receipts, Charts (plain SVG, no chart library)
- `src/api.js`: every call to the Azure Functions API. It gets the API address from `/config`.
- `src/budget-utils.js`: money and date helpers (amounts are always whole cents)

See the main [README](../README.md) for the full setup.
