import { ChevronRight } from "lucide-react";

import { AnimatedNumber } from "@/app/_landing/animated-number";
import { CODE_NAMES, LEVEL_NAMES } from "@/app/_landing/code-names";
import {
  DASH,
  bandName,
  formatCount,
  formatInterval,
  formatStatistic,
  pairName,
} from "@/app/_landing/format";
import { Reveal } from "@/app/_landing/reveal";
import type { KappaEstimate } from "@/lib/admin/coder-agreement";
import type { PublicAgreement, PublicKappaPair } from "@/lib/public/statistics";

// As on the κ page: a single code's κ below this many uses rests on a few
// prompts (DL-100), and intervals from fewer transcripts are unreliable (DL-077).
const FEW_USES = 5;
const FEW_TRANSCRIPTS = 10;

export function AgreementSection({
  agreement,
}: {
  agreement: PublicAgreement;
}) {
  const { pairs } = agreement;

  return (
    <section aria-labelledby="agreement" className="flex flex-col gap-5">
      <Reveal>
        <h2 id="agreement" className="font-heading text-2xl font-semibold">
          Coder agreement
        </h2>
        <p className="mt-1 max-w-2xl text-muted-foreground">
          How closely the AI&apos;s prompt coding matches that of two
          researchers, and how closely the researchers match each other: pooled
          Cohen&apos;s κ over the passive, active and constructive codes.
        </p>
      </Reveal>

      <div className="grid gap-3 md:grid-cols-3">
        {pairs.map((pair, order) => (
          <PairCard key={pair.pair} pair={pair} order={order} />
        ))}
      </div>

      <Reveal className="overflow-x-auto rounded-2xl border bg-card">
        <div className="min-w-[40rem]">
          <div className="grid grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))] gap-x-4 border-b px-4 py-3 text-sm text-muted-foreground">
            <span>Within each ICAP level</span>
            {pairs.map((pair) => (
              <span key={pair.pair}>{pairName(pair.pair)}</span>
            ))}
          </div>
          {pairs[0]?.levels.map(({ level }, levelIndex) => (
            <details key={level} className="group border-b last:border-0">
              <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))] gap-x-4 px-4 py-3 hover:bg-muted/40 [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-2 font-medium">
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
                  />
                  {LEVEL_NAMES[level]}
                  <span className="text-sm font-normal text-muted-foreground">
                    {level} codes
                  </span>
                </span>
                {pairs.map((pair) => (
                  <Estimate
                    key={pair.pair}
                    estimate={pair.levels[levelIndex].pooled}
                  />
                ))}
              </summary>
              <div className="pb-3">
                {pairs[0].levels[levelIndex].codes.map(
                  ({ code }, codeIndex) => (
                    <div
                      key={code}
                      className="grid grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))] gap-x-4 px-4 py-1.5 text-sm"
                    >
                      <span className="pl-6">
                        <span className="font-medium">{code}</span>{" "}
                        {CODE_NAMES[code] ?? ""}
                      </span>
                      {pairs.map((pair) => {
                        const result = pair.levels[levelIndex].codes[codeIndex];
                        const few = result.uses > 0 && result.uses < FEW_USES;
                        return (
                          <span
                            key={pair.pair}
                            className={`tabular-nums ${few || result.kappa === null ? "text-muted-foreground" : ""}`}
                            title={`Used on ${result.uses} ${result.uses === 1 ? "prompt" : "prompts"}`}
                          >
                            {result.uses === 0
                              ? DASH
                              : `${formatStatistic(result.kappa)}${few ? "*" : ""}`}
                          </span>
                        );
                      })}
                    </div>
                  ),
                )}
                <p className="px-4 pt-2 pl-10 text-xs text-muted-foreground">
                  * Used on fewer than {FEW_USES} prompts, so the code&apos;s κ
                  rests on very little data. {DASH} Not used by either coder.
                </p>
              </div>
            </details>
          ))}
        </div>
      </Reveal>
    </section>
  );
}

function PairCard({
  pair,
  order,
}: {
  pair: PublicKappaPair;
  // Its place in the row, so the three come in one after another.
  order: number;
}) {
  const { value } = pair.pooled;
  return (
    <Reveal delay={order * 0.1} className="rounded-2xl border bg-card p-4">
      <h3 className="text-sm font-medium text-muted-foreground">
        {pairName(pair.pair)}
      </h3>
      <p className="mt-1 flex items-baseline gap-2">
        <span className="font-heading text-4xl font-semibold tabular-nums">
          <AnimatedNumber value={value} format="statistic" />
        </span>
        {value !== null ? (
          <span className="font-medium">{bandName(value)}</span>
        ) : null}
      </p>
      <p className="mt-1 text-sm text-muted-foreground tabular-nums">
        95% CI {formatInterval(pair.pooled.interval)}
      </p>
      <p className="text-sm text-muted-foreground tabular-nums">
        {formatCount(pair.transcripts)} transcripts ·{" "}
        {formatCount(pair.prompts)} prompts
        {pair.transcripts < FEW_TRANSCRIPTS
          ? " · too few for a reliable interval"
          : ""}
      </p>
    </Reveal>
  );
}

function Estimate({ estimate }: { estimate: KappaEstimate }) {
  return (
    <span className="tabular-nums">
      <span className="font-medium">
        <AnimatedNumber value={estimate.value} format="statistic" />
      </span>
      <span className="block text-xs text-muted-foreground">
        {formatInterval(estimate.interval)}
      </span>
    </span>
  );
}
