import { describe, expect, it } from "vitest";

import {
  passiveLessonsLatex,
  passivePrePostScatterLatex,
  passiveScatterLatex,
} from "./passive-scatter-latex";

const students = [
  { passive: 7, total: 10 },
  { passive: 0, total: 3 },
  { passive: 2, total: 3 },
];

describe("passiveScatterLatex", () => {
  it("gives each student's codes and share as a pgfplots table, by codes", () => {
    const latex = passiveScatterLatex(students, "codes", "all");

    expect(latex).toContain(
      [
        String.raw`      codes passive share \\`,
        String.raw`      3 0 0.00 \\`,
        String.raw`      3 2 66.67 \\`,
        String.raw`      10 7 70.00 \\`,
        String.raw`    };`,
      ].join("\n"),
    );
    expect(latex).toContain(String.raw`table[x=codes, y=share, row sep=\\]`);
  });

  it("states n and which students it rests on", () => {
    expect(passiveScatterLatex(students, "codes", "all")).toContain(
      "% n = 3: all students with P, A or C codes in lessons 1 and 2.",
    );
    expect(passiveScatterLatex(students, "codes", "allFour")).toContain(
      "% n = 3: students with AI coding in all four lessons",
    );
    expect(passiveScatterLatex(students, "codes", "all")).toContain(
      "($n = 3$)",
    );
  });

  it("labels the axes and escapes LaTeX's special characters", () => {
    const latex = passiveScatterLatex(students, "codes", "all");

    expect(latex).toContain(
      "xlabel={Number of behaviour codes (lessons 1--2)}",
    );
    expect(latex).toContain(String.raw`ylabel={Passive behaviours (\%)}`);
    expect(latex).toContain("ymin=0, ymax=100");
    // Only comments may hold an unescaped percent sign.
    for (const line of latex.split("\n")) {
      if (!line.startsWith("%")) expect(line).not.toMatch(/(?<!\\)%/);
    }
  });
});

const pairs = [
  { pre: { passive: 7, total: 10 }, post: { passive: 3, total: 12 } },
  { pre: { passive: 0, total: 3 }, post: { passive: 1, total: 4 } },
  { pre: { passive: 0, total: 3 }, post: { passive: 0, total: 2 } },
];

describe("passivePrePostScatterLatex", () => {
  it("gives each student's pre and post codes on one row, by codes", () => {
    const latex = passivePrePostScatterLatex(pairs, "codes", "all");

    expect(latex).toContain(
      [
        String.raw`    precodes prepassive preshare postcodes postpassive postshare \\`,
        String.raw`    3 0 0.00 2 0 0.00 \\`,
        String.raw`    3 0 0.00 4 1 25.00 \\`,
        String.raw`    10 7 70.00 12 3 25.00 \\`,
        String.raw`  }\passiveprepost`,
      ].join("\n"),
    );
  });

  it("draws a line from each pre point to its post point and marks both", () => {
    const latex = passivePrePostScatterLatex(pairs, "codes", "all");

    expect(latex).toContain(
      String.raw`quiver={u=\thisrow{postcodes}-\thisrow{precodes},`,
    );
    expect(latex).toContain(
      String.raw`v=\thisrow{postshare}-\thisrow{preshare}}`,
    );
    expect(latex).toContain(
      String.raw`table[x=postcodes, y=postshare] {\passiveprepost};`,
    );
    expect(latex).toContain(String.raw`\addlegendentry{Pre (lessons 1--2)}`);
    expect(latex).toContain(String.raw`\addlegendentry{Post (lessons 3--4)}`);
    expect(latex).toContain(String.raw`\label{fig:passive-pre-post}`);
  });

  it("states n and which students it rests on", () => {
    expect(passivePrePostScatterLatex(pairs, "codes", "all")).toContain(
      "% n = 3: all students with P, A or C codes both in lessons 1 and 2 and in lessons 3 and 4.",
    );
    expect(passivePrePostScatterLatex(pairs, "codes", "allFour")).toContain(
      "% n = 3: students with AI coding in all four lessons",
    );
    expect(passivePrePostScatterLatex(pairs, "codes", "all")).toContain(
      "($n = 3$)",
    );
  });

  it("escapes LaTeX's special characters outside comments", () => {
    const latex = passivePrePostScatterLatex(pairs, "codes", "all");

    expect(latex).toContain(String.raw`ylabel={Passive behaviours (\%)}`);
    for (const line of latex.split("\n")) {
      if (!line.startsWith("%")) expect(line).not.toMatch(/(?<!\\)%/);
    }
  });
});

