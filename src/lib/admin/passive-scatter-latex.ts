// pgfplots scatter plots of each student's passive share against how much it rests
// on, for the researchers' report: pre alone (DL-092) and pre and post joined per
// student (DL-093), for the share of codes or of prompts (DL-099); and the page's
// chart per lesson (DL-101, DL-103). They hold counts only, never participant codes.
import type {
  PassiveAggregation,
  PassiveFigure,
  PassiveMeasure,
  PassiveStudents,
} from "@/lib/admin/passive-share";
import type {
  PairedChange,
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
  // Caption and note pieces for the figure per lesson.
  lessonsName: string;
  lessonDot: string;
  lessonPooled: string;
  lessonN: string;
  testStudents: string;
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
      notAllFour:
        "students without AI coding in all four lessons and with P, A or C codes in lessons 1 and 2",
    },
    pairedSelection: {
      all: "all students with P, A or C codes both in lessons 1 and 2 and in lessons 3 and 4",
      allFour:
        "students with AI coding in all four lessons and P, A or C codes both in lessons 1 and 2 and in lessons 3 and 4",
      notAllFour:
        "students without AI coding in all four lessons and with P, A or C codes both in lessons 1 and 2 and in lessons 3 and 4",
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
      notAllFour:
        "students without AI coding in all four lessons and with P, A or C codes in the lesson",
    },
    pooledLine: "100 * all P codes / all P + A + C codes",
    lessonsName: "Share of Passive Behaviours per Lesson",
    lessonDot:
      "one student's share of passive behaviours among their coded behaviours in the lesson",
    lessonPooled: "all passive behaviours over all coded behaviours",
    lessonN: "students with coded behaviours in the lesson",
    testStudents: "with coded behaviours both before and after",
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
      notAllFour:
        "students with AI coding in lessons 1 and 2 but not in all four lessons",
    },
    pairedSelection: {
      all: "all students with AI coding both in lessons 1 and 2 and in lessons 3 and 4",
      allFour: "students with AI coding in all four lessons",
      notAllFour:
        "students with AI coding both in lessons 1 and 2 and in lessons 3 and 4, but not in all four lessons",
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
      notAllFour:
        "students with AI coding in the lesson but not in all four lessons",
    },
    pooledLine: "100 * all prompts with a P code / all prompts",
    lessonsName: "Share of Prompts With a Passive Behaviour per Lesson",
    lessonDot:
      "one student's share of their prompts in the lesson with a passive behaviour",
    lessonPooled: "all prompts with a passive behaviour over all prompts",
    lessonN: "students with AI coding in the lesson",
    testStudents: "with AI coding both before and after",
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

