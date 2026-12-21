/**
 * Pure rules of comments and @mentions on tasks and improvement opportunities (OM).
 * A mention is stored inside the text as @[Name](u:ID): the id is what counts, the name is only shown.
 */

import { brand } from "../../../config/installation.ts";
import type { EmailMessage } from "../../quality/domain/nc-notification.ts";
import type { NoticeDraft } from "../../notifications/domain/notifications.ts";

export const COMMENT_ENTITIES = { task: "Tarefa", om: "OM" } as const;
export type CommentEntity = keyof typeof COMMENT_ENTITIES;
export const isCommentEntity = (value: unknown): value is CommentEntity => typeof value === "string" && value in COMMENT_ENTITIES;

export const COMMENT_MAX = 2000;
const NAME_MAX = 120;
const MENTION_QUERY_MAX = 30;
const SUGGESTIONS_MAX = 6;

const tokenRe = () => /@\[([^\]\n]{1,120})\]\(u:(\d{1,9})\)/g;

export type Segment = { type: "text"; text: string } | { type: "mention"; userId: number; name: string };

export interface Member {
  id: number;
  name: string;
  role?: string;
}

export function validateComment(text: unknown): string | null {
  if (typeof text !== "string" || !text.trim()) return "Escreva o comentário.";
  if (text.length > COMMENT_MAX) return `O comentário deve ter até ${COMMENT_MAX} caracteres.`;
  return null;
}

/** Text and mentions in order, to render the comment without any HTML. */
export function splitSegments(text: string): Segment[] {
  const segments: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(tokenRe())) {
    if (m.index > last) segments.push({ type: "text", text: text.slice(last, m.index) });
    segments.push({ type: "mention", userId: Number(m[2]), name: m[1] });
    last = m.index + m[0].length;
  }
  if (last < text.length) segments.push({ type: "text", text: text.slice(last) });
  return segments;
}

export function mentionedUserIds(text: string): number[] {
  return [...new Set(splitSegments(text).flatMap((s) => (s.type === "mention" ? [s.userId] : [])))];
}

export const mentionToken = (member: Pick<Member, "id" | "name">) =>
  `@[${member.name.replace(/[[\]\n]/g, "").trim().slice(0, NAME_MAX)}](u:${member.id})`;

/** "Fale com @[Ana](u:3)" -> "Fale com @Ana". */
export const plainText = (text: string) => splitSegments(text).map((s) => (s.type === "text" ? s.text : `@${s.name}`)).join("");

/**
 * Server side: keeps only mentions of active users and writes each with the real name of the user
 * (the name sent by the browser is not trusted). Any other mention turns into plain "@name".
 */
export function normalizeMentions(text: string, activeUsers: ReadonlyMap<number, string>): string {
  return splitSegments(text)
    .map((s) => {
      if (s.type === "text") return s.text;
      const name = activeUsers.get(s.userId);
      return name ? mentionToken({ id: s.userId, name }) : `@${s.name}`;
    })
    .join("");
}

/** The "@query" being typed right before the caret, if any. `start` is the position of the "@". */
export function findMentionQuery(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const at = before.lastIndexOf("@");
  if (at < 0 || (at > 0 && !/\s/.test(before[at - 1]))) return null;
  const query = before.slice(at + 1);
  if (query.length > MENTION_QUERY_MAX || /[\s[\]()]/.test(query)) return null;
  return { start: at, query };
}

export function insertMention(text: string, caret: number, start: number, member: Pick<Member, "id" | "name">): { text: string; caret: number } {
  const token = `${mentionToken(member)} `;
  return { text: text.slice(0, start) + token + text.slice(caret), caret: start + token.length };
}

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** People whose name contains what was typed (names that start with it first), accents ignored. */
export function filterMembers<T extends Pick<Member, "name">>(members: readonly T[], query: string, limit = SUGGESTIONS_MAX): T[] {
  const q = fold(query.trim());
  const scored = members.flatMap((m) => {
    const name = fold(m.name);
    const words = name.split(/\s+/);
    if (!q) return [{ m, rank: 2 }];
    if (name.startsWith(q)) return [{ m, rank: 0 }];
    if (words.some((w) => w.startsWith(q))) return [{ m, rank: 1 }];
    return name.includes(q) ? [{ m, rank: 2 }] : [];
  });
  return scored.sort((a, b) => a.rank - b.rank || a.m.name.localeCompare(b.m.name, "pt-BR")).slice(0, limit).map((s) => s.m);
}

/**
 * Who is told about a new comment: the mentioned people, and the ones who follow the record (the
 * person responsible). Never the author; a mentioned person is not notified twice.
 */
export function selectRecipients(input: { mentioned: readonly number[]; followers: readonly number[]; authorId: number }) {
  const mentioned = [...new Set(input.mentioned)].filter((id) => id !== input.authorId);
  const followers = [...new Set(input.followers)].filter((id) => id !== input.authorId && !mentioned.includes(id));
  return { mentioned, followers };
}

export interface CommentTarget {
  entity: CommentEntity;
  label: string; // e.g. "a tarefa “Revisar andaime”" or "a OM-0007"
  link: string;
}

export function buildCommentNotices(
  recipients: ReturnType<typeof selectRecipients>,
  target: CommentTarget,
  authorName: string,
  text: string
): NoticeDraft[] {
  const texto = plainText(text).replace(/\s+/g, " ").trim();
  return [
    ...recipients.mentioned.map((usuarioId) => ({
      usuarioId,
      tipo: "mencao" as const,
      titulo: `${authorName} mencionou você em ${target.label}`,
      texto,
      link: target.link,
    })),
    ...recipients.followers.map((usuarioId) => ({
      usuarioId,
      tipo: "comentario" as const,
      titulo: `${authorName} comentou em ${target.label}`,
      texto,
      link: target.link,
    })),
  ];
}

const escapeHtml = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** E-mail to a mentioned person (sent only when the e-mail service is configured). */
export function buildMentionEmail(to: string, recipientName: string, authorName: string, target: CommentTarget, text: string): EmailMessage {
  const comentario = plainText(text).trim();
  const intro = `${authorName} mencionou você em ${target.label}:`;
  const subject = `${authorName} mencionou você no ${brand.name}`;
  const plain = [`Olá, ${recipientName}.`, intro, `“${comentario}”`, "Acesse o sistema para responder.", brand.name].join("\n\n");
  const html = `<!doctype html>
<html lang="pt-BR"><body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.55;color:#0f172a">
<div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;padding:28px">
<p>Olá, ${escapeHtml(recipientName)}.</p>
<p>${escapeHtml(intro)}</p>
<blockquote style="margin:0;padding:8px 14px;border-left:3px solid #94a3b8;color:#334155;white-space:pre-line">${escapeHtml(comentario)}</blockquote>
<p>Acesse o sistema para responder.</p>
<p style="margin-top:24px">${escapeHtml(brand.name)}</p>
</div></body></html>`;
  return { to: to.trim(), subject, text: plain, html, attachments: [] };
}
