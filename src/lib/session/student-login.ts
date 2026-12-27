// The study has ended, so students can no longer start sessions (DL-102). The
// browser tests open it again, so the student flow stays covered.
export function studentLoginOpen(
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  return env.CLARIFAI_STUDENT_LOGIN === "open";
}
