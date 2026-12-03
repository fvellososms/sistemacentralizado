"use client";

import React, { useMemo, useState } from "react";
import { Download, Save } from "lucide-react";
import { Button } from "@/components/ui";
import { validarModeloCsv } from "@/modules/checklists";
import { Notice, Panel, downloadFile, inputClass, labelClass, type NoticeState } from "@/components/workspace/shared";
import { sendJson } from "./AdminShell";

/** Example of the expected format: title line, then one question per line, optional "Icone" column. */
const EXEMPLO = "Checklist\tIcone\nCabo íntegro e sem emendas?\t01_capacete.svg\nChave de fenda isolada?\t\nDisco protegido?\t\n";

interface Props {
  /** Where the template is posted: the admin route (replaces a template with the same name) or the user route (new ones only). */
  endpoint: string;
  onSaved?: () => void;
}

/** Admin screen to create a checklist template by pasting its CSV (the same format as the file import). */
export function ChecklistEditor({ endpoint, onSaved }: Props) {
  const [nome, setNome] = useState("");
  const [csv, setCsv] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState<NoticeState>(null);

  const conferencia = useMemo(() => validarModeloCsv(nome, csv), [nome, csv]);
  const mostrarErro = (nome.trim() !== "" || csv.trim() !== "") && conferencia.erro;

  const salvar = async () => {
    if (conferencia.erro) return;
    setSalvando(true);
    try {
      await sendJson(endpoint, "POST", { arquivo: `${nome.trim()}.csv`, csv });
      setNome("");
      setCsv("");
      setAviso({ ok: true, text: `Checklist "${nome.trim()}" salvo com ${conferencia.itens.length} pergunta(s).` });
      onSaved?.();
    } catch (e) {
      setAviso({ ok: false, text: e instanceof Error ? e.message : "Não foi possível salvar o checklist." });
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Panel
      title="Novo checklist"
      description="Cole as perguntas em uma linha por pergunta. Copiar do Excel e colar aqui funciona."
      action={
        <Button variant="secondary" size="sm" onClick={() => downloadFile(EXEMPLO, "modelo-checklist.csv")}>
          <Download className="w-3.5 h-3.5" />
          Baixar modelo de exemplo
        </Button>
      }
    >
      <div className="p-4 sm:p-6 space-y-4">
        <Notice notice={aviso} onClose={() => setAviso(null)} />
        <div>
          <label htmlFor="ck-nome" className={labelClass}>Nome do checklist *</label>
          <input id="ck-nome" className={inputClass} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Furadeira de impacto" maxLength={255} />
        </div>
        <div>
          <label htmlFor="ck-csv" className={labelClass}>Perguntas *</label>
          <textarea
            id="ck-csv"
            className={`${inputClass} font-mono text-[12.5px] min-h-[200px]`}
            value={csv}
            onChange={(e) => setCsv(e.target.value)}
            placeholder={EXEMPLO}
            spellCheck={false}
          />
          <p className="mt-1.5 text-[12px] text-slate-500">
            A primeira linha é o título e é ignorada. Cada linha seguinte é uma pergunta, na primeira coluna. Para ícone, use uma coluna chamada <b>Icone</b> (ex.: 01_capacete.svg).
          </p>
        </div>
        {mostrarErro ? (
          <p role="alert" className="text-[12.5px] text-red-700">{conferencia.erro}</p>
        ) : conferencia.erro === null ? (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
            <p className="text-[12.5px] font-medium text-slate-800">{conferencia.itens.length} pergunta(s) encontrada(s)</p>
            <ol className="mt-2 list-decimal pl-5 text-[12.5px] text-slate-600 space-y-0.5">
              {conferencia.itens.slice(0, 5).map((item, i) => (
                <li key={i}>{item.pergunta}</li>
              ))}
            </ol>
            {conferencia.itens.length > 5 && <p className="mt-1 text-[12px] text-slate-500">e mais {conferencia.itens.length - 5}…</p>}
          </div>
        ) : null}
        <div className="flex justify-end">
          <Button onClick={() => void salvar()} disabled={conferencia.erro !== null} loading={salvando}>
            <Save className="w-3.5 h-3.5" />
            Salvar checklist
          </Button>
        </div>
      </div>
    </Panel>
  );
}
