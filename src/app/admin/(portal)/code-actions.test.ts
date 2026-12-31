import { beforeEach, describe, expect, test, vi } from "vitest";

const {
  updateTag,
  getCurrentResearcher,
  cachedCodeOccurrences,
  calculateCodeOccurrences,
  drawCodeExample,
} = vi.hoisted(() => ({
  updateTag: vi.fn(),
  getCurrentResearcher: vi.fn(),
  cachedCodeOccurrences: vi.fn(),
  calculateCodeOccurrences: vi.fn(),
  drawCodeExample: vi.fn(),
}));

vi.mock("next/cache", () => ({ updateTag }));
vi.mock("@/lib/admin/auth", () => ({ getCurrentResearcher }));
vi.mock("@/lib/admin/cached-code-occurrences", () => ({
  CODE_OCCURRENCES_TAG: "code-occurrences",
  cachedCodeOccurrences,
}));
vi.mock("@/lib/admin/code-occurrences-store", () => ({
  calculateCodeOccurrences,
  drawCodeExample,
}));

import {
  calculateCodeOccurrencesAction,
  drawCodeExampleAction,
} from "@/app/admin/(portal)/code-actions";

const stored = { transcripts: [], codes: {} };

beforeEach(() => {
  for (const mock of [
    updateTag,
    getCurrentResearcher,
    cachedCodeOccurrences,
    calculateCodeOccurrences,
    drawCodeExample,
  ]) {
    mock.mockReset();
  }
  getCurrentResearcher.mockResolvedValue({ id: "R2" });
});

describe("calculateCodeOccurrencesAction", () => {
  test("calculates for a signed-in researcher and expires the stored copy", async () => {
    calculateCodeOccurrences.mockResolvedValue({});

    expect(await calculateCodeOccurrencesAction()).toEqual({ ok: true });
    expect(calculateCodeOccurrences).toHaveBeenCalledWith("R2");
    expect(updateTag).toHaveBeenCalledWith("code-occurrences");
  });

  test("keeps the stored result when calculating fails", async () => {
    calculateCodeOccurrences.mockRejectedValue(new Error("unavailable"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await calculateCodeOccurrencesAction()).toMatchObject({
      ok: false,
    });
    expect(updateTag).not.toHaveBeenCalled();
  });

  test("does nothing for anyone else", async () => {
    getCurrentResearcher.mockResolvedValue(null);

    expect(await calculateCodeOccurrencesAction()).toEqual({
      ok: false,
      error: "Du är inte längre inloggad.",
    });
    expect(calculateCodeOccurrences).not.toHaveBeenCalled();
  });
});

describe("drawCodeExampleAction", () => {
  test("draws from the cached result, past the prompts already shown", async () => {
    cachedCodeOccurrences.mockResolvedValue(stored);
    const example = { key: "10_2:5" };
    drawCodeExample.mockResolvedValue({ ok: true, example });

    expect(await drawCodeExampleAction("P1", ["10_2:1"])).toEqual({
      ok: true,
      example,
    });
    expect(drawCodeExample).toHaveBeenCalledWith(
      stored,
      "P1",
      new Set(["10_2:1"]),
    );
  });

  test("asks for a calculation before the first one", async () => {
    cachedCodeOccurrences.mockResolvedValue(null);

    expect(await drawCodeExampleAction("P1", [])).toMatchObject({
      ok: false,
      error: "Beräkna först, så finns det promptar att visa.",
    });
    expect(drawCodeExample).not.toHaveBeenCalled();
  });

  test("passes on the prompt whose coding has changed, so it is skipped", async () => {
    cachedCodeOccurrences.mockResolvedValue(stored);
    drawCodeExample.mockResolvedValue({
      ok: false,
      problem: "changed",
      key: "9_3:3",
    });

    expect(await drawCodeExampleAction("P1", [])).toMatchObject({
      ok: false,
      key: "9_3:3",
    });
  });

  test("says when the AI never gave the code", async () => {
    cachedCodeOccurrences.mockResolvedValue(stored);
    drawCodeExample.mockResolvedValue({ ok: false, problem: "unused" });

    expect(await drawCodeExampleAction("P2", [])).toEqual({
      ok: false,
      error: "AI:n har inte gett någon prompt koden.",
    });
  });

  test("refuses anyone else and malformed input", async () => {
    expect(await drawCodeExampleAction("", [])).toMatchObject({ ok: false });
    expect(
      await drawCodeExampleAction("P1", [1] as unknown as string[]),
    ).toMatchObject({ ok: false });

    getCurrentResearcher.mockResolvedValue(null);
    expect(await drawCodeExampleAction("P1", [])).toEqual({
      ok: false,
      error: "Du är inte längre inloggad.",
    });
    expect(cachedCodeOccurrences).not.toHaveBeenCalled();
    expect(drawCodeExample).not.toHaveBeenCalled();
  });
});
