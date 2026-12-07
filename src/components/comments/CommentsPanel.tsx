"use client";

import React, { useCallback, useRef, useState } from "react";
import { MessageSquare, Send, Trash2 } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { NO_TEAM, fetchTeam } from "@/components/workspace/api";
import { inputClass, readApiError, useFetched } from "@/components/workspace/shared";
import {
  COMMENT_MAX,
  filterMembers,
  findMentionQuery,
  insertMention,
  splitSegments,
  validateComment,
  type CommentEntity,
} from "@/modules/comments";
import type { CommentView } from "@/modules/comments/application/comments";

const NO_COMMENTS: CommentView[] = [];

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

function CommentText({ text }: { text: string }) {
  return (
    <p className="text-[13px] text-slate-800 whitespace-pre-wrap break-words">
      {splitSegments(text).map((s, i) =>
        s.type === "text" ? (
          <React.Fragment key={i}>{s.text}</React.Fragment>
        ) : (
          <span key={i} className="px-1 rounded bg-sky-50 text-sky-700 font-semibold">@{s.name}</span>
        )
      )}
    </p>
  );
}

/** Comments of a task or OM. Typing "@" opens the list of people to mention; they are notified in the bell. */
export function CommentsPanel({ entity, id }: { entity: CommentEntity; id: number }) {
  const { profile } = useApp();
  const { data: team } = useFetched(fetchTeam, NO_TEAM);
  const [actionError, setActionError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [caret, setCaret] = useState(0);
  const [highlight, setHighlight] = useState(0);
  const [sending, setSending] = useState(false);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  const fetchComments = useCallback(async (): Promise<CommentView[]> => {
    const res = await fetch(`/api/comentarios?entidade=${entity}&id=${id}`);
    if (!res.ok) throw new Error(await readApiError(res, "Não foi possível carregar os comentários."));
    return (await res.json()).comentarios ?? [];
  }, [entity, id]);
  const { data: comments, loading, error: loadError, reload } = useFetched(fetchComments, NO_COMMENTS);
  const error = actionError ?? loadError;

  const mention = findMentionQuery(text, caret);
  const suggestions = mention ? filterMembers(team.filter((m) => m.id !== profile?.id), mention.query) : [];
  const showList = suggestions.length > 0;

  const pick = (index: number) => {
    const member = suggestions[index];
    if (!member || !mention) return;
    const next = insertMention(text, caret, mention.start, member);
    setText(next.text);
    setCaret(next.caret);
    setHighlight(0);
    requestAnimationFrame(() => {
      areaRef.current?.focus();
      areaRef.current?.setSelectionRange(next.caret, next.caret);
    });
  };

  const send = async () => {
    const problem = validateComment(text);
    if (problem) return setActionError(problem);
    setSending(true);
    setActionError(null);
    try {
      const res = await fetch("/api/comentarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entidade: entity, id, texto: text }),
      });
      if (!res.ok) throw new Error(await readApiError(res, "Não foi possível enviar o comentário."));
      setText("");
      setCaret(0);
      reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Não foi possível enviar o comentário.");
    } finally {
      setSending(false);
    }
  };

  const remove = async (commentId: number) => {
    setActionError(null);
    try {
      const res = await fetch(`/api/comentarios/${commentId}`, { method: "DELETE" });
      if (!res.ok) throw new Error(await readApiError(res, "Não foi possível excluir o comentário."));
      reload();
    } catch (e) {
      // Without a connection fetch itself fails (a TypeError in every browser): the person still needs to be told.
      setActionError(
        e instanceof Error && !(e instanceof TypeError) ? e.message : "Não foi possível excluir o comentário. Verifique a conexão e tente de novo."
      );
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showList) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setHighlight((h) => (h + (e.key === "ArrowDown" ? 1 : suggestions.length - 1)) % suggestions.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        pick(Math.min(highlight, suggestions.length - 1));
        return;
      }
      if (e.key === "Escape") {
        e.stopPropagation(); // closes the list, not the window behind it
        setCaret(0);
        return;
      }
    }
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void send();
    }
  };

  return (
    <section aria-label="Comentários" className="pt-4 border-t border-slate-100">
      <h3 className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-900 mb-3">
        <MessageSquare className="w-4 h-4 text-slate-500" />
        Comentários{comments.length > 0 && <span className="text-slate-400 font-normal">({comments.filter((c) => !c.removido).length})</span>}
      </h3>

      {loading ? (
        <p className="text-[12.5px] text-slate-500">Carregando…</p>
      ) : comments.length === 0 ? (
        <p className="text-[12.5px] text-slate-500">Nenhum comentário ainda. Use @ para chamar alguém da equipe.</p>
      ) : (
        <ul className="space-y-3 mb-4">
          {comments.map((c) => (
            <li key={c.id} className="rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-3 mb-1">
                <span className="text-[12px] font-semibold text-slate-900">{c.autorNome}</span>
                <span className="flex items-center gap-2 text-[11px] text-slate-400">
                  {formatDate(c.createdAt)}
                  {!c.removido && (c.autorId === profile?.id || profile?.accessLevel === "admin") && (
                    <button type="button" onClick={() => void remove(c.id)} aria-label="Excluir comentário" className="p-1 rounded hover:bg-slate-200 text-slate-400 hover:text-red-600">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </span>
              </div>
              {c.removido ? <p className="text-[12.5px] italic text-slate-400">Comentário removido.</p> : <CommentText text={c.texto} />}
            </li>
          ))}
        </ul>
      )}

      <div className="relative">
        <textarea
          ref={areaRef}
          rows={2}
          value={text}
          maxLength={COMMENT_MAX}
          disabled={sending}
          onChange={(e) => {
            setText(e.target.value);
            setCaret(e.target.selectionStart);
            setHighlight(0);
          }}
          onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
          onKeyDown={onKeyDown}
          placeholder="Escreva um comentário. Digite @ para mencionar alguém."
          aria-label="Novo comentário"
          aria-autocomplete="list"
          className={`${inputClass} border-slate-200 resize-y`}
        />
        {showList && (
          <ul role="listbox" aria-label="Pessoas da equipe" className="absolute left-0 right-0 bottom-full mb-1 z-10 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg py-1">
            {suggestions.map((m, i) => (
              <li
                key={m.id}
                role="option"
                aria-selected={i === highlight}
                onMouseDown={(e) => {
                  e.preventDefault(); // keeps the focus (and the caret) in the text box
                  pick(i);
                }}
                className={`px-3 py-2 text-[13px] cursor-pointer ${i === highlight ? "bg-slate-100" : ""}`}
              >
                <span className="font-medium text-slate-900">{m.name}</span>
                {m.role && <span className="text-slate-400"> · {m.role}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
      {error && <p role="alert" className="text-[12px] text-red-700 mt-1.5">{error}</p>}
      <div className="flex items-center justify-between mt-2">
        <span className="text-[11px] text-slate-400">Ctrl+Enter envia</span>
        <button
          type="button"
          onClick={() => void send()}
          disabled={sending || !text.trim()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 transition"
        >
          <Send className="w-3.5 h-3.5" />
          {sending ? "Enviando…" : "Comentar"}
        </button>
      </div>
    </section>
  );
}
