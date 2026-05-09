import { ResponsiveContainer, ComposedChart, XAxis, YAxis, Tooltip, CartesianGrid, Bar, Cell } from "recharts";
import type { OHLCPoint } from "@/lib/stock.functions";

export function CandlestickChart({ ohlc }: { ohlc: OHLCPoint[] }) {
  // Render candles as bars: y = [low, high] wick, body shown via colored bar from open->close
  const data = ohlc.map((p) => ({
    date: p.date,
    range: [p.low, p.high] as [number, number],
    body: [Math.min(p.open, p.close), Math.max(p.open, p.close)] as [number, number],
    up: p.close >= p.open,
  }));

  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 16, left: -8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.3 0.035 262)" />
          <XAxis dataKey="date" tick={{ fill: "oklch(0.7 0.025 256)", fontSize: 11 }} minTickGap={32} />
          <YAxis tick={{ fill: "oklch(0.7 0.025 256)", fontSize: 11 }} domain={["auto", "auto"]} />
          <Tooltip
            contentStyle={{ background: "oklch(0.21 0.035 262)", border: "1px solid oklch(0.3 0.035 262)", borderRadius: 8 }}
            labelStyle={{ color: "oklch(0.7 0.025 256)" }}
            formatter={(_v, _n, p) => {
              const o = ohlc.find((x) => x.date === p.payload.date);
              if (!o) return null;
              return [`O ${o.open} H ${o.high} L ${o.low} C ${o.close}`, "OHLC"];
            }}
          />
          <Bar dataKey="range" barSize={2} fill="oklch(0.7 0.025 256)" />
          <Bar dataKey="body" barSize={6}>
            {data.map((d, i) => (
              <Cell key={i} fill={d.up ? "oklch(0.78 0.18 155)" : "oklch(0.65 0.25 27)"} />
            ))}
          </Bar>
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}