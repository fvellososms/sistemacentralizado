import { moduleEnabled } from "@/config/installation";
import { parseChangelog, type ChangelogRelease } from "../domain/changelog";
import { lerChangelog } from "../infrastructure/changelog-file";

/** The releases for the "Novidades" screen; an unreadable file shows an empty list instead of an error. */
export async function listarNovidades(): Promise<ChangelogRelease[]> {
  if (!moduleEnabled("novidades")) return []; // the changelog is the history of the FVelloso system
  const texto = await lerChangelog();
  return texto === null ? [] : parseChangelog(texto);
}
