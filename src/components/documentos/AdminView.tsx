"use client";

import React, { useState } from "react";
import { Alert, Button } from "@/components/ui";
import { ModalShell, Notice, Panel, labelClass, type NoticeState } from "@/components/workspace/shared";
import { PORTAL_PROFILES, canPortal } from "@/modules/documentos";
import { api, field, formatMoment, LoadState, PrintHeader, Table, td, useApi, usePortal, type Category } from "./shared";

const SECTIONS = { acessos: "Acessos", categorias: "Categorias", lista: "Lista de esperados", configuracoes: "Configurações", historico: "Histórico" };

/** Runs a change, reports the outcome and reloads what is on screen. */
function useAction(reload: () => void) {
  const [notice, setNotice] = useState<NoticeState>(null);
  const [busy, setBusy] = useState(false);
  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    setNotice(null);
    try {
      await action();
      setNotice({ ok: true, text: success });
      reload();
      return true;
    } catch (e) {
      setNotice({ ok: false, text: (e as Error).message });
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, run, notice: <Notice notice={notice} onClose={() => setNotice(null)} /> };
}

interface Member {
  userId: number;
  name: string;
  email: string;
  profile: string | null;
  systemAdmin: boolean;
}

function Access() {
  const { data, loading, error, reload } = useApi<{ members: Member[] }>("/membros");
  const { busy, run, notice } = useAction(reload);
  return (
    <>
      {notice}
      <Panel title="Acessos ao portal" description="Quem não tem perfil não entra. As contas são criadas na administração do sistema.">
        <LoadState loading={loading} error={error} reload={reload} />
        {data && (
          <Table head={["Nome", "E-mail", "Perfil no portal"]}>
            {data.members.map((m) => (
              <tr key={m.userId}>
                <td className={td}>{m.name}</td>
                <td className={td}>{m.email}</td>
                <td className={td}>
                  {m.systemAdmin ? (
                    "Administrador (administrador do sistema)"
                  ) : (
                    <select className={`${field} !w-48`} aria-label={`Perfil de ${m.name}`} disabled={busy} value={m.profile ?? ""}
                      onChange={(e) => run(() => api("/membros", "PUT", { userId: m.userId, profile: e.target.value || null }), `Acesso de ${m.name} atualizado.`)}>
                      <option value="">Sem acesso</option>
                      {Object.entries(PORTAL_PROFILES).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                    </select>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </>
  );
}

type NameForm = { title: string; path: string; method: "POST" | "PATCH" | "DELETE"; categoryId?: number; name: string };

function Categories() {
  const { data, loading, error, reload } = useApi<{ categories: Category[] }>("/categorias");
  const { busy, run, notice } = useAction(reload);
  const [form, setForm] = useState<NameForm | null>(null);

  const submit = async () => {
    if (!form) return;
    const body = form.method === "DELETE" ? undefined : { name: form.name, categoryId: form.categoryId };
    if (await run(() => api(form.path, form.method, body), "Categorias atualizadas.")) setForm(null);
  };

  return (
    <>
      {!form && notice}
      <Panel title="Categorias e subcategorias" description="Só é possível remover o que não tem documentos nem itens esperados."
        action={<Button size="sm" onClick={() => setForm({ title: "Nova categoria", path: "/categorias", method: "POST", name: "" })}>Nova categoria</Button>}>
        <LoadState loading={loading} error={error} reload={reload} />
        {data?.categories.map((c) => (
          <div key={c.id} className="px-6 py-4 border-t border-slate-100 first:border-t-0">
            <div className="flex flex-wrap items-center gap-2">
              <strong className="text-[13.5px] text-slate-900 mr-auto">{c.name}</strong>
              <Button variant="secondary" size="sm" onClick={() => setForm({ title: "Nova subcategoria", path: "/subcategorias", method: "POST", categoryId: c.id, name: "" })}>Nova subcategoria</Button>
              <Button variant="ghost" size="sm" onClick={() => setForm({ title: "Renomear categoria", path: `/categorias/${c.id}`, method: "PATCH", name: c.name })}>Renomear</Button>
              <Button variant="ghost" size="sm" onClick={() => setForm({ title: "Remover categoria", path: `/categorias/${c.id}`, method: "DELETE", name: c.name })}>Remover</Button>
            </div>
            <ul className="mt-2 space-y-1">
              {c.subcategories.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-2 pl-4 text-[13px] text-slate-600">
                  <span className="mr-auto">{s.name}</span>
                  <Button variant="ghost" size="sm" onClick={() => setForm({ title: "Renomear subcategoria", path: `/subcategorias/${s.id}`, method: "PATCH", name: s.name })}>Renomear</Button>
                  <Button variant="ghost" size="sm" onClick={() => setForm({ title: "Remover subcategoria", path: `/subcategorias/${s.id}`, method: "DELETE", name: s.name })}>Remover</Button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Panel>

      {form && (
        <ModalShell eyebrow="Categorias" title={form.title} titleId="categoria-form" onClose={() => setForm(null)} busy={busy}
          footer={<><Button variant="ghost" onClick={() => setForm(null)} disabled={busy}>Cancelar</Button>
            <Button variant={form.method === "DELETE" ? "danger" : "primary"} loading={busy} disabled={!form.name.trim()} onClick={submit}>{form.method === "DELETE" ? "Remover" : "Salvar"}</Button></>}>
          {notice}
          {form.method === "DELETE" ? (
            <p className="text-[13px] text-slate-600">Remover “{form.name}”?</p>
          ) : (
            <label className="block"><span className={labelClass}>Nome *</span>
              <input autoFocus className={field} maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          )}
        </ModalShell>
      )}
    </>
  );
}

function ExpectedImport() {
  const { projectId, projectName } = usePortal();
  const [csv, setCsv] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const { busy, run, notice } = useAction(() => {});

  const send = () =>
    run(async () => {
      const r = await api<{ added: number; repeated: number }>("/esperados", "POST", { projectId, csv });
      setResult(`${r.added} documento(s) adicionado(s); ${r.repeated} já existia(m).`);
      setCsv("");
    }, "Lista importada.");

  return (
    <>
      {notice}
      {result && <Alert tone="info">{result}</Alert>}
      <Panel title="Lista de documentos esperados" description={`É a meta de ${projectName}. Importar acrescenta itens, sem apagar os existentes.`}>
        <div className="p-6 space-y-3">
          <p className="text-[12.5px] text-slate-500">Arquivo CSV (salve a planilha como “CSV UTF-8”) com as colunas categoria, subcategoria e nome. Categorias novas são criadas.</p>
          <input type="file" accept=".csv,text/csv" aria-label="Arquivo CSV" className="text-[13px]"
            onChange={(e) => e.target.files?.[0]?.text().then(setCsv)} />
          <textarea className={`${field} font-mono`} rows={8} aria-label="Conteúdo da lista" value={csv} onChange={(e) => setCsv(e.target.value)}
            placeholder={"categoria;subcategoria;nome\nApoio;Manual;Manual de operação.pdf"} />
          <Button loading={busy} disabled={!csv.trim()} onClick={send}>Importar</Button>
        </div>
      </Panel>
    </>
  );
}

interface Settings {
  enabled: boolean;
  maxFileMb: number;
  allowedExtensions: string[];
  availableExtensions: string[];
  alertDays: number;
}

function SettingsForm() {
  const { projectId, projectName } = usePortal();
  const { data, setData, loading, error, reload } = useApi<Settings>(`/configuracoes?projectId=${projectId}`);
  const { busy, run, notice } = useAction(reload);
  if (!data)
    return (
      <Panel title="Configurações">
        <div className="p-6"><LoadState loading={loading} error={error} reload={reload} /></div>
      </Panel>
    );
  const toggle = (e: string) =>
    setData({ ...data, allowedExtensions: data.allowedExtensions.includes(e) ? data.allowedExtensions.filter((x) => x !== e) : [...data.allowedExtensions, e] });

  return (
    <>
      {notice}
      <Panel title="Configurações">
        <div className="p-6 space-y-4 max-w-lg">
          <label className="block"><span className={labelClass}>Prazo de alerta de vencimento em {projectName} (dias)</span>
            <input type="number" min={1} max={365} className={field} value={data.alertDays} onChange={(e) => setData({ ...data, alertDays: Number(e.target.value) })} /></label>
          <label className="block"><span className={labelClass}>Tamanho máximo por arquivo (MB)</span>
            <input type="number" min={1} max={500} className={field} value={data.maxFileMb} onChange={(e) => setData({ ...data, maxFileMb: Number(e.target.value) })} /></label>
          <fieldset><legend className={labelClass}>Tipos de arquivo permitidos</legend>
            <div className="flex flex-wrap gap-3">
              {data.availableExtensions.map((e) => (
                <label key={e} className="flex items-center gap-1.5 text-[13px]"><input type="checkbox" checked={data.allowedExtensions.includes(e)} onChange={() => toggle(e)} />{e}</label>
              ))}
            </div></fieldset>
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={data.enabled} onChange={(e) => setData({ ...data, enabled: e.target.checked })} />
            Portal ativo (desmarque para manutenção; o restante do sistema não muda)</label>
          <Button loading={busy} onClick={() => run(() => api("/configuracoes", "PUT", { ...data, projectId }), "Configurações salvas.")}>Salvar</Button>
        </div>
      </Panel>
    </>
  );
}

const ACTION_LABELS: Record<string, string> = {
  documento_criado: "Documento cadastrado",
  documento_editado: "Documento editado",
  documento_excluido: "Documento excluído",
  revisao_criada: "Nova revisão",
  categoria_criada: "Categoria criada",
  categoria_editada: "Categoria renomeada",
  categoria_removida: "Categoria removida",
  subcategoria_criada: "Subcategoria criada",
  subcategoria_editada: "Subcategoria renomeada",
  subcategoria_removida: "Subcategoria removida",
  lista_esperados_importada: "Lista de esperados importada",
  permissao_alterada: "Acesso alterado",
  configuracoes_alteradas: "Configurações alteradas",
};

interface Action {
  id: number;
  userName: string;
  action: string;
  details: string | null;
  createdAt: string;
}

function History() {
  const [filters, setFilters] = useState({ usuario: "", de: "", ate: "" });
  const { data, loading, error, reload } = useApi<{ actions: Action[] }>(`/historico?${new URLSearchParams(filters)}`);
  return (
    <>
      <PrintHeader title="Histórico de ações do Portal de Documentos" />
      <Panel title="Histórico de ações" description="As 500 mais recentes do filtro."
        action={<Button variant="secondary" size="sm" onClick={() => window.print()}>Imprimir</Button>}>
        <div className="no-print grid gap-2 p-4 sm:grid-cols-3">
          <input className={field} placeholder="Usuário" aria-label="Usuário" value={filters.usuario} onChange={(e) => setFilters({ ...filters, usuario: e.target.value })} />
          <input type="date" className={field} aria-label="De" value={filters.de} onChange={(e) => setFilters({ ...filters, de: e.target.value })} />
          <input type="date" className={field} aria-label="Até" value={filters.ate} onChange={(e) => setFilters({ ...filters, ate: e.target.value })} />
        </div>
        <LoadState loading={loading} error={error} reload={reload} />
        {data && (
          <Table head={["Data e hora", "Usuário", "Ação", "Detalhes"]}>
            {data.actions.map((a) => (
              <tr key={a.id}>
                <td className={`${td} whitespace-nowrap`}>{formatMoment(a.createdAt)}</td>
                <td className={td}>{a.userName}</td>
                <td className={td}>{ACTION_LABELS[a.action] ?? a.action}</td>
                <td className={td}>{a.details}</td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
    </>
  );
}

export function AdminView() {
  const { profile } = usePortal();
  const [section, setSection] = useState<keyof typeof SECTIONS>("acessos");
  if (!canPortal(profile, "administrar")) return <Alert tone="warning">Área restrita ao administrador do portal.</Alert>;
  return (
    <>
      <div className="no-print flex flex-wrap gap-1">
        {(Object.keys(SECTIONS) as (keyof typeof SECTIONS)[]).map((key) => (
          <Button key={key} size="sm" variant={key === section ? "primary" : "secondary"} onClick={() => setSection(key)}>{SECTIONS[key]}</Button>
        ))}
      </div>
      {section === "acessos" && <Access />}
      {section === "categorias" && <Categories />}
      {section === "lista" && <ExpectedImport />}
      {section === "configuracoes" && <SettingsForm />}
      {section === "historico" && <History />}
    </>
  );
}
