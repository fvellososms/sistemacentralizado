import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  COMMENT_MAX,
  buildCommentNotices,
  buildMentionEmail,
  filterMembers,
  findMentionQuery,
  insertMention,
  mentionToken,
  mentionedUserIds,
  normalizeMentions,
  plainText,
  selectRecipients,
  splitSegments,
  validateComment,
  type CommentTarget,
} from "./comments.ts";

const target: CommentTarget = { entity: "task", label: "a tarefa “Revisar andaime”", link: "/espaco-trabalho" };

describe("validação do comentário", () => {
  it("recusa vazio e acima do limite", () => {
    assert.ok(validateComment("   "));
    assert.ok(validateComment(undefined));
    assert.ok(validateComment("a".repeat(COMMENT_MAX + 1)));
    assert.equal(validateComment("ok"), null);
  });
});

describe("menções no texto", () => {
  const texto = "Oi @[Ana Souza](u:3), veja com @[Beto](u:7) e de novo @[Ana Souza](u:3).";

  it("separa texto e menções na ordem", () => {
    assert.deepEqual(splitSegments("a @[Ana](u:3) b"), [
      { type: "text", text: "a " },
      { type: "mention", userId: 3, name: "Ana" },
      { type: "text", text: " b" },
    ]);
    assert.deepEqual(splitSegments("sem menção"), [{ type: "text", text: "sem menção" }]);
  });

  it("lista cada pessoa mencionada uma vez", () => {
    assert.deepEqual(mentionedUserIds(texto), [3, 7]);
  });

  it("mostra o texto simples com @Nome", () => {
    assert.equal(plainText(texto), "Oi @Ana Souza, veja com @Beto e de novo @Ana Souza.");
  });

  it("monta o marcador sem colchetes que quebrariam o formato", () => {
    assert.equal(mentionToken({ id: 4, name: "Zé [Chefe]" }), "@[Zé Chefe](u:4)");
  });

  it("não confunde e-mail nem texto solto com menção", () => {
    assert.deepEqual(mentionedUserIds("fale com ana@empresa.com ou @ana"), []);
  });
});

describe("normalização no servidor", () => {
  const ativos = new Map([[3, "Ana Souza"], [7, "Beto Lima"]]);

  it("usa o nome real do usuário, ignorando o nome enviado", () => {
    assert.equal(normalizeMentions("oi @[Fulano Falso](u:3)", ativos), "oi @[Ana Souza](u:3)");
  });

  it("menção de usuário inexistente ou desativado vira texto simples", () => {
    assert.equal(normalizeMentions("oi @[Carla](u:99)", ativos), "oi @Carla");
    assert.deepEqual(mentionedUserIds(normalizeMentions("oi @[Carla](u:99)", ativos)), []);
  });
});

describe("digitação de @", () => {
  it("detecta o termo logo antes do cursor", () => {
    assert.deepEqual(findMentionQuery("oi @ma", 6), { start: 3, query: "ma" });
    assert.deepEqual(findMentionQuery("@", 1), { start: 0, query: "" });
  });

  it("não abre a lista em e-mail, depois de espaço ou com termo longo", () => {
    assert.equal(findMentionQuery("ana@empresa", 11), null);
    assert.equal(findMentionQuery("oi @ana bem", 11), null);
    assert.equal(findMentionQuery("@" + "a".repeat(40), 41), null);
    assert.equal(findMentionQuery("sem arroba", 5), null);
  });

  it("troca o termo digitado pelo marcador e leva o cursor ao fim", () => {
    const r = insertMention("oi @ma tudo", 6, 3, { id: 7, name: "Maria" });
    assert.equal(r.text, "oi @[Maria](u:7)  tudo");
    assert.equal(r.caret, 3 + "@[Maria](u:7) ".length);
  });

  it("filtra por nome ignorando acento, começos primeiro", () => {
    const equipe = [{ name: "Lúcia Maia" }, { name: "Marcos Dias" }, { name: "Ana Maria" }, { name: "Pedro" }];
    assert.deepEqual(filterMembers(equipe, "mar").map((m) => m.name), ["Marcos Dias", "Ana Maria"]);
    assert.deepEqual(filterMembers(equipe, "lucia").map((m) => m.name), ["Lúcia Maia"]);
    assert.equal(filterMembers(equipe, "").length, 4);
    assert.equal(filterMembers(equipe, "", 2).length, 2);
    assert.deepEqual(filterMembers(equipe, "zzz"), []);
  });
});

describe("quem é avisado", () => {
  it("menciona quem foi citado, avisa quem acompanha e nunca o autor", () => {
    const r = selectRecipients({ mentioned: [3, 3, 1], followers: [1, 3, 5, 5], authorId: 1 });
    assert.deepEqual(r, { mentioned: [3], followers: [5] });
  });

  it("monta um aviso de menção e outro de comentário", () => {
    const notices = buildCommentNotices({ mentioned: [3], followers: [5] }, target, "Beto", "Veja @[Ana](u:3)\n isso");
    assert.deepEqual(notices.map((n) => [n.usuarioId, n.tipo]), [[3, "mencao"], [5, "comentario"]]);
    assert.match(notices[0].titulo, /Beto mencionou você em a tarefa/);
    assert.equal(notices[0].texto, "Veja @Ana isso");
    assert.equal(notices[0].link, "/espaco-trabalho");
  });
});

describe("e-mail de menção", () => {
  it("escapa o comentário no HTML e mantém o texto simples", () => {
    const email = buildMentionEmail(" ana@example.com ", "Ana", "Beto", target, "<script>alert(1)</script> @[Ana](u:3)");
    assert.equal(email.to, "ana@example.com");
    assert.ok(!email.html.includes("<script>"));
    assert.match(email.html, /&lt;script&gt;/);
    assert.match(email.text, /@Ana/);
    assert.deepEqual(email.attachments, []);
  });
});
