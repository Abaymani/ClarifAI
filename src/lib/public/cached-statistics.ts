import "server-only";

import { unstable_cache } from "next/cache";

import { deploymentKey } from "@/lib/admin/cached-research-data";
import { loadPublicStatistics } from "@/lib/public/store";

// Its own tag, so the portal's `Uppdatera` (DL-081) never touches it.
export const PUBLIC_STATISTICS_TAG = "public-statistics";

// Kept until a researcher publishes again or a new deployment starts, so a visit
// costs no database read and no visitor can make the figures change (DL-102).
export const cachedPublicStatistics = unstable_cache(
  loadPublicStatistics,
  ["public-statistics", deploymentKey()],
  { tags: [PUBLIC_STATISTICS_TAG] },
);