describe("the share of prompts", () => {
  it("puts prompts on x and keeps its own names apart from the codes", () => {
    const latex = passiveScatterLatex(students, "prompts", "all");

    expect(latex).toContain(
      [
        String.raw`      prompts passive share \\`,
        String.raw`      3 0 0.00 \\`,
        String.raw`      3 2 66.67 \\`,
        String.raw`      10 7 70.00 \\`,
      ].join("\n"),
    );
    expect(latex).toContain(String.raw`table[x=prompts, y=share, row sep=\\]`);
    expect(latex).toContain("xlabel={Number of prompts (lessons 1--2)}");
    expect(latex).toContain(
      String.raw`ylabel={Prompts with a passive behaviour (\%)}`,
    );
    expect(latex).toContain(
      "% passive = prompts with at least one P code, share = 100 * passive / prompts.",
    );
    expect(latex).toContain(
      "% n = 3: all students with AI coding in lessons 1 and 2.",
    );
    expect(latex).toContain(String.raw`\label{fig:passive-prompts-pre}`);
    expect(latex).not.toContain("codes");
  });

  it("joins each student's pre and post prompts under their own table name", () => {
    const latex = passivePrePostScatterLatex(pairs, "prompts", "allFour");

    expect(latex).toContain(
      [
        String.raw`    preprompts prepassive preshare postprompts postpassive postshare \\`,
        String.raw`    3 0 0.00 2 0 0.00 \\`,
      ].join("\n"),
    );
    expect(latex).toContain(
      String.raw`quiver={u=\thisrow{postprompts}-\thisrow{preprompts},`,
    );
    expect(latex).toContain(
      String.raw`table[x=postprompts, y=postshare] {\passivepromptsprepost};`,
    );
    expect(latex).toContain(
      "% n = 3: students with AI coding in all four lessons.",
    );
    expect(latex).toContain(String.raw`\label{fig:passive-prompts-pre-post}`);
    for (const line of latex.split("\n")) {
      if (!line.startsWith("%")) expect(line).not.toMatch(/(?<!\\)%/);
    }
  });
});

const lessons = [
  {
    share: 0.35,
    students: 2,
    studentCounts: [
      { passive: 7, total: 10 },
      { passive: 0, total: 3 },
    ],
  },
  { share: 2 / 3, students: 1, studentCounts: [{ passive: 2, total: 3 }] },
  { share: null, students: 0, studentCounts: [] },
  { share: 0.25, students: 1, studentCounts: [{ passive: 1, total: 4 }] },
];

const change = {
  students: 2,
  wilcoxon: {
    n: 2,
    wPlus: 0,
    wMinus: 3,
    z: -1.34,
    p: 0.1797,
    rankBiserial: -1,
  },
};

// The note is broken into lines, so compare its words.
const words = (latex: string) => latex.replace(/\s+/g, " ");

