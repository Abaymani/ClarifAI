import { render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

const { cachedCodeDescriptions } = vi.hoisted(() => ({
  cachedCodeDescriptions: vi.fn(),
}));

vi.mock("@/lib/public/cached-code-descriptions", () => ({
  cachedCodeDescriptions,
}));

import FrameworkPage from "@/app/framework/page";

import {
  scrollToEverything,
  stubIntersectionObserver,
} from "../../../tests/helpers/fake-intersection-observer";

stubIntersectionObserver();

async function renderPage() {
  render(await FrameworkPage());
}

function rowsOf(table: HTMLElement) {
  return within(table)
    .getAllByRole("row")
    .slice(1)
    .map((row) =>
      [...row.querySelectorAll("th, td")].map((cell) => cell.textContent),
    );
}

describe("/framework", () => {
  beforeEach(() => {
    cachedCodeDescriptions.mockReset();
  });

  test("lists the P, A and C codes in a table per level, in English", async () => {
    cachedCodeDescriptions.mockResolvedValue({
      P1: "The student lets the AI choose.",
      C11: "First line.\nSecond line.",
    });
    await renderPage();

    expect(screen.getByRole("main").lang).toBe("en");
    expect(
      screen.getByRole("heading", { level: 1, name: "Coding framework" }),
    ).toBeTruthy();

    const passive = screen.getByRole("table", { name: "Passive (P)" });
    expect(rowsOf(passive)).toHaveLength(9);
    expect(rowsOf(passive)[0]).toEqual([
      "P1",
      "Decision delegation",
      "The student lets the AI choose.",
    ]);
    expect(rowsOf(passive)[1]).toEqual([
      "P2",
      "Factual query",
      "–No description yet",
    ]);

    const active = screen.getByRole("table", { name: "Active (A)" });
    expect(rowsOf(active).map(([code]) => code)).toEqual([
      "A1",
      "A2",
      "A3",
      "A4",
      "A5",
      "A6",
    ]);

    const constructive = screen.getByRole("table", {
      name: "Constructive (C)",
    });
    expect(rowsOf(constructive)).toHaveLength(11);
    expect(rowsOf(constructive)[10]).toEqual([
      "C11",
      "Project idea verification",
      "First line.\nSecond line.",
    ]);
    expect(screen.queryByText(/^NA\d/)).toBeNull();
  });

  test("lists the sequence codes in the researchers' three groups", async () => {
    cachedCodeDescriptions.mockResolvedValue({ S4: "Wrong advice spreads." });
    await renderPage();

    const table = screen.getByRole("table", { name: "Sequence codes" });
    const bodies = table.querySelectorAll("tbody");
    expect(
      [...bodies].map((body) =>
        [...body.querySelectorAll("th")].map((cell) => cell.textContent),
      ),
    ).toEqual([
      ["S1", "S2"],
      ["S3", "S4", "S5", "S6"],
      ["S7", "S8"],
    ]);
    expect(rowsOf(table)[3]).toEqual([
      "S4",
      "Error propagation",
      "Wrong advice spreads.",
    ]);
    expect(rowsOf(table)[7].slice(0, 2)).toEqual([
      "S8",
      "Sparse and targeted use",
    ]);
  });

  test("counts the codes per level, each linking to its table", async () => {
    cachedCodeDescriptions.mockResolvedValue({});
    await renderPage();

    const tiles = within(
      screen.getByRole("navigation", { name: "Codes per level" }),
    ).getAllByRole("link");
    expect(
      tiles.map((tile) => [
        tile.getAttribute("href"),
        tile.querySelector(".sr-only")?.textContent,
      ]),
    ).toEqual([
      ["#level-P", "9"],
      ["#level-A", "6"],
      ["#level-C", "11"],
      ["#sequence-codes", "8"],
    ]);
    for (const href of [
      "#level-P",
      "#level-A",
      "#level-C",
      "#sequence-codes",
    ]) {
      expect(document.getElementById(href.slice(1))).toBeTruthy();
    }
  });

  test("slides each table's rows in once the table is in view", async () => {
    cachedCodeDescriptions.mockResolvedValue({});
    await renderPage();
    const rows = within(screen.getByRole("table", { name: "Passive (P)" }))
      .getAllByRole("row")
      .slice(1);

    // Kept hidden until the reader gets there.
    await new Promise((resolve) => setTimeout(resolve, 300));
    // Motion starts a fade from 0.001 rather than 0.
    expect(rows.every((row) => Number(row.style.opacity) < 0.01)).toBe(true);

    scrollToEverything();

    await waitFor(
      () => expect(rows.every((row) => row.style.opacity === "1")).toBe(true),
      { timeout: 4000 },
    );
  });

  test("links back to the results", async () => {
    cachedCodeDescriptions.mockResolvedValue({});
    await renderPage();

    expect(
      screen
        .getByRole("link", { name: "See the study results" })
        .getAttribute("href"),
    ).toBe("/");
  });

  test("still lists the codes when the descriptions can't be read", async () => {
    cachedCodeDescriptions.mockRejectedValue(new Error("unavailable"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await renderPage();

    expect(
      screen.getByText(
        "The descriptions can't be shown right now. Try again later.",
      ),
    ).toBeTruthy();
    expect(
      rowsOf(screen.getByRole("table", { name: "Passive (P)" })),
    ).toHaveLength(9);
  });
});
