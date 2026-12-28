import { describe, expect, it } from "vitest";

import type {
  DevelopmentLesson,
  StudentDevelopment,
} from "@/lib/admin/student-development";

import { passiveShare } from "./passive-share";

// Unless given, every code is taken to sit on a prompt of its own, and every
// prompt to have a P, A or C code.
const coded = (
  P: number,
  A: number,
  C: number,
  {
    codedPrompts = P + A + C,
    passivePrompts = P,
    prompts = codedPrompts,
  }: { codedPrompts?: number; passivePrompts?: number; prompts?: number } = {},
): DevelopmentLesson => ({
  state: "coded",
  counts: { P, A, C },
  codedPrompts,
  passivePrompts,
  prompts,
});
const uncoded: DevelopmentLesson = { state: "uncoded" };
const none: DevelopmentLesson = { state: "noTranscript" };

function student(
  participantCode: string,
  ai: DevelopmentLesson[],
): StudentDevelopment {
  // Researcher coding is set apart from the AI's, so a test fails if it is used.
  const researcher = [
    coded(9, 0, 0),
    coded(9, 0, 0),
    coded(9, 0, 0),
    coded(9, 0, 0),
  ];
  return {
    participantCode,
    lessons: { AI: ai, R1: researcher, R2: researcher },
    reflectionWords: {},
  };
}

// Student 1 prompts a lot and is mostly passive; student 2 prompts little.
const students = [
  student("1", [
    coded(8, 2, 0),
    coded(6, 2, 2),
    coded(4, 4, 2),
    coded(2, 4, 4),
  ]),
  student("2", [coded(0, 1, 1), uncoded, coded(0, 1, 1), none]),
  // Only NA codes, so no share in lesson 1, and no AI coding after it.
  student("3", [coded(0, 0, 0), none, none, none]),
];

