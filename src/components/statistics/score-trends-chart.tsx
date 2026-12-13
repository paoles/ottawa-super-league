"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { Eye, EyeOff, Filter, Maximize2, MessageSquare, MessageSquareOff, X } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, LabelList } from "recharts";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogClose } from "@/components/ui/dialog";
import { PAR, MIN_GAMES_FOR_RANK } from "@/lib/constants";
import { shortName } from "@/lib/league-records";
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
  /** Heading of the full-screen view, e.g. "Season History — West". */
  title: string;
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

/** Least-squares line through (x, y) points; null with fewer than two distinct x values. */
function fitLine(points: [number, number][]) {
  const n = points.length;
  if (n < 2) return null;
  const mx = points.reduce((a, [x]) => a + x, 0) / n;
  const my = points.reduce((a, [, y]) => a + y, 0) / n;
  let sxy = 0;
  let sxx = 0;
  for (const [x, y] of points) {
    sxy += (x - mx) * (y - my);
    sxx += (x - mx) ** 2;
  }
  if (sxx === 0) return null;
  const slope = sxy / sxx;
  return (x: number) => my + slope * (x - mx);
}

const trendKey = (slug: string) => `${slug}__trend`;

/** One row per round day: each player's average that day, the league average and its trend. */
function buildRows(data: ScoreTrendPoint[]) {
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
  const fit = fitLine(rows.map((r, i) => [i, r[LEAGUE_KEY] as number]));
  if (fit) rows.forEach((r, i) => (r[TREND_KEY] = Math.round(fit(i) * 10) / 10));

  const scores = data.map((d) => d.score);
  const lo = Math.min(PAR, ...scores);
  const hi = Math.max(...scores);
  const domain: [number, number] = [Math.floor((lo - 1) / 5) * 5, Math.ceil((hi + 1) / 5) * 5];
  return { rows, domain };
}

interface PlotProps {
  rows: Row[];
  domain: [number, number];
  visible: ChartPlayer[];
  focus: Set<string>;
  /** Players whose scores are written on their points (full screen only). */
  labelled: Set<string>;
  labelLeague: boolean;
  isMobile: boolean;
  fullScreen: boolean;
  /** The pop-up score table on hover / tap. */
  showTooltip: boolean;
  onSelect: (slug: string) => void;
  onHover: (slug: string | null) => void;
}

