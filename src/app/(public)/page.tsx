import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Trophy, BarChart2, Users, Landmark } from "lucide-react";
import { getSeasonState } from "@/lib/season-state";
import { getLeagueSummary } from "@/lib/stats";

export const revalidate = 300;

const TEE_TIME_URL =
  "https://www.tee-on.com/PubGolf/servlet/com.teeon.teesheet.servlets.golfersection.ComboLanding?CourseCode=TMCC&FromCourseWebsite=true";

const SPONSORS = [
  { name: "mycar.ca", logo: "/sponsors/myCar-logo-4.png" },
  { name: "Pinpoint Solutions", logo: "/sponsors/Pinpont%20Logo.avif" },
  { name: "Freedom Convoy 2022", logo: "/sponsors/freedom%20convoy%20logo.png" },
  { name: "The Business Inn & Suites", logo: "/sponsors/TBI_Logo.webp" },
  { name: "The J——er Quotes", logo: "/sponsors/claude-logo-freelogovectors.net_.png" },
  { name: "Métis Nation", logo: "/sponsors/metis%20nation%20logo.webp" },
];

const QUICK_LINKS = [
  { href: "/leaderboard", icon: Trophy, label: "Leaderboard", desc: "Season standings" },
  { href: "/statistics", icon: BarChart2, label: "Statistics", desc: "Scores & trends" },
  { href: "/players", icon: Users, label: "Players", desc: "Player profiles" },
  { href: "/history", icon: Landmark, label: "History", desc: "Past champions" },
];

export default async function HomePage() {
  const { activeSeason, isOpen } = await getSeasonState();
  const { totalRounds } = await getLeagueSummary(activeSeason);

  const status = !isOpen
    ? `${activeSeason} season complete`
    : totalRounds === 0
      ? `${activeSeason} season is open`
      : `${activeSeason} season · ${totalRounds} rounds played`;

  return (
    <div className="pb-4">
      {/* Hero: faded course photo with logo, season status and actions */}
      <section className="relative overflow-hidden px-4 pb-10 pt-6 text-center sm:pb-14 sm:pt-9">
        <Image
          src="/home/hero.webp"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center lg:object-[center_62%] 2xl:object-[center_70%]"
        />
        <div className="absolute inset-0 bg-white/60" />
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-b from-transparent to-background sm:h-28" />
        <div className="relative mx-auto max-w-[265px] sm:max-w-[327px]">
          <Image
            src="/logo-trimmed.png"
            alt="Ottawa Super League"
            width={780}
            height={519}
            priority
            className="h-auto w-full"
          />
        </div>
        <div className="relative mt-7 inline-flex sm:mt-8 items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-primary shadow-soft">
          <span
            className={`h-1.5 w-1.5 rounded-full ${isOpen ? "bg-primary" : "bg-muted-foreground"}`}
          />
          {status}
        </div>
        <div className="relative mx-auto mt-4 flex max-w-xs flex-col gap-2.5 sm:max-w-none sm:flex-row sm:justify-center">
          <Button asChild size="lg" className="w-full bg-[color-mix(in_srgb,var(--primary)_80%,var(--background))] shadow-soft hover:bg-primary sm:w-auto sm:min-w-44">
            <Link href="/scores">Input Score</Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="outline"
            className="w-full border-2 border-primary/80 bg-white text-primary hover:border-primary hover:bg-primary hover:text-primary-foreground sm:w-auto sm:min-w-44"
          >
            <a href={TEE_TIME_URL} target="_blank" rel="noopener noreferrer">
              Book a Tee Time
            </a>
          </Button>
        </div>
      </section>

      {/* Quick links */}
      <section className="px-4 pt-5">
        <div className="mx-auto grid max-w-md grid-cols-2 gap-3 sm:max-w-2xl sm:grid-cols-4 sm:gap-4">
          {QUICK_LINKS.map(({ href, icon: Icon, label, desc }) => (
            <Link
              key={href}
              href={href}
              className="group flex items-center gap-2.5 rounded-2xl bg-primary/80 p-2.5 text-primary-foreground shadow-soft transition-colors hover:bg-primary sm:flex-col sm:gap-2 sm:py-5 sm:text-center"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white transition-colors group-hover:bg-white group-hover:text-primary sm:h-10 sm:w-10">
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-white">{label}</span>
                <span className="block truncate text-[11px] leading-tight text-white/85">{desc}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Sponsors */}
      <section className="px-4 pb-4 pt-10 text-center">
        <div className="mb-6">
          <h2
            className="mb-2 text-3xl text-primary sm:text-4xl"
            style={{ fontFamily: "var(--font-dancing-script)" }}
          >
            Proudly Sponsored By
          </h2>
          <div className="flex items-center justify-center gap-2">
            <div className="h-px w-16 bg-gradient-to-r from-transparent to-primary/60" />
            <div className="h-1 w-10 rounded-full bg-primary" />
            <div className="h-px w-16 bg-gradient-to-l from-transparent to-primary/60" />
          </div>
        </div>
        <div className="mx-auto grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {SPONSORS.map((s) => (
            <div
              key={s.name}
              className="flex h-28 items-center justify-center rounded-2xl bg-white p-3 shadow-card sm:h-32 sm:p-4"
            >
              <img
                src={s.logo}
                alt={s.name}
                className="max-h-20 max-w-full object-contain sm:max-h-24"
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
