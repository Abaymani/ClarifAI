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

// Observed and chance agreement, the two parts kappa is made of. Null for a
// table without prompts.
function agreement(
  table: CodeTable,
): { observed: number; expected: number } | null {
  const prompts =
    table.both + table.onlyFirst + table.onlySecond + table.neither;
  if (prompts === 0) return null;
  const first = (table.both + table.onlyFirst) / prompts;
  const second = (table.both + table.onlySecond) / prompts;
  return {
    observed: (table.both + table.neither) / prompts,
    expected: first * second + (1 - first) * (1 - second),
  };
}

// Null when kappa is undefined: no prompts, or both coders answered the same way
// on every prompt, so there is nothing to agree about beyond chance.
export function cohenKappa(table: CodeTable): number | null {
  const parts = agreement(table);
  if (!parts || parts.expected === 1) return null;
  return (parts.observed - parts.expected) / (1 - parts.expected);
}

// A code's uses: the prompts where at least one coder gave it.
export function uses(
  table: Pick<CodeTable, "both" | "onlyFirst" | "onlySecond">,
): number {
  return table.both + table.onlyFirst + table.onlySecond;
}

// The summaries of the first `end` codes, for every `end` in `ends` (ascending).
// Plain: each code's kappa counts once. Weighted: each counts as often as the code
// was used. A code whose kappa is undefined is left out of both means.
// Pooled, as De Vries et al. (2008) define it: each code's observed and chance
// agreement, averaged over the codes and put into kappa's formula (DL-098). That
// is a mean of the codes' kappas weighted by 1 minus their chance agreement, so a
// code whose kappa is undefined weighs nothing there either.
export function prefixSummaries(
  tables: readonly CodeTable[],
  ends: readonly number[],
): KappaSummary[] {
  const summaries: KappaSummary[] = [];
  let count = 0;
  let sum = 0;
  let weight = 0;
  let weightedSum = 0;
  // Sums rather than averages over the codes: the number of codes cancels out.
  let observed = 0;
  let expected = 0;
  let withPrompts = 0;
  let next = 0;
  tables.forEach((table, i) => {
    const kappa = cohenKappa(table);
    if (kappa !== null) {
      count += 1;
      sum += kappa;
      weight += uses(table);
      weightedSum += uses(table) * kappa;
    }
    const parts = agreement(table);
    if (parts) {
      observed += parts.observed;
      expected += parts.expected;
      withPrompts += 1;
    }
    while (next < ends.length && ends[next] === i + 1) {
      summaries.push({
        plain: count > 0 ? sum / count : null,
        weighted: weight > 0 ? weightedSum / weight : null,
        // Some code has a kappa exactly when some chance agreement is below 1.
        pooled:
          count > 0 ? (observed - expected) / (withPrompts - expected) : null,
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
