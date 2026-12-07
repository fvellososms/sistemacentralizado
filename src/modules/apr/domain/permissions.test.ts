import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { canDecideApr, canEditKnowledgeBase, canManageApr, isAprLocked } from "./permissions.ts";

const user = (id: number, perfil: "colaborador" | "admin_sst" | "aprovador" = "colaborador") => ({ id, perfil });

describe("Permissões da APR", () => {
  it("só o autor ou o administrador SST edita e envia; sem autor registrado, qualquer um", () => {
    assert.equal(canManageApr(5, user(5)), true);
    assert.equal(canManageApr(5, user(6)), false);
    assert.equal(canManageApr(5, user(6, "aprovador")), false);
    assert.equal(canManageApr(5, user(6, "admin_sst")), true);
    assert.equal(canManageApr(null, user(6)), true);
  });

  it("só o perfil aprovador decide, e só o administrador SST mantém a base", () => {
    assert.equal(canDecideApr(user(1, "aprovador")), true);
    assert.equal(canDecideApr(user(1, "admin_sst")), false);
    assert.equal(canEditKnowledgeBase(user(1, "admin_sst")), true);
    assert.equal(canEditKnowledgeBase(user(1, "aprovador")), false);
  });

  it("aguardando aprovação e aprovada ficam travadas para edição", () => {
    assert.equal(isAprLocked("aprovada"), true);
    assert.equal(isAprLocked("aguardando_aprovacao"), true);
    assert.equal(isAprLocked("rascunho"), false);
    assert.equal(isAprLocked("reprovada"), false);
  });
});
