"use client";

import React from "react";
import Link from "next/link";
import logo from "@/assets/images/logofvelloso.png";
import { BrandImage } from "./BrandImage";
import { brand } from "@/config/installation";
import { usePathname } from "next/navigation";
import { useApp } from "@/context/AppContext";
import { telaUsaObraAtiva } from "@/shared/navigation/obra-scope";
import { UserAvatar } from "./UserAvatar";
import { NotificationBell } from "./notifications/NotificationBell";
import {
  Building2,
  Calendar,
  AlertCircle,
  ChevronDown,
} from "lucide-react";

export function TopHeader() {
  const {
    projects,
    activeProject,
    setActiveProject,
    profile,
    openCreateModal,
    hasLocalDraft,
  } = useApp();

  const pathname = usePathname();
  const todayFormatted = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  return (
    <header className="sticky top-0 z-20 bg-white/80 backdrop-blur-xl border-b border-slate-200/60">
      <div className="px-4 md:px-8 py-3">
        {/* Mobile Header: Logo + Seletor de Obra + Ações */}
        <div className="flex items-center justify-between gap-2 md:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <Link href="/dashboard" className="flex items-center shrink-0">
              <BrandImage
                builtIn={logo}
                custom={brand.logo}
                alt={brand.name}
                className="h-7 w-auto object-contain"
                size={{ width: 112, height: 28 }}
                priority
              />
            </Link>

            {/* Seletor de Obra no Mobile */}
            <div className="relative shrink min-w-0">
              <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-xl bg-slate-100/90 border border-slate-200/80 text-slate-800">
                <Building2 className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                <span className="text-[11.5px] font-semibold truncate max-w-[105px] xs:max-w-[145px]">
                  {activeProject?.name || "Selecionar obra"}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </div>
              <select
                value={activeProject?.id || ""}
                onChange={(e) => {
                  const found = projects.find(
                    (p) => p.id === parseInt(e.target.value, 10)
                  );
                  if (found) setActiveProject(found);
                }}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                aria-label="Selecionar obra ativa"
              >
                {projects.map((proj) => (
                  <option key={proj.id} value={proj.id}>
                    {proj.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <NotificationBell />
            {hasLocalDraft && (
              <button
                onClick={() => openCreateModal()}
                className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 transition"
                title="Rascunho pendente"
              >
                <AlertCircle className="w-4 h-4" />
              </button>
            )}
            <Link href="/perfil" className="block">
              <UserAvatar name={profile?.name} url={profile?.avatarUrl} className="w-8 h-8 text-[11px] ring-2 ring-slate-200" />
            </Link>
          </div>
        </div>

        {/* Desktop Header */}
        <div className="hidden md:flex items-center justify-between gap-3">
          {/* Project selector & date (desktop) */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative group">
              <button
                type="button"
                className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-100/80 hover:bg-slate-200/80 border border-slate-200/60 transition"
              >
                <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-slate-900 to-slate-700 flex items-center justify-center text-white shrink-0">
                  <Building2 className="w-3.5 h-3.5" strokeWidth={2.2} />
                </div>
                <div className="text-left">
                  <div className="text-[10px] font-medium text-slate-500 uppercase tracking-wider leading-none mb-0.5">
                    Obra ativa
                  </div>
                  <div className="text-[13px] font-semibold text-slate-900 leading-tight max-w-[200px] truncate">
                    {activeProject?.name || "Selecionar obra"}
                  </div>
                </div>
                <select
                  value={activeProject?.id || ""}
                  onChange={(e) => {
                    const found = projects.find(
                      (p) => p.id === parseInt(e.target.value, 10)
                    );
                    if (found) setActiveProject(found);
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                >
                  {projects.map((proj) => (
                    <option key={proj.id} value={proj.id}>
                      {proj.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400" />
              </button>
            </div>

            <div className="hidden lg:flex items-center gap-1.5 px-3 py-2 text-[12px] text-slate-500 font-medium capitalize">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>{todayFormatted}</span>
            </div>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            <NotificationBell />
            {hasLocalDraft && (
              <button
                onClick={() => openCreateModal()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium bg-amber-50 text-amber-700 border border-amber-200/80 hover:bg-amber-100 transition"
                title="Continuar rascunho"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                <span>Rascunho pendente</span>
              </button>
            )}
          </div>
        </div>
      </div>
      {!telaUsaObraAtiva(pathname) && (
        <p className="px-4 md:px-8 py-1.5 text-[11.5px] font-medium text-slate-600 bg-slate-50 border-t border-slate-200/60">
          Esta tela vale para todas as obras. A obra selecionada acima não altera o que aparece aqui.
        </p>
      )}
    </header>
  );
}
