// Agreement between Armin, Frida and the AI on prompt codes, for the agreement page
// (DL-076). A coder has coded a transcript once they have given any prompt in it a
// code, NA included; their other prompts in it then have no applicable code. NA
// codes are left out of the comparison, and the order of codes does not matter.
import type { ResearcherId } from "@/lib/admin/auth";
import {
  bootstrapDraws,
  bootstrapIntervals,
  percentileInterval,
  shareBelow,
  type Interval,
} from "@/lib/admin/bootstrap";
import {
  cohenKappa,
  prefixSummaries,
  uses,
  type CodeTable,
} from "@/lib/admin/cohen-kappa";
import { promptCodeLevels, type IcapLevel } from "@/lib/admin/icap-counts";
import {
  ALPHA_MINIMUMS,
  alphaGroups,
  groupedAlpha,
  krippendorffAlpha,
  type AlphaGroups,
} from "@/lib/admin/krippendorff-alpha";
import type { Framework } from "@/lib/analysis/framework";
import { LESSONS, type Lesson } from "@/lib/session/credentials";

export type { Interval };

export type Coder = ResearcherId | "AI";
export type CoderPair = "R1-R2" | "AI-R1" | "AI-R2";
// Every pair is compared on the transcripts both of its coders coded, or only on
// those all three coded, so that the pairs share one set of transcripts.
export type AgreementBase = "pair" | "allThree";

export type PromptCodes = { message: number; codes: readonly string[] };

export type AgreementSessionInput = {
  sessionId: string;
  participantCode: string;
  lesson: Lesson;
  // Message numbers of the transcript's student prompts.
  prompts: readonly number[];
  coding: Readonly<Record<Coder, readonly PromptCodes[]>>;
};

// Intervals are 95 % bootstrap intervals over transcripts, null when they cannot be
// calculated (DL-077). Results stored before then have none.
// Krippendorff's q: the share of draws in which alpha falls below 0.800 and below
// 0.667 (ALPHA_MINIMUMS), null like the interval (DL-090). Results stored before
// then have none.
export type AlphaShortfall = { reliable: number; tentative: number };

export type CategoryAgreement = {
  category: string;
  alpha: number | null;
  // Only for ICAP levels; codes are mostly too rare for a useful interval.
  interval?: Interval | null;
  q?: AlphaShortfall | null;
  // Cohen's kappa, for the κ page: codes (DL-095) and ICAP levels (DL-096).
  kappa?: number | null;
  // Only for ICAP levels (DL-096).
  kappaInterval?: Interval | null;
  both: number;
  onlyFirst: number;
  onlySecond: number;
};

export type SetAgreement = {
  alpha: number | null;
  interval?: Interval | null;
  q?: AlphaShortfall | null;
  identical: number;
  // Codes, or levels, given over all compared prompts.
  firstTotal: number;
  secondTotal: number;
};

export type Difference = { estimate: number; interval: Interval | null };

// Cohen's kappa summed up over the codes used at least `minUses` times, a use being
// a prompt where at least one coder gave the code (DL-095). There is one entry per
// distinct number of uses, ascending; a minimum between two entries selects the
// same codes as the higher one. Results stored before then have none.
export type KappaEstimate = { value: number | null; interval: Interval | null };
export type KappaByMinimum = {
  minUses: number;
  codes: number;
  plain: KappaEstimate;
  weighted: KappaEstimate;
  pooled: KappaEstimate;
};

export type PairAgreement = {
  pair: CoderPair;
  transcripts: number;
  prompts: number;
  // Prompts where neither coder gave a code other than NA; they count as agreeing
  // that no code applies.
  promptsWithoutCodes: number;
  codes: SetAgreement;
  levels: SetAgreement;
  perCode: CategoryAgreement[];
  perLevel: CategoryAgreement[];
  kappa?: KappaByMinimum[];
  // The same summaries over each ICAP level's codes on their own (DL-097).
  kappaWithinLevels?: { level: IcapLevel; kappa: KappaByMinimum[] }[];
  // For the AI's pairs on the transcripts all three coded: their alpha minus
  // Armin–Frida's, null where either is undefined.
  versusResearchers?: { codes: Difference | null; levels: Difference | null };
};

