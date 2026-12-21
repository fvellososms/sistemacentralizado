import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { escapeHtml } from "./html.ts";

describe("escapeHtml", () => {
  it("escapes the characters that change HTML", () => {
    assert.equal(escapeHtml(`<b>"A & B"</b> 'x'`), "&lt;b&gt;&quot;A &amp; B&quot;&lt;/b&gt; &#39;x&#39;");
  });
  it("leaves ordinary text alone, accents included", () => {
    assert.equal(escapeHtml("Atenção: relatório de obra"), "Atenção: relatório de obra");
  });
});
