"use client";

import { useState } from "react";

import {
  LANDIS_KOCH,
  PAIR_CODERS,
  UNCERTAIN_BELOW,
  Uncertain,
  coderName,
  formatInterval,
  formatKappa,
  landisKochName,
  pairName,
  pairTranscriptLabels,
  type AgreementCode,
} from "@/app/admin/(portal)/agreement/agreement-format";
import {
  RunPanel,
  VariantFilters,
} from "@/app/admin/(portal)/agreement/run-panel";
import { ParticipantCodes } from "@/app/admin/(portal)/participant-codes";
import type {
  AgreementBase,
  CategoryAgreement,
  KappaByMinimum,
  KappaEstimate,
  PairAgreement,
  StoredCoderAgreement,
} from "@/lib/admin/coder-agreement";
import { uses } from "@/lib/admin/cohen-kappa";
import type { IcapLevel } from "@/lib/admin/icap-counts";
import type { Lesson } from "@/lib/session/credentials";

// Below this many uses a single code's kappa rests on a few prompts. Such codes
// are only flagged: in the pooled kappa they weigh little anyway (DL-100).
export const FEW_USES = 5;

const LEVEL_NAMES: [IcapLevel, string][] = [
  ["P", "Passiv"],
  ["A", "Aktiv"],
  ["C", "Konstruktiv"],
];

const NO_ESTIMATE: KappaEstimate = { value: null, interval: null };

function usedCodes(count: number): string {
  return count === 1 ? "1 använd kod" : `${count} använda koder`;
}

export function KappaView({
  agreement,
  calculatedAt,
  codes,
  studyCodes,
}: {
  agreement: StoredCoderAgreement | null;
  calculatedAt: string | null;
  codes: AgreementCode[];
  // Session id → the participant code the portal shows it under (DL-072).
  studyCodes: Record<string, string>;
}) {
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [base, setBase] = useState<AgreementBase>("pair");
  const variant = agreement?.variants.find(
    (candidate) => candidate.lesson === lesson && candidate.base === base,
  );
  // Results stored before DL-095 have no kappa, and before DL-096 and DL-097
  // none per level.
  const hasKappa = agreement?.variants[0]?.pairs[0]?.kappa !== undefined;
  const hasLevelKappa =
    agreement?.variants[0]?.pairs[0]?.perLevel[0]?.kappaInterval !==
      undefined &&
    agreement?.variants[0]?.pairs[0]?.kappaWithinLevels !== undefined;

  return (
    <div className="flex flex-col gap-6">
      <RunPanel
        agreement={agreement}
        calculatedAt={calculatedAt}
        note={
          !hasKappa
            ? "Det här resultatet saknar κ; beräkna igen för att få det."
            : !hasLevelKappa
              ? "Det här resultatet saknar κ per ICAP-nivå; beräkna igen för att få det."
              : agreement?.pooledKappa !== "deVries2008"
                ? "Det här resultatets poolade κ är beräknat på ett äldre sätt; beräkna igen för att få det enligt De Vries m.fl. (2008)."
                : null
        }
      />
      <Method />

      {agreement && variant && hasKappa ? (
        <>
          <VariantFilters
            lesson={lesson}
            onLessonChange={setLesson}
            base={base}
            onBaseChange={setBase}
          />

          <section
            className="flex flex-col gap-3"
            aria-labelledby="kappa-summaries"
          >
            <h2 id="kappa-summaries" className="text-xl font-semibold">
              Poolat κ
            </h2>
            <p className="max-w-4xl text-sm text-muted-foreground">
              Ett κ för alla koder tillsammans, enligt De Vries m.fl. (2008),
              det sätt NVivo rekommenderar för ett sammanlagt κ: kodernas
              observerade och slumpmässiga överensstämmelse räknas var för sig,
              medelvärdesbildas och sätts in i formeln för κ. Det blir ett
              medelvärde av kodernas κ där en kod väger mer ju oftare den ges,
              upp till hälften av prompterna, så sällsynta koder väger lite.
              Alla använda koder ingår.
            </p>
            <div className="grid gap-3 md:grid-cols-3">
              {variant.pairs.map((pair) => (
                <SummaryCard
                  key={pair.pair}
                  pair={pair}
                  base={base}
                  transcripts={pairTranscriptLabels(
                    agreement.transcripts,
                    variant,
                    pair,
                    studyCodes,
                  )}
                />
              ))}
            </div>
            <Scale />
          </section>

          {variant.pairs.some((pair) => pair.kappaWithinLevels) ? (
            <section
              className="flex flex-col gap-3"
              aria-labelledby="kappa-within-levels"
            >
              <h2 id="kappa-within-levels" className="text-xl font-semibold">
                Poolat κ inom varje ICAP-nivå
              </h2>
              <p className="max-w-4xl text-sm text-muted-foreground">
                Samma poolade κ, räknat över P-, A- och C-koderna var för sig.
                Ger två kodare olika koder på samma nivå räknas det här som
                oenighet om båda koderna, medan kortens κ per ICAP-nivå bara
                frågar om båda gav nivån.
              </p>
              <WithinLevelsTable pairs={variant.pairs} codes={codes} />
            </section>
          ) : null}

          <section
            className="flex flex-col gap-3"
            aria-labelledby="kappa-per-code"
          >
            <h2 id="kappa-per-code" className="text-xl font-semibold">
              κ per kod
            </h2>
            <CodeTable pairs={variant.pairs} codes={codes} />
          </section>
        </>
      ) : null}
    </div>
  );
}

