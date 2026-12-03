import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseChangelog, plainText } from "./changelog.ts";

const ARQUIVO = `# Changelog

Introdução que não é uma versão.

## [Não lançado]

### Adicionado
- Checklists: criar um **modelo** colando o CSV. Veja \`CHANGELOG.md\`. (e509a16)
- Sino com avisos para gestores, com texto longo
  que continua na linha seguinte. (a27f854)

### Atenção
- A migração 0019 ainda não foi aplicada.

## [2026-11-26] Versão Azul

### Segurança
- Next.js atualizado de 16.4.3 para 16.4.6. (987b8d0)

### Alterado

## [2026-10-16]

### Adicionado
- [Persistência](docs/x.md) em PostgreSQL. (86857f3)
`;

describe("CHANGELOG para a tela Novidades", () => {
  const versoes = parseChangelog(ARQUIVO);

  it("separa as versões na ordem do arquivo, ignorando a introdução", () => {
    assert.deepEqual(versoes.map((v) => v.titulo), ["Não lançado", "2026-11-26", "2026-10-16"]);
  });

  it("lê o nome escrito depois da data", () => {
    assert.equal(versoes[0].nome, null);
    assert.equal(versoes[1].nome, "Versão Azul");
    assert.equal(versoes[1].data, "2026-11-26");
    assert.equal(parseChangelog("## [2026-12-04] — Nome com travessão\n### Novidades\n- x\n")[0].nome, "Nome com travessão");
  });

  it("identifica a data e a seção 'não lançado'", () => {
    assert.equal(versoes[0].naoLancado, true);
    assert.equal(versoes[0].data, null);
    assert.equal(versoes[1].naoLancado, false);
    assert.equal(versoes[1].data, "2026-11-26");
  });

  it("guarda os itens de cada seção, sem marcação e sem hashes", () => {
    const adicionado = versoes[0].secoes[0];
    assert.equal(adicionado.titulo, "Adicionado");
    assert.equal(adicionado.itens[0], "Checklists: criar um modelo colando o CSV. Veja CHANGELOG.md.");
    assert.equal(adicionado.itens[1], "Sino com avisos para gestores, com texto longo que continua na linha seguinte.");
  });

  it("descarta seções vazias e converte links em texto", () => {
    assert.deepEqual(versoes[1].secoes.map((s) => s.titulo), ["Segurança"]);
    assert.equal(versoes[2].secoes[0].itens[0], "Persistência em PostgreSQL.");
  });

  it("arquivo vazio ou sem versões não quebra", () => {
    assert.deepEqual(parseChangelog(""), []);
    assert.deepEqual(parseChangelog("# Só título\n"), []);
  });

  it("seção Técnico fica no arquivo, mas não é entregue à tela", () => {
    const comTecnico = parseChangelog("## [2026-12-04]\n\n### Novidades\n- Algo novo\n\n### Técnico\n- Migração 0019\n");
    assert.deepEqual(comTecnico[0].secoes.map((s) => s.titulo), ["Novidades"]);
  });

  it("plainText remove marcação e hash do commit", () => {
    assert.equal(plainText("Texto **forte** (abc1234, def5678)"), "Texto forte");
  });
});
