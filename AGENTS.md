# Agent Instructions

## Commands

- Install dependencies with `npm install`.
- Run the development server with `npm run dev`; Vite uses port `5173`, does not open a browser, and binds to all hosts.
- Run the production verification with `npm run build`; this is the only automated check configured in `package.json`.
- Serve the built output locally with `npm run preview`.
- There are no configured tests, lint, formatter, or typecheck commands.

## Structure

- `src/main.jsx` is the React entrypoint and `src/App.jsx` owns the top-level view, currency, selection, comparison, and modal state.
- `src/components/` contains the dashboard UI; `src/data/etfService.js` contains ETF filtering, sorting, currency conversion, KPI, catalog, and fee-simulation logic.
- `data/etfs.json` is the baseline ETF dataset; `data/catalog.json` is the searchable extended catalog; `data/exchange_rates.json` contains the fallback USD/ZAR rate. These JSON files are imported directly by the service and must remain valid JSON.
- Custom ETFs and a saved live exchange rate are browser-local only, using the `easyequities_custom_etfs_v1` and `easyequities_live_rate_v1` localStorage keys.
- The live-rate action calls `https://open.er-api.com/v6/latest/USD`; failure falls back to the bundled rate.
- Tailwind CSS v4 is integrated through `@tailwindcss/vite`; global theme/utilities are in `src/styles/index.css`.

## Build and Deployment

- `vite.config.js` sets `base: './'`, so keep relative asset paths working for both Vercel and static hosting.
- `vercel.json` builds with `npm run build` and deploys `dist`; `dist/` is generated output and is ignored by Git.
- The Vercel rewrite sends all routes to `index.html`; do not add client-side routes without checking that deployment behavior.
