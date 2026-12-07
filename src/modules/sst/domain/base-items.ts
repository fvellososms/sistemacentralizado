/**
 * Validation of what the SST administrator saves in the knowledge base (activities, risks, control measures,
 * search terms). The screen sends loose JSON; nothing reaches the database before passing through here.
 */

import { isProbabilidade, isSeveridade, isTipoControle, type Probabilidade, type Severidade, type TipoControle } from "./types.ts";

export const BASE_TEXT_MAX = 300;
export const BASE_DESCRIPTION_MAX = 2000;
export const BASE_LIST_MAX = 200;

export interface AtividadeBaseInput {
  id?: number;
  nome: string;
  descricao: string | null;
  categoria: string | null;
  ativo: boolean;
  termos: string[];
  riscos: { riscoId: number; probabilidade: Probabilidade; severidade: Severidade }[];
}

export interface RiscoBaseInput {
  id?: number;
  nome: string;
  descricao: string | null;
  ativo: boolean;
  nrIds: number[];
  controles: { controleId: number; obrigatorio: boolean }[];
}

export interface ControleBaseInput {
  id?: number;
  nome: string;
  descricao: string | null;
  tipoControle: TipoControle;
  ativo: boolean;
}

export type BaseItemParsed =
  | { tipo: "atividade"; item: AtividadeBaseInput }
  | { tipo: "risco"; item: RiscoBaseInput }
  | { tipo: "controle"; item: ControleBaseInput }
  | { tipo: "termo"; item: { atividadeId: number; termo: string; buscaId?: number } }
  | { tipo: "busca_revisada"; item: { id: number } };

export type BaseItemResult = ({ ok: true } & BaseItemParsed) | { ok: false; status: number; error: string };

const fail = (error: string, status = 422): BaseItemResult => ({ ok: false, status, error });
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isId = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0;
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const optionalText = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

function ids(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length > BASE_LIST_MAX) return null;
  return value.every(isId) ? (value as number[]) : null;
}

/** Parses the `{ tipo, item }` body of the knowledge-base route. */
export function parseBaseItem(tipo: unknown, rawItem: unknown): BaseItemResult {
  if (!isObject(rawItem)) return fail("Dados inválidos.", 400);
  const item = rawItem;
  const id = item.id === undefined || item.id === null ? undefined : item.id;
  if (id !== undefined && !isId(id)) return fail("Dados inválidos.", 400);
  const ativo = typeof item.ativo === "boolean" ? item.ativo : true;

  if (tipo === "atividade") {
    const nome = text(item.nome);
    if (!nome) return fail("Informe o nome da atividade.");
    if (nome.length > BASE_TEXT_MAX) return fail("O nome da atividade é muito longo.");
    const termosRaw = Array.isArray(item.termos) ? item.termos : [];
    const riscosRaw = Array.isArray(item.riscos) ? item.riscos : [];
    if (termosRaw.length > BASE_LIST_MAX || riscosRaw.length > BASE_LIST_MAX) return fail("Há itens demais nesta atividade.");
    const termos = [...new Set(termosRaw.map(text).filter(Boolean).map((t) => t.slice(0, BASE_TEXT_MAX)))];
    const riscos: AtividadeBaseInput["riscos"] = [];
    for (const r of riscosRaw) {
      if (!isObject(r) || !isId(r.riscoId)) return fail("Risco inválido na atividade.");
      riscos.push({
        riscoId: r.riscoId,
        probabilidade: isProbabilidade(r.probabilidade) ? r.probabilidade : "media",
        severidade: isSeveridade(r.severidade) ? r.severidade : "moderada",
      });
    }
    return { ok: true, tipo, item: { id, nome, descricao: optionalText(item.descricao, BASE_DESCRIPTION_MAX), categoria: optionalText(item.categoria, BASE_TEXT_MAX), ativo, termos, riscos } };
  }

  if (tipo === "risco") {
    const nome = text(item.nome);
    if (!nome) return fail("Informe o nome do risco.");
    if (nome.length > BASE_TEXT_MAX) return fail("O nome do risco é muito longo.");
    const nrIds = item.nrIds === undefined ? [] : ids(item.nrIds);
    if (!nrIds) return fail("Normas inválidas no risco.");
    const controlesRaw = Array.isArray(item.controles) ? item.controles : [];
    if (controlesRaw.length > BASE_LIST_MAX) return fail("Há medidas demais neste risco.");
    const controles: RiscoBaseInput["controles"] = [];
    for (const c of controlesRaw) {
      if (!isObject(c) || !isId(c.controleId)) return fail("Medida de controle inválida no risco.");
      controles.push({ controleId: c.controleId, obrigatorio: c.obrigatorio === true });
    }
    return { ok: true, tipo, item: { id, nome, descricao: optionalText(item.descricao, BASE_DESCRIPTION_MAX), ativo, nrIds: [...new Set(nrIds)], controles } };
  }

  if (tipo === "controle") {
    const nome = text(item.nome);
    if (!nome) return fail("Informe o nome da medida.");
    if (nome.length > BASE_TEXT_MAX) return fail("O nome da medida é muito longo.");
    if (!isTipoControle(item.tipoControle)) return fail("Escolha o tipo da medida de controle.");
    return { ok: true, tipo, item: { id, nome, descricao: optionalText(item.descricao, BASE_DESCRIPTION_MAX), tipoControle: item.tipoControle, ativo } };
  }

  if (tipo === "termo") {
    const termo = text(item.termo);
    if (!termo) return fail("Informe o termo.");
    if (termo.length > BASE_TEXT_MAX) return fail("O termo é muito longo.");
    if (!isId(item.atividadeId)) return fail("Escolha a atividade do termo.");
    const buscaId = item.buscaId === undefined || item.buscaId === null ? undefined : item.buscaId;
    if (buscaId !== undefined && !isId(buscaId)) return fail("Dados inválidos.", 400);
    return { ok: true, tipo, item: { atividadeId: item.atividadeId, termo, buscaId } };
  }

  if (tipo === "busca_revisada") {
    if (!isId(item.id)) return fail("Dados inválidos.", 400);
    return { ok: true, tipo, item: { id: item.id } };
  }

  return fail("Tipo inválido.", 400);
}
