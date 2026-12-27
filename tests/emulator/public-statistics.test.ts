import {
  CollectionReference,
  DocumentReference,
  Firestore,
  WriteBatch,
} from "firebase-admin/firestore";
import { afterEach, describe, expect, test, vi } from "vitest";

import { getDb } from "@/lib/firebase/admin";
import {
  loadPublicStatistics,
  loadPublishedStatistics,
  publishPublicStatistics,
} from "@/lib/public/store";

const transcript = {
  source: {
    submittedLink: "https://gemini.google.com/share/abc123def456",
    shareUrl: "https://gemini.google.com/share/abc123def456",
    title: "Public statistics test",
    model: "Gemini",
    sharedAt: null,
  },
  retrievedAt: "2026-12-27T00:00:00.000Z",
  parserVersion: 2,
  warnings: [],
  messages: [
    { index: 1, role: "student", text: "Vad ska jag välja?" },
    { index: 2, role: "gemini", text: "Det beror på." },
    { index: 3, role: "student", text: "Jag väljer motståndet." },
  ],
};

function analysis(codes: string[][]) {
  return {
    frameworkVersion: "test",
    frameworkStatus: "ACTIVE",
    analyser: "fake",
    model: null,
    reasoningEffort: null,
    createdAt: "2026-12-27T00:00:00.000Z",
    durationMs: 1,
    usage: null,
    prompts: codes.map((prompt, index) => ({
      message: index * 2 + 1,
      codes: prompt.map((code) => ({ code, excerpt: "x", justification: "x" })),
      note: null,
    })),
    sequences: [],
  };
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

describe("public statistics", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("publishes one snapshot of counts and shares, without participant codes", async () => {
    const db = getDb();
    for (const [id, codes] of [
      ["931_2", [["P1"], ["C3"]]],
      ["931_3", [["A2"], ["NA1"]]],
    ] as const) {
      const [participantCode, lesson] = id.split("_");
      await db
        .collection("sessions")
        .doc(id)
        .set({
          participantCode,
          lesson: Number(lesson),
          status: "completed",
          transcriptSubmission: "transcript",
          transcript,
          analysis: analysis(codes.map((prompt) => [...prompt])),
          createdAt: new Date(),
          updatedAt: new Date(),
        });
    }

    const writes = watchWrites();
    const published = await publishPublicStatistics("R1");
    const [set, , , , , commit, ...others] = writes;
    // One write, to the snapshot, and nothing else in the database changes;
    // `set` commits through a batch of its own.
    expect(set.mock.calls).toHaveLength(1);
    expect((set.mock.contexts[0] as DocumentReference).path).toBe(
      "publicStatistics/latest",
    );
    expect(commit.mock.calls).toHaveLength(1);
    for (const spy of [...writes.slice(1, 5), ...others]) {
      expect(spy).not.toHaveBeenCalled();
    }
    vi.restoreAllMocks();

    expect(published.publishedBy).toBe("R1");
    expect(published.overview.participants).toBeGreaterThanOrEqual(1);
    expect(published.overview.transcripts).toBeGreaterThanOrEqual(2);

    const stored = await db.doc("publicStatistics/latest").get();
    const sessionCodes = (await db.collection("sessions").get()).docs.map(
      (doc) => String(doc.data().participantCode),
    );
    const strings = String(stored.data()?.result).match(/"[^"]*"/g) ?? [];
    for (const code of new Set(sessionCodes)) {
      expect(strings).not.toContain(`"${code}"`);
    }
    expect(stored.data()?.result).not.toMatch(
      /participantCode|sessionId|Vad ska/,
    );

    expect(await loadPublishedStatistics()).toEqual(published);
    const forVisitors = await loadPublicStatistics();
    expect(forVisitors).not.toHaveProperty("publishedBy");
    expect(forVisitors).toEqual({
      overview: published.overview,
      passive: published.passive,
      agreement: published.agreement,
      publishedAt: published.publishedAt,
    });
  });
});
