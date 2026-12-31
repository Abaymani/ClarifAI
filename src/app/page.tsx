import type { Metadata } from "next";
import Link from "next/link";

import { AgreementSection } from "@/app/_landing/agreement-section";
import { AnimatedNumber } from "@/app/_landing/animated-number";
import { formatDate } from "@/app/_landing/format";
import { PassiveSection } from "@/app/_landing/passive-section";
import { Reveal } from "@/app/_landing/reveal";
import { cachedPublicStatistics } from "@/lib/public/cached-statistics";
import type { StoredPublicStatistics } from "@/lib/public/statistics";

// Rendered per request from the cached snapshot, so the build never reads the
// database (DL-102).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ClarifAI – study results",
  description:
    "Aggregate results from the ClarifAI study on how upper-secondary students prompt generative AI in project work.",
};

export default async function Home() {
  let statistics: StoredPublicStatistics | null = null;
  let failed = false;
  try {
    statistics = await cachedPublicStatistics();
  } catch (error) {
    console.error(
      "PUBLIC-STATISTICS",
      error instanceof Error ? error.name : "unknown",
    );
    failed = true;
  }

  return (
    <main
      lang="en"
      className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-14 px-5 py-10 sm:px-8 sm:py-16"
    >
      {/* Without JavaScript nothing would reveal the blocks, so show them. */}
      <noscript>
        <style>
          {"[data-reveal]{opacity:1!important;transform:none!important}"}
        </style>
      </noscript>
      <header className="flex flex-col gap-3">
        <Reveal>
          <p className="text-sm font-semibold tracking-wide text-muted-foreground">
            ClarifAI
          </p>
        </Reveal>
        <Reveal delay={0.08}>
          <h1 className="max-w-3xl font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
            How students prompt generative AI in project work
          </h1>
        </Reveal>
        <Reveal delay={0.16}>
          <p className="max-w-2xl text-lg text-muted-foreground">
            ClarifAI helps upper-secondary students reflect on how they use
            generative AI. Students built their own Arduino projects with help
            from Google Gemini, handed in their chats after each of four
            lessons, and reflected on them with ClarifAI after lessons 2 and 3.
          </p>
        </Reveal>
      </header>

      {statistics ? (
        <>
          <Overview overview={statistics.overview} />
          <PassiveSection passive={statistics.passive} />
          {statistics.agreement ? (
            <AgreementSection agreement={statistics.agreement} />
          ) : null}
          <Methods />
          <Reveal>
            <footer className="border-t pt-6 text-sm text-muted-foreground">
              Figures published {formatDate(statistics.publishedAt)}.
            </footer>
          </Reveal>
        </>
      ) : (
        <p className="text-muted-foreground">
          {failed
            ? "The results can't be shown right now. Try again later."
            : "The results will appear here once they are published."}
        </p>
      )}
    </main>
  );
}

function Overview({
  overview,
}: {
  overview: StoredPublicStatistics["overview"];
}) {
  const figures: [string, number][] = [
    ["Participants", overview.participants],
    ["Transcripts", overview.transcripts],
    ["Prompts analysed", overview.prompts],
    ["Reflection sessions", overview.reflectionSessions],
    ["Reflection questions answered", overview.reflectionTasks],
  ];
  return (
    <section aria-label="The data">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {figures.map(([label, value], order) => (
          <Reveal
            key={label}
            delay={0.2 + order * 0.07}
            className="rounded-xl bg-muted/60 px-4 py-3"
          >
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-heading text-3xl font-semibold tabular-nums">
              <AnimatedNumber value={value} format="count" />
            </dd>
          </Reveal>
        ))}
      </dl>
    </section>
  );
}

function Methods() {
  return (
    <Reveal>
      <section aria-labelledby="methods" className="flex flex-col gap-3">
        <h2 id="methods" className="font-heading text-lg font-semibold">
          About the figures
        </h2>
        <ul className="flex max-w-3xl list-disc flex-col gap-1.5 pl-5 text-sm text-muted-foreground">
          <li>
            Reflection questions answered counts the questions about a concrete
            example from the student&apos;s own chat. General questions, and
            those for students who did not use Gemini, are not counted.
          </li>
          <li>
            Each student prompt was coded with a framework of passive (P),
            active (A) and constructive (C) behaviours based on ICAP (Chi and
            Wylie, 2014), with separate codes for prompts the framework does not
            cover. The{" "}
            <Link
              href="/framework"
              className="font-medium text-foreground underline underline-offset-4"
            >
              coding framework
            </Link>{" "}
            lists the P, A and C codes and the sequence codes.
          </li>
          <li>
            Passive prompting is the share of a student&apos;s prompts with at
            least one P code. Prompts with no code, or only codes the framework
            does not cover, count as not passive.
          </li>
          <li>
            Pre-intervention covers the chats from lessons 1 and 2, written
            before the first reflection; post-intervention covers lessons 3 and
            4. There was no control group, so a change cannot be attributed to
            ClarifAI alone.
          </li>
          <li>
            The interval for the mean change uses the t distribution. The
            Wilcoxon test leaves out unchanged students and uses the normal
            approximation with a correction for ties but none for continuity.
          </li>
          <li>
            Pooled κ follows De Vries et al. (2008). Each pair is compared on
            the transcripts both coders coded, and codes outside P, A and C are
            not compared. Intervals are 95% bootstrap intervals over transcripts
            (2,000 resamples), and the labels follow Landis and Koch (1977).
            Human 1 and Human 2 coded without seeing the AI&apos;s coding.
          </li>
        </ul>
      </section>
    </Reveal>
  );
}
