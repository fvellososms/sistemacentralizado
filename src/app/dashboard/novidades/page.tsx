"use client";

import React from "react";
import { Sparkles } from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import { EmptyPanel, Panel, readApiError, useFetched } from "@/components/workspace/shared";

interface Secao {
  titulo: string;
  itens: string[];
}

interface Versao {
  titulo: string;
  data: string | null;
  nome: string | null;
  naoLancado: boolean;
  secoes: Secao[];
}

const SEM_VERSOES: Versao[] = [];
const dataBr = (iso: string) => iso.split("-").reverse().join("/");

async function carregar(): Promise<Versao[]> {
  const res = await fetch("/api/novidades");
  if (!res.ok) throw new Error(await readApiError(res, "Não foi possível carregar as novidades."));
  return (await res.json()).versoes ?? [];
}

export default function NovidadesPage() {
  const { data: versoes, loading, error } = useFetched(carregar, SEM_VERSOES);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-[20px] md:text-[22px] font-semibold text-slate-900 tracking-tight flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 flex items-center justify-center">
              <Sparkles className="w-4.5 h-4.5 text-amber-600" strokeWidth={2} />
            </div>
            <span>Novidades</span>
          </h1>
          <p className="text-[12.5px] text-slate-500 mt-1">Mudanças do sistema, da mais recente para a mais antiga.</p>
        </div>

        {loading ? (
          <div className="p-10 text-center text-[13px] text-slate-500">Carregando novidades…</div>
        ) : error ? (
          <p role="alert" className="p-6 text-[13px] text-red-700">{error}</p>
        ) : versoes.length === 0 ? (
          <EmptyPanel title="Nenhuma novidade registrada." description="As mudanças aparecem aqui conforme forem publicadas." />
        ) : (
          versoes.map((versao) => (
            <Panel
              key={versao.titulo}
              title={versao.naoLancado ? "Em desenvolvimento" : versao.nome ?? (versao.data ? dataBr(versao.data) : versao.titulo)}
              description={versao.naoLancado ? "Mudanças ainda não publicadas" : versao.nome && versao.data ? dataBr(versao.data) : undefined}
            >
              <div className="p-4 sm:p-6 space-y-5">
                {versao.secoes.map((secao) => (
                  <section key={secao.titulo}>
                    <h2 className="text-[12px] font-semibold uppercase tracking-wide text-slate-500 mb-2">{secao.titulo}</h2>
                    <ul className="list-disc pl-5 space-y-1.5 text-[13.5px] text-slate-700">
                      {secao.itens.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </Panel>
          ))
        )}
      </div>
    </AppLayout>
  );
}
