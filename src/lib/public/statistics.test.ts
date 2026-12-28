import { describe, expect, it } from "vitest";

import {
  calculateCoderAgreement,
  type AgreementSessionInput,
  type StoredCoderAgreement,
} from "@/lib/admin/coder-agreement";
import { passiveShare } from "@/lib/admin/passive-share";
import type {
  DevelopmentLesson,
  StudentDevelopment,
} from "@/lib/admin/student-development";
import type { ReflectionItem } from "@/lib/analysis/types";
import type { Session } from "@/lib/session/types";

import { publicOverview, publicStatistics } from "./statistics";

const framework = {
  promptCodes: [
    { code: "NA3", name: "Kodgenerering", level: "NA" },
    { code: "P1", name: "Beslutsdelegation", level: "P" },
    { code: "P2", name: "Faktafråga", level: "P" },
    { code: "A2", name: "Beslutsdelegation", level: "A" },
    { code: "C3", name: "Förklaring och verifikation", level: "C" },
  ],
};

const coded = (passivePrompts: number, prompts: number): DevelopmentLesson => ({
  state: "coded",
  counts: { P: passivePrompts, A: 0, C: 0 },
  codedPrompts: passivePrompts,
  passivePrompts,
  prompts,
});
const uncoded: DevelopmentLesson = { state: "uncoded" };
const none: DevelopmentLesson = { state: "noTranscript" };

// Made-up participant codes that must never reach the snapshot.
function student(
  participantCode: string,
  ai: DevelopmentLesson[],
  reflectionWords: StudentDevelopment["reflectionWords"] = {},
): StudentDevelopment {
  return {
    participantCode,
    lessons: {
      AI: ai,
      R1: [none, none, none, none],
      R2: [none, none, none, none],
    },
    reflectionWords,
  };
}

const students = [
  student("781", [coded(4, 8), coded(3, 6), coded(1, 5), coded(1, 4)], {
    2: { state: "submitted", moments: [12, 30, 8] },
    3: { state: "submitted", moments: [5, 9] },
  }),
  student("782", [coded(1, 10), uncoded, coded(2, 4), none], {
    2: { state: "not_submitted", moments: 3 },
    3: { state: "submitted", moments: [40] },
  }),
  student("783", [none, coded(0, 3), none, coded(3, 3)]),
  // A submitted reflection without a transcript still counts as taking part.
  student("784", [none, none, none, none], {
    2: { state: "submitted", moments: [7, 7] },
  }),
];

// Reflection items: about a concrete example from the transcript, or not, as
// in R0 (no suitable example) and R01 (the student did not use Gemini).
function item(id: string, example: boolean): ReflectionItem {
  return {
    id,
    group: example ? "R2" : "R0",
    groupKind: example ? "reflect" : "general",
    basedOn: example
      ? { kind: "prompt", code: "P3", firstMessage: 1, lastMessage: 1 }
      : null,
    excerpt: null,
    intro: "x",
    questions: ["x"],
    tip: null,
    template: { intro: "x", questions: ["x"] },
  };
}

function reflection(
  items: ReflectionItem[],
  submitted: boolean,
): Pick<Session, "reflectionQuestions" | "reflectionResponses"> {
  return {
    reflectionQuestions: {
      frameworkVersion: "test",
      frameworkStatus: "ACTIVE",
      analyser: "fake",
      model: null,
      reasoningEffort: null,
      createdAt: "2026-12-01T00:00:00.000Z",
      durationMs: 1,
      usage: null,
      outcome: "observations",
      items,
    },
    reflectionResponses: submitted
      ? {
          submittedAt: new Date("2026-12-01T00:00:00.000Z"),
          items: items.map((entry) => ({
            itemId: entry.id,
            answer: "Ett svar.",
            agreement: entry.basedOn ? "yes" : null,
          })),
        }
      : null,
  };
}

const sessions = [
  // Three concrete examples and a general question.
  reflection(
    [item("q1", true), item("q2", true), item("q3", true), item("q4", false)],
    true,
  ),
  reflection([item("q1", true), item("q2", true)], true),
  // R0 and R01: answered, but about no concrete example.
  reflection([item("q1", false)], true),
  // Not handed in.
  reflection([item("q1", true)], false),
  { reflectionQuestions: null, reflectionResponses: null },
];

function session(
  id: string,
  coding: Record<"R1" | "R2" | "AI", Record<number, string[]>>,
): AgreementSessionInput {
  const [participantCode, lesson] = id.split("_");
  const entries = (byPrompt: Record<number, string[]>) =>
    Object.entries(byPrompt).map(([message, codes]) => ({
      message: Number(message),
      codes,
    }));
  return {
    sessionId: id,
    participantCode,
    lesson: Number(lesson) as 2,
    prompts: [1, 3, 5],
    coding: {
      R1: entries(coding.R1),
      R2: entries(coding.R2),
      AI: entries(coding.AI),
    },
  };
}

