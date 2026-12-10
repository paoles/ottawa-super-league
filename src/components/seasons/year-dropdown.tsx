"use client";

import { ChevronDown } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSeasons } from "@/components/seasons/season-provider";

export function YearDropdown() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { activeSeason, years } = useSeasons();

  const raw = searchParams.get("year");
  const parsed = raw ? parseInt(raw, 10) : NaN;
  const current = years.includes(parsed) ? parsed : activeSeason;

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const year = parseInt(e.target.value, 10);
    if (year === activeSeason) {
      router.push(pathname);
    } else {
      router.push(`${pathname}?year=${year}`);
    }
  }

  return (
    <div className="relative inline-flex items-center">
      <select
        value={current}
        onChange={handleChange}
        aria-label="Select season"
        className="cursor-pointer appearance-none bg-transparent pr-5 text-base font-semibold text-primary focus:outline-none"
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {`${y}`}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-0 h-4 w-4 text-primary" />
    </div>
  );
}
