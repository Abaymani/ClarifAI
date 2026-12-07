import "server-only";

import { cache } from "react";
import { Timestamp, type DocumentReference } from "firebase-admin/firestore";
import { z } from "zod";

import type { ResearcherId } from "@/lib/admin/auth";
import { adminLessonAnalysisRequestFromDocument } from "@/lib/admin/analysis";
import {
  calculateCoderAgreement,
  compareFrameworkChanges,
  type AgreementSessionInput,
  type ChangeVariant,
  type CoderAgreement,
  type PromptCodes,
  type StoredCoderAgreement,
} from "@/lib/admin/coder-agreement";
import {
  applyFrameworkChanges,
  frameworkChangesProblem,
  type FrameworkChange,
} from "@/lib/admin/framework-changes";
import { icapCounts, promptCodeLevels } from "@/lib/admin/icap-counts";
import {
  LESSON_ONE_CODES_COLLECTION,
  LESSON_ONE_CODES_DOC,
  codesToCheckForOwnLessonOne,
  parseLessonOneCodes,
  storedParticipantCode,
  studyParticipantCode,
  type LessonOneCodesState,
} from "@/lib/admin/lesson-one-codes";
import { countWords } from "@/lib/admin/reflection-words";
import {
  studentDevelopment,
  type ReflectionWordsInput,
  type StudentDevelopment,
} from "@/lib/admin/student-development";
import { MAX_REFLECTION_COMMENT_LENGTH } from "@/lib/admin/types";
import type {
  AdminParticipantOverview,
  AdminReflectionAssessment,
  AdminReflectionWords,
  AdminSession,
  ReflectionCommentsByResearcher,
  ResearcherCoding,
  ResearcherPromptCoding,
  ResearcherReflectionComment,
  ResearcherSequenceCoding,
} from "@/lib/admin/types";
import { loadFramework } from "@/lib/analysis/framework";
import { getDb } from "@/lib/firebase/admin";
import type { Lesson } from "@/lib/session/credentials";
import { sessionFromDocument } from "@/lib/session/store";
import type { Session } from "@/lib/session/types";

const PARTICIPANTS = "participants";
const SESSIONS = "sessions";
const RESEARCHER_CODING = "researcherCoding";
const RESEARCHER_REFLECTION_COMMENTS = "researcherReflectionComments";
const ENTRIES = "entries";
const CODER_AGREEMENT_COLLECTION = "coderAgreement";
const CODER_AGREEMENT_DOC = "latest";
export const MAX_RESEARCHER_NOTE_LENGTH = 5_000;

// Read once per request. A mapping that cannot be applied safely is ignored as a
// whole, so no lesson 1 is ever shown under two participants (DL-072).
export const loadLessonOneCodes = cache(
  async (): Promise<LessonOneCodesState> => {
    const db = getDb();
    const snapshot = await db
      .collection(LESSON_ONE_CODES_COLLECTION)
      .doc(LESSON_ONE_CODES_DOC)
      .get();
    if (!snapshot.exists) return { status: "none" };

    const parsed = parseLessonOneCodes(snapshot.data()?.codes);
    if (!parsed.ok) return { status: "ignored", problem: parsed.problem };

    const toCheck = codesToCheckForOwnLessonOne(parsed.codes);
    const own =
      toCheck.length > 0
        ? await db.getAll(
            ...toCheck.map((code) => db.collection(SESSIONS).doc(`${code}_1`)),
          )
        : [];
    const conflict = own.find((session) => session.exists);
    if (conflict) {
      return {
        status: "ignored",
        problem: { kind: "conflict", code: conflict.id.split("_")[0] },
      };
    }
    return { status: "applied", codes: parsed.codes };
  },
);

