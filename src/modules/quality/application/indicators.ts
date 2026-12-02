import { withDatabase } from "@/shared/errors/with-database";
import { todayInSaoPaulo } from "@/modules/workspace/domain/activities";
import { periodStart, lastMonths, INDICATOR_MONTHS_OPTIONS, type ComplianceRow, type FailingItemRow, type LastInspectionRow, type OmRow } from "../domain/indicators";
import { indicatorsRepository, type IndicatorsRepository } from "../infrastructure/indicators-repository";
import { defaultNaoConformidadeRepository, type NaoConformidadeRepository } from "../infrastructure/nc-repository";

export interface QualityIndicatorsData {
  hoje: string;
  meses: string[];
  conformidade: ComplianceRow[];
  itensReprovados: FailingItemRow[];
  ultimasInspecoes: LastInspectionRow[];
  oportunidades: OmRow[];
}

const EMPTY = (hoje: string, meses: string[]): QualityIndicatorsData => ({
  hoje,
  meses,
  conformidade: [],
  itensReprovados: [],
  ultimasInspecoes: [],
  oportunidades: [],
});

/**
 * Raw aggregates for the dashboard indicators (all sites): the screen applies the domain rules to
 * them, so choosing a site or period does not need another request. Without data the lists are empty.
 */
export async function getQualityIndicators(
  months: number,
  repo: IndicatorsRepository = indicatorsRepository,
  omRepo: NaoConformidadeRepository = defaultNaoConformidadeRepository
): Promise<QualityIndicatorsData> {
  const hoje = todayInSaoPaulo();
  const count = (INDICATOR_MONTHS_OPTIONS as readonly number[]).includes(months) ? months : 6;
  const meses = lastMonths(hoje, count);
  const from = periodStart(hoje, count);
  try {
    return await withDatabase(async () => {
      const [conformidade, itensReprovados, ultimasInspecoes, oms] = await Promise.all([
        repo.complianceRows(from),
        repo.failingItems(from),
        repo.lastInspections(),
        omRepo.findMany(),
      ]);
      const oportunidades: OmRow[] = oms.map((o) => ({
        projectId: o.projectId,
        projectName: o.projectName,
        status: o.status,
        prazo: o.prazo,
        dataOcorrencia: o.dataOcorrencia,
        encerradaEm: o.encerradaEm?.toISOString() ?? null,
        resolvidaEm: o.resolvidaEm?.toISOString() ?? null,
      }));
      return { hoje, meses, conformidade, itensReprovados, ultimasInspecoes, oportunidades };
    });
  } catch (error) {
    console.warn("Falha ao calcular os indicadores de qualidade; retornando vazio:", error);
    return EMPTY(hoje, meses);
  }
}
