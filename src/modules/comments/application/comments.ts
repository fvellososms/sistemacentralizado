import { AppError } from "@/shared/errors/AppError";
import { withDatabase } from "@/shared/errors/with-database";
import { defaultMailer, type Mailer } from "@/shared/email/mailer";
import { recordAudit } from "@/modules/audit/server";
import { notify } from "@/modules/notifications/application/notifications";
import { numeroNc } from "@/modules/quality/domain/nc-notification";
import { defaultNaoConformidadeRepository } from "@/modules/quality/infrastructure/nc-repository";
import { defaultTaskRepository } from "@/modules/workspace/infrastructure/task-repository";
import { normalizeEmail } from "@/modules/users/domain/rules";
import type { SessionUser } from "@/modules/users/application/session";
import { defaultUserRepository, type UserRepository } from "@/modules/users/infrastructure/user-repository";
import {
  buildCommentNotices,
  buildMentionEmail,
  mentionedUserIds,
  normalizeMentions,
  selectRecipients,
  validateComment,
  type CommentEntity,
  type CommentTarget,
} from "../domain/comments";
import { commentRepository, type CommentRepository, type CommentRow } from "../infrastructure/comment-repository";

export interface CommentView {
  id: number;
  autorId: number | null;
  autorNome: string;
  texto: string; // empty when removed
  removido: boolean;
  createdAt: string;
}

const toView = (row: CommentRow): CommentView => ({
  id: row.id,
  autorId: row.autorId,
  autorNome: row.autorNome,
  texto: row.removidoEm ? "" : row.texto,
  removido: row.removidoEm !== null,
  createdAt: row.createdAt.toISOString(),
});

/** The record the comment belongs to: how to name it, where to link it and who follows it. */
async function resolveTarget(entity: CommentEntity, id: number, users: UserRepository): Promise<(CommentTarget & { followers: number[] }) | null> {
  if (entity === "task") {
    const task = await defaultTaskRepository.findById(id);
    if (!task) return null;
    return { entity, label: `a tarefa “${task.title}”`, link: "/espaco-trabalho", followers: task.collaboratorId ? [task.collaboratorId] : [] };
  }
  const om = await defaultNaoConformidadeRepository.findById(id);
  if (!om) return null;
  const responsavel = await users.findByEmail(normalizeEmail(om.responsavelEmail));
  return {
    entity,
    label: `a ${numeroNc(om.id)}`,
    link: "/dashboard/qualidade/nao-conformidades",
    followers: responsavel?.active ? [responsavel.id] : [],
  };
}

export async function listComments(entity: CommentEntity, id: number, repo: CommentRepository = commentRepository): Promise<CommentView[]> {
  return withDatabase(async () => (await repo.listByEntity(entity, id)).map(toView));
}

/**
 * Saves the comment and tells the people involved: those mentioned (in the bell, and by e-mail when the
 * e-mail service is configured) and who follows the record. The notices never block the comment.
 */
export async function addComment(
  entity: CommentEntity,
  id: number,
  text: unknown,
  actor: SessionUser,
  repo: CommentRepository = commentRepository,
  users: UserRepository = defaultUserRepository,
  mailer: Mailer = defaultMailer
): Promise<CommentView> {
  const erro = validateComment(text);
  if (erro) throw new AppError(erro, 422, "COMENTARIO_INVALIDO");
  return withDatabase(async () => {
    const target = await resolveTarget(entity, id, users);
    if (!target) throw AppError.notFound(entity === "task" ? "Tarefa não encontrada." : "OM não encontrada.");

    const team = (await users.list()).filter((u) => u.active);
    const texto = normalizeMentions((text as string).trim(), new Map(team.map((u) => [u.id, u.name])));
    const row = await repo.insert({ entity, entityId: id, authorId: actor.id, authorName: actor.name, text: texto });

    const recipients = selectRecipients({ mentioned: mentionedUserIds(texto), followers: target.followers, authorId: actor.id });
    await notify(buildCommentNotices(recipients, target, actor.name, texto));
    for (const person of team.filter((u) => recipients.mentioned.includes(u.id))) {
      const result = await mailer.send(buildMentionEmail(person.email, person.name, actor.name, target, texto));
      if (!result.sent) break; // e-mail service not configured or down: the bell already has the notice
    }
    return toView(row);
  });
}

/** Only the author or an administrator removes a comment; the audit log keeps who did it. */
export async function deleteComment(id: number, actor: SessionUser, repo: CommentRepository = commentRepository): Promise<void> {
  await withDatabase(async () => {
    const row = await repo.findById(id);
    if (!row || row.removidoEm) throw AppError.notFound("Comentário não encontrado.");
    if (row.autorId !== actor.id && actor.accessLevel !== "admin") throw AppError.forbidden("Só o autor ou um administrador remove o comentário.");
    await repo.markRemoved(id);
    await recordAudit({
      actorId: actor.id,
      actorName: actor.name,
      action: "comment_deleted",
      entity: "comment",
      entityId: id,
      details: `Comentário de ${row.autorNome} em ${row.entidade === "task" ? "tarefa" : "OM"} #${row.entidadeId}`,
    });
  });
}