export async function listAdminOverview(): Promise<AdminParticipantOverview[]> {
  const db = getDb();
  const [participants, sessions, codingEntries, lessonOneCodes] =
    await Promise.all([
      db.collection(PARTICIPANTS).get(),
      db.collection(SESSIONS).get(),
      db.collectionGroup(ENTRIES).select("researcherId").get(),
      loadLessonOneCodes(),
    ]);
  const codes =
    lessonOneCodes.status === "applied" ? lessonOneCodes.codes : null;
  const levels = promptCodeLevels(loadFramework());

  const codingBySession = new Map<string, Set<ResearcherId>>();
  for (const doc of codingEntries.docs) {
    const owner = researcherCodingEntryOwner(doc.ref.path);
    if (!owner) continue;
    const { sessionId, researcherId } = owner;
    const researchers = codingBySession.get(sessionId) ?? new Set();
    researchers.add(researcherId);
    codingBySession.set(sessionId, researchers);
  }

  const byParticipant = new Map<string, AdminParticipantOverview>();
  for (const doc of participants.docs) {
    const code = String(doc.data().code ?? doc.id);
    byParticipant.set(code, { participantCode: code, sessions: {} });
  }
  for (const doc of sessions.docs) {
    const session = sessionFromDocument(doc.id, doc.data());
    const participantCode = studyParticipantCode(
      codes,
      session.participantCode,
      session.lesson,
    );
    const participant = byParticipant.get(participantCode) ?? {
      participantCode,
      sessions: {},
    };
    participant.sessions[session.lesson] = {
      participantCode,
      ...(participantCode !== session.participantCode
        ? { submittedCode: session.participantCode }
        : {}),
      lesson: session.lesson,
      state: session.status === "completed" ? "completed" : "started",
      status: session.status,
      transcriptSubmission: session.transcriptSubmission,
      codedBy: (["R1", "R2"] as const).filter((researcherId) =>
        codingBySession.get(session.id)?.has(researcherId),
      ),
      reflectionAssessment: reflectionAssessment(session),
      ...(session.analysis
        ? { aiCodeCounts: icapCounts(session.analysis, levels) }
        : {}),
      ...(session.lesson === 2 || session.lesson === 3
        ? { reflectionWords: reflectionWords(session) }
        : {}),
    };
    byParticipant.set(participantCode, participant);
  }

  return [...byParticipant.values()].sort((a, b) =>
    a.participantCode.localeCompare(b.participantCode, "sv", {
      numeric: true,
    }),
  );
}

function reflectionAssessment(session: Session): AdminReflectionAssessment {
  const items =
    session.reflectionQuestions?.items.filter((item) => item.basedOn) ?? [];
  if (items.length === 0) return { state: "unavailable" };
  if (!session.reflectionResponses) return { state: "not_submitted" };

  const responseByItem = new Map(
    session.reflectionResponses.items.map((response) => [
      response.itemId,
      response,
    ]),
  );
  return {
    state: "submitted",
    agreements: items.map(
      (item) => responseByItem.get(item.id)?.agreement ?? null,
    ),
  };
}

// Counted from the sessions this read already loads, so it costs no extra reads;
// only the numbers reach the ten-minute cache, never the answers (DL-085).
function reflectionWords(session: Session): AdminReflectionWords {
  const items = session.reflectionQuestions?.items ?? [];
  if (items.length === 0) return { state: "unavailable" };
  if (!session.reflectionResponses) {
    return { state: "not_submitted", moments: items.length };
  }

  const answerByItem = new Map(
    session.reflectionResponses.items.map((response) => [
      response.itemId,
      response.answer,
    ]),
  );
  return {
    state: "submitted",
    moments: items.map((item) => countWords(answerByItem.get(item.id) ?? "")),
  };
}

// Compares every transcript's prompt coding and replaces the stored result, which
// both researchers then see until the next run (DL-076).
export async function runCoderAgreement(
  researcherId: ResearcherId,
  now: Date = new Date(),
): Promise<StoredCoderAgreement> {
  const agreement = calculateCoderAgreement(
    await loadAgreementInputs(),
    loadFramework(),
  );
  // As JSON text, Firestore does not index the result value by value; nobody
  // queries it.
  await getDb()
    .collection(CODER_AGREEMENT_COLLECTION)
    .doc(CODER_AGREEMENT_DOC)
    .set({
      calculatedAt: Timestamp.fromDate(now),
      calculatedBy: researcherId,
      result: JSON.stringify(agreement),
    });
  return {
    ...agreement,
    calculatedAt: now.toISOString(),
    calculatedBy: researcherId,
  };
}

