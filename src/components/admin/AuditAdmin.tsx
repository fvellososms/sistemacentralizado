"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Briefcase, Building2, Download, Search, ShieldAlert, Users } from "lucide-react";
import {
  AUDIT_ACTIONS,
  AUDIT_ENTITIES,
  OFF_HOURS,
  auditActionLabel,
  auditLogsToCsv,
  distinctActors,
  filterAuditLogs,
  localDateHour,
  securitySummary,
  type AuditEntity,
  type AuditFilter,
  type SecuritySummary,
} from "@/modules/audit";
import type { AdminUserView } from "@/modules/users/application/admin-users";
import type { ClientCompany } from "@/modules/clients";
import type { Project } from "@/modules/projects";
import { Button } from "@/components/ui";
import { EmptyPanel, MetricCard, Panel, readApiError, useFetched } from "@/components/workspace/shared";
import { AdminShell, formatDateTime } from "./AdminShell";
import { fetchAdminProjects, fetchCompanies } from "./CompaniesAdmin";
import { WeeklyReportPanel } from "./WeeklyReportPanel";

interface AuditLog {
  id: number;
  actorName: string | null;
  action: string;
  entity: string;
  entityId: string | null;
  details: string | null;
  ip: string | null;
  createdAt: string;
}

const NO_LOGS: AuditLog[] = [];

const fetchLogs = (limit = 300, extra = "") => async (): Promise<AuditLog[]> => {
  const res = await fetch(`/api/admin/auditoria?limite=${limit}${extra}`);
  if (!res.ok) throw new Error(await readApiError(res, "Não foi possível carregar a auditoria."));
  return (await res.json()).logs ?? [];
};
const fetchRecentLogs = fetchLogs(300);
const fetchAuditPageLogs = fetchLogs(1000);
// Logins come on their own, so the many record changes do not push them out of the security panel.
const fetchAccessLogs = fetchLogs(1000, "&tipo=acessos");

