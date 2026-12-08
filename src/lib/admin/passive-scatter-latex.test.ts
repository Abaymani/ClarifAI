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

// The caption is broken into lines, so compare its words.
const words = (latex: string) => latex.replace(/\s+/g, " ");

describe("passiveLessonsLatex", () => {
  it("gives a dot per student and lesson, sorted by share and spread sideways", () => {
    const latex = passiveLessonsLatex(lessons, "codes", "mean", "all");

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
    const latex = passiveLessonsLatex(lessons, "codes", "mean", "all");

    expect(latex).toContain(
      String.raw`\addplot[forget plot, black, thick] coordinates {(1,35.00) (2,66.67)};`,
    );
    expect(latex).toContain(
      String.raw`\addplot[forget plot, black, thick, dashed] coordinates {(2,66.67) (4,25.00)};`,
    );
    // Labelled in whole percent, as on the page.
    expect(latex).toContain(
      [
        String.raw`      lesson share label \\`,
        String.raw`      1 35.00 35 \\`,
        String.raw`      2 66.67 67 \\`,
        String.raw`      4 25.00 25 \\`,
        String.raw`    };`,
      ].join("\n"),
    );
    expect(latex).toContain(
      String.raw`nodes near coords={\pgfplotspointmeta\,\%}`,
    );
  });

  it("draws one solid line when no lesson is missing", () => {
    const latex = passiveLessonsLatex(
      [lessons[0], lessons[1], lessons[1], lessons[3]],
      "codes",
      "mean",
      "all",
    );

    expect(latex).toContain(
      String.raw`\addplot[forget plot, black, thick] coordinates {(1,35.00) (2,66.67) (3,66.67) (4,25.00)};`,
    );
    expect(latex).not.toContain("dashed");
  });

  it("puts each lesson's n under it", () => {
    expect(passiveLessonsLatex(lessons, "codes", "mean", "all")).toContain(
      String.raw`xticklabels={{Lesson 1\\$n = 2$}, {Lesson 2\\$n = 1$}, {Lesson 3\\$n = 0$}, {Lesson 4\\$n = 1$}},`,
    );
  });

  it("says whether the line is the mean or the pooled share", () => {
    const mean = passiveLessonsLatex(lessons, "codes", "mean", "all");
    const pooled = passiveLessonsLatex(lessons, "codes", "pooled", "all");

    expect(words(mean)).toContain(
      String.raw`\caption{Share of passive behaviours per lesson. Each dot is one student's share of passive behaviours among their coded behaviours in the lesson, and the line joins the mean of the students' shares; $n$ is the number of students with coded behaviours in the lesson.}`,
    );
    expect(mean).toContain(
      "% Line: the mean of the students' shares in each lesson.",
    );
    expect(words(pooled)).toContain(
      "the line joins the group's pooled share, all passive behaviours over all coded behaviours;",
    );
    expect(pooled).toContain(
      "% Line: the pooled share in each lesson, 100 * all P codes / all P + A + C codes.",
    );
  });

  it("says which students it rests on", () => {
    expect(passiveLessonsLatex(lessons, "codes", "mean", "all")).toContain(
      "% Students: all students with P, A or C codes in the lesson.",
    );
    const allFour = passiveLessonsLatex(lessons, "codes", "mean", "allFour");
    expect(allFour).toContain(
      "% Students: students with AI coding in all four lessons and P, A or C codes in the lesson.",
    );
    expect(words(allFour)).toContain(
      "students with coded behaviours in the lesson, among those with AI coding in all four lessons.}",
    );
  });

  it("labels the axes and escapes LaTeX's special characters", () => {
    const latex = passiveLessonsLatex(lessons, "codes", "pooled", "allFour");

    expect(latex).toContain(String.raw`ylabel={Passive behaviours (\%)}`);
    expect(latex).toContain("ymin=0, ymax=100");
    expect(latex).toContain(String.raw`\label{fig:passive-lessons}`);
    for (const line of latex.split("\n")) {
      if (!line.startsWith("%")) expect(line).not.toMatch(/(?<!\\)%/);
    }
  });

  it("has its own names for the share of prompts", () => {
    const latex = passiveLessonsLatex(lessons, "prompts", "pooled", "all");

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
    expect(words(latex)).toContain(
      String.raw`\caption{Share of prompts with a passive behaviour per lesson. Each dot is one student's share of their prompts in the lesson with a passive behaviour, and the line joins the group's pooled share, all prompts with a passive behaviour over all prompts; $n$ is the number of students with AI coding in the lesson.}`,
    );
    expect(latex).toContain(String.raw`\label{fig:passive-prompts-lessons}`);
    expect(latex).not.toContain("codes");
    for (const line of latex.split("\n")) {
      if (!line.startsWith("%")) expect(line).not.toMatch(/(?<!\\)%/);
    }
  });
});