// Only reads: the changes are made to a copy in memory, and nothing, not even the
// result, is written (DL-078).
export async function tryFrameworkChanges(
  changes: readonly FrameworkChange[],
  // Already read inputs, such as the portal's cached copy (DL-081).
  inputs?: readonly AgreementSessionInput[],
): Promise<
  { ok: true; variants: ChangeVariant[] } | { ok: false; problem: string }
> {
  const framework = loadFramework();
  const problem = frameworkChangesProblem(changes, framework);
  if (problem) return { ok: false, problem };

  const sessions = inputs ?? (await loadAgreementInputs());
  return {
    ok: true,
    variants: compareFrameworkChanges(
      sessions,
      framework,
      applyFrameworkChanges(sessions, framework, changes),
    ),
  };
}

// Only reads: the development page never changes a session or any coding (DL-079).
export async function loadStudentDevelopment(): Promise<StudentDevelopment[]> {
  const [{ inputs, sessions }, lessonOneCodes] = await Promise.all([
    readAgreementInputs(),
    loadLessonOneCodes(),
  ]);
  // Counted from the sessions already read for the coding, so the word counts
  // cost no extra reads (DL-089).
  const reflections = sessions.flatMap((session): ReflectionWordsInput[] =>
    session.lesson === 2 || session.lesson === 3
      ? [
          {
            participantCode: session.participantCode,
            lesson: session.lesson,
            words: reflectionWords(session),
          },
        ]
      : [],
  );
  return studentDevelopment(
    inputs,
    loadFramework(),
    lessonOneCodes.status === "applied" ? lessonOneCodes.codes : null,
    reflections,
  );
}

// Every transcript's student prompts with Armin's, Frida's and the AI's prompt
// codes, read without writing anything.
export async function loadAgreementInputs(): Promise<AgreementSessionInput[]> {
  return (await readAgreementInputs()).inputs;
}

async function readAgreementInputs(): Promise<{
  inputs: AgreementSessionInput[];
  sessions: Session[];
}> {
  const db = getDb();
  const [sessions, entries] = await Promise.all([
    db.collection(SESSIONS).get(),
    db.collectionGroup(ENTRIES).get(),
  ]);

  const codingBySession = new Map<
    string,
    Record<ResearcherId, PromptCodes[]>
  >();
  for (const doc of entries.docs) {
    const owner = researcherCodingEntryOwner(doc.ref.path);
    if (!owner) continue;
    for (const entry of parseEntry(doc.id, doc.data(), owner.researcherId)) {
      if (entry.kind !== "prompt") continue;
      const coding = codingBySession.get(owner.sessionId) ?? { R1: [], R2: [] };
      coding[owner.researcherId].push({
        message: entry.message,
        codes: entry.codes,
      });
      codingBySession.set(owner.sessionId, coding);
    }
  }

  const parsed = sessions.docs.map((doc) =>
    sessionFromDocument(doc.id, doc.data()),
  );
  const inputs = parsed.flatMap((session): AgreementSessionInput[] => {
    const prompts =
      session.transcript?.messages
        .filter((message) => message.role === "student")
        .map((message) => message.index) ?? [];
    if (prompts.length === 0) return [];
    return [
      {
        sessionId: session.id,
        participantCode: session.participantCode,
        lesson: session.lesson,
        prompts,
        coding: {
          ...(codingBySession.get(session.id) ?? { R1: [], R2: [] }),
          AI:
            session.analysis?.prompts.map((prompt) => ({
              message: prompt.message,
              codes: prompt.codes.map((coded) => coded.code),
            })) ?? [],
        },
      },
    ];
  });
  return { inputs, sessions: parsed };
}

