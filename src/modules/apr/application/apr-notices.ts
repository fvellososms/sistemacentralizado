import { notify } from "@/modules/notifications/application/notifications";
import { buildAprDecidedNotice, buildAprSubmittedNotices } from "@/modules/notifications/domain/triggers";
import { listManagerIds } from "@/modules/users/application/team";
import { normalizeEmail } from "@/modules/users/domain/rules";
import { defaultUserRepository } from "@/modules/users/infrastructure/user-repository";
import { findAprAuthorEmail } from "../infrastructure/apr-author";

type Person = { id: number; name: string };

/** APR sent for approval: the managers (administrators) are told. Never throws. */
export async function notifyAprSubmitted(apr: { codigo: string; obra: string | null }, by: Person): Promise<void> {
  try {
    await notify(buildAprSubmittedNotices(apr, apr.obra ?? "", by, await listManagerIds()));
  } catch (error) {
    console.warn("Falha ao avisar o envio da APR:", error);
  }
}

/** APR approved or rejected: the author is told (with the reason, when rejected). Never throws. */
export async function notifyAprDecided(
  apr: { codigo: string; autorId: number | null },
  decision: "aprovada" | "reprovada",
  by: Person,
  motivo?: string | null
): Promise<void> {
  try {
    const email = apr.autorId ? await findAprAuthorEmail(apr.autorId) : null;
    const author = email ? await defaultUserRepository.findByEmail(normalizeEmail(email)) : null;
    await notify(buildAprDecidedNotice(apr, decision, by, author?.active ? author.id : null, motivo));
  } catch (error) {
    console.warn("Falha ao avisar a decisão da APR:", error);
  }
}
