import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { apr, aprAtividade, aprControle, aprRisco, obras, usuarios } from "@/db/schema";
import { AppError } from "@/shared/errors/AppError";
import { isProbabilidade, isSeveridade } from "@/modules/sst";
import { isAprLocked } from "../domain/permissions";
import type { AprCompleta, AprDraft, AtividadeDraft, FiltrosApr } from "../domain/types";

// ---------------------------------------------------------------------------
// Reading
// ---------------------------------------------------------------------------
export async function listarAprs(f: FiltrosApr) {
  const cond = [];
  if (f.obraId) cond.push(eq(apr.obraId, f.obraId));
  if (f.status) cond.push(eq(apr.status, f.status));
  if (f.de) cond.push(gte(apr.criadoEm, new Date(f.de)));
  if (f.ate) cond.push(lte(apr.criadoEm, new Date(f.ate + "T23:59:59")));
  if (f.q) cond.push(or(ilike(apr.descricaoServico, `%${f.q}%`), ilike(apr.localObra, `%${f.q}%`), ilike(apr.codigo, `%${f.q}%`)));
  if (f.atividade) {
    const sub = db
      .select({ aprId: aprAtividade.aprId })
      .from(aprAtividade)
      .where(ilike(aprAtividade.atividadeNomeSnapshot, `%${f.atividade}%`));
    cond.push(inArray(apr.id, sub));
  }

  return db
    .select({
      id: apr.id,
      codigo: apr.codigo,
      localObra: apr.localObra,
      descricaoServico: apr.descricaoServico,
      status: apr.status,
      etapaAtual: apr.etapaAtual,
      dataExecucao: apr.dataExecucao,
      criadoEm: apr.criadoEm,
      atualizadoEm: apr.atualizadoEm,
      obraNome: obras.nome,
      obraCodigo: obras.codigo,
      autor: usuarios.nome,
      qtdAtividades: sql<number>`(select count(*)::int from apr_atividade aa where aa.apr_id = ${apr.id})`,
      qtdRiscos: sql<number>`(select count(*)::int from apr_risco ar join apr_atividade aa on aa.id = ar.apr_atividade_id where aa.apr_id = ${apr.id})`,
    })
    .from(apr)
    .leftJoin(obras, eq(obras.id, apr.obraId))
    .leftJoin(usuarios, eq(usuarios.id, apr.criadoPor))
    .where(cond.length ? and(...cond) : undefined)
    .orderBy(desc(apr.atualizadoEm))
    .limit(200);
}

export async function carregarApr(id: number): Promise<AprCompleta | null> {
  const [a] = await db
    .select({ apr, obraNome: obras.nome, obraCodigo: obras.codigo, autorNome: usuarios.nome })
    .from(apr)
    .leftJoin(obras, eq(obras.id, apr.obraId))
    .leftJoin(usuarios, eq(usuarios.id, apr.criadoPor))
    .where(eq(apr.id, id));
  if (!a) return null;

  let aprovadorNome: string | null = null;
  if (a.apr.aprovadoPor) {
    const [u] = await db.select({ nome: usuarios.nome }).from(usuarios).where(eq(usuarios.id, a.apr.aprovadoPor));
    aprovadorNome = u?.nome ?? null;
  }

  const atvs = await db.select().from(aprAtividade).where(eq(aprAtividade.aprId, id)).orderBy(asc(aprAtividade.ordem), asc(aprAtividade.id));
  const atvIds = atvs.map((x) => x.id);
  const rs = atvIds.length ? await db.select().from(aprRisco).where(inArray(aprRisco.aprAtividadeId, atvIds)).orderBy(asc(aprRisco.id)) : [];
  const rIds = rs.map((x) => x.id);
  const cs = rIds.length ? await db.select().from(aprControle).where(inArray(aprControle.aprRiscoId, rIds)).orderBy(asc(aprControle.id)) : [];

  const atividadesDraft: AtividadeDraft[] = atvs.map((at) => ({
    key: `a${at.id}`,
    nome: at.atividadeNomeSnapshot,
    categoria: at.atividadeCategoriaSnapshot,
    atividadeOrigemId: at.atividadeOrigemId,
    origem: at.origem,
    riscos: rs
      .filter((r) => r.aprAtividadeId === at.id)
      .map((r) => ({
        key: `r${r.id}`,
        nome: r.riscoNomeSnapshot,
        nrs: r.nrsSnapshot ? r.nrsSnapshot.split(",").map((s) => s.trim()).filter(Boolean) : [],
        probabilidade: isProbabilidade(r.probabilidade) ? r.probabilidade : "media",
        severidade: isSeveridade(r.severidade) ? r.severidade : "moderada",
        selecionado: true,
        revisado: r.revisado,
        riscoOrigemId: r.riscoOrigemId,
        origem: r.origem,
        controles: cs
          .filter((c) => c.aprRiscoId === r.id)
          .map((c) => ({
            key: `c${c.id}`,
            nome: c.controleNomeSnapshot,
            tipoControle: c.tipoControleSnapshot,
            obrigatorio: c.obrigatorio,
            selecionado: c.selecionado,
            justificativa: c.justificativa ?? undefined,
            controleOrigemId: c.controleOrigemId,
            origem: c.origem,
          })),
      })),
  }));

  return {
    id: a.apr.id,
    codigo: a.apr.codigo,
    status: a.apr.status,
    obraId: a.apr.obraId,
    localObra: a.apr.localObra,
    responsavel: a.apr.responsavel,
    equipe: a.apr.equipe ?? "",
    dataExecucao: a.apr.dataExecucao ?? "",
    descricaoServico: a.apr.descricaoServico,
    etapaAtual: a.apr.etapaAtual,
    revisadaPeloAutor: a.apr.revisadaPeloAutor,
    motivoReprovacao: a.apr.motivoReprovacao,
    atividades: atividadesDraft,
    obraNome: a.obraNome,
    obraCodigo: a.obraCodigo,
    autorNome: a.autorNome,
    autorId: a.apr.criadoPor,
    aprovadorNome,
    criadoEm: a.apr.criadoEm.toISOString(),
    atualizadoEm: a.apr.atualizadoEm.toISOString(),
    submetidoEm: a.apr.submetidoEm?.toISOString() ?? null,
    aprovadoEm: a.apr.aprovadoEm?.toISOString() ?? null,
  };
}

