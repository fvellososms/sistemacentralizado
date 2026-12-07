import { AppError } from "@/shared/errors/AppError";
import { getProjects } from "@/modules/projects/server";
import { garantirObra } from "./apr-session";

/**
 * The site (obra) the APR screens work on. It follows the header selector ({ projectId }, creating the APR's row for
 * that project the first time) or, for { obraId }, picks a row of the APR table directly.
 */
export async function resolverObraDaSessao(body: { obraId?: unknown; projectId?: unknown }): Promise<number> {
  let obraId = Number(body.obraId);
  if (body.projectId !== undefined) {
    const projeto = (await getProjects()).find((p) => p.id === Number(body.projectId));
    if (!projeto) throw AppError.notFound("Obra não encontrada.");
    obraId = await garantirObra({ codigo: projeto.code, nome: projeto.name, endereco: projeto.address });
  }
  if (!Number.isSafeInteger(obraId) || obraId <= 0) throw AppError.badRequest("Obra inválida.");
  return obraId;
}
