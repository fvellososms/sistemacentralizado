/**
 * Types of the SST knowledge base (activities, risks and control measures). The shared vocabulary
 * (levels, control types, labels) lives in shared because the APR uses it too.
 */

import type { Probabilidade, Relevancia, Severidade, TipoControle } from "../../../shared/sst/vocabulary.ts";

export * from "../../../shared/sst/vocabulary.ts";

export interface SugestaoAtividade {
  id: number;
  nome: string;
  categoria: string | null;
  descricao: string | null;
  score: number;
  relevancia: Relevancia;
  termosCorrespondentes: string[];
  qtdRiscos: number;
}

export interface BuscaResposta {
  sugestoes: SugestaoAtividade[];
  melhorScore: number;
  satisfatoria: boolean;
  trechos: string[];
  interpretadoPorIa: boolean;
}

export interface RiscoBase {
  id: number;
  nome: string;
  descricao: string | null;
  probabilidade: Probabilidade;
  severidade: Severidade;
  nrs: string[];
  controles: {
    id: number;
    nome: string;
    descricao: string | null;
    tipoControle: TipoControle;
    obrigatorio: boolean;
  }[];
}
