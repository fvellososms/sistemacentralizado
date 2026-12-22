import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildNcNotificationEmail, numeroNc, type NcNotificationData } from "./nc-notification.ts";
import { NC_FOTO_MAX_BYTES, parseImageDataUrl, validateNaoConformidade } from "./non-conformities.ts";

const PNG_1PX =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const nc: NcNotificationData = {
  id: 7,
  projectId: 1,
  projectName: "Residencial Aurora",
  tipo: "sst",
  grau: "grave",
  dataOcorrencia: "2026-10-25",
  localObra: "Bloco A · 5º pavimento",
  requisitoViolado: "NR-18, item 18.13.1",
  titulo: "Abertura de poço sem guarda-corpo",
  descricao: "Poço de ventilação aberto sem proteção coletiva <urgente>.",
  responsavelNome: "Eng. Roberto Albuquerque",
  responsavelEmail: " roberto@exemplo.com.br ",
  prazo: "2026-10-28",
};

describe("NC notification e-mail", () => {
  it("formats the NC number", () => {
    assert.equal(numeroNc(7), "OM-0007");
    assert.equal(numeroNc(12345), "OM-12345");
  });

  it("addresses the manager with every NC detail", () => {
    const msg = buildNcNotificationEmail(nc);
    assert.equal(msg.to, "roberto@exemplo.com.br");
    assert.equal(msg.subject, "Oportunidade de melhoria OM-0007 – Abertura de poço sem guarda-corpo");
    assert.match(msg.text, /^Prezado\(a\) Eng\. Roberto Albuquerque,/);
    for (const trecho of [
      "Um colaborador da equipe encontrou uma oportunidade de melhoria \"Abertura de poço sem guarda-corpo\" na Bloco A · 5º pavimento, da obra Residencial Aurora, e identificou a necessidade de uma alteração até 28/10/2026 para que fique em conformidade com o requisito NR-18, item 18.13.1.",
      "Grau: Grave",
      "Data da ocorrência: 25/10/2026",
      "Tipo: Segurança do trabalho (SST)",
      nc.descricao,
      "Atenciosamente,",
    ]) {
      assert.ok(msg.text.includes(trecho), `texto deveria conter "${trecho}"`);
    }
    assert.deepEqual(msg.attachments, []);
    assert.ok(!msg.text.includes("anexo"));
  });

  it("names who registered the OM when it is known", () => {
    const msg = buildNcNotificationEmail({ ...nc, registradoPor: "Ana Souza" });
    assert.ok(msg.text.includes("Ana Souza encontrou uma oportunidade de melhoria"));
    assert.ok(buildNcNotificationEmail(nc).text.includes("Um colaborador da equipe encontrou uma oportunidade"));
  });

  it("escapes user content in the HTML body", () => {
    const { html } = buildNcNotificationEmail(nc);
    assert.ok(html.includes("&lt;urgente&gt;"));
    assert.ok(!html.includes("<urgente>"));
  });

  it("attaches the photo and shows it inline", () => {
    const msg = buildNcNotificationEmail({ ...nc, fotoUrl: PNG_1PX }, "Qualidade FVelloso");
    assert.equal(msg.attachments.length, 1);
    const [anexo] = msg.attachments;
    assert.equal(anexo.filename, "OM-0007.png");
    assert.equal(anexo.contentType, "image/png");
    assert.ok(msg.html.includes(`cid:${anexo.cid}`));
    assert.ok(msg.text.includes("Segue em anexo o registro fotográfico"));
    assert.ok(msg.text.includes("Qualidade FVelloso"));
  });
});

describe("NC photo rules", () => {
  it("parses supported image data URLs", () => {
    const foto = parseImageDataUrl(PNG_1PX);
    assert.equal(foto?.mimeType, "image/png");
    assert.ok(foto && foto.bytes > 0);
    assert.equal(parseImageDataUrl("data:text/plain;base64,aGVsbG8="), null);
    assert.equal(parseImageDataUrl("https://exemplo.com/foto.jpg"), null);
  });

  it("accepts an NC without photo or with a valid photo", () => {
    const { id: _id, ...input } = nc;
    assert.equal(validateNaoConformidade({ ...input, fotoUrl: null }, "2026-10-26").isValid, true);
    assert.equal(validateNaoConformidade({ ...input, fotoUrl: PNG_1PX }, "2026-10-26").isValid, true);
  });

  it("rejects non-image and oversized photos", () => {
    const { id: _id, ...input } = nc;
    const invalida = validateNaoConformidade({ ...input, fotoUrl: "data:application/pdf;base64,AAAA" }, "2026-10-26");
    assert.ok(invalida.errors.fotoUrl);
    const grande = "data:image/jpeg;base64," + "A".repeat(Math.ceil((NC_FOTO_MAX_BYTES * 4) / 3) + 8);
    assert.match(validateNaoConformidade({ ...input, fotoUrl: grande }, "2026-10-26").errors.fotoUrl ?? "", /5 MB/);
  });
});

describe("OM e-mail with several responsibles", () => {
  const base = {
    id: 42,
    projectId: 1,
    projectName: "Obra X",
    tipo: "sst" as const,
    grau: "media" as const,
    dataOcorrencia: "2026-10-20",
    localObra: "Bloco A",
    requisitoViolado: "NR-18",
    titulo: "Guarda-corpo solto",
    descricao: "Guarda-corpo solto no 3º pavimento.",
    responsavelNome: "Ana",
    responsavelEmail: "ana@empresa.com",
    prazo: "2026-10-28",
  };

  it("sends to every responsible and greets them together", () => {
    const msg = buildNcNotificationEmail({
      ...base,
      responsaveis: [
        { nome: "Ana", email: "ana@empresa.com" },
        { nome: "Bruno", email: "bruno@empresa.com" },
      ],
    });
    assert.equal(msg.to, "ana@empresa.com, bruno@empresa.com");
    assert.match(msg.text, /^Prezados\(as\) Ana e Bruno,/m);
  });

  it("keeps the single-responsible greeting when there is only one", () => {
    const msg = buildNcNotificationEmail({ ...base });
    assert.equal(msg.to, "ana@empresa.com");
    assert.match(msg.text, /^Prezado\(a\) Ana,/m);
  });
});
