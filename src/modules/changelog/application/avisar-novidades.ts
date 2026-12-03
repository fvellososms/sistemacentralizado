import { buildNovidadeNotices } from "@/modules/notifications/domain/triggers";
import { notify } from "@/modules/notifications/server";
import { parseChangelog } from "../domain/changelog";
import { defaultUserRepository } from "@/modules/users/infrastructure/user-repository";

/**
 * Sent when the changelog is updated on the main branch: every active person gets one notice per published
 * release. Idempotent (each notice has a key), so running it again does not repeat notices.
 */
export async function avisarNovidadesATodos(texto: string): Promise<{ versoes: number; pessoas: number }> {
  const versoes = parseChangelog(texto);
  const pessoas = (await defaultUserRepository.list()).filter((u) => u.active).map((u) => u.id);
  for (const id of pessoas) await notify(buildNovidadeNotices(id, versoes));
  return { versoes: buildNovidadeNotices(0, versoes).length, pessoas: pessoas.length };
}
