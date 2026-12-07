import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";

const { refresh, runAgreement } = vi.hoisted(() => ({
  refresh: vi.fn(),
  runAgreement: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));
vi.mock("@/app/admin/(portal)/agreement-actions", () => ({
  runCoderAgreementAction: runAgreement,
}));

import {
  formatInterval,
  formatKappa,
  landisKochName,
} from "@/app/admin/(portal)/agreement/agreement-format";
import { KappaView, summaryFor } from "@/app/admin/(portal)/kappa/kappa-view";
import {
  calculateCoderAgreement,
  type AgreementSessionInput,
  type KappaByMinimum,
  type StoredCoderAgreement,
} from "@/lib/admin/coder-agreement";

const codes = [
  { code: "P1", name: "Beslutsdelegation", level: "P" as const },
  { code: "A2", name: "Motiveringskrävande", level: "A" as const },
  { code: "C3", name: "Förklaring och verifikation", level: "C" as const },
];

function session(
  id: string,
  coding: Record<"R1" | "R2" | "AI", Record<number, string[]>>,
): AgreementSessionInput {
  const [participantCode, lesson] = id.split("_");
  const entries = (byPrompt: Record<number, string[]>) =>
    Object.entries(byPrompt).map(([message, codes]) => ({
      message: Number(message),
      codes,
    }));
  return {
    sessionId: id,
    participantCode,
    lesson: Number(lesson) as 2,
    prompts: [1, 3, 5, 7],
    coding: {
      R1: entries(coding.R1),
      R2: entries(coding.R2),
      AI: entries(coding.AI),
    },
  };
}

function stored(transcripts: number): StoredCoderAgreement {
  return {
    // Armin and Frida both give P1 on every first prompt, so P1 has 12 uses; A2
    // ends up with 6 and C3 with 11.
    ...calculateCoderAgreement(
      Array.from({ length: transcripts }, (_, s) =>
        session(`${710 + s}_2`, {
          R1: { 1: ["P1"], 3: s % 3 === 0 ? ["A2"] : ["C3"] },
          R2: { 1: ["P1"], 3: s % 4 === 0 ? ["A2"] : ["C3"] },
          AI: { 1: s % 5 === 0 ? ["C3"] : ["P1"], 3: ["C3"] },
        }),
      ),
      { promptCodes: codes },
    ),
    calculatedAt: "2026-11-09T12:32:00.000Z",
    calculatedBy: "R1",
  };
}

const twelve = stored(12);

function renderView(agreement: StoredCoderAgreement | null = twelve) {
  return render(
    <KappaView
      agreement={agreement}
      calculatedAt={agreement ? "9 november 2026 13:32" : null}
      codes={codes}
    />,
  );
}

function card(pair: string) {
  return within(
    within(
      screen.getByRole("region", { name: "Sammanfattning över koder" }),
    ).getByRole("region", { name: pair }),
  );
}

function setMinimum(value: string) {
  fireEvent.change(screen.getByLabelText("Minsta antal användningar"), {
    target: { value },
  });
}

function researchersSummary(minimum: number) {
  return summaryFor(twelve.variants[0].pairs[0].kappa!, minimum)!;
}

describe("summaryFor", () => {
  const kappa = [3, 6, 11].map((minUses, i) => ({
    minUses,
    codes: 3 - i,
  })) as KappaByMinimum[];

  test("picks the summary of the codes with at least that many uses", () => {
    expect(summaryFor(kappa, 1)?.minUses).toBe(3);
    expect(summaryFor(kappa, 4)?.minUses).toBe(6);
    expect(summaryFor(kappa, 6)?.minUses).toBe(6);
    expect(summaryFor(kappa, 11)?.minUses).toBe(11);
    expect(summaryFor(kappa, 12)).toBeNull();
  });
});

describe("KappaView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test("offers the first run before anything has been calculated", () => {
    renderView(null);

    expect(
      screen.getByRole("heading", { name: "Inte beräknad än" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Beräkna" })).toBeTruthy();
    expect(
      screen.queryByRole("heading", { name: "Sammanfattning över koder" }),
    ).toBeNull();
  });

  test("asks for a new run when the stored result has no kappa", () => {
    // As stored before kappa was calculated (DL-095).
    const old = JSON.parse(
      JSON.stringify(twelve, (key, value) =>
        key === "kappa" ? undefined : value,
      ),
    ) as StoredCoderAgreement;
    renderView(old);

    expect(
      screen.getByText(/saknar κ; beräkna igen för att få det\./),
    ).toBeTruthy();
    expect(
      screen.queryByRole("heading", { name: "Sammanfattning över koder" }),
    ).toBeNull();
  });

  test("shows the three summaries with intervals and named bands, from at least 5 uses", () => {
    renderView();
    const researchers = card("Armin – Frida");
    const summary = researchersSummary(5);

    expect(
      (screen.getByLabelText("Minsta antal användningar") as HTMLInputElement)
        .value,
    ).toBe("5");
    expect(
      researchers.getByText("3 av 3 använda koder ingår i medelvärdena"),
    ).toBeTruthy();
    for (const [name, estimate] of [
      ["Medelvärde", summary.plain],
      ["Viktat medelvärde", summary.weighted],
      ["Poolat κ", summary.pooled],
    ] as const) {
      const row = within(
        researchers.getByText(name, { selector: "dt" }).parentElement!,
      );
      expect(row.getByText(formatKappa(estimate.value))).toBeTruthy();
      expect(row.getByText(landisKochName(estimate.value!))).toBeTruthy();
      expect(
        row.getByText(formatInterval(estimate.interval, "95 % KI")),
      ).toBeTruthy();
    }
    // Twelve transcripts are enough for the intervals to go unmarked.
    expect(screen.queryByText("Osäkert")).toBeNull();
    // What each summary means is spelled out.
    expect(
      screen.getByText(/^Varje kods κ väger efter hur många användningar/),
    ).toBeTruthy();
  });

  test("leaves codes under the minimum out of the summaries and marks them in the table", () => {
    renderView();

    setMinimum("7");
    const researchers = card("Armin – Frida");
    expect(
      researchers.getByText("2 av 3 använda koder ingår i medelvärdena"),
    ).toBeTruthy();
    const plain = researchersSummary(7).plain;
    expect(
      within(
        researchers.getByText("Medelvärde", { selector: "dt" }).parentElement!,
      ).getByText(formatKappa(plain.value)),
    ).toBeTruthy();

    const table = within(
      screen.getByRole("table", { name: "Cohens κ per kod" }),
    );
    const row = (code: RegExp) =>
      within(table.getByRole("rowheader", { name: code }).closest("tr")!);
    // Armin and Frida: A2 has 6 uses, under 7; P1 and C3 have more.
    expect(row(/A2/).getAllByText("Under minimum").length).toBeGreaterThan(0);
    expect(row(/P1/).queryByText("Under minimum")).toBeNull();
    expect(row(/P1/).getAllByText("12 användningar").length).toBeGreaterThan(0);
    expect(row(/P1/).getAllByText("1,00")).toBeTruthy();
    expect(
      row(/A2/).getByText("båda 1 · bara Armin 3 · bara Frida 2"),
    ).toBeTruthy();

    setMinimum("13");
    expect(
      card("Armin – Frida").getByText("Ingen kod har minst 13 användningar."),
    ).toBeTruthy();
  });

  test("keeps the last whole number while the minimum is being edited", () => {
    renderView();

    setMinimum("7");
    setMinimum("");
    expect(
      card("Armin – Frida").getByText(
        "2 av 3 använda koder ingår i medelvärdena",
      ),
    ).toBeTruthy();
    setMinimum("0");
    expect(
      card("Armin – Frida").getByText(
        "2 av 3 använda koder ingår i medelvärdena",
      ),
    ).toBeTruthy();
  });

  test("marks the intervals when they rest on fewer than 10 transcripts", () => {
    renderView(stored(6));
    setMinimum("1");

    // Three means and three ICAP levels.
    expect(card("AI – Armin").getAllByText("Osäkert")).toHaveLength(6);
  });

  test("shows each ICAP level's kappa next to the means, whatever the minimum", () => {
    renderView();
    const levels = twelve.variants[0].pairs[0].perLevel;

    setMinimum("13");
    const researchers = card("Armin – Frida");
    expect(
      researchers.getByText("Ingen kod har minst 13 användningar."),
    ).toBeTruthy();
    expect(
      researchers.getByRole("heading", { name: "Per ICAP-nivå" }),
    ).toBeTruthy();
    for (const [category, name] of [
      ["P", "Passiv"],
      ["A", "Aktiv"],
      ["C", "Konstruktiv"],
    ] as const) {
      const level = levels.find((entry) => entry.category === category)!;
      const row = within(
        researchers.getByText(name, { selector: "dt" }).parentElement!,
      );
      expect(row.getByText(formatKappa(level.kappa!))).toBeTruthy();
      expect(row.getByText(landisKochName(level.kappa!))).toBeTruthy();
      expect(
        row.getByText(formatInterval(level.kappaInterval!, "95 % KI")),
      ).toBeTruthy();
    }
  });

  test("sums up each ICAP level's codes on their own, with the same minimum", () => {
    renderView();
    const pair = twelve.variants[0].pairs[0];
    const table = () =>
      within(
        screen.getByRole("table", {
          name: "Armin – Frida: medelvärden inom varje ICAP-nivå",
        }),
      );
    const row = (label: RegExp) =>
      within(table().getByRole("rowheader", { name: label }).closest("tr")!);

    expect(
      table()
        .getAllByRole("rowheader")
        .map((header) => header.firstChild?.textContent),
    ).toEqual([
      "Alla koder",
      "Passiv (P-koder)",
      "Aktiv (A-koder)",
      "Konstruktiv (C-koder)",
    ]);
    // One code per level here, so each level's three summaries are its kappa.
    const active = summaryFor(
      pair.kappaWithinLevels!.find((entry) => entry.level === "A")!.kappa,
      5,
    )!;
    expect(row(/^Aktiv/).getByText("1 av 1 använda koder")).toBeTruthy();
    expect(
      row(/^Aktiv/).getAllByText(formatKappa(active.plain.value)),
    ).toHaveLength(3);
    // With one code, the three summaries share their draws and interval.
    expect(
      row(/^Aktiv/).getAllByText(formatInterval(active.pooled.interval, "KI")),
    ).toHaveLength(3);
    expect(row(/^Alla koder/).getByText("3 av 3 använda koder")).toBeTruthy();

    // Armin and Frida's A2 has 6 uses.
    setMinimum("7");
    expect(
      row(/^Aktiv/).getByText("Ingen kod har minst 7 användningar"),
    ).toBeTruthy();
    expect(row(/^Aktiv/).getAllByText("–")).toHaveLength(3);
    expect(row(/^Passiv/).getByText("1 av 1 använda koder")).toBeTruthy();
  });

  test("asks for a new run when the stored result has no kappa per level", () => {
    // As stored before DL-096 and DL-097.
    const old = JSON.parse(
      JSON.stringify(twelve, (key, value) =>
        key === "kappaWithinLevels"
          ? undefined
          : key === "perLevel"
            ? (value as object[]).map((level) => {
                const copy = { ...level } as Record<string, unknown>;
                delete copy.kappa;
                delete copy.kappaInterval;
                return copy;
              })
            : value,
      ),
    ) as StoredCoderAgreement;
    renderView(old);

    expect(
      screen.getByText(/saknar κ per ICAP-nivå; beräkna igen för att få det\./),
    ).toBeTruthy();
    expect(
      card("Armin – Frida").queryByRole("heading", { name: "Per ICAP-nivå" }),
    ).toBeNull();
    expect(card("Armin – Frida").getByText("Medelvärde")).toBeTruthy();
    expect(
      screen.queryByRole("heading", {
        name: "Medelvärden inom varje ICAP-nivå",
      }),
    ).toBeNull();
  });

  test("asks for a new run when the stored pooled kappa is the older kind", () => {
    // As stored before DL-098, which pooled the codes' tables.
    renderView({ ...twelve, pooledKappa: undefined });

    expect(
      screen.getByText(/poolade κ är beräknat på ett äldre sätt; beräkna igen/),
    ).toBeTruthy();

    renderView(twelve);
    expect(screen.getAllByText(/poolade κ är beräknat/)).toHaveLength(1);
  });

  test("lists Landis and Koch's bands", () => {
    renderView();
    const scale = within(
      screen.getByRole("table", { name: "Landis och Kochs skala för κ" }),
    );

    expect(scale.getAllByRole("row")).toHaveLength(7);
    expect(scale.getByText("0,41–0,60")).toBeTruthy();
    expect(scale.getByText("Måttlig")).toBeTruthy();
    expect(scale.getByText("(moderate)")).toBeTruthy();
  });

  test("switches between lessons and between the transcripts compared", () => {
    renderView();

    fireEvent.change(screen.getByLabelText("Lektion"), {
      target: { value: "3" },
    });
    expect(
      card("Armin – Frida").getByText("Inga transkript som båda har kodat."),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Lektion"), {
      target: { value: "all" },
    });
    fireEvent.change(screen.getByLabelText("Transkript som jämförs"), {
      target: { value: "allThree" },
    });
    expect(
      card("AI – Frida").getByText("12 transkript · 48 prompter"),
    ).toBeTruthy();
  });
});
