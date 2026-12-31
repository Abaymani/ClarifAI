import { describe, expect, test } from "vitest";

import {
  applyDescriptionChanges,
  changedDescriptions,
  DESCRIPTION_MAX_LENGTH,
  normaliseDescription,
  parseDescriptionChanges,
} from "@/lib/public/code-descriptions";

describe("normaliseDescription", () => {
  test("trims and keeps line breaks as plain newlines", () => {
    expect(normaliseDescription("  First line\r\nSecond\rThird \n")).toBe(
      "First line\nSecond\nThird",
    );
  });
});

describe("changedDescriptions", () => {
  test("lists only the codes whose text differs, with empty text for a removal", () => {
    expect(
      changedDescriptions(
        { P1: "Delegates the choice.", S1: "Takes over again." },
        {
          P1: "Delegates the choice.  ",
          S1: "",
          A3: "Asks why.",
          C2: "   ",
        },
      ),
    ).toEqual({ S1: "", A3: "Asks why." });
  });

  test("ignores codes that are not on /framework", () => {
    expect(changedDescriptions({}, { NA1: "Memory." })).toEqual({});
  });
});

describe("parseDescriptionChanges", () => {
  test("accepts known codes and normalises their texts", () => {
    expect(parseDescriptionChanges({ P1: " One\r\nTwo ", S8: "" })).toEqual({
      P1: "One\nTwo",
      S8: "",
    });
  });

  test.each([
    ["an unknown code", { X1: "text" }],
    ["a code outside P, A, C and S", { NA1: "text" }],
    ["a text that is not a string", { P1: 3 }],
    ["something that is not an object", "P1"],
    ["a text over the limit", { P1: "x".repeat(DESCRIPTION_MAX_LENGTH + 1) }],
  ])("rejects %s", (_, input) => {
    expect(parseDescriptionChanges(input)).toBeNull();
  });

  test("measures the limit after trimming", () => {
    const text = `  ${"x".repeat(DESCRIPTION_MAX_LENGTH)}  `;
    expect(parseDescriptionChanges({ P1: text })?.P1).toHaveLength(
      DESCRIPTION_MAX_LENGTH,
    );
  });
});

describe("applyDescriptionChanges", () => {
  test("sets, replaces and removes without touching other codes", () => {
    expect(
      applyDescriptionChanges(
        { P1: "Old.", A1: "Kept.", S2: "Gone." },
        { P1: "New.", S2: "", C1: "Added." },
      ),
    ).toEqual({ P1: "New.", A1: "Kept.", C1: "Added." });
  });
});
