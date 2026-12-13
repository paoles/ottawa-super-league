"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Filter } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PAR, MIN_GAMES_FOR_RANK } from "@/lib/constants";
import type { ScoreTrendPoint } from "@/types";

export interface ChartPlayer {
  slug: string;
  name: string;
  /** Rounds in the whole season, for the filter list and the "regulars" shortcut. */
  rounds: number;
  color: string;
}

interface ScoreTrendsChartProps {
  data: ScoreTrendPoint[];
  players: ChartPlayer[];
  /** Appended to `/players/{slug}` in profile links, e.g. `?year=2024`. */
  playerHrefSuffix?: string;
}

const LEAGUE_COLOR = "#186732";
const LEAGUE_KEY = "__league";
const TREND_KEY = "__trend";

type Row = Record<string, string | number>;

function formatDay(v: string, long = false) {
  const d = new Date(v + "T00:00:00");
  return long
    ? d.toLocaleDateString("en-US", { month: "short", day: "numeric" })
    : `${d.getMonth() + 1}/${d.getDate()}`;
}

export function ScoreTrendsChart({ data, players, playerHrefSuffix = "" }: ScoreTrendsChartProps) {
  const [isMobile, setIsMobile] = useState(false);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [hover, setHover] = useState<string | null>(null);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 640);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // One row per round day: each player's average that day, the league average and its trend.
  const { rows, present, domain } = useMemo(() => {
    const dates = [...new Set(data.map((d) => d.date))].sort();
    const rows: Row[] = dates.map((date) => {
      const row: Row = { date };
      const byPlayer = new Map<string, number[]>();
      for (const d of data) {
        if (d.date !== date) continue;
        byPlayer.set(d.slug, [...(byPlayer.get(d.slug) ?? []), d.score]);
      }
      const dayAvgs: number[] = [];
      for (const [slug, scores] of byPlayer) {
        const avg = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
        row[slug] = avg;
        dayAvgs.push(avg);
      }
      row[LEAGUE_KEY] = Math.round((dayAvgs.reduce((a, b) => a + b, 0) / dayAvgs.length) * 10) / 10;
      return row;
    });

    // Least-squares trend through the league average.
    const n = rows.length;
    if (n >= 2) {
      const ys = rows.map((r) => r[LEAGUE_KEY] as number);
      const mx = (n - 1) / 2;
      const my = ys.reduce((a, b) => a + b, 0) / n;
      let sxy = 0;
      let sxx = 0;
      ys.forEach((y, i) => {
        sxy += (i - mx) * (y - my);
        sxx += (i - mx) ** 2;
      });
      const slope = sxy / sxx;
      rows.forEach((r, i) => {
        r[TREND_KEY] = Math.round((my + slope * (i - mx)) * 10) / 10;
      });
    }

    const inData = new Set(data.map((d) => d.slug));
    const scores = data.map((d) => d.score);
    const lo = Math.min(PAR, ...scores);
    const hi = Math.max(...scores);
    return {
      rows,
      present: players.filter((p) => inData.has(p.slug)),
      domain: [Math.floor((lo - 1) / 5) * 5, Math.ceil((hi + 1) / 5) * 5] as [number, number],
    };
  }, [data, players]);

  const visible = present.filter((p) => !hidden.has(p.slug));
  const focus = hover ? new Set([hover]) : selected;
  const isFocused = (slug: string) => focus.has(slug);

  function toggleSelected(slug: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  }

  function showOnly(keep: (p: ChartPlayer) => boolean) {
    setHidden(new Set(present.filter((p) => !keep(p)).map((p) => p.slug)));
    setSelected((prev) => new Set([...prev].filter((s) => present.some((p) => p.slug === s && keep(p)))));
  }

  function toggleHidden(slug: string) {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
    setSelected((prev) => {
      const next = new Set(prev);
      next.delete(slug);
      return next;
    });
  }

  // Faded players first, focused ones on top of them, league average on top of all.
  const drawOrder = [...visible.filter((p) => !isFocused(p.slug)), ...visible.filter((p) => isFocused(p.slug))];
  const fadedOpacity = focus.size > 0 ? 0.12 : isMobile ? 0.4 : 0.3;

  const tickInterval = Math.max(0, Math.ceil(rows.length / (isMobile ? 5 : 10)) - 1);
  const selectedPlayers = present.filter((p) => selected.has(p.slug));

  return (
    <div className="flex flex-col gap-3">
      {/* Key + player filter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium">
          <span className="flex items-center gap-1.5">
            <span className="h-1 w-5 rounded-full" style={{ backgroundColor: LEAGUE_COLOR }} />
            League avg
          </span>
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="w-5 border-t-2 border-dashed" style={{ borderColor: `${LEAGUE_COLOR}80` }} />
            Trend
          </span>
        </div>
        <Popover>
          <PopoverTrigger asChild>
            <button className="flex min-h-9 items-center gap-2 rounded-full border px-3.5 text-[13px] font-medium hover:bg-muted">
              <Filter className="h-4 w-4" aria-hidden="true" />
              Players
              <span className="rounded-full bg-foreground px-1.5 py-px text-[11px] font-bold text-background">
                {visible.length}/{present.length}
              </span>
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-64 p-3">
            <div className="mb-2 flex gap-1.5">
              {[
                { label: "All", keep: () => true },
                { label: `${MIN_GAMES_FOR_RANK}+ rounds`, keep: (p: ChartPlayer) => p.rounds >= MIN_GAMES_FOR_RANK },
                { label: "None", keep: () => false },
              ].map((s) => (
                <button
                  key={s.label}
                  onClick={() => showOnly(s.keep)}
                  className="min-h-8 flex-1 rounded-md border bg-muted/40 text-xs font-medium hover:bg-muted"
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="flex max-h-72 flex-col overflow-y-auto">
              {present.map((p) => (
                <label key={p.slug} className="flex min-h-9 cursor-pointer items-center gap-2.5 rounded px-1 text-[13px] hover:bg-muted/60">
                  <input
                    type="checkbox"
                    checked={!hidden.has(p.slug)}
                    onChange={() => toggleHidden(p.slug)}
                    className="h-4 w-4 accent-foreground"
                  />
                  <span className="h-1 w-3.5 rounded-full" style={{ backgroundColor: p.color }} />
                  <span className="flex-1">{p.name}</span>
                  <span className="text-xs text-muted-foreground">{p.rounds}</span>
                </label>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      </div>

      <div className="h-[280px] w-full sm:h-[360px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ left: -8, right: 12, bottom: -8, top: 6 }}>
            <XAxis
              dataKey="date"
              tick={{ fontSize: isMobile ? 11 : 13 }}
              interval={tickInterval}
              tickFormatter={(v) => formatDay(v)}
            />
            <YAxis
              domain={domain}
              ticks={Array.from({ length: (domain[1] - domain[0]) / 5 + 1 }, (_, i) => domain[0] + i * 5)}
              tick={{ fontSize: isMobile ? 11 : 13 }}
              width={30}
            />
            <Tooltip
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              content={({ active, payload }: any) => {
                const row: Row | undefined = payload?.[0]?.payload;
                if (!active || !row) return null;
                const played = visible
                  .filter((p) => row[p.slug] !== undefined)
                  .sort((a, b) => (row[a.slug] as number) - (row[b.slug] as number));
                return (
                  <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
                    <p className="mb-1 font-medium">{formatDay(row.date as string, true)}</p>
                    <p className="flex justify-between gap-4 font-semibold" style={{ color: LEAGUE_COLOR }}>
                      <span>League avg</span>
                      <span>{row[LEAGUE_KEY]}</span>
                    </p>
                    {played.map((p) => (
                      <p
                        key={p.slug}
                        className={`flex items-center justify-between gap-4 ${isFocused(p.slug) ? "font-semibold" : "text-muted-foreground"}`}
                      >
                        <span className="flex items-center gap-1.5">
                          <span className="h-1 w-3 rounded-full" style={{ backgroundColor: p.color }} />
                          {p.name}
                        </span>
                        <span>{row[p.slug]}</span>
                      </p>
                    ))}
                  </div>
                );
              }}
            />
            {domain[0] <= PAR && (
              <ReferenceLine
                y={PAR}
                stroke="#aaa"
                strokeDasharray="3 3"
                label={{ value: "Par", fontSize: 11, fill: "#888", position: "insideTopRight" }}
              />
            )}

            {drawOrder.map((p) => {
              const on = isFocused(p.slug);
              const opacity = on ? 1 : fadedOpacity;
              return (
                <Line
                  key={p.slug}
                  type="monotone"
                  dataKey={p.slug}
                  name={p.name}
                  stroke={p.color}
                  strokeOpacity={opacity}
                  strokeWidth={on ? 2.75 : 1.5}
                  dot={{ r: on ? 3 : 2, fill: p.color, fillOpacity: opacity, strokeWidth: 0 }}
                  activeDot={false}
                  connectNulls
                  isAnimationActive={false}
                  legendType="none"
                  tooltipType="none"
                />
              );
            })}
            {/* Wide invisible copies of each player line, so a line is easy to tap or click. */}
            {visible.map((p) => (
              <Line
                key={`hit-${p.slug}`}
                type="monotone"
                dataKey={p.slug}
                stroke="transparent"
                strokeWidth={14}
                dot={false}
                activeDot={false}
                connectNulls
                isAnimationActive={false}
                legendType="none"
                tooltipType="none"
                style={{ cursor: "pointer" }}
                onClick={() => toggleSelected(p.slug)}
                onMouseEnter={() => setHover(p.slug)}
                onMouseLeave={() => setHover(null)}
              />
            ))}

            {rows.length >= 2 && (
              <Line
                type="linear"
                dataKey={TREND_KEY}
                stroke={LEAGUE_COLOR}
                strokeOpacity={0.5}
                strokeWidth={1.5}
                strokeDasharray="6 3"
                dot={false}
                activeDot={false}
                isAnimationActive={false}
                legendType="none"
                tooltipType="none"
              />
            )}
            <Line
              type="monotone"
              dataKey={LEAGUE_KEY}
              name="League avg"
              stroke={LEAGUE_COLOR}
              strokeWidth={isMobile ? 3 : 3.5}
              dot={{ r: isMobile ? 3 : 3.5, fill: LEAGUE_COLOR, strokeWidth: 0 }}
              activeDot={{ r: 5 }}
              connectNulls
              isAnimationActive={false}
              legendType="none"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Player key: tap a name (or a line) to highlight it */}
      <div className="flex flex-wrap gap-1.5">
        {visible.map((p) => {
          const on = selected.has(p.slug);
          return (
            <button
              key={p.slug}
              aria-pressed={on}
              onClick={() => toggleSelected(p.slug)}
              onMouseEnter={() => setHover(p.slug)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(p.slug)}
              onBlur={() => setHover(null)}
              className={`flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs transition-colors ${
                on ? "font-semibold text-foreground" : "border-transparent text-muted-foreground hover:bg-muted"
              }`}
              style={on ? { borderColor: p.color, backgroundColor: `${p.color}14` } : undefined}
            >
              <span className="h-1 w-3.5 rounded-full" style={{ backgroundColor: p.color }} />
              {p.name}
            </button>
          );
        })}
        {visible.length === 0 && (
          <p className="text-xs text-muted-foreground">No players shown. Use Players to pick some.</p>
        )}
      </div>

      {selectedPlayers.length > 0 ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t pt-2.5 text-xs">
          <span className="text-muted-foreground">View profile:</span>
          {selectedPlayers.map((p) => (
            <Link
              key={p.slug}
              href={`/players/${p.slug}${playerHrefSuffix}`}
              className="font-medium text-primary hover:underline"
            >
              {p.name} &rarr;
            </Link>
          ))}
          <button onClick={() => setSelected(new Set())} className="ml-auto text-muted-foreground hover:text-foreground hover:underline">
            Clear
          </button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Tap a name or a line to highlight a player.</p>
      )}
    </div>
  );
}
