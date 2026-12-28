import type { AgreementCode } from "@/app/admin/(portal)/agreement/agreement-format";
import { KappaView } from "@/app/admin/(portal)/kappa/kappa-view";
import { promptCodeLevels } from "@/lib/admin/icap-counts";
import { studyCodesBySession } from "@/lib/admin/lesson-one-codes";
import { loadCoderAgreement, loadLessonOneCodes } from "@/lib/admin/store";
import { loadFramework } from "@/lib/analysis/framework";

export const dynamic = "force-dynamic";
// The run button reads every transcript and all coding before it calculates.
export const maxDuration = 60;

// Formatted here, so the server and the browser never disagree about the time zone.
const CALCULATED_AT = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Europe/Stockholm",
});

// Reads the stored result, so changing a switch costs no database reads (DL-095),
// and the lesson 1 code mapping, to name transcripts as the portal does (DL-104).
export default async function AdminKappaPage() {
  const [agreement, lessonOneCodes] = await Promise.all([
    loadCoderAgreement(),
    loadLessonOneCodes(),
  ]);
  const framework = loadFramework();
  const levels = promptCodeLevels(framework);
  const codes = framework.promptCodes.flatMap((entry): AgreementCode[] => {
    const level = levels.get(entry.code);
    return level === "P" || level === "A" || level === "C"
      ? [{ code: entry.code, name: entry.name, level }]
      : [];
  });

  return (
    <main className="mx-auto flex w-full max-w-[96rem] flex-1 flex-col gap-6 p-5 lg:p-8">
      <div>
        <h1 className="font-heading text-3xl font-semibold">
          Överensstämmelse κ
        </h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Hur väl Armin, Frida och AI:n är överens om varje promptkod, mätt med
          Cohens κ: 1 betyder full överensstämmelse och 0 inte bättre än
          slumpen. Koderna sammanfattas i ett poolat κ med intervall.
        </p>
      </div>
      <KappaView
        agreement={agreement}
        calculatedAt={
          agreement
            ? CALCULATED_AT.format(new Date(agreement.calculatedAt))
            : null
        }
        codes={codes}
        studyCodes={studyCodesBySession(
          lessonOneCodes,
          agreement?.transcripts ?? [],
        )}
      />
    </main>
  );
}
