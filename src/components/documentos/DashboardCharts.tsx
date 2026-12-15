"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui";
import { EmptyPanel, formatNumber } from "@/components/workspace/shared";
import type { Compliance } from "@/modules/documentos";
import { formatPercent } from "./shared";

// printers drop background colours unless asked to keep them
const keepColor = "[print-color-adjust:exact] [-webkit-print-color-adjust:exact]";
const card = "bg-white rounded-2xl border border-slate-200/80";

/** Completion ring with the fraction and the three numbers below it. */
export function CompletionCard({ total }: { total: Compliance | null }) {
  const radius = 91.5;
  const length = 2 * Math.PI * radius;
  const percent = total?.percent ?? null;
  const show = (n: number | undefined) => (n === undefined ? "—" : formatNumber(n));
  const share = (n: number) => (total && total.expected ? formatPercent(Math.round((n / total.expected) * 10000) / 100) : "");

  return (
    <section className={`${card} p-6 flex flex-col items-center justify-center`} aria-label="Conclusão do acervo">
      <div className="relative w-48 h-48">
        <svg viewBox="0 0 196 196" className="w-full h-full -rotate-90" aria-hidden>
          <defs>
            <linearGradient id="anel-conclusao" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#2563EB" />
            </linearGradient>
          </defs>
          <circle cx="98" cy="98" r={radius} fill="none" strokeWidth="13" className="stroke-slate-100" />
          {percent !== null && percent > 0 && (
            <circle cx="98" cy="98" r={radius} fill="none" stroke="url(#anel-conclusao)" strokeWidth="13" strokeLinecap="round"
              strokeDasharray={length} strokeDashoffset={length * (1 - percent / 100)} />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[12px] text-slate-500">Concluído</span>
          <span className="text-[28px] font-semibold text-slate-900 tracking-tight">{total ? formatPercent(percent) : "—"}</span>
        </div>
      </div>
      <p className="mt-2 text-[12.5px] font-semibold text-slate-500">{total ? `${total.registered}/${total.expected}` : "—"}</p>

      <dl className="mt-5 grid w-full grid-cols-3 gap-2 text-center">
        {[
          { label: "Meta de documentos", value: show(total?.expected), note: "" },
          { label: "Atendidos", value: show(total?.registered), note: total ? share(total.registered) : "" },
          { label: "Faltando", value: show(total?.missing), note: total ? share(total.missing) : "" },
        ].map((s) => (
          <div key={s.label}>
            <dt className="text-[11.5px] text-slate-500 leading-tight min-h-8">{s.label}</dt>
            <dd className="text-[20px] font-semibold text-slate-900">{s.value}</dd>
            <dd className="text-[11px] text-slate-400">{s.note}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

type CategoryTotal = Compliance & { id: number; name: string };

/** One bar per category: registered and missing side by side, with the goal as a thin line below. */
export function ConsolidatedCard({
  total,
  categories,
  onExport,
}: {
  total: Compliance | null;
  categories: CategoryTotal[];
  onExport: () => void;
}) {
  const [open, setOpen] = useState(false);
  const largest = Math.max(1, ...categories.map((c) => c.expected));
  const choose = (action: () => void) => () => {
    setOpen(false);
    action();
  };

  return (
    <section className={`${card} flex flex-col min-w-0`} aria-label="Consolidado de documentos">
      <div className="flex items-start justify-between px-6 pt-5">
        <div>
          <span className="block text-[12px] text-slate-500">Total</span>
          <strong className="text-[26px] font-semibold text-slate-900 tracking-tight">{total ? formatNumber(total.expected) : "—"}</strong>
        </div>
        <div className="relative no-print" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
          <Button variant="ghost" size="sm" aria-label="Mais opções" aria-expanded={open} disabled={!total} onClick={() => setOpen(!open)}>
            <Menu className="w-4 h-4" />
          </Button>
          {open && (
            <div className="absolute right-0 z-20 mt-1 w-40 rounded-xl border border-slate-200 bg-white p-1 shadow-lg" onMouseLeave={() => setOpen(false)}>
              <Button variant="ghost" size="sm" className="w-full !justify-start" onClick={choose(() => window.print())}>Imprimir</Button>
              <Button variant="ghost" size="sm" className="w-full !justify-start" onClick={choose(onExport)}>Exportar CSV</Button>
            </div>
          )}
        </div>
      </div>

      {categories.length === 0 ? (
        <EmptyPanel
          title={total ? "Nenhuma categoria cadastrada." : "Dados indisponíveis."}
          description={total ? "Importe a lista de documentos esperados na Administração." : "Tente novamente quando o banco de dados responder."}
        />
      ) : (
        <div className="flex-1 flex flex-col justify-center gap-4 px-6 py-4">
          {categories.map((c) => (
            <Link key={c.id} href={`/documentos/relatorios?categoria=${c.id}`} title="Ver relatório da categoria"
              className="group grid grid-cols-[minmax(0,7rem)_1fr_auto] sm:grid-cols-[minmax(0,10rem)_1fr_4.5rem] items-center gap-3">
              <span className="text-right text-[12.5px] text-slate-600 group-hover:text-slate-900 group-hover:font-medium">{c.name}</span>
              <span className="block">
                {/* the width compares the goals; a small category keeps room for its numbers */}
                <span className="block min-w-14" style={{ width: `${(c.expected / largest) * 100}%` }}>
                  <span className="flex h-6 overflow-hidden rounded-md bg-slate-100">
                    {[
                      { value: c.registered, color: "bg-emerald-500", label: "cadastrados" },
                      { value: c.missing, color: "bg-red-500", label: "faltantes" },
                    ].map((s) =>
                      s.value > 0 ? (
                        <span key={s.label} title={`${s.value} ${s.label}`} style={{ flexGrow: s.value }}
                          className={`flex basis-0 min-w-7 items-center justify-center text-[11.5px] font-semibold text-white ${s.color} ${keepColor}`}>
                          {s.value}
                        </span>
                      ) : null
                    )}
                  </span>
                  <span className={`mt-1 block h-[3px] rounded-full bg-blue-600 ${keepColor}`} />
                </span>
              </span>
              <span className="text-[12px] text-blue-700 whitespace-nowrap">Meta <strong>{c.expected}</strong></span>
            </Link>
          ))}
        </div>
      )}

      <div className="flex flex-wrap justify-center gap-4 pb-4 text-[11.5px] text-slate-500">
        {[
          ["bg-emerald-500", "Cadastrados"],
          ["bg-red-500", "Faltantes"],
          ["bg-blue-600", "Meta"],
        ].map(([color, label]) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <i className={`w-2.5 h-2.5 rounded-sm ${color} ${keepColor}`} /> {label}
          </span>
        ))}
      </div>
    </section>
  );
}
