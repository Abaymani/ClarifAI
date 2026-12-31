import type { Metadata } from "next";
import Link from "next/link";

import { AnimatedNumber } from "@/app/_landing/animated-number";
import { DASH } from "@/app/_landing/format";
import { Reveal, RevealFallback, RevealRow } from "@/app/_landing/reveal";
import { cachedCodeDescriptions } from "@/lib/public/cached-code-descriptions";
import type { CodeDescriptions } from "@/lib/public/code-descriptions";
import {
  codesOfLevel,
  ICAP_LEVELS,
  LEVEL_NAMES,
  sequenceGroups,
  type NamedCode,
} from "@/lib/public/code-names";

// Rendered per request from the cached descriptions, so the build never reads
// the database (DL-108).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ClarifAI – coding framework",
  description:
    "The codes the ClarifAI study used to describe how upper-secondary students prompted generative AI.",
};

export default async function FrameworkPage() {
  let descriptions: CodeDescriptions = {};
  let failed = false;
  try {
    descriptions = await cachedCodeDescriptions();
  } catch (error) {
    console.error(
      "PUBLIC-CODE-DESCRIPTIONS",
      error instanceof Error ? error.name : "unknown",
    );
    failed = true;
  }

  const sequences = sequenceGroups();
  const counts: [string, string, number][] = [
    ...ICAP_LEVELS.map((level): [string, string, number] => [
      `${LEVEL_NAMES[level]} codes`,
      `#level-${level}`,
      codesOfLevel(level).length,
    ]),
    ["Sequence codes", "#sequence-codes", sequences.flat().length],
  ];

  return (
    <main
      lang="en"
      className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-14 px-5 py-10 sm:px-8 sm:py-16"
    >
      <RevealFallback />
      <header className="flex flex-col gap-3">
        <Reveal>
          <Link
            href="/"
            className="text-sm font-semibold tracking-wide text-muted-foreground hover:text-foreground"
          >
            ClarifAI
          </Link>
        </Reveal>
        <Reveal delay={0.08}>
          <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
            Coding framework
          </h1>
        </Reveal>
        <Reveal delay={0.16}>
          <p className="max-w-2xl text-lg text-muted-foreground">
            The codes used to describe the students&apos; prompts to Gemini. The
            prompt codes follow the passive, active and constructive levels of
            ICAP (Chi and Wylie, 2014). The sequence codes describe patterns
            that span several prompts in a chat.
          </p>
        </Reveal>
        <Reveal delay={0.24}>
          <Link href="/" className="font-medium underline underline-offset-4">
            See the study results
          </Link>
        </Reveal>
        {failed ? (
          <p className="text-muted-foreground">
            The descriptions can&apos;t be shown right now. Try again later.
          </p>
        ) : null}
      </header>

      <nav
        aria-label="Codes per level"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
      >
        {counts.map(([label, href, count], order) => (
          <Reveal key={href} delay={0.3 + order * 0.07}>
            <a
              href={href}
              className="block h-full rounded-xl bg-muted/60 px-4 py-3 transition-colors hover:bg-muted"
            >
              <span className="block text-sm text-muted-foreground">
                {label}
              </span>
              <span className="mt-1 block font-heading text-3xl font-semibold tabular-nums">
                <AnimatedNumber value={count} format="count" />
              </span>
            </a>
          </Reveal>
        ))}
      </nav>

      <section aria-labelledby="prompt-codes" className="flex flex-col gap-8">
        <Reveal>
          <h2 id="prompt-codes" className="font-heading text-2xl font-semibold">
            Prompt codes
          </h2>
          <p className="mt-1 max-w-2xl text-muted-foreground">
            A prompt could get several codes. Prompts the framework does not
            cover had separate codes, which are not listed here.
          </p>
        </Reveal>
        {ICAP_LEVELS.map((level) => (
          <Reveal key={level} amount={0.1} className="flex flex-col gap-3">
            <h3
              id={`level-${level}`}
              className="scroll-mt-6 font-heading text-lg font-semibold"
            >
              {LEVEL_NAMES[level]} ({level})
            </h3>
            <CodeTable
              labelledBy={`level-${level}`}
              groups={[codesOfLevel(level)]}
              descriptions={descriptions}
            />
          </Reveal>
        ))}
      </section>

      <section aria-labelledby="sequence-codes" className="flex flex-col gap-6">
        <Reveal amount={0.1} className="flex flex-col gap-6">
          <h2
            id="sequence-codes"
            className="scroll-mt-6 font-heading text-2xl font-semibold"
          >
            Sequence codes
          </h2>
          <CodeTable
            labelledBy="sequence-codes"
            groups={sequences}
            descriptions={descriptions}
          />
        </Reveal>
      </section>
    </main>
  );
}

function CodeTable({
  labelledBy,
  groups,
  descriptions,
}: {
  labelledBy: string;
  // Each group is its own table body, set apart from the next.
  groups: NamedCode[][];
  descriptions: CodeDescriptions;
}) {
  // Rows slide in one after another across the whole table.
  const firstIndex = groups.map((_, group) =>
    groups.slice(0, group).reduce((sum, codes) => sum + codes.length, 0),
  );

  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      <table aria-labelledby={labelledBy} className="w-full text-left text-sm">
        <thead className="text-muted-foreground">
          <tr>
            <th scope="col" className="w-14 px-4 py-3 font-normal">
              Code
            </th>
            <th scope="col" className="w-[32%] px-4 py-3 font-normal">
              Name
            </th>
            <th scope="col" className="px-4 py-3 font-normal">
              Description
            </th>
          </tr>
        </thead>
        {groups.map((codes, group) => (
          <tbody
            key={codes[0]?.code}
            className="border-t [&:not(:first-of-type)]:border-t-8 [&:not(:first-of-type)]:border-muted"
          >
            {codes.map(({ code, name }, row) => (
              <RevealRow
                key={code}
                index={firstIndex[group] + row}
                className="border-t align-top transition-colors first:border-t-0 hover:bg-muted/40"
              >
                <th scope="row" className="px-4 py-3 font-semibold">
                  {code}
                </th>
                <td className="px-4 py-3 font-medium">{name}</td>
                <td className="px-4 py-3 whitespace-pre-line">
                  {descriptions[code] ?? (
                    <>
                      <span
                        aria-hidden="true"
                        className="text-muted-foreground"
                      >
                        {DASH}
                      </span>
                      <span className="sr-only">No description yet</span>
                    </>
                  )}
                </td>
              </RevealRow>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
