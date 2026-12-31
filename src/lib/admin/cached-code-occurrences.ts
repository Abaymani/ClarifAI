import "server-only";

import { unstable_cache } from "next/cache";

import { deploymentKey } from "@/lib/admin/cached-research-data";
import { loadCodeOccurrences } from "@/lib/admin/code-occurrences-store";

// Its own tag, so the portal's `Uppdatera` (DL-081) leaves it alone.
export const CODE_OCCURRENCES_TAG = "code-occurrences";

// Kept until a researcher calculates again or a new deployment starts, so visits
// and random examples cost no read of the stored result (DL-107).
export const cachedCodeOccurrences = unstable_cache(
  loadCodeOccurrences,
  ["code-occurrences", deploymentKey()],
  { tags: [CODE_OCCURRENCES_TAG] },
);