export type AgreementVariant = {
  // Null for all lessons together.
  lesson: Lesson | null;
  base: AgreementBase;
  pairs: PairAgreement[];
};

export type AgreementTranscript = {
  sessionId: string;
  participantCode: string;
  lesson: Lesson;
  prompts: number;
  coders: Coder[];
  // Prompts given different codes, for each pair whose coders both coded it.
  differing: { pair: CoderPair; prompts: number }[];
};

export type CoderAgreement = {
  bootstrap?: { resamples: number; seed: number };
  // How pooled kappa was calculated. Results stored before DL-098 have none: they
  // pooled the codes' tables instead.
  pooledKappa?: "deVries2008";
  transcripts: AgreementTranscript[];
  variants: AgreementVariant[];
};

export type StoredCoderAgreement = CoderAgreement & {
  calculatedAt: string;
  calculatedBy: ResearcherId;
};

// Alpha before and after trying framework changes, and the change between them.
export type Change = {
  before: number | null;
  after: number | null;
  difference: Difference | null;
};

export type PairChange = {
  pair: CoderPair;
  transcripts: number;
  prompts: number;
  // Prompts where either coder gave a code that the changes merge or delete.
  affected: number;
  codes: Change;
  levels: Change;
};

export type ChangeVariant = {
  lesson: Lesson | null;
  base: AgreementBase;
  pairs: PairChange[];
};

export const CODERS: readonly Coder[] = ["R1", "R2", "AI"];
// Armin–Frida first: the AI's pairs are compared with it.
export const PAIRS: readonly {
  pair: CoderPair;
  first: Coder;
  second: Coder;
}[] = [
  { pair: "R1-R2", first: "R1", second: "R2" },
  { pair: "AI-R1", first: "AI", second: "R1" },
  { pair: "AI-R2", first: "AI", second: "R2" },
];
const LEVELS = ["P", "A", "C"] as const satisfies readonly IcapLevel[];
const BASES: readonly AgreementBase[] = ["pair", "allThree"];
const BOOTSTRAP = { resamples: 2000, seed: 76 };
// Per pair: the alphas of code sets, level sets and each level, in that order.
const STATISTICS = 2 + LEVELS.length;

// Each coder who coded the transcript: the P, A and C codes of every prompt, in
// prompt order and sorted, so equal sets are equal arrays, and the levels of those
// codes in P, A, C order.
type CodedTranscript = {
  session: AgreementSessionInput;
  codeSets: Partial<Record<Coder, string[][]>>;
  levelSets: Partial<Record<Coder, string[][]>>;
};

type PairInputs = {
  codes: AlphaGroups;
  levels: AlphaGroups;
  perLevel: AlphaGroups[];
};

export function calculateCoderAgreement(
  sessions: readonly AgreementSessionInput[],
  framework: Pick<Framework, "promptCodes">,
): CoderAgreement {
  const { coded, comparedCodes, codeLevels } = codedTranscripts(
    sessions,
    framework,
  );

  const variants = [null, ...LESSONS].flatMap((lesson, l) =>
    BASES.map((base, b): AgreementVariant => {
      const pool = coded.filter((transcript) =>
        inVariant(transcript, lesson, base),
      );
      return {
        lesson,
        base,
        pairs: comparePairs(
          pool,
          base,
          comparedCodes,
          codeLevels,
          BOOTSTRAP.seed + 10 * (2 * l + b),
        ),
      };
    }),
  );

  const transcripts = coded.flatMap(({ session, codeSets }) => {
    const coders = CODERS.filter((coder) => codeSets[coder]);
    if (coders.length === 0) return [];
    return [
      {
        sessionId: session.sessionId,
        participantCode: session.participantCode,
        lesson: session.lesson,
        prompts: session.prompts.length,
        coders,
        differing: PAIRS.flatMap(({ pair, first, second }) => {
          const a = codeSets[first];
          const b = codeSets[second];
          if (!a || !b) return [];
          return [
            {
              pair,
              prompts: a.filter((set, i) => setKey(set) !== setKey(b[i]))
                .length,
            },
          ];
        }),
      },
    ];
  });

  return {
    bootstrap: BOOTSTRAP,
    pooledKappa: "deVries2008",
    transcripts,
    variants,
  };
}

