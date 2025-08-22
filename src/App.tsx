import { useEffect, useMemo, useState } from "react";
import type { Quote, SortKey } from "./types";

/** ===== Keys & Endpoints ===== */
const FINNHUB_KEY = import.meta.env.VITE_FINNHUB_KEY as string;
const AV_KEY = (import.meta.env.VITE_ALPHA_VANTAGE_KEY as string | undefined) || undefined;

// Use sandbox host if your Finnhub key is a sandbox key
const FINNHUB_BASE = FINNHUB_KEY?.startsWith("sandbox_")
  ? "https://sandbox.finnhub.io"
  : "https://finnhub.io";

// Default symbols shown in the table
const DEFAULT_SYMBOLS = ["AAPL", "MSFT", "GOOGL", "AMZN", "TSLA"];

/** ===== Quotes (Finnhub) ===== */
async function fetchQuote(symbol: string): Promise<Quote> {
  const url = `${FINNHUB_BASE}/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${FINNHUB_KEY}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Network error: ${res.status}`);
  const data = await res.json();
  if (typeof data?.c !== "number") throw new Error("Bad API response");
  return {
    symbol,
    price: data.c,
    changePercent: typeof data?.dp === "number" ? data.dp : 0,
    updatedAt: Date.now(),
  };
}

/** ===== Candles (Finnhub primary) ===== */
async function fetchFinnhubCandles(symbol: string) {
  const nowSec = Math.floor(Date.now() / 1000);
  const thirtyDaysAgo = nowSec - 60 * 60 * 24 * 30; // ~30 days window

  const url = `${FINNHUB_BASE}/api/v1/stock/candle?symbol=${encodeURIComponent(
    symbol
  )}&resolution=D&from=${thirtyDaysAgo}&to=${nowSec}&token=${FINNHUB_KEY}`;

  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    const err = new Error(
      `Finnhub candles failed (HTTP ${res.status})${text ? `: ${text.slice(0, 120)}` : ""}`
    ) as Error & { status?: number };
    (err as any).status = res.status;
    throw err;
  }

  const data = await res.json();
  if (data.s === "no_data" || !Array.isArray(data.t) || !Array.isArray(data.c)) return [];
  if (data.s !== "ok") throw new Error(`Finnhub unexpected status: ${data.s}`);
  return data.t.map((t: number, i: number) => ({ t: t * 1000, c: data.c[i] }));
}

/** ===== Candles Fallback (Alpha Vantage) ===== */
async function fetchAlphaCandles(symbol: string) {
  if (!AV_KEY) throw new Error("Alpha Vantage key missing");
  const sym = symbol.trim().toUpperCase();

  async function callAV(fn: "TIME_SERIES_DAILY" | "TIME_SERIES_DAILY_ADJUSTED") {
    const url = `https://www.alphavantage.co/query?function=${fn}&symbol=${encodeURIComponent(
      sym
    )}&outputsize=compact&apikey=${AV_KEY}`;

    const res = await fetch(url);
    if (!res.ok) throw new Error(`Alpha Vantage failed (HTTP ${res.status})`);
    const data = await res.json();

    if (data.Note) throw new Error("Alpha Vantage rate limit: please retry in a minute.");
    if (data.Information) throw new Error(`Alpha Vantage info: ${data.Information}`);
    if (data["Error Message"]) throw new Error(`Alpha Vantage error: ${data["Error Message"]}`);

    const ts = data["Time Series (Daily)"];
    if (!ts || typeof ts !== "object") return null;

    const entries = Object.entries(ts) as [string, any][];
    entries.sort((a, b) => new Date(a[0]).getTime() - new Date(b[0]).getTime());
    const last30 = entries.slice(-30);

    return last30.map(([date, v]) => ({
      t: new Date(date).getTime(),
      c: parseFloat(v["4. close"]),
    })) as { t: number; c: number }[];
  }

  const first = await callAV("TIME_SERIES_DAILY");
  if (first && first.length) return first;

  const second = await callAV("TIME_SERIES_DAILY_ADJUSTED");
  if (second && second.length) return second;

  throw new Error("Alpha Vantage: no time series data");
}

/** ===== Candles Wrapper (tries Finnhub, falls back to AV on 401/403) ===== */
async function fetchDailyCandles(symbol: string) {
  try {
    return await fetchFinnhubCandles(symbol);
  } catch (e: any) {
    const status = e?.status;
    if ((status === 401 || status === 403) && AV_KEY) {
      return await fetchAlphaCandles(symbol);
    }
    if (e?.name === "TypeError" || String(e?.message).includes("Failed to fetch")) {
      throw new Error(
        "Network/CORS: The candle request was blocked. Disable ad/privacy blockers for localhost and retry."
      );
    }
    throw e;
  }
}

