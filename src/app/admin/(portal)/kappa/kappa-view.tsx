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
  type AgreementCode,
} from "@/app/admin/(portal)/agreement/agreement-format";
import {
  RunPanel,
  VariantFilters,
} from "@/app/admin/(portal)/agreement/run-panel";
import { Input } from "@/components/ui/input";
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

export const DEFAULT_MIN_USES = 5;

const LEVEL_NAMES: [IcapLevel, string][] = [
  ["P", "Passiv"],
  ["A", "Aktiv"],
  ["C", "Konstruktiv"],
];

const SUMMARIES: {
  key: "plain" | "weighted" | "pooled";
  name: string;
  meaning: string;
}[] = [
  {
    key: "plain",
    name: "Medelvärde",
    meaning:
      "Varje kods κ räknas lika mycket. Svarar på hur överens ni är om en typisk kod: en sällsynt kod väger lika tungt som en vanlig.",
  },
  {
    key: "weighted",
    name: "Viktat medelvärde",
    meaning:
      "Varje kods κ väger efter hur många användningar koden har. Svarar på hur överens ni är där kodningen faktiskt sker: de vanligaste koderna avgör mest.",
  },
  {
    key: "pooled",
    name: "Poolat κ",
    meaning:
      "Kodernas observerade och slumpmässiga överensstämmelse räknas var för sig, medelvärdesbildas och sätts in i formeln för κ, enligt De Vries m.fl. (2008), det sätt NVivo rekommenderar för ett sammanlagt κ. Det blir ett medelvärde av kodernas κ där en kod väger mer ju oftare den ges, upp till hälften av prompterna, så för sällsynta koder hamnar det nära det viktade medelvärdet.",
  },
];

export function KappaView({
  agreement,
  calculatedAt,
  codes,
}: {
  agreement: StoredCoderAgreement | null;
  calculatedAt: string | null;
  codes: AgreementCode[];
}) {
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [base, setBase] = useState<AgreementBase>("pair");
  const [minimumText, setMinimumText] = useState(String(DEFAULT_MIN_USES));
  const [minimum, setMinimum] = useState(DEFAULT_MIN_USES);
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
          >
            <div className="flex flex-col gap-1">
              <label htmlFor="kappa-minimum" className="text-sm font-medium">
                Minsta antal användningar
              </label>
              <Input
                id="kappa-minimum"
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={minimumText}
                onChange={(event) => {
                  setMinimumText(event.target.value);
                  const value = Number(event.target.value);
                  // Kept at the last whole number while the field is being edited.
                  if (Number.isInteger(value) && value >= 1) setMinimum(value);
                }}
                className="h-10 w-32"
              />
            </div>
          </VariantFilters>

          <section
            className="flex flex-col gap-3"
            aria-labelledby="kappa-summaries"
          >
            <h2 id="kappa-summaries" className="text-xl font-semibold">
              Sammanfattning över koder
            </h2>
            <p className="max-w-4xl text-sm text-muted-foreground">
              I medelvärdena ingår bara koder som minst {minimum} prompter har
              fått av någon av de två, och vilka koder det är skiljer sig mellan
              paren. ICAP-nivåerna räknas på alla prompter.
            </p>
            <div className="grid gap-3 md:grid-cols-3">
              {variant.pairs.map((pair) => (
                <SummaryCard
                  key={pair.pair}
                  pair={pair}
                  minimum={minimum}
                  base={base}
                />
              ))}
            </div>
            <dl className="grid max-w-5xl gap-3 text-sm md:grid-cols-3">
              {SUMMARIES.map((summary) => (
                <div key={summary.key}>
                  <dt className="font-semibold">{summary.name}</dt>
                  <dd className="text-muted-foreground">{summary.meaning}</dd>
                </div>
              ))}
            </dl>
            <Scale />
          </section>

          {variant.pairs.some((pair) => pair.kappaWithinLevels) ? (
            <section
              className="flex flex-col gap-3"
              aria-labelledby="kappa-within-levels"
            >
              <h2 id="kappa-within-levels" className="text-xl font-semibold">
                Medelvärden inom varje ICAP-nivå
              </h2>
              <p className="max-w-4xl text-sm text-muted-foreground">
                Samma tre sammanfattningar, räknade över P-, A- och C-koderna
                var för sig med samma minimum. Ger två kodare olika koder på
                samma nivå räknas det här som oenighet om båda koderna, medan
                kortens κ per ICAP-nivå bara frågar om båda gav nivån.
              </p>
              {variant.pairs.map((pair) => (
                <WithinLevelsTable
                  key={pair.pair}
                  pair={pair}
                  codes={codes}
                  minimum={minimum}
                  base={base}
                />
              ))}
            </section>
          ) : null}

          <section
            className="flex flex-col gap-3"
            aria-labelledby="kappa-per-code"
          >
            <h2 id="kappa-per-code" className="text-xl font-semibold">
              κ per kod
            </h2>
            <CodeTable pairs={variant.pairs} codes={codes} minimum={minimum} />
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
        Koder med färre användningar än minimum lämnas utanför
        sammanfattningarna, eftersom κ för en sällsynt kod vilar på ett fåtal
        prompter och kan svänga kraftigt.
      </li>
      <li>
        κ per ICAP-nivå jämför om prompten har minst en kod på nivån, som på
        α-sidan, så en prompt räknas på varje nivå den har en kod på. Nivåerna
        påverkas inte av minimum.
      </li>
      <li>
        KI är 95 % bootstrap-intervall: transkripten dras om 2 000 gånger med
        återläggning. Vilka koder som ingår bestäms på alla transkript och är
        desamma i varje omdragning. Med färre än {UNCERTAIN_BELOW} transkript är
        intervallen osäkra och markeras så.
      </li>
      <li>
        Benämningarna följer Landis och Koch (1977), den skala som oftast
        används för κ. Gränserna är en överenskommelse snarare än empiriskt
        grundade, och de gäller värdet avrundat till två decimaler.
      </li>
    </ul>
  );
}