// Alpha before and after framework changes, on the same transcripts and the same
// draws, so the change itself gets an interval (DL-078). The changed coding must
// leave every coder's set of coded transcripts as it was, which merges and
// deletions do.
export function compareFrameworkChanges(
  sessions: readonly AgreementSessionInput[],
  framework: Pick<Framework, "promptCodes">,
  changed: {
    sessions: readonly AgreementSessionInput[];
    framework: Pick<Framework, "promptCodes">;
  },
): ChangeVariant[] {
  const before = codedTranscripts(sessions, framework);
  const after = codedTranscripts(changed.sessions, changed.framework);
  const kept = new Set(after.comparedCodes);
  const touched = new Set(
    before.comparedCodes.filter((code) => !kept.has(code)),
  );

  return [null, ...LESSONS].flatMap((lesson, l) =>
    BASES.map((base, b): ChangeVariant => {
      const seed = BOOTSTRAP.seed + 10 * (2 * l + b);
      const pool = before.coded
        .map((transcript, t) => ({ transcript, t }))
        .filter(({ transcript }) => inVariant(transcript, lesson, base));

      return {
        lesson,
        base,
        pairs: PAIRS.map(({ pair, first, second }, p): PairChange => {
          const shared = pool
            .filter(
              ({ transcript }) =>
                transcript.codeSets[first] && transcript.codeSets[second],
            )
            .map(({ t }) => t);
          const inputs = [before.coded, after.coded].map((coded) =>
            pairInputs(
              shared.map((t) => coded[t]),
              first,
              second,
            ),
          );
          const alphas = (weights?: number[]) =>
            inputs.map((input) =>
              [input.codes, input.levels].map((groups) =>
                groupedAlpha(groups, weights),
              ),
            );
          const [[codesBefore, levelsBefore], [codesAfter, levelsAfter]] =
            alphas();
          const [codesInterval, levelsInterval] = bootstrapIntervals(
            shared.length,
            (weights) => {
              const [[codesB, levelsB], [codesA, levelsA]] = alphas(weights);
              return [minus(codesA, codesB), minus(levelsA, levelsB)];
            },
            { resamples: BOOTSTRAP.resamples, seed: seed + 1 + p },
          );
          const a = shared.flatMap((t) => before.coded[t].codeSets[first]!);
          const b = shared.flatMap((t) => before.coded[t].codeSets[second]!);

          return {
            pair,
            transcripts: shared.length,
            prompts: a.length,
            affected: a.filter(
              (set, i) =>
                set.some((code) => touched.has(code)) ||
                b[i].some((code) => touched.has(code)),
            ).length,
            codes: {
              before: codesBefore,
              after: codesAfter,
              difference: difference(codesAfter, codesBefore, codesInterval),
            },
            levels: {
              before: levelsBefore,
              after: levelsAfter,
              difference: difference(levelsAfter, levelsBefore, levelsInterval),
            },
          };
        }),
      };
    }),
  );
}