function agreement(
  overrides: Partial<StoredCoderAgreement> = {},
): StoredCoderAgreement {
  return {
    ...calculateCoderAgreement(
      Array.from({ length: 12 }, (_, s) =>
        session(`${790 + s}_2`, {
          R1: { 1: ["P1"], 3: s % 3 === 0 ? ["A2"] : ["C3"], 5: ["NA3"] },
          R2: { 1: ["P1"], 3: s % 4 === 0 ? ["A2"] : ["C3"] },
          AI: { 1: s % 5 === 0 ? ["C3"] : ["P1"], 3: ["C3"] },
        }),
      ),
      framework,
    ),
    calculatedAt: "2026-12-07T10:00:00.000Z",
    calculatedBy: "R2",
    ...overrides,
  };
}

describe("publicOverview", () => {
  it("counts participants, transcripts, prompts, reflections and their questions", () => {
    expect(publicOverview(students, sessions)).toEqual({
      participants: 4,
      // Uncoded transcripts count too; lessons without one do not.
      transcripts: 9,
      // Only prompts in AI-coded transcripts.
      prompts: 8 + 6 + 5 + 4 + 10 + 4 + 3 + 3,
      // Submitted reflections only.
      reflectionSessions: 4,
      // Only answered questions about a concrete example, as Studentbedömning
      // counts its Ja, Delvis and Nej.
      reflectionTasks: 3 + 2,
    });
  });
});

describe("publicStatistics", () => {
  const statistics = publicStatistics(
    students,
    sessions,
    agreement(),
    framework,
  );

  it("holds no participant code anywhere", () => {
    // Codes are strings, so every string and key in the snapshot is checked;
    // digits inside a share such as 0.5714 are not a code.
    const strings: string[] = [];
    const collect = (value: unknown) => {
      if (typeof value === "string") strings.push(value);
      else if (Array.isArray(value)) value.forEach(collect);
      else if (value && typeof value === "object") {
        for (const [key, inner] of Object.entries(value)) {
          strings.push(key);
          collect(inner);
        }
      }
    };
    collect(JSON.parse(JSON.stringify(statistics)));

    const numbersInStrings = strings.flatMap(
      (text) => text.match(/\d+/g) ?? [],
    );
    for (const code of ["781", "782", "783", "784", "790", "795", "801"]) {
      expect(numbersInStrings).not.toContain(code);
    }
    expect(strings).not.toContain("participantCode");
    expect(strings).not.toContain("sessionId");
  });

  it("keeps the share of prompts with P for every switch setting", () => {
    for (const aggregation of ["mean", "pooled"] as const) {
      for (const selection of ["all", "allFour"] as const) {
        const expected = passiveShare(
          students,
          "prompts",
          aggregation,
          selection,
        );
        const result = statistics.passive[aggregation][selection];
        expect(result.lessons.map((lesson) => lesson.share)).toEqual(
          expected.lessons.map((lesson) => lesson.share),
        );
        expect(result.pre).toEqual({
          share: expected.pre.share,
          students: expected.pre.students,
        });
        expect(result.post.share).toBe(expected.post.share);
        expect(result.change).toBe(expected.change);
        expect(result.paired).toEqual(expected.statistics.change);
      }
    }
  });

  it("sorts each lesson's student shares", () => {
    const lesson = statistics.passive.mean.all.lessons[0];
    // Student 781 (50 %) comes before 782 (10 %) in the portal's order.
    expect(lesson.studentShares).toEqual([0.1, 0.5]);
  });

  it("takes pooled κ for all lessons, each pair on its own transcripts", () => {
    const stored = agreement();
    const variant = stored.variants.find(
      (candidate) => candidate.lesson === null && candidate.base === "pair",
    )!;
    const pairs = statistics.agreement!.pairs;

    expect(statistics.agreement!.calculatedAt).toBe(stored.calculatedAt);
    expect(pairs.map((pair) => pair.pair)).toEqual(["R1-R2", "AI-R1", "AI-R2"]);
    for (const [index, pair] of pairs.entries()) {
      expect(pair.pooled).toEqual(variant.pairs[index].kappa![0].pooled);
      expect(pair.transcripts).toBe(variant.pairs[index].transcripts);
      expect(pair.levels.map((level) => level.level)).toEqual(["P", "A", "C"]);
    }
  });

  it("lists every P, A and C code of a level with its κ and uses", () => {
    const humans = statistics.agreement!.pairs[0];
    const passive = humans.levels[0];

    expect(passive.codes.map((code) => code.code)).toEqual(["P1", "P2"]);
    // Both researchers give P1 on every first prompt: full agreement.
    expect(passive.codes[0]).toEqual({ code: "P1", kappa: 1, uses: 12 });
    expect(passive.codes[1]).toEqual({ code: "P2", kappa: null, uses: 0 });
    expect(humans.levels[1].codes.map((code) => code.code)).toEqual(["A2"]);
  });

  it("leaves κ out when the stored result predates De Vries pooling", () => {
    expect(
      publicStatistics(
        students,
        sessions,
        agreement({ pooledKappa: undefined }),
        framework,
      ).agreement,
    ).toBeNull();
    expect(
      publicStatistics(students, sessions, null, framework).agreement,
    ).toBeNull();
  });
});
