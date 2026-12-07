// Cohen's kappa per code for two coders, and three ways to sum it up over codes
// (DL-095). Each code is a 2 × 2 table of prompts: both coders gave it, only the
// first, only the second, or neither.
export type CodeTable = {
  both: number;
  onlyFirst: number;
  onlySecond: number;
  neither: number;
};

export type KappaSummary = {
  plain: number | null;
  weighted: number | null;
  pooled: number | null;
};

// Null when kappa is undefined: no prompts, or both coders answered the same way
// on every prompt, so there is nothing to agree about beyond chance.
export function cohenKappa(table: CodeTable): number | null {
  const prompts =
    table.both + table.onlyFirst + table.onlySecond + table.neither;
  if (prompts === 0) return null;
  const observed = (table.both + table.neither) / prompts;
  const first = (table.both + table.onlyFirst) / prompts;
  const second = (table.both + table.onlySecond) / prompts;
  const expected = first * second + (1 - first) * (1 - second);
  if (expected === 1) return null;
  return (observed - expected) / (1 - expected);
}

// A code's uses: the prompts where at least one coder gave it.
export function uses(
  table: Pick<CodeTable, "both" | "onlyFirst" | "onlySecond">,
): number {
  return table.both + table.onlyFirst + table.onlySecond;
}

// The summaries of the first `end` codes, for every `end` in `ends` (ascending).
// Plain: each code's kappa counts once. Weighted: each counts as often as the code
// was used. Pooled: one kappa from all the codes' tables added together. A code
// whose kappa is undefined is left out of both means.
export function prefixSummaries(
  tables: readonly CodeTable[],
  ends: readonly number[],
): KappaSummary[] {
  const summaries: KappaSummary[] = [];
  const pooled: CodeTable = {
    both: 0,
    onlyFirst: 0,
    onlySecond: 0,
    neither: 0,
  };
  let count = 0;
  let sum = 0;
  let weight = 0;
  let weightedSum = 0;
  let next = 0;
  tables.forEach((table, i) => {
    const kappa = cohenKappa(table);
    if (kappa !== null) {
      count += 1;
      sum += kappa;
      weight += uses(table);
      weightedSum += uses(table) * kappa;
    }
    pooled.both += table.both;
    pooled.onlyFirst += table.onlyFirst;
    pooled.onlySecond += table.onlySecond;
    pooled.neither += table.neither;
    while (next < ends.length && ends[next] === i + 1) {
      summaries.push({
        plain: count > 0 ? sum / count : null,
        weighted: weight > 0 ? weightedSum / weight : null,
        pooled: cohenKappa(pooled),
      });
      next += 1;
    }
  });
  return summaries;
}

// Landis and Koch (1977), the benchmarks most often used for kappa. The band
// follows the value as shown with two decimals, so 0,80 is never called almost
// perfect.
export type LandisKochBand =
  "poor" | "slight" | "fair" | "moderate" | "substantial" | "almostPerfect";

export function landisKoch(value: number): LandisKochBand {
  const kappa = Number(value.toFixed(2));
  if (kappa < 0) return "poor";
  if (kappa <= 0.2) return "slight";
  if (kappa <= 0.4) return "fair";
  if (kappa <= 0.6) return "moderate";
  if (kappa <= 0.8) return "substantial";
  return "almostPerfect";
}
