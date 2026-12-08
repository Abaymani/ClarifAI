// pgfplots scatter plots of each student's passive share against how much it rests
// on, for the researchers' report: pre alone (DL-092) and pre and post joined per
// student (DL-093), for the share of codes or of prompts (DL-099); and the page's
// chart per lesson (DL-101). They hold counts only, never participant codes.
import type {
  PassiveAggregation,
  PassiveFigure,
  PassiveMeasure,
  PassiveStudents,
} from "@/lib/admin/passive-share";
import type {
  StudentCounts,
  StudentPair,
} from "@/lib/admin/passive-statistics";

type MeasureText = {
  // The table column with what the share is taken of.
  column: string;
  ylabel: string;
  preTitle: string[];
  pairedTitle: string[];
  columns: string[];
  preSelection: Record<PassiveStudents, string>;
  pairedSelection: Record<PassiveStudents, string>;
  preXLabel: string;
  pairedXLabel: string;
  preCaption: (n: number) => string[];
  pairedCaption: (n: number) => string[];
  // Kept apart, so both measures' figures can sit in one report.
  label: string;
  pairedTable: string;
  lessonsTitle: string;
  lessonSelection: Record<PassiveStudents, string>;
  pooledLine: string;
  // Caption pieces for the figure per lesson.
  lessonsName: string;
  lessonDot: string;
  lessonPooled: string;
  lessonN: string;
};

const MEASURES: Record<PassiveMeasure, MeasureText> = {
  codes: {
    column: "codes",
    ylabel: String.raw`Passive behaviours (\%)`,
    preTitle: [
      "% Passive behaviours per student before the intervention (lessons 1 and 2),",
      "% from the ClarifAI researcher portal (Andel passivt).",
    ],
    pairedTitle: [
      "% Passive behaviours per student before (lessons 1 and 2) and after (lessons 3",
      "% and 4) the intervention, from the ClarifAI researcher portal (Andel passivt).",
    ],
    columns: [
      "% codes = P + A + C codes (NA not counted), passive = P codes,",
      "% share = 100 * passive / codes.",
    ],
    preSelection: {
      all: "all students with P, A or C codes in lessons 1 and 2",
      allFour:
        "students with AI coding in all four lessons and P, A or C codes in lessons 1 and 2",
    },
    pairedSelection: {
      all: "all students with P, A or C codes both in lessons 1 and 2 and in lessons 3 and 4",
      allFour:
        "students with AI coding in all four lessons and P, A or C codes both in lessons 1 and 2 and in lessons 3 and 4",
    },
    preXLabel: "Number of behaviour codes (lessons 1--2)",
    pairedXLabel: "Number of behaviour codes in the period",
    preCaption: (n) => [
      String.raw`  \caption{Share of passive behaviours per student before the intervention`,
      `    (lessons 1 and 2), against their number of coded behaviours ($n = ${n}$).}`,
    ],
    pairedCaption: (n) => [
      String.raw`  \caption{Share of passive behaviours per student before (lessons 1 and 2)`,
      "    and after (lessons 3 and 4) the intervention, against their number of coded",
      `    behaviours in each period; a line joins each student's two points ($n = ${n}$).}`,
    ],
    label: "fig:passive",
    pairedTable: "passiveprepost",
    lessonsTitle:
      "% Passive behaviours per lesson, from the ClarifAI researcher portal (Andel passivt).",
    lessonSelection: {
      all: "all students with P, A or C codes in the lesson",
      allFour:
        "students with AI coding in all four lessons and P, A or C codes in the lesson",
    },
    pooledLine: "100 * all P codes / all P + A + C codes",
    lessonsName: "Share of passive behaviours per lesson",
    lessonDot:
      "one student's share of passive behaviours among their coded behaviours in the lesson",
    lessonPooled: "all passive behaviours over all coded behaviours",
    lessonN: "students with coded behaviours in the lesson",
  },
  prompts: {
    column: "prompts",
    ylabel: String.raw`Prompts with a passive behaviour (\%)`,
    preTitle: [
      "% Prompts with a passive behaviour per student before the intervention",
      "% (lessons 1 and 2), from the ClarifAI researcher portal (Andel passivt).",
    ],
    pairedTitle: [
      "% Prompts with a passive behaviour per student before (lessons 1 and 2) and",
      "% after (lessons 3 and 4) the intervention, from the ClarifAI researcher portal",
      "% (Andel passivt).",
    ],
    columns: [
      "% prompts = every student prompt in the AI-coded transcripts, coded or not,",
      "% passive = prompts with at least one P code, share = 100 * passive / prompts.",
    ],
    preSelection: {
      all: "all students with AI coding in lessons 1 and 2",
      allFour: "students with AI coding in all four lessons",
    },
    pairedSelection: {
      all: "all students with AI coding both in lessons 1 and 2 and in lessons 3 and 4",
      allFour: "students with AI coding in all four lessons",
    },
    preXLabel: "Number of prompts (lessons 1--2)",
    pairedXLabel: "Number of prompts in the period",
    preCaption: (n) => [
      String.raw`  \caption{Share of prompts with a passive behaviour per student before the`,
      `    intervention (lessons 1 and 2), against their number of prompts ($n = ${n}$).}`,
    ],
    pairedCaption: (n) => [
      String.raw`  \caption{Share of prompts with a passive behaviour per student before (lessons 1`,
      "    and 2) and after (lessons 3 and 4) the intervention, against their number of",
      `    prompts in each period; a line joins each student's two points ($n = ${n}$).}`,
    ],
    label: "fig:passive-prompts",
    pairedTable: "passivepromptsprepost",
    lessonsTitle:
      "% Prompts with a passive behaviour per lesson, from the ClarifAI researcher portal (Andel passivt).",
    lessonSelection: {
      all: "all students with AI coding in the lesson",
      allFour: "students with AI coding in all four lessons",
    },
    pooledLine: "100 * all prompts with a P code / all prompts",
    lessonsName: "Share of prompts with a passive behaviour per lesson",
    lessonDot:
      "one student's share of their prompts in the lesson with a passive behaviour",
    lessonPooled: "all prompts with a passive behaviour over all prompts",
    lessonN: "students with AI coding in the lesson",
  },
};

