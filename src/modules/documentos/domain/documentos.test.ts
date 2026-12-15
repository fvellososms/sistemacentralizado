import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { fuzzyMatch, normalizeText } from "./text.ts";
import { canPortal, resolvePortalProfile } from "./permissions.ts";
import { validityOf } from "./validity.ts";
import { firstRevisionNumber, nameWithRevision, nextRevisionNumber } from "./revisions.ts";
import { CHUNK_BYTES, isExpectedChunk, matchesSignature, validateFile } from "./files.ts";
import { complianceOf, growthSeries, missingItems } from "./indicators.ts";
import { parseExpectedCsv, toCsv } from "./csv.ts";
import { checkAlertDays, checkDocumentFields, checkSettings, likePattern, parseId } from "./input.ts";

describe("Portal: search", () => {
  const name = "PARECER TÉCNICO - ÁREA CLASSIFICADA PT-002.pdf";
  it("ignores accents and tolerates typos", () => {
    assert.equal(normalizeText("  Área  TÉCNICA "), "area tecnica");
    assert.ok(fuzzyMatch("pqrecer tec", name));
    assert.ok(fuzzyMatch("area classificada", name));
    assert.ok(!fuzzyMatch("cronograma", name));
  });
  it("does not tolerate a wrong document number", () => {
    assert.ok(!fuzzyMatch("parecer 005", name));
  });
});

describe("Portal: permissions", () => {
  it("gives no access without an active membership", () => {
    assert.equal(resolvePortalProfile(false, null), null);
    assert.equal(resolvePortalProfile(false, { profile: "usuario", active: false }), null);
    assert.equal(resolvePortalProfile(false, { profile: "toString", active: true }), null);
    assert.equal(canPortal(null, "consultar"), false);
  });
  it("lets user and administrator publish, and only the administrator delete", () => {
    assert.ok(canPortal("usuario", "publicar"));
    assert.ok(!canPortal("usuario", "excluir"));
    assert.ok(!canPortal("visualizador", "publicar"));
    assert.ok(canPortal(resolvePortalProfile(true, null), "excluir"));
  });
});

describe("Portal: validity", () => {
  it("separates expired, expiring and valid", () => {
    assert.equal(validityOf(null, "2026-12-14"), "vigente");
    assert.equal(validityOf("2026-12-13", "2026-12-14"), "vencido");
    assert.equal(validityOf("2026-12-14", "2026-12-14"), "a_vencer");
    assert.equal(validityOf("2027-01-13", "2026-12-14", 30), "a_vencer");
    assert.equal(validityOf("2027-01-14", "2026-12-14", 30), "vigente");
  });
});

describe("Portal: revisions", () => {
  it("numbers and names them", () => {
    assert.equal(firstRevisionNumber("PLANTA.pdf"), 1);
    assert.equal(firstRevisionNumber("PLANTA REV.03.pdf"), 3);
    assert.equal(nextRevisionNumber([]), 1);
    assert.equal(nextRevisionNumber([3, 1]), 4);
    assert.equal(nameWithRevision("PLANTA.pdf", 4), "PLANTA REV.04.pdf");
    assert.equal(nameWithRevision("PLANTA REV.03.pdf", 4), "PLANTA REV.04.pdf");
    assert.equal(nameWithRevision("ATA 22.11.24", 2), "ATA 22.11.24 REV.02");
  });
});

describe("Portal: files", () => {
  it("validates name, type and size", () => {
    assert.equal(validateFile({ name: "a.pdf", size: 10 }), null);
    assert.ok(validateFile({ name: "a.exe", size: 10 }));
    assert.ok(validateFile({ name: "../a.pdf", size: 10 }));
    assert.ok(validateFile({ name: "a.pdf", size: 0 }));
    assert.ok(validateFile({ name: "a.pdf", size: 2 * 1024 * 1024 }, { maxMb: 1 }));
    assert.ok(validateFile({ name: "a.zip", size: 10 }, { allowed: ["pdf"] }));
  });
  it("checks that the content matches the extension", () => {
    assert.ok(matchesSignature("a.PDF", new TextEncoder().encode("%PDF-1.7")));
    assert.ok(!matchesSignature("a.pdf", new TextEncoder().encode("MZ......")));
  });
  it("accepts chunks only in order and with the right size", () => {
    const total = CHUNK_BYTES + 100;
    assert.ok(CHUNK_BYTES % (320 * 1024) === 0 && CHUNK_BYTES < 4_500_000);
    assert.ok(isExpectedChunk(0, CHUNK_BYTES, 0, total));
    assert.ok(isExpectedChunk(CHUNK_BYTES, 100, CHUNK_BYTES, total));
    assert.ok(!isExpectedChunk(CHUNK_BYTES, 101, CHUNK_BYTES, total));
    assert.ok(!isExpectedChunk(0, CHUNK_BYTES, CHUNK_BYTES, total));
    assert.ok(!isExpectedChunk(total, 0, total, total));
  });
});

