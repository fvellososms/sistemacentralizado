/**
 * Plano de Ação – Maturidade Digital: dados do plano e regras puras (sem React, sem rede).
 * Parte do módulo isolado em src/app/plano-acao/ (veja as instruções de remoção no topo de page.tsx).
 */

/** Chave do localStorage onde ficam as ações concluídas. É a única coisa que o módulo grava. */
export const PLANO_ACAO_STORAGE_KEY = "plano_acao_v1";

export interface Acao {
  id: string;
  descricao: string;
  responsavel: string;
  /** Como o plano escreve o prazo: "S1–S3" (semanas 1 a 3), "S8 e S12", "S1". */
  prazo: string;
}

export interface Etapa {
  id: string;
  nome: string;
  acoes: Acao[];
}

export const ETAPAS: Etapa[] = [
  {
    id: "processos",
    nome: "Processos",
    acoes: [
      { id: "P1", descricao: "Mapear os processos-chave: proposta → contrato → visita técnica → emissão de documentos → entrega → renovação", responsavel: "Fábio", prazo: "S1–S3" },
      { id: "P2", descricao: "Estruturar repositório de documentos em nuvem, com pastas por cliente e padrão de nomenclatura", responsavel: "Responsável interno", prazo: "S2–S4" },
      { id: "P3", descricao: "Implantar controle digital de vencimentos (PGR, PCMSO, ASOs, LTCAT, treinamentos de NRs) com alertas de 60/30/15 dias", responsavel: "Responsável interno", prazo: "S3–S6" },
      { id: "P4", descricao: "Criar modelos padronizados de proposta, contrato e relatório técnico", responsavel: "Fábio", prazo: "S4–S6" },
      { id: "P5", descricao: "Adotar assinatura eletrônica em contratos, propostas e documentos", responsavel: "Fábio", prazo: "S5–S7" },
      { id: "P6", descricao: "Organizar a gestão de tarefas e visitas em quadro Kanban", responsavel: "Equipe", prazo: "S4–S6" },
      { id: "P7", descricao: "Avaliar software de gestão de SST com integração ao eSocial", responsavel: "Fábio", prazo: "S9–S12" },
    ],
  },
  {
    id: "comunicacao",
    nome: "Comunicação e Canais de Venda",
    acoes: [
      { id: "C1", descricao: "Criar ou otimizar o Perfil da Empresa no Google", responsavel: "Responsável interno", prazo: "S1–S2" },
      { id: "C2", descricao: "Estruturar página da empresa e perfil do diretor no LinkedIn", responsavel: "Fábio", prazo: "S2–S4" },
      { id: "C3", descricao: "Configurar o WhatsApp Business", responsavel: "Responsável interno", prazo: "S2–S3" },
      { id: "C4", descricao: "Desenvolver site institucional simples", responsavel: "Fábio + fornecedor", prazo: "S5–S9" },
      { id: "C5", descricao: "Implantar CRM com funil de vendas", responsavel: "Fábio", prazo: "S5–S7" },
      { id: "C6", descricao: "Criar calendário editorial de conteúdo educativo", responsavel: "Responsável interno", prazo: "S6–S12" },
      { id: "C7", descricao: "Estruturar pós-venda e programa de indicação", responsavel: "Responsável interno", prazo: "S8–S10" },
    ],
  },
  {
    id: "dados",
    nome: "Dados e Inteligência Analítica",
    acoes: [
      { id: "D1", descricao: "Definir de 5 a 8 indicadores-chave de gestão", responsavel: "Fábio", prazo: "S4–S5" },
      { id: "D2", descricao: "Montar planilha estruturada de indicadores", responsavel: "Responsável interno", prazo: "S6–S8" },
      { id: "D3", descricao: "Criar painel visual de indicadores", responsavel: "Responsável interno", prazo: "S9–S11" },
      { id: "D4", descricao: "Instituir reunião mensal de análise de resultados", responsavel: "Fábio + equipe", prazo: "S8 e S12" },
    ],
  },
  {
    id: "estrategia",
    nome: "Estratégia",
    acoes: [
      { id: "E1", descricao: "Realizar workshop de direcionamento estratégico", responsavel: "Fábio + responsável interno", prazo: "S1–S2" },
      { id: "E2", descricao: "Designar responsável interno pelo plano e rotina de acompanhamento", responsavel: "Fábio", prazo: "S1" },
      { id: "E3", descricao: "Elaborar roteiro de digitalização de 12 meses", responsavel: "Fábio", prazo: "S10–S12" },
      { id: "E4", descricao: "Refazer o diagnóstico de maturidade digital", responsavel: "Fábio", prazo: "S12" },
    ],
  },
  {
    id: "tecnologias",
    nome: "Tecnologias, Habilidades Digitais e Organização",
    acoes: [
      { id: "T1", descricao: "Capacitar a equipe nas ferramentas adotadas", responsavel: "Fábio + equipe", prazo: "S3–S10" },
      { id: "T2", descricao: "Adequar segurança da informação e LGPD (2FA, backup, controle de acesso, orientação à equipe)", responsavel: "Responsável interno", prazo: "S3–S6" },
      { id: "T3", descricao: "Definir papéis e responsabilidades nos processos digitais", responsavel: "Fábio", prazo: "S3–S4" },
    ],
  },
];

