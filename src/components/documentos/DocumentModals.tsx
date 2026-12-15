"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui";
import { ModalShell, Notice, labelClass } from "@/components/workspace/shared";
import { api, field, LoadState, useApi, type Category } from "./shared";

export interface DocumentDetailData {
  id: number;
  name: string;
  subcategoryId: number;
  categoryId: number;
  category: string;
  subcategory: string;
  createdAt: string;
  validity: "vigente" | "a_vencer" | "vencido";
  revisions: {
    number: number;
    name: string;
    description: string;
    expiresOn: string | null;
    fileName: string;
    sizeBytes: number;
    uploadedByName: string;
    uploadedAt: string;
  }[];
}

interface Props {
  id: number;
  onClose: () => void;
  onDone: () => void;
}

export function EditDocumentModal({ id, onClose, onDone }: Props) {
  const doc = useApi<DocumentDetailData>(`/acervo/${id}`);
  const tree = useApi<{ categories: Category[] }>("/categorias");
  const [changes, setChanges] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const current = doc.data?.revisions[0];
  const value = {
    name: doc.data?.name ?? "",
    subcategoryId: String(doc.data?.subcategoryId ?? ""),
    description: current?.description ?? "",
    expiresOn: current?.expiresOn ?? "",
    ...changes,
  };
  const set = (field: string) => (e: React.ChangeEvent<{ value: string }>) => setChanges({ ...changes, [field]: e.target.value });

  const save = async () => {
    setBusy(true);
    setFailure(null);
    try {
      await api(`/acervo/${id}`, "PATCH", value);
      onDone();
    } catch (e) {
      setFailure((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <ModalShell eyebrow="Documento" title="Editar informações" titleId="editar-documento" onClose={onClose} busy={busy}
      footer={<><Button variant="ghost" onClick={onClose} disabled={busy}>Cancelar</Button><Button loading={busy} disabled={!doc.data} onClick={save}>Salvar</Button></>}>
      <Notice notice={failure ? { ok: false, text: failure } : null} onClose={() => setFailure(null)} />
      <LoadState loading={doc.loading} error={doc.error || tree.error} reload={() => { doc.reload(); tree.reload(); }} />
      {doc.data && (
        <>
          <p className="text-[12.5px] text-slate-500">Editar não cria uma nova revisão.</p>
          <label className="block"><span className={labelClass}>Nome *</span>
            <input className={field} value={value.name} maxLength={200} onChange={set("name")} /></label>
          <label className="block"><span className={labelClass}>Categoria e subcategoria *</span>
            <select className={field} value={value.subcategoryId} onChange={set("subcategoryId")}>
              {tree.data?.categories.map((c) => (
                <optgroup key={c.id} label={c.name}>
                  {c.subcategories.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </optgroup>
              ))}
            </select></label>
          <label className="block"><span className={labelClass}>Data de expiração</span>
            <input type="date" className={field} value={value.expiresOn} onChange={set("expiresOn")} /></label>
          <label className="block"><span className={labelClass}>Descrição</span>
            <textarea className={field} rows={3} maxLength={2000} value={value.description} onChange={set("description")} /></label>
        </>
      )}
    </ModalShell>
  );
}

export function DeleteDocumentModal({ id, name, onClose, onDone }: Props & { name: string }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const remove = async () => {
    setBusy(true);
    setFailure(null);
    try {
      await api(`/acervo/${id}`, "DELETE", { reason });
      onDone();
    } catch (e) {
      setFailure((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <ModalShell eyebrow="Excluir documento" title={name} titleId="excluir-documento" onClose={onClose} busy={busy}
      footer={<><Button variant="ghost" onClick={onClose} disabled={busy}>Cancelar</Button><Button variant="danger" loading={busy} disabled={!reason.trim()} onClick={remove}>Excluir</Button></>}>
      <Notice notice={failure ? { ok: false, text: failure } : null} onClose={() => setFailure(null)} />
      <p className="text-[13px] text-slate-600">O documento sai das listas e volta a contar como faltante. O histórico e os arquivos são preservados.</p>
      <label className="block"><span className={labelClass}>Motivo *</span>
        <textarea className={field} rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
    </ModalShell>
  );
}
