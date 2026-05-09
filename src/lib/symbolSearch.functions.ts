import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export interface SymbolMatch {
  symbol: string;
  name: string;
  region: string;
  type: string;
  currency: string;
  matchScore: number;
}

export type SymbolSearchResponse =
  | { ok: true; matches: SymbolMatch[] }
  | { ok: false; error: string };

const schema = z.object({
  keywords: z.string().trim().min(1).max(64),
});

export const searchSymbols = createServerFn({ method: "POST" })
  .inputValidator((input) => schema.parse(input))
  .handler(async ({ data }): Promise<SymbolSearchResponse> => {
    const apiKey = process.env.ALPHA_VANTAGE_API_KEY;
    if (!apiKey) return { ok: false, error: "Server missing ALPHA_VANTAGE_API_KEY." };

    const url = `https://www.alphavantage.co/query?function=SYMBOL_SEARCH&keywords=${encodeURIComponent(
      data.keywords
    )}&apikey=${apiKey}`;

    let json: Record<string, unknown>;
    try {
      const res = await fetch(url);
      if (!res.ok) return { ok: false, error: `Upstream error (${res.status}).` };
      json = (await res.json()) as Record<string, unknown>;
    } catch {
      return { ok: false, error: "Could not reach Alpha Vantage." };
    }

    const note = (json["Note"] || json["Information"]) as string | undefined;
    if (note && !json["bestMatches"]) return { ok: false, error: note };

    const raw = (json["bestMatches"] as Array<Record<string, string>>) || [];
    const matches: SymbolMatch[] = raw.map((m) => ({
      symbol: m["1. symbol"] ?? "",
      name: m["2. name"] ?? "",
      type: m["3. type"] ?? "",
      region: m["4. region"] ?? "",
      currency: m["8. currency"] ?? "",
      matchScore: parseFloat(m["9. matchScore"] ?? "0"),
    }));

    return { ok: true, matches };
  });