export type Filtro = "todas" | "pendentes" | "concluidas";

export const FILTROS: { id: Filtro; rotulo: string }[] = [
  { id: "todas", rotulo: "Todas" },
  { id: "pendentes", rotulo: "Pendentes" },
  { id: "concluidas", rotulo: "Concluídas" },
];

export const TODAS_AS_ACOES: Acao[] = ETAPAS.flatMap((e) => e.acoes);
const IDS_CONHECIDOS = new Set(TODAS_AS_ACOES.map((a) => a.id));

/** "S1–S3" → "Semanas 1 a 3"; "S8 e S12" → "Semanas 8 e 12"; "S1" → "Semana 1". Texto desconhecido volta como veio. */
export function prazoLegivel(prazo: string): string {
  const numeros = prazo.match(/\d+/g);
  if (!numeros) return prazo;
  if (numeros.length === 1) return `Semana ${numeros[0]}`;
  if (numeros.length > 2) return `Semanas ${numeros.join(", ")}`;
  return `Semanas ${numeros[0]}${/\be\b/.test(prazo) ? " e " : " a "}${numeros[1]}`;
}

export interface Progresso {
  feitas: number;
  total: number;
  percentual: number; // 0 a 100, arredondado
}

export function progresso(acoes: readonly Acao[], feitas: ReadonlySet<string>): Progresso {
  const concluidas = acoes.filter((a) => feitas.has(a.id)).length;
  return { feitas: concluidas, total: acoes.length, percentual: acoes.length === 0 ? 0 : Math.round((concluidas / acoes.length) * 100) };
}

export function filtrarAcoes(acoes: readonly Acao[], feitas: ReadonlySet<string>, filtro: Filtro): Acao[] {
  if (filtro === "pendentes") return acoes.filter((a) => !feitas.has(a.id));
  if (filtro === "concluidas") return acoes.filter((a) => feitas.has(a.id));
  return [...acoes];
}

/** Marca ou desmarca uma ação; devolve um novo conjunto. Ids que não existem no plano são ignorados. */
export function alternar(feitas: ReadonlySet<string>, id: string): Set<string> {
  const novo = new Set(feitas);
  if (!IDS_CONHECIDOS.has(id)) return novo;
  if (novo.has(id)) novo.delete(id);
  else novo.add(id);
  return novo;
}

/** Lê o que foi guardado. Texto vazio, corrompido ou com ids que não existem mais nunca quebra: vira "nada concluído". */
export function lerSalvo(bruto: string | null): Set<string> {
  if (!bruto) return new Set();
  try {
    const dados: unknown = JSON.parse(bruto);
    const lista = typeof dados === "object" && dados !== null ? (dados as { feitas?: unknown }).feitas : undefined;
    if (!Array.isArray(lista)) return new Set();
    return new Set(lista.filter((id): id is string => typeof id === "string" && IDS_CONHECIDOS.has(id)));
  } catch {
    return new Set();
  }
}

export function serializar(feitas: ReadonlySet<string>): string {
  // Na ordem do plano, para o texto guardado ser estável.
  return JSON.stringify({ v: 1, feitas: TODAS_AS_ACOES.filter((a) => feitas.has(a.id)).map((a) => a.id) });
}
