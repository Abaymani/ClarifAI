"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  CredentialError,
  normaliseParticipantCode,
  normalisePin,
  parseLesson,
  type CredentialProblem,
  type Lesson,
} from "@/lib/session/credentials";
import {
  createSessionToken,
  hashSessionToken,
  SESSION_COOKIE,
  SESSION_COOKIE_MAX_AGE_SECONDS,
} from "@/lib/session/session-token";
import { startSession } from "@/lib/session/store";
import { studentLoginOpen } from "@/lib/session/student-login";
import { sv } from "@/lib/sv";

export type LoginField = "code" | "pin" | "lesson";
// `field` says which input the message belongs to, so the form can mark it.
export type LoginState = { error: string | null; field: LoginField | null };

export async function startSessionAction(
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> {
  // The form is disabled too, but a request can still be sent without it.
  if (!studentLoginOpen()) return { error: sv.login.closed, field: null };

  let credentials: { code: string; pin: string; lesson: Lesson };
  try {
    credentials = {
      code: normaliseParticipantCode(String(formData.get("code") ?? "")),
      pin: normalisePin(String(formData.get("pin") ?? "")),
      lesson: parseLesson(formData.get("lesson") as string | null),
    };
  } catch (error) {
    if (error instanceof CredentialError) return problemState(error.problem);
    throw error;
  }

  const token = createSessionToken();
  let result;
  try {
    result = await startSession(credentials, hashSessionToken(token));
  } catch (error) {
    // Never log the code, the PIN or anything else the student typed.
    console.error("S0-DB", error instanceof Error ? error.name : "unknown");
    return { error: sv.errors.unexpected("S0-DB"), field: null };
  }

  if (!result.ok) {
    switch (result.reason) {
      case "UNKNOWN_CODE":
        return { error: sv.errors.codeUnknown, field: "code" };
      case "WRONG_PIN":
        return { error: sv.errors.pinWrong(result.attemptsLeft), field: "pin" };
      case "LOCKED":
        return { error: sv.errors.locked(result.minutesLeft), field: "pin" };
      case "ALREADY_COMPLETED":
        return {
          error: sv.errors.lessonCompleted(credentials.lesson),
          field: "lesson",
        };
    }
  }

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_COOKIE_MAX_AGE_SECONDS,
  });
  redirect("/session");
}

export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  redirect("/login");
}

function problemState(problem: CredentialProblem): LoginState {
  switch (problem) {
    case "CODE_MISSING":
      return { error: sv.errors.codeMissing, field: "code" };
    case "CODE_FORMAT":
      return { error: sv.errors.codeFormat, field: "code" };
    case "PIN_MISSING":
      return { error: sv.errors.pinMissing, field: "pin" };
    case "PIN_FORMAT":
      return { error: sv.errors.pinFormat, field: "pin" };
    case "LESSON_MISSING":
      return { error: sv.errors.lessonMissing, field: "lesson" };
  }
}