function Method() {
  return (
    <ul className="flex max-w-4xl list-disc flex-col gap-1 pl-5 text-sm text-muted-foreground">
      <li>
        Cohens κ räknas för en kod i taget och jämför de två kodarnas val på
        varje prompt: båda gav koden, bara den ena, bara den andra eller ingen
        av dem. Den överensstämmelse som slumpen skulle ge räknas bort.
      </li>
      <li>
        Transkript och prompter räknas som för α: en kodare har kodat ett
        transkript när den har gett minst en kod där, NA-koder inräknade, och
        övriga prompter räknas då som att ingen kod passar. NA-koder jämförs
        inte.
      </li>
      <li>
        En kods användningar är de prompter där minst en av de två gav koden.
        Alla använda koder ingår i det poolade κ. I tabellen per kod markeras
        koder med färre än {FEW_USES} användningar, eftersom κ för en enskild
        sällsynt kod vilar på ett fåtal prompter och kan svänga kraftigt.
      </li>
      <li>
        κ per ICAP-nivå jämför om prompten har minst en kod på nivån, som på
        α-sidan, så en prompt räknas på varje nivå den har en kod på.
      </li>
      <li>
        KI är 95 % bootstrap-intervall: transkripten dras om 2 000 gånger med
        återläggning. Med färre än {UNCERTAIN_BELOW} transkript är intervallen
        osäkra och markeras så.
      </li>
      <li>
        Benämningarna följer Landis och Koch (1977), den skala som oftast
        används för κ. Gränserna är en överenskommelse snarare än empiriskt
        grundade, och de gäller värdet avrundat till två decimaler.
      </li>
    </ul>
  );
}

// The stored summary over every used code: the one with the lowest minimum
// (DL-095 stores one for every minimum, ascending).
export function allCodes(
  kappa: readonly KappaByMinimum[] | undefined,
): KappaByMinimum | null {
  return kappa?.[0] ?? null;
}

