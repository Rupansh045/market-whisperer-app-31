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

export type StockResponse =
  | { ok: true; data: StockResult }
  | { ok: false; error: string };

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
  .handler(async ({ data }): Promise<StockResponse> => {
    const apiKey = process.env.ALPHA_VANTAGE_API_KEY;
    if (!apiKey) return { ok: false, error: "Server is missing ALPHA_VANTAGE_API_KEY." };

    const url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY&symbol=${encodeURIComponent(
      data.symbol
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
      return { ok: false, error: `Invalid stock symbol "${data.symbol.toUpperCase()}".` };
    }
    const note = (json["Note"] || json["Information"]) as string | undefined;
    if (note) return { ok: false, error: note };

    const series = json["Time Series (Daily)"] as Record<string, Record<string, string>> | undefined;
    if (!series) return { ok: false, error: "No data returned. Try another symbol." };

    const history: StockPoint[] = Object.entries(series)
      .map(([date, v]) => ({ date, price: parseFloat(v["4. close"]) }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-60);

    const forecast = forecastNext7(history);
    return {
      ok: true,
      data: {
        symbol: data.symbol.toUpperCase(),
        history,
        forecast,
        current: history[history.length - 1].price,
        predicted: forecast[forecast.length - 1].price,
      },
    };
  });