// The page's chart per lesson as an APA figure (DL-101, DL-103): a dot per
// student and the group's share joined by a line, with n under each lesson, the
// two reflections between the lessons and the pre/post Wilcoxon test above.
export function passiveLessonsLatex(
  lessons: readonly Pick<
    PassiveFigure,
    "share" | "students" | "studentCounts"
  >[],
  change: Pick<PairedChange, "students" | "wilcoxon">,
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
            percent: 100 * share,
            share: (100 * share).toFixed(2),
          },
        ],
  );
  const ticks = lessons
    .map(
      ({ students }, index) =>
        String.raw`{Lesson ${index + 1}\\$n = ${students}$}`,
    )
    .join(", ");
  const among: Record<PassiveStudents, string> = {
    all: "",
    allFour: ", among those with AI coding in all four lessons",
    notAllFour: ", among those without AI coding in all four lessons",
  };
  const n = `$n$ is the number of ${text.lessonN}${among[selection]}.`;
  const line =
    aggregation === "mean"
      ? "the mean of the students' shares"
      : `the group's pooled share, ${text.lessonPooled}`;
  const { wilcoxon } = change;
  const tested = `${change.students} ${change.students === 1 ? "student" : "students"} ${text.testStudents}`;
  const test =
    wilcoxon === null
      ? ""
      : ` The $p$ value is from a Wilcoxon signed-rank test of each student's share before the first reflection (lessons 1--2) against after it (lessons 3--4), with each student's ${text.column} from the two lessons pooled, for the ${tested}.`;

  return [
    text.lessonsTitle,
    `% Students: ${text.lessonSelection[selection]}.`,
    "% Dots: one row per student and lesson, with x the lesson spread sideways so",
    "% equal shares stay visible, where",
    ...text.columns,
    aggregation === "mean"
      ? "% Line: the mean of the students' shares in each lesson."
      : `% Line: the pooled share in each lesson, ${text.pooledLine}.`,
    wilcoxon === null
      ? "% p: none, since no student's share changed between lessons 1-2 and 3-4."
      : `% p: Wilcoxon signed-rank test of lessons 1-2 against 3-4 for the ${tested}, ${wilcoxon.n} of them with a change; unchanged students are left out.`,
    "% The shaded lessons come after the first reflection.",
    PREAMBLE,
    String.raw`\begin{figure}[htbp]`,
    String.raw`  \centering`,
    String.raw`  \caption{${text.lessonsName}}`,
    String.raw`  \label{${text.label}-lessons}`,
    String.raw`  \begin{tikzpicture}`,
    String.raw`    \begin{axis}[`,
    String.raw`      width=0.9\linewidth,`,
    String.raw`      height=6.5cm,`,
    String.raw`      xmin=0.5, xmax=4.5,`,
    String.raw`      ymin=0, ymax=100,`,
    // The period headings and the test sit above the plot.
    String.raw`      clip=false,`,
    String.raw`      axis lines*=left,`,
    String.raw`      xtick={1,2,3,4},`,
    `      xticklabels={${ticks}},`,
    String.raw`      xticklabel style={align=center},`,
    String.raw`      major x tick style={draw=none},`,
    String.raw`      ytick={0,25,50,75,100},`,
    String.raw`      ymajorgrids,`,
    String.raw`      grid style={black!12},`,
    `      ylabel={${text.ylabel}},`,
    String.raw`    ]`,
    String.raw`      \fill[black, fill opacity=0.06] (axis cs:2.5,0) rectangle (axis cs:4.5,100);`,
    // Named under the lesson labels, where no share label can reach them; xticklabel
    // cs places them along the axis from 0 to 1, past the tick labels.
    ...[2.5, 3.5].flatMap((x, index) => {
      const along = (x - 0.5) / 4;
      return [
        String.raw`      \draw[densely dashed, black!55] (axis cs:${x},100) -- (xticklabel cs:${along},2pt);`,
        String.raw`      \node[anchor=north, font=\footnotesize, black!75] at (xticklabel cs:${along},3pt) {Reflection ${index + 1}};`,
      ];
    }),
    String.raw`      \addplot[only marks, mark=*, mark size=1.6pt,`,
    String.raw`        mark options={fill=black, fill opacity=0.2, draw opacity=0}]`,
    String.raw`        table[x=x, y=share, row sep=\\] {`,
    String.raw`      lesson x ${text.column} passive share \\`,
    ...dots,
    String.raw`    };`,
    // Dashed across a lesson without students, as on the page.
    ...lineRuns(points).map(({ dashed, points }) => {
      const style = dashed ? "black, very thick, dashed" : "black, very thick";
      return String.raw`      \addplot[forget plot, ${style}] coordinates {${coordinates(points)}};`;
    }),
    String.raw`      \addplot[only marks, mark=*, mark size=2.8pt,`,
    String.raw`        mark options={fill=black, draw=white, line width=0.8pt}]`,
    `        coordinates {${coordinates(points)}};`,
    ...shareLabels(points),
    String.raw`      \node[anchor=south, font=\small, yshift=12pt] (pre) at (axis cs:1.5,100) {Pre-intervention};`,
    String.raw`      \node[anchor=south, font=\small, yshift=12pt] (post) at (axis cs:3.5,100) {Post-intervention};`,
    String.raw`    \end{axis}`,
    ...(wilcoxon === null
      ? []
      : [
          String.raw`    \draw ([yshift=2pt]pre.north) -- ++(0,5pt)`,
          String.raw`      -| node[pos=0.25, above, font=\small] {${pValue(wilcoxon.p)}}`,
          String.raw`      ([yshift=2pt]post.north);`,
        ]),
    String.raw`  \end{tikzpicture}`,
    "",
    String.raw`  \begin{minipage}{0.9\linewidth}`,
    String.raw`    \footnotesize\raggedright`,
    ...wrap(
      String.raw`\textit{Note.} Each grey dot is ${text.lessonDot}, and the black line joins ${line}; ${n} Dashed lines mark the reflection sessions at the end of lessons 2 and 3.${test}`,
      "    ",
    ),
    String.raw`  \end{minipage}`,
    String.raw`\end{figure}`,
    "",
  ].join("\n");
}

// The same sideways spread as the dots in the page's chart, in lessons: up to
// 11 steps of 1.6 px either side, where a lesson is 145 px wide.
function spread(rank: number): number {
  return ((((rank * 37) % 23) - 11) * 1.6) / 145;
}

type LinePoint = { lesson: number; percent: number; share: string };

function coordinates(points: readonly LinePoint[]): string {
  return points.map(({ lesson, share }) => `(${lesson},${share})`).join(" ");
}

// Each share in whole percent, just right of its lesson's dots so it hides no
// student, and below when the line rises from there, so the line does not run
// through it. Near 0 % it stays above, clear of the axis; near 100 % it reaches
// above the plot, under the period headings, which sit high enough for it.
function shareLabels(points: readonly LinePoint[]): string[] {
  return points.map(({ lesson, percent }, index) => {
    const next = points[index + 1];
    const rising = next !== undefined && next.percent > percent;
    const below = rising && percent >= 10;
    const y = (percent + (below ? -1.5 : 1.5)).toFixed(2);
    const anchor = below ? "north west" : "south west";
    return String.raw`      \node[anchor=${anchor}, font=\small\bfseries, inner sep=1pt] at (axis cs:${(lesson + 0.14).toFixed(2)},${y}) {${Math.round(percent)}\,\%};`;
  });
}

// APA style: no leading zero. Math mode, since a text-mode < prints as ¡ in the
// default font encoding.
function pValue(p: number): string {
  return p < 0.001 ? "$p < .001$" : `$p = ${p.toFixed(3).replace(/^0/, "")}$`;
}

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

// Breaks a paragraph into indented lines of about 80 characters.
function wrap(text: string, indent: string): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line && indent.length + line.length + word.length + 1 > 80) {
      lines.push(indent + line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  return [...lines, indent + line];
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
