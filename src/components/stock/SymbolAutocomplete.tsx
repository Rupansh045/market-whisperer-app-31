import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { searchSymbols, type SymbolMatch } from "@/lib/symbolSearch.functions";

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSelect: (symbol: string, match: SymbolMatch) => void;
  placeholder?: string;
  /** Prefer this region's matches (e.g. "India/Bombay"). */
  preferRegion?: string;
  /** Prefer symbols ending with this suffix (e.g. ".NS" / ".BSE"). */
  preferSuffix?: string;
}

// In-memory cache shared across mounts (per browser session)
const cache = new Map<string, SymbolMatch[]>();

function rank(matches: SymbolMatch[], preferRegion?: string, preferSuffix?: string): SymbolMatch[] {
  return [...matches].sort((a, b) => {
    const score = (m: SymbolMatch) => {
      let s = m.matchScore;
      if (preferRegion && m.region === preferRegion) s += 0.5;
      if (preferSuffix && m.symbol.toUpperCase().endsWith(preferSuffix.toUpperCase())) s += 0.4;
      return s;
    };
    return score(b) - score(a);
  });
}

export function SymbolAutocomplete({
  value,
  onChange,
  onSelect,
  placeholder = "Search company name or ticker (e.g. Apple, Reliance, TSLA)",
  preferRegion,
  preferSuffix,
}: Props) {
  const fetchSymbols = useServerFn(searchSymbols);
  const [matches, setMatches] = useState<SymbolMatch[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  // Debounced search (300ms)
  useEffect(() => {
    const q = value.trim();
    if (q.length < 2) {
      setMatches([]);
      setError(null);
      setLoading(false);
      return;
    }
    const key = q.toLowerCase();
    if (cache.has(key)) {
      setMatches(rank(cache.get(key)!, preferRegion, preferSuffix));
      setError(cache.get(key)!.length === 0 ? "No stock found." : null);
      return;
    }

    setLoading(true);
    setError(null);
    const handle = setTimeout(async () => {
      try {
        const r = await fetchSymbols({ data: { keywords: q } });
        if (!r.ok) {
          setError(r.error);
          setMatches([]);
        } else {
          cache.set(key, r.matches);
          const ranked = rank(r.matches, preferRegion, preferSuffix);
          setMatches(ranked);
          setError(ranked.length === 0 ? "No stock found." : null);
          setHighlight(0);
        }
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(handle);
  }, [value, fetchSymbols, preferRegion, preferSuffix]);

  // Close on outside click
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  function pick(m: SymbolMatch) {
    onChange(m.symbol);
    onSelect(m.symbol, m);
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || matches.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setHighlight((h) => Math.min(h + 1, matches.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHighlight((h) => Math.max(h - 1, 0)); }
    else if (e.key === "Enter" && matches[highlight]) { e.preventDefault(); pick(matches[highlight]); }
    else if (e.key === "Escape") setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={value}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        maxLength={64}
        className="pl-9 pr-9 h-11 bg-background/40"
        autoComplete="off"
      />
      {loading && (
        <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />
      )}

      {open && (matches.length > 0 || error) && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-72 overflow-auto rounded-md border border-border/60 bg-popover shadow-lg">
          {error && matches.length === 0 && (
            <div className="px-3 py-2 text-sm text-muted-foreground">{error}</div>
          )}
          {matches.map((m, i) => (
            <button
              type="button"
              key={`${m.symbol}-${i}`}
              onMouseEnter={() => setHighlight(i)}
              onClick={() => pick(m)}
              className={`flex w-full items-start justify-between gap-3 px-3 py-2 text-left text-sm transition ${
                i === highlight ? "bg-accent text-accent-foreground" : "hover:bg-accent/50"
              }`}
            >
              <div className="min-w-0">
                <div className="truncate font-medium">{m.name || m.symbol}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {m.region}{m.type ? ` • ${m.type}` : ""}{m.currency ? ` • ${m.currency}` : ""}
                </div>
              </div>
              <span className="shrink-0 rounded bg-primary/10 px-2 py-0.5 font-mono text-xs text-primary">
                {m.symbol}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}