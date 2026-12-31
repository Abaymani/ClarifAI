import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

const { refresh, saveAction } = vi.hoisted(() => ({
  refresh: vi.fn(),
  saveAction: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/app/admin/(portal)/public-actions", () => ({
  saveCodeDescriptionsAction: saveAction,
}));

import { CodeDescriptionsEditor } from "@/app/admin/(portal)/public/code-descriptions-editor";

const groups = [
  {
    heading: "Passiv (P)",
    codes: [
      {
        code: "P1",
        name: "Decision delegation",
        swedishName: "Beslutsdelegation",
      },
      { code: "P2", name: "Factual query", swedishName: "Faktafråga" },
    ],
  },
  {
    heading: "Sekvenskoder (S)",
    codes: [
      {
        code: "S1",
        name: "Reclaiming agency",
        swedishName: "Återtagande av handlingskraft",
      },
    ],
  },
];

function box(name: RegExp) {
  return screen.getByRole("textbox", { name }) as HTMLTextAreaElement;
}

function renderEditor(descriptions: Record<string, string> = {}) {
  return render(
    <CodeDescriptionsEditor
      groups={groups}
      descriptions={descriptions}
      status="Senast sparad 31 december 2026 12:00 av Armin"
    />,
  );
}

describe("CodeDescriptionsEditor", () => {
  beforeEach(() => {
    refresh.mockReset();
    saveAction.mockReset();
  });

  test("shows each code with both names and its saved text", () => {
    renderEditor({ P1: "Lets the AI decide." });

    expect(box(/P1 Decision delegation/).value).toBe("Lets the AI decide.");
    expect(box(/P1/).lang).toBe("en");
    expect(screen.getByText("Beslutsdelegation")).toBeTruthy();
    expect(box(/S1 Reclaiming agency/).value).toBe("");
    expect(
      screen.getByText("Senast sparad 31 december 2026 12:00 av Armin"),
    ).toBeTruthy();
    expect(
      (
        screen.getByRole("button", {
          name: "Spara beskrivningar",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  test("counts unsaved texts and sends only the changed codes", async () => {
    renderEditor({ P1: "Lets the AI decide.", P2: "Asks for a fact." });
    saveAction.mockResolvedValue({
      ok: true,
      descriptions: {
        P1: "Lets the AI choose.",
        S1: "Takes over again.",
        // Saved by the other researcher meanwhile.
        P2: "Asks for a single fact.",
      },
    });

    fireEvent.change(box(/P1/), { target: { value: "Lets the AI choose." } });
    expect(screen.getByText("1 beskrivning är inte sparad.")).toBeTruthy();
    fireEvent.change(box(/S1/), { target: { value: " Takes over again. " } });
    expect(screen.getByText("2 beskrivningar är inte sparade.")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "Spara beskrivningar" }),
    );

    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(saveAction).toHaveBeenCalledWith({
      P1: "Lets the AI choose.",
      S1: "Takes over again.",
    });
    expect(box(/P2/).value).toBe("Asks for a single fact.");
    expect(box(/S1/).value).toBe("Takes over again.");
    expect(screen.queryByText(/inte sparad/)).toBeNull();
  });

  test("sends an empty text to remove a description", async () => {
    renderEditor({ P2: "Asks for a fact." });
    saveAction.mockResolvedValue({ ok: true, descriptions: {} });

    fireEvent.change(box(/P2/), { target: { value: "" } });
    fireEvent.click(
      screen.getByRole("button", { name: "Spara beskrivningar" }),
    );

    await waitFor(() => expect(saveAction).toHaveBeenCalledWith({ P2: "" }));
  });

  test("keeps the drafts and says why when saving fails", async () => {
    renderEditor();
    saveAction.mockResolvedValue({
      ok: false,
      error: "Beskrivningarna kunde inte sparas. Försök igen.",
    });

    fireEvent.change(box(/P1/), { target: { value: "Draft." } });
    fireEvent.click(
      screen.getByRole("button", { name: "Spara beskrivningar" }),
    );

    expect(
      await screen.findByText(
        "Beskrivningarna kunde inte sparas. Försök igen.",
      ),
    ).toBeTruthy();
    expect(box(/P1/).value).toBe("Draft.");
    expect(screen.getByText("1 beskrivning är inte sparad.")).toBeTruthy();
    expect(refresh).not.toHaveBeenCalled();
  });

  test("asks before the page is left with unsaved texts", () => {
    renderEditor();
    const unsavedLeave = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };

    expect(unsavedLeave()).toBe(false);
    fireEvent.change(box(/P1/), { target: { value: "Draft." } });
    expect(unsavedLeave()).toBe(true);
  });
});
