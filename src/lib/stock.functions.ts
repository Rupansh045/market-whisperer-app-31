import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export interface StockPoint {
  date: string;
  price: number;
}

export interface OHLCPoint {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Indicators {
  rsi: number | null;
  ma20: number | null;
  ma50: number | null;
  signal: "BUY" | "SELL" | "HOLD";
  signalReason: string;
}

export interface StockResult {
  symbol: string;
  history: StockPoint[];
  ohlc: OHLCPoint[];
  forecast: StockPoint[];
  current: number;
  predicted: number;
  indicators: Indicators;
}

export type StockResponse =
  | { ok: true; data: StockResult }
  | { ok: false; error: string };

const symbolSchema = z.object({
  symbol: z
    .string()
    .trim()
    .min(1, "Symbol is required")
    .max(20, "Symbol too long")
    .regex(/^[A-Za-z0-9.:\-]+$/, "Invalid symbol format"),
  assetType: z.enum(["stock", "crypto"]).optional().default("stock"),
});

function forecastNext7(history: StockPoint[]): StockPoint[] {
  const window = history.slice(-20);
  const n = window.length;
  const xs = window.map((_, i) => i);
  const ys = window.map((p) => p.price);
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - meanX) * (ys[i] - meanY);
    den += (xs[i] - meanX) ** 2;
  }
  const slope = den === 0 ? 0 : num / den;
  const intercept = meanY - slope * meanX;
  const lastDate = new Date(history[history.length - 1].date);
  const out: StockPoint[] = [];
  for (let i = 1; i <= 7; i++) {
    const d = new Date(lastDate);
    d.setDate(d.getDate() + i);
    out.push({
      date: d.toISOString().slice(0, 10),
      price: +(intercept + slope * (n - 1 + i)).toFixed(2),
    });
  }
  return out;
}

function computeRSI(closes: number[], period = 14): number | null {
  if (closes.length < period + 1) return null;
  let gains = 0, losses = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff; else losses -= diff;
  }
  const avgGain = gains / period;
  const avgLoss = losses / period;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return +(100 - 100 / (1 + rs)).toFixed(2);
}

function movingAverage(closes: number[], period: number): number | null {
  if (closes.length < period) return null;
  const slice = closes.slice(-period);
  return +(slice.reduce((a, b) => a + b, 0) / period).toFixed(2);
}

function buildIndicators(closes: number[]): Indicators {
  const rsi = computeRSI(closes);
  const ma20 = movingAverage(closes, 20);
  const ma50 = movingAverage(closes, 50);
  let signal: Indicators["signal"] = "HOLD";
  let signalReason = "Neutral momentum.";
  if (rsi !== null) {
    if (rsi < 30) { signal = "BUY"; signalReason = `RSI ${rsi} indicates oversold.`; }
    else if (rsi > 70) { signal = "SELL"; signalReason = `RSI ${rsi} indicates overbought.`; }
    else if (ma20 && ma50 && ma20 > ma50) { signal = "BUY"; signalReason = "MA20 above MA50 (bullish crossover)."; }
    else if (ma20 && ma50 && ma20 < ma50) { signal = "SELL"; signalReason = "MA20 below MA50 (bearish crossover)."; }
  }
  return { rsi, ma20, ma50, signal, signalReason };
}

export const getStockForecast = createServerFn({ method: "POST" })
  .inputValidator((input) => symbolSchema.parse(input))
  .handler(async ({ data }): Promise<StockResponse> => {
    const apiKey = process.env.ALPHA_VANTAGE_API_KEY;
    if (!apiKey) return { ok: false, error: "Server is missing ALPHA_VANTAGE_API_KEY." };

    const isCrypto = data.assetType === "crypto";
    // Strip optional CRYPTO: prefix users may pass through
    const rawSymbol = data.symbol.replace(/^CRYPTO:/i, "");
    const url = isCrypto
      ? `https://www.alphavantage.co/query?function=DIGITAL_CURRENCY_DAILY&symbol=${encodeURIComponent(
          rawSymbol
        )}&market=USD&apikey=${apiKey}`
      : `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${encodeURIComponent(
          rawSymbol
        )}&outputsize=compact&apikey=${apiKey}`;

    let json: Record<string, unknown>;
    try {
      const res = await fetch(url);
      if (!res.ok) return { ok: false, error: `Upstream error (${res.status}).` };
      json = (await res.json()) as Record<string, unknown>;
    } catch {
      return { ok: false, error: "Could not reach Alpha Vantage. Try again." };
    }

    if (json["Error Message"]) {
      return {
        ok: false,
        error: `Invalid ${isCrypto ? "crypto" : "stock"} symbol "${rawSymbol.toUpperCase()}".`,
      };
    }
    const note = (json["Note"] || json["Information"]) as string | undefined;
    if (note) return { ok: false, error: note };

    const series = (isCrypto
      ? (json["Time Series (Digital Currency Daily)"] as Record<string, Record<string, string>> | undefined)
      : (json["Time Series (Daily)"] as Record<string, Record<string, string>> | undefined));
    if (!series) return { ok: false, error: "No data returned. Try another symbol." };

    const ohlc: OHLCPoint[] = Object.entries(series)
      .map(([date, v]) => ({
        date,
        open: parseFloat(v["1. open"] ?? v["1a. open (USD)"] ?? "0"),
        high: parseFloat(v["2. high"] ?? v["2a. high (USD)"] ?? "0"),
        low: parseFloat(v["3. low"] ?? v["3a. low (USD)"] ?? "0"),
        close: parseFloat(v["4. close"] ?? v["4a. close (USD)"] ?? "0"),
        volume: parseFloat(v["5. volume"] ?? "0"),
      }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-90);

    const history: StockPoint[] = ohlc.slice(-60).map((p) => ({ date: p.date, price: p.close }));
    const forecast = forecastNext7(history);
    const indicators = buildIndicators(ohlc.map((p) => p.close));

    return {
      ok: true,
      data: {
        symbol: (isCrypto ? `CRYPTO:${rawSymbol}` : rawSymbol).toUpperCase(),
        history,
        ohlc: ohlc.slice(-60),
        forecast,
        current: history[history.length - 1].price,
        predicted: forecast[forecast.length - 1].price,
        indicators,
      },
    };
  });
