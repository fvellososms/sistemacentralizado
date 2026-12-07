import { and, asc, desc, eq, ilike, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  atividadeRisco,
  atividadeTermos,
  atividades,
  buscaLog,
  medidasControle,
  nrs,
  riscoControle,
  riscoNr,
  riscos,
  usuarios,
} from "@/db/schema";
import { AppError } from "@/shared/errors/AppError";
import type { AtividadeBaseInput, ControleBaseInput, RiscoBaseInput } from "../domain/base-items";
import type { AtividadeIndexada } from "../domain/search";
import { isProbabilidade, isSeveridade, type RiscoBase } from "../domain/types";

// ---------------------------------------------------------------------------
// Reading: the whole base (admin screen) and the pieces the APR wizard uses
// ---------------------------------------------------------------------------
export async function carregarBase() {
  const [atvs, termos, ar, rs, rn, rc, cs, ns, buscas] = await Promise.all([
    db.select().from(atividades).orderBy(asc(atividades.nome)),
    db.select().from(atividadeTermos),
    db.select().from(atividadeRisco),
    db.select().from(riscos).orderBy(asc(riscos.nome)),
    db.select().from(riscoNr),
    db.select().from(riscoControle),
    db.select().from(medidasControle).orderBy(asc(medidasControle.nome)),
    db.select().from(nrs).orderBy(asc(nrs.codigo)),
    db
      .select({
        id: buscaLog.id,
        textoBusca: buscaLog.textoBusca,
        melhorScore: buscaLog.melhorScore,
        satisfatoria: buscaLog.satisfatoria,
        revisada: buscaLog.revisada,
        criadoEm: buscaLog.criadoEm,
        usuario: usuarios.nome,
      })
      .from(buscaLog)
      .leftJoin(usuarios, eq(usuarios.id, buscaLog.usuarioId))
      .where(and(eq(buscaLog.satisfatoria, false), eq(buscaLog.revisada, false)))
      .orderBy(desc(buscaLog.criadoEm))
      .limit(100),
  ]);
  return {
    atividades: atvs.map((a) => ({
      ...a,
      termos: termos.filter((t) => t.atividadeId === a.id).map((t) => t.termo),
      riscos: ar.filter((x) => x.atividadeId === a.id).map((x) => ({ riscoId: x.riscoId, probabilidade: x.probabilidade, severidade: x.severidade })),
    })),
    riscos: rs.map((r) => ({
      ...r,
      nrIds: rn.filter((x) => x.riscoId === r.id).map((x) => x.nrId),
      controles: rc.filter((x) => x.riscoId === r.id).map((x) => ({ controleId: x.controleId, obrigatorio: x.obrigatorio })),
    })),
    controles: cs,
    nrs: ns,
    buscas: buscas.map((b) => ({ ...b, criadoEm: b.criadoEm.toISOString() })),
  };
}

export type BaseDados = Awaited<ReturnType<typeof carregarBase>>;

export async function indiceAtividades(): Promise<AtividadeIndexada[]> {
  const rows = await db
    .select({ id: atividades.id, nome: atividades.nome, categoria: atividades.categoria, descricao: atividades.descricao })
    .from(atividades)
    .where(eq(atividades.ativo, true));
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const [termos, contagem] = await Promise.all([
    db.select().from(atividadeTermos).where(inArray(atividadeTermos.atividadeId, ids)),
    db
      .select({ atividadeId: atividadeRisco.atividadeId, qtd: sql<number>`count(*)::int` })
      .from(atividadeRisco)
      .where(inArray(atividadeRisco.atividadeId, ids))
      .groupBy(atividadeRisco.atividadeId),
  ]);
  const termosPor = new Map<number, string[]>();
  for (const t of termos) termosPor.set(t.atividadeId, [...(termosPor.get(t.atividadeId) ?? []), t.termo]);
  const qtdPor = new Map(contagem.map((c) => [c.atividadeId, Number(c.qtd)]));
  return rows.map((r) => ({ ...r, termos: termosPor.get(r.id) ?? [], qtdRiscos: qtdPor.get(r.id) ?? 0 }));
}

export async function riscosDaAtividade(atividadeId: number): Promise<RiscoBase[]> {
  const rel = await db
    .select({
      riscoId: riscos.id,
      nome: riscos.nome,
      descricao: riscos.descricao,
      probabilidade: atividadeRisco.probabilidade,
      severidade: atividadeRisco.severidade,
    })
    .from(atividadeRisco)
    .innerJoin(riscos, eq(riscos.id, atividadeRisco.riscoId))
    .where(and(eq(atividadeRisco.atividadeId, atividadeId), eq(riscos.ativo, true)))
    .orderBy(asc(riscos.nome));
  return montarRiscosBase(rel);
}

export async function riscoBasePorId(riscoId: number): Promise<RiscoBase | null> {
  const rel = await db
    .select({
      riscoId: riscos.id,
      nome: riscos.nome,
      descricao: riscos.descricao,
      probabilidade: sql<string>`'media'`,
      severidade: sql<string>`'moderada'`,
    })
    .from(riscos)
    .where(and(eq(riscos.id, riscoId), eq(riscos.ativo, true)));
  const r = await montarRiscosBase(rel);
  return r[0] ?? null;
}

