"use client";

import { ChevronDown } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSeasons } from "@/components/seasons/season-provider";
import { ALL_SEASONS } from "@/lib/constants";

/** `allOption` adds "All" (`?year=all`); only pages that handle it should pass it. */
export function YearDropdown({ allOption = false }: { allOption?: boolean } = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { activeSeason, years } = useSeasons();

  const raw = searchParams.get("year");
  const parsed = raw ? parseInt(raw, 10) : NaN;
  const current = allOption && raw === ALL_SEASONS ? ALL_SEASONS : years.includes(parsed) ? parsed : activeSeason;

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    if (e.target.value === ALL_SEASONS) {
      router.push(`${pathname}?year=${ALL_SEASONS}`);
      return;
    }
    const year = parseInt(e.target.value, 10);
    if (year === activeSeason) {
      router.push(pathname);
    } else {
      router.push(`${pathname}?year=${year}`);
    }
  }

  return (
    <div className="relative inline-flex items-center rounded-full bg-card shadow-soft">
      <select
        value={current}
        onChange={handleChange}
        aria-label="Select season"
        className="cursor-pointer appearance-none rounded-full bg-transparent py-1.5 pl-3.5 pr-8 text-sm font-semibold text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        {allOption && <option value={ALL_SEASONS}>All</option>}
        {years.map((y) => (
          <option key={y} value={y}>
            {`${y}`}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-primary" />
    </div>
  );
}
