import { AppError } from "@/shared/errors/AppError";
import { withDatabase } from "@/shared/errors/with-database";
import {
  adicionarTermo,
  carregarBase,
  marcarBuscaRevisada,
  parseBaseItem,
  salvarAtividade,
  salvarControle,
  salvarRisco,
} from "@/modules/sst/server";
import { canEditKnowledgeBase } from "../domain/permissions";
import { getUsuarioAtual } from "./apr-session";

async function exigirAdminSst() {
  const usuario = await getUsuarioAtual();
  if (!canEditKnowledgeBase(usuario)) throw AppError.forbidden("Somente o Administrador SST pode alterar a base de conhecimento.");
  return usuario;
}

/** The whole knowledge base, for the SST administrator's screen. */
export async function carregarBaseAdmin() {
  await exigirAdminSst();
  return withDatabase(() => carregarBase());
}

/** Saves what the administrator edited. `audit` is the line for the activity log (null when nothing needs logging). */
export async function salvarItemBase(body: unknown): Promise<{ id?: number; ok?: true; audit: string | null }> {
  await exigirAdminSst();
  const input = typeof body === "object" && body !== null ? (body as { tipo?: unknown; item?: unknown }) : {};
  const parsed = parseBaseItem(input.tipo, input.item);
  if (!parsed.ok) throw new AppError(parsed.error, parsed.status);

  switch (parsed.tipo) {
    case "atividade": {
      const id = await withDatabase(() => salvarAtividade(parsed.item));
      return { id, audit: `atividade: ${parsed.item.nome}` };
    }
    case "risco": {
      const id = await withDatabase(() => salvarRisco(parsed.item));
      return { id, audit: `risco: ${parsed.item.nome}` };
    }
    case "controle": {
      const id = await withDatabase(() => salvarControle(parsed.item));
      return { id, audit: `controle: ${parsed.item.nome}` };
    }
    case "termo":
      await withDatabase(() => adicionarTermo(parsed.item.atividadeId, parsed.item.termo, parsed.item.buscaId));
      return { ok: true, audit: `termo: ${parsed.item.termo}` };
    case "busca_revisada":
      await withDatabase(() => marcarBuscaRevisada(parsed.item.id));
      return { ok: true, audit: null };
  }
}