// ---------------------------------------------------------------------------
// Writing (draft) with a snapshot of the items
// ---------------------------------------------------------------------------
const CODE_ATTEMPTS = 50;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Inserts the APR with the next free code (APR-<year>-<number>). Two people creating an APR at the same time
 * used to compute the same number, and one of them failed; the unique code decides, and the loser takes the next one.
 */
async function inserirComCodigo(tx: Tx, values: Omit<typeof apr.$inferInsert, "codigo">): Promise<number> {
  const ano = new Date().getFullYear();
  const [{ count }] = await tx.select({ count: sql<number>`count(*)::int` }).from(apr).where(ilike(apr.codigo, `APR-${ano}-%`));
  let numero = Number(count) + 1;
  for (let i = 0; i < CODE_ATTEMPTS; i++, numero++) {
    const codigo = `APR-${ano}-${String(numero).padStart(4, "0")}`;
    const [novo] = await tx.insert(apr).values({ ...values, codigo }).onConflictDoNothing({ target: apr.codigo }).returning({ id: apr.id });
    if (novo) return novo.id;
  }
  throw AppError.serviceUnavailable("Não foi possível gerar o código da APR. Tente novamente.");
}

export async function salvarApr(draft: AprDraft, usuarioId: number): Promise<number> {
  return db.transaction(async (tx) => {
    let id = draft.id;
    const base = {
      obraId: draft.obraId,
      localObra: draft.localObra.trim(),
      responsavel: draft.responsavel.trim(),
      equipe: draft.equipe?.trim() || null,
      dataExecucao: draft.dataExecucao || null,
      descricaoServico: draft.descricaoServico.trim(),
      etapaAtual: draft.etapaAtual,
      revisadaPeloAutor: draft.revisadaPeloAutor,
      atualizadoEm: new Date(),
    };

    if (id) {
      // The row is locked until the end: a submission or a decision at the same moment waits for this save,
      // and a save that arrives after the APR was sent finds it locked instead of overwriting it.
      const [existente] = await tx.select({ status: apr.status }).from(apr).where(eq(apr.id, id)).for("update");
      if (!existente) throw AppError.notFound("APR não encontrada");
      if (isAprLocked(existente.status)) throw new AppError("Esta APR não pode mais ser editada.", 409);
      // Editing a returned APR makes it a draft again
      await tx.update(apr).set({ ...base, status: "rascunho" }).where(eq(apr.id, id));
      await tx.delete(aprAtividade).where(eq(aprAtividade.aprId, id));
    } else {
      id = await inserirComCodigo(tx, { ...base, status: "rascunho", criadoPor: usuarioId });
    }

    let ordem = 0;
    for (const at of draft.atividades) {
      const [aa] = await tx
        .insert(aprAtividade)
        .values({
          aprId: id,
          ordem: ordem++,
          atividadeNomeSnapshot: at.nome.trim(),
          atividadeCategoriaSnapshot: at.categoria,
          atividadeOrigemId: at.atividadeOrigemId,
          origem: at.origem,
        })
        .returning({ id: aprAtividade.id });
      for (const r of at.riscos) {
        if (!r.selecionado) continue;
        const [ar] = await tx
          .insert(aprRisco)
          .values({
            aprAtividadeId: aa.id,
            riscoNomeSnapshot: r.nome.trim(),
            nrsSnapshot: r.nrs.join(", ") || null,
            probabilidade: r.probabilidade,
            severidade: r.severidade,
            revisado: r.revisado,
            riscoOrigemId: r.riscoOrigemId,
            origem: r.origem,
          })
          .returning({ id: aprRisco.id });
        if (r.controles.length) {
          await tx.insert(aprControle).values(
            r.controles.map((c) => ({
              aprRiscoId: ar.id,
              controleNomeSnapshot: c.nome.trim(),
              tipoControleSnapshot: c.tipoControle,
              obrigatorio: c.obrigatorio,
              selecionado: c.selecionado,
              justificativa: c.justificativa?.trim() || null,
              controleOrigemId: c.controleOrigemId,
              origem: c.origem,
            })),
          );
        }
      }
    }
    return id;
  });
}