// Null before the first run, or for a result stored in a shape this version
// cannot read; running again replaces it.
export async function loadCoderAgreement(): Promise<StoredCoderAgreement | null> {
  const snapshot = await getDb()
    .collection(CODER_AGREEMENT_COLLECTION)
    .doc(CODER_AGREEMENT_DOC)
    .get();
  const data = snapshot.data();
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
  const parsed = coderAgreementSchema.safeParse(result);
  if (!parsed.success) return null;
  return {
    ...parsed.data,
    calculatedAt: data.calculatedAt.toDate().toISOString(),
    calculatedBy: data.calculatedBy,
  };
}

const lessonSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
]);
const pairSchema = z.enum(["R1-R2", "AI-R1", "AI-R2"]);
const boundsSchema = z.tuple([z.number(), z.number()]);
// Optional: results stored before DL-077 have no intervals.
const intervalSchema = boundsSchema.nullable().optional();
const differenceSchema = z
  .object({ estimate: z.number(), interval: boundsSchema.nullable() })
  .nullable();
// Optional: results stored before DL-090 have no q.
const shortfallSchema = z
  .object({ reliable: z.number(), tentative: z.number() })
  .nullable()
  .optional();
// Optional: results stored before DL-095 have no kappa.
const kappaEstimateSchema = z.object({
  value: z.number().nullable(),
  interval: boundsSchema.nullable(),
});
const kappaByMinimumSchema = z.array(
  z.object({
    minUses: z.number(),
    codes: z.number(),
    plain: kappaEstimateSchema,
    weighted: kappaEstimateSchema,
    pooled: kappaEstimateSchema,
  }),
);
const categorySchema = z.object({
  category: z.string(),
  alpha: z.number().nullable(),
  kappa: z.number().nullable().optional(),
  // Optional: results stored before DL-096 have no interval for a level's kappa.
  kappaInterval: boundsSchema.nullable().optional(),
  interval: intervalSchema,
  q: shortfallSchema,
  both: z.number(),
  onlyFirst: z.number(),
  onlySecond: z.number(),
});
const setSchema = z.object({
  alpha: z.number().nullable(),
  interval: intervalSchema,
  q: shortfallSchema,
  identical: z.number(),
  firstTotal: z.number(),
  secondTotal: z.number(),
});
const coderAgreementSchema: z.ZodType<CoderAgreement> = z.object({
  bootstrap: z.object({ resamples: z.number(), seed: z.number() }).optional(),
  pooledKappa: z.literal("deVries2008").optional(),
  transcripts: z.array(
    z.object({
      sessionId: z.string(),
      participantCode: z.string(),
      lesson: lessonSchema,
      prompts: z.number(),
      coders: z.array(z.enum(["R1", "R2", "AI"])),
      differing: z.array(z.object({ pair: pairSchema, prompts: z.number() })),
    }),
  ),
  variants: z.array(
    z.object({
      lesson: lessonSchema.nullable(),
      base: z.enum(["pair", "allThree"]),
      pairs: z.array(
        z.object({
          pair: pairSchema,
          transcripts: z.number(),
          prompts: z.number(),
          promptsWithoutCodes: z.number(),
          codes: setSchema,
          levels: setSchema,
          perCode: z.array(categorySchema),
          perLevel: z.array(categorySchema),
          kappa: kappaByMinimumSchema.optional(),
          // Optional: results stored before DL-097 have none.
          kappaWithinLevels: z
            .array(
              z.object({
                level: z.enum(["P", "A", "C"]),
                kappa: kappaByMinimumSchema,
              }),
            )
            .optional(),
          versusResearchers: z
            .object({ codes: differenceSchema, levels: differenceSchema })
            .optional(),
        }),
      ),
    }),
  ),
});

export type AdminParticipantLesson = {
  session: AdminSession | null;
  // The code this lesson 1 was handed in under, when it is another code.
  submittedCode: string | null;
  // The participant whose lesson 1 is stored under this code instead.
  shownUnder: string | null;
  lessonOneCodes: LessonOneCodesState;
};

