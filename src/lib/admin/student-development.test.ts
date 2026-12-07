import { describe, expect, it } from "vitest";

import type { AgreementSessionInput } from "@/lib/admin/coder-agreement";
import type { LessonOneCodes } from "@/lib/admin/lesson-one-codes";
import type { Lesson } from "@/lib/session/credentials";

import {
  levelChange,
  levelValue,
  studentDevelopment,
  type DevelopmentLesson,
} from "./student-development";

const framework = {
  promptCodes: [
    { code: "P2", name: "Passiv", level: "P" },
    { code: "P5", name: "Passiv", level: "P" },
    { code: "A6", name: "Aktiv", level: "A" },
    { code: "C10", name: "Konstruktiv", level: "C" },
    { code: "NA3", name: "Ej tillämplig", level: "NA" },
  ],
};

function session(
  participantCode: string,
  lesson: Lesson,
  coding: Partial<AgreementSessionInput["coding"]>,
  prompts: number[] = [1, 3, 5],
): AgreementSessionInput {
  return {
    sessionId: `${participantCode}_${lesson}`,
    participantCode,
    lesson,
    prompts,
    coding: { AI: [], R1: [], R2: [], ...coding },
  };
}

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
const noTranscript: DevelopmentLesson = { state: "noTranscript" };

