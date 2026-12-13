"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Menu, Shield, ChevronDown } from "lucide-react";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useState } from "react";
import { useSeasons } from "@/components/seasons/season-provider";

const NAV_LINKS = [
  { href: "/", label: "Home", yearAware: false },
  { href: "/leaderboard", label: "Leaderboard", yearAware: true },
  { href: "/statistics", label: "Statistics", yearAware: true },
];

const ABOUT_LINKS = [
  { href: "/players", label: "The Players", yearAware: true },
  { href: "/history", label: "Our History", yearAware: false },
  { href: "/course", label: "The Course", yearAware: false },
  { href: "/rules", label: "Our Rules", yearAware: false },
  { href: "/contact", label: "Contact Us", yearAware: false },
];

function HeaderInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { activeSeason, years } = useSeasons();
  const [open, setOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  const raw = searchParams.get("year");
  const parsed = raw ? parseInt(raw, 10) : NaN;
  const yearSuffix = years.includes(parsed) && parsed !== activeSeason ? `?year=${parsed}` : "";

  const navHref = (link: { href: string; yearAware: boolean }) =>
    link.yearAware ? link.href + yearSuffix : link.href;

  const isAboutActive = ABOUT_LINKS.some((l) => pathname === l.href);

  return (
    <header className="sticky top-0 z-50 bg-white shadow-[0_1px_0_var(--color-border)]">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2">
          <img src="/logo-icon.png" alt="OSL" className="h-9 w-9 object-contain" />
          <span className="hidden text-lg font-semibold text-primary sm:inline">
            Ottawa Super League
          </span>
        </Link>

        {/* Desktop nav — all right-aligned */}
        <div className="hidden md:flex items-center gap-1">
          <nav className="flex items-center gap-0.5 rounded-full bg-muted p-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={navHref(link)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  pathname === link.href
                    ? "bg-primary text-primary-foreground shadow-primary"
                    : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                }`}
              >
                {link.label}
              </Link>
            ))}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className={`flex items-center gap-1 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                    isAboutActive
                      ? "bg-primary text-primary-foreground shadow-primary"
                      : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                  }`}
                >
                  About Us
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {ABOUT_LINKS.map((link) => (
                  <DropdownMenuItem key={link.href} asChild>
                    <Link href={navHref(link)}>{link.label}</Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </nav>

          <Link
            href="/scores"
            className={`ml-3 rounded-full px-5 py-2.5 text-sm font-bold shadow-primary transition-colors ${
              pathname === "/scores"
                ? "bg-[#026118] ring-2 ring-[#58af16] text-primary-foreground"
                : "bg-[#026118] ring-2 ring-[#58af16] text-primary-foreground hover:bg-[#026118]/90"
            }`}
          >
            Input Score
          </Link>

          <Link
            href="/admin"
            className="ml-1 rounded-full p-2 text-muted-foreground transition-colors hover:text-foreground"
            title="Admin"
          >
            <Shield className="h-4 w-4" />
          </Link>
        </div>

        {/* Mobile: Input Score pill + hamburger */}
        <div className="flex items-center gap-2 md:hidden">
          <Link
            href="/scores"
            className="rounded-full bg-[#026118] ring-2 ring-[#58af16] px-3.5 py-1.5 text-sm font-bold text-primary-foreground shadow-primary"
          >
            Input Score
          </Link>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-64 flex flex-col">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <nav className="mt-8 flex flex-1 flex-col gap-2">
                {NAV_LINKS.map((link) => (
                  <Link
                    key={link.href}
                    href={navHref(link)}
                    onClick={() => setOpen(false)}
                    className={`mx-4 rounded-full px-4 py-3 text-base font-medium transition-colors ${
                      pathname === link.href
                        ? "bg-primary text-primary-foreground shadow-primary"
                        : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                    }`}
                  >
                    {link.label}
                  </Link>
                ))}

                {/* About Us collapsible */}
                <button
                  onClick={() => setAboutOpen((v) => !v)}
                  className={`mx-4 flex items-center justify-between rounded-full px-4 py-3 text-base font-medium transition-colors ${
                    isAboutActive
                      ? "bg-primary text-primary-foreground shadow-primary"
                      : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                  }`}
                >
                  About Us
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-200 ${aboutOpen ? "rotate-180" : ""}`}
                  />
                </button>
                {aboutOpen &&
                  ABOUT_LINKS.map((link) => (
                    <Link
                      key={link.href}
                      href={navHref(link)}
                      onClick={() => { setOpen(false); setAboutOpen(false); }}
                      className={`mx-4 rounded-full py-2.5 pl-8 pr-4 text-sm font-medium transition-colors ${
                        pathname === link.href
                          ? "bg-primary text-primary-foreground shadow-primary"
                          : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                      }`}
                    >
                      {link.label}
                    </Link>
                  ))}

                {/* Input Score pill */}
                <Link
                  href="/scores"
                  onClick={() => setOpen(false)}
                  className="mt-2 mx-4 rounded-full bg-[#026118] ring-2 ring-[#58af16] px-4 py-2.5 text-center text-base font-bold shadow-primary text-primary-foreground transition-colors hover:bg-[#026118]/90"
                >
                  Input Score
                </Link>

                {/* Admin pinned to bottom */}
                <div className="mt-auto border-t pt-4">
                  <Link
                    href="/admin"
                    onClick={() => setOpen(false)}
                    className={`mx-4 flex items-center gap-2 rounded-full px-4 py-3 text-base font-medium transition-colors ${
                      pathname.startsWith("/admin")
                        ? "bg-primary text-primary-foreground shadow-primary"
                        : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
                    }`}
                  >
                    <Shield className="h-4 w-4" />
                    Admin
                  </Link>
                </div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}

export function Header() {
  return (
    <Suspense fallback={
      <header className="sticky top-0 z-50 bg-white shadow-[0_1px_0_var(--color-border)]">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2">
            <img src="/logo-icon.png" alt="OSL" className="h-9 w-9 object-contain" />
            <span className="hidden text-lg font-semibold text-primary sm:inline">
              Ottawa Super League
            </span>
          </Link>
        </div>
      </header>
    }>
      <HeaderInner />
    </Suspense>
  );
}
