/**
 * Vocabulary shared by the SST knowledge base and the APR (shared kernel): levels, control types and their labels.
 * Pure types and labels: no React, no database.
 */

export type TipoControle = "eliminacao" | "substituicao" | "engenharia" | "administrativo" | "epi";
export type Probabilidade = "baixa" | "media" | "alta";
export type Severidade = "leve" | "moderada" | "grave";
export type Relevancia = "alta" | "possivel" | "baixa";

export const TIPO_CONTROLE_LABEL: Record<TipoControle, string> = {
  eliminacao: "Eliminação",
  substituicao: "Substituição",
  engenharia: "Controle de engenharia",
  administrativo: "Administrativo",
  epi: "EPI",
};

/** Hierarchy of controls: the most effective measures first. */
export const TIPO_CONTROLE_ORDEM: TipoControle[] = ["eliminacao", "substituicao", "engenharia", "administrativo", "epi"];

export const PROBABILIDADE_LABEL: Record<Probabilidade, string> = {
  baixa: "Baixa",
  media: "Média",
  alta: "Alta",
};

export const SEVERIDADE_LABEL: Record<Severidade, string> = {
  leve: "Leve",
  moderada: "Moderada",
  grave: "Grave",
};

export function isProbabilidade(v: unknown): v is Probabilidade {
  return v === "baixa" || v === "media" || v === "alta";
}

export function isSeveridade(v: unknown): v is Severidade {
  return v === "leve" || v === "moderada" || v === "grave";
}

export function isTipoControle(v: unknown): v is TipoControle {
  return typeof v === "string" && (TIPO_CONTROLE_ORDEM as string[]).includes(v);
}