describe("passiveShare", () => {
  it("averages each student's share per lesson", () => {
    const result = passiveShare(students, "codes", "mean", "all");

    expect(result.lessons.map((lesson) => lesson.students)).toEqual([
      2, 1, 2, 1,
    ]);
    // Lesson 1: (80 % + 0 %) / 2. Student 3 has no P, A or C code.
    expect(result.lessons[0].share).toBeCloseTo(0.4);
    expect(result.lessons[0].studentShares).toEqual([0.8, 0]);
    expect(result.lessons[0].total).toBe(12);
    expect(result.lessons[0].codedPrompts).toBe(12);
    // Lesson 2: only student 1, 6 of 10.
    expect(result.lessons[1].share).toBeCloseTo(0.6);
  });

  it("pools all codes when asked, so students with more codes weigh more", () => {
    const result = passiveShare(students, "codes", "pooled", "all");
    // Lesson 1: 8 P of 12 codes.
    expect(result.lessons[0].share).toBeCloseTo(8 / 12);
  });

  it("pools each student's two lessons before and after the reflections", () => {
    const result = passiveShare(students, "codes", "mean", "all");

    // Pre: student 1 has 14 P of 20, student 2 has 0 of 2.
    expect(result.pre.studentShares).toEqual([0.7, 0]);
    expect(result.pre.studentCounts).toEqual([
      { passive: 14, total: 20 },
      { passive: 0, total: 2 },
    ]);
    expect(result.pre.share).toBeCloseTo(0.35);
    expect(result.pre.passive).toBe(14);
    expect(result.pre.total).toBe(22);
    // Post: student 1 has 6 P of 20, student 2 has 0 of 2.
    expect(result.post.share).toBeCloseTo(0.15);
    expect(result.change).toBeCloseTo(-0.2);

    const pooled = passiveShare(students, "codes", "pooled", "all");
    expect(pooled.pre.share).toBeCloseTo(14 / 22);
    expect(pooled.post.share).toBeCloseTo(6 / 22);
  });

  it("can keep only students with AI coding in all four lessons", () => {
    const result = passiveShare(students, "codes", "mean", "allFour");

    expect(result.lessons.map((lesson) => lesson.students)).toEqual([
      1, 1, 1, 1,
    ]);
    expect(result.pre.share).toBeCloseTo(0.7);
    expect(result.post.share).toBeCloseTo(0.3);
  });

  it("counts prompts with a P, A or C code, which can carry several codes", () => {
    const result = passiveShare(
      [
        student("1", [
          coded(2, 1, 1, { codedPrompts: 3 }),
          coded(1, 0, 0, { codedPrompts: 1 }),
          none,
          none,
        ]),
        // A lesson with only NA codes has no such prompt.
        student("2", [
          coded(0, 0, 0, { codedPrompts: 0 }),
          coded(0, 2, 0, { codedPrompts: 1 }),
          none,
          none,
        ]),
      ],
      "codes",
      "mean",
      "all",
    );

    expect(result.lessons[0]).toMatchObject({ total: 4, codedPrompts: 3 });
    expect(result.lessons[1]).toMatchObject({ total: 3, codedPrompts: 2 });
    expect(result.pre).toMatchObject({
      students: 2,
      total: 7,
      codedPrompts: 5,
    });
  });

  it("gives statistics for pre and post and pairs each student with themself", () => {
    const result = passiveShare(
      [
        ...students,
        // Only pre, so in the pre figures but not in the paired change.
        student("4", [coded(1, 1, 0), none, none, none]),
      ],
      "codes",
      "mean",
      "all",
    );

    // Pre shares 0.7, 0 and 0.5.
    expect(result.statistics.pre.median).toBeCloseTo(0.5);
    expect(result.statistics.pre.sd).toBeCloseTo(0.360555, 5);
    // Post shares 0.3 and 0.
    expect(result.statistics.post.median).toBeCloseTo(0.15);
    // Student 1 went from 70 % to 30 %; student 2 stayed at 0 %.
    expect(result.statistics.change).toMatchObject({
      students: 2,
      down: 1,
      same: 1,
      up: 0,
    });
    expect(result.statistics.change.mean).toBeCloseTo(-0.2);
    // Student 4 has no post codes, so no pair, and no participant codes leak out.
    expect(result.pairedCounts).toEqual([
      { pre: { passive: 14, total: 20 }, post: { passive: 6, total: 20 } },
      { pre: { passive: 0, total: 2 }, post: { passive: 0, total: 2 } },
    ]);
  });

  it("clusters the pooled figure's interval by student", () => {
    const mean = passiveShare(students, "codes", "mean", "all").statistics.pre;
    const pooled = passiveShare(students, "codes", "pooled", "all").statistics
      .pre;

    // The spread among students is the same; the interval is not.
    expect(pooled.sd).toBe(mean.sd);
    expect(pooled.se).not.toBeCloseTo(mean.se ?? 0);
    const share = 14 / 22;
    const centre =
      ((pooled.interval?.[0] ?? 0) + (pooled.interval?.[1] ?? 0)) / 2;
    expect(centre).toBeCloseTo(share);
  });

  it("names who each figure and the paired tests rest on, sorted by number", () => {
    const more = [
      ...students,
      // 50 % before and after.
      student("10", [coded(1, 1, 0), none, coded(1, 1, 0), none]),
      // 50 % down to 0 %, and 0 % up to 100 %.
      student("9", [coded(1, 0, 1), none, coded(0, 1, 1), none]),
      student("11", [coded(0, 1, 0), none, coded(1, 0, 0), none]),
    ];
    const result = passiveShare(more, "codes", "mean", "all");

    // Student 3 has only NA codes, so no share and no code here.
    expect(result.lessons[0].participantCodes).toEqual([
      "1",
      "2",
      "9",
      "10",
      "11",
    ]);
    expect(result.lessons[1].participantCodes).toEqual(["1"]);
    expect(result.pre.participantCodes).toEqual(
      result.lessons[0].participantCodes,
    );
    expect(result.participants).toEqual({
      paired: ["1", "2", "9", "10", "11"],
      changed: ["1", "9", "11"],
      down: ["1", "9"],
      same: ["2", "10"],
      up: ["11"],
    });
    const { change } = result.statistics;
    expect([change.down, change.same, change.up]).toEqual([2, 2, 1]);
    expect(change.wilcoxon?.n).toBe(3);

    const allFour = passiveShare(more, "codes", "mean", "allFour");
    expect(allFour.pre.participantCodes).toEqual(["1"]);
    expect(allFour.participants.paired).toEqual(["1"]);
  });

  it("splits all students into those with and without all four lessons", () => {
    const all = passiveShare(students, "codes", "mean", "all");
    const allFour = passiveShare(students, "codes", "mean", "allFour");
    const rest = passiveShare(students, "codes", "mean", "notAllFour");

    // Student 1 has all four; student 2 misses lessons 2 and 4, and student 3,
    // with only NA codes in lesson 1, has no share anywhere.
    expect(rest.lessons.map((lesson) => lesson.participantCodes)).toEqual([
      ["2"],
      [],
      ["2"],
      [],
    ]);
    for (const [index, lesson] of all.lessons.entries()) {
      expect(
        allFour.lessons[index].students + rest.lessons[index].students,
      ).toBe(lesson.students);
      expect(
        [
          ...allFour.lessons[index].participantCodes,
          ...rest.lessons[index].participantCodes,
        ].sort(),
      ).toEqual([...lesson.participantCodes].sort());
    }
    // Student 2 stays at 0 % from pre to post.
    expect(rest.pre.share).toBe(0);
    expect(rest.participants.paired).toEqual(["2"]);
    expect(rest.statistics.change.same).toBe(1);
  });

  it("has no share or change without P, A or C codes", () => {
    const result = passiveShare([students[2]], "codes", "mean", "all");

    expect(result.lessons[0]).toEqual({
      share: null,
      students: 0,
      passive: 0,
      total: 0,
      codedPrompts: 0,
      studentShares: [],
      studentCounts: [],
      participantCodes: [],
    });
    expect(result.change).toBeNull();
    expect(result.pairedCounts).toEqual([]);
  });
});