describe("Portal: indicators", () => {
  const items = [
    { subcategoryId: 1, documentId: 10, name: "A" },
    { subcategoryId: 1, documentId: null, name: "B" },
    { subcategoryId: 2, documentId: 99, name: "C" }, // linked document was deleted
  ];
  const documents = [{ id: 10, subcategoryId: 1 }, { id: 11, subcategoryId: 1 }];
  it("counts extras in the goal and deleted documents as missing", () => {
    assert.deepEqual(complianceOf(items, documents), { expected: 4, registered: 2, extras: 1, missing: 2, percent: 50 });
    assert.deepEqual(complianceOf(items, documents, new Set([2])), { expected: 1, registered: 0, extras: 0, missing: 1, percent: 0 });
    assert.deepEqual(missingItems(items, documents).map((i) => i.name), ["B", "C"]);
  });
  it("has no percentage without a goal", () => {
    assert.equal(complianceOf([], []).percent, null);
  });
  it("builds the growth series", () => {
    const dates = ["2025-01-10", "2026-11-30", "2026-12-14"];
    const year = growthSeries(dates, "ano", "2026-12-14");
    assert.equal(year.length, 12);
    assert.deepEqual(year.at(-1), { key: "2026-12", added: 1, total: 3 });
    assert.equal(year[0].total, 1);
    assert.equal(growthSeries(dates, "semana", "2026-12-14").length, 7);
    assert.equal(growthSeries(dates, "maximo", "2026-12-14")[0].key, "2025-01");
    assert.deepEqual(growthSeries([], "maximo", "2026-12-14"), [{ key: "2026-12", added: 0, total: 0 }]);
  });
});

describe("Portal: CSV", () => {
  it("neutralizes formulas and quotes values", () => {
    assert.equal(toCsv([["=1+1", "a;b"]]), "﻿'=1+1;\"a;b\"");
  });
  it("reads the expected list", () => {
    const { rows, errors } = parseExpectedCsv('﻿Categoria;Subcategoria;Nome\r\nApoio;Manual;"Guia; parte 1"\r\nAPOIO;manual;"guia; parte 1"\r\nApoio;Manual;"Guia; parte 1"\r\nApoio;;x\r\n\r\n');
    assert.equal(rows[0].name, "Guia; parte 1");
    assert.equal(rows.length, 1);
    assert.equal(errors.length, 1);
    assert.equal(parseExpectedCsv("a;b\n1;2").errors.length, 1);
  });
});

describe("Portal: input", () => {
  it("validates document fields", () => {
    const ok = checkDocumentFields({ name: " Planta ", subcategoryId: "3", expiresOn: "" });
    assert.deepEqual(ok, { ok: true, value: { name: "Planta", subcategoryId: 3, description: "", expiresOn: null } });
    assert.equal(checkDocumentFields({ name: "a", subcategoryId: 3, expiresOn: "2026-02-30" }).ok, false);
    assert.equal(checkDocumentFields({ name: "a" }).ok, false);
    assert.equal(checkDocumentFields(null).ok, false);
  });
  it("validates settings, ids and search terms", () => {
    assert.equal(checkSettings({ enabled: true, maxFileMb: 100, allowedExtensions: ["pdf"] }).ok, true);
    assert.equal(checkSettings({ enabled: true, maxFileMb: 100, allowedExtensions: ["exe"] }).ok, false);
    assert.equal(checkSettings({ enabled: "sim", maxFileMb: 100, allowedExtensions: ["pdf"] }).ok, false);
    assert.equal(checkAlertDays(0).ok, false);
    assert.equal(parseId("5abc"), null);
    assert.equal(parseId(-1), null);
    assert.equal(likePattern("100%_a"), "%100\\%\\_a%");
  });
});
