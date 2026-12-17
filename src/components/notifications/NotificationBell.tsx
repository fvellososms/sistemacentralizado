"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AtSign, Bell, CheckCheck, ClipboardCheck, Clock, MessageSquare, Users, X } from "lucide-react";
import { PURGE_NOTICE, type Notice } from "@/modules/notifications";

const POLL_MS = 60_000;

const ICONS: Record<string, React.ReactNode> = {
  mencao: <AtSign className="w-4 h-4 text-sky-600" />,
  comentario: <MessageSquare className="w-4 h-4 text-slate-500" />,
  om_gerada: <ClipboardCheck className="w-4 h-4 text-amber-600" />,
  tarefa_concluida: <ClipboardCheck className="w-4 h-4 text-emerald-600" />,
  tarefas_atrasadas: <Clock className="w-4 h-4 text-rose-600" />,
  sem_tarefas: <Users className="w-4 h-4 text-amber-600" />,
};

const when = (iso: string) => {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  if (minutes < 1440) return `há ${Math.round(minutes / 60)} h`;
  return new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });
};

/** Bell of the header: unread count and the latest notices (mentions, comments, manager alerts). */
export function NotificationBell({ align = "right" }: { align?: "left" | "right" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notice[]>([]);
  const [unread, setUnread] = useState(0);
  const [phone, setPhone] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const refresh = useCallback(
    () =>
      fetch("/api/notificacoes", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!data) return;
          setItems(data.items ?? []);
          setUnread(data.unread ?? 0);
        })
        .catch(() => {
          // Optional: without data the bell stays quiet.
        }),
    []
  );

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => document.visibilityState === "visible" && void refresh(), POLL_MS);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [refresh]);

  // On phones the panel is a drawer on the right edge of the screen (below md, where the sidebar disappears).
  useEffect(() => {
    const query = window.matchMedia("(max-width: 767px)");
    const update = () => setPhone(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!box.current?.contains(target) && !panel.current?.contains(target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    // the page behind the drawer must not scroll under the finger
    const previous = document.body.style.overflow;
    if (phone) document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, phone]);

  const markRead = async (body: { ids?: number[]; todas?: boolean }) => {
    await fetch("/api/notificacoes", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => undefined);
    void refresh();
  };

  const openNotice = (n: Notice) => {
    if (!n.lida) void markRead({ ids: [n.id] });
    setOpen(false);
    if (n.link) router.push(n.link);
  };

  const panelBody = (
    <div
      ref={panel}
      role="dialog"
      aria-label="Notificações"
      className={`flex flex-col overflow-hidden border-slate-200 bg-white shadow-2xl ${
        phone
          ? "fixed right-0 top-14 bottom-0 z-50 w-[min(92vw,380px)] rounded-l-2xl border-y border-l pb-[env(safe-area-inset-bottom)]"
          : `absolute z-40 mt-2 w-[min(92vw,380px)] rounded-2xl border shadow-xl ${align === "right" ? "right-0" : "left-0"}`
      }`}
    >
      <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100">
        <span className="flex-1 text-[13px] font-semibold text-slate-900">Notificações</span>
        <button
          type="button"
          onClick={() => void markRead({ todas: true })}
          disabled={!unread}
          className="inline-flex items-center gap-1 text-[11.5px] font-medium text-slate-600 hover:text-slate-900 disabled:opacity-40"
        >
          <CheckCheck className="w-3.5 h-3.5" />
          {phone ? "Marcar todas" : "Marcar todas como lidas"}
        </button>
        {phone && (
          <button type="button" onClick={() => setOpen(false)} aria-label="Fechar notificações" className="-mr-1.5 p-2 rounded-xl text-slate-500 hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>
      {items.length === 0 ? (
        <p className="px-4 py-8 text-center text-[12.5px] text-slate-500">Nenhuma notificação por enquanto.</p>
      ) : (
        <ul className={`overflow-y-auto divide-y divide-slate-100 ${phone ? "flex-1" : "max-h-[60vh]"}`}>
          {items.map((n) => (
            <li key={n.id}>
              <button type="button" onClick={() => openNotice(n)} className={`w-full text-left flex gap-3 px-4 py-3 hover:bg-slate-50 transition ${n.lida ? "" : "bg-sky-50/50"}`}>
                <span className="mt-0.5 shrink-0">{ICONS[n.tipo] ?? <Bell className="w-4 h-4 text-slate-400" />}</span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[12.5px] text-slate-900 ${n.lida ? "" : "font-semibold"}`}>{n.titulo}</span>
                  {n.texto && <span className="block text-[12px] text-slate-500 line-clamp-2">{n.texto}</span>}
                  <span className="block text-[11px] text-slate-400 mt-0.5">{when(n.createdAt)}</span>
                </span>
                {!n.lida && <span className="mt-1.5 w-2 h-2 rounded-full bg-sky-500 shrink-0" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className="px-4 py-2.5 border-t border-slate-100 text-[11px] text-slate-400">{PURGE_NOTICE}</p>
    </div>
  );

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          if (!open) void refresh();
        }}
        aria-label={unread ? `Notificações: ${unread} não lida${unread > 1 ? "s" : ""}` : "Notificações"}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={open ? "Fechar notificações" : "Abrir notificações"}
        className={`relative p-2 rounded-xl transition ${open ? "bg-sky-100 text-sky-700 ring-1 ring-sky-200" : "text-slate-600 hover:bg-slate-100"}`}
      >
        <Bell className={`w-[18px] h-[18px] ${open ? "fill-sky-200" : ""}`} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold leading-[17px] text-center">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (phone ? createPortal(
        <>
          <div aria-hidden="true" onClick={() => setOpen(false)} className="fixed inset-x-0 top-14 bottom-0 z-40 bg-slate-900/40" />
          {panelBody}
        </>,
        document.body
      ) : panelBody)}
    </div>
  );
}
