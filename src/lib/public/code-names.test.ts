import { describe, expect, test } from "vitest";

import { loadFramework } from "@/lib/analysis/framework";
import {
  CODE_NAMES,
  codesOfLevel,
  DESCRIBED_CODES,
  ICAP_LEVELS,
  SEQUENCE_NAMES,
  sequenceGroups,
} from "@/lib/public/code-names";

// /framework lists codes from these names rather than the framework file, so a
// code added to the file must get an English name here too.
describe("the English code names", () => {
  const framework = loadFramework();

  test("name every P, A and C code in the framework, at its level", () => {
    const fileCodes = framework.promptCodes
      .filter((entry) => ICAP_LEVELS.includes(entry.level as never))
      .map((entry) => `${entry.level}:${entry.code}`);
    const listed = ICAP_LEVELS.flatMap((level) =>
      codesOfLevel(level).map(({ code }) => `${level}:${code}`),
    );
    expect(listed.toSorted()).toEqual(fileCodes.toSorted());
    expect(listed).toHaveLength(Object.keys(CODE_NAMES).length);
  });

  test("name every sequence code in the framework, each in one group", () => {
    const grouped = sequenceGroups().flat();
    expect(grouped.map(({ code }) => code)).toEqual(
      framework.sequencePatterns.map(({ code }) => code),
    );
    expect(grouped.map(({ name }) => name)).toEqual(
      Object.values(SEQUENCE_NAMES),
    );
    expect(sequenceGroups().map((group) => group.length)).toEqual([2, 4, 2]);
  });

  test("leave out the codes outside P, A and C", () => {
    expect(DESCRIBED_CODES).toHaveLength(26 + 8);
    expect(DESCRIBED_CODES.some((code) => code.startsWith("NA"))).toBe(false);
  });
});
