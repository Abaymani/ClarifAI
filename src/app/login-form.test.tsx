import { render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";

vi.mock("@/app/actions", () => ({ startSessionAction: vi.fn() }));

import { LoginForm } from "@/app/login-form";
import { studentLoginOpen } from "@/lib/session/student-login";

describe("LoginForm", () => {
  test("disables every field and the button once sign-in is closed", () => {
    render(<LoginForm closed />);

    expect(screen.getByLabelText("Deltagarkod").matches(":disabled")).toBe(
      true,
    );
    expect(screen.getByLabelText("PIN-kod").matches(":disabled")).toBe(true);
    expect(
      screen.getByRole("button", { name: "Starta" }).matches(":disabled"),
    ).toBe(true);
    for (const radio of screen.getAllByRole("radio")) {
      expect(
        radio.getAttribute("aria-disabled") ??
          radio.getAttribute("data-disabled"),
      ).not.toBeNull();
    }
  });

  test("stays usable while sign-in is open", () => {
    render(<LoginForm />);

    expect(screen.getByLabelText("Deltagarkod").matches(":disabled")).toBe(
      false,
    );
  });
});

describe("studentLoginOpen", () => {
  test("is closed unless the browser tests open it", () => {
    expect(studentLoginOpen({})).toBe(false);
    expect(studentLoginOpen({ CLARIFAI_STUDENT_LOGIN: "1" })).toBe(false);
    expect(studentLoginOpen({ CLARIFAI_STUDENT_LOGIN: "open" })).toBe(true);
  });
});