// On the transcripts all three coded, one bootstrap draws the same transcripts for
// every pair, so the difference between two pairs' alphas gets an interval too.
function comparePairs(
  pool: CodedTranscript[],
  base: AgreementBase,
  comparedCodes: readonly string[],
  codeLevels: readonly IcapLevel[],
  seed: number,
): PairAgreement[] {
  const pairs = PAIRS.map(({ pair, first, second }) => {
    const shared = pool.filter(
      (transcript) => transcript.codeSets[first] && transcript.codeSets[second],
    );
    return { pair, first, second, shared };
  });
  const inputs = pairs.map(({ first, second, shared }) =>
    pairInputs(shared, first, second),
  );
  const estimates = inputs.map((input) => pairStatistics(input));
  const together =
    base === "allThree"
      ? bootstrapDraws(
          pool.length,
          (weights) =>
            withDifferences(
              inputs.map((input) => pairStatistics(input, weights)),
            ),
          { resamples: BOOTSTRAP.resamples, seed },
        )
      : null;
  // Where withDifferences puts the code-set and level-set differences of the AI
  // pairs, which come right after Armin–Frida in PAIRS.
  const codeDifferences = STATISTICS * PAIRS.length - 1;
  const levelDifferences = codeDifferences + PAIRS.length - 1;

  return pairs.map(({ pair, first, second, shared }, p) => {
    const draws =
      together?.slice(STATISTICS * p, STATISTICS * (p + 1)) ??
      bootstrapDraws(
        shared.length,
        (weights) => pairStatistics(inputs[p], weights),
        { resamples: BOOTSTRAP.resamples, seed: seed + 1 + p },
      );
    const [codesAlpha, levelsAlpha, ...levelAlphas] = estimates[p];
    const [codesDraws, levelsDraws, ...levelDraws] = draws;
    const a = shared.flatMap((transcript) => transcript.codeSets[first]!);
    const b = shared.flatMap((transcript) => transcript.codeSets[second]!);
    const levelsA = shared.flatMap(
      (transcript) => transcript.levelSets[first]!,
    );
    const levelsB = shared.flatMap(
      (transcript) => transcript.levelSets[second]!,
    );
    const kappa = kappaStatistics(
      shared,
      first,
      second,
      comparedCodes,
      codeLevels,
      seed + 4 + p,
    );

    return {
      pair,
      transcripts: shared.length,
      prompts: a.length,
      promptsWithoutCodes: a.filter(
        (set, i) => set.length === 0 && b[i].length === 0,
      ).length,
      codes: {
        alpha: codesAlpha,
        ...uncertainty(codesDraws),
        ...setCounts(a, b),
      },
      levels: {
        alpha: levelsAlpha,
        ...uncertainty(levelsDraws),
        ...setCounts(levelsA, levelsB),
      },
      perCode: comparedCodes.map((code) =>
        withKappa(
          categoryAgreement(
            code,
            a,
            b,
            krippendorffAlpha([flags(a, code), flags(b, code)]),
          ),
          a.length,
        ),
      ),
      perLevel: LEVELS.map((level, k) => ({
        ...withKappa(
          categoryAgreement(level, levelsA, levelsB, levelAlphas[k]),
          a.length,
        ),
        ...uncertainty(levelDraws[k]),
        kappaInterval: kappa.levels[k],
      })),
      kappa: kappa.byMinimum,
      kappaWithinLevels: LEVELS.map((level, k) => ({
        level,
        kappa: kappa.withinLevels[k],
      })),
      ...(together && first === "AI"
        ? {
            versusResearchers: {
              codes: difference(
                codesAlpha,
                estimates[0][0],
                intervalOf(together[codeDifferences + p]),
              ),
              levels: difference(
                levelsAlpha,
                estimates[0][1],
                intervalOf(together[levelDifferences + p]),
              ),
            },
          }
        : {}),
    };
  });
}

