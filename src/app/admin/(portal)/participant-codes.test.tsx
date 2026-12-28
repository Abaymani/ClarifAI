import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { ParticipantCodes } from "@/app/admin/(portal)/participant-codes";
import { TooltipProvider } from "@/components/ui/tooltip";

function renderCount(codes: string[]) {
  return render(
    <TooltipProvider>
      <p>
        Bara de <ParticipantCodes codes={codes}>2 elever</ParticipantCodes> som
        har kodning
      </p>
    </TooltipProvider>,
  );
}

describe("ParticipantCodes", () => {
  test("lists the codes when the count gets keyboard focus", async () => {
    renderCount(["801", "802"]);

    act(() => screen.getByText("2 elever").focus());

    expect(await screen.findByText("801, 802")).toBeTruthy();
  });

  test("lists the codes when the pointer rests on the count", async () => {
    renderCount(["801", "802"]);

    fireEvent.mouseEnter(screen.getByText("2 elever"));
    fireEvent.mouseMove(screen.getByText("2 elever"));

    expect(await screen.findByText("801, 802")).toBeTruthy();
  });

  test("marks the count as having more to show, and can be reached by keyboard", () => {
    renderCount(["801", "802"]);
    const count = screen.getByText("2 elever");

    expect(count.tagName).toBe("SPAN");
    expect(count.getAttribute("tabindex")).toBe("0");
    expect(count.className).toContain("decoration-dotted");
  });

  test("leaves a count without codes as plain text", () => {
    renderCount([]);

    expect(screen.getByText(/2 elever/).tagName).toBe("P");
    expect(screen.queryByRole("button")).toBeNull();
  });
});
