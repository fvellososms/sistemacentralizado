import { buildAprDecidedNotice, buildAprSubmittedNotices, notify } from "@/modules/notifications/server";
import { findActiveUserByEmail, listManagerIds } from "@/modules/users/server";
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
    const author = email ? await findActiveUserByEmail(email) : null;
    await notify(buildAprDecidedNotice(apr, decision, by, author?.id ?? null, motivo));
  } catch (error) {
    console.warn("Falha ao avisar a decisão da APR:", error);
  }
}
