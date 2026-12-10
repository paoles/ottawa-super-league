import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { SeasonProvider } from "@/components/seasons/season-provider";
import { getSeasonState } from "@/lib/season-state";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { activeSeason, years } = await getSeasonState();

  return (
    <SeasonProvider activeSeason={activeSeason} years={years}>
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
      </div>
    </SeasonProvider>
  );
}
