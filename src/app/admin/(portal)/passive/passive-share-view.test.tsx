import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";

import { PassiveShareView } from "@/app/admin/(portal)/passive/passive-share-view";
import type {
  DevelopmentLesson,
  StudentDevelopment,
} from "@/lib/admin/student-development";

// Unless given, every code is taken to sit on a prompt of its own, and every
// prompt to have a P, A or C code.
const coded = (
  P: number,
  A: number,
  C: number,
  {
    codedPrompts = P + A + C,
    passivePrompts = P,
    prompts = codedPrompts,
  }: { codedPrompts?: number; passivePrompts?: number; prompts?: number } = {},
): DevelopmentLesson => ({
  state: "coded",
  counts: { P, A, C },
  codedPrompts,
  passivePrompts,
  prompts,
});
const none: DevelopmentLesson = { state: "noTranscript" };

function student(code: string, ai: DevelopmentLesson[]): StudentDevelopment {
  return {
    participantCode: code,
    lessons: {
      AI: ai,
      R1: [none, none, none, none],
      R2: [none, none, none, none],
    },
    reflectionWords: {},
  };
}

const students = [
  // Pre 14 of 20, post 6 of 20.
  student("1", [
    coded(8, 2, 0),
    coded(6, 2, 2),
    coded(4, 4, 2),
    coded(2, 4, 4),
  ]),
  // Pre 0 of 2, post 0 of 2; no lesson 2 or 4.
  student("2", [coded(0, 1, 1), none, coded(0, 1, 1), none]),
];

// Swedish numbers have non-breaking spaces before % and in large numbers.
const text = (element: Element) =>
  element.textContent?.replace(/\s/g, " ").trim();

function tile(label: string) {
  return screen.getByText(label).parentElement as HTMLElement;
}

function row(label: string, table = "Andel passiva koder per lektion") {
  return within(screen.getByRole("table", { name: table }))
    .getByRole("rowheader", { name: label })
    .closest("tr") as HTMLElement;
}

function cells(label: string, table?: string) {
  return within(row(label, table)).getAllByRole("cell").map(text);
}

const statistics = (label: string) =>
  cells(label, "Statistik för pre och post");

