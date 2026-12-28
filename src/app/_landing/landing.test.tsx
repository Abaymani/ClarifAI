import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { AgreementSection } from "@/app/_landing/agreement-section";
import {
  formatInterval,
  formatP,
  formatPoints,
  formatShare,
  formatStatistic,
} from "@/app/_landing/format";
import { PassiveSection } from "@/app/_landing/passive-section";
import type {
  PublicAgreement,
  PublicPassive,
  PublicStatistics,
} from "@/lib/public/statistics";

function passive(pre: number, post: number): PublicPassive {
  return {
    lessons: [pre, pre, post, post].map((share) => ({
      share,
      students: 20,
      studentShares: [share - 0.1, share, share + 0.1],
    })),
    pre: { share: pre, students: 22 },
    post: { share: post, students: 21 },
    change: post - pre,
    paired: {
      students: 19,
      mean: -0.087,
      sd: 0.152,
      se: 0.035,
      interval: [-0.13, -0.044],
      t: -4.05,
      df: 18,
      p: 0.0007,
      dz: -0.57,
      down: 13,
      same: 2,
      up: 4,
      wilcoxon: {
        n: 17,
        wPlus: 20,
        wMinus: 133,
        z: -3.61,
        p: 0.026,
        rankBiserial: -0.58,
      },
    },
  };
}

const PASSIVE: PublicStatistics["passive"] = {
  mean: { all: passive(0.416, 0.321), allFour: passive(0.4, 0.3) },
  pooled: { all: passive(0.38, 0.35), allFour: passive(0.37, 0.34) },
};

const estimate = (value: number) => ({
  value,
  interval: [value - 0.07, value + 0.06] as [number, number],
});

const AGREEMENT: PublicAgreement = {
  calculatedAt: "2026-12-07T10:00:00.000Z",
  pairs: (["R1-R2", "AI-R1", "AI-R2"] as const).map((pair, index) => ({
    pair,
    transcripts: 40,
    prompts: 812,
    pooled: estimate(0.71 - index * 0.08),
    levels: [
      {
        level: "P" as const,
        pooled: estimate(0.74),
        codes: [
          { code: "P1", kappa: 0.68, uses: 40 },
          { code: "P7", kappa: 0.52, uses: 3 },
          { code: "P9", kappa: null, uses: 0 },
        ],
      },
      {
        level: "A" as const,
        pooled: estimate(0.55),
        codes: [{ code: "A2", kappa: 0.4, uses: 12 }],
      },
      {
        level: "C" as const,
        pooled: estimate(0.63),
        codes: [{ code: "C10", kappa: 0.6, uses: 22 }],
      },
    ],
  })),
};

// jsdom has no IntersectionObserver. This one reports nothing until a test
// scrolls, and then that every observed block is in view.
class FakeObserver {
  static instances = new Set<FakeObserver>();
  static scrolled = false;
  elements = new Set<Element>();

  constructor(private callback: IntersectionObserverCallback) {
    FakeObserver.instances.add(this);
  }

  observe(element: Element) {
    this.elements.add(element);
    if (FakeObserver.scrolled) this.report(element);
  }

  unobserve(element: Element) {
    this.elements.delete(element);
  }

  disconnect() {
    this.elements.clear();
  }

  report(element: Element) {
    this.callback(
      [
        {
          target: element,
          isIntersecting: true,
          intersectionRatio: 1,
        } as unknown as IntersectionObserverEntry,
      ],
      this as unknown as IntersectionObserver,
    );
  }
}

function scrollToEverything() {
  FakeObserver.scrolled = true;
  act(() => {
    for (const observer of FakeObserver.instances) {
      for (const element of observer.elements) observer.report(element);
    }
  });
}

