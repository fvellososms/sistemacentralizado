import { and, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { apr, aprAtividade, aprRisco, obras } from "@/db/schema";

export interface RiskDistributionFilters {
  obraId?: number;
  codigo?: string;
  nome?: string;
}

/** Probability and severity of every risk saved in the APRs of the given site (all sites without filters). */
export async function findRiskRows(filters?: RiskDistributionFilters) {
  const conditions = [];

  if (filters?.obraId) {
    conditions.push(eq(apr.obraId, filters.obraId));
  }

  if (filters?.codigo || filters?.nome) {
    const obraConds = [];
    if (filters.codigo) obraConds.push(eq(obras.codigo, filters.codigo));
    if (filters.nome) obraConds.push(eq(obras.nome, filters.nome));

    const matchedObras = await db
      .select({ id: obras.id })
      .from(obras)
      .where(obraConds.length > 1 ? or(...obraConds) : obraConds[0]);

    if (matchedObras.length > 0) {
      const obraIds = matchedObras.map((o) => o.id);
      if (!filters.obraId) {
        conditions.push(obraIds.length === 1 ? eq(apr.obraId, obraIds[0]) : or(...obraIds.map((id) => eq(apr.obraId, id))));
      }
    }
  }

  const query = db
    .select({ probabilidade: aprRisco.probabilidade, severidade: aprRisco.severidade })
    .from(aprRisco)
    .innerJoin(aprAtividade, eq(aprAtividade.id, aprRisco.aprAtividadeId))
    .innerJoin(apr, eq(apr.id, aprAtividade.aprId));

  return conditions.length ? await query.where(conditions.length > 1 ? and(...conditions) : conditions[0]) : await query;
}
