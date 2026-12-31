// The researchers' English descriptions of the codes on /framework (DL-108).
// Shared by the portal's editor, its server action and the store.
import { z } from "zod";

import { DESCRIBED_CODES } from "@/lib/public/code-names";

// Code → description. A code without a description is left out.
export type CodeDescriptions = Record<string, string>;

export const DESCRIPTION_MAX_LENGTH = 2000;

export function normaliseDescription(text: string): string {
  return text.replace(/\r\n?/g, "\n").trim();
}

// The codes whose draft differs from what is saved, with the new text; an empty
// text removes the description. Sending only these keeps a researcher's save
// from undoing the other researcher's changes to other codes.
export function changedDescriptions(
  saved: CodeDescriptions,
  drafts: CodeDescriptions,
): CodeDescriptions {
  const changes: CodeDescriptions = {};
  for (const code of DESCRIBED_CODES) {
    const draft = normaliseDescription(drafts[code] ?? "");
    if (draft !== (saved[code] ?? "")) changes[code] = draft;
  }
  return changes;
}

const knownCode = z.string().refine((code) => DESCRIBED_CODES.includes(code));
const changesSchema = z.record(
  knownCode,
  z
    .string()
    .transform(normaliseDescription)
    .pipe(z.string().max(DESCRIPTION_MAX_LENGTH)),
);

// Null for anything but known codes with texts within the limit.
export function parseDescriptionChanges(
  input: unknown,
): CodeDescriptions | null {
  const parsed = changesSchema.safeParse(input);
  return parsed.success ? parsed.data : null;
}

export function applyDescriptionChanges(
  saved: CodeDescriptions,
  changes: CodeDescriptions,
): CodeDescriptions {
  const next = { ...saved };
  for (const [code, text] of Object.entries(changes)) {
    if (text) next[code] = text;
    else delete next[code];
  }
  return next;
}
