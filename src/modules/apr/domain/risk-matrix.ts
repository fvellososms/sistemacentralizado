import type { Probabilidade, Severidade } from "../../../shared/sst/vocabulary.ts";

export type NivelRisco = "baixo" | "moderado" | "alto" | "critico";

const P: Record<Probabilidade, number> = { baixa: 1, media: 2, alta: 3 };
const S: Record<Severidade, number> = { leve: 1, moderada: 2, grave: 3 };

/**
 * Matriz 3x3: produto probabilidade x severidade (RN07).
 * - v <= 2: Baixo (I)
 * - 3 <= v <= 4: Moderado (II)
 * - 5 <= v <= 6: Alto (III)
 * - v == 9: Crítico (IV)
 */
export function calcularNivel(prob: Probabilidade, sev: Severidade): NivelRisco {
  const v = P[prob] * S[sev];
  if (v <= 2) return "baixo";
  if (v <= 4) return "moderado";
  if (v <= 6) return "alto";
  return "critico";
}

export const NIVEL_LABEL: Record<NivelRisco, string> = {
  baixo: "Baixo",
  moderado: "Moderado",
  alto: "Alto",
  critico: "Crítico",
};

/** Textual symbol, so the level does not depend on color alone (accessibility). */
export const NIVEL_SIMBOLO: Record<NivelRisco, string> = {
  baixo: "I",
  moderado: "II",
  alto: "III",
  critico: "IV",
};
