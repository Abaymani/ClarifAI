import { render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";

const { pathname } = vi.hoisted(() => ({ pathname: { current: "" } }));

vi.mock("next/navigation", () => ({
  usePathname: () => pathname.current,
}));

import { PortalNav } from "@/app/admin/(portal)/portal-nav";

describe("PortalNav", () => {
  test("marks the page the researcher is on", () => {
    pathname.current = "/admin/agreement";
    render(<PortalNav />);

    expect(
      screen
        .getByRole("link", { name: "Överensstämmelse α" })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(
      screen
        .getByRole("link", { name: "Överensstämmelse κ" })
        .getAttribute("aria-current"),
    ).toBeNull();
    expect(
      screen
        .getByRole("link", { name: "Översikt" })
        .getAttribute("aria-current"),
    ).toBeNull();
  });

  test("marks neither link on a transcript page", () => {
    pathname.current = "/admin/participant/12/lesson/2";
    render(<PortalNav />);

    expect(
      screen
        .getAllByRole("link")
        .map((link) => link.getAttribute("aria-current")),
    ).toEqual([null, null, null, null, null, null, null]);
  });

  test("links to the kappa page next to the alpha page", () => {
    pathname.current = "/admin/kappa";
    render(<PortalNav />);

    expect(screen.getAllByRole("link").map((link) => link.textContent)).toEqual(
      [
        "Översikt",
        "Överensstämmelse α",
        "Överensstämmelse κ",
        "Utveckling",
        "Andel passivt",
        "AI-koder",
        "Startsidan",
      ],
    );
    expect(
      screen
        .getByRole("link", { name: "Överensstämmelse κ" })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(
      screen
        .getByRole("link", { name: "Överensstämmelse α" })
        .getAttribute("aria-current"),
    ).toBeNull();
  });

  test("links to the development page", () => {
    pathname.current = "/admin/development";
    render(<PortalNav />);

    expect(
      screen.getByRole("link", { name: "Utveckling" }).getAttribute("href"),
    ).toBe("/admin/development");
    expect(
      screen
        .getByRole("link", { name: "Utveckling" })
        .getAttribute("aria-current"),
    ).toBe("page");
  });

  test("links to the AI code page", () => {
    pathname.current = "/admin/codes";
    render(<PortalNav />);

    const link = screen.getByRole("link", { name: "AI-koder" });
    expect(link.getAttribute("href")).toBe("/admin/codes");
    expect(link.getAttribute("aria-current")).toBe("page");
  });
});
