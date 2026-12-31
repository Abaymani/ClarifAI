"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle, Save } from "lucide-react";

import { saveCodeDescriptionsAction } from "@/app/admin/(portal)/public-actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  changedDescriptions,
  DESCRIPTION_MAX_LENGTH,
  type CodeDescriptions,
} from "@/lib/public/code-descriptions";

export type DescribedCode = {
  code: string;
  // As /framework shows it.
  name: string;
  // The framework file's name, to recognise the code by.
  swedishName: string | null;
};

export function CodeDescriptionsEditor({
  groups,
  descriptions,
  status,
}: {
  groups: { heading: string; codes: DescribedCode[] }[];
  descriptions: CodeDescriptions;
  // Such as "Senast sparad 31 december 2026 14:05 av Armin"; null before the first.
  status: string | null;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(descriptions);
  const [drafts, setDrafts] = useState(descriptions);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const changes = changedDescriptions(saved, drafts);
  const unsaved = Object.keys(changes).length;

  useEffect(() => {
    if (unsaved === 0) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await saveCodeDescriptionsAction(changes);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      // The result also holds what the other researcher saved meanwhile.
      setSaved(result.descriptions);
      setDrafts(result.descriptions);
      router.refresh();
    });
  }

  return (
    <section
      aria-labelledby="code-descriptions"
      className="max-w-4xl rounded-xl border bg-background"
    >
      <div className="p-4">
        <h2 id="code-descriptions" className="text-sm font-semibold">
          Kodbeskrivningar
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Den publika sidan{" "}
          {/* A new tab, so following it never leaves unsaved texts behind. */}
          <Link
            href="/framework"
            target="_blank"
            className="underline underline-offset-2"
          >
            /framework
          </Link>{" "}
          visar P-, A- och C-koderna och sekvenskoderna med sina engelska namn
          och beskrivningarna nedan. Skriv på engelska. En beskrivning syns där
          så snart den sparas, och en kod utan beskrivning visas med bara sitt
          namn.
        </p>
      </div>

      {groups.map((group) => (
        <fieldset key={group.heading} className="border-t px-4 py-4">
          <legend className="float-left mb-3 w-full text-sm font-semibold">
            {group.heading}
          </legend>
          <div className="clear-left flex flex-col gap-4">
            {group.codes.map(({ code, name, swedishName }) => (
              <div
                key={code}
                className="grid gap-1.5 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-4"
              >
                <label
                  htmlFor={`description-${code}`}
                  className="text-sm md:pt-2"
                >
                  <span className="font-medium">{code}</span> {name}
                  {swedishName ? (
                    <span className="block text-xs text-muted-foreground">
                      {swedishName}
                    </span>
                  ) : null}
                </label>
                <Textarea
                  id={`description-${code}`}
                  lang="en"
                  rows={2}
                  maxLength={DESCRIPTION_MAX_LENGTH}
                  // Text typed while saving would be replaced by the result.
                  readOnly={pending}
                  value={drafts[code] ?? ""}
                  onChange={(event) =>
                    setDrafts((current) => ({
                      ...current,
                      [code]: event.target.value,
                    }))
                  }
                />
              </div>
            ))}
          </div>
        </fieldset>
      ))}

      <div className="sticky bottom-0 flex flex-col gap-3 rounded-b-xl border-t bg-background/95 p-4 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {unsaved > 0
            ? unsaved === 1
              ? "1 beskrivning är inte sparad."
              : `${unsaved} beskrivningar är inte sparade.`
            : (status ?? "Inga beskrivningar sparade än.")}
        </p>
        <Button
          type="button"
          onClick={save}
          disabled={pending || unsaved === 0}
        >
          {pending ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          ) : (
            <Save aria-hidden="true" />
          )}
          {pending ? "Sparar …" : "Spara beskrivningar"}
        </Button>
      </div>
      {error ? (
        <Alert variant="destructive" className="mx-4 mb-4 w-auto">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
    </section>
  );
}