describe("passiveShare of prompts", () => {
  const promptStudents = [
    student("1", [
      coded(2, 1, 0, { prompts: 5 }),
      coded(1, 1, 1, { prompts: 5 }),
      coded(0, 1, 0, { prompts: 4 }),
      coded(1, 0, 0, { prompts: 6 }),
    ]),
    // Only NA in lesson 1, and two P codes on one prompt in lesson 3.
    student("2", [
      coded(0, 0, 0, { prompts: 3 }),
      none,
      coded(2, 0, 0, { passivePrompts: 1, prompts: 2 }),
      uncoded,
    ]),
  ];

  it("counts prompts with a P code out of every prompt, NA-only lessons too", () => {
    const result = passiveShare(promptStudents, "prompts", "mean", "all");

    // Student 2 has no P, A or C code in lesson 1 but still has three prompts.
    expect(result.lessons[0]).toMatchObject({
      students: 2,
      passive: 2,
      total: 8,
      studentShares: [0.4, 0],
    });
    expect(result.lessons[0].share).toBeCloseTo(0.2);
    expect(result.lessons[2].studentShares).toEqual([0, 0.5]);
    expect(
      passiveShare(promptStudents, "codes", "mean", "all").lessons[0].students,
    ).toBe(1);

    const pooled = passiveShare(promptStudents, "prompts", "pooled", "all");
    expect(pooled.lessons[0].share).toBeCloseTo(2 / 8);
  });

  it("pools each student's prompts before and after and pairs them", () => {
    const result = passiveShare(promptStudents, "prompts", "mean", "all");

    // Pre: 3 of 10 and 0 of 3. Post: 1 of 10 and 1 of 2.
    expect(result.pre.studentCounts).toEqual([
      { passive: 3, total: 10 },
      { passive: 0, total: 3 },
    ]);
    expect(result.pre.share).toBeCloseTo(0.15);
    expect(result.post.share).toBeCloseTo(0.3);
    expect(result.change).toBeCloseTo(0.15);
    expect(result.pairedCounts).toEqual([
      { pre: { passive: 3, total: 10 }, post: { passive: 1, total: 10 } },
      { pre: { passive: 0, total: 3 }, post: { passive: 1, total: 2 } },
    ]);
    expect(result.statistics.change).toMatchObject({
      students: 2,
      down: 1,
      same: 0,
      up: 1,
    });

    const pooled = passiveShare(promptStudents, "prompts", "pooled", "all");
    expect(pooled.pre.share).toBeCloseTo(3 / 13);
    expect(pooled.post.share).toBeCloseTo(2 / 12);
  });

  it("does not depend on the A and C codes", () => {
    const shifted = [
      student("1", [
        coded(2, 0, 3, { codedPrompts: 5, prompts: 5 }),
        coded(1, 2, 0, { codedPrompts: 3, prompts: 5 }),
        none,
        none,
      ]),
    ];
    expect(
      passiveShare(shifted, "prompts", "mean", "all").pre.studentCounts,
    ).toEqual(
      passiveShare(promptStudents, "prompts", "mean", "allFour").pre
        .studentCounts,
    );
  });

  it("can keep only students with AI coding in all four lessons", () => {
    const result = passiveShare(promptStudents, "prompts", "mean", "allFour");

    expect(result.pre.students).toBe(1);
    expect(result.pre.share).toBeCloseTo(0.3);
    expect(result.post.share).toBeCloseTo(0.1);
  });
});
