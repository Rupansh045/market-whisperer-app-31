import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Loader2, TrendingUp, TrendingDown, LineChart, ShieldCheck, Star, Trash2,
  LogOut, Activity, Newspaper, Plus, Bitcoin, DollarSign,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { PriceChart } from "@/components/stock/PriceChart";
import { CandlestickChart } from "@/components/stock/CandlestickChart";
import { SymbolAutocomplete } from "@/components/stock/SymbolAutocomplete";
import { getStockForecast, type StockResult } from "@/lib/stock.functions";
import { getNewsSentiment, type NewsResult } from "@/lib/news.functions";
import { fetchWatchlist, addToWatchlist, removeFromWatchlist } from "@/lib/watchlist";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — AlphaForecast" }] }),
  component: Dashboard,
});

function Dashboard() {
  const [assetType, setAssetType] = useState<"stock" | "crypto">("stock");
  const [symbol, setSymbol] = useState("AAPL");
  const [active, setActive] = useState("AAPL");
  const [activeType, setActiveType] = useState<"stock" | "crypto">("stock");
  const fetchForecast = useServerFn(getStockForecast);
  const fetchNews = useServerFn(getNewsSentiment);
  const navigate = useNavigate();
  const qc = useQueryClient();

  const watchlist = useQuery({ queryKey: ["watchlist"], queryFn: fetchWatchlist });

  const stock = useQuery({
    queryKey: ["stock", activeType, active],
    queryFn: async () => {
      const r = await fetchForecast({ data: { symbol: active, assetType: activeType } });
      if (!r.ok) throw new Error(r.error);
      return r.data;
    },
    retry: false,
  });

  const news = useQuery({
    queryKey: ["news", activeType, active],
    queryFn: async () => {
      const r = await fetchNews({ data: { symbol: active, assetType: activeType } });
      if (!r.ok) throw new Error(r.error);
      return r.data;
    },
    retry: false,
  });

  const addMut = useMutation({
    mutationFn: addToWatchlist,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["watchlist"] }); toast.success("Added to watchlist"); },
    onError: (e: Error) => toast.error(e.message),
  });
  const removeMut = useMutation({
    mutationFn: removeFromWatchlist,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["watchlist"] }); },
  });

  function onSearch(e: React.FormEvent) {
    e.preventDefault();
    const s = symbol.trim().toUpperCase();
    if (s) {
      setActive(s);
      setActiveType(assetType);
    }
  }

  function selectWatch(stored: string) {
    const isCrypto = stored.startsWith("CRYPTO:");
    const sym = isCrypto ? stored.slice(7) : stored;
    setAssetType(isCrypto ? "crypto" : "stock");
    setActiveType(isCrypto ? "crypto" : "stock");
    setSymbol(sym);
    setActive(sym);
  }

  function addCurrent() {
    const s = symbol.trim().toUpperCase();
    if (!s) return;
    addMut.mutate(assetType === "crypto" ? `CRYPTO:${s}` : s);
  }

  async function logout() {
    await supabase.auth.signOut();
    navigate({ to: "/login" });
  }

  return (
    <main className="min-h-screen px-4 py-6 md:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <LineChart className="h-6 w-6 text-primary" />
            <h1 className="text-xl font-bold tracking-tight">AlphaForecast</h1>
            <Badge variant="secondary" className="ml-2">Dashboard</Badge>
          </div>
          <Button variant="outline" size="sm" onClick={logout}>
            <LogOut className="mr-2 h-4 w-4" /> Sign out
          </Button>
        </header>

        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          {/* Watchlist sidebar */}
          <aside className="space-y-4">
            <Card className="border-border/60" style={{ background: "var(--gradient-card)" }}>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Star className="h-4 w-4 text-primary" /> Watchlist
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {watchlist.isLoading && <p className="text-xs text-muted-foreground">Loading…</p>}
                {watchlist.data?.length === 0 && (
                  <p className="text-xs text-muted-foreground">No symbols yet. Search below and add some.</p>
                )}
                {watchlist.data?.map((w) => (
                  <div key={w.id} className="flex items-center justify-between rounded-md border border-border/60 bg-background/30 px-3 py-2">
                    <button onClick={() => selectWatch(w.symbol)} className={`flex items-center gap-1.5 text-sm font-medium ${(activeType === "crypto" ? `CRYPTO:${active}` : active) === w.symbol ? "text-primary" : ""}`}>
                      {w.symbol.startsWith("CRYPTO:") ? (
                        <><Bitcoin className="h-3.5 w-3.5 text-amber-500" />{w.symbol.slice(7)}</>
                      ) : (
                        <><DollarSign className="h-3.5 w-3.5 text-primary" />{w.symbol}</>
                      )}
                    </button>
                    <button onClick={() => removeMut.mutate(w.id)} className="text-muted-foreground hover:text-destructive">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </aside>

          {/* Main content */}
          <section className="space-y-6">
            <Card className="border-border/60" style={{ background: "var(--gradient-card)", boxShadow: "var(--shadow-card)" }}>
              <CardContent className="p-5">
                <div className="mb-3 inline-flex rounded-md border border-border/60 bg-background/40 p-1">
                  <button
                    type="button"
                    onClick={() => { setAssetType("stock"); setSymbol("AAPL"); }}
                    className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition ${assetType === "stock" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    <DollarSign className="h-3.5 w-3.5" /> Stocks
                  </button>
                  <button
                    type="button"
                    onClick={() => { setAssetType("crypto"); setSymbol("BTC"); }}
                    className={`flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition ${assetType === "crypto" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    <Bitcoin className="h-3.5 w-3.5" /> Crypto
                  </button>
                </div>
                <form onSubmit={onSearch} className="grid gap-3 md:grid-cols-[1fr_auto_auto]">
                  <SymbolAutocomplete
                    value={symbol}
                    onChange={(v) => setSymbol(v)}
                    onSelect={(sym) => {
                      setSymbol(sym);
                      setActive(sym);
                      setActiveType(assetType);
                    }}
                    placeholder={
                      assetType === "crypto"
                        ? "Search crypto (BTC, ETH, SOL…)"
                        : "Search company or ticker (Apple, Reliance, TSLA…)"
                    }
                    preferRegion="India/Bombay"
                    preferSuffix=".BSE"
                  />
                  <Button type="submit" className="h-11" style={{ background: "var(--gradient-primary)", color: "var(--primary-foreground)" }}>
                    Analyze
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11"
                    onClick={addCurrent}
                    disabled={!symbol.trim() || addMut.isPending}
                  >
                    <Plus className="mr-1 h-4 w-4" /> Watch
                  </Button>
                </form>
                <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <ShieldCheck className="h-3.5 w-3.5 text-primary" /> Secure server-side proxy. Your API key never touches the browser.
                </p>
              </CardContent>
            </Card>

            {stock.isLoading && (
              <div className="flex items-center justify-center p-12 text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Fetching {active}…
              </div>
            )}
            {stock.isError && (
              <Card className="border-destructive/40 bg-destructive/10"><CardContent className="p-4 text-sm">{(stock.error as Error).message}</CardContent></Card>
            )}

            {stock.data && <StockView data={stock.data} news={news.data} newsLoading={news.isLoading} newsError={news.isError ? (news.error as Error).message : null} />}
          </section>
        </div>
      </div>
    </main>
  );
}

function StockView({ data, news, newsLoading, newsError }: { data: StockResult; news: NewsResult | undefined; newsLoading: boolean; newsError: string | null }) {
  const change = data.predicted - data.current;
  const pct = (change / data.current) * 100;
  const up = change >= 0;
  const sigColor = data.indicators.signal === "BUY" ? "text-primary" : data.indicators.signal === "SELL" ? "text-destructive" : "text-muted-foreground";

  return (
    <>
      <div className="grid gap-4 md:grid-cols-4">
        <Stat label="Symbol" value={data.symbol} />
        <Stat label="Current" value={`$${data.current.toFixed(2)}`} />
        <Stat label="Predicted (7d)" value={`$${data.predicted.toFixed(2)}`}
          trend={
            <span className={`inline-flex items-center gap-1 text-sm font-medium ${up ? "text-primary" : "text-destructive"}`}>
              {up ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
              {up ? "+" : ""}{change.toFixed(2)} ({pct.toFixed(2)}%)
            </span>
          }
        />
        <Stat label="Signal" value={data.indicators.signal}
          trend={<span className={`text-xs ${sigColor}`}>{data.indicators.signalReason}</span>} />
      </div>

      <Tabs defaultValue="forecast" className="w-full">
        <TabsList>
          <TabsTrigger value="forecast">Forecast</TabsTrigger>
          <TabsTrigger value="candles">Candlestick</TabsTrigger>
          <TabsTrigger value="indicators"><Activity className="mr-1 h-3.5 w-3.5" />Indicators</TabsTrigger>
          <TabsTrigger value="news"><Newspaper className="mr-1 h-3.5 w-3.5" />News</TabsTrigger>
        </TabsList>

        <TabsContent value="forecast">
          <Card className="border-border/60" style={{ background: "var(--gradient-card)" }}>
            <CardContent className="p-4"><PriceChart history={data.history} forecast={data.forecast} /></CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="candles">
          <Card className="border-border/60" style={{ background: "var(--gradient-card)" }}>
            <CardContent className="p-4"><CandlestickChart ohlc={data.ohlc} /></CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="indicators">
          <Card className="border-border/60" style={{ background: "var(--gradient-card)" }}>
            <CardContent className="grid gap-4 p-5 md:grid-cols-3">
              <Stat label="RSI (14)" value={data.indicators.rsi?.toString() ?? "—"} trend={
                <span className="text-xs text-muted-foreground">
                  {data.indicators.rsi == null ? "" : data.indicators.rsi < 30 ? "Oversold" : data.indicators.rsi > 70 ? "Overbought" : "Neutral"}
                </span>
              } />
              <Stat label="MA 20" value={data.indicators.ma20 ? `$${data.indicators.ma20}` : "—"} />
              <Stat label="MA 50" value={data.indicators.ma50 ? `$${data.indicators.ma50}` : "—"} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="news">
          <Card className="border-border/60" style={{ background: "var(--gradient-card)" }}>
            <CardContent className="p-5">
              {newsLoading && <div className="flex items-center text-sm text-muted-foreground"><Loader2 className="mr-2 h-4 w-4 animate-spin" />Loading news…</div>}
              {newsError && <div className="text-sm text-muted-foreground">{newsError}</div>}
              {news && (
                <>
                  <div className="mb-4 flex items-center gap-3">
                    <Badge variant="secondary">Overall: {news.overall.label}</Badge>
                    <span className="text-xs text-muted-foreground">score {news.overall.score}</span>
                  </div>
                  <ul className="space-y-3">
                    {news.articles.map((a) => (
                      <li key={a.url} className="rounded-md border border-border/60 bg-background/30 p-3">
                        <a href={a.url} target="_blank" rel="noreferrer" className="text-sm font-medium hover:underline">{a.title}</a>
                        <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                          <span>{a.source}</span>
                          <Badge variant={a.score >= 0.15 ? "default" : a.score <= -0.15 ? "destructive" : "secondary"}>{a.sentiment}</Badge>
                        </div>
                        {a.summary && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{a.summary}</p>}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  );
}

function Stat({ label, value, trend }: { label: string; value: string; trend?: React.ReactNode }) {
  return (
    <Card className="border-border/60" style={{ background: "var(--gradient-card)", boxShadow: "var(--shadow-card)" }}>
      <CardContent className="p-4">
        <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
        <div className="mt-1 text-xl font-semibold text-foreground">{value}</div>
        {trend && <div className="mt-1">{trend}</div>}
      </CardContent>
    </Card>
  );
}