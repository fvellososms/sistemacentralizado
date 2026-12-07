"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, Download, Save, Upload } from "lucide-react";
import { Button } from "@/components/ui";
import { CHECKLIST_CSV_MAX_BYTES, modeloParaCsv, nomeDoModelo, validarModeloCsv } from "@/modules/checklists";
import { Notice, Panel, downloadFile, inputClass, labelClass, readApiError, useFetched, type NoticeState } from "@/components/workspace/shared";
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

interface ModeloDaLista {
  id: number;
  nome: string;
  totalItens: number;
}

const SEM_MODELOS: ModeloDaLista[] = [];

async function carregarModelos(): Promise<ModeloDaLista[]> {
  const res = await fetch("/api/qualidade/checklists");
  if (!res.ok) throw new Error(await readApiError(res, "Não foi possível carregar os checklists."));
  return (await res.json()).modelos ?? [];
}

interface Props {
  /** Where the template is posted: the admin route (replaces a template with the same name) or the user route (new ones only). */
  endpoint: string;
  onSaved?: () => void;
  /** Administrators may pick several files at once: each one is imported straight away (a same-name template is replaced). */
  permitirVarios?: boolean;
}

/**
 * Creates a checklist template by pasting its CSV, or edits one: pick an existing checklist to load its questions, change them
 * and save with the same name (the screen asks for confirmation, and the change goes to the activity log).
 */
export function ChecklistEditor({ endpoint, onSaved, permitirVarios = false }: Props) {
  const [nome, setNome] = useState("");
  const [csv, setCsv] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [importando, setImportando] = useState(false);
  const [carregandoModelo, setCarregandoModelo] = useState(false);
  /** The server said the name is taken (e.g. by a deactivated checklist): the next save must be a confirmed replacement. */
  const [conflito, setConflito] = useState(false);
  const { data: modelos, reload: recarregarModelos } = useFetched(carregarModelos, SEM_MODELOS);
  const [aviso, setAviso] = useState<NoticeState>(null);

  const conferencia = useMemo(() => validarModeloCsv(nome, csv), [nome, csv]);
  const mostrarErro = (nome.trim() !== "" || csv.trim() !== "") && conferencia.erro;
  const existente = modelos.find((m) => m.nome === nomeDoModelo(nome)) ?? null;
  const substituindo = existente !== null || conflito;

  /** Loads the questions of an existing checklist into the form, ready to be changed. */
  const editarExistente = async (idTexto: string) => {
    const id = Number(idTexto);
    if (!id) return;
    setCarregandoModelo(true);
    try {
      const res = await fetch(`/api/qualidade/checklists/${id}`);
      if (!res.ok) throw new Error(await readApiError(res, "Não foi possível carregar o checklist."));
      const { modelo } = (await res.json()) as { modelo: { nome: string; itens: { pergunta: string; icone: string | null }[] } };
      setNome(modelo.nome);
      setCsv(modeloParaCsv(modelo.nome, modelo.itens));
      setConflito(false);
      setAviso({ ok: true, text: `“${modelo.nome}” carregado. Mude o que precisar e clique em Substituir checklist.` });
    } catch (e) {
      setAviso({ ok: false, text: e instanceof Error ? e.message : "Não foi possível carregar o checklist." });
    } finally {
      setCarregandoModelo(false);
    }
  };

  const salvar = async () => {
    if (conferencia.erro) return;
    setSalvando(true);
    try {
      const nomeSalvo = nomeDoModelo(nome);
      const salvo = await sendJson<{ substituiu: boolean; perguntasAntes: number | null }>(endpoint, "POST", {
        arquivo: `${nomeSalvo}.csv`,
        csv,
        substituir: substituindo,
      });
      setNome("");
      setCsv("");
      setConflito(false);
      setAviso({
        ok: true,
        text: salvo.substituiu
          ? `Checklist "${nomeSalvo}" atualizado: ${salvo.perguntasAntes ?? "?"} → ${conferencia.itens.length} pergunta(s). As inspeções já feitas não mudaram, e a alteração ficou no histórico de ações.`
          : `Checklist "${nomeSalvo}" criado com ${conferencia.itens.length} pergunta(s).`,
      });
      recarregarModelos();
      onSaved?.();
    } catch (e) {
      if ((e as { code?: string }).code === "MODELO_EXISTE") {
        setConflito(true);
        recarregarModelos();
        setAviso({ ok: false, text: "Já existe um checklist com este nome (ele pode estar desativado). Se quiser trocar as perguntas dele, clique em Substituir checklist." });
      } else {
        setAviso({ ok: false, text: e instanceof Error ? e.message : "Não foi possível salvar o checklist." });
      }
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
      title="Criar ou editar checklist"
      description="Cole as perguntas, uma por linha (copiar do Excel e colar funciona), importe um arquivo CSV ou escolha um checklist existente para editar."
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
        {modelos.length > 0 && (
          <div>
            <label htmlFor="ck-existente" className={labelClass}>Editar um checklist que já existe</label>
            <select id="ck-existente" className={inputClass} value="" disabled={carregandoModelo} onChange={(e) => void editarExistente(e.target.value)}>
              <option value="">{carregandoModelo ? "Carregando…" : "Escolha para carregar as perguntas…"}</option>
              {modelos.map((m) => (
                <option key={m.id} value={m.id}>{m.nome} ({m.totalItens} perguntas)</option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label htmlFor="ck-nome" className={labelClass}>Nome do checklist *</label>
          <input
            id="ck-nome"
            className={inputClass}
            value={nome}
            onChange={(e) => {
              setNome(e.target.value);
              setConflito(false);
            }}
            placeholder="Ex.: Furadeira de impacto"
            maxLength={255}
          />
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
        {substituindo && (
          <div role="status" className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12.5px] text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
            <p>
              Já existe um checklist com este nome{existente ? ` (${existente.totalItens} perguntas)` : ""}. Ao salvar, as perguntas dele serão <b>substituídas</b>
              {conferencia.erro === null ? ` pelas ${conferencia.itens.length} deste texto` : ""}. As inspeções já feitas não mudam, e a alteração fica registrada no histórico de ações.
            </p>
          </div>
        )}
        <div className="flex justify-end">
          <Button onClick={() => void salvar()} disabled={conferencia.erro !== null} loading={salvando}>
            <Save className="w-3.5 h-3.5" />
            {substituindo ? "Substituir checklist" : "Salvar checklist"}
          </Button>
        </div>
      </div>
    </Panel>
  );
}
