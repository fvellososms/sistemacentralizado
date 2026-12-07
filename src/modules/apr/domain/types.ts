/**
 * Types of the APR (Análise Preliminar de Riscos): the draft the wizard edits, the saved APR and the list filters.
 * The shared vocabulary (probabilidade, severidade, tipo de controle...) comes from shared/sst.
 */

import type { Probabilidade, Relevancia, Severidade, TipoControle } from "../../../shared/sst/vocabulary.ts";

export type Perfil = "colaborador" | "admin_sst" | "aprovador";
export type AprStatus = "rascunho" | "aguardando_aprovacao" | "aprovada" | "reprovada";
export type Origem = "base" | "manual";

export const STATUS_LABEL: Record<AprStatus, string> = {
  rascunho: "Rascunho",
  aguardando_aprovacao: "Aguardando aprovação",
  aprovada: "Aprovada",
  reprovada: "Reprovada / devolvida",
};

export const PERFIL_LABEL: Record<Perfil, string> = {
  colaborador: "Colaborador",
  admin_sst: "Administrador SST",
  aprovador: "Aprovador",
};

// ---------------------------------------------------------------------------
// Estruturas usadas pelo wizard (estado do cliente e payload da API)
// ---------------------------------------------------------------------------
export interface ControleDraft {
  key: string;
  nome: string;
  tipoControle: TipoControle;
  obrigatorio: boolean;
  selecionado: boolean;
  justificativa?: string;
  controleOrigemId: number | null;
  origem: Origem;
}

export interface RiscoDraft {
  key: string;
  nome: string;
  nrs: string[];
  probabilidade: Probabilidade;
  severidade: Severidade;
  /** Risco incluído na APR (aplicável à situação da obra). */
  selecionado: boolean;
  /** Usuário avaliou a sugestão. */
  revisado: boolean;
  riscoOrigemId: number | null;
  origem: Origem;
  controles: ControleDraft[];
}

export interface AtividadeDraft {
  key: string;
  nome: string;
  categoria: string | null;
  atividadeOrigemId: number | null;
  origem: Origem;
  relevancia?: Relevancia;
  riscos: RiscoDraft[];
}

export interface AprDraft {
  id: number | null;
  codigo: string | null;
  status: AprStatus;
  obraId: number | null;
  localObra: string;
  responsavel: string;
  equipe: string;
  dataExecucao: string;
  descricaoServico: string;
  etapaAtual: number;
  revisadaPeloAutor: boolean;
  atividades: AtividadeDraft[];
  motivoReprovacao?: string | null;
}

export function novaKey(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

/** An APR as saved: the draft plus the data the screens and the PDF show. */
export interface AprCompleta extends AprDraft {
  id: number;
  codigo: string;
  obraNome: string | null;
  obraCodigo: string | null;
  autorNome: string | null;
  autorId: number | null;
  aprovadorNome: string | null;
  criadoEm: string;
  atualizadoEm: string;
  submetidoEm: string | null;
  aprovadoEm: string | null;
}

export interface FiltrosApr {
  obraId?: number;
  status?: AprStatus;
  atividade?: string;
  de?: string;
  ate?: string;
  q?: string;
}
