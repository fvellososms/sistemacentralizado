import { and, eq } from "drizzle-orm";
import { userProfiles } from "@/db/schema";
import { requireSession, type SessionUser } from "@/shared/security/current-session";
import { AppError } from "@/shared/errors/AppError";
import { canPortal, resolvePortalProfile, type PortalAction, type PortalProfile } from "../domain/permissions";
import { portalTx } from "../infrastructure/portal-db";
import { members, settings } from "../infrastructure/schema";

export interface PortalUser extends SessionUser {
  profile: PortalProfile;
}

/**
 * Entry door of every portal use case. The profile is read from the database on each request, so removing
 * someone takes effect at once. While the module is switched off only its administrators get in, to switch it back on.
 */
export async function requirePortal(action: PortalAction): Promise<PortalUser> {
  const session = await requireSession();
  if (process.env.PORTAL_DOCUMENTOS_DESATIVADO === "1")
    throw AppError.serviceUnavailable("O Portal de Documentos está em manutenção.", "PORTAL_DESATIVADO");

  const { membership, enabled } = await portalTx(async (tx) => {
    const [membership] = await tx
      .select({ profile: members.profile, active: members.active })
      .from(members)
      .innerJoin(userProfiles, and(eq(userProfiles.id, members.userId), eq(userProfiles.active, true)))
      .where(eq(members.userId, session.id));
    const [row] = await tx.select({ enabled: settings.enabled }).from(settings);
    return { membership: membership ?? null, enabled: row?.enabled ?? true };
  });

  const profile = resolvePortalProfile(session.accessLevel === "admin", membership);
  if (!profile) throw AppError.forbidden("Você não tem acesso ao Portal de Documentos.");
  if (!canPortal(profile, action)) throw AppError.forbidden("Seu perfil no portal não permite esta operação.");
  if (!enabled && profile !== "administrador")
    throw AppError.serviceUnavailable("O Portal de Documentos está em manutenção.", "PORTAL_DESATIVADO");
  return { ...session, profile };
}

export function unwrap<T>(checked: { ok: true; value: T } | { ok: false; error: string }): T {
  if (!checked.ok) throw new AppError(checked.error, 422, "DADOS_INVALIDOS");
  return checked.value;
}
