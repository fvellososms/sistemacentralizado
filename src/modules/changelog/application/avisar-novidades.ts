import { moduleEnabled } from "@/config/installation";
import { buildNovidadeNotices, notify } from "@/modules/notifications/server";
import { listActiveUserIds } from "@/modules/users/server";
import { parseChangelog } from "../domain/changelog";
import { listarNovidades } from "./novidades";

/**
 * Sent when the changelog is updated on the main branch: every active person gets one notice per published
 * release. Idempotent (each notice has a key), so running it again does not repeat notices.
 */
export async function avisarNovidadesATodos(texto: string): Promise<{ versoes: number; pessoas: number }> {
  if (!moduleEnabled("novidades")) return { versoes: 0, pessoas: 0 };
  const versoes = parseChangelog(texto);
  const pessoas = await listActiveUserIds();
  for (const id of pessoas) await notify(buildNovidadeNotices(id, versoes));
  return { versoes: buildNovidadeNotices(0, versoes).length, pessoas: pessoas.length };
}

/**
 * Called when the person refreshes the bell: each published release becomes a notice for them, once.
 * Never throws: the bell must keep working even if the changelog cannot be read.
 */
export async function syncNovidades(userId: number): Promise<void> {
  try {
    await notify(buildNovidadeNotices(userId, await listarNovidades()));
  } catch (error) {
    console.warn("Falha ao gerar avisos de novidades:", error);
  }
}