describe("passiveLessonsLatex", () => {
  it("gives a dot per student and lesson, sorted by share and spread sideways", () => {
    const latex = passiveLessonsLatex(lessons, change, "codes", "mean", "all");

    expect(latex).toContain(
      [
        String.raw`      lesson x codes passive share \\`,
        String.raw`      1 0.879 3 0 0.00 \\`,
        String.raw`      1 1.033 10 7 70.00 \\`,
        String.raw`      2 1.879 3 2 66.67 \\`,
        String.raw`      4 3.879 4 1 25.00 \\`,
        String.raw`    };`,
      ].join("\n"),
    );
    expect(latex).toContain(String.raw`table[x=x, y=share, row sep=\\]`);
  });

  it("joins the group's shares, dashed across a lesson without students", () => {
    const latex = passiveLessonsLatex(lessons, change, "codes", "mean", "all");

    expect(latex).toContain(
      String.raw`\addplot[forget plot, black, very thick] coordinates {(1,35.00) (2,66.67)};`,
    );
    expect(latex).toContain(
      String.raw`\addplot[forget plot, black, very thick, dashed] coordinates {(2,66.67) (4,25.00)};`,
    );
    expect(latex).toContain(
      "        coordinates {(1,35.00) (2,66.67) (4,25.00)};",
    );
  });

  it("labels each share in whole percent beside its dots, off the line", () => {
    const latex = passiveLessonsLatex(lessons, change, "codes", "mean", "all");
    const label = (anchor: string, at: string, text: string) =>
      String.raw`\node[anchor=${anchor}, font=\small\bfseries, inner sep=1pt] at (axis cs:${at}) {${text}\,\%};`;

    // Below where the line rises, above where it falls and at the last lesson.
    expect(latex).toContain(label("north west", "1.14,33.50", "35"));
    expect(latex).toContain(label("south west", "2.14,68.17", "67"));
    expect(latex).toContain(label("south west", "4.14,26.50", "25"));
  });

  it("keeps labels above near 0 % and lets them rise past 100 %", () => {
    const latex = passiveLessonsLatex(
      [0.05, 0.5, 0.95, 0.2].map((share) => ({
        share,
        students: 1,
        studentCounts: [{ passive: 1, total: 1 }],
      })),
      change,
      "codes",
      "mean",
      "all",
    );

    expect(latex).toContain(
      String.raw`[anchor=south west, font=\small\bfseries, inner sep=1pt] at (axis cs:1.14,6.50) {5\,\%}`,
    );
    expect(latex).toContain(
      String.raw`[anchor=north west, font=\small\bfseries, inner sep=1pt] at (axis cs:2.14,48.50) {50\,\%}`,
    );
    expect(latex).toContain(
      String.raw`[anchor=south west, font=\small\bfseries, inner sep=1pt] at (axis cs:3.14,96.50) {95\,\%}`,
    );
    expect(latex).toContain(
      String.raw`[anchor=south west, font=\small\bfseries, inner sep=1pt] at (axis cs:4.14,21.50) {20\,\%}`,
    );
  });

  it("draws one solid line when no lesson is missing", () => {
    const latex = passiveLessonsLatex(
      [lessons[0], lessons[1], lessons[1], lessons[3]],
      change,
      "codes",
      "mean",
      "all",
    );

    expect(latex).toContain(
      String.raw`\addplot[forget plot, black, very thick] coordinates {(1,35.00) (2,66.67) (3,66.67) (4,25.00)};`,
    );
    expect(latex).not.toContain("very thick, dashed");
  });

  it("puts each lesson's n under it", () => {
    expect(
      passiveLessonsLatex(lessons, change, "codes", "mean", "all"),
    ).toContain(
      String.raw`xticklabels={{Lesson 1\\$n = 2$}, {Lesson 2\\$n = 1$}, {Lesson 3\\$n = 0$}, {Lesson 4\\$n = 1$}},`,
    );
  });

  it("is laid out in APA style, with the title above and a note below", () => {
    const latex = passiveLessonsLatex(lessons, change, "codes", "mean", "all");
    const order = [
      String.raw`\caption{Share of Passive Behaviours per Lesson}`,
      String.raw`\label{fig:passive-lessons}`,
      String.raw`\begin{tikzpicture}`,
      String.raw`\end{tikzpicture}`,
      String.raw`\begin{minipage}{0.9\linewidth}`,
      String.raw`\textit{Note.}`,
      String.raw`\end{figure}`,
    ].map((part) => latex.indexOf(part));

    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("marks the reflections and the periods before and after them", () => {
    const latex = passiveLessonsLatex(lessons, change, "codes", "mean", "all");

    expect(latex).toContain(
      String.raw`\fill[black, fill opacity=0.06] (axis cs:2.5,0) rectangle (axis cs:4.5,100);`,
    );
    // Between the lessons, named under the lesson labels.
    for (const [x, along, name] of [
      ["2.5", "0.5", "Reflection 1"],
      ["3.5", "0.75", "Reflection 2"],
    ]) {
      expect(latex).toContain(
        String.raw`\draw[densely dashed, black!55] (axis cs:${x},100) -- (xticklabel cs:${along},2pt);`,
      );
      expect(latex).toContain(
        `[anchor=north, font=\\footnotesize, black!75] at (xticklabel cs:${along},3pt) {${name}};`,
      );
    }
    expect(latex).toContain("(pre) at (axis cs:1.5,100) {Pre-intervention};");
    expect(latex).toContain("(post) at (axis cs:3.5,100) {Post-intervention};");
    expect(words(latex)).toContain(
      "Dashed lines mark the reflection sessions at the end of lessons 2 and 3.",
    );
  });

  it("joins the periods with the Wilcoxon test's p in APA style", () => {
    const latex = passiveLessonsLatex(lessons, change, "codes", "mean", "all");

    expect(latex).toContain(
      [
        String.raw`    \end{axis}`,
        String.raw`    \draw ([yshift=2pt]pre.north) -- ++(0,5pt)`,
        String.raw`      -| node[pos=0.25, above, font=\small] {$p = .180$}`,
        String.raw`      ([yshift=2pt]post.north);`,
      ].join("\n"),
    );
    expect(words(latex)).toContain(
      "The $p$ value is from a Wilcoxon signed-rank test of each student's share before the first reflection (lessons 1--2) against after it (lessons 3--4), with each student's codes from the two lessons pooled, for the 2 students with coded behaviours both before and after.",
    );
    expect(latex).toContain(
      "% p: Wilcoxon signed-rank test of lessons 1-2 against 3-4 for the 2 students with coded behaviours both before and after, 2 of them with a change; unchanged students are left out.",
    );

    const small = passiveLessonsLatex(
      lessons,
      { students: 1, wilcoxon: { ...change.wilcoxon, n: 1, p: 0.0004 } },
      "codes",
      "mean",
      "all",
    );
    expect(small).toContain("{$p < .001$}");
    expect(words(small)).toContain(
      "for the 1 student with coded behaviours both before and after.",
    );
  });

  it("leaves the test out when no student's share changed", () => {
    const latex = passiveLessonsLatex(
      lessons,
      { students: 2, wilcoxon: null },
      "codes",
      "mean",
      "all",
    );

    expect(latex).not.toContain("pre.north");
    expect(latex).not.toContain("Wilcoxon");
    expect(latex).toContain(
      "% p: none, since no student's share changed between lessons 1-2 and 3-4.",
    );
    expect(latex).toContain("{Pre-intervention};");
  });

  it("says whether the line is the mean or the pooled share", () => {
    const mean = passiveLessonsLatex(lessons, change, "codes", "mean", "all");
    const pooled = passiveLessonsLatex(
      lessons,
      change,
      "codes",
      "pooled",
      "all",
    );

    expect(words(mean)).toContain(
      String.raw`\textit{Note.} Each grey dot is one student's share of passive behaviours among their coded behaviours in the lesson, and the black line joins the mean of the students' shares; $n$ is the number of students with coded behaviours in the lesson. Dashed`,
    );
    expect(mean).toContain(
      "% Line: the mean of the students' shares in each lesson.",
    );
    expect(words(pooled)).toContain(
      "the black line joins the group's pooled share, all passive behaviours over all coded behaviours;",
    );
    expect(pooled).toContain(
      "% Line: the pooled share in each lesson, 100 * all P codes / all P + A + C codes.",
    );
  });

  it("says which students it rests on", () => {
    expect(
      passiveLessonsLatex(lessons, change, "codes", "mean", "all"),
    ).toContain("% Students: all students with P, A or C codes in the lesson.");
    const allFour = passiveLessonsLatex(
      lessons,
      change,
      "codes",
      "mean",
      "allFour",
    );
    expect(allFour).toContain(
      "% Students: students with AI coding in all four lessons and P, A or C codes in the lesson.",
    );
    expect(words(allFour)).toContain(
      "students with coded behaviours in the lesson, among those with AI coding in all four lessons. Dashed",
    );
  });

  it("says when it rests on the students without all four lessons", () => {
    const codes = passiveLessonsLatex(
      lessons,
      change,
      "codes",
      "mean",
      "notAllFour",
    );
    expect(codes).toContain(
      "% Students: students without AI coding in all four lessons and with P, A or C codes in the lesson.",
    );
    expect(words(codes)).toContain(
      "students with coded behaviours in the lesson, among those without AI coding in all four lessons. Dashed",
    );

    const prompts = passiveLessonsLatex(
      lessons,
      change,
      "prompts",
      "mean",
      "notAllFour",
    );
    expect(prompts).toContain(
      "% Students: students with AI coding in the lesson but not in all four lessons.",
    );
    expect(passiveScatterLatex(students, "prompts", "notAllFour")).toContain(
      "% n = 3: students with AI coding in lessons 1 and 2 but not in all four lessons.",
    );
  });

  it("labels the axes, escapes LaTeX's special characters and keeps lines short", () => {
    const latex = passiveLessonsLatex(
      lessons,
      change,
      "codes",
      "pooled",
      "allFour",
    );

    expect(latex).toContain(String.raw`ylabel={Passive behaviours (\%)}`);
    expect(latex).toContain("ymin=0, ymax=100");
    for (const line of latex.split("\n")) {
      if (!line.startsWith("%")) expect(line).not.toMatch(/(?<!\\)%/);
    }
    const note = latex.slice(latex.indexOf(String.raw`\textit{Note.}`));
    for (const line of note.split("\n")) {
      expect(line.length).toBeLessThanOrEqual(80);
    }
  });

  it("has its own names for the share of prompts", () => {
    const latex = passiveLessonsLatex(
      lessons,
      change,
      "prompts",
      "pooled",
      "all",
    );

    expect(latex).toContain(
      String.raw`      lesson x prompts passive share \\`,
    );
    expect(latex).toContain(
      String.raw`ylabel={Prompts with a passive behaviour (\%)}`,
    );
    expect(latex).toContain(
      "% Students: all students with AI coding in the lesson.",
    );
    expect(latex).toContain(
      "% Line: the pooled share in each lesson, 100 * all prompts with a P code / all prompts.",
    );
    expect(latex).toContain(
      String.raw`\caption{Share of Prompts With a Passive Behaviour per Lesson}`,
    );
    expect(words(latex)).toContain(
      String.raw`\textit{Note.} Each grey dot is one student's share of their prompts in the lesson with a passive behaviour, and the black line joins the group's pooled share, all prompts with a passive behaviour over all prompts; $n$ is the number of students with AI coding in the lesson.`,
    );
    expect(words(latex)).toContain(
      "with each student's prompts from the two lessons pooled, for the 2 students with AI coding both before and after.",
    );
    expect(latex).toContain(String.raw`\label{fig:passive-prompts-lessons}`);
    expect(latex).not.toContain("codes");
    for (const line of latex.split("\n")) {
      if (!line.startsWith("%")) expect(line).not.toMatch(/(?<!\\)%/);
    }
  });
});
