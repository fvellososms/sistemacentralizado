import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const FOLDER = join(import.meta.dirname, "..", "..", "drizzle", "migrations");
const withoutComments = (sql: string) => sql.replace(/--[^\n]*/g, "");

describe("Migrações", () => {
  const files = readdirSync(FOLDER).filter((f) => f.endsWith(".sql")).sort();

  it("existem arquivos de migração", () => {
    assert.ok(files.length >= 22);
  });

  it("só montam a estrutura: um banco novo nasce vazio, sem dados de nenhuma empresa ou pessoa", () => {
    for (const file of files) {
      const sql = withoutComments(readFileSync(join(FOLDER, file), "utf8"));
      assert.doesNotMatch(sql, /\bINSERT\s+INTO\b/i, `${file} insere dados; coloque-os em drizzle/seeds`);
    }
  });

  it("não citam e-mails de pessoas", () => {
    for (const file of files) {
      const sql = withoutComments(readFileSync(join(FOLDER, file), "utf8"));
      assert.doesNotMatch(sql, /[\w.+-]+@[\w-]+\.[\w.]+/, `${file} contém um e-mail`);
    }
  });
});
