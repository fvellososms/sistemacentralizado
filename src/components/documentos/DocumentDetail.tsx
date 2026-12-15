"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Button } from "@/components/ui";
import { Panel } from "@/components/workspace/shared";
import { canPortal } from "@/modules/documentos";
import { DeleteDocumentModal, EditDocumentModal, type DocumentDetailData } from "./DocumentModals";
import { LoadState, PrintHeader, ValidityBadge, formatDate, formatMoment, linkButton, useApi, usePortal } from "./shared";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[11.5px] font-semibold text-slate-500">{label}</dt>
      <dd className="text-[13px] text-slate-800 mt-0.5 break-words">{children}</dd>
    </div>
  );
}

export function DocumentDetail({ id }: { id: string }) {
  const router = useRouter();
  const { profile } = usePortal();
  const { data, loading, error, reload } = useApi<DocumentDetailData>(`/acervo/${encodeURIComponent(id)}`);
  const [selected, setSelected] = useState<number | null>(null);
  const [modal, setModal] = useState<"edit" | "delete" | null>(null);

  if (!data)
    return (
      <>
        <Link href="/documentos/acervo" className={linkButton}>← Voltar aos documentos</Link>
        <LoadState loading={loading} error={error} reload={reload} />
      </>
    );
  const latest = data.revisions[0];
  const revision = data.revisions.find((r) => r.number === selected) ?? latest;

  return (
    <>
      <Link href="/documentos/acervo" className={`no-print ${linkButton}`}>← Voltar aos documentos</Link>
      <PrintHeader title={revision.name} />
      <LoadState loading={false} error={error} reload={reload} />

      {revision.number !== latest.number && (
        <Alert tone="warning" action={<Button variant="secondary" size="sm" onClick={() => setSelected(null)}>Voltar à atual</Button>}>
          Você está vendo uma revisão anterior.
        </Alert>
      )}

      <Panel
        title={revision.name}
        description={`Documento nº ${data.id}`}
        action={
          <div className="no-print flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => window.print()}>Imprimir</Button>
            {canPortal(profile, "publicar") && <Button variant="secondary" size="sm" onClick={() => setModal("edit")}>Editar</Button>}
            {canPortal(profile, "excluir") && <Button variant="ghost" size="sm" onClick={() => setModal("delete")}>Excluir</Button>}
          </div>
        }
      >
        <dl className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Categoria">{data.category}</Field>
          <Field label="Subcategoria">{data.subcategory}</Field>
          <Field label="Situação atual"><ValidityBadge value={data.validity} /></Field>
          <Field label="Criado em">{formatMoment(data.createdAt)}</Field>
          <Field label="Expira em">{formatDate(revision.expiresOn)}</Field>
          <Field label="Enviado por">{revision.uploadedByName}, em {formatMoment(revision.uploadedAt)}</Field>
          <Field label="Arquivo">{revision.fileName}</Field>
          <Field label="Descrição">{revision.description || "—"}</Field>
        </dl>
        <p className="no-print px-6 pb-5 text-[12.5px] text-slate-500">A visualização e o download do arquivo ainda não estão disponíveis.</p>
      </Panel>

      <Panel title="Revisões">
        <ul className="divide-y divide-slate-100">
          {data.revisions.map((r) => (
            <li key={r.number}>
              <button type="button" onClick={() => setSelected(r.number)} aria-current={r.number === revision.number}
                className={`w-full text-left px-6 py-3 text-[13px] hover:bg-slate-50 ${r.number === revision.number ? "bg-slate-50 font-semibold" : ""}`}>
                Rev. {String(r.number).padStart(2, "0")} · {formatMoment(r.uploadedAt)} · {r.uploadedByName}
                {r.number === latest.number && <span className="ml-2 text-[11px] text-emerald-700">atual</span>}
              </button>
            </li>
          ))}
        </ul>
      </Panel>

      {modal === "edit" && <EditDocumentModal id={data.id} onClose={() => setModal(null)} onDone={() => { setModal(null); reload(); }} />}
      {modal === "delete" && <DeleteDocumentModal id={data.id} name={latest.name} onClose={() => setModal(null)} onDone={() => router.push("/documentos/acervo")} />}
    </>
  );
}