function Plot({ rows, domain, visible, focus, labelled, labelLeague, isMobile, fullScreen, showTooltip, onSelect, onHover }: PlotProps) {
  const isFocused = (slug: string) => focus.has(slug);
  // Faded players first, focused ones on top of them. The league average is on top of all until a player is focused.
  const drawOrder = [...visible.filter((p) => !isFocused(p.slug)), ...visible.filter((p) => isFocused(p.slug))];
  const fadedOpacity = focus.size > 0 ? 0.12 : isMobile ? 0.4 : 0.3;
  const leagueFocused = focus.has(LEAGUE_KEY);
  const trendPlayers = visible.filter((p) => isFocused(p.slug));
  const chartRows = trendPlayers.length === 0 ? rows : rows.map((r) => ({ ...r }));
  for (const p of trendPlayers) {
    const played = rows.flatMap((r, i): [number, number][] => (r[p.slug] === undefined ? [] : [[i, r[p.slug] as number]]));
    const fit = fitLine(played);
    if (!fit) continue;
    for (let i = played[0][0]; i <= played[played.length - 1][0]; i++) {
      chartRows[i][trendKey(p.slug)] = Math.round(fit(i) * 10) / 10;
    }
  }
  const ticksWanted = fullScreen ? (isMobile ? 7 : 24) : isMobile ? 5 : 10;
  const tickInterval = Math.max(0, Math.ceil(rows.length / ticksWanted) - 1);
  const fontSize = isMobile ? 11 : 13;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const showValue = (v: any) => (v === null || v === undefined ? "" : v);
  // Once only players are highlighted the league average steps back: faded, thinner and drawn under them.
  const leagueBehind = focus.size > 0 && !leagueFocused;
  const leagueOpacity = leagueBehind ? 0.35 : 1;
  const leagueLine = (
    <Line
      type="monotone"
      dataKey={LEAGUE_KEY}
      name="League avg"
      stroke={LEAGUE_COLOR}
      strokeOpacity={leagueOpacity}
      strokeWidth={leagueBehind ? 2 : isMobile ? 3 : 3.5}
      dot={leagueBehind ? false : { r: isMobile ? 3 : 3.5, fill: LEAGUE_COLOR, strokeWidth: 0 }}
      activeDot={leagueBehind ? false : { r: 5 }}
      connectNulls
      isAnimationActive={false}
      legendType="none"
    >
      {labelLeague && (
        <LabelList dataKey={LEAGUE_KEY} position="top" offset={10} fontSize={12} fontWeight={700} fill={LEAGUE_COLOR} formatter={showValue} />
      )}
    </Line>
  );

  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={chartRows} margin={{ left: -8, right: 12, bottom: -8, top: fullScreen ? 20 : 6 }}>
        <XAxis dataKey="date" tick={{ fontSize }} interval={tickInterval} tickFormatter={(v) => formatDay(v)} />
        <YAxis
          domain={domain}
          ticks={Array.from({ length: (domain[1] - domain[0]) / 5 + 1 }, (_, i) => domain[0] + i * 5)}
          tick={{ fontSize }}
          width={30}
        />
        {showTooltip && (
        <Tooltip
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          content={({ active, payload }: any) => {
            const row: Row | undefined = payload?.[0]?.payload;
            if (!active || !row) return null;
            const played = visible
              .filter((p) => row[p.slug] !== undefined)
              .sort((a, b) => (row[a.slug] as number) - (row[b.slug] as number));
            return (
              <div className="rounded-xl bg-popover px-3 py-2 text-xs shadow-card">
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
        )}
        {domain[0] <= PAR && (
          <ReferenceLine
            y={PAR}
            stroke="#aaa"
            strokeDasharray="3 3"
            label={{ value: "Par", fontSize: 11, fill: "#888", position: "insideTopRight" }}
          />
        )}

        {leagueBehind && leagueLine}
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
              dot={{ r: on ? 3.5 : 2, fill: p.color, fillOpacity: opacity, strokeWidth: 0 }}
              activeDot={false}
              connectNulls
              isAnimationActive={false}
              legendType="none"
              tooltipType="none"
            >
              {labelled.has(p.slug) && (
                <LabelList dataKey={p.slug} position="top" offset={8} fontSize={12} fontWeight={700} fill={p.color} formatter={showValue} />
              )}
            </Line>
          );
        })}
        {/* Dashed trend for each highlighted player, in their colour. */}
        {trendPlayers.map((p) => (
          <Line
            key={`trend-${p.slug}`}
            type="linear"
            dataKey={trendKey(p.slug)}
            stroke={p.color}
            strokeOpacity={0.7}
            strokeWidth={1.75}
            strokeDasharray="6 3"
            dot={false}
            activeDot={false}
            isAnimationActive={false}
            legendType="none"
            tooltipType="none"
          />
        ))}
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
            onClick={() => onSelect(p.slug)}
            onMouseEnter={() => onHover(p.slug)}
            onMouseLeave={() => onHover(null)}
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
        {!leagueBehind && leagueLine}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function ScoreTrendsChart({ data, players, title, playerHrefSuffix = "" }: ScoreTrendsChartProps) {
  const [isMobile, setIsMobile] = useState(false);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [hover, setHover] = useState<string | null>(null);
  const [fullScreen, setFullScreen] = useState(false);
  const [canHover, setCanHover] = useState(false);
  // Shared by the inline chart and full screen.
  const [showKey, setShowKey] = useState(true);
  // On touch screens a tapped point pins the score table over the chart; this turns it off.
  const [showTooltip, setShowTooltip] = useState(true);

  useEffect(() => {
    // On touch screens a tap fires mouseenter with no mouseleave, which would leave one line stuck highlighted.
    setCanHover(window.matchMedia("(hover: hover)").matches);
    const check = () => setIsMobile(window.innerWidth < 640);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const { rows, domain } = useMemo(() => buildRows(data), [data]);
  const present = useMemo(() => {
    const inData = new Set(data.map((d) => d.slug));
    return players.filter((p) => inData.has(p.slug));
  }, [data, players]);

  const visible = present.filter((p) => !hidden.has(p.slug));
  // Legend shows "Nico P."; a player whose short name is shared keeps the full name.
  const legendName = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of players) counts.set(shortName(p.name), (counts.get(shortName(p.name)) ?? 0) + 1);
    return new Map(players.map((p) => [p.slug, counts.get(shortName(p.name))! > 1 ? p.name : shortName(p.name)]));
  }, [players]);
  const hoverIfPointer = (slug: string | null) => {
    if (canHover) setHover(slug);
  };
  const focus = hover ? new Set([hover]) : selected;
  const selectedPlayers = present.filter((p) => selected.has(p.slug));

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
    setSelected((prev) => new Set([...prev].filter((s) => s === LEAGUE_KEY || present.some((p) => p.slug === s && keep(p)))));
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

  const renderToolbar = (inDialog: boolean) => (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <span className="w-5 border-t-2 border-dashed" style={{ borderColor: `${LEAGUE_COLOR}80` }} />
          Trend
        </span>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => setShowKey((v) => !v)}
          aria-pressed={showKey}
          className={`flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-medium shadow-soft hover:bg-muted ${showKey ? "bg-card" : "bg-muted text-muted-foreground"}`}
          title={showKey ? "Hide the key" : "Show the key"}
        >
          {showKey ? <Eye className="h-4 w-4" aria-hidden="true" /> : <EyeOff className="h-4 w-4" aria-hidden="true" />}
          Key
        </button>
        {!canHover && (
          <button
            onClick={() => setShowTooltip((v) => !v)}
            aria-pressed={!showTooltip}
            aria-label={showTooltip ? "Hide score pop-up" : "Show score pop-up"}
            title={showTooltip ? "Hide score pop-up" : "Show score pop-up"}
            className={`flex h-9 w-9 items-center justify-center rounded-full shadow-soft hover:bg-muted ${showTooltip ? "bg-card" : "bg-muted text-muted-foreground"}`}
          >
            {showTooltip ? <MessageSquare className="h-4 w-4" aria-hidden="true" /> : <MessageSquareOff className="h-4 w-4" aria-hidden="true" />}
          </button>
        )}
        <Popover>
          <PopoverTrigger asChild>
            <button className="flex min-h-9 items-center gap-2 rounded-full bg-card px-3.5 text-[13px] font-medium shadow-soft hover:bg-muted">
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
                  className="min-h-8 flex-1 rounded-full bg-muted text-xs font-medium hover:bg-muted"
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
        {inDialog ? (
          <DialogClose asChild>
            <button
              className="flex h-9 w-9 items-center justify-center rounded-full border hover:bg-muted"
              aria-label="Exit full screen"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </DialogClose>
        ) : (
          <button
            onClick={() => setFullScreen(true)}
            className="flex h-9 w-9 items-center justify-center rounded-full border hover:bg-muted"
            aria-label="Full screen"
            title="Full screen"
          >
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );

  const keyChip = (key: string, label: string, color: string, title: string, bold = false) => {
    const on = selected.has(key);
    return (
      <button
        key={key}
        aria-pressed={on}
        onClick={() => toggleSelected(key)}
        onMouseEnter={() => hoverIfPointer(key)}
        onMouseLeave={() => hoverIfPointer(null)}
        onFocus={() => hoverIfPointer(key)}
        onBlur={() => hoverIfPointer(null)}
        className={`flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs transition-colors ${
          on ? "font-semibold text-foreground" : `border-transparent hover:bg-muted ${bold ? "font-medium text-foreground" : "text-muted-foreground"}`
        }`}
        style={on ? { borderColor: color, backgroundColor: `${color}14` } : undefined}
        title={title}
      >
        <span className={`${bold ? "h-1 w-5" : "h-1 w-3.5"} rounded-full`} style={{ backgroundColor: color }} />
        {label}
      </button>
    );
  };

  const playerKey = (
    <div className="flex flex-wrap gap-1.5">
      {keyChip(LEAGUE_KEY, "League avg", LEAGUE_COLOR, "League average", true)}
      {visible.map((p) => keyChip(p.slug, legendName.get(p.slug) ?? p.name, p.color, p.name))}
      {visible.length === 0 && <p className="text-xs text-muted-foreground">No players shown. Use Players to pick some.</p>}
    </div>
  );

  const renderSelectionBar = (inDialog: boolean) =>
    selected.size > 0 ? (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t pt-2.5 text-xs">
        {selectedPlayers.length > 0 && <span className="text-muted-foreground">View profile:</span>}
        {selectedPlayers.map((p) => (
          <Link key={p.slug} href={`/players/${p.slug}${playerHrefSuffix}`} className="font-medium text-primary hover:underline">
            {p.name} &rarr;
          </Link>
        ))}
        <button onClick={() => setSelected(new Set())} className="ml-auto text-muted-foreground hover:text-foreground hover:underline">
          Clear
        </button>
      </div>
    ) : (
      <p className="text-xs text-muted-foreground">
        {inDialog
          ? `Tap ${showKey ? "a name or a line" : "a line"} to show that player's scores. With nobody selected, the league average is labelled.`
          : `Tap ${showKey ? "a name or a line" : "a line"} to highlight a player.`}
      </p>
    );

  const plotProps = {
    rows,
    domain,
    visible,
    focus,
    isMobile,
    showTooltip,
    onSelect: toggleSelected,
    onHover: hoverIfPointer,
  };

  return (
    <>
      <div className="flex flex-col gap-3">
        {renderToolbar(false)}
        <div className="h-[300px] w-full sm:h-[420px]">
          <Plot {...plotProps} labelled={new Set()} labelLeague={false} fullScreen={false} />
        </div>
        {showKey && playerKey}
        {renderSelectionBar(false)}
      </div>

      <Dialog open={fullScreen} onOpenChange={setFullScreen}>
        <DialogContent
          showCloseButton={false}
          className="top-0 left-0 flex h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-3 rounded-none border-0 p-4 sm:max-w-none sm:p-6"
        >
          <DialogTitle className="text-lg font-medium">{title}</DialogTitle>
          <DialogDescription className="sr-only">
            Season history chart. Select players to see their score on each round day.
          </DialogDescription>
          {fullScreen && (
            <>
              {renderToolbar(true)}
              <p className="hidden text-xs text-muted-foreground portrait:block sm:portrait:hidden">
                Turn your phone sideways for more room.
              </p>
              <div className="min-h-0 w-full flex-1">
                <Plot
                  {...plotProps}
                  labelled={focus}
                  labelLeague={focus.size === 0 || focus.has(LEAGUE_KEY)}
                  fullScreen
                />
              </div>
              {showKey && <div className="max-h-28 overflow-y-auto">{playerKey}</div>}
              {renderSelectionBar(true)}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
