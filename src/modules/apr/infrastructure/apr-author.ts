import { eq } from "drizzle-orm";
import { db } from "@/db";
import { usuarios } from "@/db/schema";

/** E-mail of the APR author: the APR keeps the id of the old `usuarios` table, the e-mail links it to the login account. */
export async function findAprAuthorEmail(usuarioId: number): Promise<string | null> {
  const [row] = await db.select({ email: usuarios.email }).from(usuarios).where(eq(usuarios.id, usuarioId)).limit(1);
  return row?.email ?? null;
}
