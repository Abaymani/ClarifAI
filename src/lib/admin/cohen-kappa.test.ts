import { describe, expect, test } from "vitest";

import {
  cohenKappa,
  landisKoch,
  prefixSummaries,
  uses,
} from "@/lib/admin/cohen-kappa";

describe("cohenKappa", () => {
  test("works out the textbook example", () => {
    // 50 items: 20 yes–yes, 5 yes–no, 10 no–yes, 15 no–no. Observed 0.7, chance
    // 0.5, so kappa = 0.2 / 0.5.
    expect(
      cohenKappa({ both: 20, onlyFirst: 5, onlySecond: 10, neither: 15 }),
    ).toBeCloseTo(0.4, 12);
  });

  test("is undefined when both coders answer the same way everywhere", () => {
    expect(
      cohenKappa({ both: 0, onlyFirst: 0, onlySecond: 0, neither: 12 }),
    ).toBeNull();
    expect(
      cohenKappa({ both: 0, onlyFirst: 0, onlySecond: 0, neither: 0 }),
    ).toBeNull();
  });

  test("comes close to positive agreement when most prompts lack the code", () => {
    // With many prompts neither coder gave the code, kappa approaches
    // 2·both / (2·both + only first + only second), which ignores them.
    const table = { both: 9, onlyFirst: 1, onlySecond: 1, neither: 100_000 };
    expect(cohenKappa(table)).toBeCloseTo(18 / 20, 3);
    expect(uses(table)).toBe(11);
  });
});

describe("prefixSummaries", () => {
  const tables = [
    { both: 8, onlyFirst: 1, onlySecond: 1, neither: 30 },
    { both: 3, onlyFirst: 2, onlySecond: 0, neither: 35 },
    { both: 0, onlyFirst: 1, onlySecond: 0, neither: 39 },
  ];

  test("gives the plain, weighted and pooled kappa of each prefix", () => {
    const kappas = tables.map((table) => cohenKappa(table)!);
    const [two, three] = prefixSummaries(tables, [2, 3]);

    expect(two.plain).toBeCloseTo((kappas[0] + kappas[1]) / 2, 12);
    expect(two.weighted).toBeCloseTo((10 * kappas[0] + 5 * kappas[1]) / 15, 12);
    expect(two.pooled).toBeCloseTo(
      cohenKappa({ both: 11, onlyFirst: 3, onlySecond: 1, neither: 65 })!,
      12,
    );
    expect(three.plain).toBeCloseTo(
      (kappas[0] + kappas[1] + kappas[2]) / 3,
      12,
    );
  });

  test("leaves codes without a kappa out of the means but not the pool", () => {
    const unused = { both: 0, onlyFirst: 0, onlySecond: 0, neither: 40 };
    const [summary] = prefixSummaries([tables[0], unused], [2]);

    expect(summary.plain).toBeCloseTo(cohenKappa(tables[0])!, 12);
    expect(summary.weighted).toBeCloseTo(cohenKappa(tables[0])!, 12);
    expect(summary.pooled).toBeCloseTo(
      cohenKappa({ both: 8, onlyFirst: 1, onlySecond: 1, neither: 70 })!,
      12,
    );
  });
});

describe("landisKoch", () => {
  test("names the band of the value as shown", () => {
    expect(landisKoch(-0.1)).toBe("poor");
    expect(landisKoch(0.2)).toBe("slight");
    expect(landisKoch(0.35)).toBe("fair");
    expect(landisKoch(0.6)).toBe("moderate");
    expect(landisKoch(0.8001)).toBe("substantial");
    expect(landisKoch(0.806)).toBe("almostPerfect");
  });
});
