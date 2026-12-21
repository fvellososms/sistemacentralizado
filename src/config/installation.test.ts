import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { brandLine, buildInstallation, colorsFrom, companyLine, mainAdminEmail, reportRecipientName, themeCss } from "./installation.ts";

describe("Installation: FVelloso (default)", () => {
  const fv = buildInstallation({});
  it("keeps every value the system always showed", () => {
    assert.equal(fv.kind, "fvelloso");
    assert.equal(fv.brand.name, "FVelloso SMS");
    assert.equal(brandLine(fv.brand), "FVelloso SMS · Consultoria em SMS");
    assert.equal(companyLine(fv.brand), "FVelloso Consultoria em SMS");
    assert.equal(fv.brand.credit, "Desenvolvido por FVelloso Consultoria em SMS");
    assert.equal(fv.brand.pageTitle, "Sistema de Gestão Centralizada");
    assert.equal(fv.colors.accent, "#1372B9");
    assert.equal(fv.colors.pdfBrand, "#1471B8");
    assert.deepEqual(fv.modules, { "plano-acao": true, novidades: true, eso: true });
    assert.equal(mainAdminEmail({}), "fvellososms@gmail.com");
    assert.equal(reportRecipientName({}), "Fábio");
  });
  it("ignores the customer's variables unless the mode is cliente", () => {
    assert.equal(buildInstallation({ NEXT_PUBLIC_MARCA_NOME: "Outra" }).brand.name, "FVelloso SMS");
  });
});

describe("Installation: cliente", () => {
  const cliente = (env: Record<string, string>) => buildInstallation({ NEXT_PUBLIC_INSTALACAO: "cliente", ...env });

  it("inherits nothing of FVelloso", () => {
    const c = cliente({});
    assert.equal(JSON.stringify(c).toLowerCase().includes("velloso"), false);
    assert.equal(c.mainAdminEmail, "");
    assert.equal(c.brand.credit, null);
    assert.equal(c.brand.logo, null);
  });
  it("takes name, company, slogan and logo from the variables", () => {
    const c = cliente({ NEXT_PUBLIC_MARCA_NOME: "Obra Segura", NEXT_PUBLIC_MARCA_SLOGAN: "Engenharia", NEXT_PUBLIC_MARCA_LOGO: "/marca/logo.png" });
    assert.equal(c.brand.name, "Obra Segura");
    assert.equal(c.brand.company, "Obra Segura");
    assert.equal(brandLine(c.brand), "Obra Segura · Engenharia");
    assert.equal(companyLine(c.brand), "Obra Segura Engenharia");
    assert.equal(c.brand.logo, "/marca/logo.png");
    assert.equal(c.brand.documentLogo, "/marca/logo.png");
    assert.equal(c.brand.pageTitle, "Obra Segura");
  });
  it("accepts only a path or an https address as logo", () => {
    assert.equal(cliente({ NEXT_PUBLIC_MARCA_LOGO: "javascript:alert(1)" }).brand.logo, null);
    assert.equal(cliente({ NEXT_PUBLIC_MARCA_LOGO: "http://x.com/a.png" }).brand.logo, null);
    assert.equal(cliente({ NEXT_PUBLIC_MARCA_LOGO: "https://x.com/a.png" }).brand.logo, "https://x.com/a.png");
  });
  it("derives every shade from one valid color, and ignores an invalid one", () => {
    const c = cliente({ NEXT_PUBLIC_MARCA_COR: "#12ab34" });
    assert.equal(c.colors.accent, "#12AB34");
    assert.match(c.colors.accentHover, /^#[0-9A-F]{6}$/);
    assert.notEqual(c.colors.accentHover, c.colors.accent);
    assert.deepEqual(colorsFrom("#000000").accentLight, "#333333");
    assert.equal(cliente({ NEXT_PUBLIC_MARCA_COR: "azul" }).colors.accent, "#1372B9");
  });
  it("starts with FVelloso's own modules off, and the others can be switched", () => {
    assert.deepEqual(cliente({}).modules, { "plano-acao": false, novidades: false, eso: true });
    assert.deepEqual(cliente({ NEXT_PUBLIC_MODULOS_LIGADOS: "novidades", NEXT_PUBLIC_MODULOS_DESLIGADOS: "ESO" }).modules, { "plano-acao": false, novidades: true, eso: false });
  });
  it("has no recipient name by default", () => {
    assert.equal(reportRecipientName({ RELATORIO_SEMANAL_NOME: "  Maria " }), "Maria");
    assert.equal(cliente({}).reportRecipientName, "");
  });
});

describe("Installation: main administrator", () => {
  it("can be replaced by ADMIN_PRINCIPAL_EMAIL", () => {
    assert.equal(mainAdminEmail({ ADMIN_PRINCIPAL_EMAIL: " dono@empresa.com " }), "dono@empresa.com");
  });
});

describe("Installation: theme", () => {
  it("does not touch the colors of FVelloso, nor of a customer without a color", () => {
    assert.equal(themeCss(buildInstallation({})), "");
    assert.equal(themeCss(buildInstallation({ NEXT_PUBLIC_INSTALACAO: "cliente" })), "");
  });
  it("replaces all the accent tokens with the customer's color", () => {
    const css = themeCss(buildInstallation({ NEXT_PUBLIC_INSTALACAO: "cliente", NEXT_PUBLIC_MARCA_COR: "#12AB34" }));
    assert.match(css, /^html:root\{--color-marca:#12AB34;/);
    for (const token of ["hover", "claro", "escuro", "realce", "suave", "ativo"]) assert.ok(css.includes(`--color-marca-${token}:#`), token);
  });
});
