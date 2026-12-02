import { and, desc, eq, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { notificacoes } from "@/db/schema";
import type { Notice, NoticeDraft } from "../domain/notifications";

export interface NotificationRepository {
  insert(draft: NoticeDraft): Promise<void>;
  /** Updates the unread notice of the same person and key (and makes it the newest); inserts when there is none. */
  upsertUnread(draft: NoticeDraft & { chave: string }): Promise<void>;
  /** Inserts unless the person already has a notice with this key, read or not. */
  insertOnce(draft: NoticeDraft & { chave: string }): Promise<void>;
  /** Deletes the notices read before `cutoff`; unread ones are never deleted. Returns how many. */
  deleteReadBefore(cutoff: Date): Promise<number>;
  listForUser(userId: number, limit: number): Promise<Notice[]>;
  countUnread(userId: number): Promise<number>;
  /** Marks the given notices (or all, when `ids` is omitted) of that person as read. */
  markRead(userId: number, ids?: number[]): Promise<void>;
}

const toValues = (d: NoticeDraft) => ({ usuarioId: d.usuarioId, tipo: d.tipo, titulo: d.titulo, texto: d.texto, link: d.link, chave: d.chave ?? null });

export const notificationRepository: NotificationRepository = {
  async insert(draft) {
    await db.insert(notificacoes).values(toValues(draft));
  },

  async upsertUnread(draft) {
    const updated = await db
      .update(notificacoes)
      .set({ titulo: draft.titulo, texto: draft.texto, link: draft.link, tipo: draft.tipo, createdAt: new Date() })
      .where(and(eq(notificacoes.usuarioId, draft.usuarioId), eq(notificacoes.chave, draft.chave), isNull(notificacoes.lidaEm)))
      .returning({ id: notificacoes.id });
    if (!updated.length) await db.insert(notificacoes).values(toValues(draft));
  },

  async insertOnce(draft) {
    const [existing] = await db
      .select({ id: notificacoes.id })
      .from(notificacoes)
      .where(and(eq(notificacoes.usuarioId, draft.usuarioId), eq(notificacoes.chave, draft.chave)))
      .limit(1);
    if (!existing) await db.insert(notificacoes).values(toValues(draft));
  },

  async deleteReadBefore(cutoff) {
    const rows = await db
      .delete(notificacoes)
      .where(and(isNotNull(notificacoes.lidaEm), lt(notificacoes.lidaEm, cutoff)))
      .returning({ id: notificacoes.id });
    return rows.length;
  },

  async listForUser(userId, limit) {
    const rows = await db
      .select()
      .from(notificacoes)
      .where(eq(notificacoes.usuarioId, userId))
      .orderBy(desc(notificacoes.createdAt), desc(notificacoes.id))
      .limit(limit);
    return rows.map((r) => ({ id: r.id, tipo: r.tipo, titulo: r.titulo, texto: r.texto, link: r.link, lida: r.lidaEm !== null, createdAt: r.createdAt.toISOString() }));
  },

  async countUnread(userId) {
    const [row] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(notificacoes)
      .where(and(eq(notificacoes.usuarioId, userId), isNull(notificacoes.lidaEm)));
    return row?.total ?? 0;
  },

  async markRead(userId, ids) {
    if (ids && !ids.length) return;
    await db
      .update(notificacoes)
      .set({ lidaEm: new Date() })
      .where(and(eq(notificacoes.usuarioId, userId), isNull(notificacoes.lidaEm), ids ? inArray(notificacoes.id, ids) : undefined));
  },
};
