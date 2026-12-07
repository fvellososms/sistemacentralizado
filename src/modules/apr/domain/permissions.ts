/**
 * Who may do what with an APR. Pure rules: the use cases ask these questions, the routes never decide.
 */

import type { AprStatus, Perfil } from "./types.ts";

export interface AprActor {
  id: number;
  perfil: Perfil;
}

/** Waiting for approval or already approved: the content can no longer be edited (an approved APR is immutable). */
export const isAprLocked = (status: AprStatus): boolean => status === "aprovada" || status === "aguardando_aprovacao";

/** Only the author (or the SST administrator) edits and submits an APR; one with no recorded author is open to all. */
export function canManageApr(autorId: number | null, actor: AprActor): boolean {
  return !autorId || autorId === actor.id || actor.perfil === "admin_sst";
}

/** Approving or rejecting is up to the "aprovador" profile. */
export const canDecideApr = (actor: AprActor): boolean => actor.perfil === "aprovador";

/** The knowledge base (activities, risks, control measures) is maintained by the SST administrator. */
export const canEditKnowledgeBase = (actor: AprActor): boolean => actor.perfil === "admin_sst";
