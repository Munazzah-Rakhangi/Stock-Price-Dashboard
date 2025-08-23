#  Stock Price Dashboard 

Live stock quotes (table) + a simple price chart, built with **React + TypeScript + Tailwind CSS** on **Vite**.

**Live Demo:** https://stock-price-dashboard-4hza2yhz9-munazzahs-projects-33374e46.vercel.app/  
**Repository:** https://github.com/Munazzah-Rakhangi/Stock-Price-Dashboard

## Features

- Responsive **table**: `symbol · price · change %` (color-coded)
- **Sorting**: by symbol, price, or change %
- **Auto-refresh**: every **30s** + manual **Refresh** button
- **Add/Remove symbols**: persisted in `localStorage`
- **Chart (bonus)**: last ~30 trading days (inline SVG; no chart libs)
- **Dark mode**: toggle + persisted theme
- **Status indicators**: Sandbox/Live badge (based on Finnhub key) & “Last updated”
- **Friendly errors**: rate limits, CORS, missing keys, etc.

---

## Tech Stack

- **React 18** + **TypeScript**
- **Vite** (dev/build)
- **Tailwind CSS** (`darkMode: 'class'`)
- **APIs**: Finnhub (quotes + candles where allowed), Alpha Vantage (candles fallback)


## Configuration

* Tailwind dark mode: enabled via darkMode: 'class' in tailwind.config.js
* Fonts: Inter via Google Fonts (linked in index.html)
* Persistence: symbols stored under localStorage key symbols\:v1
* Theme: persisted under localStorage key theme (dark or light)

## Environment Variables

Create a .env file in the project root (same folder as package.json).
This file is ignored by Git (see .gitignore).

Example .env contents:
VITE\_FINNHUB\_KEY=your\_real\_finnhub\_key
VITE\_ALPHA\_VANTAGE\_KEY=your\_real\_alpha\_vantage\_key  # optional but recommended for chart fallback

Template provided:
cp .env.example .env

Important: Vite only exposes variables that start with VITE\_.
If you change .env, restart the dev server.

## Available Scripts

- npm run dev       # start Vite dev server

- npm run build     # production build to /dist

- npm run preview   # serve the production build locally

## Deploy

Vercel (recommended)

1. Import the repo on [https://vercel.com](https://vercel.com) → New Project.
2. Framework preset: Vite (auto-detected).
3. Build Command: npm run build
4. Output Directory: dist
5. Project → Settings → Environment Variables (check Development, Preview, Production):

   * VITE\_FINNHUB\_KEY = your key
   * VITE\_ALPHA\_VANTAGE\_KEY = your key (optional)
6. Deploy → open the live URL.
7. If you add/change env vars later, go to Deployments and click Redeploy.


## Project Structure

src/
App.tsx          # UI, data fetching, state, inline SVG chart
index.css        # Tailwind + global styles
main.tsx         # React root
types.ts         # TypeScript types
public/
vite.svg         # static assets
tailwind.config.js
postcss.config.js
vite.config.ts
README.md

## Manual Test Checklist

* Default symbols (AAPL, MSFT, GOOGL, AMZN, TSLA) load into the table
* Add a symbol (e.g., NVDA) → appears and persists after reload
* Sort by symbol, price, and change %
* Quotes auto-refresh every \~30s; Refresh button updates “Last updated”
* Click a row → chart renders (or shows a friendly message on rate-limit)
* Toggle dark mode
* Disconnect network / remove keys → helpful error messages appear

## Troubleshooting

Empty table / “No symbols yet” on deploy

* The host likely doesn’t have your environment variables. Add VITE\_\* keys in Vercel/Netlify and redeploy.

Chart 403 from Finnhub

* Some free Finnhub keys don’t permit candles. Add VITE\_ALPHA\_VANTAGE\_KEY to enable fallback.

Alpha Vantage rate limit

* Their free tier is throttled—wait \~60 seconds and try again.

Env not picked up locally

* Variables must start with VITE\_. Restart npm run dev after editing .env.
