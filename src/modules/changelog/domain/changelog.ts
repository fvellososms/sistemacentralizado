/**
 * Reads CHANGELOG.md (Keep a Changelog) into releases for the "Novidades" screen. Pure: no file access here.
 */

export interface ChangelogSection {
  titulo: string; // Adicionado, Alterado, Segurança, Atenção...
  itens: string[];
}

export interface ChangelogRelease {
  titulo: string; // "Não lançado" or the date/version as written in the file
  data: string | null; // YYYY-MM-DD when the title is a date
  nome: string | null; // optional name written after the date: "## [2026-11-26] Nome da versão"
  naoLancado: boolean;
  secoes: ChangelogSection[];
}

const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const NAO_LANCADO = /n[ãa]o lan[çc]ado/i;
/** Sections for the team only: kept in the file, never shown to users. */
const SECAO_TECNICA = /^t[ée]cnic[oa]$/i;

/** Markdown to plain text, without the commit hashes that the file keeps for the team. */
export function plainText(texto: string): string {
  return texto
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .replace(/\s*\((?:[0-9a-f]{7,40}(?:, ?)?)+\)\s*$/, "")
    .trim();
}

export function parseChangelog(markdown: string): ChangelogRelease[] {
  const releases: ChangelogRelease[] = [];
  let release: ChangelogRelease | null = null;
  let section: ChangelogSection | null = null;

  for (const line of markdown.split(/\r?\n/)) {
    const versao = /^##\s+\[(.+?)\](.*)$/.exec(line);
    if (versao) {
      const titulo = versao[1].trim();
      const nome = versao[2].replace(/^[\s\-–—:·]+/, "").trim();
      release = { titulo, data: DATA_ISO.test(titulo) ? titulo : null, nome: nome || null, naoLancado: NAO_LANCADO.test(titulo), secoes: [] };
      releases.push(release);
      section = null;
      continue;
    }
    if (!release) continue; // introduction before the first release

    const titulo = /^###\s+(.+)$/.exec(line);
    if (titulo) {
      section = { titulo: titulo[1].trim(), itens: [] };
      release.secoes.push(section);
      continue;
    }
    if (!section) continue;

    const item = /^\s*[-*]\s+(.*)$/.exec(line);
    if (item) {
      section.itens.push(plainText(item[1]));
      continue;
    }
    // Continuation line of the previous item (indented, as the file wraps long entries).
    if (/^\s+\S/.test(line) && section.itens.length) {
      section.itens[section.itens.length - 1] += ` ${plainText(line)}`;
    }
  }

  return releases.map((r) => ({ ...r, secoes: r.secoes.filter((s) => s.itens.length > 0 && !SECAO_TECNICA.test(s.titulo)) }));
}
