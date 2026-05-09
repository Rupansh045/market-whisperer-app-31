import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export interface NewsArticle {
  title: string;
  url: string;
  source: string;
  summary: string;
  time: string;
  sentiment: "Bullish" | "Somewhat-Bullish" | "Neutral" | "Somewhat-Bearish" | "Bearish";
  score: number;
}

export interface NewsResult {
  symbol: string;
  overall: { label: string; score: number };
  articles: NewsArticle[];
}

export type NewsResponse = { ok: true; data: NewsResult } | { ok: false; error: string };

const schema = z.object({
  symbol: z.string().trim().min(1).max(20).regex(/^[A-Za-z0-9.:\-]+$/),
  assetType: z.enum(["stock", "crypto"]).optional().default("stock"),
});

function labelFromScore(score: number): string {
  if (score <= -0.35) return "Bearish";
  if (score <= -0.15) return "Somewhat-Bearish";
  if (score < 0.15) return "Neutral";
  if (score < 0.35) return "Somewhat-Bullish";
  return "Bullish";
}

export const getNewsSentiment = createServerFn({ method: "POST" })
  .inputValidator((input) => schema.parse(input))
  .handler(async ({ data }): Promise<NewsResponse> => {
    const apiKey = process.env.ALPHA_VANTAGE_API_KEY;
    if (!apiKey) return { ok: false, error: "Server is missing ALPHA_VANTAGE_API_KEY." };

    const isCrypto = data.assetType === "crypto";
    const raw = data.symbol.replace(/^CRYPTO:/i, "");
    const ticker = isCrypto ? `CRYPTO:${raw.toUpperCase()}` : raw.toUpperCase();
    const url = `https://www.alphavantage.co/query?function=NEWS_SENTIMENT&tickers=${encodeURIComponent(
      ticker
    )}&limit=10&apikey=${apiKey}`;

    let json: Record<string, unknown>;
    try {
      const res = await fetch(url);
      if (!res.ok) return { ok: false, error: `News upstream error (${res.status}).` };
      json = (await res.json()) as Record<string, unknown>;
    } catch {
      return { ok: false, error: "Could not reach news provider." };
    }

    const note = (json["Note"] || json["Information"]) as string | undefined;
    if (note && !json["feed"]) return { ok: false, error: note };

    const feed = (json["feed"] as Array<Record<string, unknown>>) || [];
    if (feed.length === 0) return { ok: false, error: "No recent news for this symbol." };

    const articles: NewsArticle[] = feed.slice(0, 8).map((item) => {
      const tickerSent = (item["ticker_sentiment"] as Array<Record<string, string>> | undefined)?.find(
        (t) => t.ticker?.toUpperCase() === ticker
      );
      const score = parseFloat(
        (tickerSent?.ticker_sentiment_score as string) ||
          (item["overall_sentiment_score"] as string) ||
          "0"
      );
      return {
        title: String(item["title"] ?? ""),
        url: String(item["url"] ?? "#"),
        source: String(item["source"] ?? ""),
        summary: String(item["summary"] ?? ""),
        time: String(item["time_published"] ?? ""),
        sentiment: labelFromScore(score) as NewsArticle["sentiment"],
        score,
      };
    });

    const avg =
      articles.reduce((a, b) => a + b.score, 0) / Math.max(articles.length, 1);
    return {
      ok: true,
      data: {
        symbol: ticker,
        overall: { label: labelFromScore(avg), score: +avg.toFixed(3) },
        articles,
      },
    };
  });