function figure(label: string) {
  const change = screen.getByRole("heading", {
    name: "Förändring per elev, pre till post",
  }).parentElement as HTMLElement;
  return text(within(change).getByText(label).parentElement as HTMLElement);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubClipboard() {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  return writeText;
}

const COPY = { name: /Kopiera spridningsdiagram för pre \(LaTeX\)/ };
const COPY_PAIRED = {
  name: /Kopiera spridningsdiagram för pre och post/,
};
const COPY_LESSONS = { name: /Kopiera diagram per lektion/ };

describe("PassiveShareView", () => {
  test("shows pre, post and the change, averaged per student", () => {
    render(<PassiveShareView students={students} />);

    expect(text(tile("Pre-interaktion"))).toContain("35,0 %");
    expect(text(tile("Pre-interaktion"))).toContain("2 elever · 22 koder");
    expect(text(tile("Post-interaktion"))).toContain("15,0 %");
    expect(text(tile("Förändring"))).toContain("−20,0 p.e.");
    expect(cells("Andel passivt")).toEqual([
      "40,0 %",
      "60,0 %",
      "20,0 %",
      "20,0 %",
      "35,0 %",
      "15,0 %",
    ]);
    expect(cells("Elever")).toEqual(["2", "1", "2", "1", "2", "2"]);
    expect(cells("Koder")).toEqual(["12", "10", "12", "10", "22", "22"]);
    expect(cells("Promptar")).toEqual(["12", "10", "12", "10", "22", "22"]);
    expect(
      screen.getByText(/Promptar räknar promptar med minst en/),
    ).toBeTruthy();
  });

  test("can pool all codes instead", () => {
    render(<PassiveShareView students={students} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Alla koder sammanslagna" }),
    );

    // 14 of 22 and 6 of 22.
    expect(cells("Andel passivt").slice(4)).toEqual(["63,6 %", "27,3 %"]);
    expect(text(tile("Förändring"))).toContain("−36,4 p.e.");
    expect(screen.getByText(/elever med fler koder väger mer/)).toBeTruthy();
  });

  test("can keep only students with AI coding in all four lessons", () => {
    render(<PassiveShareView students={students} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Bara alla fyra lektioner" }),
    );

    expect(cells("Elever")).toEqual(["1", "1", "1", "1", "1", "1"]);
    expect(cells("Andel passivt").slice(4)).toEqual(["70,0 %", "30,0 %"]);
    expect(
      screen
        .getByRole("button", { name: "Bara alla fyra lektioner" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });

  test("draws a dot per student and a point per lesson", () => {
    const { container } = render(<PassiveShareView students={students} />);

    expect(container.querySelectorAll("svg [data-student]")).toHaveLength(6);
    expect(
      [...container.querySelectorAll("svg [data-group] title")].map(text),
    ).toEqual([
      "Lektion 1: 40 % passivt, 2 elever",
      "Lektion 2: 60 % passivt, 1 elev",
      "Lektion 3: 20 % passivt, 2 elever",
      "Lektion 4: 20 % passivt, 1 elev",
    ]);
  });

  test("shows dashes when there is nothing to count", () => {
    render(<PassiveShareView students={[]} />);

    expect(text(tile("Pre-interaktion"))).toContain("–");
    expect(text(tile("Förändring"))).toContain("–");
    expect(cells("Elever")).toEqual(["0", "0", "0", "0", "0", "0"]);
    expect(statistics("Standardavvikelse (SD)")).toEqual(["–", "–"]);
    expect(figure("Parat t-test")).toContain("t–");
  });

  test("gives the spread and intervals of pre and post", () => {
    render(<PassiveShareView students={students} />);

    // Pre shares 70 % and 0 %, post 30 % and 0 %.
    expect(statistics("Andel passivt")).toEqual(["35,0 %", "15,0 %"]);
    expect(statistics("Standardavvikelse (SD)")).toEqual([
      "49,5 p.e.",
      "21,2 p.e.",
    ]);
    expect(statistics("Standardfel (SE)")).toEqual(["35,0 p.e.", "15,0 p.e."]);
    expect(statistics("Median")).toEqual(["35,0 %", "15,0 %"]);
    expect(statistics("Kvartiler (Q1; Q3)")).toEqual([
      "[17,5 %; 52,5 %]",
      "[7,5 %; 22,5 %]",
    ]);
    expect(statistics("Elever (n)")).toEqual(["2", "2"]);
    expect(screen.getByText(/bygger på t-fördelningen/)).toBeTruthy();
  });

  test("names the students behind each n on hover or focus", async () => {
    const { container } = render(<PassiveShareView students={students} />);
    const names = async (count: Element, codes: string) => {
      expect(count.getAttribute("tabindex")).toBe("0");
      act(() => (count as HTMLElement).focus());
      expect(
        await screen.findAllByText(codes, {
          selector: "[data-slot=tooltip-content]",
        }),
      ).not.toHaveLength(0);
      act(() => (count as HTMLElement).blur());
    };
    const change = screen.getByRole("heading", {
      name: "Förändring per elev, pre till post",
    }).parentElement as HTMLElement;

    // Lesson 2 has only student 1, in the table and in the chart.
    await names(
      within(row("Elever")).getAllByRole("cell")[1].firstElementChild!,
      "1",
    );
    await names(container.querySelectorAll("svg tspan")[0], "1, 2");
    await names(within(tile("Pre-interaktion")).getByText("2 elever"), "1, 2");
    await names(
      within(row("Elever (n)", "Statistik för pre och post")).getAllByRole(
        "cell",
      )[1].firstElementChild!,
      "1, 2",
    );
    await names(
      within(screen.getByText(/^Bara de/)).getByText("2 elever"),
      "1, 2",
    );
    // Student 1 went down; student 2 stayed, so Wilcoxon leaves them out.
    await names(within(change).getByText("1 elev"), "1");
    await names(within(change).getByText("1 ned"), "1");
    await names(within(change).getByText("1 lika"), "2");
    expect(
      within(change).getByText(/0 upp/).getAttribute("tabindex"),
    ).toBeNull();
  });

  test("compares each student's pre and post", () => {
    render(<PassiveShareView students={students} />);

    // Student 1 went from 70 % to 30 % and student 2 stayed at 0 %.
    expect(figure("Medelförändring")).toContain("−20,0 p.e.");
    expect(figure("Parat t-test")).toContain("t(1) = −1,00");
    expect(figure("Parat t-test")).toContain("p = 0,500");
    expect(figure("Parat t-test")).toContain("Cohens dz = −0,71");
    expect(figure("Wilcoxons teckenrangtest")).toContain("z = −1,00");
    expect(figure("Wilcoxons teckenrangtest")).toContain("p = 0,317");
    expect(figure("Wilcoxons teckenrangtest")).toContain("rrb = −1,00");
    expect(figure("Elever")).toContain("1 ned · 1 lika · 0 upp");
    expect(
      screen.getByText(/utan kontinuitetskorrektion, som SPSS/),
    ).toBeTruthy();
  });

  test("clusters the pooled share's interval and says so", () => {
    render(<PassiveShareView students={students} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Alla koder sammanslagna" }),
    );

    expect(statistics("Andel passivt")).toEqual(["63,6 %", "27,3 %"]);
    // The spread among students does not depend on how the group is counted.
    expect(statistics("Standardavvikelse (SD)")).toEqual([
      "49,5 p.e.",
      "21,2 p.e.",
    ]);
    expect(screen.getByText(/klustrade per elev/)).toBeTruthy();
    expect(
      screen.getByText(/också när koderna räknas sammanslagna/),
    ).toBeTruthy();
  });

  test("copies a LaTeX scatter plot of pre with counts only", async () => {
    const writeText = stubClipboard();
    render(<PassiveShareView students={students} />);

    fireEvent.click(screen.getByRole("button", COPY));

    await waitFor(() => expect(screen.getByText("Kopierat")).toBeTruthy());
    const latex = writeText.mock.calls[0][0] as string;
    // Student 2 has 0 P of 2 codes and student 1 14 P of 20.
    expect(latex).toContain(
      [String.raw`      2 0 0.00 \\`, String.raw`      20 14 70.00 \\`].join(
        "\n",
      ),
    );
    expect(latex).toContain("% n = 2: all students");
  });

  test("copies only the students chosen under Elever", async () => {
    const writeText = stubClipboard();
    render(<PassiveShareView students={students} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Bara alla fyra lektioner" }),
    );

    fireEvent.click(screen.getByRole("button", COPY));

    await waitFor(() => expect(writeText).toHaveBeenCalled());
    const latex = writeText.mock.calls[0][0] as string;
    expect(latex).toContain("% n = 1: students with AI coding in all four");
    expect(latex).not.toContain("      2 0 0.00");
  });

  test("says so when the clipboard is blocked", async () => {
    vi.stubGlobal("navigator", {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error("blocked")) },
    });
    render(<PassiveShareView students={students} />);

    fireEvent.click(screen.getByRole("button", COPY));

    await waitFor(() =>
      expect(screen.getByText("Kunde inte kopiera")).toBeTruthy(),
    );
  });

  test("offers no scatter plot without students before the interaction", () => {
    render(<PassiveShareView students={[]} />);

    expect(screen.queryByRole("button", COPY)).toBeNull();
    expect(screen.queryByRole("button", COPY_PAIRED)).toBeNull();
    expect(screen.queryByRole("button", COPY_LESSONS)).toBeNull();
  });

  test("copies a LaTeX figure of the chart per lesson", async () => {
    const writeText = stubClipboard();
    render(<PassiveShareView students={students} />);

    fireEvent.click(screen.getByRole("button", COPY_LESSONS));

    await waitFor(() => expect(writeText).toHaveBeenCalled());
    const latex = writeText.mock.calls[0][0] as string;
    // Lesson 1: student 2 has 0 P of 2 codes and student 1 8 P of 10.
    expect(latex).toContain(
      [
        String.raw`      1 0.879 2 0 0.00 \\`,
        String.raw`      1 1.033 10 8 80.00 \\`,
        String.raw`      2 1.879 10 6 60.00 \\`,
      ].join("\n"),
    );
    expect(latex).toContain(
      String.raw`coordinates {(1,40.00) (2,60.00) (3,20.00) (4,20.00)};`,
    );
    expect(latex).toContain(String.raw`{Lesson 2\\$n = 1$}`);
    expect(latex).toContain(String.raw`\label{fig:passive-lessons}`);
    // The page's Wilcoxon test, with student 2 unchanged and left out of it.
    expect(latex).toContain("{$p = .317$}");
    expect(latex.replace(/\s+/g, " ")).toContain(
      "for the 2 students with coded behaviours both before and after.",
    );
  });

  test("copies the chart per lesson as the switches choose", async () => {
    const writeText = stubClipboard();
    render(<PassiveShareView students={students} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Alla koder sammanslagna" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Bara alla fyra lektioner" }),
    );

    fireEvent.click(screen.getByRole("button", COPY_LESSONS));

    await waitFor(() => expect(writeText).toHaveBeenCalled());
    const latex = writeText.mock.calls[0][0] as string;
    expect(latex).toContain(String.raw`{Lesson 1\\$n = 1$}`);
    expect(latex).toContain("% Line: the pooled share in each lesson");
    expect(latex).toContain("% Students: students with AI coding in all four");
    expect(latex).not.toContain("      1 0.879 2 0 0.00");
  });

  test("shows the students without all four lessons, to compare with those with", async () => {
    const writeText = stubClipboard();
    render(<PassiveShareView students={students} />);

    fireEvent.click(
      screen.getByRole("button", { name: "Inte alla fyra lektioner" }),
    );

    expect(screen.getByText(/alltså resten av Alla/)).toBeTruthy();
    // Only student 2, who has no lesson 2 or 4.
    expect(cells("Elever")).toEqual(["1", "0", "1", "0", "1", "1"]);
    expect(cells("Andel passivt")).toEqual([
      "0,0 %",
      "–",
      "0,0 %",
      "–",
      "0,0 %",
      "0,0 %",
    ]);

    fireEvent.click(screen.getByRole("button", COPY_LESSONS));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    const latex = writeText.mock.calls[0][0] as string;
    expect(latex).toContain(
      "% Students: students without AI coding in all four lessons and with P, A or C codes in the lesson.",
    );
    expect(latex).toContain(String.raw`{Lesson 1\\$n = 1$}`);
    expect(latex).toContain(String.raw`      1 0.879 2 0 0.00 \\`);
  });

  test("copies a LaTeX scatter plot joining each student's pre and post", async () => {
    const writeText = stubClipboard();
    render(
      <PassiveShareView
        students={[
          ...students,
          // Only pre, so left out of the plot that joins pre and post.
          student("3", [coded(1, 1, 0), none, none, none]),
        ]}
      />,
    );

    fireEvent.click(screen.getByRole("button", COPY_PAIRED));

    await waitFor(() => expect(writeText).toHaveBeenCalled());
    const latex = writeText.mock.calls[0][0] as string;
    expect(latex).toContain(
      [
        String.raw`    2 0 0.00 2 0 0.00 \\`,
        String.raw`    20 14 70.00 20 6 30.00 \\`,
        String.raw`  }\passiveprepost`,
      ].join("\n"),
    );
    expect(latex).toContain("% n = 2: all students with P, A or C codes both");
  });

  describe("the share of prompts with a P code", () => {
    const promptStudents = [
      // Pre 11 of 22 prompts, post 6 of 22.
      student("1", [
        coded(8, 2, 0, { passivePrompts: 6, prompts: 12 }),
        coded(6, 2, 2, { passivePrompts: 5, prompts: 10 }),
        coded(4, 4, 2, { passivePrompts: 4, prompts: 12 }),
        coded(2, 4, 4, { passivePrompts: 2, prompts: 10 }),
      ]),
      // Only NA in lesson 1, so it counts here but not among the codes.
      student("2", [
        coded(0, 0, 0, { prompts: 4 }),
        none,
        coded(0, 1, 1, { prompts: 2 }),
        none,
      ]),
    ];
    const table = "Andel promptar med P per lektion";

    function showPrompts() {
      render(<PassiveShareView students={promptStudents} />);
      fireEvent.click(
        screen.getByRole("button", { name: "Andel promptar med P" }),
      );
    }

    test("counts every prompt, NA-only and uncoded ones too", () => {
      showPrompts();

      // Pre: 50 % and 0 %; post: 27,3 % and 0 %.
      expect(text(tile("Pre-interaktion"))).toContain("25,0 %");
      expect(text(tile("Pre-interaktion"))).toContain("2 elever · 26 promptar");
      expect(text(tile("Post-interaktion"))).toContain("13,6 %");
      expect(text(tile("Förändring"))).toContain("−11,4 p.e.");
      expect(cells("Andel passivt", table)).toEqual([
        "25,0 %",
        "50,0 %",
        "16,7 %",
        "20,0 %",
        "25,0 %",
        "13,6 %",
      ]);
      expect(cells("Elever", table)).toEqual(["2", "1", "2", "1", "2", "2"]);
      expect(cells("Promptar med P", table)).toEqual([
        "6",
        "5",
        "4",
        "2",
        "11",
        "6",
      ]);
      expect(cells("Alla promptar", table)).toEqual([
        "16",
        "10",
        "14",
        "10",
        "26",
        "24",
      ]);
      expect(screen.getByText(/beror inte på A- och C-koderna/)).toBeTruthy();
      expect(
        screen.getByText(/n är antalet elever med AI-kodning i lektionen/),
      ).toBeTruthy();
      expect(
        screen
          .getByRole("button", { name: "Andel promptar med P" })
          .getAttribute("aria-pressed"),
      ).toBe("true");
    });

    test("pools all prompts and gives the statistics for them", () => {
      showPrompts();
      fireEvent.click(
        screen.getByRole("button", { name: "Alla promptar sammanslagna" }),
      );

      // 11 of 26 and 6 of 24.
      expect(statistics("Andel passivt")).toEqual(["42,3 %", "25,0 %"]);
      expect(statistics("Elever (n)")).toEqual(["2", "2"]);
      expect(
        screen.getByText(/en elevs promptar inte är oberoende/),
      ).toBeTruthy();
      expect(
        screen.getByText(/som har AI-kodning både pre och post/),
      ).toBeTruthy();
      expect(figure("Elever")).toContain("1 ned · 1 lika · 0 upp");
    });

    test("copies LaTeX scatter plots of prompts", async () => {
      const writeText = stubClipboard();
      showPrompts();

      fireEvent.click(screen.getByRole("button", COPY));
      fireEvent.click(screen.getByRole("button", COPY_PAIRED));

      await waitFor(() => expect(writeText).toHaveBeenCalledTimes(2));
      const [pre, paired] = writeText.mock.calls.map(
        (call) => call[0] as string,
      );
      expect(pre).toContain(
        [
          String.raw`      prompts passive share \\`,
          String.raw`      4 0 0.00 \\`,
          String.raw`      22 11 50.00 \\`,
        ].join("\n"),
      );
      expect(paired).toContain(String.raw`    22 11 50.00 22 6 27.27 \\`);
      expect(paired).toContain(
        String.raw`\label{fig:passive-prompts-pre-post}`,
      );
    });

    test("copies the chart per lesson for prompts", async () => {
      const writeText = stubClipboard();
      showPrompts();

      fireEvent.click(screen.getByRole("button", COPY_LESSONS));

      await waitFor(() => expect(writeText).toHaveBeenCalled());
      const latex = writeText.mock.calls[0][0] as string;
      // Lesson 1: student 2's NA-only lesson counts, at 0 of 4 prompts.
      expect(latex).toContain(
        [
          String.raw`      lesson x prompts passive share \\`,
          String.raw`      1 0.879 4 0 0.00 \\`,
          String.raw`      1 1.033 12 6 50.00 \\`,
        ].join("\n"),
      );
      expect(latex).toContain(String.raw`\label{fig:passive-prompts-lessons}`);
    });
  });
});
