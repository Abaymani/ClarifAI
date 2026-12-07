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

// De Vries et al. (2008): average each code's observed and chance agreement, then
// put the averages into kappa's formula.
function deVries(
  tables: {
    both: number;
    onlyFirst: number;
    onlySecond: number;
    neither: number;
  }[],
) {
  const parts = tables.map((table) => {
    const n = table.both + table.onlyFirst + table.onlySecond + table.neither;
    const first = (table.both + table.onlyFirst) / n;
    const second = (table.both + table.onlySecond) / n;
    return {
      observed: (table.both + table.neither) / n,
      expected: first * second + (1 - first) * (1 - second),
    };
  });
  const observed =
    parts.reduce((sum, part) => sum + part.observed, 0) / parts.length;
  const expected =
    parts.reduce((sum, part) => sum + part.expected, 0) / parts.length;
  return { value: (observed - expected) / (1 - expected), parts };
}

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
    expect(two.pooled).toBeCloseTo(deVries(tables.slice(0, 2)).value, 12);
    expect(three.pooled).toBeCloseTo(deVries(tables).value, 12);
    expect(three.plain).toBeCloseTo(
      (kappas[0] + kappas[1] + kappas[2]) / 3,
      12,
    );
  });

  test("leaves codes without a kappa out of all three summaries", () => {
    const unused = { both: 0, onlyFirst: 0, onlySecond: 0, neither: 40 };
    const everywhere = { both: 40, onlyFirst: 0, onlySecond: 0, neither: 0 };
    const [summary] = prefixSummaries([tables[0], unused, everywhere], [3]);

    expect(summary.plain).toBeCloseTo(cohenKappa(tables[0])!, 12);
    expect(summary.weighted).toBeCloseTo(cohenKappa(tables[0])!, 12);
    // Such a code agrees fully, by chance too, so it adds nothing to the pool.
    expect(summary.pooled).toBeCloseTo(cohenKappa(tables[0])!, 12);
    expect(prefixSummaries([unused], [1])[0]).toEqual({
      plain: null,
      weighted: null,
      pooled: null,
    });
  });

  test("pools as De Vries et al. (2008): a mean weighted by 1 minus chance agreement", () => {
    // The worked example: P1 20/5/10/65 (kappa 0.625) and P2 8/1/1/90.
    const example = [
      { both: 20, onlyFirst: 5, onlySecond: 10, neither: 65 },
      { both: 8, onlyFirst: 1, onlySecond: 1, neither: 90 },
    ];
    const [summary] = prefixSummaries(example, [2]);
    expect(summary.pooled).toBeCloseTo((0.915 - 0.7181) / (1 - 0.7181), 12);

    const { parts } = deVries(tables);
    const kappas = tables.map((table) => cohenKappa(table)!);
    const weights = parts.map((part) => 1 - part.expected);
    expect(prefixSummaries(tables, [3])[0].pooled).toBeCloseTo(
      kappas.reduce((sum, kappa, i) => sum + weights[i] * kappa, 0) /
        weights.reduce((sum, w) => sum + w, 0),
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
