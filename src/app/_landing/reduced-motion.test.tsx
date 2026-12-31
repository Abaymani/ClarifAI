import { render, screen, waitFor } from "@testing-library/react";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";

import { PassiveSection } from "@/app/_landing/passive-section";
import { Reveal, RevealRow } from "@/app/_landing/reveal";
import type { PublicPassive } from "@/lib/public/statistics";

// A file of its own: motion reads the setting once per page load.
beforeAll(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  }));
  // Never reports anything in view: with reduced motion nothing waits for it.
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterAll(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function passive(pre: number, post: number): PublicPassive {
  return {
    lessons: [pre, pre, post, post].map((share) => ({
      share,
      students: 20,
      studentShares: [share],
    })),
    pre: { share: pre, students: 20 },
    post: { share: post, students: 20 },
    change: post - pre,
    paired: {
      students: 20,
      mean: post - pre,
      sd: 0.1,
      se: 0.02,
      interval: [-0.14, -0.06],
      t: -4.5,
      df: 19,
      p: 0.0002,
      dz: -1,
      down: 15,
      same: 1,
      up: 4,
      wilcoxon: null,
    },
  };
}

describe("with reduced motion", () => {
  test("shows the final figures and line at once, without waiting for a scroll", async () => {
    const { container } = render(
      <PassiveSection
        passive={{
          mean: { all: passive(0.5, 0.2), allFour: passive(0.4, 0.3) },
          pooled: { all: passive(0.5, 0.2), allFour: passive(0.4, 0.3) },
        }}
      />,
    );
    const shown = screen.getByText("40.0%", {
      selector: ".sr-only",
    }).previousElementSibling;

    // Long enough for any count or reveal to have started.
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(shown?.textContent).toBe("40.0%");
    expect(
      Number(
        container
          .querySelector('line[stroke-linecap="round"]')
          ?.getAttribute("y1"),
      ),
    ).toBeCloseTo(30 + 226 * (1 - 0.4));
    await waitFor(() => {
      for (const block of container.querySelectorAll<HTMLElement>(
        "[data-reveal]",
      )) {
        expect(block.style.opacity).toBe("1");
      }
    });
  });

  test("shows table rows at once, without waiting for a scroll", async () => {
    render(
      <Reveal>
        <table>
          <tbody>
            <RevealRow index={8}>
              <td>P9</td>
            </RevealRow>
          </tbody>
        </table>
      </Reveal>,
    );

    await waitFor(() =>
      expect(screen.getByRole("row").style.opacity).toBe("1"),
    );
    expect(screen.getByRole("row").style.transform).toBe("none");
  });
});
