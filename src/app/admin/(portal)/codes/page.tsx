import { redirect } from "next/navigation";

import { CalculatePanel } from "@/app/admin/(portal)/codes/calculate-panel";
import { CodeOccurrencesView } from "@/app/admin/(portal)/codes/code-occurrences-view";
import { getCurrentResearcher } from "@/lib/admin/auth";
import { cachedCodeOccurrences } from "@/lib/admin/cached-code-occurrences";
import { codeOccurrenceSummary } from "@/lib/admin/code-occurrences";
import { researcherName } from "@/lib/admin/researchers";
import { loadFramework } from "@/lib/analysis/framework";

export const dynamic = "force-dynamic";
// Calculating reads every session.
export const maxDuration = 60;

const CALCULATED_AT = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Europe/Stockholm",
});

export default async function AdminCodesPage() {
  // Checked here as well as in the layout, which Next.js may not re-render on
  // every navigation.
  if (!(await getCurrentResearcher())) redirect("/admin");

  // The stored result, kept on the server until the next calculation (DL-107).
  const stored = await cachedCodeOccurrences();
  const framework = loadFramework();

  return (
    <main className="mx-auto flex w-full max-w-[96rem] flex-1 flex-col gap-6 p-5 lg:p-8">
      <div>
        <h1 className="font-heading text-3xl font-semibold">AI-koder</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Hur många promptar AI:n gav varje P-, A- och C-kod, per lektion, och i
          hur många transkript och hos hur många elever. Slumpa prompt visar en
          av promptarna med koden, med AI:ns utdrag och motivering. Sidan visar
          bara lagrad kodning och ändrar ingenting i den.
        </p>
      </div>
      <CalculatePanel
        status={
          stored
            ? `Beräknad ${CALCULATED_AT.format(new Date(stored.calculatedAt))} av ${researcherName(stored.calculatedBy)}`
            : null
        }
      />
      {stored ? (
        <CodeOccurrencesView
          summary={codeOccurrenceSummary(stored, framework)}
          codeNames={Object.fromEntries(
            framework.promptCodes.map((entry) => [entry.code, entry.name]),
          )}
        />
      ) : null}
    </main>
  );
}
