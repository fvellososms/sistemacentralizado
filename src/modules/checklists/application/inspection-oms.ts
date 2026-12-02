import { todayInSaoPaulo } from "@/modules/workspace/domain/activities";
import { teamNameKey } from "@/modules/users/application/team";
import { defaultUserRepository } from "@/modules/users/infrastructure/user-repository";
import type { SessionUser } from "@/modules/users/application/session";
import type { Project } from "@/modules/projects/domain/types";
import { notify } from "@/modules/notifications/application/notifications";
import { createNaoConformidade } from "@/modules/quality/application/nao-conformidades";
import { defaultNaoConformidadeRepository } from "@/modules/quality/infrastructure/nc-repository";
import type { Mailer } from "@/shared/email/mailer";
import { buildOmFromFailedItem, failedItems, omOrigem, type InspecaoContexto } from "../domain/failed-items";

/** Automatic OMs do not send one e-mail per item; the person responsible is told in the bell instead. */
const silentMailer: Mailer = { send: async () => ({ sent: false, reason: "Envio desativado para OMs geradas pela inspeção." }) };

/** Responsible for the OMs: the active user named as the site manager, or else who made the inspection. */
async function findResponsavel(obra: Pick<Project, "managerName">, inspetor: SessionUser) {
  try {
    const key = obra.managerName ? teamNameKey(obra.managerName) : "";
    const gestor = key ? (await defaultUserRepository.list()).find((u) => u.active && teamNameKey(u.name) === key) : null;
    if (gestor) return { id: gestor.id, nome: gestor.name, email: gestor.email };
  } catch (error) {
    console.warn("Falha ao localizar o gestor da obra:", error);
  }
  return { id: inspetor.id, nome: inspetor.name, email: inspetor.email };
}

/**
 * Each item answered "Não conforme" becomes an improvement opportunity (OM) of the site, due in 7 days.
 * Saving the same inspection again never duplicates them (key "insp:<id>:<item>"). Never throws: the inspection
 * is already saved and must not be reported as failed because of this step. Returns how many OMs were created.
 */
export async function abrirOportunidadesDaInspecao(
  inspecao: Omit<InspecaoContexto, "projectName" | "projectId"> & { projectId: number },
  respostas: readonly { pergunta: string; resposta: string; comentario: string }[],
  obra: Pick<Project, "name" | "managerName">,
  sessao: SessionUser,
  repo = defaultNaoConformidadeRepository
): Promise<number> {
  const itens = failedItems(respostas);
  if (!itens.length) return 0;
  const hoje = todayInSaoPaulo();
  const responsavel = await findResponsavel(obra, sessao);
  const contexto: InspecaoContexto = { ...inspecao, projectName: obra.name };
  let criadas = 0;
  for (const item of itens) {
    const origem = omOrigem(inspecao.inspecaoId, item.ordem);
    try {
      if (await repo.findByOrigem(origem)) continue;
      const om = buildOmFromFailedItem(contexto, item, { nome: responsavel.nome, email: responsavel.email }, hoje);
      await createNaoConformidade(om, repo, silentMailer, sessao, { origem });
      criadas++;
    } catch (error) {
      console.warn(`Falha ao gerar a OM do item ${item.ordem} da inspeção ${inspecao.inspecaoId}:`, error);
    }
  }
  if (criadas) {
    await notify([
      {
        usuarioId: responsavel.id,
        tipo: "om_gerada",
        titulo: `${criadas === 1 ? "1 OM gerada" : `${criadas} OMs geradas`} pela inspeção de ${obra.name}`,
        texto: `Checklist “${inspecao.modeloNome}”: ${criadas === 1 ? "um item" : `${criadas} itens`} marcado(s) como Não conforme.`,
        link: "/dashboard/qualidade/nao-conformidades",
      },
    ]);
  }
  return criadas;
}
