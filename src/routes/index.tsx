import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, TrendingUp, TrendingDown, Search, KeyRound, LineChart } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PriceChart } from "@/components/stock/PriceChart";
import { fetchStock, type StockResult } from "@/lib/stock-api";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AlphaForecast — LSTM Stock Market Predictor" },
      { name: "description", content: "Modern stock dashboard with price history and a 7-day price forecast. Powered by Alpha Vantage." },
    ],
  }),
  component: Index,
});

const STORAGE_KEY = "av_api_key";

function Index() {
  const [symbol, setSymbol] = useState("AAPL");
  const [apiKey, setApiKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<StockResult | null>(null);

  useEffect(() => {
    const k = localStorage.getItem(STORAGE_KEY);
    if (k) setApiKey(k);
  }, []);

  async function onPredict(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    if (!symbol.trim()) return setError("Please enter a stock symbol.");
    if (!apiKey.trim()) return setError("Please enter your Alpha Vantage API key.");
    localStorage.setItem(STORAGE_KEY, apiKey.trim());
    setLoading(true);
    try {
      const r = await fetchStock(symbol.trim(), apiKey.trim());
      setResult(r);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  const change = result ? result.predicted - result.current : 0;
  const changePct = result ? (change / result.current) * 100 : 0;
  const up = change >= 0;

  return (
    <main className="min-h-screen px-4 py-10 md:py-16">
      <div className="mx-auto max-w-6xl">
        <header className="mb-10 text-center">
          <Badge variant="secondary" className="mb-4 border border-border/60">
            <LineChart className="mr-1.5 h-3.5 w-3.5" /> LSTM-Powered Forecast
          </Badge>
          <h1 className="bg-gradient-to-br from-foreground to-muted-foreground bg-clip-text text-4xl font-bold tracking-tight text-transparent md:text-6xl">
            Stock Market Predictor
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
            Enter a ticker, fetch historical data, and visualize a 7-day price forecast.
          </p>
        </header>

        <Card
          className="mb-8 border-border/60"
          style={{ background: "var(--gradient-card)", boxShadow: "var(--shadow-card)" }}
        >
          <CardContent className="p-6">
            <form onSubmit={onPredict} className="grid gap-4 md:grid-cols-[1fr_1fr_auto]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value.toUpperCase())}
                  placeholder="AAPL, TSLA, MSFT…"
                  className="pl-9 h-11 bg-background/40"
                />
              </div>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="Alpha Vantage API key"
                  className="pl-9 h-11 bg-background/40"
                />
              </div>
              <Button
                type="submit"
                disabled={loading}
                className="h-11 font-semibold"
                style={{ background: "var(--gradient-primary)", color: "var(--primary-foreground)", boxShadow: "var(--shadow-glow)" }}
              >
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {loading ? "Predicting…" : "Predict"}
              </Button>
            </form>
            <p className="mt-3 text-xs text-muted-foreground">
              Get a free key at{" "}
              <a
                className="text-primary underline underline-offset-2 hover:text-primary-glow"
                href="https://www.alphavantage.co/support/#api-key"
                target="_blank"
                rel="noreferrer"
              >
                alphavantage.co
              </a>
              . Stored locally in your browser.
            </p>
            {error && (
              <div className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive-foreground">
                {error}
              </div>
            )}
          </CardContent>
        </Card>

        {result && (
          <div className="grid gap-6">
            <div className="grid gap-4 md:grid-cols-3">
              <StatCard label="Symbol" value={result.symbol} />
              <StatCard label="Current Price" value={`$${result.current.toFixed(2)}`} />
              <StatCard
                label="Predicted (7d)"
                value={`$${result.predicted.toFixed(2)}`}
                trend={
                  <span className={`inline-flex items-center gap-1 text-sm font-medium ${up ? "text-primary" : "text-destructive"}`}>
                    {up ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                    {up ? "+" : ""}
                    {change.toFixed(2)} ({changePct.toFixed(2)}%)
                  </span>
                }
              />
            </div>

            <Card className="border-border/60" style={{ background: "var(--gradient-card)", boxShadow: "var(--shadow-card)" }}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between text-base">
                  <span>Price History &amp; Forecast</span>
                  <span className="flex items-center gap-3 text-xs font-normal text-muted-foreground">
                    <Legend color="oklch(0.78 0.18 155)" label="Actual" />
                    <Legend color="oklch(0.7 0.18 25)" label="Predicted" dashed />
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <PriceChart history={result.history} forecast={result.forecast} />
              </CardContent>
            </Card>
          </div>
        )}

        {!result && !loading && (
          <Card className="border-dashed border-border/60 bg-card/30">
            <CardContent className="flex flex-col items-center gap-2 p-12 text-center text-muted-foreground">
              <LineChart className="h-10 w-10 opacity-50" />
              <p>Enter a symbol and your API key to see the forecast.</p>
            </CardContent>
          </Card>
        )}

        <footer className="mt-12 text-center text-xs text-muted-foreground">
          For a real LSTM model, run the included Flask backend (see project README).
        </footer>
      </div>
    </main>
  );
}

function StatCard({ label, value, trend }: { label: string; value: string; trend?: React.ReactNode }) {
  return (
    <Card className="border-border/60" style={{ background: "var(--gradient-card)", boxShadow: "var(--shadow-card)" }}>
      <CardContent className="p-5">
        <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
        <div className="mt-1 text-2xl font-semibold text-foreground">{value}</div>
        {trend && <div className="mt-1">{trend}</div>}
      </CardContent>
    </Card>
  );
}

function Legend({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className="inline-block h-[3px] w-5 rounded"
        style={{ background: color, borderTop: dashed ? `2px dashed ${color}` : undefined, height: dashed ? 0 : 3 }}
      />
      {label}
    </span>
  );
}
