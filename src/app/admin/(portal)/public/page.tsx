import Link from "next/link";
import { redirect } from "next/navigation";

import {
  CodeDescriptionsEditor,
  type DescribedCode,
} from "@/app/admin/(portal)/public/code-descriptions-editor";
import { PublishPanel } from "@/app/admin/(portal)/public/publish-panel";
import { getCurrentResearcher } from "@/lib/admin/auth";
import { researcherName } from "@/lib/admin/researchers";
import { loadFramework } from "@/lib/analysis/framework";
import { loadCodeDescriptions } from "@/lib/public/code-descriptions-store";
import {
  codesOfLevel,
  sequenceGroups,
  type NamedCode,
} from "@/lib/public/code-names";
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

  const [published, saved] = await Promise.all([
    loadPublishedStatistics(),
    loadCodeDescriptions(),
  ]);
  const framework = loadFramework();
  const swedishNames = new Map(
    [...framework.promptCodes, ...framework.sequencePatterns].map((entry) => [
      entry.code,
      entry.name,
    ]),
  );
  const described = (codes: NamedCode[]): DescribedCode[] =>
    codes.map((code) => ({
      ...code,
      swedishName: swedishNames.get(code.code) ?? null,
    }));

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
          kan inte uppdatera den. Sidan{" "}
          <Link href="/framework" className="underline underline-offset-2">
            /framework
          </Link>{" "}
          visar kodramverket med beskrivningarna som skrivs längre ner.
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
      <CodeDescriptionsEditor
        groups={[
          { heading: "Passiv (P)", codes: described(codesOfLevel("P")) },
          { heading: "Aktiv (A)", codes: described(codesOfLevel("A")) },
          { heading: "Konstruktiv (C)", codes: described(codesOfLevel("C")) },
          {
            heading: "Sekvenskoder (S)",
            codes: described(sequenceGroups().flat()),
          },
        ]}
        descriptions={saved.descriptions}
        status={
          saved.updatedAt && saved.updatedBy
            ? `Senast sparad ${PUBLISHED_AT.format(new Date(saved.updatedAt))} av ${researcherName(saved.updatedBy)}`
            : null
        }
      />
    </main>
  );
}
