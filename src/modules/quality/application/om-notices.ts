import { notify } from "@/modules/notifications/application/notifications";
import { buildOmEventNotice, type OmEvent } from "@/modules/notifications/domain/triggers";
import { findActiveUserIdByName } from "@/modules/users/application/team";
import { numeroNc } from "../domain/nc-notification";

/**
 * Tells whoever registered the OM that it was closed, reopened or had its deadline extended.
 * The registrant is found by name (the OM stores the name). Never throws: the notice must not undo the step.
 */
export async function notifyOmEvent(
  om: { id: number; titulo: string; criadoPor: string | null },
  event: OmEvent,
  actor: { id: number; name: string },
  detail?: string
): Promise<void> {
  try {
    const registeredBy = await findActiveUserIdByName(om.criadoPor);
    await notify(buildOmEventNotice({ numero: numeroNc(om.id), titulo: om.titulo }, event, actor, registeredBy, detail));
  } catch (error) {
    console.warn("Falha ao avisar a atualização da OM:", error);
  }
}
