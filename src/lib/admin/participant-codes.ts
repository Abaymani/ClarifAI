// Participant codes in the portal's order: by number, so 9 comes before 10.
export function compareParticipantCodes(a: string, b: string): number {
  return a.localeCompare(b, "sv", { numeric: true });
}

export function sortedParticipantCodes(codes: Iterable<string>): string[] {
  return [...codes].sort(compareParticipantCodes);
}
