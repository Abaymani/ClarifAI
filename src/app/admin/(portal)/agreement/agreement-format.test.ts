import { describe, expect, test } from "vitest";

import {
  formatShortfall,
  pairTranscriptLabels,
} from "@/app/admin/(portal)/agreement/agreement-format";
import {
  calculateCoderAgreement,
  type AgreementSessionInput,
} from "@/lib/admin/coder-agreement";
import type { Lesson } from "@/lib/session/credentials";

describe("formatShortfall", () => {
  test("gives q for both minimums", () => {
    expect(formatShortfall({ reliable: 1, tentative: 0.198 })).toBe(
      "q: 1,00 under 0,800 · 0,20 under 0,667",
    );
  });

  test("never rounds a share to 0 or 1 that isn't", () => {
    expect(formatShortfall({ reliable: 0.0005, tentative: 0 })).toBe(
      "q: < 0,01 under 0,800 · 0,00 under 0,667",
    );
    expect(formatShortfall({ reliable: 0.9995, tentative: 0.31 })).toBe(
      "q: > 0,99 under 0,800 · 0,31 under 0,667",
    );
  });
});

const codes = [
  { code: "P1", name: "Beslutsdelegation", level: "P" as const },
  { code: "C3", name: "Förklaring och verifikation", level: "C" as const },
];

// Made-up transcripts, each coded by a different set of coders.
function session(
  id: string,
  coders: ("R1" | "R2" | "AI")[],
): AgreementSessionInput {
  const [participantCode, lesson] = id.split("_");
  const coding = (coder: "R1" | "R2" | "AI") =>
    coders.includes(coder) ? [{ message: 1, codes: ["P1"] }] : [];
  return {
    sessionId: id,
    participantCode,
    lesson: Number(lesson) as Lesson,
    prompts: [1, 3],
    coding: { R1: coding("R1"), R2: coding("R2"), AI: coding("AI") },
  };
}

const agreement = calculateCoderAgreement(
  [
    session("710_2", ["R1", "R2", "AI"]),
    session("9_2", ["R1", "R2", "AI"]),
    session("710_3", ["R1", "AI"]),
    session("712_1", ["R2", "AI"]),
    session("650_1", ["R1", "R2"]),
    session("713_4", ["AI"]),
  ],
  { promptCodes: codes },
);

describe("pairTranscriptLabels", () => {
  test("lists exactly the transcripts each pair's n counts, in every variant", () => {
    for (const variant of agreement.variants) {
      for (const pair of variant.pairs) {
        expect(
          pairTranscriptLabels(agreement.transcripts, variant, pair, {}),
        ).toHaveLength(pair.transcripts);
      }
    }
  });

  test("names transcripts by code and lesson, sorted by number, under the portal's codes", () => {
    const all = agreement.variants.find(
      (variant) => variant.lesson === null && variant.base === "pair",
    )!;
    const pair = (name: string) =>
      all.pairs.find((candidate) => candidate.pair === name)!;
    // Lesson 1 handed in under 650 belongs to participant 712 (DL-072).
    const studyCodes = { "650_1": "712" };

    expect(
      pairTranscriptLabels(
        agreement.transcripts,
        all,
        pair("R1-R2"),
        studyCodes,
      ),
    ).toEqual(["9 L2", "710 L2", "712 L1"]);
    expect(
      pairTranscriptLabels(
        agreement.transcripts,
        all,
        pair("AI-R1"),
        studyCodes,
      ),
    ).toEqual(["9 L2", "710 L2", "710 L3"]);

    const allThree = agreement.variants.find(
      (variant) => variant.lesson === null && variant.base === "allThree",
    )!;
    expect(
      pairTranscriptLabels(
        agreement.transcripts,
        allThree,
        allThree.pairs[0],
        studyCodes,
      ),
    ).toEqual(["9 L2", "710 L2"]);
  });

  test("lists nothing when the stored count does not match", () => {
    const variant = agreement.variants[0];
    const pair = { ...variant.pairs[0], transcripts: 99 };

    expect(
      pairTranscriptLabels(agreement.transcripts, variant, pair, {}),
    ).toEqual([]);
  });
});
