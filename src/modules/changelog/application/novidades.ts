import { parseChangelog, type ChangelogRelease } from "../domain/changelog";
import { lerChangelog } from "../infrastructure/changelog-file";

/** The releases for the "Novidades" screen; an unreadable file shows an empty list instead of an error. */
export async function listarNovidades(): Promise<ChangelogRelease[]> {
  const texto = await lerChangelog();
  return texto === null ? [] : parseChangelog(texto);
}
