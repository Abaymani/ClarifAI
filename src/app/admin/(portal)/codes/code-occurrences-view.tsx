"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";
import { Dices, ExternalLink, LoaderCircle, X } from "lucide-react";

import { drawCodeExampleAction } from "@/app/admin/(portal)/code-actions";
import { ParticipantCodes } from "@/app/admin/(portal)/participant-codes";
import { MessageContent } from "@/app/session/message-content";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import type {
  CodeOccurrenceRow,
  CodeOccurrenceSummary,
} from "@/lib/admin/code-occurrences";
import type { CodeExample } from "@/lib/admin/code-occurrences-store";
import type { IcapLevel } from "@/lib/admin/icap-counts";
import { LESSONS } from "@/lib/session/credentials";

const LEVEL_NAMES: [IcapLevel, string][] = [
  ["P", "Passiv"],
  ["A", "Aktiv"],
  ["C", "Konstruktiv"],
];
const COLUMNS = 9;

export function CodeOccurrencesView({
  summary,
  codeNames,
}: {
  summary: CodeOccurrenceSummary;
  // Every prompt code's name, NA included, for the codes a drawn prompt has.
  codeNames: Record<string, string>;
}) {
  return (
    <section aria-labelledby="code-occurrences" className="flex flex-col gap-3">
      <h2 id="code-occurrences" className="text-xl font-semibold">
        Koder i AI-kodningen
      </h2>
      <p className="max-w-4xl text-sm text-muted-foreground tabular-nums">
        <ParticipantCodes codes={summary.transcripts}>
          {summary.transcripts.length} AI-kodade transkript
        </ParticipantCodes>{" "}
        från{" "}
        <ParticipantCodes codes={summary.students}>
          {summary.students.length} elever
        </ParticipantCodes>{" "}
        · {summary.prompts} elevpromptar. En prompt med flera koder räknas en
        gång för varje kod.
      </p>
      <div className="overflow-x-auto rounded-xl border bg-background">
        <table className="w-full min-w-3xl border-collapse text-left text-sm">
          <caption className="sr-only">
            Promptar med varje kod i AI-kodningen
          </caption>
          <thead>
            <tr className="border-b bg-muted/40">
              <th scope="col" className="px-4 py-3 font-semibold">
                Kod
              </th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                Promptar
              </th>
              {LESSONS.map((lesson) => (
                <th
                  key={lesson}
                  scope="col"
                  className="px-3 py-3 text-right font-semibold"
                >
                  <abbr title={`Lektion ${lesson}`} className="no-underline">
                    L{lesson}
                  </abbr>
                </th>
              ))}
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                Transkript
              </th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">
                Elever
              </th>
              <th scope="col" className="px-4 py-3">
                <span className="sr-only">Exempel</span>
              </th>
            </tr>
          </thead>
          {LEVEL_NAMES.map(([level, levelName]) => (
            <tbody key={level} className="last:[&>tr:last-child]:border-0">
              <tr className="border-b bg-muted/20">
                <th
                  scope="rowgroup"
                  colSpan={COLUMNS}
                  className="px-4 py-1.5 text-xs font-medium text-muted-foreground"
                >
                  {levelName}
                </th>
              </tr>
              {summary.rows
                .filter((row) => row.level === level)
                .map((row) => (
                  <CodeRows key={row.code} row={row} codeNames={codeNames} />
                ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  );
}

type Draw = {
  example: CodeExample | null;
  error: string | null;
  // Keys of the prompts shown since the last restart.
  seen: string[];
};

function CodeRows({
  row,
  codeNames,
}: {
  row: CodeOccurrenceRow;
  codeNames: Record<string, string>;
}) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [draw, setDraw] = useState<Draw>({
    example: null,
    error: null,
    seen: [],
  });
  const [pending, startTransition] = useTransition();
  const muted = row.prompts === 0 ? "text-muted-foreground" : "";

  function drawExample() {
    setOpen(true);
    const seen = draw.seen;
    startTransition(async () => {
      const result = await drawCodeExampleAction(row.code, seen);
      // Updates after an await leave the transition unless wrapped again, and the
      // prompt would then show while the buttons are still disabled.
      startTransition(() => {
        setDraw((current) => {
          if (result.ok) {
            const { example } = result;
            return {
              example,
              error: null,
              seen: example.restarted
                ? [example.key]
                : [...current.seen, example.key],
            };
          }
          return {
            example: current.example,
            error: result.error,
            seen: result.key ? [...current.seen, result.key] : current.seen,
          };
        });
      });
    });
  }

  return (
    <>
      <tr className="border-b">
        <th scope="row" className="px-4 py-2 align-top font-semibold">
          {row.code}
          <span className="block text-xs font-normal text-muted-foreground">
            {row.name}
          </span>
        </th>
        <td
          className={`px-3 py-2 text-right align-top font-semibold tabular-nums ${muted}`}
        >
          {row.prompts}
        </td>
        {row.lessons.map((count, index) => (
          <td
            key={index}
            className={`px-3 py-2 text-right align-top tabular-nums ${count === 0 ? "text-muted-foreground" : ""}`}
          >
            {count}
          </td>
        ))}
        <td className={`px-3 py-2 text-right align-top tabular-nums ${muted}`}>
          <ParticipantCodes codes={row.transcripts}>
            {row.transcripts.length}
          </ParticipantCodes>
        </td>
        <td className={`px-3 py-2 text-right align-top tabular-nums ${muted}`}>
          <ParticipantCodes codes={row.students}>
            {row.students.length}
          </ParticipantCodes>
        </td>
        <td className="px-4 py-1.5 text-right align-top">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={drawExample}
            disabled={row.prompts === 0 || pending}
            aria-expanded={open}
            aria-controls={open ? panelId : undefined}
            aria-label={`Slumpa prompt med ${row.code}`}
          >
            <Dices aria-hidden="true" />
            Slumpa prompt
          </Button>
        </td>
      </tr>
      {open ? (
        <tr className="border-b bg-muted/20">
          <td colSpan={COLUMNS} className="px-4 py-3">
            <div
              id={panelId}
              role="region"
              aria-label={`Slumpad prompt med ${row.code}`}
              aria-live="polite"
              aria-busy={pending}
              className="flex flex-col gap-3"
            >
              {draw.example ? (
                <Example
                  code={row.code}
                  example={draw.example}
                  codeNames={codeNames}
                  pending={pending}
                />
              ) : pending ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <LoaderCircle
                    aria-hidden="true"
                    className="size-4 animate-spin"
                  />
                  Hämtar en prompt …
                </p>
              ) : null}
              {draw.error ? (
                <Alert variant="destructive">
                  <AlertDescription>{draw.error}</AlertDescription>
                </Alert>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={drawExample}
                  disabled={pending}
                >
                  {pending ? (
                    <LoaderCircle aria-hidden="true" className="animate-spin" />
                  ) : (
                    <Dices aria-hidden="true" />
                  )}
                  Ny prompt
                </Button>
                {draw.example ? (
                  // A new tab, so the prompts already shown stay here.
                  <Link
                    href={`/admin/participant/${draw.example.participantCode}/lesson/${draw.example.lesson}#message-${draw.example.message}`}
                    target="_blank"
                    rel="noopener"
                    className={buttonVariants({
                      variant: "outline",
                      size: "sm",
                    })}
                  >
                    <ExternalLink aria-hidden="true" />
                    Öppna transkriptet
                  </Link>
                ) : null}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setOpen(false)}
                >
                  <X aria-hidden="true" />
                  Stäng
                </Button>
              </div>
            </div>
          </td>
        </tr>
      ) : null}
    </>
  );
}

function Example({
  code,
  example,
  codeNames,
  pending,
}: {
  code: string;
  example: CodeExample;
  codeNames: Record<string, string>;
  pending: boolean;
}) {
  const shown = example.total - example.remaining;

  return (
    <div
      className={`flex max-w-4xl flex-col gap-3 transition-opacity ${pending ? "opacity-60" : ""}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm">
        <p className="font-semibold">
          Deltagare {example.participantCode} · Lektion {example.lesson} ·
          Meddelande {example.message}
        </p>
        <p className="text-xs text-muted-foreground tabular-nums">
          {example.restarted
            ? `Alla ${example.total} har visats, börjar om`
            : `${shown} av ${example.total} visade`}
        </p>
      </div>
      <blockquote className="rounded-lg border bg-background p-3 text-sm">
        <MessageContent text={example.text} highlight={example.excerpt} />
      </blockquote>
      <dl className="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[auto_1fr]">
        <dt className="text-muted-foreground">AI:ns utdrag</dt>
        <dd>”{example.excerpt}”</dd>
        <dt className="text-muted-foreground">Motivering</dt>
        <dd>{example.justification}</dd>
        <dt className="text-muted-foreground">Koder på prompten</dt>
        <dd className="flex flex-wrap gap-1">
          {example.codes.map((entry) => (
            <span
              key={entry}
              title={codeNames[entry]}
              className={`rounded-md border px-1.5 py-0.5 text-xs ${entry === code ? "border-foreground font-semibold" : "text-muted-foreground"}`}
            >
              {entry}
              {codeNames[entry] ? ` ${codeNames[entry]}` : ""}
            </span>
          ))}
        </dd>
      </dl>
    </div>
  );
}
