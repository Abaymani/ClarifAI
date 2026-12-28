"use client";

import { useState, type ReactNode } from "react";

import { AnimatedNumber } from "@/app/_landing/animated-number";
import {
  DASH,
  formatCount,
  formatP,
  formatPointsInterval,
  formatStatistic,
  formatUnsignedPoints,
  plural,
} from "@/app/_landing/format";
import { PassiveChart } from "@/app/_landing/passive-chart";
import { Reveal } from "@/app/_landing/reveal";
import { SegmentedControl } from "@/app/admin/(portal)/segmented-control";
import type { PassiveAggregation } from "@/lib/admin/passive-share";
import type {
  PublicPassiveStudents,
  PublicPeriod,
  PublicStatistics,
} from "@/lib/public/statistics";

const AGGREGATIONS: Record<PassiveAggregation, string> = {
  mean: "Each student's share counts equally.",
  pooled: "All prompts are pooled, so students who prompt more weigh more.",
};
const SELECTIONS: Record<PublicPassiveStudents, string> = {
  all: "Every student with an AI-coded transcript in the lesson, so who is included can differ between lessons.",
  allFour:
    "Only students with AI-coded transcripts in all four lessons, so every figure rests on the same students.",
};

export function PassiveSection({
  passive,
}: {
  passive: PublicStatistics["passive"];
}) {
  const [aggregation, setAggregation] = useState<PassiveAggregation>("mean");
  // The same students in every lesson by default, so the chart shows a change
  // in behaviour rather than in who is included (DL-102).
  const [selection, setSelection] = useState<PublicPassiveStudents>("allFour");
  const result = passive[aggregation][selection];
  const { paired } = result;

  return (
    <section aria-labelledby="passive" className="flex flex-col gap-5">
      <Reveal className="flex flex-col gap-5">
        <div>
          <h2 id="passive" className="font-heading text-2xl font-semibold">
            Passive prompting
          </h2>
          <p className="mt-1 max-w-2xl text-muted-foreground">
            The share of each student&apos;s prompts that show at least one
            passive behaviour, as coded by the AI.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
            <SegmentedControl
              label="Average"
              value={aggregation}
              onChange={setAggregation}
              options={[
                ["mean", "Per student"],
                ["pooled", "Pooled"],
              ]}
            />
            <SegmentedControl
              label="Students"
              value={selection}
              onChange={setSelection}
              options={[
                ["all", "All"],
                ["allFour", "Students with all four transcripts"],
              ]}
            />
          </div>
          <p className="max-w-3xl text-sm text-muted-foreground">
            {AGGREGATIONS[aggregation]} {SELECTIONS[selection]}
          </p>
        </div>
      </Reveal>

      {/* Its own trigger, so the line rises when the chart itself is on screen. */}
      <Reveal amount={0.4} className="rounded-2xl border bg-card p-4 sm:p-6">
        <dl className="flex flex-wrap items-end gap-x-8 gap-y-3">
          <Period
            label="Pre-intervention"
            sub="Lessons 1–2"
            period={result.pre}
          />
          <Period
            label="Post-intervention"
            sub="Lessons 3–4"
            period={result.post}
          />
          <div>
            <dt className="text-sm text-muted-foreground">Change</dt>
            <dd className="font-heading text-4xl font-semibold tabular-nums">
              <AnimatedNumber value={result.change} format="points" />
            </dd>
          </div>
        </dl>
        <figure className="mt-4">
          {/* Below this width the chart's labels shrink past reading size, so
              phones scroll it sideways instead. */}
          <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <div className="min-w-[34rem]">
              <PassiveChart lessons={result.lessons} />
            </div>
          </div>
          <figcaption className="mt-1 text-sm text-muted-foreground">
            Each dot is a student; the line is the group. n is the number of
            students with an AI-coded transcript in the lesson.
          </figcaption>
        </figure>
      </Reveal>

      <div className="flex flex-col gap-3">
        <Reveal>
          <h3 className="font-heading text-lg font-semibold">
            Change per student
          </h3>
          <p className="max-w-3xl text-sm text-muted-foreground">
            The {plural(paired.students, "student", "students")} with AI-coded
            transcripts both pre- and post-intervention, each compared with
            themselves.
            {aggregation === "pooled"
              ? " Based on the students' own shares, so the mean change can differ from the pooled change above."
              : result.pre.students !== paired.students ||
                  result.post.students !== paired.students
                ? " The mean change can differ from the change above, which includes every student in each period."
                : null}
          </p>
        </Reveal>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Figure
            order={0}
            label="Mean change"
            value={<AnimatedNumber value={paired.mean} format="points" />}
            details={[
              `95% CI ${formatPointsInterval(paired.interval)}`,
              `SD ${formatUnsignedPoints(paired.sd)}`,
            ]}
          />
          <Figure
            order={1}
            label="Paired t-test"
            value={
              paired.t === null || paired.df === null ? (
                DASH
              ) : (
                <>
                  t({formatCount(paired.df)}) ={" "}
                  <AnimatedNumber value={paired.t} format="statistic" />
                </>
              )
            }
            details={[
              formatP(paired.p),
              <>
                Cohen&apos;s d<sub>z</sub> = {formatStatistic(paired.dz)}
              </>,
            ]}
          />
          <Figure
            order={2}
            label="Wilcoxon signed-rank test"
            value={
              paired.wilcoxon === null ? (
                DASH
              ) : (
                <>
                  z ={" "}
                  <AnimatedNumber
                    value={paired.wilcoxon.z}
                    format="statistic"
                  />
                </>
              )
            }
            details={
              paired.wilcoxon === null
                ? []
                : [
                    formatP(paired.wilcoxon.p),
                    <>
                      r<sub>rb</sub> ={" "}
                      {formatStatistic(paired.wilcoxon.rankBiserial)}
                    </>,
                  ]
            }
          />
          <Figure
            order={3}
            label="Students"
            value={
              <>
                <AnimatedNumber value={paired.down} format="count" /> down ·{" "}
                <AnimatedNumber value={paired.up} format="count" /> up
              </>
            }
            details={[`${formatCount(paired.same)} unchanged`]}
          />
        </div>
      </div>
    </section>
  );
}

function Period({
  label,
  sub,
  period,
}: {
  label: string;
  sub: string;
  period: PublicPeriod;
}) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">
        <span className="font-medium text-foreground">{label}</span> · {sub}
      </dt>
      <dd className="flex items-baseline gap-2">
        <span className="font-heading text-4xl font-semibold tabular-nums">
          <AnimatedNumber value={period.share} format="share" />
        </span>
        <span className="text-sm text-muted-foreground tabular-nums">
          n = {formatCount(period.students)}
        </span>
      </dd>
    </div>
  );
}

function Figure({
  order,
  label,
  value,
  details,
}: {
  // Its place in the row, so the four come in one after another.
  order: number;
  label: string;
  value: ReactNode;
  details: ReactNode[];
}) {
  return (
    <Reveal delay={order * 0.08} className="rounded-xl bg-muted/60 px-4 py-3">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-xl font-semibold tabular-nums">{value}</p>
      {details.map((detail, index) => (
        <p key={index} className="text-sm text-muted-foreground tabular-nums">
          {detail}
        </p>
      ))}
    </Reveal>
  );
}
