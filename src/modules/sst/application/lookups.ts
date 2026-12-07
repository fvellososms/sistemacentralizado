import { AppError } from "@/shared/errors/AppError";
import { withDatabase } from "@/shared/errors/with-database";
import * as repo from "../infrastructure/base-repository";

const QUERY_MAX = 100;
const cleanQuery = (q: unknown) => (typeof q === "string" ? q.trim().slice(0, QUERY_MAX) : "");

function requireId(id: unknown, message: string): number {
  const n = Number(id);
  if (!Number.isSafeInteger(n) || n <= 0) throw AppError.badRequest(message);
  return n;
}

/** Autocomplete of registered risks, to add one by hand to an APR. */
export const buscarRiscosPorNome = (q: unknown) => withDatabase(() => repo.buscarRiscos(cleanQuery(q)));

/** Autocomplete of registered control measures. */
export const buscarControlesPorNome = (q: unknown) => withDatabase(() => repo.buscarControles(cleanQuery(q)));

/** One registered risk with its standard controls, or null when it does not exist or was deactivated. */
export const obterRiscoBase = (id: unknown) => withDatabase(() => repo.riscoBasePorId(requireId(id, "Risco inválido.")));

/** The risks a knowledge-base activity brings with it. */
export const listarRiscosDaAtividade = (id: unknown) => withDatabase(() => repo.riscosDaAtividade(requireId(id, "Atividade inválida")));