// Kappa per code is a sum of per-transcript 2 × 2 tables, so a draw only reweights
// them. The codes in each summary are chosen on all the pair's transcripts and
// stay the same in every draw; a code that a draw leaves unused has no kappa there
// and drops out of that draw's means. The same draws sum up each ICAP level's
// codes on their own (DL-097) and give each level's kappa its interval, a prompt
// having a level when it has any code on it (DL-096).
function kappaStatistics(
  shared: CodedTranscript[],
  first: Coder,
  second: Coder,
  comparedCodes: readonly string[],
  codeLevels: readonly IcapLevel[],
  seed: number,
): {
  byMinimum: KappaByMinimum[];
  withinLevels: KappaByMinimum[][];
  levels: (Interval | null)[];
} {
  const perTranscript = shared.map((transcript) =>
    comparedCodes.map((code) =>
      codeTable(
        transcript.codeSets[first]!,
        transcript.codeSets[second]!,
        code,
      ),
    ),
  );
  const totals = comparedCodes.map((_, c) =>
    sumTables(perTranscript.map((row) => row[c])),
  );

  // Most used first, so each minimum selects a prefix of a group of codes: all
  // of them, then each level's. Positions in `order` keep that order within a
  // level, and a prefix ends after the last code with that many uses.
  const order = comparedCodes
    .map((_, c) => c)
    .filter((c) => uses(totals[c]) > 0)
    .sort((x, y) => uses(totals[y]) - uses(totals[x]));
  const usesAt = (i: number) => uses(totals[order[i]]);
  const groups = [
    order.map((_, i) => i),
    ...LEVELS.map((level) =>
      order.flatMap((c, i) => (codeLevels[c] === level ? [i] : [])),
    ),
  ];
  const groupEnds = groups.map((group) =>
    group.flatMap((i, k) =>
      k === group.length - 1 || usesAt(group[k + 1]) !== usesAt(i)
        ? [k + 1]
        : [],
    ),
  );
  const estimates = groups.map((group, g) =>
    prefixSummaries(
      group.map((i) => totals[order[i]]),
      groupEnds[g],
    ),
  );

  // A draw adds up thousands of small tables. Most codes are absent from most
  // transcripts, so only the codes a transcript uses are kept, as flat numbers:
  // position in `order`, both, only first, only second. Neither follows from the
  // number of prompts.
  const position = new Map(order.map((c, i) => [c, i]));
  const sparse = perTranscript.map((row) => {
    const entries: number[] = [];
    row.forEach((table, c) => {
      const i = position.get(c);
      if (i === undefined || uses(table) === 0) return;
      entries.push(i, table.both, table.onlyFirst, table.onlySecond);
    });
    return Float64Array.from(entries);
  });
  const prompts = shared.map(
    (transcript) => transcript.codeSets[first]!.length,
  );
  const levelCounts = shared.map((transcript) =>
    Float64Array.from(
      LEVELS.flatMap((level) => {
        const table = codeTable(
          transcript.levelSets[first]!,
          transcript.levelSets[second]!,
          level,
        );
        return [table.both, table.onlyFirst, table.onlySecond];
      }),
    ),
  );
  const draws = bootstrapDraws(
    shared.length,
    (weights) => {
      const sum = new Float64Array(order.length * 3);
      const levelSum = new Float64Array(LEVELS.length * 3);
      let drawnPrompts = 0;
      sparse.forEach((entries, t) => {
        const weight = weights[t];
        if (weight === 0) return;
        drawnPrompts += weight * prompts[t];
        for (let k = 0; k < entries.length; k += 4) {
          const at = 3 * entries[k];
          sum[at] += weight * entries[k + 1];
          sum[at + 1] += weight * entries[k + 2];
          sum[at + 2] += weight * entries[k + 3];
        }
        levelCounts[t].forEach((count, k) => {
          levelSum[k] += weight * count;
        });
      });
      const table = (counts: Float64Array, i: number): CodeTable => ({
        both: counts[3 * i],
        onlyFirst: counts[3 * i + 1],
        onlySecond: counts[3 * i + 2],
        neither:
          drawnPrompts - counts[3 * i] - counts[3 * i + 1] - counts[3 * i + 2],
      });
      const tables = order.map((_, i) => table(sum, i));
      return [
        ...groups.flatMap((group, g) =>
          prefixSummaries(
            group.map((i) => tables[i]),
            groupEnds[g],
          ).flatMap(({ plain, weighted, pooled }) => [plain, weighted, pooled]),
        ),
        ...LEVELS.map((_, i) => cohenKappa(table(levelSum, i))),
      ];
    },
    { resamples: BOOTSTRAP.resamples, seed },
  );

  // The draws come group by group, three summaries per prefix.
  let offset = 0;
  const [byMinimum, ...withinLevels] = groups.map((group, g) => {
    const start = offset;
    offset += 3 * groupEnds[g].length;
    return groupEnds[g]
      .map((end, k) => {
        const at = start + 3 * k;
        const estimate = estimates[g][k];
        return {
          minUses: usesAt(group[end - 1]),
          codes: end,
          plain: { value: estimate.plain, interval: intervalOf(draws[at]) },
          weighted: {
            value: estimate.weighted,
            interval: intervalOf(draws[at + 1]),
          },
          pooled: {
            value: estimate.pooled,
            interval: intervalOf(draws[at + 2]),
          },
        };
      })
      .reverse();
  });
  return {
    byMinimum,
    withinLevels,
    levels: LEVELS.map((_, i) => intervalOf(draws[offset + i])),
  };
}

