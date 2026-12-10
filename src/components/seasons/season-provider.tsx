"use client";

import { createContext, useContext } from "react";

type SeasonContextValue = { activeSeason: number; years: number[] };

const SeasonContext = createContext<SeasonContextValue | null>(null);

export function SeasonProvider({
  activeSeason,
  years,
  children,
}: SeasonContextValue & { children: React.ReactNode }) {
  return (
    <SeasonContext.Provider value={{ activeSeason, years }}>
      {children}
    </SeasonContext.Provider>
  );
}

export function useSeasons(): SeasonContextValue {
  const value = useContext(SeasonContext);
  if (!value) throw new Error("useSeasons must be used within SeasonProvider");
  return value;
}
