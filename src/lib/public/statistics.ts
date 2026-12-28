// The aggregate figures the public start page shows (DL-102). A researcher
// publishes them from the portal; the page only ever reads the stored snapshot.
// Everything here is a count, a share or a statistic: no participant codes, no
// text, and each lesson's student shares are sorted, so their order says nothing
// about who is who or how one student's shares line up across lessons.
import type {
  CoderPair,
  KappaEstimate,
  StoredCoderAgreement,
} from "@/lib/admin/coder-agreement";
import { promptCodeLevels, type IcapLevel } from "@/lib/admin/icap-counts";
import {
  passiveShare,
  type PassiveAggregation,
  type PassiveStudents,
} from "@/lib/admin/passive-share";
import type { PairedChange } from "@/lib/admin/passive-statistics";
import type { StudentDevelopment } from "@/lib/admin/student-development";
import type { Framework } from "@/lib/analysis/framework";
import { uses } from "@/lib/admin/cohen-kappa";
import { reflectionAssessment } from "@/lib/admin/reflection-assessment";
import type { Session } from "@/lib/session/types";

export const PUBLIC_LEVELS = ["P", "A", "C"] as const satisfies IcapLevel[];
export const PUBLIC_AGGREGATIONS = [
  "mean",
  "pooled",
] as const satisfies PassiveAggregation[];
export const PUBLIC_SELECTIONS = [
  "all",
  "allFour",
] as const satisfies PassiveStudents[];
// The portal's students without all four lessons (DL-105) are not published.
export type PublicPassiveStudents = (typeof PUBLIC_SELECTIONS)[number];

export type PublicOverview = {
  // Students who handed in at least one transcript or reflection.
  participants: number;
  // Handed-in transcripts with at least one student prompt.
  transcripts: number;
  // Student prompts in the transcripts the AI has coded.
  prompts: number;
  // Submitted reflections (lessons 2 and 3 only).
  reflectionSessions: number;
  // Answered reflection questions about a concrete example from the student's
  // transcript, as Studentbedömning counts them; R0 and R01 have none.
  reflectionTasks: number;
};

export type PublicPeriod = { share: number | null; students: number };

export type PublicLesson = PublicPeriod & {
  // Each student's share, ascending.
  studentShares: number[];
};

// The share of prompts with at least one P code (DL-099).
export type PublicPassive = {
  lessons: PublicLesson[];
  pre: PublicPeriod;
  post: PublicPeriod;
  change: number | null;
  paired: PairedChange;
};

export type PublicKappaCode = {
  code: string;
  kappa: number | null;
  uses: number;
};

export type PublicKappaLevel = {
  level: IcapLevel;
  pooled: KappaEstimate;
  codes: PublicKappaCode[];
};

export type PublicKappaPair = {
  pair: CoderPair;
  transcripts: number;
  prompts: number;
  pooled: KappaEstimate;
  levels: PublicKappaLevel[];
};

export type PublicAgreement = {
  calculatedAt: string;
  pairs: PublicKappaPair[];
};

export type PublicStatistics = {
  overview: PublicOverview;
  passive: Record<
    PassiveAggregation,
    Record<PublicPassiveStudents, PublicPassive>
  >;
  // Null when there is no stored κ result in the current shape (DL-098, DL-100).
  agreement: PublicAgreement | null;
};

export type StoredPublicStatistics = PublicStatistics & {
  publishedAt: string;
};

type ReflectionSession = Pick<
  Session,
  "reflectionQuestions" | "reflectionResponses"
>;

export function publicStatistics(
  students: readonly StudentDevelopment[],
  sessions: readonly ReflectionSession[],
  agreement: StoredCoderAgreement | null,
  framework: Pick<Framework, "promptCodes">,
): PublicStatistics {
  return {
    overview: publicOverview(students, sessions),
    passive: Object.fromEntries(
      PUBLIC_AGGREGATIONS.map((aggregation) => [
        aggregation,
        Object.fromEntries(
          PUBLIC_SELECTIONS.map((selection) => [
            selection,
            publicPassive(students, aggregation, selection),
          ]),
        ),
      ]),
    ) as PublicStatistics["passive"],
    agreement: publicAgreement(agreement, framework),
  };
}

export function publicOverview(
  students: readonly StudentDevelopment[],
  sessions: readonly ReflectionSession[],
): PublicOverview {
  let transcripts = 0;
  let prompts = 0;
  let reflectionSessions = 0;
  for (const student of students) {
    for (const lesson of student.lessons.AI) {
      if (lesson.state !== "noTranscript") transcripts += 1;
      if (lesson.state === "coded") prompts += lesson.prompts;
    }
    for (const words of Object.values(student.reflectionWords)) {
      if (words?.state === "submitted") reflectionSessions += 1;
    }
  }
  let reflectionTasks = 0;
  for (const session of sessions) {
    const assessment = reflectionAssessment(session);
    if (assessment.state === "submitted") {
      reflectionTasks += assessment.agreements.length;
    }
  }
  return {
    participants: students.length,
    transcripts,
    prompts,
    reflectionSessions,
    reflectionTasks,
  };
}

function publicPassive(
  students: readonly StudentDevelopment[],
  aggregation: PassiveAggregation,
  selection: PublicPassiveStudents,
): PublicPassive {
  const result = passiveShare(students, "prompts", aggregation, selection);
  return {
    lessons: result.lessons.map((lesson) => ({
      share: lesson.share,
      students: lesson.students,
      studentShares: [...lesson.studentShares].sort((a, b) => a - b),
    })),
    pre: { share: result.pre.share, students: result.pre.students },
    post: { share: result.post.share, students: result.post.students },
    change: result.change,
    paired: result.statistics.change,
  };
}

// All lessons, each pair on the transcripts both of its coders coded, as the κ
// page shows by default.
function publicAgreement(
  agreement: StoredCoderAgreement | null,
  framework: Pick<Framework, "promptCodes">,
): PublicAgreement | null {
  if (agreement?.pooledKappa !== "deVries2008") return null;
  const variant = agreement.variants.find(
    (candidate) => candidate.lesson === null && candidate.base === "pair",
  );
  if (!variant) return null;
  const levelOf = promptCodeLevels(framework);
  const pairs: PublicKappaPair[] = [];
  for (const pair of variant.pairs) {
    const within = pair.kappaWithinLevels;
    // DL-095 stores a summary for every minimum number of uses; the first is
    // over every used code, which is what the κ page shows (DL-100).
    const pooled = pair.kappa?.[0]?.pooled;
    if (!within || !pooled) return null;
    pairs.push({
      pair: pair.pair,
      transcripts: pair.transcripts,
      prompts: pair.prompts,
      pooled,
      levels: PUBLIC_LEVELS.map((level) => ({
        level,
        pooled: within.find((entry) => entry.level === level)?.kappa[0]
          ?.pooled ?? { value: null, interval: null },
        codes: framework.promptCodes
          .filter((entry) => levelOf.get(entry.code) === level)
          .map(({ code }) => {
            const result = pair.perCode.find(
              (candidate) => candidate.category === code,
            );
            return {
              code,
              kappa: result?.kappa ?? null,
              uses: result ? uses(result) : 0,
            };
          }),
      })),
    });
  }
  return { calculatedAt: agreement.calculatedAt, pairs };
}
