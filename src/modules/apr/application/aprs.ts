import { AppError } from "@/shared/errors/AppError";
import { withDatabase } from "@/shared/errors/with-database";
import { requireSession } from "@/shared/security/current-session";
import { registerAprTask } from "@/modules/workspace/server";
import { parseAprDraft } from "../domain/draft-input";
import { normalizeFiltros } from "../domain/filters";
import { canDecideApr, canManageApr, isAprLocked } from "../domain/permissions";
import type { AprCompleta } from "../domain/types";
import { validarDraft, type Erros } from "../domain/validation";
import * as repo from "../infrastructure/apr-repository";
import { getUsuarioAtual } from "./apr-session";
import { notifyAprDecided, notifyAprSubmitted } from "./apr-notices";

/** `detalhe` is the line the route writes in the activity log. */
export type SaveAprResult = { ok: true; id: number; detalhe: string } | { ok: false; erros: Erros };

export type AcaoApr = "submeter" | "aprovar" | "reprovar";

/** The list of APRs; the filters may come straight from the address bar or the API. */
export function listarAprs(filtros: Record<string, unknown>) {
  return withDatabase(() => repo.listarAprs(normalizeFiltros(filtros)));
}

/** One APR, or null when it does not exist (an id that is not a positive number never exists). */
export async function carregarApr(id: number): Promise<AprCompleta | null> {
  if (!Number.isSafeInteger(id) || id <= 0) return null;
  return withDatabase(() => repo.carregarApr(id));
}

function parseOrFail(input: unknown) {
  const parsed = parseAprDraft(input);
  if (!parsed.ok) throw AppError.badRequest("Dados inválidos.");
  return parsed.draft;
}

/** Saves a new APR as a draft. Field problems come back as `erros` (for the wizard), not as an exception. */
export async function criarApr(input: unknown): Promise<SaveAprResult> {
  const draft = parseOrFail(input);
  const erros = validarDraft(draft, 1);
  if (Object.keys(erros).length) return { ok: false, erros };
  const usuario = await getUsuarioAtual();
  const id = await withDatabase(() => repo.salvarApr(draft, usuario.id));
  return { ok: true, id, detalhe: draft.localObra };
}

/** Saves the draft of an existing APR: only its author (or the SST administrator), and never once it was sent or approved. */
export async function atualizarApr(id: number, input: unknown): Promise<SaveAprResult> {
  const draft = parseOrFail(input);
  const erros = validarDraft(draft, 1);
  if (Object.keys(erros).length) return { ok: false, erros };
  const usuario = await getUsuarioAtual();
  const existente = await carregarApr(id);
  if (!existente) throw AppError.notFound("APR não encontrada.");
  if (!canManageApr(existente.autorId, usuario)) throw AppError.forbidden("Somente o autor pode editar esta APR.");
  if (isAprLocked(existente.status)) throw new AppError("Esta APR não pode mais ser editada.", 409);
  await withDatabase(() => repo.salvarApr({ ...draft, id }, usuario.id));
  return { ok: true, id, detalhe: `APR ${existente.codigo ?? id}` };
}

/** Submit (author), approve or reject (approver). The authors of the change are told afterwards; that never blocks. */
export async function executarAcaoApr(id: number, acao: unknown, motivo: unknown): Promise<{ acao: AcaoApr; codigo: string }> {
  const usuario = await getUsuarioAtual();
  const a = await carregarApr(id);
  if (!a) throw AppError.notFound("APR não encontrada.");
  const codigo = a.codigo ?? String(id);
  const texto = typeof motivo === "string" ? motivo : "";

  switch (acao) {
    case "submeter": {
      if (!canManageApr(a.autorId, usuario)) throw AppError.forbidden("Somente o autor pode enviar esta APR para aprovação.");
      await withDatabase(() => repo.submeterApr(id));
      const sessao = await requireSession();
      await registerAprTask({ id, codigo: a.codigo, obraCodigo: a.obraCodigo, obraNome: a.obraNome }, sessao);
      await notifyAprSubmitted({ codigo, obra: a.obraNome }, sessao);
      break;
    }
    case "aprovar": {
      if (!canDecideApr(usuario)) throw AppError.forbidden("Somente o perfil Aprovador pode aprovar uma APR.");
      await withDatabase(() => repo.aprovarApr(id, usuario.id));
      await notifyAprDecided({ codigo, autorId: a.autorId }, "aprovada", await requireSession());
      break;
    }
    case "reprovar": {
      if (!canDecideApr(usuario)) throw AppError.forbidden("Somente o perfil Aprovador pode reprovar uma APR.");
      await withDatabase(() => repo.reprovarApr(id, usuario.id, texto));
      await notifyAprDecided({ codigo, autorId: a.autorId }, "reprovada", await requireSession(), texto);
      break;
    }
    default:
      throw AppError.badRequest("Ação inválida.");
  }
  return { acao: acao as AcaoApr, codigo };
}
