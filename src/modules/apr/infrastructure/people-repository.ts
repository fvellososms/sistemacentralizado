import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { obras, usuarios } from "@/db/schema";

/** Access to the APR's own tables of people (`usuarios`) and sites (`obras`), used by the APR session. */
export const aprPeopleRepository = {
  async findUsuarioByEmail(email: string) {
    const [u] = await db.select().from(usuarios).where(eq(usuarios.email, email)).limit(1);
    return u ?? null;
  },

  async insertUsuario(values: typeof usuarios.$inferInsert) {
    const [u] = await db.insert(usuarios).values(values).onConflictDoNothing().returning();
    return u ?? null;
  },

  async findObraById(id: number) {
    const [o] = await db.select().from(obras).where(eq(obras.id, id)).limit(1);
    return o ?? null;
  },

  async findFirstActiveObra() {
    const [o] = await db.select().from(obras).where(eq(obras.ativo, true)).orderBy(asc(obras.id)).limit(1);
    return o ?? null;
  },

  async insertObra(values: typeof obras.$inferInsert) {
    const [o] = await db.insert(obras).values(values).onConflictDoNothing().returning();
    return o ?? null;
  },

  async findObraByCodigo(codigo: string) {
    const [o] = await db.select({ id: obras.id }).from(obras).where(eq(obras.codigo, codigo)).limit(1);
    return o ?? null;
  },
};
