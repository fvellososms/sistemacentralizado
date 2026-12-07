"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";

/** Shown when a screen breaks while it is being displayed. The rest of the system keeps working. */
export default function ErroDaTela({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Erro ao exibir a tela:", error);
  }, [error]);

  return (
    <main role="alert" className="flex min-h-[70vh] items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50">
          <AlertTriangle className="h-6 w-6 text-amber-600" strokeWidth={2} aria-hidden />
        </div>
        <h1 className="text-[18px] font-semibold tracking-tight text-slate-900">Não foi possível mostrar esta tela</h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600">
          Algo deu errado ao carregar. Seus dados não foram apagados. Tente de novo; se continuar, volte ao início ou avise o administrador.
        </p>
        <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-[13px] font-medium text-white transition hover:bg-slate-800"
          >
            <RefreshCw className="h-4 w-4" aria-hidden />
            Tentar novamente
          </button>
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-[13px] font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <Home className="h-4 w-4" aria-hidden />
            Ir para o início
          </Link>
        </div>
        {error.digest && <p className="mt-4 text-[11.5px] text-slate-400">Código do erro: {error.digest}</p>}
      </div>
    </main>
  );
}
