import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

const { drawExample } = vi.hoisted(() => ({ drawExample: vi.fn() }));

vi.mock("@/app/admin/(portal)/code-actions", () => ({
  drawCodeExampleAction: drawExample,
}));

import { CodeOccurrencesView } from "@/app/admin/(portal)/codes/code-occurrences-view";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { CodeOccurrenceSummary } from "@/lib/admin/code-occurrences";
import type { CodeExample } from "@/lib/admin/code-occurrences-store";

const summary: CodeOccurrenceSummary = {
  transcripts: ["9 L1", "9 L3", "10 L2"],
  students: ["9", "10"],
  prompts: 6,
  rows: [
    {
      code: "P1",
      name: "Beslutsdelegation",
      level: "P",
      prompts: 3,
      lessons: [0, 2, 1, 0],
      transcripts: ["9 L3", "10 L2"],
      students: ["9", "10"],
    },
    {
      code: "P2",
      name: "Faktafråga",
      level: "P",
      prompts: 0,
      lessons: [0, 0, 0, 0],
      transcripts: [],
      students: [],
    },
    {
      code: "C3",
      name: "Förklaring",
      level: "C",
      prompts: 1,
      lessons: [0, 1, 0, 0],
      transcripts: ["10 L2"],
      students: ["10"],
    },
  ],
};

const codeNames = {
  NA1: "Social",
  P1: "Beslutsdelegation",
  P2: "Faktafråga",
  C3: "Förklaring",
};

function example(overrides: Partial<CodeExample> = {}): CodeExample {
  return {
    key: "10_2:5",
    participantCode: "10",
    lesson: 2,
    message: 5,
    text: "Välj du åt oss vilken sensor vi ska ha",
    excerpt: "Välj du åt oss",
    justification: "Eleven lämnar beslutet till AI:n.",
    codes: ["P1", "C3"],
    total: 3,
    remaining: 2,
    restarted: false,
    ...overrides,
  };
}

function renderView() {
  return render(
    <TooltipProvider>
      <CodeOccurrencesView summary={summary} codeNames={codeNames} />
    </TooltipProvider>,
  );
}

function row(code: string) {
  return screen.getByRole("rowheader", { name: new RegExp(`^${code}`) })
    .parentElement as HTMLElement;
}

