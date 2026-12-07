import { cookies } from "next/headers";
import { AppError } from "@/shared/errors/AppError";
import { SESSION_COOKIE, getSessionSecret, verifySession } from "./session-token";

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  accessLevel: "admin" | "usuario";
  mustChangePassword: boolean;
}

/**
 * Session from the signed cookie, without touching the database. Lives in shared because several modules
 * (audit, users, workspace...) need to know who is acting, and none of them should depend on another for it.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const claims = await verifySession(store.get(SESSION_COOKIE)?.value, await getSessionSecret());
  if (!claims) return null;
  return {
    id: claims.uid,
    name: claims.name,
    email: claims.email,
    accessLevel: claims.lvl,
    mustChangePassword: Boolean(claims.mcp),
  };
}

export async function requireSession(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw AppError.unauthorized("Sessão expirada. Entre novamente.");
  return user;
}
