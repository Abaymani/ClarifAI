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

// ICAP (Chi and Wylie, 2014).
export const LEVEL_NAMES: Record<IcapLevel, string> = {
  P: "Passive",
  A: "Active",
  C: "Constructive",
};