describe("CodeOccurrencesView", () => {
  beforeEach(() => {
    drawExample.mockReset();
  });

  test("lists the codes under their ICAP level with counts per lesson", () => {
    renderView();

    expect(
      screen.getAllByRole("rowheader").map((header) => header.textContent),
    ).toEqual([
      "Passiv",
      "P1Beslutsdelegation",
      "P2Faktafråga",
      "Aktiv",
      "Konstruktiv",
      "C3Förklaring",
    ]);
    expect(
      within(row("P1"))
        .getAllByRole("cell")
        .slice(0, 7)
        .map((cell) => cell.textContent),
    ).toEqual(["3", "0", "2", "1", "0", "2", "2"]);
    expect(screen.getByText(/3 AI-kodade transkript/)).toBeTruthy();
    expect(screen.getByText(/6 elevpromptar/)).toBeTruthy();
  });

  test("lists the transcripts behind a count on hover", async () => {
    renderView();

    act(() => within(row("P1")).getAllByText("2")[1].focus());

    expect(await screen.findByText("9 L3, 10 L2")).toBeTruthy();
  });

  test("cannot draw for a code the AI never gave", () => {
    renderView();

    expect(
      within(row("P2"))
        .getByRole("button", { name: "Slumpa prompt med P2" })
        .hasAttribute("disabled"),
    ).toBe(true);
  });

  test("shows a drawn prompt and passes the shown ones on to the next draw", async () => {
    drawExample
      .mockResolvedValueOnce({ ok: true, example: example() })
      .mockResolvedValueOnce({
        ok: true,
        example: example({
          key: "9_3:3",
          participantCode: "9",
          lesson: 3,
          message: 3,
          text: "Ska vi ha PIR?",
          excerpt: "Ska vi",
          remaining: 1,
        }),
      });
    renderView();

    fireEvent.click(
      screen.getByRole("button", { name: "Slumpa prompt med P1" }),
    );
    const panel = await screen.findByRole("region", {
      name: "Slumpad prompt med P1",
    });
    await within(panel).findByText("Deltagare 10 · Lektion 2 · Meddelande 5");
    expect(drawExample).toHaveBeenLastCalledWith("P1", []);
    expect(
      within(panel).getByText("Eleven lämnar beslutet till AI:n."),
    ).toBeTruthy();
    expect(within(panel).getByText("1 av 3 visade")).toBeTruthy();
    expect(within(panel).getByText("C3 Förklaring")).toBeTruthy();
    expect(
      within(panel)
        .getByRole("link", { name: "Öppna transkriptet" })
        .getAttribute("href"),
    ).toBe("/admin/participant/10/lesson/2#message-5");

    fireEvent.click(within(panel).getByRole("button", { name: "Ny prompt" }));
    await within(panel).findByText("Deltagare 9 · Lektion 3 · Meddelande 3");
    expect(drawExample).toHaveBeenLastCalledWith("P1", ["10_2:5"]);
    expect(within(panel).getByText("2 av 3 visade")).toBeTruthy();
  });

  test("starts the shown list over after a restart", async () => {
    drawExample
      .mockResolvedValueOnce({
        ok: true,
        example: example({ restarted: true, remaining: 2 }),
      })
      .mockResolvedValueOnce({ ok: true, example: example({ key: "9_3:3" }) });
    renderView();

    fireEvent.click(
      screen.getByRole("button", { name: "Slumpa prompt med P1" }),
    );
    const panel = await screen.findByRole("region", {
      name: "Slumpad prompt med P1",
    });
    await within(panel).findByText("Alla 3 har visats, börjar om");

    fireEvent.click(within(panel).getByRole("button", { name: "Ny prompt" }));
    await waitFor(() =>
      expect(drawExample).toHaveBeenLastCalledWith("P1", ["10_2:5"]),
    );
  });

  test("skips a prompt whose coding changed and says so", async () => {
    drawExample
      .mockResolvedValueOnce({
        ok: false,
        key: "9_3:3",
        error: "Prompten har inte längre koden i AI-kodningen.",
      })
      .mockResolvedValueOnce({ ok: true, example: example() });
    renderView();

    fireEvent.click(
      screen.getByRole("button", { name: "Slumpa prompt med P1" }),
    );
    const panel = await screen.findByRole("region", {
      name: "Slumpad prompt med P1",
    });
    await within(panel).findByText(
      "Prompten har inte längre koden i AI-kodningen.",
    );

    fireEvent.click(within(panel).getByRole("button", { name: "Ny prompt" }));
    await within(panel).findByText("Deltagare 10 · Lektion 2 · Meddelande 5");
    expect(drawExample).toHaveBeenLastCalledWith("P1", ["9_3:3"]);
    expect(
      within(panel).queryByText(
        "Prompten har inte längre koden i AI-kodningen.",
      ),
    ).toBeNull();
  });

  test("closes the prompt", async () => {
    drawExample.mockResolvedValue({ ok: true, example: example() });
    renderView();

    fireEvent.click(
      screen.getByRole("button", { name: "Slumpa prompt med P1" }),
    );
    const panel = await screen.findByRole("region", {
      name: "Slumpad prompt med P1",
    });
    await within(panel).findByText("Deltagare 10 · Lektion 2 · Meddelande 5");
    fireEvent.click(within(panel).getByRole("button", { name: "Stäng" }));

    expect(
      screen.queryByRole("region", { name: "Slumpad prompt med P1" }),
    ).toBeNull();
  });
});