// The stored summaries change only where some code's number of uses is reached,
// so the first one at or above the minimum covers exactly the codes with at least
// that many uses.
export function summaryFor(
  kappa: readonly KappaByMinimum[],
  minimum: number,
): KappaByMinimum | null {
  return kappa.find((entry) => entry.minUses >= minimum) ?? null;
}

function SummaryCard({
  pair,
  minimum,
  base,
}: {
  pair: PairAgreement;
  minimum: number;
  base: AgreementBase;
}) {
  const summary = summaryFor(pair.kappa ?? [], minimum);
  const used = pair.perCode.filter((code) => uses(code) > 0).length;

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
          {summary ? (
            <dl className="mt-2 flex flex-col gap-3">
              {SUMMARIES.map(({ key, name }) => (
                <Estimate
                  key={key}
                  name={name}
                  estimate={summary[key]}
                  transcripts={pair.transcripts}
                />
              ))}
            </dl>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              Ingen kod har minst {minimum} användningar.
            </p>
          )}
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
            {summary ? (
              <li>
                {summary.codes} av {used} använda koder ingår i medelvärdena
              </li>
            ) : null}
            <li>
              {pair.transcripts} transkript · {pair.prompts} prompter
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
  pair,
  codes,
  minimum,
  base,
}: {
  pair: PairAgreement;
  codes: AgreementCode[];
  minimum: number;
  base: AgreementBase;
}) {
  const levelOf = new Map(codes.map((code) => [code.code, code.level]));
  const caption = (
    <span className="text-sm font-semibold">{pairName(pair.pair)}</span>
  );
  if (pair.prompts === 0) {
    return (
      <div className="rounded-xl border bg-background p-4">
        {caption}
        <p className="mt-2 text-sm text-muted-foreground">
          {base === "pair"
            ? "Inga transkript som båda har kodat."
            : "Inga transkript som alla tre har kodat."}
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border bg-background">
      <table className="w-full min-w-3xl table-fixed border-collapse text-left text-sm">
        <caption className="px-4 pt-3 text-left">
          {caption}
          <span className="sr-only">: medelvärden inom varje ICAP-nivå</span>
        </caption>
        <thead>
          <tr className="border-b">
            <th scope="col" className="w-56 px-4 py-2 font-medium">
              Koder
            </th>
            {SUMMARIES.map((summary) => (
              <th
                key={summary.key}
                scope="col"
                className="px-4 py-2 font-medium"
              >
                {summary.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {GROUPS.map(({ level, label }) => {
            const kappa =
              level === null
                ? pair.kappa
                : pair.kappaWithinLevels?.find((entry) => entry.level === level)
                    ?.kappa;
            const summary = summaryFor(kappa ?? [], minimum);
            const used = pair.perCode.filter(
              (code) =>
                uses(code) > 0 &&
                (level === null || levelOf.get(code.category) === level),
            ).length;
            return (
              <tr key={label} className="border-b last:border-0">
                <th scope="row" className="px-4 py-2 align-top font-semibold">
                  {label}
                  <span className="block text-xs font-normal text-muted-foreground">
                    {summary
                      ? `${summary.codes} av ${used} använda koder`
                      : `Ingen kod har minst ${minimum} användningar`}
                  </span>
                </th>
                {SUMMARIES.map(({ key }) => (
                  <td key={key} className="px-4 py-2 align-top">
                    {summary ? (
                      <EstimateCell
                        estimate={summary[key]}
                        transcripts={pair.transcripts}
                      />
                    ) : (
                      "–"
                    )}
                  </td>
                ))}
              </tr>
            );
          })}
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
  minimum,
}: {
  pairs: PairAgreement[];
  codes: AgreementCode[];
  minimum: number;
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
                      minimum={minimum}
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
  minimum,
}: {
  pair: PairAgreement;
  result: CategoryAgreement | undefined;
  minimum: number;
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
  const below = count < minimum;

  return (
    <td
      className={`px-4 py-2 align-top ${below ? "text-muted-foreground" : ""}`}
    >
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
        {below ? (
          <span className="ml-2 rounded-md bg-muted px-1.5 py-0.5 font-medium">
            Under minimum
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
