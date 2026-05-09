import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from "recharts";
import type { StockPoint } from "@/lib/stock.functions";

interface Props {
  history: StockPoint[];
  forecast: StockPoint[];
}

export function PriceChart({ history, forecast }: Props) {
  const data = [
    ...history.map((p) => ({ date: p.date, actual: p.price, predicted: null as number | null })),
    ...forecast.map((p) => ({ date: p.date, actual: null as number | null, predicted: p.price })),
  ];
  // Bridge actual -> predicted
  if (history.length && forecast.length) {
    const idx = history.length - 1;
    data[idx].predicted = history[idx].price;
  }

  return (
    <div className="h-[360px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 16, left: -8, bottom: 0 }}>
          <defs>
            <linearGradient id="actualFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="oklch(0.78 0.18 155)" stopOpacity={0.5} />
              <stop offset="100%" stopColor="oklch(0.78 0.18 155)" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="predFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="oklch(0.7 0.18 25)" stopOpacity={0.5} />
              <stop offset="100%" stopColor="oklch(0.7 0.18 25)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.3 0.035 262)" />
          <XAxis dataKey="date" tick={{ fill: "oklch(0.7 0.025 256)", fontSize: 11 }} minTickGap={32} />
          <YAxis tick={{ fill: "oklch(0.7 0.025 256)", fontSize: 11 }} domain={["auto", "auto"]} />
          <Tooltip
            contentStyle={{
              background: "oklch(0.21 0.035 262)",
              border: "1px solid oklch(0.3 0.035 262)",
              borderRadius: 8,
              color: "oklch(0.97 0.01 250)",
            }}
            labelStyle={{ color: "oklch(0.7 0.025 256)" }}
          />
          {history.length > 0 && (
            <ReferenceLine x={history[history.length - 1].date} stroke="oklch(0.7 0.025 256)" strokeDasharray="4 4" />
          )}
          <Area
            type="monotone"
            dataKey="actual"
            stroke="oklch(0.78 0.18 155)"
            strokeWidth={2.5}
            fill="url(#actualFill)"
            connectNulls={false}
            name="Actual"
          />
          <Area
            type="monotone"
            dataKey="predicted"
            stroke="oklch(0.7 0.18 25)"
            strokeWidth={2.5}
            strokeDasharray="6 4"
            fill="url(#predFill)"
            connectNulls
            name="Predicted"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
