import { beforeEach, describe, expect, test, vi } from "vitest";

const {
  updateTag,
  getCurrentResearcher,
  publishPublicStatistics,
  saveCodeDescriptions,
} = vi.hoisted(() => ({
  updateTag: vi.fn(),
  getCurrentResearcher: vi.fn(),
  publishPublicStatistics: vi.fn(),
  saveCodeDescriptions: vi.fn(),
}));

vi.mock("next/cache", () => ({ updateTag }));
vi.mock("@/lib/admin/auth", () => ({ getCurrentResearcher }));
vi.mock("@/lib/public/cached-statistics", () => ({
  PUBLIC_STATISTICS_TAG: "public-statistics",
}));
vi.mock("@/lib/public/cached-code-descriptions", () => ({
  CODE_DESCRIPTIONS_TAG: "public-code-descriptions",
}));
vi.mock("@/lib/public/store", () => ({ publishPublicStatistics }));
vi.mock("@/lib/public/code-descriptions-store", () => ({
  saveCodeDescriptions,
}));

import {
  publishPublicStatisticsAction,
  saveCodeDescriptionsAction,
} from "@/app/admin/(portal)/public-actions";

describe("publishPublicStatisticsAction", () => {
  beforeEach(() => {
    updateTag.mockReset();
    publishPublicStatistics.mockReset();
  });

  test("publishes for a signed-in researcher and expires the start page's copy", async () => {
    getCurrentResearcher.mockResolvedValue({ id: "R2" });
    publishPublicStatistics.mockResolvedValue({});

    expect(await publishPublicStatisticsAction()).toEqual({ ok: true });
    expect(publishPublicStatistics).toHaveBeenCalledWith("R2");
    expect(updateTag).toHaveBeenCalledWith("public-statistics");
  });

  test("keeps the published figures when publishing fails", async () => {
    getCurrentResearcher.mockResolvedValue({ id: "R1" });
    publishPublicStatistics.mockRejectedValue(new Error("unavailable"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await publishPublicStatisticsAction()).toMatchObject({ ok: false });
    expect(updateTag).not.toHaveBeenCalled();
  });

  test("does nothing for anyone else", async () => {
    getCurrentResearcher.mockResolvedValue(null);

    expect(await publishPublicStatisticsAction()).toEqual({
      ok: false,
      error: "Du är inte längre inloggad.",
    });
    expect(publishPublicStatistics).not.toHaveBeenCalled();
    expect(updateTag).not.toHaveBeenCalled();
  });
});

describe("saveCodeDescriptionsAction", () => {
  beforeEach(() => {
    updateTag.mockReset();
    saveCodeDescriptions.mockReset();
  });

  test("saves the normalised changes and expires /framework's copy", async () => {
    getCurrentResearcher.mockResolvedValue({ id: "R1" });
    const descriptions = { P1: "Lets the AI decide.", S7: "Builds together." };
    saveCodeDescriptions.mockResolvedValue({
      descriptions,
      updatedAt: "2026-12-31T12:00:00.000Z",
      updatedBy: "R1",
    });

    expect(
      await saveCodeDescriptionsAction({ P1: " Lets the AI decide. ", A2: "" }),
    ).toEqual({ ok: true, descriptions });
    expect(saveCodeDescriptions).toHaveBeenCalledWith("R1", {
      P1: "Lets the AI decide.",
      A2: "",
    });
    expect(updateTag).toHaveBeenCalledWith("public-code-descriptions");
  });

  test("refuses codes that are not on /framework", async () => {
    getCurrentResearcher.mockResolvedValue({ id: "R2" });

    expect(await saveCodeDescriptionsAction({ NA1: "Memory." })).toMatchObject({
      ok: false,
    });
    expect(saveCodeDescriptions).not.toHaveBeenCalled();
    expect(updateTag).not.toHaveBeenCalled();
  });

  test("keeps the saved texts when saving fails", async () => {
    getCurrentResearcher.mockResolvedValue({ id: "R2" });
    saveCodeDescriptions.mockRejectedValue(new Error("unavailable"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await saveCodeDescriptionsAction({ P1: "Text." })).toEqual({
      ok: false,
      error: "Beskrivningarna kunde inte sparas. Försök igen.",
    });
    expect(updateTag).not.toHaveBeenCalled();
  });

  test("does nothing for anyone else", async () => {
    getCurrentResearcher.mockResolvedValue(null);

    expect(await saveCodeDescriptionsAction({ P1: "Text." })).toEqual({
      ok: false,
      error: "Du är inte längre inloggad.",
    });
    expect(saveCodeDescriptions).not.toHaveBeenCalled();
  });
});
