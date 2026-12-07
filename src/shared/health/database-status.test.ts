import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DATABASE_STATUS_MESSAGES, statusFromHealth } from "./database-status.ts";

describe("Estado do banco de dados mostrado ao usuário", () => {
  it("200 é normal, sem aviso", () => {
    assert.equal(statusFromHealth({ httpStatus: 200, database: "ok" }), "ok");
  });

  it("503 com banco indisponível acusa o banco", () => {
    assert.equal(statusFromHealth({ httpStatus: 503, database: "indisponivel" }), "banco");
  });

  it("503 com outro erro do banco acusa problema no banco", () => {
    assert.equal(statusFromHealth({ httpStatus: 503, database: "erro" }), "erro");
    assert.equal(statusFromHealth({ httpStatus: 500 }), "erro");
  });

  it("falha na própria requisição é falta de conexão", () => {
    assert.equal(statusFromHealth(null), "offline");
  });

  it("todo estado com aviso tem título e texto", () => {
    for (const status of ["banco", "erro", "offline"] as const) {
      assert.ok(DATABASE_STATUS_MESSAGES[status].title.length > 0);
      assert.ok(DATABASE_STATUS_MESSAGES[status].text.length > 0);
    }
  });
});
