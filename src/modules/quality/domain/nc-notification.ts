/**
 * Formal e-mail sent to the project manager when a non-conformity (NC) is registered.
 * Pure: builds subject, plain text, HTML and the optional photo attachment.
 */

import { escapeHtml } from "../../../shared/text/html.ts";
import { emailsDosResponsaveis, nomesDosResponsaveis, normalizarResponsaveis } from "./responsaveis.ts";
import { brand } from "../../../config/installation.ts";
import {
  NC_GRAUS,
  NC_TIPOS,
  parseImageDataUrl,
  type NaoConformidadeInput,
  type NcGrau,
  type NcTipo,
} from "./non-conformities.ts";

export interface NcNotificationData extends NaoConformidadeInput {
  id: number;
  /** Name of the person who registered the OM: the e-mail says who found it. */
  registradoPor?: string | null;
}

export interface EmailAttachment {
  filename: string;
  contentType: string;
  base64: string;
  cid?: string; // referenced by the HTML body to show the photo inline; leave out for a normal attachment
}

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments: EmailAttachment[];
}

const EXTENSOES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export const formatarData = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return d && m && y ? `${d}/${m}/${y}` : iso;
};

export const numeroNc = (id: number) => `OM-${String(id).padStart(4, "0")}`;

export function buildNcNotificationEmail(nc: NcNotificationData, remetente = "Setor de Qualidade e SST"): EmailMessage {
  const numero = numeroNc(nc.id);
  const obra = nc.projectName?.trim() || `Obra nº ${nc.projectId}`;
  const foto = nc.fotoUrl ? parseImageDataUrl(nc.fotoUrl) : null;
  const quem = nc.registradoPor?.trim() || "Um colaborador da equipe";
  const lista = normalizarResponsaveis(nc);
  const saudacao = `${lista.length > 1 ? "Prezados(as)" : "Prezado(a)"} ${nomesDosResponsaveis(lista)}`;
  const prazo = formatarData(nc.prazo);

  const frase =
    `${quem} encontrou uma oportunidade de melhoria "${nc.titulo}" na ${nc.localObra}, da obra ${obra}, ` +
    `e identificou a necessidade de uma alteração até ${prazo} para que fique em conformidade com o requisito ${nc.requisitoViolado}.`;
  const pedido =
    "Pedimos que o tratamento seja concluído até essa data e que as evidências sejam registradas no sistema.";
  const dados: [string, string][] = [
    ["Número da OM", numero],
    ["Tipo", NC_TIPOS[nc.tipo as NcTipo] ?? nc.tipo],
    ["Grau", NC_GRAUS[nc.grau as NcGrau] ?? nc.grau],
    ["Data da ocorrência", formatarData(nc.dataOcorrencia)],
  ];
  const anexo = foto ? "Segue em anexo o registro fotográfico da oportunidade de melhoria." : null;

  const text = [
    `${saudacao},`,
    "",
    frase,
    "",
    "Descrição:",
    nc.descricao,
    "",
    pedido,
    "",
    "Dados do registro:",
    ...dados.map(([k, v]) => `${k}: ${v}`),
    ...(anexo ? ["", anexo] : []),
    "",
    "Atenciosamente,",
    remetente,
    brand.name,
  ].join("\n");

  const attachments: EmailAttachment[] = foto
    ? [{ filename: `${numero}.${EXTENSOES[foto.mimeType] ?? "img"}`, contentType: foto.mimeType, base64: foto.base64, cid: `foto-${numero}` }]
    : [];

  const linhas = dados
    .map(
      ([k, v]) =>
        `<tr><td style="padding:4px 12px 4px 0;color:#64748b;white-space:nowrap;vertical-align:top">${escapeHtml(k)}</td>` +
        `<td style="padding:4px 0;color:#0f172a">${escapeHtml(v)}</td></tr>`
    )
    .join("");

  const html = `<!doctype html>
<html lang="pt-BR"><body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.55;color:#0f172a">
<div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;padding:28px">
<p style="margin:0 0 16px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#64748b">Oportunidade de melhoria · ${escapeHtml(numero)}</p>
<p>${escapeHtml(saudacao)},</p>
<p style="font-size:15px">${escapeHtml(frase)}</p>
<p style="margin:0 0 4px;color:#64748b">Descrição</p>
<p style="margin:0 0 16px;white-space:pre-line">${escapeHtml(nc.descricao)}</p>
<p>${escapeHtml(pedido)}</p>
<table style="border-collapse:collapse;margin:12px 0 8px">${linhas}</table>
${foto ? `<p>${escapeHtml(anexo!)}</p><img src="cid:${attachments[0].cid}" alt="Registro fotográfico da ${escapeHtml(numero)}" style="max-width:100%;border-radius:6px;border:1px solid #e2e8f0">` : ""}
<p style="margin-top:24px">Atenciosamente,<br>${escapeHtml(remetente)}<br>${escapeHtml(brand.name)}</p>
</div></body></html>`;

  return {
    to: emailsDosResponsaveis(lista).join(", "),
    subject: `Oportunidade de melhoria ${numero} – ${nc.titulo}`,
    text,
    html,
    attachments,
  };
}