const PREAMBLE = String.raw`% Needs \usepackage{pgfplots} and \pgfplotsset{compat=1.18} in the preamble.`;

// Translucent marks, so students on the same point show darker.
const PRE_MARKS = [
  String.raw`      \addplot[only marks, mark=*, mark size=2pt,`,
  String.raw`        mark options={fill=black, fill opacity=0.4, draw opacity=0.6}]`,
];

export function passiveScatterLatex(
  students: readonly StudentCounts[],
  measure: PassiveMeasure,
  selection: PassiveStudents,
): string {
  const text = MEASURES[measure];
  const { column } = text;
  const n = students.length;
  // Sorted by counts, so the row order says nothing about participant codes.
  const rows = [...students]
    .sort(byCounts)
    .map((student) => `      ${columns(student)} \\\\`);

  return [
    ...text.preTitle,
    `% n = ${n}: ${text.preSelection[selection]}.`,
    ...text.columns,
    PREAMBLE,
    String.raw`\begin{figure}[htbp]`,
    String.raw`  \centering`,
    String.raw`  \begin{tikzpicture}`,
    ...axis(text.preXLabel, text.ylabel),
    ...PRE_MARKS,
    String.raw`        table[x=${column}, y=share, row sep=\\] {`,
    String.raw`      ${column} passive share \\`,
    ...rows,
    String.raw`    };`,
    String.raw`    \end{axis}`,
    String.raw`  \end{tikzpicture}`,
    ...text.preCaption(n),
    String.raw`  \label{${text.label}-pre}`,
    String.raw`\end{figure}`,
    "",
  ].join("\n");
}

