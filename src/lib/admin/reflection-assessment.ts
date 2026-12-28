import type { AdminReflectionAssessment } from "@/lib/admin/types";
import type { Session } from "@/lib/session/types";

// The student's Ja, Delvis or Nej for each reflection moment about a concrete
// example from their transcript; R0 and R01 have none. Shared by Studentbedömning
// and the public start page's count (DL-102), so the two always agree.
export function reflectionAssessment(
  session: Pick<Session, "reflectionQuestions" | "reflectionResponses">,
): AdminReflectionAssessment {
  const items =
    session.reflectionQuestions?.items.filter((item) => item.basedOn) ?? [];
  if (items.length === 0) return { state: "unavailable" };
  if (!session.reflectionResponses) return { state: "not_submitted" };

  const responseByItem = new Map(
    session.reflectionResponses.items.map((response) => [
      response.itemId,
      response,
    ]),
  );
  return {
    state: "submitted",
    agreements: items.map(
      (item) => responseByItem.get(item.id)?.agreement ?? null,
    ),
  };
}
