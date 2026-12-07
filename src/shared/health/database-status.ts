/**
 * What the person is told when the system cannot reach its data. Several lists fall back to "empty" when the
 * database fails (so the screen keeps working); this is the warning that says why they look empty.
 * Pure rules: the banner component only fetches /api/health and shows the result.
 */

export type DatabaseStatus = "ok" | "banco" | "erro" | "offline";

/** How often the open screen checks again (and when the window gets focus back). */
export const DATABASE_STATUS_POLL_MS = 60_000;

/** `health` is the answer of GET /api/health, or null when the request itself failed (no connection). */
export function statusFromHealth(health: { httpStatus: number; database?: unknown } | null): DatabaseStatus {
  if (!health) return "offline";
  if (health.httpStatus >= 200 && health.httpStatus < 300) return "ok";
  return health.database === "indisponivel" ? "banco" : "erro";
}

export const DATABASE_STATUS_MESSAGES: Record<Exclude<DatabaseStatus, "ok">, { title: string; text: string }> = {
  banco: {
    title: "Banco de dados indisponível",
    text: "Não foi possível acessar o banco de dados agora. Listas e informações podem aparecer vazias ou desatualizadas, e o que você salvar pode não ser gravado. Tente de novo em alguns minutos.",
  },
  erro: {
    title: "Problema no banco de dados",
    text: "O banco de dados respondeu com erro. Algumas informações podem não aparecer. Se continuar assim, avise o administrador.",
  },
  offline: {
    title: "Sem conexão com o servidor",
    text: "Não foi possível falar com o sistema. Verifique sua internet: as informações na tela podem estar desatualizadas.",
  },
};
