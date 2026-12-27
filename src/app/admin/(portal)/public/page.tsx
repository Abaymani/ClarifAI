import Link from "next/link";
import { redirect } from "next/navigation";

import { PublishPanel } from "@/app/admin/(portal)/public/publish-panel";
import { getCurrentResearcher } from "@/lib/admin/auth";
import { researcherName } from "@/lib/admin/researchers";
import { loadPublishedStatistics } from "@/lib/public/store";

export const dynamic = "force-dynamic";
// Publishing reads every session and all coding.
export const maxDuration = 60;

const PUBLISHED_AT = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Europe/Stockholm",
});

export default async function AdminPublicStatisticsPage() {
  // Checked here as well as in the layout, which Next.js may not re-render on
  // every navigation.
  if (!(await getCurrentResearcher())) redirect("/admin");

  const published = await loadPublishedStatistics();

  return (
    <main className="mx-auto flex w-full max-w-[96rem] flex-1 flex-col gap-6 p-5 lg:p-8">
      <div>
        <h1 className="font-heading text-3xl font-semibold">Startsidan</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Den publika{" "}
          <Link href="/" className="underline underline-offset-2">
            startsidan
          </Link>{" "}
          visar sammanställd statistik på engelska: antal deltagare och
          inlämningar, andelen promptar med P per lektion med förändringen per
          elev, och poolat κ per kodarpar. Den visar den senast publicerade
          ögonblicksbilden och ändras bara när någon publicerar här. Besökare
          kan inte uppdatera den.
        </p>
      </div>
      <PublishPanel
        status={
          published
            ? `Publicerad ${PUBLISHED_AT.format(new Date(published.publishedAt))} av ${researcherName(published.publishedBy)}`
            : null
        }
        missingKappa={published !== null && published.agreement === null}
      />
    </main>
  );
}
