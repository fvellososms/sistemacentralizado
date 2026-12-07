"use client";

import React, { useMemo, useState } from "react";
import { Download, Save, Upload } from "lucide-react";
import { Button } from "@/components/ui";
import { CHECKLIST_CSV_MAX_BYTES, nomeDoModelo, validarModeloCsv } from "@/modules/checklists";
import { Notice, Panel, downloadFile, inputClass, labelClass, type NoticeState } from "@/components/workspace/shared";
import { sendJson } from "./AdminShell";

/** Example of the usual format (most templates): a title line, then one question per line. */
const EXEMPLO = [
  "Checklist - Nome do equipamento",
  "O FUNCIONAMENTO DO MOTOR É BOM?",
  "O EQUIPAMENTO ESTÁ LIVRE DE VAZAMENTOS?",
  "OS DISPOSITIVOS DE PROTEÇÃO ESTÃO EM BOM ESTADO?",
  "O OPERADOR É HABILITADO E UTILIZA OS EPIS NECESSÁRIOS?",
  "",
].join("\n");

interface Props {
  /** Where the template is posted: the admin route (replaces a template with the same name) or the user route (new ones only). */
  endpoint: string;
  onSaved?: () => void;
  /** Administrators may pick several files at once: each one is imported straight away (a same-name template is replaced). */
  permitirVarios?: boolean;
}

/** Admin screen to create a checklist template by pasting its CSV (the same format as the file import). */
export function ChecklistEditor({ endpoint, onSaved, permitirVarios = false }: Props) {
  const [nome, setNome] = useState("");
  const [csv, setCsv] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [importando, setImportando] = useState(false);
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

  /** One file fills the form so it can be reviewed before saving; several files (administrators) are imported at once. */
  const importar = async (arquivos: FileList | null) => {
    const lista = arquivos ? [...arquivos] : [];
    if (!lista.length) return;
    setImportando(true);
    try {
      if (lista.length === 1) {
        const arquivo = lista[0];
        if (arquivo.size > CHECKLIST_CSV_MAX_BYTES) throw new Error("O arquivo deve ter até 256 KB.");
        setCsv(await arquivo.text());
        setNome(nomeDoModelo(arquivo.name));
        setAviso(null);
        return;
      }
      let ok = 0;
      const falhas: string[] = [];
      for (const arquivo of lista) {
        try {
          if (arquivo.size > CHECKLIST_CSV_MAX_BYTES) throw new Error("O arquivo deve ter até 256 KB.");
          await sendJson(endpoint, "POST", { arquivo: arquivo.name, csv: await arquivo.text() });
          ok++;
        } catch (e) {
          falhas.push(`${arquivo.name}: ${e instanceof Error ? e.message : "falha"}`);
        }
      }
      setAviso({ ok: falhas.length === 0, text: `${ok} checklist(s) importado(s).${falhas.length ? ` Erros: ${falhas.join(" ")}` : ""}` });
      onSaved?.();
    } catch (e) {
      setAviso({ ok: false, text: e instanceof Error ? e.message : "Não foi possível ler o arquivo." });
    } finally {
      setImportando(false);
    }
  };

  return (
    <Panel
      title="Novo checklist"
      description="Cole as perguntas, uma por linha (copiar do Excel e colar funciona), ou importe um arquivo CSV."
      action={
        <div className="flex flex-wrap items-center gap-2">
          <label
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-[12.5px] font-medium cursor-pointer bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 ${importando ? "opacity-60 pointer-events-none" : ""}`}
          >
            <Upload className="w-3.5 h-3.5" />
            {importando ? "Importando…" : permitirVarios ? "Importar CSV (um ou vários)" : "Importar CSV"}
            <input
              type="file"
              accept=".csv,text/csv,text/tab-separated-values"
              multiple={permitirVarios}
              className="sr-only"
              onChange={(e) => {
                void importar(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
          <Button variant="secondary" size="sm" onClick={() => downloadFile(EXEMPLO, "modelo-checklist.csv")}>
            <Download className="w-3.5 h-3.5" />
            Baixar modelo de exemplo
          </Button>
        </div>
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
            A primeira linha é o título e é ignorada. Cada linha seguinte é uma pergunta. Se a planilha tiver outras colunas, só a primeira é lida. (Opcional e raro: uma coluna chamada <b>Icone</b>, ex.: 01_capacete.svg, mostra um ícone na pergunta.)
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
