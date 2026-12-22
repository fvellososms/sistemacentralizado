/**
 * Responsáveis pelo tratamento de uma OM (pura). Uma OM pode ter mais de uma pessoa, cada uma com nome e e-mail.
 * O primeiro da lista é o responsável principal: fica também nas colunas responsavel_nome e responsavel_email.
 */

export interface NcResponsavel {
  nome: string;
  email: string;
}

export interface NcResponsavelInput {
  responsavelNome?: string | null;
  responsavelEmail?: string | null;
  responsaveis?: Array<Partial<NcResponsavel>> | null;
}

export const MAX_RESPONSAVEIS = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Lista limpa: sem linhas vazias, e-mails em minúsculas e sem repetição. Sem a lista nova,
 * usa o responsável único (campos antigos).
 */
export function normalizarResponsaveis(input: NcResponsavelInput): NcResponsavel[] {
  const origem: Array<Partial<NcResponsavel>> =
    input.responsaveis && input.responsaveis.length
      ? input.responsaveis
      : [{ nome: input.responsavelNome ?? "", email: input.responsavelEmail ?? "" }];
  const vistos = new Set<string>();
  const lista: NcResponsavel[] = [];
  for (const r of origem) {
    const nome = (r.nome ?? "").trim();
    const email = (r.email ?? "").trim().toLowerCase();
    if (!nome && !email) continue;
    if (email && vistos.has(email)) continue;
    if (email) vistos.add(email);
    lista.push({ nome, email });
  }
  return lista;
}

/** Primeiro erro encontrado na lista, ou null quando está pronta para salvar. */
export function validarResponsaveis(lista: NcResponsavel[]): string | null {
  if (lista.length === 0) return "Informe o responsável pela obra.";
  if (lista.length > MAX_RESPONSAVEIS) return `Informe no máximo ${MAX_RESPONSAVEIS} responsáveis.`;
  for (const r of lista) {
    if (!r.nome) return "Informe o nome de cada responsável.";
    if (!r.email) return "Informe o e-mail de cada responsável.";
    if (!EMAIL_RE.test(r.email)) return `E-mail inválido: ${r.email}.`;
  }
  return null;
}

/** Nomes por extenso: "Ana", "Ana e Bruno", "Ana, Bruno e Carla". */
export function nomesDosResponsaveis(lista: NcResponsavel[]): string {
  const nomes = lista.map((r) => r.nome).filter(Boolean);
  if (nomes.length <= 1) return nomes[0] ?? "";
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}

/** Endereços para o campo "Para" do e-mail. */
export function emailsDosResponsaveis(lista: NcResponsavel[]): string[] {
  return lista.map((r) => r.email).filter(Boolean);
}
