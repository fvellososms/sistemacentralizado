/**
 * Checks the shape of an APR draft that arrives from the wizard before it is saved. The wizard always sends the
 * right shape; this guards against anything else (a broken client, a hand-made request), which used to end in
 * a database error. Values are only checked and cleaned here, never invented.
 */

import { isIsoDate } from "../../../shared/dates/iso-date.ts";
import { isProbabilidade, isSeveridade, isTipoControle } from "../../../shared/sst/vocabulary.ts";
import type { AprDraft, AtividadeDraft, ControleDraft, Origem, RiscoDraft } from "./types.ts";

export const DRAFT_LIMITS = { atividades: 100, riscos: 100, controles: 100, nrs: 30, titulo: 500, descricao: 5000, equipe: 2000, justificativa: 2000 } as const;

export type ParsedDraft = { ok: true; draft: AprDraft } | { ok: false };

const BAD: ParsedDraft = { ok: false };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isId = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0;
const idOrNull = (v: unknown): number | null | undefined => (v === undefined || v === null ? null : isId(v) ? v : undefined);
const origem = (v: unknown): Origem | null => (v === "base" || v === "manual" ? v : null);
const str = (v: unknown, max: number): string | null => (typeof v === "string" && v.length <= max ? v : null);
const key = (v: unknown, fallback: string) => (typeof v === "string" && v.length > 0 && v.length <= 100 ? v : fallback);

function parseControle(raw: unknown, index: number): ControleDraft | null {
  if (!isObject(raw)) return null;
  const nome = str(raw.nome, DRAFT_LIMITS.titulo);
  const controleOrigemId = idOrNull(raw.controleOrigemId);
  const o = origem(raw.origem);
  if (!nome?.trim() || !isTipoControle(raw.tipoControle) || controleOrigemId === undefined || !o) return null;
  if (typeof raw.obrigatorio !== "boolean" || typeof raw.selecionado !== "boolean") return null;
  const justificativa = raw.justificativa === undefined || raw.justificativa === null ? undefined : str(raw.justificativa, DRAFT_LIMITS.justificativa);
  if (justificativa === null) return null;
  return { key: key(raw.key, `c${index}`), nome, tipoControle: raw.tipoControle, obrigatorio: raw.obrigatorio, selecionado: raw.selecionado, justificativa, controleOrigemId, origem: o };
}

function parseRisco(raw: unknown, index: number): RiscoDraft | null {
  if (!isObject(raw)) return null;
  const nome = str(raw.nome, DRAFT_LIMITS.titulo);
  const riscoOrigemId = idOrNull(raw.riscoOrigemId);
  const o = origem(raw.origem);
  if (!nome?.trim() || riscoOrigemId === undefined || !o) return null;
  if (!isProbabilidade(raw.probabilidade) || !isSeveridade(raw.severidade)) return null;
  if (typeof raw.selecionado !== "boolean" || typeof raw.revisado !== "boolean") return null;
  if (!Array.isArray(raw.nrs) || raw.nrs.length > DRAFT_LIMITS.nrs || !raw.nrs.every((n) => typeof n === "string" && n.length <= 50)) return null;
  const lista = Array.isArray(raw.controles) ? raw.controles : [];
  if (lista.length > DRAFT_LIMITS.controles) return null;
  const controles = lista.map(parseControle);
  if (controles.some((c) => c === null)) return null;
  return {
    key: key(raw.key, `r${index}`), nome, nrs: raw.nrs as string[], probabilidade: raw.probabilidade, severidade: raw.severidade,
    selecionado: raw.selecionado, revisado: raw.revisado, riscoOrigemId, origem: o, controles: controles as ControleDraft[],
  };
}

function parseAtividade(raw: unknown, index: number): AtividadeDraft | null {
  if (!isObject(raw)) return null;
  const nome = str(raw.nome, DRAFT_LIMITS.titulo);
  const atividadeOrigemId = idOrNull(raw.atividadeOrigemId);
  const o = origem(raw.origem);
  const categoria = raw.categoria === undefined || raw.categoria === null ? null : str(raw.categoria, DRAFT_LIMITS.titulo);
  if (!nome?.trim() || atividadeOrigemId === undefined || !o || categoria === null && raw.categoria != null) return null;
  const lista = Array.isArray(raw.riscos) ? raw.riscos : [];
  if (lista.length > DRAFT_LIMITS.riscos) return null;
  const riscos = lista.map(parseRisco);
  if (riscos.some((r) => r === null)) return null;
  return { key: key(raw.key, `a${index}`), nome, categoria, atividadeOrigemId, origem: o, riscos: riscos as RiscoDraft[] };
}

export function parseAprDraft(raw: unknown): ParsedDraft {
  if (!isObject(raw)) return BAD;
  const localObra = str(raw.localObra, DRAFT_LIMITS.titulo);
  const responsavel = str(raw.responsavel, DRAFT_LIMITS.titulo);
  const descricaoServico = str(raw.descricaoServico, DRAFT_LIMITS.descricao);
  const equipe = raw.equipe === undefined || raw.equipe === null ? "" : str(raw.equipe, DRAFT_LIMITS.equipe);
  const dataExecucao = raw.dataExecucao === undefined || raw.dataExecucao === null ? "" : str(raw.dataExecucao, 10);
  if (localObra === null || responsavel === null || descricaoServico === null || equipe === null || dataExecucao === null) return BAD;
  if (dataExecucao && !isIsoDate(dataExecucao)) return BAD;
  const obraId = idOrNull(raw.obraId);
  if (obraId === undefined || typeof raw.revisadaPeloAutor !== "boolean") return BAD;
  const lista = Array.isArray(raw.atividades) ? raw.atividades : [];
  if (lista.length > DRAFT_LIMITS.atividades) return BAD;
  const atividades = lista.map(parseAtividade);
  if (atividades.some((a) => a === null)) return BAD;
  const etapa = Number.isInteger(raw.etapaAtual) && (raw.etapaAtual as number) >= 1 && (raw.etapaAtual as number) <= 10 ? (raw.etapaAtual as number) : 1;
  return {
    ok: true,
    draft: {
      id: null, codigo: null, status: "rascunho", obraId, localObra, responsavel, equipe, dataExecucao, descricaoServico,
      etapaAtual: etapa, revisadaPeloAutor: raw.revisadaPeloAutor, atividades: atividades as AtividadeDraft[],
    },
  };
}
