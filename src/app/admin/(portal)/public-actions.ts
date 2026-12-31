"use server";

import { updateTag } from "next/cache";

import { getCurrentResearcher } from "@/lib/admin/auth";
import { CODE_DESCRIPTIONS_TAG } from "@/lib/public/cached-code-descriptions";
import { PUBLIC_STATISTICS_TAG } from "@/lib/public/cached-statistics";
import {
  parseDescriptionChanges,
  type CodeDescriptions,
} from "@/lib/public/code-descriptions";
import { saveCodeDescriptions } from "@/lib/public/code-descriptions-store";
import { publishPublicStatistics } from "@/lib/public/store";

// The only way the start page's figures change, apart from a new deployment
// (DL-102).
export async function publishPublicStatisticsAction(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  const researcher = await getCurrentResearcher();
  if (!researcher) return { ok: false, error: "Du är inte längre inloggad." };

  try {
    await publishPublicStatistics(researcher.id);
  } catch (error) {
    console.error(
      "ADMIN-PUBLIC-STATISTICS",
      error instanceof Error ? error.name : "unknown",
    );
    return {
      ok: false,
      error:
        "Publiceringen misslyckades. Startsidan visar det förra resultatet.",
    };
  }
  updateTag(PUBLIC_STATISTICS_TAG);
  return { ok: true };
}

// Saved texts show on /framework at once (DL-108). `changes` holds only the codes
// the researcher changed, with an empty text for a removed description.
export async function saveCodeDescriptionsAction(
  changes: unknown,
): Promise<
  { ok: true; descriptions: CodeDescriptions } | { ok: false; error: string }
> {
  const researcher = await getCurrentResearcher();
  if (!researcher) return { ok: false, error: "Du är inte längre inloggad." };

  const parsed = parseDescriptionChanges(changes);
  if (!parsed) {
    return { ok: false, error: "Beskrivningarna kunde inte sparas." };
  }

  let descriptions: CodeDescriptions;
  try {
    ({ descriptions } = await saveCodeDescriptions(researcher.id, parsed));
  } catch (error) {
    console.error(
      "ADMIN-CODE-DESCRIPTIONS",
      error instanceof Error ? error.name : "unknown",
    );
    return {
      ok: false,
      error: "Beskrivningarna kunde inte sparas. Försök igen.",
    };
  }
  updateTag(CODE_DESCRIPTIONS_TAG);
  return { ok: true, descriptions };
}
