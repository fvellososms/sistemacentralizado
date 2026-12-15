"use client";

import React, { type ReactNode } from "react";
import { Alert, Button } from "@/components/ui";
import { useFetched } from "@/components/workspace/shared";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { canPortal, type PortalProfile } from "@/modules/documentos";
import { PortalContext } from "./shared";

const TABS = [
  { href: "/documentos", label: "Dashboard" },
  { href: "/documentos/acervo", label: "Documentos" },
  { href: "/documentos/gerenciamento", label: "Gerenciamento", needs: "publicar" as const },
  { href: "/documentos/relatorios", label: "Relatórios" },
  { href: "/documentos/administracao", label: "Administração", needs: "administrar" as const },
];

type Access =
  | { kind: "ok"; profile: PortalProfile }
  | { kind: "blocked"; message: string } // no permission, or switched off on purpose
  | { kind: "offline"; message: string }; // the database could not answer

const OFFLINE = "Não foi possível consultar o banco de dados.";

async function fetchAccess(): Promise<Access> {
  try {
    const res = await fetch("/api/documentos/acesso");
    const data = (await res.json().catch(() => ({}))) as { profile?: PortalProfile; error?: string; code?: string };
    if (res.ok && data.profile) return { kind: "ok", profile: data.profile };
    const blocked = res.status === 401 || res.status === 403 || data.code === "PORTAL_DESATIVADO";
    return { kind: blocked ? "blocked" : "offline", message: data.error || OFFLINE };
  } catch {
    return { kind: "offline", message: OFFLINE };
  }
}

export function PortalShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { activeProject, profile: account } = useApp();
  const { data: access, reload } = useFetched<Access | null>(fetchAccess, null);
  // Without the database the profile is unknown. The screens still open, empty: every piece of data and
  // every change is checked again by the server, so this only decides which tabs are drawn.
  const profile: PortalProfile | null =
    access?.kind === "ok" ? access.profile
      : access?.kind === "offline" ? (account?.accessLevel === "admin" ? "administrador" : "visualizador")
        : null;

  return (
    <div className="space-y-6">
      <div className="no-print">
        <h1 className="text-[22px] md:text-[26px] font-semibold text-slate-900 tracking-tight leading-tight">Portal de Documentos</h1>
        <p className="text-[13px] text-slate-500 mt-1">
          Acervo técnico{activeProject ? ` de ${activeProject.name}` : ""}: o que já existe, o que falta e o que vence.
        </p>
      </div>

      {!access && <p className="py-10 text-center text-[13px] text-slate-500">Carregando…</p>}

      {/* A database failure is reported by each screen; only a refusal of access is reported here. */}
      {access?.kind === "blocked" && (
        <Alert tone="warning" action={<Button variant="secondary" size="sm" onClick={reload}>Tentar novamente</Button>}>
          {access.message}
        </Alert>
      )}

      {profile && !activeProject && <p className="text-[13px] text-slate-500">Selecione uma obra no topo da tela.</p>}

      {profile && activeProject && (
        <PortalContext.Provider value={{ profile, projectId: activeProject.id, projectName: activeProject.name }}>
          <nav aria-label="Seções do portal" className="no-print flex gap-1 overflow-x-auto p-1 rounded-xl bg-slate-100 w-fit max-w-full">
            {TABS.filter((t) => !t.needs || canPortal(profile, t.needs)).map((t) => {
              const active = t.href === "/documentos" ? pathname === t.href : pathname.startsWith(t.href);
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-medium whitespace-nowrap transition ${
                    active ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  {t.label}
                </Link>
              );
            })}
          </nav>
          <div key={`${activeProject.id}-${access?.kind}`} className="space-y-6">{children}</div>
        </PortalContext.Provider>
      )}
    </div>
  );
}
