import { and, eq, isNull } from "drizzle-orm";
import { AppError } from "@/shared/errors/AppError";
import { todayInSaoPaulo } from "@/shared/dates/sao-paulo";
import { toCsv } from "../domain/csv";
import { parseId } from "../domain/input";
import { complianceOf, growthSeries, GROWTH_PERIODS, missingItems, type GrowthPeriod } from "../domain/indicators";
import { nameWithRevision } from "../domain/revisions";
import { validityOf } from "../domain/validity";
import { portalTx } from "../infrastructure/portal-db";
import { documents, expectedDocuments, revisions } from "../infrastructure/schema";
import { requirePortal } from "./access";
import { readTree } from "./catalog";
import { alertDaysOf, currentRevision } from "./documents";

/** Everything the indicators of a project are calculated from. */
async function loadProject(params: URLSearchParams) {
  await requirePortal("consultar");
  const projectId = parseId(params.get("projectId"));
  if (!projectId) throw AppError.badRequest("Selecione o empreendimento.");
  return portalTx(async (tx) => ({
    tree: await readTree(tx),
    items: await tx.select().from(expectedDocuments).where(eq(expectedDocuments.projectId, projectId)),
    docs: await tx
      .select({
        id: documents.id,
        name: documents.name,
        subcategoryId: documents.subcategoryId,
        createdAt: documents.createdAt,
        revision: revisions.number,
        expiresOn: revisions.expiresOn,
      })
      .from(documents)
      .innerJoin(revisions, currentRevision)
      .where(and(eq(documents.projectId, projectId), isNull(documents.deletedAt))),
    alertDays: await alertDaysOf(tx, projectId),
  }));
}

export async function getDashboard(params: URLSearchParams) {
  const { tree, items, docs, alertDays } = await loadProject(params);
  const today = todayInSaoPaulo();
  const period = params.get("periodo") ?? "";
  const situated = docs.map((d) => ({ ...d, validity: validityOf(d.expiresOn, today, alertDays) }));
  const count = (v: string) => situated.filter((d) => d.validity === v).length;
  return {
    total: complianceOf(items, docs),
    validity: { vigente: count("vigente"), a_vencer: count("a_vencer"), vencido: count("vencido") },
    categories: tree.map((c) => ({
      id: c.id,
      name: c.name,
      ...complianceOf(items, docs, new Set(c.subcategories.map((s) => s.id))),
      subcategories: c.subcategories.map((s) => ({ ...s, ...complianceOf(items, docs, new Set([s.id])) })),
    })),
    attention: situated
      .filter((d) => d.validity !== "vigente")
      .sort((a, b) => a.expiresOn!.localeCompare(b.expiresOn!))
      .map((d) => ({ id: d.id, name: nameWithRevision(d.name, d.revision), expiresOn: d.expiresOn, validity: d.validity })),
    growth: growthSeries(
      docs.map((d) => todayInSaoPaulo(d.createdAt)),
      Object.hasOwn(GROWTH_PERIODS, period) ? (period as GrowthPeriod) : "ano",
      today
    ),
  };
}

export async function getReport(params: URLSearchParams) {
  const { tree, items, docs } = await loadProject(params);
  const categoryId = parseId(params.get("categoria"));
  const subcategoryId = parseId(params.get("subcategoria"));
  const missing = missingItems(items, docs);
  const categories = tree
    .filter((c) => !categoryId || c.id === categoryId)
    .map((c) => {
      const subs = c.subcategories.filter((s) => !subcategoryId || s.id === subcategoryId);
      return {
        id: c.id,
        name: c.name,
        ...complianceOf(items, docs, new Set(subs.map((s) => s.id))),
        subcategories: subs.map((s) => ({
          id: s.id,
          name: s.name,
          ...complianceOf(items, docs, new Set([s.id])),
          missingNames: missing.filter((i) => i.subcategoryId === s.id).map((i) => i.name).sort((a, b) => a.localeCompare(b, "pt-BR")),
        })),
      };
    })
    .filter((c) => c.subcategories.length);
  const scope = new Set(categories.flatMap((c) => c.subcategories.map((s) => s.id)));
  return { total: complianceOf(items, docs, scope), categories };
}

export async function getReportCsv(params: URLSearchParams): Promise<string> {
  const report = await getReport(params);
  return toCsv([
    ["Categoria", "Subcategoria", "Meta", "Cadastrados", "Faltando", "Extras", "Cumprimento (%)", "Documentos faltantes"],
    ...report.categories.flatMap((c) =>
      c.subcategories.map((s) => [
        c.name, s.name, s.expected, s.registered, s.missing, s.extras,
        s.percent === null ? "sem meta" : String(s.percent).replace(".", ","),
        s.missingNames.join(", "),
      ])
    ),
  ]);
}
