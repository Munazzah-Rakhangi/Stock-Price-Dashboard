````markdown
# Stock Price Dashboard

Live stock quotes (table) + a simple price chart, built with **React + TypeScript + Tailwind CSS** on **Vite**.

- Quotes from **Finnhub** (free API)
- Chart candles from **Finnhub** with automatic fallback to **Alpha Vantage**
- Auto-refresh every 30s, sortable columns, add/remove symbols, dark mode, and persistent state via `localStorage`

**Live Demo:** https://stock-price-dashboard-4hza2yhz9-munazzahs-projects-33374e46.vercel.app/  
**Repository:** https://github.com/Munazzah-Rakhangi/Stock-Price-Dashboard

---

## ✨ Features

- **Responsive table:** `symbol · price · change %` (color-coded)
- **Sorting:** by symbol, price, or change %
- **Auto-refresh:** every **30s** + manual **Refresh** button
- **Add/Remove symbols:** persists using `localStorage`
- **Chart (bonus):** last ~30 trading days (inline SVG; no chart libs)
- **Dark mode:** toggle + persisted theme
- **Status indicators:** Sandbox/Live badge (based on Finnhub key) & “Last updated”
- **Robust errors:** friendly messages for rate limits, CORS, missing keys, etc.

---

## 🧰 Tech Stack

- **React 18** + **TypeScript**
- **Vite** (dev/build)
- **Tailwind CSS** (`darkMode: 'class'`)
- **APIs:** Finnhub (quotes + candles where allowed), Alpha Vantage (candles fallback)

---

## ⚙️ Configuration

- **Tailwind dark mode:** enabled via `darkMode: 'class'` in `tailwind.config.js`
- **Fonts:** Inter via Google Fonts (linked in `index.html`)
- **Persistence:** symbols stored under `localStorage` key `symbols:v1`
- **Theme:** persisted under `localStorage` key `theme` (`dark` or `light`)

---

## 🔐 Environment Variables

Create a **`.env`** in the project root (same folder as `package.json`).  
This file is **ignored** by Git (see `.gitignore`).

```dotenv
VITE_FINNHUB_KEY=your_real_finnhub_key
VITE_ALPHA_VANTAGE_KEY=your_real_alpha_vantage_key 
````

**Template provided:**

```bash
cp .env.example .env
```

> **Important:** Vite only exposes variables that start with `VITE_`.
> If you change `.env`, **restart** the dev server.

---

## 🚀 Getting Started (Local)

```bash
# 1) Clone & install
git clone https://github.com/<your-username>/Stock-Price-Dashboard.git
cd Stock-Price-Dashboard
npm install

# 2) Configure env
cp .env.example .env
# open .env and paste your real keys

# 3) Run
npm run dev
# open the printed URL (usually http://localhost:5173/)
```

---

## 🧪 Available Scripts

```bash
npm run dev       
npm run build     
npm run preview   
```

---

## ☁️ Deploy

### Vercel (recommended)

1. Import the repo on [https://vercel.com](https://vercel.com) → **New Project**.
2. Framework preset: **Vite** (auto-detected).

   * **Build Command:** `npm run build`
   * **Output Directory:** `dist`
3. Project → **Settings** → **Environment Variables** (enable **Development**, **Preview**, **Production**):

   * `VITE_FINNHUB_KEY` = your key
   * `VITE_ALPHA_VANTAGE_KEY` = your key (optional)
4. **Deploy** → open the live URL.
5. If you add/change env vars later, go to **Deployments** and click **Redeploy**.

---

## 📁 Project Structure

```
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
```

---

## ✅ Manual Test Checklist

* Default symbols (**AAPL, MSFT, GOOGL, AMZN, TSLA**) load into the table
* Add a symbol (e.g., **NVDA**) → appears and **persists after reload**
* Sort by **symbol**, **price**, and **change %**
* Quotes **auto-refresh** every \~30s; **Refresh** updates “Last updated”
* Click a row → chart renders (or shows a friendly message on rate-limit)
* Toggle **dark mode**
* Disconnect network / remove keys → helpful error messages appear

---

## 🛟 Troubleshooting

**Empty table / “No symbols yet” on deploy**
Host likely doesn’t have your env vars. Add `VITE_*` keys in Vercel/Netlify and **redeploy**.

**Chart 403 from Finnhub**
Some free Finnhub keys don’t permit candles. Add `VITE_ALPHA_VANTAGE_KEY` to enable fallback.

**Alpha Vantage rate limit**
Free tier is throttled—wait \~60 seconds and try again.

**Env not picked up locally**
Variables must start with `VITE_`. Restart `npm run dev` after editing `.env`.

---

```

