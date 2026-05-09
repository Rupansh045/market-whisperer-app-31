import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export interface StockPoint {
  date: string;
  price: number;
}

export interface StockResult {
  symbol: string;
  history: StockPoint[];
  forecast: StockPoint[];
  current: number;
  predicted: number;
}

const symbolSchema = z.object({
  symbol: z
    .string()
    .trim()
    .min(1, "Symbol is required")
    .max(20, "Symbol too long")
    .regex(/^[A-Za-z0-9.\-]+$/, "Invalid symbol format"),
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

export const getStockForecast = createServerFn({ method: "POST" })
  .inputValidator((input) => symbolSchema.parse(input))
  .handler(async ({ data }): Promise<StockResult> => {
    const apiKey = process.env.ALPHA_VANTAGE_API_KEY;
    if (!apiKey) throw new Error("Server is missing ALPHA_VANTAGE_API_KEY.");

    const url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${encodeURIComponent(
      data.symbol
    )}&outputsize=compact&apikey=${apiKey}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Upstream error (${res.status})`);
    const json = (await res.json()) as Record<string, unknown>;

    if (json["Error Message"]) throw new Error("Invalid stock symbol.");
    const note = (json["Note"] || json["Information"]) as string | undefined;
    if (note) throw new Error(note);

    const series = json["Time Series (Daily)"] as Record<string, Record<string, string>> | undefined;
    if (!series) throw new Error("No data returned. Please try another symbol.");

    const history: StockPoint[] = Object.entries(series)
      .map(([date, v]) => ({ date, price: parseFloat(v["4. close"]) }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-60);

    const forecast = forecastNext7(history);
    return {
      symbol: data.symbol.toUpperCase(),
      history,
      forecast,
      current: history[history.length - 1].price,
      predicted: forecast[forecast.length - 1].price,
    };
  });
