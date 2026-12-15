/**
 * Administrative actions recorded in the audit log, with the labels shown on the admin screen.
 */

export const AUDIT_ACTIONS = {
  user_created: "Usuário criado",
  user_updated: "Usuário alterado",
  user_activated: "Usuário reativado",
  user_deactivated: "Usuário desativado",
  user_password_reset: "Senha redefinida pelo administrador",
  user_unlocked: "Usuário desbloqueado",
  password_changed: "Senha alterada pelo próprio usuário",
  login_success: "Login realizado",
  login_locked: "Conta bloqueada por tentativas de login",
  login_legacy_password_refused: "Login recusado: senha antiga fraca",
  company_created: "Empresa cliente cadastrada",
  company_updated: "Empresa cliente alterada",
  project_created: "Obra cadastrada",
  project_updated: "Obra alterada",
  nc_verified: "Eficácia de OM verificada",
  nc_canceled: "OM cancelada",
  nc_deleted: "OM excluída",
  nc_deadline_extended: "Prazo de OM prorrogado",
  task_delegated: "Tarefa delegada",
  task_created: "Tarefa criada",
  task_updated: "Tarefa editada",
  task_deleted: "Tarefa excluída",
  rdo_created: "RDO criado",
  rdo_updated: "RDO editado",
  rdo_deleted: "RDO excluído",
  photo_deleted: "Foto de RDO excluída",
  activity_created: "Atividade ou visita criada",
  activity_updated: "Atividade ou visita editada",
  activity_deleted: "Atividade ou visita excluída",
  eso_imported: "Eventos ESO importados",
  nc_created: "OM registrada",
  nc_updated: "OM atualizada",
  apr_created: "APR criada",
  apr_updated: "APR editada",
  apr_submitted: "APR enviada para aprovação",
  apr_approved: "APR aprovada",
  apr_rejected: "APR reprovada",
  base_updated: "Base de conhecimento da APR alterada",
  inspection_created: "Inspeção registrada",
  checklist_imported: "Modelo de checklist criado ou importado",
  checklist_replaced: "Modelo de checklist substituído (perguntas editadas)",
  checklist_updated: "Modelo de checklist alterado",
  comment_deleted: "Comentário excluído",
  weekly_report_sent: "Relatório semanal da equipe enviado",
  weekly_report_failed: "Relatório semanal da equipe não enviado",
  weekly_report_manual: "Relatório semanal da equipe enviado manualmente",
} as const;

export type AuditAction = keyof typeof AUDIT_ACTIONS;

export const AUDIT_ENTITIES = {
  user: "Usuário",
  company: "Empresa cliente",
  project: "Obra",
  nc: "Oportunidade de melhoria",
  task: "Tarefa",
  rdo: "RDO",
  activity: "Atividade",
  apr: "APR",
  inspection: "Inspeção",
  checklist: "Checklist",
  base: "Base de conhecimento",
  comment: "Comentário",
  report: "Relatório",
} as const;

export type AuditEntity = keyof typeof AUDIT_ENTITIES;

export interface AuditEntry {
  actorId?: number | null;
  actorName?: string | null;
  action: AuditAction;
  entity: AuditEntity;
  entityId?: string | number | null;
  details?: string | null;
  ip?: string | null; // origem do acesso, quando relevante
}

export const auditActionLabel = (action: string) => AUDIT_ACTIONS[action as AuditAction] ?? action;

/** Actions about access to the system, used by the security panel. */
export const ACCESS_ACTIONS: readonly AuditAction[] = ["login_success", "login_locked"];

/** True when the same person already did the same thing to the same record in the last `minutes`. */
export function isRepeatedEntry(
  recent: readonly { actorId: number | null; action: string; entityId: string | null; createdAt: Date }[],
  entry: AuditEntry,
  now: Date,
  minutes: number
): boolean {
  return recent.some(
    (r) =>
      r.actorId === (entry.actorId ?? null) &&
      r.action === entry.action &&
      r.entityId === (entry.entityId == null ? null : String(entry.entityId)) &&
      now.getTime() - r.createdAt.getTime() < minutes * 60_000
  );
}