function SummaryCard({
  pair,
  base,
  transcripts,
}: {
  pair: PairAgreement;
  base: AgreementBase;
  // The transcripts pair.transcripts counts, for its tooltip.
  transcripts: string[];
}) {
  const summary = allCodes(pair.kappa);

  return (
    <section
      aria-label={pairName(pair.pair)}
      className="rounded-xl border bg-background p-4"
    >
      <h3 className="text-sm font-semibold">{pairName(pair.pair)}</h3>
      {pair.prompts === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          {base === "pair"
            ? "Inga transkript som båda har kodat."
            : "Inga transkript som alla tre har kodat."}
        </p>
      ) : (
        <>
          <dl className="mt-2 flex flex-col gap-3">
            <Estimate
              name="Poolat κ"
              estimate={summary?.pooled ?? NO_ESTIMATE}
              transcripts={pair.transcripts}
            />
          </dl>
          {pair.perLevel.some((level) => level.kappa !== undefined) ? (
            <div className="mt-4 border-t pt-3">
              <h4 className="text-sm font-semibold">Per ICAP-nivå</h4>
              <dl className="mt-2 flex flex-col gap-3">
                {LEVEL_NAMES.map(([level, levelName]) => {
                  const result = pair.perLevel.find(
                    (candidate) => candidate.category === level,
                  );
                  return (
                    <Estimate
                      key={level}
                      name={levelName}
                      estimate={{
                        value: result?.kappa ?? null,
                        interval: result?.kappaInterval ?? null,
                      }}
                      transcripts={pair.transcripts}
                    />
                  );
                })}
              </dl>
            </div>
          ) : null}
          <ul className="mt-3 flex flex-col gap-0.5 text-sm text-muted-foreground">
            <li>{usedCodes(summary?.codes ?? 0)}</li>
            <li>
              <ParticipantCodes codes={transcripts}>
                {pair.transcripts} transkript
              </ParticipantCodes>{" "}
              · {pair.prompts} prompter
            </li>
          </ul>
        </>
      )}
    </section>
  );
}

function Estimate({
  name,
  estimate,
  transcripts,
}: {
  name: string;
  estimate: KappaEstimate;
  transcripts: number;
}) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{name}</dt>
      <dd>
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-2xl font-semibold tabular-nums">
            {formatKappa(estimate.value)}
          </span>
          {estimate.value !== null ? (
            <span className="text-sm font-medium">
              {landisKochName(estimate.value)}
            </span>
          ) : null}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm tabular-nums">
          {formatInterval(estimate.interval, "95 % KI")}
          <Uncertain transcripts={transcripts} />
        </span>
      </dd>
    </div>
  );
}

const GROUPS: { level: IcapLevel | null; label: string }[] = [
  { level: null, label: "Alla koder" },
  { level: "P", label: "Passiv (P-koder)" },
  { level: "A", label: "Aktiv (A-koder)" },
  { level: "C", label: "Konstruktiv (C-koder)" },
];