// ---------------------------------------------------------------------------
// State transitions. Each one is a single UPDATE that only matches the expected current status, so two
// people acting at the same time cannot both succeed (an approved APR never turns into rejected, or the reverse).
// When nothing matches, the cause is read back to give the same message as before.
// ---------------------------------------------------------------------------
async function causaDaFalha(id: number) {
  const [a] = await db.select().from(apr).where(eq(apr.id, id));
  if (!a) throw AppError.notFound("APR não encontrada");
  return a;
}

export async function submeterApr(id: number): Promise<void> {
  const agora = new Date();
  const [feito] = await db
    .update(apr)
    .set({ status: "aguardando_aprovacao", submetidoEm: agora, atualizadoEm: agora, motivoReprovacao: null })
    .where(
      and(
        eq(apr.id, id),
        inArray(apr.status, ["rascunho", "reprovada"]),
        eq(apr.revisadaPeloAutor, true),
        sql`exists (select 1 from apr_atividade aa where aa.apr_id = ${apr.id})`,
      ),
    )
    .returning({ id: apr.id });
  if (feito) return;
  const a = await causaDaFalha(id);
  if (a.status !== "rascunho" && a.status !== "reprovada") throw AppError.badRequest("Somente rascunhos podem ser enviados para aprovação.");
  if (!a.revisadaPeloAutor) throw AppError.badRequest("Revise todos os itens antes de enviar para aprovação.");
  throw AppError.badRequest("A APR precisa ter ao menos uma atividade.");
}

export async function aprovarApr(id: number, aprovadorId: number): Promise<void> {
  const agora = new Date();
  const [feito] = await db
    .update(apr)
    .set({ status: "aprovada", aprovadoPor: aprovadorId, aprovadoEm: agora, atualizadoEm: agora })
    .where(and(eq(apr.id, id), eq(apr.status, "aguardando_aprovacao")))
    .returning({ id: apr.id });
  if (feito) return;
  await causaDaFalha(id);
  throw AppError.badRequest("Somente APRs aguardando aprovação podem ser aprovadas.");
}

export async function reprovarApr(id: number, aprovadorId: number, motivo: string): Promise<void> {
  const texto = motivo.trim();
  if (texto) {
    const [feito] = await db
      .update(apr)
      .set({ status: "reprovada", aprovadoPor: aprovadorId, motivoReprovacao: texto, revisadaPeloAutor: false, atualizadoEm: new Date() })
      .where(and(eq(apr.id, id), eq(apr.status, "aguardando_aprovacao")))
      .returning({ id: apr.id });
    if (feito) return;
  }
  const a = await causaDaFalha(id);
  if (a.status !== "aguardando_aprovacao") throw AppError.badRequest("Somente APRs aguardando aprovação podem ser reprovadas.");
  throw AppError.badRequest("Informe o motivo da reprovação.");
}