/** ===== Utility ===== */
function classNames(...xs: Array<string | false | null | undefined>) {
  return xs.filter(Boolean).join(" ");
}
const Currency = (n: number) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(n);

/** ===== App Component ===== */
export default function App() {
  // persist symbols across reloads
  const STORAGE_KEY = "symbols:v1";
  const [symbols, setSymbols] = useState<string[]>(
    () => JSON.parse(localStorage.getItem(STORAGE_KEY) || "null") || DEFAULT_SYMBOLS
  );
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(symbols));
  }, [symbols]);

  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sortKey, setSortKey] = useState<SortKey>("symbol");
  const [sortAsc, setSortAsc] = useState(true);

  const [newSymbol, setNewSymbol] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [candles, setCandles] = useState<{ t: number; c: number }[] | null>(null);
  const [chartLoading, setChartLoading] = useState(false);
  const [chartError, setChartError] = useState<string | null>(null);

  const isSandbox = FINNHUB_KEY?.startsWith("sandbox_");
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);


  // Dark mode toggle (persist)
  // Dark mode toggle (persist)
  const [dark, setDark] = useState<boolean>(() => localStorage.getItem("theme") === "dark");
  useEffect(() => {
    const root = document.documentElement;
    if (dark) root.classList.add("dark");
    else root.classList.remove("dark");
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);


  // Fetch quotes (once + every 30s) and allow manual refresh
  async function loadQuotes() {
    setLoading(true);
    setError(null);
    try {
      const next: Record<string, Quote> = { ...quotes };
      for (const s of symbols) {
        try {
          next[s] = await fetchQuote(s);
        } catch (e) {
          console.error(`Error fetching ${s}`, e);
        }
      }
      setQuotes(next);
      setLastUpdated(Date.now());
    } catch (e: any) {
      setError(e?.message ?? "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadQuotes();
    const timer = window.setInterval(loadQuotes, 30_000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbols, FINNHUB_KEY, FINNHUB_BASE]);

  // Load chart on row click
  useEffect(() => {
    if (!selected) return;
    setChartLoading(true);
    setChartError(null);
    setCandles(null);
    fetchDailyCandles(selected)
      .then((rows) => setCandles(rows))
      .catch((e: any) => setChartError(e?.message ?? "Chart error"))
      .finally(() => setChartLoading(false));
  }, [selected]);

  const rows = useMemo(() => {
    const arr = symbols.map((s) => quotes[s]).filter(Boolean) as Quote[];
    arr.sort((a, b) => {
      const dir = sortAsc ? 1 : -1;
      if (sortKey === "symbol") return a.symbol.localeCompare(b.symbol) * dir;
      if (sortKey === "price") return (a.price - b.price) * dir;
      return (a.changePercent - b.changePercent) * dir;
    });
    return arr;
  }, [symbols, quotes, sortKey, sortAsc]);

  function onSort(k: SortKey) {
    if (k === sortKey) setSortAsc((v) => !v);
    else {
      setSortKey(k);
      setSortAsc(true);
    }
  }

  function onAddSymbol(e: React.FormEvent) {
    e.preventDefault();
    const s = newSymbol.trim().toUpperCase();
    if (!s) return;
    if (!symbols.includes(s)) setSymbols((xs) => [...xs, s]);
    setNewSymbol("");
  }

  function onRemoveSymbol(sym: string, e: React.MouseEvent) {
    e.stopPropagation();
    setSymbols((xs) => xs.filter((x) => x !== sym));
    setSelected((sel) => (sel === sym ? null : sel));
  }

  return (
    <div className="min-h-screen p-6 bg-slate-50 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold tracking-tight">📈 Stock Price Dashboard</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Live quotes from Finnhub. Auto-refreshes every 30s.
            </p>
            <div className="flex items-center gap-2">
              <span
                className={classNames(
                  "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                  isSandbox ? "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                )}
              >
                {isSandbox ? "Sandbox" : "Live"}
              </span>
              {lastUpdated && (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Last updated: {new Date(lastUpdated).toLocaleTimeString()}
                </span>
              )}
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={loadQuotes}
              disabled={loading}
              className={classNames(
                "px-4 py-2 rounded-xl border shadow-sm transition",
                "bg-white text-slate-800 hover:bg-slate-50 border-slate-200",
                "dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 dark:border-slate-700",
                loading && "opacity-60 cursor-not-allowed"
              )}
            >
              ↻ Refresh
            </button>

            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className={classNames(
                "px-3 py-2 rounded-xl border shadow-sm transition",
                "bg-white text-slate-800 hover:bg-slate-50 border-slate-200",
                "dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 dark:border-slate-700"
              )}
              aria-label="Toggle dark mode"
            >
              {dark ? "🌙" : "☀️"}
            </button>
          </div>
        </header>

        {/* Add Symbol */}
        <form onSubmit={onAddSymbol} className="flex gap-2">
          <input
            value={newSymbol}
            onChange={(e) => setNewSymbol(e.target.value)}
            placeholder="Add symbol (e.g., NVDA)"
            className="px-3 py-2 rounded-xl border bg-white shadow-sm w-full max-w-xs focus:outline-none focus:ring-2 focus:ring-blue-500 border-slate-300 dark:bg-slate-900 dark:border-slate-700"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700 shadow-sm"
            disabled={!newSymbol.trim()}
          >
            Add
          </button>
        </form>

        {/* Table Card */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl shadow-lg border border-slate-200/60 dark:border-slate-700/50 overflow-hidden">
          <div className="max-h-[420px] overflow-auto">
            <table className="min-w-full text-sm">
              <thead className="sticky top-0 z-10 bg-slate-100/95 dark:bg-slate-800/80 backdrop-blur">
                <tr className="text-slate-700 dark:text-slate-200">
                  <Th label="Symbol" active={sortKey === "symbol"} asc={sortAsc} onClick={() => onSort("symbol")} />
                  <Th label="Price" active={sortKey === "price"} asc={sortAsc} onClick={() => onSort("price")} />
                  <Th label="Change %" active={sortKey === "changePercent"} asc={sortAsc} onClick={() => onSort("changePercent")} />
                  <th className="px-4 py-3 text-left">Updated</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {loading && rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center">
                      <div className="inline-flex items-center gap-3 text-slate-600 dark:text-slate-400">
                        <span className="h-4 w-4 rounded-full border-2 border-slate-300 dark:border-slate-600 border-t-transparent animate-spin inline-block"></span>
                        Loading quotes…
                      </div>
                    </td>
                  </tr>
                )}

                {error && (
                  <tr>
                    <td colSpan={5} className="px-4 py-3 text-red-600 dark:text-red-400">
                      {error}
                    </td>
                  </tr>
                )}

                {rows.map((q) => (
                  <tr
                    key={q.symbol}
                    onClick={() => setSelected(q.symbol)}
                    className="cursor-pointer odd:bg-white even:bg-slate-50 dark:odd:bg-slate-900 dark:even:bg-slate-900/60 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-1 font-semibold text-slate-700 dark:text-slate-200">
                        {q.symbol}
                      </span>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{Currency(q.price)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={classNames(
                          "px-2 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1",
                          q.changePercent > 0 && "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
                          q.changePercent < 0 && "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300",
                          q.changePercent === 0 && "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        )}
                      >
                        {q.changePercent > 0 ? "▲" : q.changePercent < 0 ? "▼" : "•"} {q.changePercent.toFixed(2)}%
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{new Date(q.updatedAt).toLocaleTimeString()}</td>
                    <td className="px-4 py-3">
                      <button
                        onClick={(e) => onRemoveSymbol(q.symbol, e)}
                        className="text-xs text-slate-500 hover:text-rose-600 dark:hover:text-rose-400"
                        aria-label={`Remove ${q.symbol}`}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}

                {!loading && !error && rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                      No symbols yet. Use the box above to add one.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Chart Card */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl shadow-lg border border-slate-200/60 dark:border-slate-700/50 p-4">
          <h2 className="text-lg font-semibold mb-2">
            {selected ? `Price (last ~30 days): ${selected}` : "Click a row to see its chart"}
          </h2>

          {!selected && <p className="text-sm text-slate-600 dark:text-slate-400">Select any stock above.</p>}

          {selected && chartLoading && (
            <div className="text-slate-600 dark:text-slate-400 flex items-center gap-3">
              <span className="h-4 w-4 rounded-full border-2 border-slate-300 dark:border-slate-600 border-t-transparent animate-spin inline-block"></span>
              Loading chart…
            </div>
          )}

          {selected && chartError && (
            <p className="text-red-600 dark:text-red-400 text-sm">
              {chartError.includes("429")
                ? "Rate limit hit on Finnhub (HTTP 429). Wait ~10s and click again."
                : chartError.includes("Network/CORS")
                ? "Browser blocked the candle request (CORS/ad-block). Temporarily disable blockers and retry."
                : chartError.includes("Alpha Vantage rate limit")
                ? "Alpha Vantage free-tier limit reached. Wait ~60s and try again."
                : chartError.includes("Alpha Vantage error")
                ? chartError
                : `Chart error: ${chartError}`}
            </p>
          )}

          {selected && !chartLoading && !chartError && candles && candles.length === 0 && (
            <p className="text-slate-600 dark:text-slate-400 text-sm">No recent candle data for this symbol.</p>
          )}

          {selected && candles && candles.length > 0 && <SimpleSVGLine data={candles} />}
        </section>

        <footer className="text-xs text-slate-500 dark:text-slate-400">
          Data by Finnhub (quotes) and Finnhub/Alpha Vantage (chart). Demo only; not for trading.
        </footer>
      </div>
    </div>
  );
}

function Th({
  label,
  active,
  asc,
  onClick,
}: { label: string; active: boolean; asc: boolean; onClick: () => void }) {
  return (
    <th
      onClick={onClick}
      className={classNames(
        "px-4 py-3 text-left select-none",
        "cursor-pointer hover:text-blue-700 dark:hover:text-blue-300",
        active && "text-blue-700 dark:text-blue-300"
      )}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        <span className="text-xs opacity-70">{active ? (asc ? "▲" : "▼") : ""}</span>
      </span>
    </th>
  );
}

// Nicer SVG chart: gridlines + soft area fill
function SimpleSVGLine({ data }: { data: { t: number; c: number }[] }) {
  const w = 800, h = 240, pad = 36;
  const xs = data.map(d => d.t);
  const ys = data.map(d => d.c);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const scaleX = (x: number) => pad + ((x - minX) / (maxX - minX || 1)) * (w - 2 * pad);
  const scaleY = (y: number) => h - pad - ((y - minY) / (maxY - minY || 1)) * (h - 2 * pad);

  const path = data.map((d, i) => `${i === 0 ? "M" : "L"} ${scaleX(d.t).toFixed(2)} ${scaleY(d.c).toFixed(2)}`).join(" ");
  const last = data[data.length - 1];

  // Area under line
  const areaPath = `${path} L ${scaleX(last.t).toFixed(2)} ${h - pad} L ${scaleX(data[0].t).toFixed(2)} ${h - pad} Z`;

  // gridlines (4)
  const ticks = 4;
  const lines = Array.from({ length: ticks + 1 }, (_, i) => minY + ((maxY - minY) * i) / ticks);

  return (
    <div className="overflow-x-auto">
      <svg width={w} height={h} className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900">
        <defs>
          <linearGradient id="lineFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#3B82F6" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* gridlines */}
        {lines.map((v, i) => (
          <g key={i}>
            <line
              x1={pad}
              y1={scaleY(v)}
              x2={w - pad}
              y2={scaleY(v)}
              stroke="currentColor"
              className="text-slate-200 dark:text-slate-800"
              strokeDasharray="3 4"
            />
            <text
              x={pad - 6}
              y={scaleY(v) + 4}
              textAnchor="end"
              className="fill-slate-500 dark:fill-slate-400"
              fontSize="10"
            >
              {v.toFixed(2)}
            </text>
          </g>
        ))}

        {/* axes */}
        <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} className="stroke-slate-300 dark:stroke-slate-700" />
        <line x1={pad} y1={pad} x2={pad} y2={h - pad} className="stroke-slate-300 dark:stroke-slate-700" />

        {/* area + line */}
        <path d={areaPath} fill="url(#lineFill)" />
        <path d={path} fill="none" stroke="#3B82F6" strokeWidth="2.25" />
        <circle cx={scaleX(last.t)} cy={scaleY(last.c)} r="3.5" fill="#3B82F6" />

        {/* labels */}
        <text x={pad} y={16} className="fill-slate-700 dark:fill-slate-300" fontSize="12">Close Price</text>
        <text x={w - pad} y={h - 8} textAnchor="end" className="fill-slate-500 dark:fill-slate-400" fontSize="11">
          {new Date(last.t).toLocaleDateString()}
        </text>
      </svg>
    </div>
  );
}
