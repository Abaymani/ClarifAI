// How often the AI gave each prompt code, for the `AI-koder` page (DL-107). The
// result is calculated once and stored, so visits and random examples never read
// every session again. It holds participant codes, lessons and message numbers,
// never transcript text.
import { z } from "zod";

import type { PromptCodes } from "@/lib/admin/coder-agreement";
import { promptCodeLevels, type IcapLevel } from "@/lib/admin/icap-counts";
import { compareParticipantCodes } from "@/lib/admin/participant-codes";
import type { Framework } from "@/lib/analysis/framework";
import { LESSONS, type Lesson } from "@/lib/session/credentials";

export type CodeOccurrenceSession = {
  sessionId: string;
  // The code the portal shows the session under (DL-072).
  participantCode: string;
  lesson: Lesson;
  // The student prompts' message numbers.
  prompts: readonly number[];
  ai: readonly PromptCodes[];
};

export type CodeOccurrenceTranscript = {
  sessionId: string;
  participantCode: string;
  lesson: Lesson;
  prompts: number;
};

// A prompt with the code: [index into `transcripts`, message number].
export type CodeOccurrence = readonly [transcript: number, message: number];

export type CodeOccurrences = {
  // Every transcript the AI has coded, sorted by participant and lesson.
  transcripts: CodeOccurrenceTranscript[];
  // Every code the AI gave, NA included, with its prompts in transcript order.
  codes: Record<string, CodeOccurrence[]>;
};

export type StoredCodeOccurrences = CodeOccurrences & {
  calculatedAt: string;
  calculatedBy: "R1" | "R2";
};

export function codeOccurrences(
  sessions: readonly CodeOccurrenceSession[],
): CodeOccurrences {
  const transcripts: CodeOccurrenceTranscript[] = [];
  const codes = new Map<string, CodeOccurrence[]>();
  const sorted = [...sessions].sort(
    (a, b) =>
      compareParticipantCodes(a.participantCode, b.participantCode) ||
      a.lesson - b.lesson,
  );
  for (const session of sorted) {
    const prompts = new Set(session.prompts);
    const coded = session.ai
      .filter(
        (prompt) => prompts.has(prompt.message) && prompt.codes.length > 0,
      )
      .sort((a, b) => a.message - b.message);
    // Coded once the AI gave any student prompt a code, NA included, as on the
    // agreement page (DL-076).
    if (coded.length === 0) continue;

    const index =
      transcripts.push({
        sessionId: session.sessionId,
        participantCode: session.participantCode,
        lesson: session.lesson,
        prompts: prompts.size,
      }) - 1;
    for (const prompt of coded) {
      for (const code of new Set(prompt.codes)) {
        const list = codes.get(code) ?? [];
        list.push([index, prompt.message]);
        codes.set(code, list);
      }
    }
  }
  return { transcripts, codes: Object.fromEntries(codes) };
}

export type CodeOccurrenceRow = {
  code: string;
  name: string;
  level: IcapLevel;
  prompts: number;
  // Prompts with the code in lessons 1–4.
  lessons: number[];
  // As code and lesson, "801 L2" (DL-104).
  transcripts: string[];
  students: string[];
};

export type CodeOccurrenceSummary = {
  transcripts: string[];
  students: string[];
  prompts: number;
  rows: CodeOccurrenceRow[];
};

const LEVELS: readonly string[] = ["P", "A", "C"] satisfies IcapLevel[];

// The framework's P, A and C codes in its order, unused ones included. NA codes
// and codes no longer in the framework are left out.
export function codeOccurrenceSummary(
  result: CodeOccurrences,
  framework: Pick<Framework, "promptCodes">,
): CodeOccurrenceSummary {
  const levels = promptCodeLevels(framework);
  const rows = framework.promptCodes.flatMap((entry): CodeOccurrenceRow[] => {
    const level = levels.get(entry.code) ?? "";
    if (!LEVELS.includes(level)) return [];
    const occurrences = result.codes[entry.code] ?? [];
    const lessons = LESSONS.map(() => 0);
    const transcripts = new Set<number>();
    for (const [transcript] of occurrences) {
      const stored = result.transcripts[transcript];
      if (!stored) continue;
      lessons[stored.lesson - 1] += 1;
      transcripts.add(transcript);
    }
    const stored = [...transcripts].map((index) => result.transcripts[index]);
    return [
      {
        code: entry.code,
        name: entry.name,
        level: level as IcapLevel,
        prompts: lessons.reduce((sum, count) => sum + count, 0),
        lessons,
        transcripts: transcriptLabels(stored),
        students: studentCodes(stored),
      },
    ];
  });
  return {
    transcripts: transcriptLabels(result.transcripts),
    students: studentCodes(result.transcripts),
    prompts: result.transcripts.reduce(
      (sum, transcript) => sum + transcript.prompts,
      0,
    ),
    rows,
  };
}

// Already sorted by participant and lesson, as `codeOccurrences` stores them.
function transcriptLabels(
  transcripts: readonly CodeOccurrenceTranscript[],
): string[] {
  return transcripts.map(
    (transcript) => `${transcript.participantCode} L${transcript.lesson}`,
  );
}

function studentCodes(
  transcripts: readonly CodeOccurrenceTranscript[],
): string[] {
  return [
    ...new Set(transcripts.map((transcript) => transcript.participantCode)),
  ];
}

export function occurrenceKey(sessionId: string, message: number): string {
  return `${sessionId}:${message}`;
}

export type PickedOccurrence = {
  transcript: CodeOccurrenceTranscript;
  message: number;
  key: string;
  // Prompts with the code not yet shown, this one excluded.
  remaining: number;
  // Every prompt with the code had been shown, so the draw started over.
  restarted: boolean;
};

// A prompt with the code, at random among those not yet shown; once all have
// been shown, among all of them again.
export function pickOccurrence(
  result: CodeOccurrences,
  code: string,
  seen: ReadonlySet<string>,
  random: () => number = Math.random,
): PickedOccurrence | null {
  const all = (result.codes[code] ?? []).flatMap(([index, message]) => {
    const transcript = result.transcripts[index];
    return transcript
      ? [
          {
            transcript,
            message,
            key: occurrenceKey(transcript.sessionId, message),
          },
        ]
      : [];
  });
  if (all.length === 0) return null;

  const unseen = all.filter((occurrence) => !seen.has(occurrence.key));
  const restarted = unseen.length === 0;
  const pool = restarted ? all : unseen;
  const picked =
    pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
  return { ...picked, remaining: pool.length - 1, restarted };
}

const lessonSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
]);

export const codeOccurrencesSchema = z.object({
  transcripts: z.array(
    z.object({
      sessionId: z.string(),
      participantCode: z.string(),
      lesson: lessonSchema,
      prompts: z.number().int().nonnegative(),
    }),
  ),
  codes: z.record(
    z.string(),
    z.array(
      z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative()]),
    ),
  ),
});
