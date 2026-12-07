"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Calculator, LoaderCircle, RefreshCw } from "lucide-react";

import { runCoderAgreementAction } from "@/app/admin/(portal)/agreement-actions";
import { coderName } from "@/app/admin/(portal)/agreement/agreement-format";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type {
  AgreementBase,
  Coder,
  StoredCoderAgreement,
} from "@/lib/admin/coder-agreement";
import { researcherName } from "@/lib/admin/researchers";
import { LESSONS, type Lesson } from "@/lib/session/credentials";

// Shared by the α and κ pages: one run calculates and stores both (DL-095).
export function RunPanel({
  agreement,
  calculatedAt,
  note,
}: {
  agreement: StoredCoderAgreement | null;
  calculatedAt: string | null;
  // What the stored result lacks that this page needs, if anything.
  note: string | null;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run() {
    setError(null);
    startTransition(async () => {
      const result = await runCoderAgreementAction();
      if (result.ok) router.refresh();
      else setError(result.error);
    });
  }

  const coded = (coder: Coder) =>
    agreement?.transcripts.filter((row) => row.coders.includes(coder)).length ??
    0;

  return (
    <section className="rounded-xl border bg-background p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold">
            {agreement && calculatedAt
              ? `Beräknad ${calculatedAt} av ${researcherName(agreement.calculatedBy)}`
              : "Inte beräknad än"}
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
            {agreement
              ? `Kodade transkript: ${(["R1", "R2", "AI"] as const).map((coder) => `${coderName(coder)} ${coded(coder)}`).join(" · ")}. Ny kodning syns först när någon beräknar igen.`
              : "Beräkningen jämför Armins, Fridas och AI:ns promptkoder i alla kodade transkript. Resultatet sparas och visas för er båda."}
            {agreement && note ? ` ${note}` : null}
          </p>
        </div>
        <Button type="button" onClick={run} disabled={pending}>
          {pending ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          ) : agreement ? (
            <RefreshCw aria-hidden="true" />
          ) : (
            <Calculator aria-hidden="true" />
          )}
          {pending ? "Beräknar …" : agreement ? "Beräkna igen" : "Beräkna"}
        </Button>
      </div>
      {error ? (
        <Alert variant="destructive" className="mt-3">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
    </section>
  );
}

export function VariantFilters({
  lesson,
  onLessonChange,
  base,
  onBaseChange,
  children,
}: {
  lesson: Lesson | null;
  onLessonChange: (lesson: Lesson | null) => void;
  base: AgreementBase;
  onBaseChange: (base: AgreementBase) => void;
  // Further filters of the page, after these two.
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
      <div className="flex flex-col gap-1">
        <label htmlFor="agreement-lesson" className="text-sm font-medium">
          Lektion
        </label>
        <select
          id="agreement-lesson"
          value={lesson ?? "all"}
          onChange={(event) =>
            onLessonChange(
              event.target.value === "all"
                ? null
                : (Number(event.target.value) as Lesson),
            )
          }
          className="h-10 min-w-44 rounded-lg border bg-background px-3 text-sm"
        >
          <option value="all">Alla lektioner</option>
          {LESSONS.map((option) => (
            <option key={option} value={option}>
              Lektion {option}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="agreement-base" className="text-sm font-medium">
          Transkript som jämförs
        </label>
        <select
          id="agreement-base"
          value={base}
          onChange={(event) =>
            onBaseChange(event.target.value as AgreementBase)
          }
          className="h-10 min-w-72 rounded-lg border bg-background px-3 text-sm"
        >
          <option value="pair">Alla som båda i paret kodat</option>
          <option value="allThree">Bara de som alla tre kodat</option>
        </select>
      </div>
      {children}
    </div>
  );
}