// A participant's session for a lesson, as the portal shows it: a lesson 1 handed
// in under an earlier code is found through the mapping.
export async function getAdminParticipantLesson(
  participantCode: string,
  lesson: Lesson,
): Promise<AdminParticipantLesson> {
  const lessonOneCodes = await loadLessonOneCodes();
  const codes =
    lessonOneCodes.status === "applied" ? lessonOneCodes.codes : null;
  const storedCode = storedParticipantCode(codes, participantCode, lesson);
  const session = storedCode
    ? await getAdminSessionById(`${storedCode}_${lesson}`)
    : null;
  return {
    session,
    submittedCode:
      session && storedCode !== participantCode ? storedCode : null,
    shownUnder: storedCode
      ? null
      : (codes?.toStudyCode.get(participantCode) ?? null),
    lessonOneCodes,
  };
}

// Reading and writing always go by the session's own document, never through the
// lesson 1 mapping, so coding and comments stay with the session they belong to.
export async function getAdminSessionById(
  sessionId: string,
): Promise<AdminSession | null> {
  const snapshot = await getDb().collection(SESSIONS).doc(sessionId).get();
  if (!snapshot.exists) return null;
  const data = snapshot.data() ?? {};
  return {
    ...sessionFromDocument(snapshot.id, data),
    adminAnalysisRequest: adminLessonAnalysisRequestFromDocument(data),
  };
}

export async function listResearcherCoding(
  sessionId: string,
): Promise<Record<ResearcherId, ResearcherCoding[]>> {
  const [r1, r2] = await Promise.all([
    codingEntries(sessionId, "R1").get(),
    codingEntries(sessionId, "R2").get(),
  ]);
  return {
    R1: r1.docs.flatMap((doc) => parseEntry(doc.id, doc.data(), "R1")),
    R2: r2.docs.flatMap((doc) => parseEntry(doc.id, doc.data(), "R2")),
  };
}

export async function listReflectionComments(
  sessionId: string,
): Promise<ReflectionCommentsByResearcher> {
  const [r1, r2] = await Promise.all([
    reflectionCommentEntries(sessionId, "R1").get(),
    reflectionCommentEntries(sessionId, "R2").get(),
  ]);
  return {
    R1: r1.docs.flatMap((doc) =>
      parseReflectionComment(doc.id, doc.data(), "R1"),
    ),
    R2: r2.docs.flatMap((doc) =>
      parseReflectionComment(doc.id, doc.data(), "R2"),
    ),
  };
}

export async function saveReflectionComment(input: {
  sessionId: string;
  researcherId: ResearcherId;
  itemId: string;
  comment: string;
  now?: Date;
}): Promise<ResearcherReflectionComment | null> {
  const session = await requiredSession(input.sessionId);
  const item = session.reflectionQuestions?.items.find(
    (candidate) => candidate.id === input.itemId,
  );
  if (!item) throw new AdminCodingError("INVALID_REFLECTION_ITEM");

  const comment = input.comment.trim();
  if (comment.length > MAX_REFLECTION_COMMENT_LENGTH) {
    throw new AdminCodingError("INVALID_COMMENT");
  }
  const ref = reflectionCommentEntries(session.id, input.researcherId).doc(
    item.id,
  );
  if (!comment) {
    await ref.delete();
    return null;
  }

  const now = input.now ?? new Date();
  await ref.set({
    researcherId: input.researcherId,
    itemId: item.id,
    comment,
    updatedAt: Timestamp.fromDate(now),
  });
  return {
    researcherId: input.researcherId,
    itemId: item.id,
    comment,
    updatedAt: now.toISOString(),
  };
}

export async function savePromptCoding(input: {
  sessionId: string;
  researcherId: ResearcherId;
  message: number;
  note?: string;
  codes?: string[];
  now?: Date;
}): Promise<ResearcherPromptCoding> {
  const session = await requiredSession(input.sessionId);
  const message = session.transcript?.messages.find(
    (candidate) => candidate.index === input.message,
  );
  if (!message || message.role !== "student") {
    throw new AdminCodingError("INVALID_PROMPT");
  }
  const now = input.now ?? new Date();
  const id = `prompt-${message.index}`;
  const fields = await saveEntryFields(
    codingEntries(session.id, input.researcherId).doc(id),
    { note: input.note, codes: input.codes },
    "prompt",
    (stored) => ({
      kind: "prompt",
      researcherId: input.researcherId,
      message: message.index,
      ...stored,
      updatedAt: Timestamp.fromDate(now),
    }),
  );
  return {
    id,
    kind: "prompt",
    researcherId: input.researcherId,
    message: message.index,
    ...fields,
    updatedAt: now.toISOString(),
  };
}