beforeEach(() => {
  FakeObserver.scrolled = false;
  vi.stubGlobal("IntersectionObserver", FakeObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// Screen readers get the final value at once, whatever the count shows.
function final(text: string): HTMLElement {
  return screen.getByText(text, { selector: ".sr-only" });
}

// What the count shows right now.
function counting(text: string): string | null {
  return final(text).previousElementSibling?.textContent ?? null;
}

// The chart's y for a share, as in passive-chart.tsx.
const chartY = (share: number) => 30 + 226 * (1 - share);

describe("format", () => {
  test("writes figures in English APA style with a true minus sign", () => {
    expect(formatShare(0.416)).toBe("41.6%");
    expect(formatPoints(-0.095)).toBe("−9.5 pp");
    expect(formatPoints(0.02)).toBe("+2.0 pp");
    expect(formatStatistic(-0.05)).toBe("−0.05");
    expect(formatInterval([-0.05, 0.4])).toBe("[−0.05, 0.40]");
    expect(formatP(0.0262)).toBe("p = .026");
    expect(formatP(0.0004)).toBe("p < .001");
  });
});

describe("PassiveSection", () => {
  test("starts per student with all four transcripts, and switches", () => {
    render(<PassiveSection passive={PASSIVE} />);
    const pressed = (name: string) =>
      screen.getByRole("button", { name }).getAttribute("aria-pressed");

    expect(pressed("Per student")).toBe("true");
    expect(pressed("Students with all four transcripts")).toBe("true");
    expect(pressed("All")).toBe("false");
    expect(final("40.0%")).toBeTruthy();
    expect(final("30.0%")).toBeTruthy();
    expect(final("\u221210.0 pp")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(final("41.6%")).toBeTruthy();
    expect(final("32.1%")).toBeTruthy();
    expect(final("\u22129.5 pp")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Pooled" }));
    expect(final("38.0%")).toBeTruthy();
    expect(screen.queryByText("41.6%", { selector: ".sr-only" })).toBeNull();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Students with all four transcripts",
      }),
    );
    expect(final("37.0%")).toBeTruthy();
  });

  test("reports the change per student without any export", () => {
    render(<PassiveSection passive={PASSIVE} />);

    expect(final("\u22124.05").parentElement?.textContent).toMatch(
      /^t\(18\) = /,
    );
    expect(final("\u22123.61")).toBeTruthy();
    expect(screen.getByText("p < .001")).toBeTruthy();
    expect(final("13").parentElement?.textContent).toMatch(/down · .*up$/);
    expect(
      screen.queryByRole("button", { name: /LaTeX|Copy|Kopiera/ }),
    ).toBeNull();
  });

  test("draws a dot per student and a point per lesson", () => {
    const { container } = render(<PassiveSection passive={PASSIVE} />);

    expect(container.querySelectorAll("[data-student]")).toHaveLength(12);
    expect(container.querySelectorAll("[data-group]")).toHaveLength(4);
  });

  test("counts and draws nothing until the chart is in view", async () => {
    const { container } = render(<PassiveSection passive={PASSIVE} />);
    // The line's ends follow the points; motion writes them as attributes,
    // whereas a circle's cy goes into its style, which jsdom does not keep.
    const firstPoint = () =>
      Number(
        container
          .querySelector('line[stroke-linecap="round"]')
          ?.getAttribute("y1"),
      );

    // Dropped to zero and to the bottom of the chart, and kept there.
    await waitFor(() => expect(counting("40.0%")).toBe("0.0%"));
    await waitFor(() => expect(firstPoint()).toBeCloseTo(chartY(0)));
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(counting("40.0%")).toBe("0.0%");
    expect(firstPoint()).toBeCloseTo(chartY(0));

    scrollToEverything();

    // Then it counts up, and the line rises to settle at the share.
    await waitFor(() => expect(counting("40.0%")).toBe("40.0%"), {
      timeout: 4000,
    });
    await waitFor(() => expect(firstPoint()).toBeCloseTo(chartY(0.4)), {
      timeout: 4000,
    });
  });

  test("moves the line to the new values when a switch changes", async () => {
    const { container } = render(<PassiveSection passive={PASSIVE} />);
    scrollToEverything();
    const lastPoint = () =>
      Number(
        [...container.querySelectorAll('line[stroke-linecap="round"]')]
          .at(-1)
          ?.getAttribute("y2"),
      );
    await waitFor(() => expect(lastPoint()).toBeCloseTo(chartY(0.3)), {
      timeout: 4000,
    });

    fireEvent.click(screen.getByRole("button", { name: "All" }));

    await waitFor(() => expect(lastPoint()).toBeCloseTo(chartY(0.321)), {
      timeout: 4000,
    });
    await waitFor(() => expect(counting("32.1%")).toBe("32.1%"), {
      timeout: 4000,
    });
  });
});

describe("AgreementSection", () => {
  test("names the coders Human 1, Human 2 and AI, never the researchers", () => {
    const { container } = render(<AgreementSection agreement={AGREEMENT} />);

    expect(
      screen.getByRole("heading", { name: "Human 1 – Human 2" }),
    ).toBeTruthy();
    expect(screen.getByRole("heading", { name: "AI – Human 1" })).toBeTruthy();
    expect(container.textContent).not.toMatch(/Armin|Frida|R1|R2/);
    // 0.71 and 0.63 are substantial, 0.55 moderate (Landis and Koch).
    expect(screen.getAllByText("Substantial")).toHaveLength(2);
    expect(screen.getByText("Moderate")).toBeTruthy();
    expect(final("0.71")).toBeTruthy();
  });

  test("lists each level's codes in English inside a collapsed section", () => {
    const { container } = render(<AgreementSection agreement={AGREEMENT} />);
    const sections = container.querySelectorAll("details");

    expect(sections).toHaveLength(3);
    for (const section of sections) expect(section.open).toBe(false);
    const passive = within(sections[0] as HTMLElement);
    expect(passive.getByText("Passive")).toBeTruthy();
    expect(passive.getByText("Decision delegation")).toBeTruthy();
    // A code with few uses is marked, and an unused one shows a dash.
    expect(passive.getAllByText("0.52*")).toHaveLength(3);
    expect(passive.getAllByTitle("Used on 0 prompts")[0].textContent).toBe("–");
  });
});