export function passivePrePostScatterLatex(
  pairs: readonly StudentPair[],
  measure: PassiveMeasure,
  selection: PassiveStudents,
): string {
  const text = MEASURES[measure];
  const { column } = text;
  const table = `\\${text.pairedTable}`;
  const n = pairs.length;
  // Sorted by counts, so the row order says nothing about participant codes.
  const rows = [...pairs]
    .sort((a, b) => byCounts(a.pre, b.pre) || byCounts(a.post, b.post))
    .map(({ pre, post }) => `    ${columns(pre)} ${columns(post)} \\\\`);

  return [
    ...text.pairedTitle,
    `% n = ${n}: ${text.pairedSelection[selection]}.`,
    "% The pre columns are lessons 1 and 2 and the post columns lessons 3 and 4, where",
    ...text.columns,
    PREAMBLE,
    String.raw`\begin{figure}[htbp]`,
    String.raw`  \centering`,
    // Read once, since the lines and both sets of marks are drawn from it.
    String.raw`  \pgfplotstableread[row sep=\\]{`,
    String.raw`    pre${column} prepassive preshare post${column} postpassive postshare \\`,
    ...rows,
    String.raw`  }${table}`,
    String.raw`  \begin{tikzpicture}`,
    ...axis(text.pairedXLabel, text.ylabel, [
      String.raw`      legend style={at={(0.5,1.03)}, anchor=south, draw=none,`,
      String.raw`        /tikz/every even column/.append style={column sep=1em}},`,
      String.raw`      legend columns=2,`,
    ]),
    // A quiver plot draws one segment per row, from the pre point to the post point.
    String.raw`      \addplot[forget plot, draw=black!35,`,
    String.raw`        quiver={u=\thisrow{post${column}}-\thisrow{pre${column}},`,
    String.raw`          v=\thisrow{postshare}-\thisrow{preshare}}]`,
    String.raw`        table[x=pre${column}, y=preshare] {${table}};`,
    ...PRE_MARKS,
    String.raw`        table[x=pre${column}, y=preshare] {${table}};`,
    String.raw`      \addlegendentry{Pre (lessons 1--2)}`,
    String.raw`      \addplot[only marks, mark=square, mark size=1.8pt, mark options={thick}]`,
    String.raw`        table[x=post${column}, y=postshare] {${table}};`,
    String.raw`      \addlegendentry{Post (lessons 3--4)}`,
    String.raw`    \end{axis}`,
    String.raw`  \end{tikzpicture}`,
    ...text.pairedCaption(n),
    String.raw`  \label{${text.label}-pre-post}`,
    String.raw`\end{figure}`,
    "",
  ].join("\n");
}

// The page's chart per lesson: a dot per student and the group's share joined
// by a line, with n under each lesson.
export function passiveLessonsLatex(
  lessons: readonly Pick<
    PassiveFigure,
    "share" | "students" | "studentCounts"
  >[],
  measure: PassiveMeasure,
  aggregation: PassiveAggregation,
  selection: PassiveStudents,
): string {
  const text = MEASURES[measure];
  const dots = lessons.flatMap(({ studentCounts }, index) =>
    // Sorted by share, so the row order says nothing about participant codes and
    // students with close shares get spread apart.
    [...studentCounts].sort(byShare).map((student, rank) => {
      const lesson = index + 1;
      const x = (lesson + spread(rank)).toFixed(3);
      return `      ${lesson} ${x} ${columns(student)} \\\\`;
    }),
  );
  const points = lessons.flatMap(({ share }, index) =>
    share === null
      ? []
      : [
          {
            lesson: index + 1,
            share: (100 * share).toFixed(2),
            label: Math.round(100 * share),
          },
        ],
  );
  const ticks = lessons
    .map(
      ({ students }, index) =>
        String.raw`{Lesson ${index + 1}\\$n = ${students}$}`,
    )
    .join(", ");
  const n = `$n$ is the number of ${text.lessonN}${
    selection === "allFour"
      ? ", among those with AI coding in all four lessons"
      : ""
  }.`;
  const line =
    aggregation === "mean"
      ? "the mean of the students' shares"
      : `the group's pooled share, ${text.lessonPooled}`;

  return [
    text.lessonsTitle,
    `% Students: ${text.lessonSelection[selection]}.`,
    "% Dots: one row per student and lesson, with x the lesson spread sideways so",
    "% equal shares stay visible, where",
    ...text.columns,
    aggregation === "mean"
      ? "% Line: the mean of the students' shares in each lesson."
      : `% Line: the pooled share in each lesson, ${text.pooledLine}.`,
    PREAMBLE,
    String.raw`\begin{figure}[htbp]`,
    String.raw`  \centering`,
    String.raw`  \begin{tikzpicture}`,
    String.raw`    \begin{axis}[`,
    String.raw`      width=0.9\linewidth,`,
    String.raw`      height=6cm,`,
    String.raw`      xmin=0.5, xmax=4.5,`,
    String.raw`      xtick={1,2,3,4},`,
    `      xticklabels={${ticks}},`,
    String.raw`      xticklabel style={align=center},`,
    String.raw`      major x tick style={draw=none},`,
    `      ylabel={${text.ylabel}},`,
    String.raw`      ymin=0, ymax=100,`,
    String.raw`      ytick={0,25,50,75,100},`,
    String.raw`      ymajorgrids,`,
    String.raw`    ]`,
    String.raw`      \addplot[only marks, mark=*, mark size=1.5pt,`,
    String.raw`        mark options={fill=black, fill opacity=0.25, draw opacity=0}]`,
    String.raw`        table[x=x, y=share, row sep=\\] {`,
    String.raw`      lesson x ${text.column} passive share \\`,
    ...dots,
    String.raw`    };`,
    // Dashed across a lesson without students, as on the page.
    ...lineRuns(points).map(({ dashed, points }) => {
      const style = dashed ? "black, thick, dashed" : "black, thick";
      const coordinates = points
        .map(({ lesson, share }) => `(${lesson},${share})`)
        .join(" ");
      return String.raw`      \addplot[forget plot, ${style}] coordinates {${coordinates}};`;
    }),
    String.raw`      \addplot[only marks, mark=*, mark size=2.5pt,`,
    String.raw`        mark options={fill=black, draw=white, line width=0.8pt},`,
    String.raw`        point meta=explicit symbolic,`,
    String.raw`        nodes near coords={\pgfplotspointmeta\,\%},`,
    String.raw`        every node near coord/.append style={anchor=south west, font=\small,`,
    String.raw`          fill=white, fill opacity=0.8, text opacity=1, inner sep=1.5pt}]`,
    String.raw`        table[x=lesson, y=share, meta=label, row sep=\\] {`,
    String.raw`      lesson share label \\`,
    ...points.map(
      ({ lesson, share, label }) => `      ${lesson} ${share} ${label} \\\\`,
    ),
    String.raw`    };`,
    String.raw`    \end{axis}`,
    String.raw`  \end{tikzpicture}`,
    ...wrap(
      String.raw`\caption{${text.lessonsName}. Each dot is ${text.lessonDot}, and the line joins ${line}; ${n}}`,
    ),
    String.raw`  \label{${text.label}-lessons}`,
    String.raw`\end{figure}`,
    "",
  ].join("\n");
}