export async function saveSequenceCoding(input: {
  sessionId: string;
  researcherId: ResearcherId;
  id: string;
  firstMessage: number;
  lastMessage: number;
  note?: string;
  codes?: string[];
  now?: Date;
}): Promise<ResearcherSequenceCoding> {
  if (!/^sequence-[a-zA-Z0-9-]{8,80}$/.test(input.id)) {
    throw new AdminCodingError("INVALID_SEQUENCE");
  }
  const session = await requiredSession(input.sessionId);
  const indexes = new Set(
    session.transcript?.messages.map((message) => message.index) ?? [],
  );
  if (
    !indexes.has(input.firstMessage) ||
    !indexes.has(input.lastMessage) ||
    input.firstMessage > input.lastMessage
  ) {
    throw new AdminCodingError("INVALID_SEQUENCE");
  }
  const now = input.now ?? new Date();
  const fields = await saveEntryFields(
    codingEntries(session.id, input.researcherId).doc(input.id),
    { note: input.note, codes: input.codes },
    "sequence",
    (stored) => ({
      kind: "sequence",
      researcherId: input.researcherId,
      firstMessage: input.firstMessage,
      lastMessage: input.lastMessage,
      ...stored,
      updatedAt: Timestamp.fromDate(now),
    }),
  );
  return {
    id: input.id,
    kind: "sequence",
    researcherId: input.researcherId,
    firstMessage: input.firstMessage,
    lastMessage: input.lastMessage,
    ...fields,
    updatedAt: now.toISOString(),
  };
}

type EntryFields = { note: string; codes: string[]; frameworkVersion: string };

// A field left out keeps its stored value, so a code can be saved the moment it is
// chosen while the note waits for its own save. An entry left with neither a note
// nor a code is removed (DL-075).
async function saveEntryFields(
  ref: DocumentReference,
  change: { note?: string; codes?: string[] },
  kind: "prompt" | "sequence",
  document: (fields: EntryFields) => Record<string, unknown>,
): Promise<EntryFields> {
  const note = change.note === undefined ? undefined : validNote(change.note);
  const chosen =
    change.codes === undefined ? undefined : validCodes(change.codes, kind);
  return getDb().runTransaction(async (tx) => {
    const stored = (await tx.get(ref)).data();
    const fields: EntryFields = {
      note: note ?? (typeof stored?.note === "string" ? stored.note : ""),
      codes:
        chosen?.codes ??
        (Array.isArray(stored?.codes)
          ? stored.codes.filter(
              (code): code is string => typeof code === "string",
            )
          : []),
      frameworkVersion:
        chosen?.frameworkVersion ??
        (typeof stored?.frameworkVersion === "string"
          ? stored.frameworkVersion
          : loadFramework().version),
    };
    if (!fields.note && fields.codes.length === 0) tx.delete(ref);
    else tx.set(ref, document(fields));
    return fields;
  });
}

export async function deleteSequenceCoding(input: {
  sessionId: string;
  researcherId: ResearcherId;
  id: string;
}): Promise<void> {
  if (!/^sequence-[a-zA-Z0-9-]{8,80}$/.test(input.id)) {
    throw new AdminCodingError("INVALID_SEQUENCE");
  }
  await requiredSession(input.sessionId);
  await codingEntries(input.sessionId, input.researcherId)
    .doc(input.id)
    .delete();
}

export class AdminCodingError extends Error {
  constructor(
    readonly code:
      | "SESSION_NOT_FOUND"
      | "INVALID_PROMPT"
      | "INVALID_SEQUENCE"
      | "INVALID_NOTE"
      | "INVALID_CODE"
      | "INVALID_REFLECTION_ITEM"
      | "INVALID_COMMENT",
  ) {
    super(code);
    this.name = "AdminCodingError";
  }
}

