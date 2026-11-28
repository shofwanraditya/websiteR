"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { loginSchema } from "@/lib/validation/auth";
import { getCurrentSession, homePathFor } from "@/server/auth/guards";
import { attemptLogin } from "@/server/auth/login.service";
import {
  SESSION_COOKIE_NAME,
  createSession,
  invalidateSession,
  sessionCookieOptions,
} from "@/server/auth/session";
import { assertSameOriginAction, getRequestMeta, OriginError } from "@/server/http/request";

export type LoginState = { error: string | null; identifier: string };

const GENERIC_ERROR = "NIM/email atau kata sandi salah.";

export async function loginAction(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const rawIdentifier = String(formData.get("identifier") ?? "");
  try {
    await assertSameOriginAction();
  } catch (err) {
    if (err instanceof OriginError) {
      return { error: "Permintaan ditolak. Muat ulang halaman lalu coba lagi.", identifier: rawIdentifier };
    }
    throw err;
  }

  const parsed = loginSchema.safeParse({
    identifier: formData.get("identifier"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: "Isi NIM/email dan kata sandi.", identifier: rawIdentifier };
  }

  const meta = await getRequestMeta();
  const result = await attemptLogin(parsed.data.identifier, parsed.data.password, meta.ip);
  if (!result.ok) {
    return {
      error:
        result.reason === "RATE_LIMITED"
          ? "Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit."
          : GENERIC_ERROR,
      identifier: parsed.data.identifier,
    };
  }

  const { token, expiresAt } = await createSession(result.user.id, meta);
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, sessionCookieOptions(expiresAt));

  redirect(homePathFor(result.user.role));
}

export async function logoutAction(): Promise<void> {
  await assertSameOriginAction();
  const session = await getCurrentSession();
  if (session) await invalidateSession(session.sessionId);
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
  redirect("/login");
}