describe("studentDevelopment", () => {
  it("counts every P, A and C code per lesson and coder, without NA", () => {
    const [student] = studentDevelopment(
      [
        session("7", 2, {
          AI: [
            { message: 1, codes: ["P2", "C10"] },
            { message: 3, codes: ["A6"] },
            { message: 5, codes: ["NA3"] },
          ],
          R1: [{ message: 1, codes: ["P2"] }],
        }),
      ],
      framework,
      null,
    );

    expect(student.participantCode).toBe("7");
    expect(student.lessons.AI).toEqual([
      noTranscript,
      // Message 1 has P2 and C10 and message 3 has A6; message 5 has only NA.
      coded(1, 1, 1, { codedPrompts: 2, prompts: 3 }),
      noTranscript,
      noTranscript,
    ]);
    expect(student.lessons.R1[1]).toEqual(coded(1, 0, 0, { prompts: 3 }));
    expect(student.lessons.R2[1]).toEqual(uncoded);
  });

  it("counts prompts with a P code once each, out of every student prompt", () => {
    const [student] = studentDevelopment(
      [
        session(
          "7",
          2,
          {
            AI: [
              { message: 1, codes: ["P2", "P5", "C10"] },
              { message: 3, codes: ["P2"] },
              { message: 5, codes: ["NA3"] },
              // Message 7 has no code, and message 2 is not a student prompt.
              { message: 2, codes: ["P2"] },
            ],
          },
          [1, 3, 5, 7],
        ),
      ],
      framework,
      null,
    );

    expect(student.lessons.AI[1]).toEqual(
      coded(3, 0, 1, { codedPrompts: 2, passivePrompts: 2, prompts: 4 }),
    );
  });

  it("treats a lesson coded with only NA as coded, with no P, A or C", () => {
    const [student] = studentDevelopment(
      [session("7", 3, { R2: [{ message: 3, codes: ["NA3"] }] })],
      framework,
      null,
    );
    expect(student.lessons.R2[2]).toEqual(coded(0, 0, 0, { prompts: 3 }));
  });

  it("ignores codes on messages that are not student prompts", () => {
    const [student] = studentDevelopment(
      [session("7", 2, { R1: [{ message: 2, codes: ["C10"] }] })],
      framework,
      null,
    );
    expect(student.lessons.R1[1]).toEqual(uncoded);
  });

  it("counts a code repeated on one prompt once", () => {
    const [student] = studentDevelopment(
      [
        session("7", 2, {
          R1: [
            { message: 1, codes: ["A6"] },
            { message: 1, codes: ["A6", "C10"] },
          ],
        }),
      ],
      framework,
      null,
    );
    expect(student.lessons.R1[1]).toEqual(
      coded(0, 1, 1, { codedPrompts: 1, prompts: 3 }),
    );
  });

  it("shows lesson 1 under the participant's later code", () => {
    const lessonOneCodes: LessonOneCodes = {
      toStudyCode: new Map([["40", "12"]]),
      toLessonOneCode: new Map([["12", "40"]]),
    };
    const students = studentDevelopment(
      [
        session("40", 1, { AI: [{ message: 1, codes: ["P2"] }] }),
        session("12", 2, { AI: [{ message: 1, codes: ["C10"] }] }),
      ],
      framework,
      lessonOneCodes,
    );

    expect(students.map((student) => student.participantCode)).toEqual(["12"]);
    expect(students[0].lessons.AI.slice(0, 2)).toEqual([
      coded(1, 0, 0, { prompts: 3 }),
      coded(0, 0, 1, { prompts: 3 }),
    ]);
  });

  it("adds each participant's reflection word counts for lessons 2 and 3", () => {
    const students = studentDevelopment(
      [session("7", 2, {}), session("8", 3, {})],
      framework,
      null,
      [
        {
          participantCode: "7",
          lesson: 2,
          words: { state: "submitted", moments: [3, 4] },
        },
        {
          participantCode: "8",
          lesson: 3,
          words: { state: "not_submitted", moments: 2 },
        },
        // A reflection without a transcript still gives a card when submitted,
        {
          participantCode: "9",
          lesson: 3,
          words: { state: "submitted", moments: [5] },
        },
        // but not when it was never submitted.
        {
          participantCode: "10",
          lesson: 2,
          words: { state: "not_submitted", moments: 1 },
        },
      ],
    );

    expect(students.map((student) => student.participantCode)).toEqual([
      "7",
      "8",
      "9",
    ]);
    expect(students[0].reflectionWords).toEqual({
      2: { state: "submitted", moments: [3, 4] },
    });
    expect(students[1].reflectionWords).toEqual({
      3: { state: "not_submitted", moments: 2 },
    });
    expect(students[2].reflectionWords).toEqual({
      3: { state: "submitted", moments: [5] },
    });
    expect(students[2].lessons.AI).toEqual([
      noTranscript,
      noTranscript,
      noTranscript,
      noTranscript,
    ]);
  });

  it("sorts participants by code as numbers", () => {
    const students = studentDevelopment(
      [session("12", 2, {}), session("3", 2, {}), session("7", 2, {})],
      framework,
      null,
    );
    expect(students.map((student) => student.participantCode)).toEqual([
      "3",
      "7",
      "12",
    ]);
  });
});

describe("levelValue", () => {
  it("gives a share or a count", () => {
    const counts = { P: 1, A: 1, C: 2 };
    expect(levelValue(counts, "C", "share")).toBe(0.5);
    expect(levelValue(counts, "C", "count")).toBe(2);
  });

  it("has no share without P, A or C codes", () => {
    expect(levelValue({ P: 0, A: 0, C: 0 }, "P", "share")).toBeNull();
    expect(levelValue({ P: 0, A: 0, C: 0 }, "P", "count")).toBe(0);
  });
});

describe("levelChange", () => {
  it("compares the first and last lessons with a value, skipping gaps", () => {
    const lessons = [uncoded, coded(3, 1, 0), noTranscript, coded(1, 1, 2)];
    expect(levelChange(lessons, "C", "share")).toBe(0.5);
    expect(levelChange(lessons, "P", "count")).toBe(-2);
  });

  it("needs two lessons with a value", () => {
    expect(
      levelChange([coded(1, 0, 0), uncoded, coded(0, 0, 0)], "P", "share"),
    ).toBeNull();
    expect(
      levelChange([coded(1, 0, 0), uncoded, coded(0, 0, 0)], "P", "count"),
    ).toBe(-1);
  });
});
