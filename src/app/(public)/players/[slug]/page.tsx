import { notFound } from "next/navigation";
import { PlayerProfileClient } from "@/components/players/player-profile-client";
import { getPlayerProfile, getPlayerHistory, getPlayerYearlyAverages, getPlayerTopRoundsAllTime, getPlayerCareerStats } from "@/lib/stats";
import { getCommissionerSlug, getSeasonState, resolveSeasonParam } from "@/lib/season-state";
import { getPlayerTitles } from "@/lib/champions";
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
  const { season, isActive } = await resolveSeasonParam(year);

  const [profile, history, yearlyAverages, allTimeTopRounds, careerStats] = await Promise.all([
    getPlayerProfile(slug, season),
    getPlayerHistory(slug, season),
    getPlayerYearlyAverages(slug),
    getPlayerTopRoundsAllTime(slug, 5),
    getPlayerCareerStats(slug),
  ]);

  if (!profile) notFound();

  const [commissionerSlug, titles] = await Promise.all([
    getCommissionerSlug(season),
    getPlayerTitles(profile.name),
  ]);

  const backHref = isActive ? "/players" : `/players?year=${season}`;

  return (
    <PlayerProfileClient
      profile={profile}
      history={history}
      yearlyAverages={yearlyAverages}
      allTimeTopRounds={allTimeTopRounds}
      careerStats={careerStats}
      titles={titles}
      selectedYear={season}
      backHref={backHref}
      commissionerSlug={commissionerSlug}
    />
  );
}
