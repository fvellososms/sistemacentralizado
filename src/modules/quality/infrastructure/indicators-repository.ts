import { and, eq, gte, max, sql } from "drizzle-orm";
import { db } from "@/db";
import { checklistInspecoes, checklistRespostas } from "@/db/schema";
import type { ComplianceRow, FailingItemRow, LastInspectionRow } from "../domain/indicators";

const answered = (resposta: string) => sql<number>`count(*) filter (where ${checklistRespostas.resposta} = ${resposta})::int`;

export interface IndicatorsRepository {
  /** Answers per site and month since `from` (YYYY-MM-DD). */
  complianceRows(from: string): Promise<ComplianceRow[]>;
  /** Questions answered "Não conforme" at least once since `from`, per site. */
  failingItems(from: string): Promise<FailingItemRow[]>;
  /** Date of the last inspection of each site, over all time. */
  lastInspections(): Promise<LastInspectionRow[]>;
}

export const indicatorsRepository: IndicatorsRepository = {
  async complianceRows(from) {
    const month = sql<string>`substr(${checklistInspecoes.dataInspecao}, 1, 7)`;
    const rows = await db
      .select({
        projectId: checklistInspecoes.projectId,
        projectName: max(checklistInspecoes.projectName),
        month,
        inspecoes: sql<number>`count(distinct ${checklistInspecoes.id})::int`,
        conformes: answered("Conforme"),
        naoConformes: answered("Não conforme"),
      })
      .from(checklistInspecoes)
      .leftJoin(checklistRespostas, eq(checklistRespostas.inspecaoId, checklistInspecoes.id))
      .where(gte(checklistInspecoes.dataInspecao, from))
      .groupBy(checklistInspecoes.projectId, month);
    return rows.flatMap((r) =>
      r.projectId === null ? [] : [{ ...r, projectId: r.projectId, projectName: r.projectName ?? `Obra nº ${r.projectId}` }]
    );
  },

  async failingItems(from) {
    const rows = await db
      .select({
        projectId: checklistInspecoes.projectId,
        modeloNome: checklistInspecoes.modeloNome,
        pergunta: checklistRespostas.pergunta,
        reprovados: answered("Não conforme"),
        avaliados: sql<number>`count(*) filter (where ${checklistRespostas.resposta} in ('Conforme', 'Não conforme'))::int`,
      })
      .from(checklistRespostas)
      .innerJoin(checklistInspecoes, eq(checklistInspecoes.id, checklistRespostas.inspecaoId))
      .where(and(gte(checklistInspecoes.dataInspecao, from)))
      .groupBy(checklistInspecoes.projectId, checklistInspecoes.modeloNome, checklistRespostas.pergunta)
      .having(sql`count(*) filter (where ${checklistRespostas.resposta} = 'Não conforme') > 0`);
    return rows.flatMap((r) => (r.projectId === null ? [] : [{ ...r, projectId: r.projectId }]));
  },

  async lastInspections() {
    const rows = await db
      .select({ projectId: checklistInspecoes.projectId, dataInspecao: max(checklistInspecoes.dataInspecao) })
      .from(checklistInspecoes)
      .groupBy(checklistInspecoes.projectId);
    return rows.flatMap((r) => (r.projectId === null || !r.dataInspecao ? [] : [{ projectId: r.projectId, dataInspecao: r.dataInspecao }]));
  },
};