// A code's or level's kappa from its counts over all the pair's prompts.
function withKappa(
  agreement: CategoryAgreement,
  prompts: number,
): CategoryAgreement {
  return {
    ...agreement,
    kappa: cohenKappa({ ...agreement, neither: prompts - uses(agreement) }),
  };
}

function sumTables(tables: readonly CodeTable[]): CodeTable {
  return tables.reduce(
    (sum, table) => ({
      both: sum.both + table.both,
      onlyFirst: sum.onlyFirst + table.onlyFirst,
      onlySecond: sum.onlySecond + table.onlySecond,
      neither: sum.neither + table.neither,
    }),
    { both: 0, onlyFirst: 0, onlySecond: 0, neither: 0 },
  );
}

function codeTable(
  first: string[][],
  second: string[][],
  code: string,
): CodeTable {
  const table = { both: 0, onlyFirst: 0, onlySecond: 0, neither: 0 };
  first.forEach((set, i) => {
    const inFirst = set.includes(code);
    const inSecond = second[i].includes(code);
    if (inFirst && inSecond) table.both += 1;
    else if (inFirst) table.onlyFirst += 1;
    else if (inSecond) table.onlySecond += 1;
    else table.neither += 1;
  });
  return table;
}

function pairInputs(
  shared: CodedTranscript[],
  first: Coder,
  second: Coder,
): PairInputs {
  const masi = masiBetweenKeys();
  const keys = (sets: string[][]) => sets.map(setKey);
  return {
    codes: alphaGroups(
      shared.map((transcript) => [
        keys(transcript.codeSets[first]!),
        keys(transcript.codeSets[second]!),
      ]),
      masi,
    ),
    levels: alphaGroups(
      shared.map((transcript) => [
        keys(transcript.levelSets[first]!),
        keys(transcript.levelSets[second]!),
      ]),
      masi,
    ),
    perLevel: LEVELS.map((level) =>
      alphaGroups(
        shared.map((transcript) => [
          flags(transcript.levelSets[first]!, level),
          flags(transcript.levelSets[second]!, level),
        ]),
      ),
    ),
  };
}

function pairStatistics(
  inputs: PairInputs,
  weights?: number[],
): (number | null)[] {
  return [inputs.codes, inputs.levels, ...inputs.perLevel].map((input) =>
    groupedAlpha(input, weights),
  );
}

// Every pair's statistics, then each AI pair's code-set and level-set alpha minus
// Armin–Frida's: codes for both AI pairs first, then levels.
function withDifferences(perPair: (number | null)[][]): (number | null)[] {
  const [researchers, ...ai] = perPair;
  return [
    ...perPair.flat(),
    ...ai.map((statistics) => minus(statistics[0], researchers[0])),
    ...ai.map((statistics) => minus(statistics[1], researchers[1])),
  ];
}

function minus(a: number | null, b: number | null): number | null {
  return a === null || b === null ? null : a - b;
}

// The interval and Krippendorff's q from one alpha's draws.
function uncertainty(draws: number[] | null): {
  interval: Interval | null;
  q: AlphaShortfall | null;
} {
  if (!draws) return { interval: null, q: null };
  return {
    interval: percentileInterval(draws),
    q: {
      reliable: shareBelow(draws, ALPHA_MINIMUMS.reliable),
      tentative: shareBelow(draws, ALPHA_MINIMUMS.tentative),
    },
  };
}

function intervalOf(draws: number[] | null): Interval | null {
  return draws ? percentileInterval(draws) : null;
}

function difference(
  estimate: number | null,
  reference: number | null,
  interval: Interval | null,
): Difference | null {
  return estimate === null || reference === null
    ? null
    : { estimate: estimate - reference, interval };
}

function codedTranscripts(
  sessions: readonly AgreementSessionInput[],
  framework: Pick<Framework, "promptCodes">,
): {
  coded: CodedTranscript[];
  comparedCodes: string[];
  // The ICAP level of each compared code, in the same order.
  codeLevels: IcapLevel[];
} {
  const levels = promptCodeLevels(framework);
  const comparedCodes = framework.promptCodes
    .map((entry) => entry.code)
    .filter((code) => isLevel(levels.get(code)));
  const compared = new Set(comparedCodes);
  return {
    coded: sessions.map((session) =>
      codedTranscript(session, compared, levels),
    ),
    comparedCodes,
    codeLevels: comparedCodes.map((code) => levels.get(code) as IcapLevel),
  };
}

