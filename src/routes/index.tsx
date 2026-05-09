import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { LineChart, ShieldCheck, TrendingUp, Activity, Newspaper, Star, ArrowRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AlphaForecast — AI Stock Market Predictor" },
      { name: "description", content: "Real-time stock dashboard with 7-day price forecasts, RSI/MA indicators, candlestick charts, and news sentiment." },
    ],
  }),
  component: Landing,
});

function Landing() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user) navigate({ to: "/dashboard" });
  }, [loading, user, navigate]);

  return (
    <main className="min-h-screen px-4 py-16">
      <div className="mx-auto max-w-6xl">
        <header className="mb-16 text-center">
          <Badge variant="secondary" className="mb-4 border border-border/60">
            <LineChart className="mr-1.5 h-3.5 w-3.5" /> AI-Powered Forecasting
          </Badge>
          <h1 className="bg-gradient-to-br from-foreground to-muted-foreground bg-clip-text text-5xl font-bold tracking-tight text-transparent md:text-6xl">
            Stock Market Predictor
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
            7-day price forecasts, technical indicators, candlestick charts, and news sentiment — all in one secure dashboard.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/login">
              <Button size="lg" style={{ background: "var(--gradient-primary)", color: "var(--primary-foreground)", boxShadow: "var(--shadow-glow)" }}>
                Get started <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </div>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" /> Secure server-side proxy. API keys never exposed.
          </p>
        </header>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Feature icon={<TrendingUp className="h-5 w-5 text-primary" />} title="7-day Forecast" desc="Linear regression on 20-day window with confidence band." />
          <Feature icon={<Activity className="h-5 w-5 text-primary" />} title="RSI & MA Signals" desc="Auto Buy/Sell signals from RSI 14 + MA20/50 crossover." />
          <Feature icon={<LineChart className="h-5 w-5 text-primary" />} title="Candlestick Charts" desc="60-day OHLC candles for price action analysis." />
          <Feature icon={<Newspaper className="h-5 w-5 text-primary" />} title="News Sentiment" desc="Scored headlines from Alpha Vantage NEWS_SENTIMENT." />
        </div>

        <Card className="mt-10 border-border/60" style={{ background: "var(--gradient-card)", boxShadow: "var(--shadow-card)" }}>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
            <div className="flex items-center gap-3">
              <Star className="h-5 w-5 text-primary" />
              <p className="text-sm">Sign in to save your watchlist and revisit forecasts.</p>
            </div>
            <Link to="/login"><Button variant="outline">Sign in</Button></Link>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

function Feature({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <Card className="border-border/60" style={{ background: "var(--gradient-card)", boxShadow: "var(--shadow-card)" }}>
      <CardContent className="p-5">
        <div className="mb-2">{icon}</div>
        <div className="font-semibold">{title}</div>
        <p className="mt-1 text-sm text-muted-foreground">{desc}</p>
      </CardContent>
    </Card>
  );
}
