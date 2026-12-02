import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  IDLE_DAYS,
  buildIdleCollaboratorNotices,
  buildLateTaskNotices,
  buildTaskCompletedNotices,
  dedupeDrafts,
  findIdleCollaborators,
  lateTasksByCollaborator,
  normalizeDraft,
  selectManagerIds,
  type BoardTask,
  type NoticeDraft,
  type TeamUser,
} from "./notifications.ts";

const HOJE = "2026-12-01";
const user = (id: number, over: Partial<TeamUser> = {}): TeamUser => ({ id, name: `Pessoa ${id}`, active: true, accessLevel: "usuario", createdOn: "2026-01-01", ...over });
const task = (id: number, over: Partial<BoardTask> = {}): BoardTask => ({
  id, title: `Tarefa ${id}`, collaboratorId: 2, collaborator: "Pessoa 2", stage: "todo", dueDate: "2026-11-20", createdAt: "2026-11-01T12:00:00Z", ...over,
});

describe("gestores", () => {
  it("são os administradores ativos", () => {
    const users = [user(1, { accessLevel: "admin" }), user(2), user(3, { accessLevel: "admin", active: false })];
    assert.deepEqual(selectManagerIds(users), [1]);
  });
});

describe("tarefa concluída", () => {
  const dela = (over: Partial<BoardTask> = {}) => task(5, { collaboratorId: 2, collaborator: "Ana", ...over });

  it("avisa os gestores quando a tarefa de um colaborador é concluída", () => {
    const notices = buildTaskCompletedNotices(dela(), { accessLevel: "usuario" }, [1, 9], { by: { id: 2, name: "Ana" } });
    assert.deepEqual(notices.map((n) => n.usuarioId), [1, 9]);
    assert.equal(notices[0].tipo, "tarefa_concluida");
    assert.match(notices[0].titulo, /Ana concluiu/);
    assert.equal(notices[0].texto, "“Tarefa 5”");
  });

  it("avisa também quando o sistema conclui (RDO, inspeção, APR, OM encerrada)", () => {
    const [n] = buildTaskCompletedNotices(dela(), { accessLevel: "usuario" }, [1], { system: true });
    assert.match(n.texto, /registrada automaticamente pelo sistema/);
  });

  it("não avisa quando a tarefa é de um gestor, nem o próprio gestor dono", () => {
    assert.deepEqual(buildTaskCompletedNotices(dela({ collaboratorId: 1 }), { accessLevel: "admin" }, [1, 9]), []);
    assert.deepEqual(buildTaskCompletedNotices(dela({ collaboratorId: 9 }), null, [9]), []);
  });

  it("indica quem concluiu quando não foi o responsável (ex.: um gestor)", () => {
    const [n] = buildTaskCompletedNotices(dela(), { accessLevel: "usuario" }, [1], { by: { id: 1, name: "Clara" } });
    assert.match(n.texto, /concluída por Clara/);
  });
});

describe("tarefas atrasadas", () => {
  it("considera só abertas, com prazo vencido e responsável", () => {
    const groups = lateTasksByCollaborator(
      [
        task(1),
        task(2, { stage: "done" }),
        task(3, { dueDate: HOJE }),
        task(4, { dueDate: null }),
        task(5, { collaboratorId: null }),
        task(6, { dueDate: "2026-11-10" }),
      ],
      HOJE
    );
    assert.equal(groups.length, 1);
    assert.deepEqual(groups[0].tasks.map((t) => t.id), [6, 1]); // oldest deadline first
  });

  it("gera um resumo para o responsável e outro para cada gestor", () => {
    const groups = lateTasksByCollaborator([task(1), task(2), task(3, { collaboratorId: 3, collaborator: "Pessoa 3" })], HOJE);
    const drafts = buildLateTaskNotices(groups, [1], HOJE);
    assert.equal(drafts.length, 3);
    const gestor = drafts.find((d) => d.usuarioId === 1)!;
    assert.match(gestor.titulo, /3 tarefas fora do prazo/);
    assert.match(gestor.texto, /Pessoa 2 \(2\)/);
    assert.equal(gestor.chave, "atrasadas-equipe");
    assert.match(drafts.find((d) => d.usuarioId === 2)!.titulo, /2 tarefas atrasadas/);
  });

  it("sem atrasos não gera aviso nenhum", () => {
    assert.deepEqual(buildLateTaskNotices([], [1], HOJE), []);
  });
});

describe("colaborador sem tarefas há mais de uma semana", () => {
  it("aponta quem está há 7 dias ou mais sem adicionar", () => {
    const idle = findIdleCollaborators(
      [user(1, { accessLevel: "admin" }), user(2), user(3), user(4)],
      [
        { collaboratorId: 2, createdAt: "2026-11-24T10:00:00Z" }, // exactly 7 days
        { collaboratorId: 3, createdAt: "2026-11-30T10:00:00Z" }, // yesterday
        { collaboratorId: 2, createdAt: "2026-11-10T10:00:00Z" }, // older, ignored
      ],
      HOJE
    );
    assert.deepEqual(idle.map((p) => [p.id, p.daysIdle]), [[4, null], [2, 7]]);
  });

  it("ignora gestores, desativados e contas novas", () => {
    const idle = findIdleCollaborators(
      [user(1, { accessLevel: "admin" }), user(2, { active: false }), user(3, { createdOn: "2026-11-28" })],
      [],
      HOJE
    );
    assert.deepEqual(idle, []);
  });

  it("avisa cada gestor com a lista de nomes", () => {
    const drafts = buildIdleCollaboratorNotices([{ id: 2, name: "Ana", daysIdle: 9 }, { id: 4, name: "Beto", daysIdle: null }], [1, 8]);
    assert.equal(drafts.length, 2);
    assert.match(drafts[0].titulo, new RegExp(`2 colaboradores.*${IDLE_DAYS} dias`));
    assert.equal(drafts[0].texto, "Ana (9 dias), Beto (nunca adicionou)");
    assert.deepEqual(buildIdleCollaboratorNotices([], [1]), []);
  });
});

describe("texto e duplicidade", () => {
  it("limita os textos e só aceita link interno", () => {
    const d: NoticeDraft = { usuarioId: 1, tipo: "mencao", titulo: "t".repeat(400), texto: "x".repeat(3000), link: "//evil.com" };
    const n = normalizeDraft(d);
    assert.ok(n.titulo.length <= 180);
    assert.ok(n.texto.length <= 1000);
    assert.equal(n.link, null);
    assert.equal(normalizeDraft({ ...d, link: "/espaco-trabalho" }).link, "/espaco-trabalho");
  });

  it("mantém um aviso por pessoa e chave, e todos os sem chave", () => {
    const base = { tipo: "sem_tarefas" as const, titulo: "a", texto: "", link: null };
    const out = dedupeDrafts([
      { ...base, usuarioId: 1, chave: "k", texto: "velho" },
      { ...base, usuarioId: 1, chave: "k", texto: "novo" },
      { ...base, usuarioId: 2, chave: "k" },
      { ...base, usuarioId: 1 },
      { ...base, usuarioId: 1 },
    ]);
    assert.equal(out.length, 4);
    assert.equal(out.find((d) => d.usuarioId === 1 && d.chave === "k")!.texto, "novo");
  });
});
