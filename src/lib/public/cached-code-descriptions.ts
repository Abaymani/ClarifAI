import "server-only";

import { unstable_cache } from "next/cache";

import { deploymentKey } from "@/lib/admin/cached-research-data";
import { loadCodeDescriptions } from "@/lib/public/code-descriptions-store";

export const CODE_DESCRIPTIONS_TAG = "public-code-descriptions";

// Kept until a researcher saves descriptions or a new deployment starts, so a
// visit to /framework costs no database read (DL-108).
export const cachedCodeDescriptions = unstable_cache(
  async () => (await loadCodeDescriptions()).descriptions,
  ["public-code-descriptions", deploymentKey()],
  { tags: [CODE_DESCRIPTIONS_TAG] },
);