// Every `entries` subcollection shares one collection group, so the researchers'
// coding is told apart from reflection comments by its path.
function researcherCodingEntryOwner(
  path: string,
): { sessionId: string; researcherId: ResearcherId } | null {
  const match =
    /^sessions\/([^/]+)\/researcherCoding\/(R1|R2)\/entries\/[^/]+$/.exec(path);
  return match
    ? { sessionId: match[1], researcherId: match[2] as ResearcherId }
    : null;
}

function codingEntries(sessionId: string, researcherId: ResearcherId) {
  return getDb()
    .collection(SESSIONS)
    .doc(sessionId)
    .collection(RESEARCHER_CODING)
    .doc(researcherId)
    .collection(ENTRIES);
}

function reflectionCommentEntries(
  sessionId: string,
  researcherId: ResearcherId,
) {
  return getDb()
    .collection(SESSIONS)
    .doc(sessionId)
    .collection(RESEARCHER_REFLECTION_COMMENTS)
    .doc(researcherId)
    .collection(ENTRIES);
}

async function requiredSession(sessionId: string): Promise<Session> {
  if (!/^\d{1,3}_[1-4]$/.test(sessionId)) {
    throw new AdminCodingError("SESSION_NOT_FOUND");
  }
  const session = await getAdminSessionById(sessionId);
  if (!session) throw new AdminCodingError("SESSION_NOT_FOUND");
  return session;
}

function validNote(value: string): string {
  const note = value.trim();
  if (note.length > MAX_RESEARCHER_NOTE_LENGTH) {
    throw new AdminCodingError("INVALID_NOTE");
  }
  return note;
}

function validCodes(
  values: string[],
  kind: "prompt" | "sequence",
): { codes: string[]; frameworkVersion: string } {
  const framework = loadFramework();
  const allowed = new Set(
    (kind === "prompt"
      ? framework.promptCodes
      : framework.sequencePatterns
    ).map((entry) => entry.code),
  );
  const codes = [...new Set(values.map((value) => value.trim()))].filter(
    Boolean,
  );
  if (codes.length > 20 || codes.some((code) => !allowed.has(code))) {
    throw new AdminCodingError("INVALID_CODE");
  }
  return { codes, frameworkVersion: framework.version };
}

function parseEntry(
  id: string,
  data: Record<string, unknown>,
  researcherId: ResearcherId,
): ResearcherCoding[] {
  const note = typeof data.note === "string" ? data.note : "";
  const codes = Array.isArray(data.codes)
    ? data.codes.filter((code): code is string => typeof code === "string")
    : [];
  const updatedAt =
    data.updatedAt instanceof Timestamp
      ? data.updatedAt.toDate().toISOString()
      : new Date(0).toISOString();
  const frameworkVersion =
    typeof data.frameworkVersion === "string"
      ? data.frameworkVersion
      : "unknown";

  if (data.kind === "prompt" && Number.isInteger(data.message)) {
    return [
      {
        id,
        kind: "prompt",
        researcherId,
        message: Number(data.message),
        note,
        codes,
        frameworkVersion,
        updatedAt,
      },
    ];
  }
  if (
    data.kind === "sequence" &&
    Number.isInteger(data.firstMessage) &&
    Number.isInteger(data.lastMessage)
  ) {
    return [
      {
        id,
        kind: "sequence",
        researcherId,
        firstMessage: Number(data.firstMessage),
        lastMessage: Number(data.lastMessage),
        note,
        codes,
        frameworkVersion,
        updatedAt,
      },
    ];
  }
  return [];
}

function parseReflectionComment(
  id: string,
  data: Record<string, unknown>,
  researcherId: ResearcherId,
): ResearcherReflectionComment[] {
  if (
    data.researcherId !== researcherId ||
    data.itemId !== id ||
    typeof data.comment !== "string" ||
    !(data.updatedAt instanceof Timestamp)
  ) {
    return [];
  }
  return [
    {
      researcherId,
      itemId: id,
      comment: data.comment,
      updatedAt: data.updatedAt.toDate().toISOString(),
    },
  ];
}
