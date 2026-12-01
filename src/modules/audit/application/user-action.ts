import { getSessionUser } from "@/modules/users/application/session";
import { isRepeatedEntry, type AuditEntry } from "../domain/actions";
import { defaultAuditRepository } from "../infrastructure/audit-repository";
import { recordAudit } from "./audit";

/**
 * Records something the logged user did. Never throws: an audit failure must not turn a
 * saved change into an error. `collapseMinutes` keeps repeated saves as a single entry.
 */
export async function recordUserAction(
  entry: Omit<AuditEntry, "actorId" | "actorName">,
  options: { collapseMinutes?: number } = {}
): Promise<void> {
  try {
    const user = await getSessionUser();
    const full: AuditEntry = { ...entry, actorId: user?.id ?? null, actorName: user?.name ?? null };
    if (options.collapseMinutes && isRepeatedEntry(await defaultAuditRepository.list(50), full, new Date(), options.collapseMinutes)) return;
    await recordAudit(full);
  } catch (error) {
    console.error("Falha ao registrar auditoria:", entry.action, error);
  }
}