function AuditTable({ logs }: { logs: AuditLog[] }) {
  if (!logs.length) return <EmptyPanel title="Nenhum registro de auditoria." description="As ações administrativas aparecem aqui." />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[13px]">
        <thead>
          <tr className="border-b border-slate-100 text-slate-500">
            {["Data", "Quem", "Ação", "Registro", "Detalhes", "IP"].map((h, i) => (
              <th key={h} className={`py-3 ${i === 0 ? "px-6" : "px-3"} font-medium text-[11px] uppercase tracking-wider`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {logs.map((l) => (
            <tr key={l.id} className="hover:bg-slate-50/50 transition align-top">
              <td className="py-3 px-6 text-[12px] text-slate-500 whitespace-nowrap">{formatDateTime(l.createdAt)}</td>
              <td className="py-3 px-3 text-slate-800">{l.actorName ?? "Sistema"}</td>
              <td className="py-3 px-3 font-medium text-slate-900">{auditActionLabel(l.action)}</td>
              <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                {AUDIT_ENTITIES[l.entity as AuditEntity] ?? l.entity}
                {l.entityId ? ` #${l.entityId}` : ""}
              </td>
              <td className="py-3 px-3 text-[12px] text-slate-600">{l.details ?? "—"}</td>
              <td className="py-3 px-3 text-[12px] text-slate-500 whitespace-nowrap">{l.ip ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const selectClass = "px-3 py-2 text-[13px] rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-4 focus:ring-slate-100";

const REASON_LABEL = { off_hours: "Fora do horário", new_ip: "IP novo" } as const;

function SecurityPanel({ summary }: { summary: SecuritySummary }) {
  const max = Math.max(1, ...summary.perDay.map((d) => d.count));
  const cards = [
    { label: "Logins hoje", value: summary.loginsToday, warn: false },
    { label: "Logins em 7 dias", value: summary.logins7d, warn: false },
    { label: "Contas bloqueadas (7 dias)", value: summary.locks7d, warn: summary.locks7d > 0 },
    { label: `Fora do horário (${OFF_HOURS.start}h–${OFF_HOURS.end}h)`, value: summary.offHours7d, warn: summary.offHours7d > 0 },
    { label: "Logins de IP novo (7 dias)", value: summary.newIps7d, warn: summary.newIps7d > 0 },
  ];
  return (
    <div className="p-6 space-y-5 border-b border-slate-100">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {cards.map((c) => (
          <div key={c.label} className={`p-3.5 rounded-xl border ${c.warn ? "border-amber-200 bg-amber-50/60" : "border-slate-200 bg-slate-50/50"}`}>
            <div className={`text-[22px] font-semibold ${c.warn ? "text-amber-700" : "text-slate-900"}`}>{c.value}</div>
            <div className="text-[11.5px] text-slate-500 leading-snug">{c.label}</div>
          </div>
        ))}
      </div>

      <div>
        <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 mb-2">Logins por dia (14 dias)</div>
        <div className="flex items-end gap-1.5 h-20" role="img" aria-label={`Logins por dia: ${summary.perDay.map((d) => `${d.date.slice(8)}/${d.date.slice(5, 7)}: ${d.count}`).join(", ")}`}>
          {summary.perDay.map((d) => (
            <div key={d.date} className="flex-1 flex flex-col items-center justify-end h-full gap-1" title={`${d.date.slice(8)}/${d.date.slice(5, 7)}: ${d.count} login(s)`}>
              <span className="text-[10px] text-slate-500">{d.count || ""}</span>
              <div className="w-full rounded-t bg-slate-800/80" style={{ height: `${Math.max(d.count ? 6 : 2, (d.count / max) * 52)}px`, opacity: d.count ? 1 : 0.2 }} />
              <span className="text-[9.5px] text-slate-400">{d.date.slice(8)}</span>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 mb-2">Logins para revisar (7 dias)</div>
        {summary.alerts.length === 0 ? (
          <p className="text-[12.5px] text-slate-500">Nenhum login fora do horário ou de IP novo.</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 text-[12.5px]">
            {summary.alerts.slice(0, 8).map(({ log, reasons }) => (
              <li key={log.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2.5">
                <span className="font-medium text-slate-900">{log.actorName ?? "—"}</span>
                <span className="text-slate-500">{formatDateTime(log.createdAt)}</span>
                <span className="text-slate-500">{log.ip ?? "IP desconhecido"}</span>
                {reasons.map((r) => (
                  <span key={r} className="px-1.5 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-[10.5px] font-semibold text-amber-800">{REASON_LABEL[r]}</span>
                ))}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function downloadCsv(logs: AuditLog[]) {
  const blob = new Blob([auditLogsToCsv(logs)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `auditoria-${localDateHour(new Date().toISOString()).date}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function AuditAdmin() {
  const { data: logs, loading, error } = useFetched(fetchAuditPageLogs, NO_LOGS);
  const [filter, setFilter] = useState<AuditFilter>({ actor: "", action: "", from: "", to: "", query: "" });
  const set = (patch: Partial<AuditFilter>) => setFilter((f) => ({ ...f, ...patch }));
  const filtered = useMemo(() => filterAuditLogs(logs, filter), [logs, filter]);
  const actors = useMemo(() => distinctActors(logs), [logs]);
  const { data: accessLogs } = useFetched(fetchAccessLogs, NO_LOGS);
  const summary = useMemo(() => securitySummary(accessLogs, localDateHour(new Date().toISOString()).date), [accessLogs]);
  const filtering = Object.values(filter).some(Boolean);

  return (
    <AdminShell title="Auditoria" description="Registro de quem criou, alterou, bloqueou ou verificou cada item administrativo.">
      <Panel
        title="Últimas ações"
        description={`${filtered.length} registro(s)${filtering ? ` de ${logs.length}` : ""} · últimos ${logs.length >= 1000 ? "1.000" : logs.length} registros carregados`}
        action={
          <Button variant="ghost" onClick={() => downloadCsv(filtered)} disabled={!filtered.length}>
            <Download className="w-4 h-4" />
            Exportar CSV
          </Button>
        }
      >
        {loading ? (
          <div className="p-10 text-center text-[13px] text-slate-500">Carregando…</div>
        ) : error ? (
          <p role="alert" className="m-6 p-3.5 rounded-xl border border-red-200 bg-red-50 text-[13px] text-red-800">{error}</p>
        ) : (
          <>
            <SecurityPanel summary={summary} />
            <div className="p-6 pb-3 grid grid-cols-2 lg:grid-cols-6 gap-3">
              <select aria-label="Filtrar por pessoa" value={filter.actor} onChange={(e) => set({ actor: e.target.value })} className={selectClass}>
                <option value="">Todas as pessoas</option>
                {actors.map((a) => <option key={a}>{a}</option>)}
              </select>
              <select aria-label="Filtrar por ação" value={filter.action} onChange={(e) => set({ action: e.target.value })} className={selectClass}>
                <option value="">Todas as ações</option>
                {Object.entries(AUDIT_ACTIONS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
              <input type="date" aria-label="De" value={filter.from} onChange={(e) => set({ from: e.target.value })} className={selectClass} />
              <input type="date" aria-label="Até" value={filter.to} onChange={(e) => set({ to: e.target.value })} className={selectClass} />
              <div className="relative col-span-2">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={filter.query}
                  onChange={(e) => set({ query: e.target.value })}
                  placeholder="Buscar texto ou IP…"
                  aria-label="Buscar na auditoria"
                  className={`${selectClass} w-full pl-9`}
                />
              </div>
            </div>
            {filtering && (
              <div className="px-6 pb-3">
                <button type="button" onClick={() => setFilter({ actor: "", action: "", from: "", to: "", query: "" })} className="text-[12px] font-medium text-slate-600 hover:text-slate-900">
                  Limpar filtros
                </button>
              </div>
            )}
            <AuditTable logs={filtered} />
          </>
        )}
      </Panel>
    </AdminShell>
  );
}

const NO_USERS: AdminUserView[] = [];
const NO_COMPANIES: ClientCompany[] = [];
const NO_PROJECTS: Project[] = [];

async function fetchUsers(): Promise<AdminUserView[]> {
  const res = await fetch("/api/admin/usuarios");
  if (!res.ok) throw new Error(await readApiError(res, "Não foi possível carregar os usuários."));
  return (await res.json()).users ?? [];
}

const tag = (text: string) => <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">{text}</span>;

export function AdminOverview() {
  const users = useFetched(fetchUsers, NO_USERS);
  const companies = useFetched(fetchCompanies, NO_COMPANIES);
  const projects = useFetched(fetchAdminProjects, NO_PROJECTS);
  const logs = useFetched(fetchRecentLogs, NO_LOGS);
  const error = users.error || companies.error || projects.error;

  const activeUsers = users.data.filter((u) => u.active);
  const attention = users.data.filter((u) => u.locked).length + projects.data.filter((p) => !p.clientCompanyId).length;

  return (
    <AdminShell title="Administração" description="Usuários, empresas clientes, obras e registro de ações do sistema.">
      {error && <p role="alert" className="p-3.5 rounded-xl border border-red-200 bg-red-50 text-[13px] text-red-800">{error}</p>}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricCard icon={Users} iconClass="bg-blue-50 text-blue-600" tag={tag("Usuários")} value={String(activeUsers.length)} label={`${activeUsers.filter((u) => u.accessLevel === "admin").length} administrador(es)`} />
        <MetricCard icon={Building2} iconClass="bg-teal-50 text-teal-600" tag={tag("Clientes")} value={String(companies.data.filter((c) => c.active).length)} label="Empresas ativas" />
        <MetricCard icon={Briefcase} iconClass="bg-violet-50 text-violet-600" tag={tag("Obras")} value={String(projects.data.length)} label={`${projects.data.filter((p) => p.clientCompanyId).length} vinculada(s) a clientes`} />
        <MetricCard
          icon={ShieldAlert}
          iconClass={attention ? "bg-amber-50 text-amber-600" : "bg-slate-100 text-slate-500"}
          tag={tag("Atenção")}
          value={String(attention)}
          label="Contas bloqueadas e obras sem cliente"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {[
          { href: "/admin/usuarios", title: "Criar acesso de funcionário", text: "Gera uma senha temporária com troca obrigatória" },
          { href: "/admin/empresas", title: "Cadastrar empresa cliente", text: "Aparece nas sugestões dos formulários" },
          { href: "/admin/obras", title: "Vincular obra a cliente", text: "Cada obra pertence a uma empresa" },
        ].map((a) => (
          <Link key={a.href} href={a.href} className="group flex items-center gap-3 p-4 rounded-2xl bg-white border border-slate-200/80 hover:border-slate-300 hover:shadow-sm transition-all">
            <div className="flex-1">
              <div className="text-[13.5px] font-semibold text-slate-900">{a.title}</div>
              <div className="text-[11.5px] text-slate-500">{a.text}</div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-slate-700 group-hover:translate-x-0.5 transition-all" />
          </Link>
        ))}
      </div>

      <WeeklyReportPanel />

      <Panel title="Ações recentes" description="Últimos registros da auditoria" action={<Link href="/admin/auditoria" className="text-[12px] font-medium text-slate-600 hover:text-slate-900">Ver tudo</Link>}>
        {logs.loading ? <div className="p-10 text-center text-[13px] text-slate-500">Carregando…</div> : <AuditTable logs={logs.data.slice(0, 8)} />}
      </Panel>
    </AdminShell>
  );
}
