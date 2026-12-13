/** Badges shared by the leaderboard, player cards and profiles (Fairway look). */

/** Filled gold / silver / bronze medal for ranks 1–3; null for any other rank. */
export function medalClass(rank: number | null): string | null {
  if (rank === 1) return "bg-yellow-400 text-yellow-900 shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)]";
  if (rank === 2) return "bg-slate-300 text-slate-800 shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)]";
  if (rank === 3) return "bg-[#fbbf77] text-orange-900 shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)]";
  return null;
}

/** Win % colour: green from 60%, orange from 30%, red below. Dark shades so small text stays readable. */
export function winPctTextClass(pct: number): string {
  if (pct >= 60) return "text-green-700";
  if (pct >= 30) return "text-orange-700";
  return "text-red-600";
}

export function winPctBarClass(pct: number): string {
  if (pct >= 60) return "bg-green-700";
  if (pct >= 30) return "bg-orange-600";
  return "bg-red-600";
}

export function CommissionerBadge({ size = "sm" }: { size?: "sm" | "md" }) {
  const box = size === "md" ? "h-5 w-5 text-[11px]" : "h-[18px] w-[18px] text-[10px]";
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-yellow-400 font-extrabold text-yellow-900 ${box}`}
      title="Commissioner"
    >
      C
    </span>
  );
}

export function SocialBadge({ className = "" }: { className?: string }) {
  return (
    <span className={`rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-gray-600 ${className}`}>
      Social
    </span>
  );
}
