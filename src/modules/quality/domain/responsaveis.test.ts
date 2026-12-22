import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MAX_RESPONSAVEIS,
  emailsDosResponsaveis,
  nomesDosResponsaveis,
  normalizarResponsaveis,
  validarResponsaveis,
} from "./responsaveis.ts";

describe("normalizarResponsaveis", () => {
  it("usa o responsável único quando não há lista", () => {
    assert.deepEqual(normalizarResponsaveis({ responsavelNome: " Ana ", responsavelEmail: "ANA@Empresa.com " }), [
      { nome: "Ana", email: "ana@empresa.com" },
    ]);
  });

  it("remove linhas vazias e e-mails repetidos, mantendo a ordem", () => {
    const lista = normalizarResponsaveis({
      responsaveis: [
        { nome: "Ana", email: "ana@x.com" },
        { nome: "", email: "" },
        { nome: "Ana de novo", email: "ANA@x.com" },
        { nome: "Bruno", email: "bruno@x.com" },
      ],
    });
    assert.deepEqual(lista, [
      { nome: "Ana", email: "ana@x.com" },
      { nome: "Bruno", email: "bruno@x.com" },
    ]);
  });
});

describe("validarResponsaveis", () => {
  it("aceita uma ou mais pessoas com nome e e-mail válidos", () => {
    assert.equal(validarResponsaveis([{ nome: "Ana", email: "ana@x.com" }]), null);
    assert.equal(validarResponsaveis([{ nome: "Ana", email: "ana@x.com" }, { nome: "Bruno", email: "bruno@x.com" }]), null);
  });

  it("recusa lista vazia, nome ou e-mail faltando, e e-mail inválido", () => {
    assert.match(validarResponsaveis([]) ?? "", /Informe o responsável/);
    assert.match(validarResponsaveis([{ nome: "", email: "ana@x.com" }]) ?? "", /nome de cada responsável/);
    assert.match(validarResponsaveis([{ nome: "Ana", email: "" }]) ?? "", /e-mail de cada responsável/);
    assert.match(validarResponsaveis([{ nome: "Ana", email: "ana.x.com" }]) ?? "", /E-mail inválido/);
  });

  it("recusa mais responsáveis que o limite", () => {
    const muitos = Array.from({ length: MAX_RESPONSAVEIS + 1 }, (_, i) => ({ nome: `P${i}`, email: `p${i}@x.com` }));
    assert.match(validarResponsaveis(muitos) ?? "", /no máximo/);
  });
});

describe("nomes e e-mails", () => {
  it("nomes por extenso e lista de e-mails", () => {
    const lista = [
      { nome: "Ana", email: "ana@x.com" },
      { nome: "Bruno", email: "bruno@x.com" },
      { nome: "Carla", email: "carla@x.com" },
    ];
    assert.equal(nomesDosResponsaveis(lista), "Ana, Bruno e Carla");
    assert.equal(nomesDosResponsaveis([lista[0], lista[1]]), "Ana e Bruno");
    assert.equal(nomesDosResponsaveis([lista[0]]), "Ana");
    assert.deepEqual(emailsDosResponsaveis(lista), ["ana@x.com", "bruno@x.com", "carla@x.com"]);
  });
});
