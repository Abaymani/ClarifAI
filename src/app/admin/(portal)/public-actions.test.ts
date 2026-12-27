import { beforeEach, describe, expect, test, vi } from "vitest";

const { updateTag, getCurrentResearcher, publishPublicStatistics } = vi.hoisted(
  () => ({
    updateTag: vi.fn(),
    getCurrentResearcher: vi.fn(),
    publishPublicStatistics: vi.fn(),
  }),
);

vi.mock("next/cache", () => ({ updateTag }));
vi.mock("@/lib/admin/auth", () => ({ getCurrentResearcher }));
vi.mock("@/lib/public/cached-statistics", () => ({
  PUBLIC_STATISTICS_TAG: "public-statistics",
}));
vi.mock("@/lib/public/store", () => ({ publishPublicStatistics }));

import { publishPublicStatisticsAction } from "@/app/admin/(portal)/public-actions";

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
