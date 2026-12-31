import { Timestamp } from "firebase-admin/firestore";
import { beforeEach, describe, expect, test } from "vitest";

import { getDb } from "@/lib/firebase/admin";
import {
  CODE_DESCRIPTIONS_DOC,
  loadCodeDescriptions,
  PUBLIC_CONTENT_COLLECTION,
  saveCodeDescriptions,
} from "@/lib/public/code-descriptions-store";

function descriptionsDoc() {
  return getDb()
    .collection(PUBLIC_CONTENT_COLLECTION)
    .doc(CODE_DESCRIPTIONS_DOC);
}

describe("code descriptions", () => {
  beforeEach(async () => {
    await descriptionsDoc().delete();
  });

  test("are empty before the first save", async () => {
    expect(await loadCodeDescriptions()).toEqual({
      descriptions: {},
      updatedAt: null,
      updatedBy: null,
    });
  });

  test("keep each researcher's changes to different codes", async () => {
    await saveCodeDescriptions("R1", {
      P1: "Lets the AI decide.",
      S1: "Takes over again.",
    });
    const saved = await saveCodeDescriptions("R2", {
      A3: "Asks why.",
      S1: "",
    });

    expect(saved.descriptions).toEqual({
      P1: "Lets the AI decide.",
      A3: "Asks why.",
    });
    expect(saved.updatedBy).toBe("R2");
    expect(await loadCodeDescriptions()).toEqual(saved);
  });

  test("lose no text when two saves run at once", async () => {
    await Promise.all([
      saveCodeDescriptions("R1", { P1: "One." }),
      saveCodeDescriptions("R2", { C1: "Two." }),
    ]);

    expect((await loadCodeDescriptions()).descriptions).toEqual({
      P1: "One.",
      C1: "Two.",
    });
  });

  test("read a document in another shape as empty", async () => {
    await descriptionsDoc().set({
      descriptions: { P1: 3 },
      updatedAt: Timestamp.now(),
      updatedBy: "R1",
    });

    expect((await loadCodeDescriptions()).descriptions).toEqual({});
  });
});
