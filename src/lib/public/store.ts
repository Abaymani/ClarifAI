// The public start page's snapshot (DL-102): published by a researcher from the
// portal, read by the page. Only aggregate figures are stored; see statistics.ts.
import "server-only";

import { Timestamp } from "firebase-admin/firestore";
import { z } from "zod";

import type { ResearcherId } from "@/lib/admin/auth";
import {
  loadCoderAgreement,
  loadStudentDevelopmentWithSessions,
} from "@/lib/admin/store";
import { loadFramework } from "@/lib/analysis/framework";
import { getDb } from "@/lib/firebase/admin";
import {
  publicStatistics,
  type PublicStatistics,
  type StoredPublicStatistics,
} from "@/lib/public/statistics";

export const PUBLIC_STATISTICS_COLLECTION = "publicStatistics";
export const PUBLIC_STATISTICS_DOC = "latest";

export type PublishedStatistics = StoredPublicStatistics & {
  publishedBy: ResearcherId;
};

// Reads the whole database once, fresh rather than from the portal's ten-minute
// cache, so the snapshot matches the data at the moment it is published.
export async function publishPublicStatistics(
  researcherId: ResearcherId,
): Promise<PublishedStatistics> {
  const [{ students, sessions }, agreement] = await Promise.all([
    loadStudentDevelopmentWithSessions(),
    loadCoderAgreement(),
  ]);
  const statistics = publicStatistics(
    students,
    sessions,
    agreement,
    loadFramework(),
  );
  const publishedAt = Timestamp.now();
  await statisticsDoc().set({
    publishedAt,
    publishedBy: researcherId,
    // JSON text, as for the agreement result: Firestore cannot store the nested
    // arrays of the intervals as they are.
    result: JSON.stringify(statistics),
  });
  return {
    ...statistics,
    publishedAt: publishedAt.toDate().toISOString(),
    publishedBy: researcherId,
  };
}

// Null before the first publish, or for a snapshot in a shape this version
// cannot read; publishing again replaces it.
export async function loadPublishedStatistics(): Promise<PublishedStatistics | null> {
  const data = (await statisticsDoc().get()).data();
  if (
    !data ||
    !(data.publishedAt instanceof Timestamp) ||
    (data.publishedBy !== "R1" && data.publishedBy !== "R2") ||
    typeof data.result !== "string"
  ) {
    return null;
  }
  let result: unknown;
  try {
    result = JSON.parse(data.result);
  } catch {
    return null;
  }
  const parsed = publicStatisticsSchema.safeParse(result);
  if (!parsed.success) return null;
  return {
    ...parsed.data,
    publishedAt: data.publishedAt.toDate().toISOString(),
    publishedBy: data.publishedBy,
  };
}

// For the public page: who published is left out.
export async function loadPublicStatistics(): Promise<StoredPublicStatistics | null> {
  const published = await loadPublishedStatistics();
  if (!published) return null;
  const { overview, passive, agreement, publishedAt } = published;
  return { overview, passive, agreement, publishedAt };
}

function statisticsDoc() {
  return getDb()
    .collection(PUBLIC_STATISTICS_COLLECTION)
    .doc(PUBLIC_STATISTICS_DOC);
}

const share = z.number().nullable();
const interval = z.tuple([z.number(), z.number()]).nullable();
const period = z.object({ share, students: z.number() });
const passive = z.object({
  lessons: z.array(period.extend({ studentShares: z.array(z.number()) })),
  pre: period,
  post: period,
  change: share,
  paired: z.object({
    students: z.number(),
    mean: share,
    sd: share,
    se: share,
    interval,
    t: share,
    df: share,
    p: share,
    dz: share,
    down: z.number(),
    same: z.number(),
    up: z.number(),
    wilcoxon: z
      .object({
        n: z.number(),
        wPlus: z.number(),
        wMinus: z.number(),
        z: z.number(),
        p: z.number(),
        rankBiserial: z.number(),
      })
      .nullable(),
  }),
});
const bySelection = z.object({ all: passive, allFour: passive });
const estimate = z.object({ value: share, interval });
const level = z.enum(["P", "A", "C"]);

const publicStatisticsSchema: z.ZodType<PublicStatistics> = z.object({
  overview: z.object({
    participants: z.number(),
    transcripts: z.number(),
    prompts: z.number(),
    reflectionSessions: z.number(),
    reflectionTasks: z.number(),
  }),
  passive: z.object({ mean: bySelection, pooled: bySelection }),
  agreement: z
    .object({
      calculatedAt: z.string(),
      pairs: z.array(
        z.object({
          pair: z.enum(["R1-R2", "AI-R1", "AI-R2"]),
          transcripts: z.number(),
          prompts: z.number(),
          pooled: estimate,
          levels: z.array(
            z.object({
              level,
              pooled: estimate,
              codes: z.array(
                z.object({
                  code: z.string(),
                  kappa: share,
                  uses: z.number(),
                }),
              ),
            }),
          ),
        }),
      ),
    })
    .nullable(),
});
