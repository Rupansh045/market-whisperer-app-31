// Alpha Vantage stock data + simple JS forecast.
// Note: For a real LSTM forecast, run the included Flask backend.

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

const BASE = "https://www.alphavantage.co/query";

export async function fetchStock(symbol: string, apiKey: string): Promise<StockResult> {
  const url = `${BASE}?function=TIME_SERIES_DAILY&symbol=${encodeURIComponent(symbol)}&outputsize=compact&apikey=${apiKey}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Network error (${res.status})`);
  const json = await res.json();

  if (json["Error Message"]) throw new Error("Invalid stock symbol.");
  if (json["Note"] || json["Information"]) throw new Error(json["Note"] || json["Information"]);

  const series = json["Time Series (Daily)"];
  if (!series) throw new Error("No data returned. Check the symbol or API key.");

  const history: StockPoint[] = Object.entries(series)
    .map(([date, v]: [string, any]) => ({ date, price: parseFloat(v["4. close"]) }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-60);

  const forecast = forecastNext7(history);
  return {
    symbol: symbol.toUpperCase(),
    history,
    forecast,
    current: history[history.length - 1].price,
    predicted: forecast[forecast.length - 1].price,
  };
}

// Lightweight linear regression on last 20 days for the in-browser preview.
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
