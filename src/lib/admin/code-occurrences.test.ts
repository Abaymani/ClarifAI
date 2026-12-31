import { describe, expect, test } from "vitest";

import {
  codeOccurrenceSummary,
  codeOccurrences,
  codeOccurrencesSchema,
  occurrenceKey,
  pickOccurrence,
  type CodeOccurrenceSession,
} from "@/lib/admin/code-occurrences";

const framework = {
  promptCodes: [
    { code: "NA1", name: "Social", level: "NA" },
    { code: "P1", name: "Beslutsdelegation", level: "P" },
    { code: "P2", name: "Faktafråga", level: "P" },
    { code: "A1", name: "Egen idé", level: "A" },
    { code: "C3", name: "Förklaring", level: "C" },
  ],
};

function session(
  participantCode: string,
  lesson: 1 | 2 | 3 | 4,
  prompts: number[],
  ai: [number, string[]][],
): CodeOccurrenceSession {
  return {
    sessionId: `${participantCode}_${lesson}`,
    participantCode,
    lesson,
    prompts,
    ai: ai.map(([message, codes]) => ({ message, codes })),
  };
}

const sessions = [
  session(
    "10",
    2,
    [1, 3, 5],
    [
      [5, ["P1", "C3"]],
      [1, ["P1"]],
    ],
  ),
  session("9", 3, [1, 3], [[3, ["P1", "P1"]]]),
  session("9", 1, [1], [[1, ["NA1"]]]),
  // Not coded by the AI: no codes, or codes only on Gemini's messages.
  session("11", 2, [1, 3], [[1, []]]),
  session("12", 4, [1], [[2, ["P2"]]]),
];

describe("codeOccurrences", () => {
  test("keeps every AI-coded transcript, sorted by participant and lesson", () => {
    const result = codeOccurrences(sessions);

    expect(result.transcripts).toEqual([
      { sessionId: "9_1", participantCode: "9", lesson: 1, prompts: 1 },
      { sessionId: "9_3", participantCode: "9", lesson: 3, prompts: 2 },
      { sessionId: "10_2", participantCode: "10", lesson: 2, prompts: 3 },
    ]);
  });

  test("lists each code's prompts once per prompt, NA included", () => {
    expect(codeOccurrences(sessions).codes).toEqual({
      NA1: [[0, 1]],
      P1: [
        [1, 3],
        [2, 1],
        [2, 5],
      ],
      C3: [[2, 5]],
    });
  });

  test("survives the stored JSON round trip", () => {
    const result = codeOccurrences(sessions);
    const parsed = codeOccurrencesSchema.parse(
      JSON.parse(JSON.stringify(result)),
    );

    expect(parsed).toEqual(result);
  });
});

describe("codeOccurrenceSummary", () => {
  test("shows the framework's P, A and C codes in order, unused ones too", () => {
    const summary = codeOccurrenceSummary(codeOccurrences(sessions), framework);

    expect(summary.rows.map((row) => row.code)).toEqual([
      "P1",
      "P2",
      "A1",
      "C3",
    ]);
    expect(summary.rows[0]).toEqual({
      code: "P1",
      name: "Beslutsdelegation",
      level: "P",
      prompts: 3,
      lessons: [0, 2, 1, 0],
      transcripts: ["9 L3", "10 L2"],
      students: ["9", "10"],
    });
    expect(summary.rows[1]).toMatchObject({
      prompts: 0,
      lessons: [0, 0, 0, 0],
      transcripts: [],
      students: [],
    });
  });

  test("counts every AI-coded transcript, its students and its prompts", () => {
    const summary = codeOccurrenceSummary(codeOccurrences(sessions), framework);

    expect(summary.transcripts).toEqual(["9 L1", "9 L3", "10 L2"]);
    expect(summary.students).toEqual(["9", "10"]);
    expect(summary.prompts).toBe(6);
  });
});

describe("pickOccurrence", () => {
  const result = codeOccurrences(sessions);

  test("picks among the prompts not yet shown", () => {
    const seen = new Set([occurrenceKey("9_3", 3)]);
    const first = pickOccurrence(result, "P1", seen, () => 0);
    const last = pickOccurrence(result, "P1", seen, () => 0.9999);

    expect(first).toMatchObject({
      key: "10_2:1",
      message: 1,
      transcript: { sessionId: "10_2", participantCode: "10", lesson: 2 },
      remaining: 1,
      restarted: false,
    });
    expect(last?.key).toBe("10_2:5");
  });

  test("starts over once every prompt has been shown", () => {
    const seen = new Set(["9_3:3", "10_2:1", "10_2:5"]);

    expect(pickOccurrence(result, "P1", seen, () => 0)).toMatchObject({
      key: "9_3:3",
      remaining: 2,
      restarted: true,
    });
  });

  test("has nothing for a code the AI never gave", () => {
    expect(pickOccurrence(result, "P2", new Set())).toBeNull();
    expect(pickOccurrence(result, "X9", new Set())).toBeNull();
  });

  test("stays in range when random returns 1", () => {
    expect(pickOccurrence(result, "C3", new Set(), () => 1)?.key).toBe(
      "10_2:5",
    );
  });
});
