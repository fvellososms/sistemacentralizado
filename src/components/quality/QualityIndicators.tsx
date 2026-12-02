"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { ClipboardCheck, ListChecks } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { Panel, EmptyPanel, readApiError, useFetched } from "@/components/workspace/shared";
import {
  INDICATOR_MONTHS_OPTIONS,
  complianceByMonth,
  complianceByProject,
  complianceTone,
  lastInspectionByProject,
  monthLabel,
  omByProject,
  omIndicators,
  overallCompliance,
  topFailingItems,
  type InspectionRecency,
} from "@/modules/quality";
import type { QualityIndicatorsData } from "@/modules/quality/application/indicators";

const TONE_BAR = { bom: "bg-emerald-500", atencao: "bg-amber-500", critico: "bg-rose-500" } as const;
const TONE_TEXT = { bom: "text-emerald-700", atencao: "text-amber-700", critico: "text-rose-700" } as const;
const RECENCY: Record<InspectionRecency, { label: string; className: string }> = {
  em_dia: { label: "Em dia", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  atencao: { label: "Atenção", className: "bg-amber-50 text-amber-700 border-amber-200" },
  atrasada: { label: "Atrasada", className: "bg-rose-50 text-rose-700 border-rose-200" },
  sem_inspecao: { label: "Sem inspeção", className: "bg-slate-100 text-slate-600 border-slate-200" },
};

const brDate = (iso: string) => iso.split("-").reverse().join("/");
const pct = (value: number | null) => (value === null ? "—" : `${value}%`);
const selectClass = "px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-[12.5px] font-medium text-slate-700";

const EMPTY: QualityIndicatorsData = { hoje: "", meses: [], conformidade: [], itensReprovados: [], ultimasInspecoes: [], oportunidades: [] };

function Kpi({ label, value, hint, tone }: { label: string; value: string; hint: string; tone?: "bom" | "atencao" | "critico" | null }) {
  return (
    <div className="rounded-xl border border-slate-200/80 p-4">
      <div className="text-[10.5px] font-medium uppercase tracking-wider text-slate-400">{label}</div>
      <div className={`text-2xl font-semibold tracking-tight mt-1 ${tone ? TONE_TEXT[tone] : "text-slate-900"}`}>{value}</div>
      <div className="text-[11.5px] text-slate-500 mt-0.5">{hint}</div>
    </div>
  );
}

function Bar({ value, className }: { value: number | null; className: string }) {
  return (
    <div className="h-2 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
      <div className={`h-full rounded-full ${className}`} style={{ width: `${value ?? 0}%` }} />
    </div>
  );
}

/** Quality indicators of the dashboard: compliance by site and over time, failing items, OMs and last inspections. */
export function QualityIndicators() {
  const { projects, activeProject } = useApp();
  const [months, setMonths] = useState<number>(6);
  const [projectId, setProjectId] = useState<number | null>(null);

  const fetcher = useCallback(async (): Promise<QualityIndicatorsData> => {
    const res = await fetch(`/api/qualidade/indicadores?meses=${months}`);
    if (!res.ok) throw new Error(await readApiError(res, "Não foi possível carregar os indicadores."));
    return res.json();
  }, [months]);
  const { data, loading, error } = useFetched(fetcher, EMPTY);

  const geral = overallCompliance(data.conformidade, projectId);
  const serie = complianceByMonth(data.conformidade, data.meses, projectId);
  const porObra = complianceByProject(data.conformidade);
  const falhas = topFailingItems(data.itensReprovados, projectId);
  const oms = omIndicators(data.oportunidades, data.hoje, projectId);
  const omsPorObra = omByProject(data.oportunidades, data.hoje);
  const ultimas = lastInspectionByProject(projects, data.ultimasInspecoes, data.hoje);
  const escopo = projectId ? projects.find((p) => p.id === projectId)?.name ?? "Obra" : "Todas as obras";

  return (
    <Panel
      title="Indicadores de qualidade"
      description={`${escopo} · últimos ${months} meses`}
      action={
        <div className="flex flex-wrap gap-2">
          <select aria-label="Obra dos indicadores" value={projectId ?? ""} onChange={(e) => setProjectId(e.target.value ? Number(e.target.value) : null)} className={selectClass}>
            <option value="">Todas as obras</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select aria-label="Período dos indicadores" value={months} onChange={(e) => setMonths(Number(e.target.value))} className={selectClass}>
            {INDICATOR_MONTHS_OPTIONS.map((m) => <option key={m} value={m}>Últimos {m} meses</option>)}
          </select>
        </div>
      }
    >
      {error ? (
        <p role="alert" className="px-6 py-6 text-[13px] text-red-700">{error}</p>
      ) : loading ? (
        <p className="px-6 py-8 text-[13px] text-slate-500">Carregando indicadores…</p>
      ) : (
        <div className="p-4 sm:p-6 space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="Conformidade" value={pct(geral.percentage)} tone={complianceTone(geral.percentage)} hint={geral.percentage === null ? "Sem itens avaliados" : `${geral.evaluated} itens avaliados`} />
            <Kpi label="Inspeções" value={String(geral.inspecoes)} hint="No período" />
            <Kpi label="OMs vencidas" value={String(oms.porSituacao.vencida)} tone={oms.porSituacao.vencida > 0 ? "critico" : null} hint={`${oms.total} OMs registradas`} />
            <Kpi label="Encerradas no prazo" value={pct(oms.encerradasNoPrazo)} hint={oms.tempoMedioEncerramentoDias === null ? "Nenhuma encerrada" : `Média de ${oms.tempoMedioEncerramentoDias} dias para encerrar`} />
          </div>

          <section aria-labelledby="ind-evolucao">
            <h3 id="ind-evolucao" className="text-[13.5px] font-semibold text-slate-900 mb-3">Evolução da conformidade</h3>
            {serie.every((m) => m.percentage === null) ? (
              <EmptyPanel title="Sem inspeções no período." description="As inspeções salvas nos checklists aparecem aqui mês a mês." />
            ) : (
              <ol className="flex items-end gap-2 sm:gap-3 h-44">
                {serie.map((m) => {
                  const tone = complianceTone(m.percentage);
                  return (
                    <li key={m.month} className="flex-1 min-w-0 h-full flex flex-col justify-end items-center gap-1" title={`${monthLabel(m.month)}: ${pct(m.percentage)} (${m.evaluated} itens, ${m.inspecoes} inspeções)`}>
                      <span className={`text-[11.5px] font-semibold ${tone ? TONE_TEXT[tone] : "text-slate-400"}`}>{pct(m.percentage)}</span>
                      <div className="w-full flex-1 flex items-end">
                        <div className={`w-full rounded-t-md ${tone ? TONE_BAR[tone] : "bg-slate-200"}`} style={{ height: `${m.percentage ?? 4}%` }} />
                      </div>
                      <span className="text-[11px] text-slate-500">{monthLabel(m.month)}</span>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <section aria-labelledby="ind-obras">
              <h3 id="ind-obras" className="text-[13.5px] font-semibold text-slate-900 mb-3">Conformidade por obra</h3>
              {porObra.length === 0 ? (
                <p className="text-[12.5px] text-slate-500">Nenhuma inspeção no período.</p>
              ) : (
                <ul className="space-y-3">
                  {porObra.map((o) => {
                    const tone = complianceTone(o.percentage);
                    return (
                      <li key={o.projectId}>
                        <div className="flex items-baseline justify-between gap-3 text-[12.5px]">
                          <span className="font-medium text-slate-800 truncate">{o.projectName}</span>
                          <span className={`font-semibold tabular-nums ${tone ? TONE_TEXT[tone] : "text-slate-400"}`}>{pct(o.percentage)}</span>
                        </div>
                        <Bar value={o.percentage} className={tone ? TONE_BAR[tone] : "bg-slate-300"} />
                        <div className="text-[11px] text-slate-400 mt-0.5">{o.inspecoes} inspeções · {o.evaluated} itens avaliados</div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section aria-labelledby="ind-falhas">
              <h3 id="ind-falhas" className="text-[13.5px] font-semibold text-slate-900 mb-3">Itens que mais reprovam</h3>
              {falhas.length === 0 ? (
                <p className="text-[12.5px] text-slate-500">Nenhum item reprovado no período.</p>
              ) : (
                <ol className="space-y-2.5">
                  {falhas.map((f, i) => (
                    <li key={`${f.modeloNome}-${f.pergunta}`} className="flex gap-3 text-[12.5px]">
                      <span className="w-5 text-slate-400 tabular-nums">{i + 1}.</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-slate-800">{f.pergunta}</p>
                        <p className="text-[11px] text-slate-400 truncate">{f.modeloNome}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-semibold text-rose-700 tabular-nums">{f.reprovados}×</div>
                        <div className="text-[11px] text-slate-400">{f.taxa}% das vezes</div>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <section aria-labelledby="ind-oms">
              <div className="flex items-center justify-between mb-3">
                <h3 id="ind-oms" className="text-[13.5px] font-semibold text-slate-900">Oportunidades de melhoria por obra</h3>
                <Link href="/dashboard/qualidade/nao-conformidades" className="inline-flex items-center gap-1 text-[12px] font-medium text-slate-600 hover:text-slate-900"><ListChecks className="w-3.5 h-3.5" />Ver OMs</Link>
              </div>
              {omsPorObra.length === 0 ? (
                <p className="text-[12.5px] text-slate-500">Nenhuma OM registrada.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-[12.5px]">
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400">
                        <th scope="col" className="py-1.5 pr-3 font-medium">Obra</th>
                        <th scope="col" className="py-1.5 px-2 font-medium text-right">Abertas</th>
                        <th scope="col" className="py-1.5 px-2 font-medium text-right">Vencidas</th>
                        <th scope="col" className="py-1.5 pl-2 font-medium text-right">Encerradas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {omsPorObra.map((o) => (
                        <tr key={o.projectId}>
                          <td className="py-2 pr-3 font-medium text-slate-800">{o.projectName}</td>
                          <td className="py-2 px-2 text-right tabular-nums">{o.abertas}</td>
                          <td className={`py-2 px-2 text-right tabular-nums ${o.vencidas ? "font-semibold text-rose-700" : ""}`}>{o.vencidas}</td>
                          <td className="py-2 pl-2 text-right tabular-nums">{o.encerradas}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section aria-labelledby="ind-ultima">
              <div className="flex items-center justify-between mb-3">
                <h3 id="ind-ultima" className="text-[13.5px] font-semibold text-slate-900">Última inspeção por obra</h3>
                <Link href="/dashboard/qualidade/checklist-equipamentos" className="inline-flex items-center gap-1 text-[12px] font-medium text-slate-600 hover:text-slate-900"><ClipboardCheck className="w-3.5 h-3.5" />Nova inspeção</Link>
              </div>
              <ul className="divide-y divide-slate-100">
                {ultimas.map((o) => {
                  const r = RECENCY[o.situacao];
                  return (
                    <li key={o.projectId} className={`py-2 flex items-center gap-3 text-[12.5px] ${o.projectId === activeProject?.id ? "font-semibold" : ""}`}>
                      <span className="flex-1 min-w-0 truncate text-slate-800">{o.projectName}</span>
                      <span className="text-slate-500 tabular-nums shrink-0">
                        {o.dataInspecao ? `${brDate(o.dataInspecao)} · ${o.dias === 0 ? "hoje" : `há ${o.dias} d`}` : "Nunca inspecionada"}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full border text-[10.5px] font-semibold shrink-0 ${r.className}`}>{r.label}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        </div>
      )}
    </Panel>
  );
}
