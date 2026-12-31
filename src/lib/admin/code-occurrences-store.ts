// The `AI-koder` page's stored result (DL-107) and its random examples.
import "server-only";

import { Timestamp } from "firebase-admin/firestore";

import type { ResearcherId } from "@/lib/admin/auth";
import {
  codeOccurrences,
  codeOccurrencesSchema,
  pickOccurrence,
  type CodeOccurrences,
  type StoredCodeOccurrences,
} from "@/lib/admin/code-occurrences";
import { studyParticipantCode } from "@/lib/admin/lesson-one-codes";
import { getAdminSessionById, loadLessonOneCodes } from "@/lib/admin/store";
import { getDb } from "@/lib/firebase/admin";
import type { Lesson } from "@/lib/session/credentials";
import { sessionFromDocument } from "@/lib/session/store";

export const CODE_OCCURRENCES_COLLECTION = "codeOccurrences";
export const CODE_OCCURRENCES_DOC = "latest";

// Reads every session once, fresh rather than from the portal's ten-minute cache
// (DL-081), and no researcher coding, since only the AI's codes are counted.
export async function calculateCodeOccurrences(
  researcherId: ResearcherId,
  now: Date = new Date(),
): Promise<StoredCodeOccurrences> {
  const [sessions, lessonOneCodes] = await Promise.all([
    getDb().collection("sessions").get(),
    loadLessonOneCodes(),
  ]);
  const mapping =
    lessonOneCodes.status === "applied" ? lessonOneCodes.codes : null;
  const result = codeOccurrences(
    sessions.docs.map((doc) => {
      const session = sessionFromDocument(doc.id, doc.data());
      return {
        sessionId: session.id,
        participantCode: studyParticipantCode(
          mapping,
          session.participantCode,
          session.lesson,
        ),
        lesson: session.lesson,
        prompts:
          session.transcript?.messages
            .filter((message) => message.role === "student")
            .map((message) => message.index) ?? [],
        ai:
          session.analysis?.prompts.map((prompt) => ({
            message: prompt.message,
            codes: prompt.codes.map((coded) => coded.code),
          })) ?? [],
      };
    }),
  );
  // JSON text, as for the agreement result: nobody queries it value by value.
  await occurrencesDoc().set({
    calculatedAt: Timestamp.fromDate(now),
    calculatedBy: researcherId,
    result: JSON.stringify(result),
  });
  return {
    ...result,
    calculatedAt: now.toISOString(),
    calculatedBy: researcherId,
  };
}

// Null before the first run, or for a result stored in a shape this version
// cannot read; calculating again replaces it.
export async function loadCodeOccurrences(): Promise<StoredCodeOccurrences | null> {
  const data = (await occurrencesDoc().get()).data();
  if (
    !data ||
    !(data.calculatedAt instanceof Timestamp) ||
    (data.calculatedBy !== "R1" && data.calculatedBy !== "R2") ||
    typeof data.result !== "string"
  ) {
    return null;
  }
  let result: unknown;
  try {
    result = JSON.parse(data.result);
  } catch {
    return null;
  }
  const parsed = codeOccurrencesSchema.safeParse(result);
  if (!parsed.success) return null;
  return {
    ...parsed.data,
    calculatedAt: data.calculatedAt.toDate().toISOString(),
    calculatedBy: data.calculatedBy,
  };
}

export type CodeExample = {
  key: string;
  participantCode: string;
  lesson: Lesson;
  message: number;
  text: string;
  // The AI's quote from the prompt and its reason for this code.
  excerpt: string;
  justification: string;
  // Every code the AI gave the prompt, most important first (DL-039).
  codes: string[];
  // Prompts with the code: all of them, and those not yet shown.
  total: number;
  remaining: number;
  restarted: boolean;
};

export type CodeExampleResult =
  | { ok: true; example: CodeExample }
  | { ok: false; problem: "unused" }
  // The session no longer has this code on that prompt, so the stored result is
  // older than the coding.
  | { ok: false; problem: "changed"; key: string };

// Reads only the one session the prompt is in. Its text is returned to the
// researcher's browser and never cached on the server (DL-081).
export async function drawCodeExample(
  result: CodeOccurrences,
  code: string,
  seen: ReadonlySet<string>,
  random?: () => number,
): Promise<CodeExampleResult> {
  const picked = pickOccurrence(result, code, seen, random);
  if (!picked) return { ok: false, problem: "unused" };

  const { transcript, message, key } = picked;
  const session = await getAdminSessionById(transcript.sessionId);
  const prompt = session?.analysis?.prompts.find(
    (entry) => entry.message === message,
  );
  const coded = prompt?.codes.find((entry) => entry.code === code);
  const text = session?.transcript?.messages.find(
    (entry) => entry.index === message && entry.role === "student",
  )?.text;
  if (!prompt || !coded || text === undefined) {
    return { ok: false, problem: "changed", key };
  }
  return {
    ok: true,
    example: {
      key,
      participantCode: transcript.participantCode,
      lesson: transcript.lesson,
      message,
      text,
      excerpt: coded.excerpt,
      justification: coded.justification,
      codes: prompt.codes.map((entry) => entry.code),
      total: result.codes[code]?.length ?? 0,
      remaining: picked.remaining,
      restarted: picked.restarted,
    },
  };
}

function occurrencesDoc() {
  return getDb()
    .collection(CODE_OCCURRENCES_COLLECTION)
    .doc(CODE_OCCURRENCES_DOC);
}
