"use client";

import React, { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui";
import { EmptyPanel, Panel } from "@/components/workspace/shared";
import type { Compliance } from "@/modules/documentos";
import { field, formatPercent, LoadState, PrintHeader, Table, td, useApi, usePortal, type Category } from "./shared";

interface Report {
  total: Compliance;
  categories: (Compliance & { id: number; name: string; subcategories: (Compliance & { id: number; name: string; missingNames: string[] })[] })[];
}

export function ReportView() {
  const { projectId } = usePortal();
  const params = useSearchParams();
  const [category, setCategory] = useState(params.get("categoria") ?? "");
  const [subcategory, setSubcategory] = useState(params.get("subcategoria") ?? "");
  const query = new URLSearchParams({ projectId: String(projectId), categoria: category, subcategoria: subcategory });
  const { data, loading, error, reload } = useApi<Report>(`/relatorios?${query}`);
  const tree = useApi<{ categories: Category[] }>("/categorias");
  const categories = tree.data?.categories ?? [];
  const subcategories = categories.find((c) => String(c.id) === category)?.subcategories ?? [];
  const filtered = Boolean(category || subcategory);

  return (
    <>
      <div className="no-print flex flex-wrap items-center gap-2">
        <select className={`${field} sm:!w-60`} aria-label="Categoria" value={category} onChange={(e) => { setCategory(e.target.value); setSubcategory(""); }}>
          <option value="">Todas as categorias</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className={`${field} sm:!w-60`} aria-label="Subcategoria" value={subcategory} disabled={!category} onChange={(e) => setSubcategory(e.target.value)}>
          <option value="">Todas as subcategorias</option>
          {subcategories.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        {filtered && <Button variant="ghost" onClick={() => { setCategory(""); setSubcategory(""); }}>Relatório geral</Button>}
        <Button variant="secondary" disabled={!data} onClick={() => window.print()}>Imprimir</Button>
        {data && <a className="text-[13px] font-medium text-blue-700 hover:underline" href={`/api/documentos/relatorios?${query}&formato=csv`}>Exportar CSV</a>}
      </div>

      <PrintHeader title={filtered ? "Relatório de documentos (filtrado)" : "Relatório geral de documentos"} />
      <LoadState loading={loading} error={error} reload={reload} />

      {data && (
        <p className="text-[13px] text-slate-600">
          Meta {data.total.expected} · cadastrados {data.total.registered} · faltando {data.total.missing} · extras {data.total.extras} · cumprimento {formatPercent(data.total.percent)}
        </p>
      )}
      {!data && !loading && <Panel title="Relatório"><EmptyPanel title="Dados indisponíveis." description="O relatório aparece quando o banco de dados responder." /></Panel>}
      {data && data.categories.length === 0 && <Panel title="Relatório"><EmptyPanel title="Sem dados para mostrar." description="Cadastre categorias e a lista de documentos esperados." /></Panel>}

      {data?.categories.map((c) => (
        <Panel key={c.id} title={c.name} description={`${c.registered} de ${c.expected} · ${formatPercent(c.percent)}`}>
          <Table head={["Subcategoria", "Meta", "Cadastrados", "Faltando", "Extras", "Cumprimento"]}>
            {c.subcategories.map((s) => (
              <tr key={s.id}>
                <td className={td}>{s.name}</td>
                <td className={td}>{s.expected}</td>
                <td className={td}>{s.registered}</td>
                <td className={td}>{s.missing}</td>
                <td className={td}>{s.extras}</td>
                <td className={td}>{formatPercent(s.percent)}</td>
              </tr>
            ))}
          </Table>
          {c.subcategories.some((s) => s.missingNames.length) && (
            <div className="px-6 py-4 border-t border-slate-100 space-y-3">
              <h3 className="text-[11.5px] font-semibold uppercase tracking-wide text-slate-500">Documentos faltantes</h3>
              {c.subcategories.filter((s) => s.missingNames.length).map((s) => (
                <div key={s.id}>
                  <p className="text-[12.5px] font-semibold text-slate-700">{s.name}</p>
                  <ul className="list-disc pl-5 text-[12.5px] text-red-700">{s.missingNames.map((n) => <li key={n}>{n}</li>)}</ul>
                </div>
              ))}
            </div>
          )}
        </Panel>
      ))}
    </>
  );
}
