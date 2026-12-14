import { normalizeText } from "./text.ts";

function cell(value: unknown): string {
  let s = value == null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // spreadsheets would run it as a formula
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV for Excel in pt-BR: `;` separator, CRLF, UTF-8 BOM. */
export const toCsv = (rows: readonly unknown[][]) => "﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n");

function parseRows(text: string, separator: string): string[][] {
  const rows: string[][] = [[]];
  let value = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { value += '"'; i++; }
      else if (c === '"') quoted = false;
      else value += c;
    } else if (c === '"' && value === "") quoted = true;
    else if (c === separator) { rows[rows.length - 1].push(value); value = ""; }
    else if (c === "\n") { rows[rows.length - 1].push(value); value = ""; rows.push([]); }
    else if (c !== "\r") value += c;
  }
  rows[rows.length - 1].push(value);
  return rows;
}

export interface ExpectedRow {
  category: string;
  subcategory: string;
  name: string;
}

export const MAX_IMPORT_ROWS = 5000;

/** Reads the expected list: columns categoria;subcategoria;nome. Repeated lines are ignored. */
export function parseExpectedCsv(text: string): { rows: ExpectedRow[]; errors: string[] } {
  const clean = text.replace(/^﻿/, "");
  const header = clean.split(/\r?\n/, 1)[0];
  const [head, ...lines] = parseRows(clean, header.includes(";") ? ";" : ",");
  const columns = head.map(normalizeText);
  const indexes = ["categoria", "subcategoria", "nome"].map((c) => columns.indexOf(c));
  if (indexes.includes(-1)) return { rows: [], errors: ["A primeira linha deve ter as colunas categoria, subcategoria e nome."] };
  if (lines.length > MAX_IMPORT_ROWS + 1) return { rows: [], errors: [`Envie no máximo ${MAX_IMPORT_ROWS} linhas por vez.`] };

  const rows: ExpectedRow[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  lines.forEach((line, i) => {
    if (line.every((v) => !v.trim())) return;
    const [category, subcategory, name] = indexes.map((index) => (line[index] ?? "").trim());
    if (!category || !subcategory || !name) return void errors.push(`Linha ${i + 2}: preencha categoria, subcategoria e nome.`);
    if (category.length > 120 || subcategory.length > 120 || name.length > 200)
      return void errors.push(`Linha ${i + 2}: texto longo demais.`);
    const key = [category, subcategory, name].map(normalizeText).join("|");
    if (seen.has(key)) return;
    seen.add(key);
    rows.push({ category, subcategory, name });
  });
  return { rows, errors };
}
