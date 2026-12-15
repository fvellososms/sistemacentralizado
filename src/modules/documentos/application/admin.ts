import { and, asc, desc, eq, gte, lt, sql } from "drizzle-orm";
import { userProfiles } from "@/db/schema";
import { AppError } from "@/shared/errors/AppError";
import { isIsoDate } from "@/shared/dates/iso-date";
import { DEFAULT_MAX_FILE_MB, FILE_TYPES } from "../domain/files";
import { checkAlertDays, checkSettings, likePattern, parseId } from "../domain/input";
import { PORTAL_PROFILES } from "../domain/permissions";
import { addDays } from "../domain/validity";
import { portalTx, record } from "../infrastructure/portal-db";
import { actions, members, projectSettings, settings } from "../infrastructure/schema";
import { requirePortal, unwrap } from "./access";
import { alertDaysOf } from "./documents";

/** Every active account of the system and its profile in the portal (null: no access). */
export async function listMembers() {
  await requirePortal("administrar");
  return portalTx(async (tx) => {
    const rows = await tx
      .select({
        userId: userProfiles.id,
        name: userProfiles.name,
        email: userProfiles.email,
        accessLevel: userProfiles.accessLevel,
        profile: members.profile,
        active: members.active,
      })
      .from(userProfiles)
      .leftJoin(members, eq(members.userId, userProfiles.id))
      .where(eq(userProfiles.active, true))
      .orderBy(asc(userProfiles.name));
    return rows.map(({ accessLevel, active, ...r }) => ({
      ...r,
      profile: accessLevel === "admin" ? "administrador" : active ? r.profile : null,
      systemAdmin: accessLevel === "admin",
    }));
  });
}

/** profile null removes the access. */
export async function setMember(body: { userId?: unknown; profile?: unknown }) {
  const actor = await requirePortal("administrar");
  const userId = parseId(body.userId);
  const profile = body.profile === null ? null : String(body.profile ?? "");
  if (!userId || (profile !== null && !Object.hasOwn(PORTAL_PROFILES, profile)))
    throw AppError.badRequest("Usuário ou perfil inválido.");
  await portalTx(async (tx) => {
    const [user] = await tx.select({ name: userProfiles.name }).from(userProfiles).where(eq(userProfiles.id, userId));
    if (!user) throw AppError.notFound("Usuário não encontrado.");
    const values = { profile: profile ?? "visualizador", active: profile !== null, updatedAt: new Date() };
    await tx.insert(members).values({ userId, ...values }).onConflictDoUpdate({ target: members.userId, set: values });
    await record(tx, actor, "permissao_alterada", "usuario", userId, `${user.name}: ${profile ?? "sem acesso"}`);
  });
}

export async function getSettings(params: URLSearchParams) {
  await requirePortal("administrar");
  const projectId = parseId(params.get("projectId"));
  return portalTx(async (tx) => {
    const [row] = await tx.select().from(settings);
    return {
      enabled: row?.enabled ?? true,
      maxFileMb: row?.maxFileMb ?? DEFAULT_MAX_FILE_MB,
      allowedExtensions: row?.allowedExtensions.split(",") ?? Object.keys(FILE_TYPES),
      availableExtensions: Object.keys(FILE_TYPES),
      alertDays: projectId ? await alertDaysOf(tx, projectId) : null,
    };
  });
}

/** Saves the module settings and, when a project is given, its alert period. */
export async function saveSettings(body: Record<string, unknown>) {
  const actor = await requirePortal("administrar");
  const value = unwrap(checkSettings(body));
  const projectId = parseId(body.projectId);
  const alertDays = projectId ? unwrap(checkAlertDays(body.alertDays)) : null;
  await portalTx(async (tx) => {
    const row = { ...value, allowedExtensions: value.allowedExtensions.join(",") };
    await tx.insert(settings).values({ id: 1, ...row }).onConflictDoUpdate({ target: settings.id, set: row });
    if (projectId && alertDays)
      await tx
        .insert(projectSettings)
        .values({ projectId, alertDays })
        .onConflictDoUpdate({ target: projectSettings.projectId, set: { alertDays } });
    await record(tx, actor, "configuracoes_alteradas", "configuracao", projectId,
      `ativo: ${value.enabled ? "sim" : "não"} · limite: ${value.maxFileMb} MB · tipos: ${row.allowedExtensions}` +
        (alertDays ? ` · alerta: ${alertDays} dias` : ""));
  });
}

export const HISTORY_LIMIT = 500;

/** Audit trail, newest first. `de` and `ate` are São Paulo dates. */
export async function listHistory(params: URLSearchParams) {
  await requirePortal("administrar");
  const user = (params.get("usuario") ?? "").trim().slice(0, 100);
  const from = params.get("de");
  const to = params.get("ate");
  const startOf = (date: string) => new Date(`${date}T00:00:00-03:00`);
  return portalTx((tx) =>
    tx
      .select()
      .from(actions)
      .where(
        and(
          user ? sql`${actions.userName} ilike ${likePattern(user)}` : undefined,
          isIsoDate(from) ? gte(actions.createdAt, startOf(from)) : undefined,
          isIsoDate(to) ? lt(actions.createdAt, startOf(addDays(to, 1))) : undefined
        )
      )
      .orderBy(desc(actions.createdAt), desc(actions.id))
      .limit(HISTORY_LIMIT)
  );
}
