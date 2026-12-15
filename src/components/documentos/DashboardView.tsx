"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { Button } from "@/components/ui";
import { EmptyPanel, MetricCard, Panel, downloadFile, formatNumber } from "@/components/workspace/shared";
import { GROWTH_PERIODS, toCsv, type Compliance, type GrowthPeriod, type GrowthPoint, type Validity } from "@/modules/documentos";
import { CompletionCard, ConsolidatedCard } from "./DashboardCharts";
import { LoadState, PrintHeader, Table, ValidityBadge, formatDate, formatPercent, linkButton, td, useApi, usePortal } from "./shared";

interface Dashboard {
  total: Compliance;
  validity: Record<Validity, number>;
  categories: (Compliance & { id: number; name: string; subcategories: (Compliance & { id: number; name: string })[] })[];
  attention: { id: number; name: string; expiresOn: string; validity: Validity }[];
  growth: GrowthPoint[];
}

function Bar({ label, href, data, strong }: { label: string; href: string; data: Compliance; strong?: boolean }) {
  return (
    <Link href={href} className="block rounded-lg px-2 py-1.5 -mx-2 hover:bg-slate-50">
      <div className="flex justify-between gap-3 text-[12.5px]">
        <span className={strong ? "font-semibold text-slate-900" : "text-slate-600 pl-3"}>{label}</span>
        <span className="text-slate-500 whitespace-nowrap">
          {data.registered} de {data.expected} · faltam {data.missing} · {formatPercent(data.percent)}
        </span>
      </div>
      <div className="h-1.5 mt-1 rounded-full bg-slate-100 overflow-hidden">
        <div className="h-full rounded-full bg-emerald-500" style={{ width: `${data.percent ?? 0}%` }} />
      </div>
    </Link>
  );
}

const bucketLabel = (key: string) => (key.length === 7 ? `${key.slice(5)}/${key.slice(2, 4)}` : `${key.slice(8)}/${key.slice(5, 7)}`);

export function DashboardView() {
  const { projectId } = usePortal();
  const [period, setPeriod] = useState<GrowthPeriod>("ano");
  const { data, loading, error, reload } = useApi<Dashboard>(`/dashboard?projectId=${projectId}&periodo=${period}`);

  if (!data && loading) return <LoadState loading error={null} reload={reload} />;
  // Without data the screen keeps its shape and shows "—": a zero would look like a real number.
  const total: Compliance = data?.total ?? { expected: 0, registered: 0, missing: 0, extras: 0, percent: null };
  const categories = data?.categories ?? [];
  const attention = data?.attention ?? [];
  const growth = data?.growth ?? [];
  const show = (n: number | undefined) => (data && n !== undefined ? formatNumber(n) : "—");
  const validity = data?.validity;
  const unavailable = <EmptyPanel title="Dados indisponíveis." description="Tente novamente quando o banco de dados responder." />;
  const max = Math.max(1, ...growth.map((g) => g.total));

  const exportCsv = () =>
    downloadFile(
      toCsv([
        ["Categoria", "Subcategoria", "Meta", "Cadastrados", "Faltando", "Cumprimento (%)"],
        ["Total", "", total.expected, total.registered, total.missing, total.percent ?? "sem meta"],
        ...categories.flatMap((c) =>
          c.subcategories.map((s) => [c.name, s.name, s.expected, s.registered, s.missing, s.percent ?? "sem meta"])
        ),
      ]),
      "painel-documentos.csv"
    );

  return (
    <>
      <LoadState loading={false} error={error} reload={reload} />

      <PrintHeader title="Painel do acervo de documentos" />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <CompletionCard total={data?.total ?? null} />
        <ConsolidatedCard total={data?.total ?? null} categories={categories} onExport={exportCsv} />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <MetricCard icon={CheckCircle2} iconClass="bg-emerald-50 text-emerald-600" tag={null} value={show(validity?.vigente)} label="Vigentes" />
        <MetricCard icon={Clock} iconClass="bg-amber-50 text-amber-600" tag={null} value={show(validity?.a_vencer)} label="A vencer" />
        <MetricCard icon={AlertTriangle} iconClass="bg-red-50 text-red-600" tag={null} value={show(validity?.vencido)} label="Vencidos" />
      </div>

      <Panel title="Cumprimento por categoria e subcategoria" description="Clique para abrir o relatório filtrado.">
        {!data ? unavailable : categories.length === 0 ? (
          <EmptyPanel title="Nenhuma categoria cadastrada." description="O administrador pode importar a lista de documentos esperados na Administração." />
        ) : (
          <div className="p-6 space-y-4">
            {categories.map((c) => (
              <div key={c.id} className="space-y-1">
                <Bar strong label={c.name} data={c} href={`/documentos/relatorios?categoria=${c.id}`} />
                {c.subcategories.map((s) => (
                  <Bar key={s.id} label={s.name} data={s} href={`/documentos/relatorios?categoria=${c.id}&subcategoria=${s.id}`} />
                ))}
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Vencidos e próximos do vencimento">
        {!data ? unavailable : attention.length === 0 ? (
          <EmptyPanel title="Nenhum documento vencido ou a vencer." description="Os documentos aparecem aqui dentro do prazo de alerta." />
        ) : (
          <Table head={["Documento", "Expira em", "Situação"]}>
            {attention.map((d) => (
              <tr key={d.id}>
                <td className={td}><Link className={linkButton} href={`/documentos/acervo/${d.id}`}>{d.name}</Link></td>
                <td className={td}>{formatDate(d.expiresOn)}</td>
                <td className={td}><ValidityBadge value={d.validity} /></td>
              </tr>
            ))}
          </Table>
        )}
      </Panel>

      <Panel title="Crescimento do acervo" description="Total de documentos no fim de cada período."
        action={
          <div className="flex flex-wrap gap-1">
            {(Object.keys(GROWTH_PERIODS) as GrowthPeriod[]).map((p) => (
              <Button key={p} size="sm" variant={p === period ? "primary" : "secondary"} onClick={() => setPeriod(p)}>
                {GROWTH_PERIODS[p]}
              </Button>
            ))}
          </div>
        }>
        {!data ? unavailable : (
        <div className="p-6 overflow-x-auto">
          <div className="flex items-end gap-1 h-44 min-w-[480px]">
            {growth.map((g) => (
              <div key={g.key} className="flex-1 flex flex-col items-center justify-end h-full" title={`${bucketLabel(g.key)}: ${g.total} no total, ${g.added} novos`}>
                <span className="text-[10.5px] text-slate-500">{g.total || ""}</span>
                <div className="w-full max-w-6 rounded-t bg-blue-500" style={{ height: `${(g.total / max) * 75}%` }} />
                <span className="text-[10px] text-slate-400 mt-1 whitespace-nowrap">{growth.length <= 12 ? bucketLabel(g.key) : ""}</span>
              </div>
            ))}
          </div>
          {growth.length > 12 && (
            <div className="flex justify-between text-[10.5px] text-slate-400 min-w-[480px]">
              <span>{bucketLabel(growth[0].key)}</span>
              <span>{bucketLabel(growth[growth.length - 1].key)}</span>
            </div>
          )}
        </div>
        )}
      </Panel>
    </>
  );
}
