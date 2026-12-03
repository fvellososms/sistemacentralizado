import { listarNovidades } from "@/modules/changelog/server";
import { buildNovidadeNotices } from "../domain/triggers";
import { notify } from "./notifications";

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