// The same sideways spread as the dots in the page's chart, in lessons: up to
// 11 steps of 1.6 px either side, where a lesson is 145 px wide.
function spread(rank: number): number {
  return ((((rank * 37) % 23) - 11) * 1.6) / 145;
}

type LinePoint = { lesson: number; share: string };

function lineRuns(
  points: readonly LinePoint[],
): { dashed: boolean; points: LinePoint[] }[] {
  const runs: { dashed: boolean; points: LinePoint[] }[] = [];
  for (let i = 1; i < points.length; i++) {
    const dashed = points[i].lesson - points[i - 1].lesson > 1;
    const last = runs.at(-1);
    if (last && !last.dashed && !dashed) last.points.push(points[i]);
    else runs.push({ dashed, points: [points[i - 1], points[i]] });
  }
  return runs;
}

// Breaks a caption into lines of about 80 characters, indented under \caption.
function wrap(caption: string): string[] {
  const lines: string[] = [];
  let line = " ";
  for (const word of caption.split(" ")) {
    if (line.length + word.length + 1 > 80 && line.trim()) {
      lines.push(line);
      line = "   ";
    }
    line += ` ${word}`;
  }
  return [...lines, line];
}

function axis(
  xlabel: string,
  ylabel: string,
  extra: readonly string[] = [],
): string[] {
  return [
    String.raw`    \begin{axis}[`,
    String.raw`      width=0.9\linewidth,`,
    String.raw`      height=6cm,`,
    `      xlabel={${xlabel}},`,
    `      ylabel={${ylabel}},`,
    String.raw`      xmin=0,`,
    String.raw`      ymin=0, ymax=100,`,
    String.raw`      ytick={0,25,50,75,100},`,
    String.raw`      grid=major,`,
    ...extra,
    String.raw`    ]`,
  ];
}

function byCounts(a: StudentCounts, b: StudentCounts): number {
  return a.total - b.total || a.passive - b.passive;
}

function byShare(a: StudentCounts, b: StudentCounts): number {
  return a.passive * b.total - b.passive * a.total || byCounts(a, b);
}

function columns({ passive, total }: StudentCounts): string {
  return `${total} ${passive} ${((100 * passive) / total).toFixed(2)}`;
}
