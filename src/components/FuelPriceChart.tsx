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
            stroke="#dce0da"
          />
          <XAxis
            dataKey="date"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "#5d646c" }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "#5d646c" }}
            tickFormatter={(v) => `$ ${v}`}
          />
          <Tooltip
            formatter={(value) => [`$ ${value} / L`, "Precio"]}
            contentStyle={{
              borderRadius: "8px",
              backgroundColor: "#ffffff",
              border: "1px solid #dce0da",
              color: "#16181a",
              fontSize: "12px",
            }}
            labelStyle={{ color: "#5d646c" }}
            itemStyle={{ color: "#144937", fontWeight: 600 }}
          />
          <Line
            type="monotone"
            dataKey="precio"
            stroke="#16513e"
            strokeWidth={2.25}
            dot={{
              r: 3.5,
              fill: "#ffffff",
              stroke: "#16513e",
              strokeWidth: 2,
            }}
            activeDot={{ r: 5.5, fill: "#16513e" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
