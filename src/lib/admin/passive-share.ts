// The group's share of passive codes in the AI coding, per lesson and pre and post
// interaction (DL-080). P codes ÷ (P + A + C) codes, so a prompt coded P
// and C counts as one P and one C, and NA codes are left out, as in DL-074.
// Or the share of prompts with at least one P code out of every student prompt,
// which does not depend on how reliably A and C are coded (DL-099).
import {
  pairedChange,
  shareStatistics,
  type PairedChange,
  type ShareStatistics,
  type StudentCounts,
  type StudentPair,
} from "@/lib/admin/passive-statistics";
import { sortedParticipantCodes } from "@/lib/admin/participant-codes";
import {
  totalCodes,
  type StudentDevelopment,
} from "@/lib/admin/student-development";

export type PassiveMeasure = "codes" | "prompts";
// Mean: each student's share first, then their average, so every student weighs
// the same. Pooled: the whole group's P codes over all its codes, or its prompts
// with a P code over all its prompts, so students who prompt more weigh more.
export type PassiveAggregation = "mean" | "pooled";
// All students with AI coding in the period; only those with AI coding in all
// four lessons, so that every figure rests on the same students; or only those
// without, the rest of all, so the two groups can be compared (DL-105).
export type PassiveStudents = "all" | "allFour" | "notAllFour";

export type PassiveFigure = {
  // Null when no student has a share in the period.
  share: number | null;
  students: number;
  // The share's parts summed over the students: P codes of P + A + C codes, or
  // prompts with a P code of all prompts.
  passive: number;
  total: number;
  // Prompts with at least one P, A or C code; one prompt can carry several codes.
  codedPrompts: number;
  // Each included student's own share, for the dots in the chart.
  studentShares: number[];
  // Each included student's counts, without participant codes, for the LaTeX
  // scatter plot (DL-092).
  studentCounts: StudentCounts[];
  // Who the figure rests on, for the portal's tooltips only (DL-104); the public
  // snapshot and the LaTeX copies leave them out.
  participantCodes: string[];
};

export type PassiveShare = {
  lessons: PassiveFigure[];
  // Pre-interaction: lessons 1 and 2.
  pre: PassiveFigure;
  // Post-interaction: lessons 3 and 4.
  post: PassiveFigure;
  // Post minus pre; null when either is missing.
  change: number | null;
  // Each student with a share both pre and post, without participant codes, for
  // the LaTeX scatter plot of pre and post (DL-093).
  pairedCounts: StudentPair[];
  // For reporting the pre and post figures (DL-091).
  statistics: {
    pre: ShareStatistics;
    post: ShareStatistics;
    // Each student against themself, so only students with a share in both.
    change: PairedChange;
  };
  // Who the paired tests rest on, for the portal's tooltips only (DL-104): every
  // student with a share both pre and post, those whose share changed, whom the
  // Wilcoxon test counts, and those whose share went down, stayed or went up.
  participants: {
    paired: string[];
    changed: string[];
    down: string[];
    same: string[];
    up: string[];
  };
};

export const PRE_LESSONS = [1, 2] as const;
export const POST_LESSONS = [3, 4] as const;

export function passiveShare(
  students: readonly StudentDevelopment[],
  measure: PassiveMeasure,
  aggregation: PassiveAggregation,
  selection: PassiveStudents,
): PassiveShare {
  const allFour = (student: StudentDevelopment) =>
    student.lessons.AI.every((lesson) => lesson.state === "coded");
  const included =
    selection === "all"
      ? students
      : students.filter(
          (student) => allFour(student) === (selection === "allFour"),
        );
  const period = (lessons: readonly number[]) =>
    periodCounts(included, lessons, measure);

  const preStudents = period(PRE_LESSONS);
  const postStudents = period(POST_LESSONS);
  const pre = figure(preStudents, aggregation);
  const post = figure(postStudents, aggregation);
  const postByStudent = new Map(
    postStudents.map((student) => [student.participantCode, student]),
  );
  const pairs = preStudents.flatMap((student) => {
    const after = postByStudent.get(student.participantCode);
    return after ? [{ pre: student, post: after }] : [];
  });
  return {
    lessons: [1, 2, 3, 4].map((lesson) =>
      figure(period([lesson]), aggregation),
    ),
    pre,
    post,
    change:
      pre.share === null || post.share === null ? null : post.share - pre.share,
    pairedCounts: pairs.map(({ pre, post }) => ({
      pre: { passive: pre.passive, total: pre.total },
      post: { passive: post.passive, total: post.total },
    })),
    statistics: {
      pre: shareStatistics(preStudents, aggregation),
      post: shareStatistics(postStudents, aggregation),
      change: pairedChange(pairs),
    },
    participants: participantsByChange(pairs),
  };
}

function participantsByChange(
  pairs: readonly { pre: PeriodCounts; post: PeriodCounts }[],
): PassiveShare["participants"] {
  // Compared as fractions, like pairedChange, so equal shares never differ.
  const direction = ({ pre, post }: (typeof pairs)[number]) =>
    Math.sign(post.passive * pre.total - pre.passive * post.total);
  const codes = (sign: number | null) =>
    sortedParticipantCodes(
      pairs
        .filter((pair) =>
          sign === null ? direction(pair) !== 0 : direction(pair) === sign,
        )
        .map(({ pre }) => pre.participantCode),
    );
  return {
    paired: sortedParticipantCodes(pairs.map(({ pre }) => pre.participantCode)),
    changed: codes(null),
    down: codes(-1),
    same: codes(0),
    up: codes(1),
  };
}

type PeriodCounts = StudentCounts & {
  participantCode: string;
  codedPrompts: number;
};

// Each student's counts from every lesson of the period, pooled before their share
// is taken; a student with coding in only one of the lessons still counts.
// Students with nothing to take a share of are left out: for codes, those with no
// P, A or C code in the period; for prompts, those without AI coding in it.
function periodCounts(
  students: readonly StudentDevelopment[],
  lessons: readonly number[],
  measure: PassiveMeasure,
): PeriodCounts[] {
  return students.flatMap((student) => {
    let passive = 0;
    let total = 0;
    let codedPrompts = 0;
    for (const lesson of lessons) {
      const coded = student.lessons.AI[lesson - 1];
      if (coded?.state !== "coded") continue;
      if (measure === "codes") {
        passive += coded.counts.P;
        total += totalCodes(coded.counts);
      } else {
        passive += coded.passivePrompts;
        total += coded.prompts;
      }
      codedPrompts += coded.codedPrompts;
    }
    return total === 0
      ? []
      : [
          {
            participantCode: student.participantCode,
            passive,
            total,
            codedPrompts,
          },
        ];
  });
}

function figure(
  perStudent: readonly PeriodCounts[],
  aggregation: PassiveAggregation,
): PassiveFigure {
  const passive = sum(perStudent.map((student) => student.passive));
  const total = sum(perStudent.map((student) => student.total));
  const studentShares = perStudent.map(
    (student) => student.passive / student.total,
  );
  let share: number | null = null;
  if (perStudent.length > 0) {
    share =
      aggregation === "mean"
        ? sum(studentShares) / studentShares.length
        : passive / total;
  }
  return {
    share,
    students: perStudent.length,
    passive,
    total,
    codedPrompts: sum(perStudent.map((student) => student.codedPrompts)),
    studentShares,
    studentCounts: perStudent.map(({ passive, total }) => ({ passive, total })),
    participantCodes: sortedParticipantCodes(
      perStudent.map((student) => student.participantCode),
    ),
  };
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
