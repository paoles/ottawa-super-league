import { notFound } from "next/navigation";
import { PlayerProfileClient } from "@/components/players/player-profile-client";
import { getPlayerProfile, getPlayerHistory, getPlayerYearlyAverages, getPlayerTopRoundsAllTime } from "@/lib/stats";
import { getCommissionerSlug, getSeasonState, resolveSeasonParam } from "@/lib/season-state";
import { getPlayerTitles } from "@/lib/champions";
import { ALL_SEASONS } from "@/lib/constants";
import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { activeSeason } = await getSeasonState();
  const profile = await getPlayerProfile(slug, activeSeason);
  return {
    title: profile?.name || "Player",
  };
}

export default async function PlayerProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ year?: string }>;
}) {
  const [{ slug }, { year }] = await Promise.all([params, searchParams]);
  // `?year=all` shows the player's whole career; the commissioner badge then follows the current season.
  const showAll = year === ALL_SEASONS;
  const { season, isActive } = await resolveSeasonParam(showAll ? undefined : year);
  const scope = showAll ? null : season;

  const [profile, history, yearlyAverages, allTimeTopRounds] = await Promise.all([
    getPlayerProfile(slug, scope),
    getPlayerHistory(slug, scope),
    getPlayerYearlyAverages(slug),
    getPlayerTopRoundsAllTime(slug, 5),
  ]);

  if (!profile) notFound();

  const [commissionerSlug, titles] = await Promise.all([
    getCommissionerSlug(season),
    getPlayerTitles(profile.name),
  ]);

  const backHref = showAll ? `/players?year=${ALL_SEASONS}` : isActive ? "/players" : `/players?year=${season}`;

  return (
    <PlayerProfileClient
      profile={profile}
      history={history}
      yearlyAverages={yearlyAverages}
      allTimeTopRounds={allTimeTopRounds}
      titles={titles}
      selectedYear={showAll ? ALL_SEASONS : season}
      backHref={backHref}
      commissionerSlug={commissionerSlug}
    />
  );
}
