import { act, fireEvent, render, screen, within } from "@testing-library/react";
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
import { KappaView, allCodes } from "@/app/admin/(portal)/kappa/kappa-view";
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
    // ends up with 6 and C3 with 11. The AI never gives A2, which so has only 4
    // uses with Armin and 3 with Frida.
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

function renderView(
  agreement: StoredCoderAgreement | null = twelve,
  studyCodes: Record<string, string> = {},
) {
  return render(
    <KappaView
      agreement={agreement}
      calculatedAt={agreement ? "9 november 2026 13:32" : null}
      codes={codes}
      studyCodes={studyCodes}
    />,
  );
}

function card(pair: string) {
  return within(
    within(screen.getByRole("region", { name: "Poolat κ" })).getByRole(
      "region",
      { name: pair },
    ),
  );
}

function estimateRow(scope: ReturnType<typeof within>, name: string) {
  return within(scope.getByText(name, { selector: "dt" }).parentElement!);
}

describe("allCodes", () => {
  test("picks the summary over every used code, the lowest minimum", () => {
    const kappa = [3, 6, 11].map((minUses, i) => ({
      minUses,
      codes: 3 - i,
    })) as KappaByMinimum[];

    expect(allCodes(kappa)?.codes).toBe(3);
    expect(allCodes([])).toBeNull();
    expect(allCodes(undefined)).toBeNull();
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
    expect(screen.queryByRole("heading", { name: "Poolat κ" })).toBeNull();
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
    expect(screen.queryByRole("heading", { name: "Poolat κ" })).toBeNull();
  });

  test("shows only the pooled kappa over every used code, with its interval and band", () => {
    renderView();
    const researchers = card("Armin – Frida");
    const pooled = allCodes(twelve.variants[0].pairs[0].kappa)!.pooled;
    const row = estimateRow(researchers, "Poolat κ");

    expect(row.getByText(formatKappa(pooled.value))).toBeTruthy();
    expect(row.getByText(landisKochName(pooled.value!))).toBeTruthy();
    expect(
      row.getByText(formatInterval(pooled.interval, "95 % KI")),
    ).toBeTruthy();
    expect(researchers.getByText("3 använda koder")).toBeTruthy();
    // The plain and weighted means and the minimum are gone (DL-100).
    expect(screen.queryByText(/Medelvärde|Viktat|medelvärden/)).toBeNull();
    expect(screen.queryByLabelText("Minsta antal användningar")).toBeNull();
    // Twelve transcripts are enough for the intervals to go unmarked.
    expect(screen.queryByText("Osäkert")).toBeNull();
    expect(screen.getByText(/^Ett κ för alla koder tillsammans/)).toBeTruthy();
  });

  test("shows each ICAP level's kappa on the cards", () => {
    renderView();
    const levels = twelve.variants[0].pairs[0].perLevel;
    const researchers = card("Armin – Frida");

    expect(
      researchers.getByRole("heading", { name: "Per ICAP-nivå" }),
    ).toBeTruthy();
    for (const [category, name] of [
      ["P", "Passiv"],
      ["A", "Aktiv"],
      ["C", "Konstruktiv"],
    ] as const) {
      const level = levels.find((entry) => entry.category === category)!;
      const row = estimateRow(researchers, name);
      expect(row.getByText(formatKappa(level.kappa!))).toBeTruthy();
      expect(row.getByText(landisKochName(level.kappa!))).toBeTruthy();
      expect(
        row.getByText(formatInterval(level.kappaInterval!, "95 % KI")),
      ).toBeTruthy();
    }
  });

  test("pools each ICAP level's codes on their own, one column per pair", () => {
    renderView();
    const pairs = twelve.variants[0].pairs;
    const table = within(
      screen.getByRole("table", { name: "Poolat κ inom varje ICAP-nivå" }),
    );
    const row = (label: string) =>
      within(table.getByRole("rowheader", { name: label }).closest("tr")!);

    expect(
      table.getAllByRole("columnheader").map((header) => header.textContent),
    ).toEqual(["Koder", "Armin – Frida", "AI – Armin", "AI – Frida"]);
    expect(
      table.getAllByRole("rowheader").map((header) => header.textContent),
    ).toEqual([
      "Alla koder",
      "Passiv (P-koder)",
      "Aktiv (A-koder)",
      "Konstruktiv (C-koder)",
    ]);
    // One code per level here, so a level's pooled kappa is that code's kappa.
    const active = allCodes(
      pairs[0].kappaWithinLevels!.find((entry) => entry.level === "A")!.kappa,
    )!.pooled;
    const a2 = pairs[0].perCode.find((code) => code.category === "A2")!;
    expect(active.value).toBeCloseTo(a2.kappa!, 12);
    const cells = row("Aktiv (A-koder)").getAllByRole("cell");
    expect(within(cells[0]).getByText(formatKappa(active.value))).toBeTruthy();
    expect(
      within(cells[0]).getByText(formatInterval(active.interval, "KI")),
    ).toBeTruthy();
    expect(within(cells[0]).getByText("1 använd kod")).toBeTruthy();
    expect(row("Alla koder").getAllByText("3 använda koder")).toHaveLength(3);
  });

  test("flags codes with few uses in the per-code table without leaving them out", () => {
    renderView();
    const table = within(
      screen.getByRole("table", { name: "Cohens κ per kod" }),
    );
    const row = (code: RegExp) =>
      within(table.getByRole("rowheader", { name: code }).closest("tr")!);

    // A2 has 6 uses with Armin–Frida, 4 with AI–Armin and 3 with AI–Frida.
    expect(row(/A2/).getAllByText("Få användningar")).toHaveLength(2);
    expect(row(/P1/).queryByText("Få användningar")).toBeNull();
    expect(row(/P1/).getAllByText("12 användningar").length).toBeGreaterThan(0);
    expect(
      row(/A2/).getByText("båda 1 · bara Armin 3 · bara Frida 2"),
    ).toBeTruthy();
    // Still pooled: AI–Frida's pooled kappa covers all its used codes, A2 too.
    expect(card("AI – Frida").getByText("3 använda koder")).toBeTruthy();
  });

  test("marks the intervals when they rest on fewer than 10 transcripts", () => {
    renderView(stored(6));

    // The pooled kappa and three ICAP levels.
    expect(card("AI – Armin").getAllByText("Osäkert")).toHaveLength(4);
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
    expect(estimateRow(card("Armin – Frida"), "Poolat κ")).toBeTruthy();
    expect(
      screen.queryByRole("heading", { name: "Poolat κ inom varje ICAP-nivå" }),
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

  test("names the transcripts behind each pair's count, under the portal's codes", async () => {
    // Made up: say 710's lesson 2 is shown under 799.
    renderView(twelve, { "710_2": "799" });

    act(() => card("AI – Frida").getByText("12 transkript").focus());
    expect(
      await screen.findByText(
        "711 L2, 712 L2, 713 L2, 714 L2, 715 L2, 716 L2, 717 L2, 718 L2, 719 L2, 720 L2, 721 L2, 799 L2",
        { selector: "[data-slot=tooltip-content]" },
      ),
    ).toBeTruthy();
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
      card("AI – Frida").getByText("12 transkript").closest("li")?.textContent,
    ).toBe("12 transkript · 48 prompter");
  });
});
