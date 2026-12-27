"use server";

import { updateTag } from "next/cache";

import { getCurrentResearcher } from "@/lib/admin/auth";
import { PUBLIC_STATISTICS_TAG } from "@/lib/public/cached-statistics";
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
