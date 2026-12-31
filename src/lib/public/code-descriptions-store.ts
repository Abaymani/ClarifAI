// The descriptions on /framework (DL-108): written from the portal's Startsidan,
// read by the public page. Only the researchers' own texts are stored here.
import "server-only";

import { Timestamp } from "firebase-admin/firestore";
import { z } from "zod";

import type { ResearcherId } from "@/lib/admin/auth";
import { getDb } from "@/lib/firebase/admin";
import {
  applyDescriptionChanges,
  type CodeDescriptions,
} from "@/lib/public/code-descriptions";

export const PUBLIC_CONTENT_COLLECTION = "publicContent";
export const CODE_DESCRIPTIONS_DOC = "codeDescriptions";

export type SavedCodeDescriptions = {
  descriptions: CodeDescriptions;
  // Null before the first save.
  updatedAt: string | null;
  updatedBy: ResearcherId | null;
};

const storedSchema = z.object({
  descriptions: z.record(z.string(), z.string()),
  updatedAt: z.instanceof(Timestamp),
  updatedBy: z.enum(["R1", "R2"]),
});

const EMPTY: SavedCodeDescriptions = {
  descriptions: {},
  updatedAt: null,
  updatedBy: null,
};

function parse(data: unknown): SavedCodeDescriptions {
  const parsed = storedSchema.safeParse(data);
  if (!parsed.success) return EMPTY;
  return {
    descriptions: parsed.data.descriptions,
    updatedAt: parsed.data.updatedAt.toDate().toISOString(),
    updatedBy: parsed.data.updatedBy,
  };
}

export async function loadCodeDescriptions(): Promise<SavedCodeDescriptions> {
  return parse((await descriptionsDoc().get()).data());
}

// `changes` comes from parseDescriptionChanges. In a transaction, so two
// researchers saving different codes at once both keep their texts.
export async function saveCodeDescriptions(
  researcherId: ResearcherId,
  changes: CodeDescriptions,
): Promise<SavedCodeDescriptions> {
  const doc = descriptionsDoc();
  return getDb().runTransaction(async (tx) => {
    const saved = parse((await tx.get(doc)).data());
    const descriptions = applyDescriptionChanges(saved.descriptions, changes);
    const updatedAt = Timestamp.now();
    tx.set(doc, { descriptions, updatedAt, updatedBy: researcherId });
    return {
      descriptions,
      updatedAt: updatedAt.toDate().toISOString(),
      updatedBy: researcherId,
    };
  });
}

function descriptionsDoc() {
  return getDb()
    .collection(PUBLIC_CONTENT_COLLECTION)
    .doc(CODE_DESCRIPTIONS_DOC);
}