async function montarRiscosBase(
  rel: { riscoId: number; nome: string; descricao: string | null; probabilidade: string; severidade: string }[],
): Promise<RiscoBase[]> {
  if (rel.length === 0) return [];
  const ids = rel.map((r) => r.riscoId);
  const [nrRows, ctrlRows] = await Promise.all([
    db
      .select({ riscoId: riscoNr.riscoId, codigo: nrs.codigo })
      .from(riscoNr)
      .innerJoin(nrs, eq(nrs.id, riscoNr.nrId))
      .where(inArray(riscoNr.riscoId, ids))
      .orderBy(asc(nrs.codigo)),
    db
      .select({
        riscoId: riscoControle.riscoId,
        id: medidasControle.id,
        nome: medidasControle.nome,
        descricao: medidasControle.descricao,
        tipoControle: medidasControle.tipoControle,
        obrigatorio: riscoControle.obrigatorio,
      })
      .from(riscoControle)
      .innerJoin(medidasControle, eq(medidasControle.id, riscoControle.controleId))
      .where(and(inArray(riscoControle.riscoId, ids), eq(medidasControle.ativo, true))),
  ]);
  return rel.map((r) => ({
    id: r.riscoId,
    nome: r.nome,
    descricao: r.descricao,
    probabilidade: isProbabilidade(r.probabilidade) ? r.probabilidade : "media",
    severidade: isSeveridade(r.severidade) ? r.severidade : "moderada",
    nrs: nrRows.filter((n) => n.riscoId === r.riscoId).map((n) => n.codigo),
    controles: ctrlRows.filter((c) => c.riscoId === r.riscoId).map(({ riscoId: _r, ...c }) => c),
  }));
}

/** Autocomplete of registered risks (up to 8). */
export async function buscarRiscos(q: string) {
  return db
    .select({ id: riscos.id, nome: riscos.nome, descricao: riscos.descricao })
    .from(riscos)
    .where(q ? and(eq(riscos.ativo, true), ilike(riscos.nome, `%${q}%`)) : eq(riscos.ativo, true))
    .orderBy(asc(riscos.nome))
    .limit(8);
}

/** Autocomplete of registered control measures (up to 8). */
export async function buscarControles(q: string) {
  return db
    .select({ id: medidasControle.id, nome: medidasControle.nome, descricao: medidasControle.descricao, tipoControle: medidasControle.tipoControle })
    .from(medidasControle)
    .where(q ? and(eq(medidasControle.ativo, true), ilike(medidasControle.nome, `%${q}%`)) : eq(medidasControle.ativo, true))
    .orderBy(asc(medidasControle.nome))
    .limit(8);
}

// ---------------------------------------------------------------------------
// Writing (SST administrator)
// ---------------------------------------------------------------------------
export async function registrarBusca(b: { textoBusca: string; melhorScore: number; satisfatoria: boolean; usuarioId: number }): Promise<void> {
  await db.insert(buscaLog).values(b);
}

export async function salvarAtividade(it: AtividadeBaseInput): Promise<number> {
  return db.transaction(async (tx) => {
    const vals = { nome: it.nome, descricao: it.descricao, categoria: it.categoria, ativo: it.ativo };
    let id = it.id;
    if (id) {
      const atualizada = await tx.update(atividades).set(vals).where(eq(atividades.id, id)).returning({ id: atividades.id });
      if (!atualizada.length) throw AppError.notFound("Atividade não encontrada.");
    } else {
      id = (await tx.insert(atividades).values(vals).returning({ id: atividades.id }))[0].id;
    }
    await tx.delete(atividadeTermos).where(eq(atividadeTermos.atividadeId, id));
    await tx.delete(atividadeRisco).where(eq(atividadeRisco.atividadeId, id));
    if (it.termos.length) await tx.insert(atividadeTermos).values(it.termos.map((termo) => ({ atividadeId: id, termo })));
    if (it.riscos.length) await tx.insert(atividadeRisco).values(it.riscos.map((r) => ({ atividadeId: id, ...r })));
    return id;
  });
}

export async function salvarRisco(it: RiscoBaseInput): Promise<number> {
  return db.transaction(async (tx) => {
    const vals = { nome: it.nome, descricao: it.descricao, ativo: it.ativo };
    let id = it.id;
    if (id) {
      const atualizado = await tx.update(riscos).set(vals).where(eq(riscos.id, id)).returning({ id: riscos.id });
      if (!atualizado.length) throw AppError.notFound("Risco não encontrado.");
    } else {
      id = (await tx.insert(riscos).values(vals).returning({ id: riscos.id }))[0].id;
    }
    await tx.delete(riscoNr).where(eq(riscoNr.riscoId, id));
    await tx.delete(riscoControle).where(eq(riscoControle.riscoId, id));
    if (it.nrIds.length) await tx.insert(riscoNr).values(it.nrIds.map((nrId) => ({ riscoId: id, nrId })));
    if (it.controles.length) await tx.insert(riscoControle).values(it.controles.map((c) => ({ riscoId: id, controleId: c.controleId, obrigatorio: c.obrigatorio })));
    return id;
  });
}

export async function salvarControle(it: ControleBaseInput): Promise<number> {
  const vals = { nome: it.nome, descricao: it.descricao, tipoControle: it.tipoControle, ativo: it.ativo };
  if (it.id) {
    const atualizado = await db.update(medidasControle).set(vals).where(eq(medidasControle.id, it.id)).returning({ id: medidasControle.id });
    if (!atualizado.length) throw AppError.notFound("Medida de controle não encontrada.");
    return it.id;
  }
  const [novo] = await db.insert(medidasControle).values(vals).returning({ id: medidasControle.id });
  return novo.id;
}

/** Adds a search term to an activity and, when it came from an unanswered search, marks that search as reviewed. */
export async function adicionarTermo(atividadeId: number, termo: string, buscaId?: number): Promise<void> {
  await db.insert(atividadeTermos).values({ atividadeId, termo });
  if (buscaId) await db.update(buscaLog).set({ revisada: true }).where(eq(buscaLog.id, buscaId));
}

export async function marcarBuscaRevisada(id: number): Promise<void> {
  await db.update(buscaLog).set({ revisada: true }).where(eq(buscaLog.id, id));
}
