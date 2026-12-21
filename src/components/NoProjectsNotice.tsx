"use client";

import Link from "next/link";
import { Building2 } from "lucide-react";

/** Shown instead of the project screens while no project is registered (a new installation). */
export function NoProjectsNotice({ isAdmin }: { isAdmin: boolean }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100">
        <Building2 className="h-6 w-6 text-slate-600" aria-hidden />
      </div>
      <h1 className="text-[18px] font-semibold tracking-tight text-slate-900">Nenhuma obra cadastrada</h1>
      <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600">
        {isAdmin
          ? "Cadastre a primeira obra para começar a registrar RDOs, APRs e inspeções."
          : "Peça a um administrador para cadastrar a primeira obra."}
      </p>
      {isAdmin && (
        <Link
          href="/admin/obras"
          className="mt-5 inline-flex items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-[13px] font-medium text-white transition hover:bg-slate-800"
        >
          Cadastrar obra
        </Link>
      )}
    </div>
  );
}
