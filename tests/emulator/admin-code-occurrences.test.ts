import {
  CollectionReference,
  DocumentReference,
  Firestore,
  Query,
  WriteBatch,
} from "firebase-admin/firestore";
import { afterEach, describe, expect, test, vi } from "vitest";

import { codeOccurrenceSummary } from "@/lib/admin/code-occurrences";
import {
  calculateCodeOccurrences,
  drawCodeExample,
  loadCodeOccurrences,
} from "@/lib/admin/code-occurrences-store";
import { loadFramework } from "@/lib/analysis/framework";
import { getDb } from "@/lib/firebase/admin";

// Made-up participants 921 and 922; other emulator tests use other codes.
const transcript = {
  source: {
    submittedLink: "https://gemini.google.com/share/abc123def456",
    shareUrl: "https://gemini.google.com/share/abc123def456",
    title: "Code occurrences test",
    model: "Gemini",
    sharedAt: null,
  },
  retrievedAt: "2026-12-31T00:00:00.000Z",
  parserVersion: 2,
  warnings: [],
  messages: [
    { index: 1, role: "student", text: "Välj du åt oss vilken sensor" },
    { index: 2, role: "gemini", text: "PIR passar bra." },
    { index: 3, role: "student", text: "Varför fungerar PIR i mörker?" },
  ],
};

function analysis(prompts: [number, string[]][]) {
  return {
    frameworkVersion: "test",
    frameworkStatus: "ACTIVE",
    analyser: "fake",
    model: null,
    reasoningEffort: null,
    createdAt: "2026-12-31T00:00:00.000Z",
    durationMs: 1,
    usage: null,
    prompts: prompts.map(([message, codes]) => ({
      message,
      codes: codes.map((code) => ({
        code,
        excerpt: code === "P1" ? "Välj du åt oss" : "Varför",
        justification: `Motivering för ${code}.`,
      })),
      note: null,
    })),
    sequences: [],
  };
}

async function seed(id: string, prompts: [number, string[]][] | null) {
  const [participantCode, lesson] = id.split("_");
  await getDb()
    .collection("sessions")
    .doc(id)
    .set({
      participantCode,
      lesson: Number(lesson),
      status: "completed",
      transcriptSubmission: "transcript",
      transcript,
      analysis: prompts ? analysis(prompts) : null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
}

function watchWrites() {
  return [
    vi.spyOn(DocumentReference.prototype, "set"),
    vi.spyOn(DocumentReference.prototype, "update"),
    vi.spyOn(DocumentReference.prototype, "delete"),
    vi.spyOn(DocumentReference.prototype, "create"),
    vi.spyOn(CollectionReference.prototype, "add"),
    vi.spyOn(WriteBatch.prototype, "commit"),
    vi.spyOn(Firestore.prototype, "runTransaction"),
    vi.spyOn(Firestore.prototype, "bulkWriter"),
    vi.spyOn(Firestore.prototype, "recursiveDelete"),
  ];
}

describe("AI code occurrences", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("stores where the AI gave each code, without text, in one write", async () => {
    await seed("921_2", [
      [1, ["P1", "C3"]],
      [3, ["C3"]],
    ]);
    await seed("921_3", [[3, ["NA1"]]]);
    await seed("922_2", [[1, ["P1"]]]);
    // Not coded by the AI.
    await seed("922_3", null);

    const writes = watchWrites();
    // Every session is read once, and no researcher coding.
    const groups = vi.spyOn(Firestore.prototype, "collectionGroup");
    const stored = await calculateCodeOccurrences("R1");
    const [set, , , , , commit, ...others] = writes;
    expect(set.mock.calls).toHaveLength(1);
    expect((set.mock.contexts[0] as DocumentReference).path).toBe(
      "codeOccurrences/latest",
    );
    expect(commit.mock.calls).toHaveLength(1);
    for (const spy of [...writes.slice(1, 5), ...others]) {
      expect(spy).not.toHaveBeenCalled();
    }
    expect(groups).not.toHaveBeenCalled();
    vi.restoreAllMocks();

    const ours = stored.transcripts.filter((transcript) =>
      ["921", "922"].includes(transcript.participantCode),
    );
    expect(ours).toEqual([
      { sessionId: "921_2", participantCode: "921", lesson: 2, prompts: 2 },
      { sessionId: "921_3", participantCode: "921", lesson: 3, prompts: 2 },
      { sessionId: "922_2", participantCode: "922", lesson: 2, prompts: 2 },
    ]);
    const p1 = codeOccurrenceSummary(stored, loadFramework()).rows.find(
      (row) => row.code === "P1",
    );
    expect(p1?.transcripts).toEqual(
      expect.arrayContaining(["921 L2", "922 L2"]),
    );

    const text = String(
      (await getDb().doc("codeOccurrences/latest").get()).data()?.result,
    );
    expect(text).not.toContain("sensor");
    expect(text).not.toContain("Motivering");

    expect(await loadCodeOccurrences()).toEqual(stored);
  });

  test("draws a prompt by reading only its own session", async () => {
    await seed("921_2", [[1, ["P1", "C3"]]]);
    await seed("922_2", [[3, ["C3"]]]);
    const stored = await calculateCodeOccurrences("R2");
    const keys = (stored.codes.C3 ?? []).map(
      ([index, message]) => `${stored.transcripts[index].sessionId}:${message}`,
    );
    // Only the prompt in 922_2 is left to show.
    const seen = new Set(keys.filter((key) => key !== "922_2:3"));

    const reads = vi.spyOn(DocumentReference.prototype, "get");
    const queries = vi.spyOn(Query.prototype, "get");
    const result = await drawCodeExample(stored, "C3", seen);
    expect(reads.mock.calls).toHaveLength(1);
    expect((reads.mock.contexts[0] as DocumentReference).path).toBe(
      "sessions/922_2",
    );
    expect(queries).not.toHaveBeenCalled();

    expect(result).toEqual({
      ok: true,
      example: {
        key: "922_2:3",
        participantCode: "922",
        lesson: 2,
        message: 3,
        text: "Varför fungerar PIR i mörker?",
        excerpt: "Varför",
        justification: "Motivering för C3.",
        codes: ["C3"],
        total: keys.length,
        remaining: 0,
        restarted: false,
      },
    });
  });

  test("notices a prompt whose coding changed after the calculation", async () => {
    await seed("921_2", [[1, ["P1"]]]);
    const stored = await calculateCodeOccurrences("R1");
    const others = (stored.codes.P1 ?? [])
      .map(
        ([index, message]) =>
          `${stored.transcripts[index].sessionId}:${message}`,
      )
      .filter((key) => key !== "921_2:1");
    await seed("921_2", [[1, ["P2"]]]);

    expect(await drawCodeExample(stored, "P1", new Set(others))).toEqual({
      ok: false,
      problem: "changed",
      key: "921_2:1",
    });
  });
});
