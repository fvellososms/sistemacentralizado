import { AppError } from "@/shared/errors/AppError";
import {
  LIMIAR_SATISFATORIA,
  buscarAtividades,
  decompor,
  ensureSeeded,
  indiceAtividades,
  interpretarComIa,
  registrarBusca,
  relevanciaDe,
  tokens,
  type BuscaResposta,
  type SugestaoAtividade,
} from "@/modules/sst/server";
import { getUsuarioAtual } from "./apr-session";

const TEXT_MAX = 3000;
const IA_MIN_LENGTH = 40;

/**
 * Finds knowledge-base activities from a free description (RF01–RF03, RN09): the whole text and each part of it
 * are scored, the best score of each activity wins. The search is logged (unless `registrar` is false) so the SST
 * administrator can see what the base did not answer.
 */
export async function sugerirAtividades(textoBruto: unknown, registrar?: boolean): Promise<BuscaResposta> {
  const texto = (typeof textoBruto === "string" ? textoBruto : "").trim().slice(0, TEXT_MAX);
  if (tokens(texto).length === 0) throw AppError.badRequest("Descreva a atividade para iniciar a busca.");

  // The search has nothing to compare with if the knowledge base is empty.
  await ensureSeeded();
  const usuario = await getUsuarioAtual();
  const indice = await indiceAtividades();

  // Decomposition: AI (optional) or heuristic
  const ia = texto.length > IA_MIN_LENGTH ? await interpretarComIa(texto) : null;
  const trechos = ia ?? decompor(texto);

  const consolidado = new Map<number, { score: number; termos: Set<string> }>();
  for (const q of [texto, ...trechos.filter((t) => t !== texto)]) {
    for (const r of buscarAtividades(q, indice)) {
      const atual = consolidado.get(r.id);
      if (!atual) consolidado.set(r.id, { score: r.score, termos: new Set(r.termosCorrespondentes) });
      else {
        atual.score = Math.max(atual.score, r.score);
        r.termosCorrespondentes.forEach((t) => atual.termos.add(t));
      }
    }
  }

  const porId = new Map(indice.map((a) => [a.id, a]));
  const sugestoes: SugestaoAtividade[] = [...consolidado.entries()]
    .map(([id, v]) => {
      const a = porId.get(id)!;
      return {
        id,
        nome: a.nome,
        categoria: a.categoria,
        descricao: a.descricao,
        score: Number(v.score.toFixed(3)),
        relevancia: relevanciaDe(v.score),
        termosCorrespondentes: [...v.termos].slice(0, 3),
        qtdRiscos: a.qtdRiscos,
      };
    })
    .sort((x, y) => y.score - x.score)
    .slice(0, 8);

  const melhorScore = sugestoes[0]?.score ?? 0;
  const satisfatoria = melhorScore >= LIMIAR_SATISFATORIA;

  if (registrar !== false) {
    await registrarBusca({ textoBusca: texto.slice(0, 2000), melhorScore, satisfatoria, usuarioId: usuario.id });
  }

  return { sugestoes, melhorScore, satisfatoria, trechos, interpretadoPorIa: Boolean(ia) };
}
