"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui";
import { EmptyPanel, Panel } from "@/components/workspace/shared";
import { VALIDITY, canPortal, type Validity } from "@/modules/documentos";
import { DeleteDocumentModal, EditDocumentModal } from "./DocumentModals";
import { field, formatDate, linkButton, LoadState, Table, td, useApi, usePortal, ValidityBadge, type Category } from "./shared";

interface Listing {
  total: number;
  page: number;
  pages: number;
  items: { id: number; name: string; category: string; subcategory: string; expiresOn: string | null; createdAt: string; validity: Validity }[];
}

/** The collection. With `manage`, the same list with the maintenance actions. */
export function DocumentsView({ manage = false }: { manage?: boolean }) {
  const { projectId, profile } = usePortal();
  const [filters, setFilters] = useState({ busca: "", categoria: "", subcategoria: "", situacao: "", pagina: "1" });
  const [typed, setTyped] = useState("");
  const [editing, setEditing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<{ id: number; name: string } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setFilters((f) => (f.busca === typed ? f : { ...f, busca: typed, pagina: "1" })), 350);
    return () => clearTimeout(timer);
  }, [typed]);

  const query = new URLSearchParams({ projectId: String(projectId), ...filters });
  const { data, loading, error, reload } = useApi<Listing>(`/acervo?${query}`);
  const tree = useApi<{ categories: Category[] }>("/categorias");
  const categories = tree.data?.categories ?? [];
  const subcategories = categories.find((c) => String(c.id) === filters.categoria)?.subcategories ?? [];
  const change = (patch: Partial<typeof filters>) => setFilters((f) => ({ ...f, pagina: "1", ...patch }));
  const done = () => {
    setEditing(null);
    setDeleting(null);
    reload();
  };

  return (
    <>
      <Panel
        title={manage ? "Gerenciamento do acervo" : "Documentos"}
        description={data ? `${data.total} documento(s)` : undefined}
        action={manage && <Button variant="secondary" size="sm" onClick={() => window.print()}>Imprimir</Button>}
      >
        <div className="no-print grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <input className={field} placeholder="Buscar por nome ou descrição" aria-label="Buscar" value={typed} onChange={(e) => setTyped(e.target.value)} />
          <select className={field} aria-label="Categoria" value={filters.categoria} onChange={(e) => change({ categoria: e.target.value, subcategoria: "" })}>
            <option value="">Todas as categorias</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className={field} aria-label="Subcategoria" value={filters.subcategoria} disabled={!filters.categoria} onChange={(e) => change({ subcategoria: e.target.value })}>
            <option value="">Todas as subcategorias</option>
            {subcategories.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select className={field} aria-label="Situação" value={filters.situacao} onChange={(e) => change({ situacao: e.target.value })}>
            <option value="">Todas as situações</option>
            {Object.entries(VALIDITY).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>

        <LoadState loading={loading} error={error} reload={reload} />

        {data && data.items.length === 0 && (
          <EmptyPanel title="Nenhum documento encontrado." description="O envio de arquivos ainda não está disponível; os documentos aparecerão aqui quando puderem ser enviados." />
        )}

        {data && data.items.length > 0 && (
          <Table head={["ID", "Nome", "Categoria / Subcategoria", "Expira em", "Situação", ...(manage ? ["Ações"] : [])]}>
            {data.items.map((d) => (
              <tr key={d.id}>
                <td className={td}>{d.id}</td>
                <td className={td}><Link className={linkButton} href={`/documentos/acervo/${d.id}`}>{d.name}</Link></td>
                <td className={td}>{d.category} / {d.subcategory}</td>
                <td className={td}>{formatDate(d.expiresOn)}</td>
                <td className={td}><ValidityBadge value={d.validity} /></td>
                {manage && (
                  <td className={`${td} whitespace-nowrap space-x-2`}>
                    <Button variant="secondary" size="sm" onClick={() => setEditing(d.id)}>Editar</Button>
                    {canPortal(profile, "excluir") && <Button variant="ghost" size="sm" onClick={() => setDeleting(d)}>Excluir</Button>}
                  </td>
                )}
              </tr>
            ))}
          </Table>
        )}

        {data && data.pages > 1 && (
          <div className="no-print flex items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 text-[12.5px] text-slate-500">
            <Button variant="secondary" size="sm" disabled={data.page <= 1} onClick={() => change({ pagina: String(data.page - 1) })}>Anterior</Button>
            <span>Página {data.page} de {data.pages}</span>
            <Button variant="secondary" size="sm" disabled={data.page >= data.pages} onClick={() => change({ pagina: String(data.page + 1) })}>Próxima</Button>
          </div>
        )}
      </Panel>

      {editing !== null && <EditDocumentModal id={editing} onClose={() => setEditing(null)} onDone={done} />}
      {deleting && <DeleteDocumentModal id={deleting.id} name={deleting.name} onClose={() => setDeleting(null)} onDone={done} />}
    </>
  );
}
