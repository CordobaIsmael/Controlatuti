"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export function FuelPriceChart({
  data,
}: {
  data: { date: string; precio: number }[];
}) {
  return (
    <div className="h-52 flex-1">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="var(--border-hairline)"
          />
          <XAxis
            dataKey="date"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "var(--ink-muted)" }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "var(--ink-muted)" }}
            tickFormatter={(v) => `$ ${v}`}
          />
          <Tooltip
            formatter={(value) => [`$ ${value} / L`, "Precio"]}
            contentStyle={{
              borderRadius: "8px",
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-hairline)",
              color: "var(--ink)",
              fontSize: "12px",
            }}
            labelStyle={{ color: "var(--ink-muted)" }}
            itemStyle={{ color: "var(--accent-text)", fontWeight: 600 }}
          />
          <Line
            type="monotone"
            dataKey="precio"
            stroke="var(--accent)"
            strokeWidth={2.25}
            dot={{
              r: 3.5,
              fill: "var(--bg-surface)",
              stroke: "var(--accent)",
              strokeWidth: 2,
            }}
            activeDot={{ r: 5.5, fill: "var(--accent)" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