function inVariant(
  transcript: CodedTranscript,
  lesson: Lesson | null,
  base: AgreementBase,
): boolean {
  return (
    (lesson === null || transcript.session.lesson === lesson) &&
    (base === "pair" || CODERS.every((coder) => transcript.codeSets[coder]))
  );
}

function codedTranscript(
  session: AgreementSessionInput,
  comparedCodes: ReadonlySet<string>,
  levels: ReadonlyMap<string, string>,
): CodedTranscript {
  const prompts = new Set(session.prompts);
  const codeSets: CodedTranscript["codeSets"] = {};
  const levelSets: CodedTranscript["levelSets"] = {};
  for (const coder of CODERS) {
    const byPrompt = new Map<number, readonly string[]>();
    for (const entry of session.coding[coder]) {
      if (prompts.has(entry.message) && entry.codes.length > 0) {
        byPrompt.set(entry.message, entry.codes);
      }
    }
    if (byPrompt.size === 0) continue;
    const sets = session.prompts.map((message) =>
      [...new Set(byPrompt.get(message) ?? [])]
        .filter((code) => comparedCodes.has(code))
        .sort(),
    );
    codeSets[coder] = sets;
    levelSets[coder] = sets.map((set) =>
      LEVELS.filter((level) => set.some((code) => levels.get(code) === level)),
    );
  }
  return { session, codeSets, levelSets };
}

function setCounts(
  a: string[][],
  b: string[][],
): Pick<SetAgreement, "identical" | "firstTotal" | "secondTotal"> {
  return {
    identical: a.filter((set, i) => setKey(set) === setKey(b[i])).length,
    firstTotal: a.reduce((total, set) => total + set.length, 0),
    secondTotal: b.reduce((total, set) => total + set.length, 0),
  };
}

function categoryAgreement(
  category: string,
  a: string[][],
  b: string[][],
  alpha: number | null,
): CategoryAgreement {
  const inA = flags(a, category);
  const inB = flags(b, category);
  return {
    category,
    alpha,
    both: inA.filter((value, i) => value === 1 && inB[i] === 1).length,
    onlyFirst: inA.filter((value, i) => value === 1 && inB[i] === 0).length,
    onlySecond: inB.filter((value, i) => value === 1 && inA[i] === 0).length,
  };
}

function flags(sets: string[][], category: string): number[] {
  return sets.map((set) => (set.includes(category) ? 1 : 0));
}

function setKey(set: readonly string[]): string {
  return set.join(",");
}

// Sets are compared by their keys; each key is split once.
function masiBetweenKeys(): (a: string, b: string) => number {
  const sets = new Map<string, Set<string>>();
  const setOf = (key: string) => {
    let set = sets.get(key);
    if (!set) {
      set = new Set(key ? key.split(",") : []);
      sets.set(key, set);
    }
    return set;
  };
  return (a, b) => masiDistance(setOf(a), setOf(b));
}

// MASI (Passonneau 2006) gives partial credit to sets that share codes: equal sets
// are 0 apart, a set inside the other 1 - J·2/3, other overlapping sets 1 - J·1/3
// and disjoint sets 1, where J is the Jaccard index.
export function masiDistance(
  a: ReadonlySet<string>,
  b: ReadonlySet<string>,
): number {
  let shared = 0;
  for (const code of a) if (b.has(code)) shared += 1;
  if (shared === a.size && shared === b.size) return 0;
  const jaccard = shared / (a.size + b.size - shared);
  const monotonicity =
    shared === Math.min(a.size, b.size) ? 2 / 3 : shared > 0 ? 1 / 3 : 0;
  return 1 - jaccard * monotonicity;
}

function isLevel(level: string | undefined): level is IcapLevel {
  return (LEVELS as readonly (string | undefined)[]).includes(level);
}
