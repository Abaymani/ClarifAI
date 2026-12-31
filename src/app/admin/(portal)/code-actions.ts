"use server";

import { updateTag } from "next/cache";
import { z } from "zod";

import { getCurrentResearcher } from "@/lib/admin/auth";
import {
  CODE_OCCURRENCES_TAG,
  cachedCodeOccurrences,
} from "@/lib/admin/cached-code-occurrences";
import {
  calculateCodeOccurrences,
  drawCodeExample,
  type CodeExample,
} from "@/lib/admin/code-occurrences-store";

const SIGNED_OUT = "Du är inte längre inloggad.";

// One full read of the sessions; the page then shows the stored result (DL-107).
export async function calculateCodeOccurrencesAction(): Promise<
  { ok: true } | { ok: false; error: string }
> {
  const researcher = await getCurrentResearcher();
  if (!researcher) return { ok: false, error: SIGNED_OUT };

  try {
    await calculateCodeOccurrences(researcher.id);
  } catch (error) {
    console.error(
      "ADMIN-CODE-OCCURRENCES",
      error instanceof Error ? error.name : "unknown",
    );
    return {
      ok: false,
      error: "Beräkningen misslyckades. Sidan visar det förra resultatet.",
    };
  }
  updateTag(CODE_OCCURRENCES_TAG);
  return { ok: true };
}

const drawInput = z.object({
  code: z.string().min(1).max(20),
  // Keys of the prompts already shown for the code, so none repeats too soon.
  seen: z.array(z.string().max(80)).max(20_000),
});

export async function drawCodeExampleAction(
  code: string,
  seen: readonly string[],
): Promise<
  | { ok: true; example: CodeExample }
  | { ok: false; error: string; key?: string }
> {
  const researcher = await getCurrentResearcher();
  if (!researcher) return { ok: false, error: SIGNED_OUT };
  const input = drawInput.safeParse({ code, seen });
  if (!input.success) return { ok: false, error: "Ogiltig kod." };

  const stored = await cachedCodeOccurrences();
  if (!stored) {
    return {
      ok: false,
      error: "Beräkna först, så finns det promptar att visa.",
    };
  }
  try {
    const result = await drawCodeExample(
      stored,
      input.data.code,
      new Set(input.data.seen),
    );
    if (result.ok) return result;
    if (result.problem === "unused") {
      return { ok: false, error: "AI:n har inte gett någon prompt koden." };
    }
    return {
      ok: false,
      key: result.key,
      error:
        "Prompten har inte längre koden i AI-kodningen, så resultatet är äldre än kodningen. Beräkna igen, eller slumpa en ny.",
    };
  } catch (error) {
    console.error(
      "ADMIN-CODE-EXAMPLE",
      error instanceof Error ? error.name : "unknown",
    );
    return { ok: false, error: "Prompten kunde inte hämtas. Försök igen." };
  }
}
