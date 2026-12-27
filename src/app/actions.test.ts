import { afterEach, describe, expect, test, vi } from "vitest";

const { startSession, cookies, redirect } = vi.hoisted(() => ({
  startSession: vi.fn(),
  cookies: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("@/lib/session/store", () => ({ startSession }));
vi.mock("next/headers", () => ({ cookies }));
vi.mock("next/navigation", () => ({ redirect }));

import { startSessionAction } from "@/app/actions";
import { sv } from "@/lib/sv";

function form(): FormData {
  const data = new FormData();
  data.set("code", "12");
  data.set("pin", "1234");
  data.set("lesson", "2");
  return data;
}

describe("startSessionAction", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    startSession.mockReset();
  });

  test("refuses to start a session once the study has ended", async () => {
    vi.stubEnv("CLARIFAI_STUDENT_LOGIN", "");

    expect(
      await startSessionAction({ error: null, field: null }, form()),
    ).toEqual({ error: sv.login.closed, field: null });
    expect(startSession).not.toHaveBeenCalled();
  });

  test("checks the code and PIN while sign-in is open", async () => {
    vi.stubEnv("CLARIFAI_STUDENT_LOGIN", "open");
    startSession.mockResolvedValue({ ok: false, reason: "UNKNOWN_CODE" });

    expect(
      await startSessionAction({ error: null, field: null }, form()),
    ).toEqual({ error: sv.errors.codeUnknown, field: "code" });
    expect(startSession).toHaveBeenCalledOnce();
  });
});
