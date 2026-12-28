"use client";

import { useMemo, useState, type ReactNode } from "react";

import { CopyTextButton } from "@/app/admin/(portal)/copy-text-button";
import { LEVEL_COLOURS } from "@/app/admin/(portal)/development/development-chart";
import { ParticipantCodes } from "@/app/admin/(portal)/participant-codes";
import { PassiveStatistics } from "@/app/admin/(portal)/passive/passive-statistics-view";
import { SegmentedControl } from "@/app/admin/(portal)/segmented-control";
import { passiveLessonsLatex } from "@/lib/admin/passive-scatter-latex";
import {
  passiveShare,
  type PassiveAggregation,
  type PassiveFigure,
  type PassiveMeasure,
  type PassiveStudents,
} from "@/lib/admin/passive-share";
import type { StudentDevelopment } from "@/lib/admin/student-development";

const PERCENT = new Intl.NumberFormat("sv-SE", {
  style: "percent",
  maximumFractionDigits: 0,
});
// One decimal in the figures and the table, so that pre and post, as shown, add up
// to the change; the chart labels stay whole.
const PRECISE = new Intl.NumberFormat("sv-SE", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const POINTS = new Intl.NumberFormat("sv-SE", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

type MeasureText = {
  description: string;
  pooled: string;
  pooledDescription: string;
  table: string;
  rows: [string, (figure: PassiveFigure) => ReactNode][];
  tableNote: string;
  chartNote: string;
  unit: [one: string, many: string];
};

const MEASURES: Record<PassiveMeasure, MeasureText> = {
  codes: {
    description:
      "P-koder delat med alla P-, A- och C-koder. En prompt kodad P och C räknas som en P och en C, och NA räknas inte.",
    pooled: "Alla koder sammanslagna",
    pooledDescription:
      "Alla P-koder delat med alla koder, så elever med fler koder väger mer.",
    table: "Andel passiva koder per lektion",
    rows: [
      ["Andel passivt", (f) => formatShare(f.share, PRECISE)],
      ["Elever", (f) => <StudentCodes figure={f}>{f.students}</StudentCodes>],
      ["Koder", (f) => String(f.total)],
      ["Promptar", (f) => String(f.codedPrompts)],
    ],
    tableNote:
      "Promptar räknar promptar med minst en P-, A- eller C-kod. En prompt kan ha flera koder, så det kan finnas fler koder än promptar.",
    chartNote: "n är antalet elever med P-, A- eller C-koder i lektionen.",
    unit: ["kod", "koder"],
  },
  prompts: {
    description:
      "Promptar med minst en P-kod delat med alla elevernas promptar i AI-kodade transkript, också promptar utan kod eller med bara NA. Måttet beror inte på A- och C-koderna.",
    pooled: "Alla promptar sammanslagna",
    pooledDescription:
      "Alla promptar med P delat med alla promptar, så elever med fler promptar väger mer.",
    table: "Andel promptar med P per lektion",
    rows: [
      ["Andel passivt", (f) => formatShare(f.share, PRECISE)],
      ["Elever", (f) => <StudentCodes figure={f}>{f.students}</StudentCodes>],
      ["Promptar med P", (f) => String(f.passive)],
      ["Alla promptar", (f) => String(f.total)],
    ],
    tableNote:
      "Promptar med P räknar promptar med minst en P-kod, en gång även om de har flera. Alla promptar räknar också promptar utan kod eller med bara NA-koder.",
    chartNote: "n är antalet elever med AI-kodning i lektionen.",
    unit: ["prompt", "promptar"],
  },
};

const SELECTIONS: Record<PassiveStudents, string> = {
  all: "Alla elever med AI-kodning i lektionen; vilka elever som ingår kan skilja mellan lektionerna.",
  allFour:
    "Bara elever med AI-kodning i alla fyra lektionerna, så varje siffra bygger på samma elever.",
  // The rest of Alla, so the two groups can be compared (DL-105).
  notAllFour:
    "Bara elever som saknar AI-kodning i minst en lektion, alltså resten av Alla, så de kan jämföras med dem som har alla fyra. Vilka elever som ingår kan skilja mellan lektionerna.",
};

export function PassiveShareView({
  students,
}: {
  students: StudentDevelopment[];
}) {
  const [measure, setMeasure] = useState<PassiveMeasure>("codes");
  const [aggregation, setAggregation] = useState<PassiveAggregation>("mean");
  const [selection, setSelection] = useState<PassiveStudents>("all");
  const result = useMemo(
    () => passiveShare(students, measure, aggregation, selection),
    [students, measure, aggregation, selection],
  );
  const text = MEASURES[measure];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <SegmentedControl
          label="Mått"
          value={measure}
          onChange={setMeasure}
          options={[
            ["codes", "Andel passiva koder"],
            ["prompts", "Andel promptar med P"],
          ]}
        />
        <SegmentedControl
          label="Räkna som"
          value={aggregation}
          onChange={setAggregation}
          options={[
            ["mean", "Medel per elev"],
            ["pooled", text.pooled],
          ]}
        />
        <SegmentedControl
          label="Elever"
          value={selection}
          onChange={setSelection}
          options={[
            ["all", "Alla med AI-kodning"],
            ["allFour", "Bara alla fyra lektioner"],
            ["notAllFour", "Inte alla fyra lektioner"],
          ]}
        />
      </div>
      <p className="-mt-2 max-w-3xl text-xs text-muted-foreground">
        {text.description}{" "}
        {aggregation === "mean"
          ? "Varje elevs andel räknas först och sedan medelvärdet, så alla elever väger lika."
          : text.pooledDescription}{" "}
        {SELECTIONS[selection]}
      </p>

      <div className="grid gap-3 sm:grid-cols-3">
        <Tile
          label="Pre-interaktion"
          sub="lektion 1 och 2"
          value={formatShare(result.pre.share, PRECISE)}
          detail={figureDetail(result.pre, text)}
        />
        <Tile
          label="Post-interaktion"
          sub="lektion 3 och 4"
          value={formatShare(result.post.share, PRECISE)}
          detail={figureDetail(result.post, text)}
        />
        <Tile
          label="Förändring"
          sub="från pre till post"
          value={
            result.change === null
              ? "–"
              : `${POINTS.format(result.change * 100)} p.e.`
          }
        />
      </div>

      <PassiveStatistics
        result={result}
        measure={measure}
        aggregation={aggregation}
        selection={selection}
      />

      <figure className="flex flex-col gap-1">
        <PassiveChart lessons={result.lessons} />
        <figcaption className="text-xs text-muted-foreground">
          Prickar är enskilda elever och linjen är gruppen. {text.chartNote}
        </figcaption>
      </figure>
      {result.lessons.some((lesson) => lesson.students > 0) ? (
        <div className="-mt-2 flex flex-col gap-1">
          <CopyTextButton
            text={passiveLessonsLatex(
              result.lessons,
              result.statistics.change,
              measure,
              aggregation,
              selection,
            )}
          >
            Kopiera diagram per lektion (LaTeX)
          </CopyTextButton>
          <p className="max-w-3xl text-xs text-muted-foreground">
            En pgfplots-figur som diagrammet ovan, med måttet, räknesättet och
            eleverna som valts. Bara antal, inga deltagarkoder.
          </p>
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] border-collapse text-sm">
          <caption className="sr-only">{text.table}</caption>
          <thead>
            <tr className="border-b text-muted-foreground">
              <th scope="col" className="py-2 pr-3 text-left font-medium">
                <span className="sr-only">Mått</span>
              </th>
              {["L1", "L2", "L3", "L4", "Pre (L1–2)", "Post (L3–4)"].map(
                (heading) => (
                  <th
                    key={heading}
                    scope="col"
                    className="px-3 py-2 text-right font-medium"
                  >
                    {heading}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {text.rows.map(([label, format]) => (
              <tr key={label} className="border-b last:border-0">
                <th scope="row" className="py-2 pr-3 text-left font-medium">
                  {label}
                </th>
                {[...result.lessons, result.pre, result.post].map(
                  (figure, index) => (
                    <td
                      key={index}
                      className="px-3 py-2 text-right tabular-nums"
                    >
                      {format(figure)}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 max-w-3xl text-xs text-muted-foreground">
          {text.tableNote}
        </p>
      </div>
    </div>
  );
}

function Tile({
  label,
  sub,
  value,
  detail,
}: {
  label: string;
  sub: string;
  value: string;
  detail?: ReactNode;
}) {
  return (
    <div className="rounded-xl border bg-card px-4 py-3">
      <p className="text-sm font-medium">{label}</p>
      <p className="text-xs text-muted-foreground">{sub}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums">{value}</p>
      {detail ? (
        <p className="text-xs text-muted-foreground">{detail}</p>
      ) : null}
    </div>
  );
}

const WIDTH = 640;
const HEIGHT = 210;
const LEFT = 48;
const TOP = 12;
const PLOT_WIDTH = WIDTH - LEFT - 12;
const PLOT_HEIGHT = HEIGHT - TOP - 40;

function PassiveChart({ lessons }: { lessons: PassiveFigure[] }) {
  const x = (index: number) => LEFT + (PLOT_WIDTH * (index + 0.5)) / 4;
  const y = (share: number) => TOP + PLOT_HEIGHT * (1 - share);
  const colour = LEVEL_COLOURS.P;
  const points = lessons.flatMap((lesson, index) =>
    lesson.share === null ? [] : [{ index, share: lesson.share }],
  );

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="w-full max-w-4xl"
      role="img"
      aria-label={lessons
        .map(
          (lesson, index) =>
            `Lektion ${index + 1}: ${formatShare(lesson.share)}, ${studentCount(lesson.students)}`,
        )
        .join(". ")}
    >
      {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
        <g key={tick}>
          <line
            x1={LEFT}
            x2={WIDTH - 12}
            y1={y(tick)}
            y2={y(tick)}
            className="stroke-border"
          />
          <text
            x={LEFT - 6}
            y={y(tick) + 4}
            textAnchor="end"
            className="fill-muted-foreground text-[11px]"
          >
            {PERCENT.format(tick)}
          </text>
        </g>
      ))}

      {lessons.map((lesson, index) => (
        <g key={index}>
          {lesson.studentShares.map((share, student) => (
            <circle
              key={student}
              data-student
              // Spread the dots sideways so students with the same share stay visible.
              cx={x(index) + (((student * 37) % 23) - 11) * 1.6}
              cy={y(share)}
              r={3}
              fill={colour}
              opacity={0.25}
            />
          ))}
          <text
            x={x(index)}
            y={HEIGHT - 20}
            textAnchor="middle"
            className="fill-foreground text-[12px]"
          >
            Lektion {index + 1}
          </text>
          <text
            x={x(index)}
            y={HEIGHT - 5}
            textAnchor="middle"
            className="fill-muted-foreground text-[11px]"
          >
            {"n = "}
            <ParticipantCodes
              codes={lesson.participantCodes}
              render={<tspan className="fill-muted-foreground" />}
            >
              {lesson.students}
            </ParticipantCodes>
          </text>
        </g>
      ))}

      {points.slice(1).map((point, i) => {
        const previous = points[i];
        return (
          <line
            key={point.index}
            x1={x(previous.index)}
            y1={y(previous.share)}
            x2={x(point.index)}
            y2={y(point.share)}
            stroke={colour}
            strokeWidth={2}
            strokeDasharray={
              point.index - previous.index > 1 ? "4 3" : undefined
            }
          />
        );
      })}
      {points.map((point) => (
        <g key={point.index}>
          <circle
            data-group
            cx={x(point.index)}
            cy={y(point.share)}
            r={5}
            fill={colour}
            strokeWidth={2}
            className="stroke-card"
          >
            <title>{`Lektion ${point.index + 1}: ${formatShare(point.share)} passivt, ${studentCount(lessons[point.index].students)}`}</title>
          </circle>
          <text
            x={x(point.index) + 10}
            y={y(point.share) - 8}
            className="fill-foreground text-[12px] font-medium"
          >
            {formatShare(point.share)}
          </text>
        </g>
      ))}
    </svg>
  );
}

function formatShare(
  share: number | null,
  format: Intl.NumberFormat = PERCENT,
): string {
  return share === null ? "–" : format.format(share);
}

function figureDetail(figure: PassiveFigure, text: MeasureText): ReactNode {
  const [one, many] = text.unit;
  return (
    <>
      <StudentCodes figure={figure}>
        {studentCount(figure.students)}
      </StudentCodes>
      {` · ${figure.total} ${figure.total === 1 ? one : many}`}
    </>
  );
}

// A figure's number of students, naming them on hover (DL-104).
function StudentCodes({
  figure,
  children,
}: {
  figure: Pick<PassiveFigure, "participantCodes">;
  children: ReactNode;
}) {
  return (
    <ParticipantCodes codes={figure.participantCodes}>
      {children}
    </ParticipantCodes>
  );
}

function studentCount(count: number): string {
  return `${count} ${count === 1 ? "elev" : "elever"}`;
}
