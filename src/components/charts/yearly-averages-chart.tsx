"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { YearlyAverage } from "@/lib/stats";

interface YearlyAveragesChartProps {
  data: YearlyAverage[];
  /** Highlighted season; null highlights every season (a career view). */
  selectedYear: number | null;
  color?: string;
}

const DEFAULT_COLOR = "#186732";

// Scores: going down is an improvement.
function formatChange(change: number): string {
  const r = Math.round(change * 10) / 10;
  if (r === 0) return "±0.0";
  return r < 0 ? `▼${Math.abs(r).toFixed(1)}` : `▲${r.toFixed(1)}`;
}

function changeColor(change: number): string {
  const r = Math.round(change * 10) / 10;
  if (r < 0) return "#15803d"; // green-700
  if (r > 0) return "#dc2626"; // red-600
  return "#6b7280";
}

export function YearlyAveragesChart({
  data,
  selectedYear,
  color = DEFAULT_COLOR,
}: YearlyAveragesChartProps) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 640);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // Change from the closest earlier season that has rounds (lower = better).
  const chartData = data.map((d, i) => {
    const prev = data.slice(0, i).findLast((p) => p.average !== null);
    const change = d.average !== null && prev?.average != null ? d.average - prev.average : null;
    const prevYear = change !== null ? prev!.year : null;
    return {
      year: String(d.year),
      yearNum: d.year,
      average: d.average,
      hasData: d.average !== null,
      displayAverage: d.average,
      rounds: d.rounds,
      change,
      prevYear,
    };
  });

  const labelSize = isMobile ? 11 : 13;
  const changeSize = isMobile ? 10 : 11;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const renderLabel = (props: any) => {
    const { x, y, width, index } = props;
    const p = chartData[index];
    if (!p || p.displayAverage == null) return null;
    const cx = Number(x) + Number(width) / 2;
    const top = Number(y);
    return (
      <g>
        {p.change !== null && (
          <text
            x={cx}
            y={top - labelSize - 8}
            textAnchor="middle"
            fontSize={changeSize}
            fontWeight={600}
            fill={changeColor(p.change)}
          >
            {formatChange(p.change)}
          </text>
        )}
        <text
          x={cx}
          y={top - 5}
          textAnchor="middle"
          fontSize={labelSize}
          fontWeight={600}
          fill="#374151"
        >
          {p.displayAverage.toFixed(1)}
        </text>
      </g>
    );
  };

  const presentAverages = data
    .map((d) => d.average)
    .filter((v): v is number => v !== null);
  const dataMin = presentAverages.length > 0 ? Math.min(...presentAverages) : 36;
  const dataMax = presentAverages.length > 0 ? Math.max(...presentAverages) : 60;
  const yMin = Math.floor(dataMin - 4);
  const yMax = Math.ceil(dataMax + 2);

  const mutedFill = color + "59";

  return (
    <div className="h-[220px] w-full sm:h-[280px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ left: -8, right: 16, top: 40, bottom: -8 }}
        >
          <XAxis
            dataKey="year"
            tick={{ fontSize: isMobile ? 12 : 14, fontWeight: 500 }}
            axisLine={{ stroke: "#e5e7eb" }}
            tickLine={false}
          />
          <YAxis
            domain={[yMin, yMax]}
            tick={{ fontSize: isMobile ? 11 : 13 }}
            width={30}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "rgba(24, 103, 50, 0.06)" }}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            formatter={((_value: unknown, _name: unknown, item: any) => {
              const p = item?.payload as typeof chartData[number] | undefined;
              if (!p || !p.hasData) return ["No rounds played", "Avg"];
              const vs = p.change !== null ? ` · ${formatChange(p.change)} vs ${p.prevYear}` : "";
              return [`${p.displayAverage!.toFixed(1)} · ${p.rounds} rounds${vs}`, "Avg"];
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
            }) as any}
          />
          <Bar dataKey="average" radius={[6, 6, 0, 0]} isAnimationActive={false}>
            {chartData.map((entry) => (
              <Cell
                key={entry.year}
                fill={selectedYear === null || entry.yearNum === selectedYear ? color : mutedFill}
              />
            ))}
            <LabelList dataKey="displayAverage" content={renderLabel} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
