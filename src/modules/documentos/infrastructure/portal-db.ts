import { sql } from "drizzle-orm";
import { db } from "@/db";
import { AppError } from "@/shared/errors/AppError";
import { withDatabase } from "@/shared/errors/with-database";
import { isMissingRelationError } from "@/shared/errors/database-errors";
import { actions } from "./schema";

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function pgCode(error: unknown): string | undefined {
  let current = error as { code?: unknown; cause?: unknown } | undefined;
  for (let depth = 0; depth < 5 && current; depth++) {
    if (typeof current.code === "string") return current.code;
    current = current.cause as typeof current;
  }
  return undefined;
}

/**
 * Every database access of the portal: one transaction with a time limit, so a slow query of this module
 * cannot hold connections that the rest of the system needs.
 */
export async function portalTx<T>(operation: (tx: Tx) => Promise<T>): Promise<T> {
  try {
    return await withDatabase(() =>
      db.transaction(async (tx) => {
        await tx.execute(sql`set local statement_timeout = '8s'`);
        return operation(tx);
      })
    );
  } catch (error) {
    if (isMissingRelationError(error))
      throw AppError.serviceUnavailable("O Portal de Documentos ainda não foi instalado no banco de dados.", "PORTAL_NAO_INSTALADO");
    const code = pgCode(error);
    if (code === "23505") throw new AppError("Já existe um registro com esse nome.", 409, "REPETIDO");
    if (code === "23503") throw new AppError("Há registros vinculados, ou o item escolhido não existe mais.", 409, "VINCULADO");
    if (code === "57014") throw AppError.serviceUnavailable("A consulta do portal demorou demais. Tente novamente.");
    throw error;
  }
}

export interface Actor {
  id: number;
  name: string;
}

/** Written in the same transaction as the change: there is no change without its record. */
export async function record(
  tx: Tx,
  actor: Actor,
  action: string,
  entity: string,
  entityId: number | null,
  details: string
): Promise<void> {
  await tx.insert(actions).values({
    userId: actor.id,
    userName: actor.name,
    action,
    entity,
    entityId: entityId === null ? null : String(entityId),
    details,
  });
}
