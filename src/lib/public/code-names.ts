import type { IcapLevel } from "@/lib/admin/icap-counts";

// The framework's English code names, as the researchers translated them; the
// framework file holds the Swedish ones.
export const CODE_NAMES: Record<string, string> = {
  P1: "Decision delegation",
  P2: "Factual query",
  P3: "Troubleshooting delegation",
  P4: "Idea delegation",
  P5: "Cause delegation",
  P6: "Problem-oriented troubleshooting",
  P7: "Project delegation",
  P8: "Step-by-step request",
  P9: "Repeated solution request",
  A1: "Asking the GenAI to re-explain",
  A2: "Decision delegation",
  A3: "Justification request",
  A4: "Restating GenAI output",
  A5: "Selection between AI-provided alternatives",
  A6: "Precise reporting",
  C1: "AI-supported planning",
  C2: "Independent first attempt",
  C3: "Explanation and verification",
  C4: "Hypothesis-driven troubleshooting",
  C5: "Hypothesis presentation",
  C6: "Linking to prior knowledge",
  C7: "Critically disputing GenAI",
  C8: "Metacognitive monitoring",
  C9: "Transfer, analogy or comparison",
  C10: "Strategic help-seeking",
  C11: "Project idea verification",
};

// From the researchers' English list of the sequence codes, in its three groups.
export const SEQUENCE_NAMES: Record<string, string> = {
  S1: "Reclaiming agency",
  S2: "Delegation creep",
  S3: "Direct answer-seeking sequence",
  S4: "Error propagation",
  S5: "Explanations without uptake",
  S6: "Individual dialogue",
  S7: "Productive co-creation",
  S8: "Sparse and targeted use",
};
export const SEQUENCE_GROUPS: readonly (readonly string[])[] = [
  ["S1", "S2"],
  ["S3", "S4", "S5", "S6"],
  ["S7", "S8"],
];

// ICAP (Chi and Wylie, 2014).
export const LEVEL_NAMES: Record<IcapLevel, string> = {
  P: "Passive",
  A: "Active",
  C: "Constructive",
};

export const ICAP_LEVELS: readonly IcapLevel[] = ["P", "A", "C"];

export type NamedCode = { code: string; name: string };

// Every prompt code starts with its level's letter, which a test checks against
// the framework file.
export function codesOfLevel(level: IcapLevel): NamedCode[] {
  return Object.entries(CODE_NAMES)
    .filter(([code]) => code.startsWith(level))
    .map(([code, name]) => ({ code, name }));
}

export function sequenceGroups(): NamedCode[][] {
  return SEQUENCE_GROUPS.map((group) =>
    group.map((code) => ({ code, name: SEQUENCE_NAMES[code] })),
  );
}

// The codes /framework lists, and so the only ones that can have a description.
export const DESCRIBED_CODES: readonly string[] = [
  ...Object.keys(CODE_NAMES),
  ...Object.keys(SEQUENCE_NAMES),
];
