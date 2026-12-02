import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { comentarios } from "@/db/schema";
import type { CommentEntity } from "../domain/comments";

export type CommentRow = typeof comentarios.$inferSelect;

export interface CommentRepository {
  listByEntity(entity: CommentEntity, entityId: number): Promise<CommentRow[]>;
  findById(id: number): Promise<CommentRow | null>;
  insert(values: { entity: CommentEntity; entityId: number; authorId: number; authorName: string; text: string }): Promise<CommentRow>;
  /** Logical removal: the row stays so the conversation keeps its order. False when it was already removed. */
  markRemoved(id: number): Promise<boolean>;
}

export const commentRepository: CommentRepository = {
  async listByEntity(entity, entityId) {
    try {
      return await db
        .select()
        .from(comentarios)
        .where(and(eq(comentarios.entidade, entity), eq(comentarios.entidadeId, entityId)))
        .orderBy(asc(comentarios.createdAt), asc(comentarios.id))
        .limit(500);
    } catch (error) {
      console.warn("Falha ao listar comentários; retornando lista vazia:", error);
      return [];
    }
  },

  async findById(id) {
    const [row] = await db.select().from(comentarios).where(eq(comentarios.id, id)).limit(1);
    return row ?? null;
  },

  async insert({ entity, entityId, authorId, authorName, text }) {
    const [row] = await db
      .insert(comentarios)
      .values({ entidade: entity, entidadeId: entityId, autorId: authorId, autorNome: authorName, texto: text })
      .returning();
    return row;
  },

  async markRemoved(id) {
    const rows = await db
      .update(comentarios)
      .set({ removidoEm: new Date() })
      .where(and(eq(comentarios.id, id), isNull(comentarios.removidoEm)))
      .returning({ id: comentarios.id });
    return rows.length > 0;
  },
};
