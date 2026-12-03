import { readFile } from "node:fs/promises";
import path from "node:path";

/** Returns the text of CHANGELOG.md at the project root, or null when it cannot be read. */
export async function lerChangelog(): Promise<string | null> {
  try {
    return await readFile(path.join(process.cwd(), "CHANGELOG.md"), "utf8");
  } catch (error) {
    console.warn("Não foi possível ler o CHANGELOG.md:", error);
    return null;
  }
}