function WithinLevelsTable({
  pairs,
  codes,
}: {
  pairs: PairAgreement[];
  codes: AgreementCode[];
}) {
  const levelOf = new Map(codes.map((code) => [code.code, code.level]));

  return (
    <div className="overflow-x-auto rounded-xl border bg-background">
      <table className="w-full min-w-3xl table-fixed border-collapse text-left text-sm">
        <caption className="sr-only">Poolat κ inom varje ICAP-nivå</caption>
        <thead>
          <tr className="border-b bg-muted/40">
            <th scope="col" className="w-56 px-4 py-3 font-semibold">
              Koder
            </th>
            {pairs.map((pair) => (
              <th
                key={pair.pair}
                scope="col"
                className="px-4 py-3 font-semibold"
              >
                {pairName(pair.pair)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {GROUPS.map(({ level, label }) => (
            <tr key={label} className="border-b last:border-0">
              <th scope="row" className="px-4 py-2 align-top font-semibold">
                {label}
              </th>
              {pairs.map((pair) => {
                const summary = allCodes(
                  level === null
                    ? pair.kappa
                    : pair.kappaWithinLevels?.find(
                        (entry) => entry.level === level,
                      )?.kappa,
                );
                const used = pair.perCode.filter(
                  (code) =>
                    uses(code) > 0 &&
                    (level === null || levelOf.get(code.category) === level),
                ).length;
                return (
                  <td key={pair.pair} className="px-4 py-2 align-top">
                    {pair.prompts === 0 ? (
                      "–"
                    ) : (
                      <>
                        <EstimateCell
                          estimate={summary?.pooled ?? NO_ESTIMATE}
                          transcripts={pair.transcripts}
                        />
                        <span className="block text-xs text-muted-foreground tabular-nums">
                          {usedCodes(used)}
                        </span>
                      </>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function EstimateCell({
  estimate,
  transcripts,
}: {
  estimate: KappaEstimate;
  transcripts: number;
}) {
  return (
    <>
      <span className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-semibold tabular-nums">
          {formatKappa(estimate.value)}
        </span>
        {estimate.value !== null ? (
          <span className="text-xs">{landisKochName(estimate.value)}</span>
        ) : null}
      </span>
      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums">
        {formatInterval(estimate.interval, "KI")}
        <Uncertain transcripts={transcripts} />
      </span>
    </>
  );
}

function Scale() {
  return (
    <div className="max-w-xl overflow-x-auto rounded-xl border bg-background">
      <table className="w-full border-collapse text-left text-sm">
        <caption className="px-4 pt-3 text-left text-sm font-semibold">
          Landis och Kochs skala för κ
        </caption>
        <thead>
          <tr className="border-b">
            <th scope="col" className="px-4 py-2 font-medium">
              κ
            </th>
            <th scope="col" className="px-4 py-2 font-medium">
              Överensstämmelse
            </th>
          </tr>
        </thead>
        <tbody>
          {LANDIS_KOCH.map((band) => (
            <tr key={band.band} className="border-b last:border-0">
              <td className="px-4 py-1.5 tabular-nums">{band.range}</td>
              <td className="px-4 py-1.5">
                {band.name}{" "}
                <span className="text-muted-foreground">({band.english})</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CodeTable({
  pairs,
  codes,
}: {
  pairs: PairAgreement[];
  codes: AgreementCode[];
}) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-background">
      <table className="w-full min-w-3xl border-collapse text-left text-sm">
        <caption className="sr-only">Cohens κ per kod</caption>
        <thead>
          <tr className="border-b bg-muted/40">
            <th scope="col" className="px-4 py-3 font-semibold">
              Kod
            </th>
            {pairs.map((pair) => (
              <th
                key={pair.pair}
                scope="col"
                className="px-4 py-3 font-semibold"
              >
                {pairName(pair.pair)}
              </th>
            ))}
          </tr>
        </thead>
        {LEVEL_NAMES.map(([level, levelName]) => (
          <tbody key={level} className="last:[&>tr:last-child]:border-0">
            <tr className="border-b bg-muted/20">
              <th
                scope="rowgroup"
                colSpan={pairs.length + 1}
                className="px-4 py-1.5 text-xs font-medium text-muted-foreground"
              >
                {levelName}
              </th>
            </tr>
            {codes
              .filter((code) => code.level === level)
              .map((code) => (
                <tr key={code.code} className="border-b">
                  <th scope="row" className="px-4 py-2 align-top font-semibold">
                    {code.code}
                    <span className="block text-xs font-normal text-muted-foreground">
                      {code.name}
                    </span>
                  </th>
                  {pairs.map((pair) => (
                    <CodeCell
                      key={pair.pair}
                      pair={pair}
                      result={pair.perCode.find(
                        (candidate) => candidate.category === code.code,
                      )}
                    />
                  ))}
                </tr>
              ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

function CodeCell({
  pair,
  result,
}: {
  pair: PairAgreement;
  result: CategoryAgreement | undefined;
}) {
  const [first, second] = PAIR_CODERS[pair.pair];
  const count = result ? uses(result) : 0;
  if (!result || count === 0) {
    return (
      <td className="px-4 py-2 align-top text-xs text-muted-foreground">
        används inte
      </td>
    );
  }
  const kappa = result.kappa ?? null;

  return (
    <td className="px-4 py-2 align-top">
      <span className="flex flex-wrap items-baseline gap-x-2">
        <span className="font-semibold tabular-nums">{formatKappa(kappa)}</span>
        {kappa !== null ? (
          <span className="text-xs">{landisKochName(kappa)}</span>
        ) : (
          <span className="text-xs">kan inte beräknas</span>
        )}
      </span>
      <span className="block text-xs tabular-nums">
        {count} användningar
        {count < FEW_USES ? (
          <span className="ml-2 rounded-md bg-muted px-1.5 py-0.5 font-medium">
            Få användningar
          </span>
        ) : null}
      </span>
      <span className="block text-xs text-muted-foreground tabular-nums">
        båda {result.both} · bara {coderName(first)} {result.onlyFirst} · bara{" "}
        {coderName(second)} {result.onlySecond}
      </span>
    </td>
  );
}
