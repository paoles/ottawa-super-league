import { ExternalLink, Trophy } from "lucide-react";
import Image from "next/image";
import { getTournaments, type Champion } from "@/lib/champions";

// Admin edits show up immediately; this only covers changes made outside the app.
export const revalidate = 300;

type PastSeason = { year: number; label: string; href: string };

const PAST_SEASONS: PastSeason[] = [
  { year: 2025, label: "2025", href: "https://sites.google.com/view/ottawasuperleague/home" },
  { year: 2024, label: "2024", href: "https://docs.google.com/spreadsheets/d/1ZoMV2t79_rCe5KIE_NKrOGLr00vIBPzxzktb7n0BN3I/edit?usp=sharing" },
  { year: 2023, label: "2023", href: "https://docs.google.com/spreadsheets/d/1W_bbeeN655qQAmBfaN3KNNWGu8GA2xbJGeAf6jcZafY/edit?usp=sharing" },
  { year: 2022, label: "2022", href: "https://docs.google.com/spreadsheets/d/1tXn7xPibNuA_xPGhtR1d5Whxw4TYrfSeMkk0G4oIJKA/edit?usp=sharing" },
  { year: 2021, label: "2021", href: "https://docs.google.com/spreadsheets/d/1Wg8OFH6vxynsnfOzZlA63XxRfls3wqAnoFaOSo4ygNk/edit?usp=sharing" },
  { year: 2020, label: "2020", href: "https://docs.google.com/spreadsheets/d/19OYYJ9YrkGryJv07FQ6mGngtyvMLheQRq1746M3UhSc/edit?usp=sharing" },
  { year: 2019, label: "2019", href: "https://docs.google.com/spreadsheets/d/1zJhJokpshlhFSN0zX9gyqpR1MelB50LzgmtvmrPA2V8/edit?usp=sharing" },
];

function ChampionCard({
  name,
  year,
  photoUrl,
  priority = false,
}: {
  name: string;
  year: number;
  photoUrl: string | null;
  priority?: boolean;
}) {
  return (
    <div className="group overflow-hidden rounded-card bg-white shadow-card transition-shadow duration-300 hover:shadow-card-hover dark:bg-card">
      <div className="relative aspect-square">
        {photoUrl ? (
          <Image
            src={photoUrl}
            alt={name + " (" + year + ")"}
            fill
            priority={priority}
            className="object-cover object-top transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-primary/5">
            <Trophy className="h-12 w-12 text-primary/30" />
          </div>
        )}
      </div>
      <div className="px-3 py-2.5 text-center">
        <p className="text-sm font-semibold text-foreground">{name}</p>
        <p className="text-xs text-muted-foreground">{year}</p>
      </div>
    </div>
  );
}

function ChampionSection({
  title,
  champions,
}: {
  title: string;
  champions: Champion[];
}) {
  return (
    <section className="mt-14">
      <h2
        className="text-center text-3xl font-bold text-foreground"
        style={{ fontFamily: "var(--font-dancing-script)", WebkitTextStroke: "0.6px currentColor" } as React.CSSProperties}
      >
        {title}
      </h2>

<div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {champions.map((c, i) => (
          <ChampionCard
            key={c.id}
            name={c.name}
            year={c.year}
            photoUrl={c.photoUrl}
            priority={i < 2}
          />
        ))}
      </div>
    </section>
  );
}

export default async function HistoryPage() {
  const tournaments = await getTournaments();

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 pb-16">
      <h1
        className="text-center text-4xl font-bold text-primary sm:text-[2.75rem]"
        style={{ fontFamily: "var(--font-dancing-script)", WebkitTextStroke: "0.8px currentColor" }}
      >
        Our History
      </h1>
      <div className="mx-auto mt-3 mb-6 flex items-center gap-3">
        <div className="h-px flex-1 bg-gradient-to-r from-transparent to-primary/60" />
        <div className="h-1 w-12 rounded-full bg-primary" />
        <div className="h-px flex-1 bg-gradient-to-l from-transparent to-primary/60" />
      </div>

      {/* Data Archive Links */}
      <div className="text-center">
        <p className="mb-2.5 text-xs font-medium text-muted-foreground">Data Archive Links</p>
        <div className="flex flex-col items-center gap-2">
          {[PAST_SEASONS.slice(0, 4), PAST_SEASONS.slice(4)].map((row, i) => (
            <div key={i} className="flex gap-2">
              {row.map((s) => (
                <a
                  key={s.year}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-14 items-center justify-center gap-1 rounded-full bg-card px-2 py-1 text-xs font-semibold text-primary shadow-soft transition-colors hover:bg-primary/15"
                >
                  {s.label}
                  <ExternalLink className="h-2.5 w-2.5" />
                </a>
              ))}
            </div>
          ))}
        </div>
      </div>

      {tournaments.map((t) => (
        <ChampionSection key={t.name} title={`${t.name} Champions`} champions={t.champions} />
      ))}
    </div>
  );
}
