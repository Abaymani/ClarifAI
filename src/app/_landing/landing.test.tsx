import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, test } from "vitest";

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
    expect(screen.getByText("40.0%")).toBeTruthy();
    expect(screen.getByText("30.0%")).toBeTruthy();
    expect(screen.getByText("\u221210.0 pp")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(screen.getByText("41.6%")).toBeTruthy();
    expect(screen.getByText("32.1%")).toBeTruthy();
    expect(screen.getByText("\u22129.5 pp")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Pooled" }));
    expect(screen.getByText("38.0%")).toBeTruthy();
    expect(screen.queryByText("41.6%")).toBeNull();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Students with all four transcripts",
      }),
    );
    expect(screen.getByText("37.0%")).toBeTruthy();
  });

  test("reports the change per student without any export", () => {
    render(<PassiveSection passive={PASSIVE} />);

    expect(screen.getByText("t(18) = −4.05")).toBeTruthy();
    expect(screen.getByText("p < .001")).toBeTruthy();
    expect(screen.getByText("13 down · 4 up")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /LaTeX|Copy|Kopiera/ }),
    ).toBeNull();
  });

  test("draws a dot per student and a point per lesson", () => {
    const { container } = render(<PassiveSection passive={PASSIVE} />);

    expect(container.querySelectorAll("[data-student]")).toHaveLength(12);
    expect(container.querySelectorAll("[data-group]")).toHaveLength(4);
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
