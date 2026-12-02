import { AppError } from "@/shared/errors/AppError";
import { withDatabase } from "@/shared/errors/with-database";
import { PURGE_READ_AFTER_DAYS, dedupeDrafts, normalizeDraft, type Notice, type NoticeDraft } from "../domain/notifications";
import { notificationRepository, type NotificationRepository } from "../infrastructure/notification-repository";

export const NOTICES_LIST_LIMIT = 30;

/**
 * Saves the notices. Never throws: a notification is secondary and must not undo or block what caused it
 * (a comment, a finished task). Returns how many were saved.
 */
export async function notify(drafts: readonly NoticeDraft[], repo: NotificationRepository = notificationRepository): Promise<number> {
  let saved = 0;
  for (const draft of dedupeDrafts(drafts).map(normalizeDraft)) {
    try {
      if (draft.chave && draft.unica) await repo.insertOnce({ ...draft, chave: draft.chave });
      else if (draft.chave) await repo.upsertUnread({ ...draft, chave: draft.chave });
      else await repo.insert(draft);
      saved++;
    } catch (error) {
      console.warn("Falha ao salvar notificação:", draft.tipo, error);
    }
  }
  return saved;
}

export async function listMyNotices(userId: number, repo: NotificationRepository = notificationRepository): Promise<{ items: Notice[]; unread: number }> {
  try {
    return await withDatabase(async () => {
      const [items, unread] = await Promise.all([repo.listForUser(userId, NOTICES_LIST_LIMIT), repo.countUnread(userId)]);
      return { items, unread };
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    // E.g. the table does not exist yet: the bell stays empty and the rest of the site keeps working.
    console.warn("Falha ao listar notificações; retornando lista vazia:", error);
    return { items: [], unread: 0 };
  }
}

export async function markMyNoticesRead(userId: number, ids?: number[], repo: NotificationRepository = notificationRepository): Promise<void> {
  await withDatabase(() => repo.markRead(userId, ids));
}

/** Daily clean-up: deletes the notices read more than `PURGE_READ_AFTER_DAYS` days ago. Never throws. */
export async function purgeReadNotices(now = new Date(), repo: NotificationRepository = notificationRepository): Promise<number> {
  try {
    return await repo.deleteReadBefore(new Date(now.getTime() - PURGE_READ_AFTER_DAYS * 86_400_000));
  } catch (error) {
    console.warn("Falha ao limpar notificações antigas:", error);
    return 0;
  }
}
