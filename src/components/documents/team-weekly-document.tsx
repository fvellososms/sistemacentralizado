import React from "react";
import { Link, Line, Rect, StyleSheet, Svg, Text as SvgText, Text, View } from "@react-pdf/renderer";
import type { ComparisonItem, WeeklyReport } from "@/modules/weekly-report";
import { formatDocumentDate } from "@/shared/documents/document-meta";
import { COLORS, DataTable, DocumentShell, mutedText } from "./template";

const CHART_WIDTH = 523;
const CHART_HEIGHT = 178;
const PREVIOUS = "#94A3B8";

/** This report has its own plainer look: black titles and statistic cards without the coloured bar. */
const s = StyleSheet.create({
  section: { marginTop: 14 },
  title: { flexDirection: "row", alignItems: "baseline", marginBottom: 6, paddingBottom: 3, borderBottomWidth: 0.6, borderBottomColor: COLORS.border },
  titleText: { fontFamily: "Helvetica-Bold", fontSize: 9.4, color: "#000000", textTransform: "uppercase", letterSpacing: 0.4 },
  titleAside: { marginLeft: "auto", fontSize: 7.4, color: COLORS.muted },
  stats: { flexDirection: "row", gap: 6 },
  stat: { flex: 1, borderWidth: 0.6, borderColor: COLORS.border, padding: 7 },
  statValue: { fontFamily: "Helvetica-Bold", fontSize: 15, color: COLORS.ink },
  statLabel: { fontSize: 6.8, color: COLORS.muted, textTransform: "uppercase", marginTop: 2 },
  link: { color: COLORS.brandDark, textDecoration: "underline", fontSize: 8.6 },
});

function Section({ number, title, aside, keepTogether, children }: { number: number; title: string; aside?: string; keepTogether?: boolean; children: React.ReactNode }) {
  return (
    <View style={s.section} wrap={!keepTogether}>
      <View style={s.title} minPresenceAhead={100} wrap={false}>
        <Text style={s.titleText}>{number}. {title}</Text>
        {aside ? <Text style={s.titleAside}>{aside}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function Stats({ items }: { items: { label: string; value: string | number }[] }) {
  return (
    <View style={s.stats} wrap={false}>
      {items.map((item) => (
        <View key={item.label} style={s.stat}>
          <Text style={s.statValue}>{item.value}</Text>
          <Text style={s.statLabel}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

/** Grouped bars: this week against the weekly average of the previous four weeks. */
function ComparisonChart({ items }: { items: readonly ComparisonItem[] }) {
  const top = 22;
  const base = CHART_HEIGHT - 34;
  const max = Math.max(1, ...items.flatMap((i) => [i.current, i.average]));
  const group = CHART_WIDTH / items.length;
  const bar = Math.min(34, group / 3);
  const heightOf = (value: number) => (value / max) * (base - top);
  const number = (n: number) => String(Number.isInteger(n) ? n : n.toFixed(1).replace(".", ","));

  return (
    <Svg width={CHART_WIDTH} height={CHART_HEIGHT} viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}>
      <Line x1={0} y1={base} x2={CHART_WIDTH} y2={base} stroke={COLORS.border} strokeWidth={0.8} />
      {items.map((item, i) => {
        const x = i * group + group / 2;
        return (
          <React.Fragment key={item.label}>
            {[
              { value: item.average, color: PREVIOUS, at: x - bar - 1.5 },
              { value: item.current, color: COLORS.brand, at: x + 1.5 },
            ].map((b) => (
              <React.Fragment key={b.color}>
                <Rect x={b.at} y={base - heightOf(b.value)} width={bar} height={heightOf(b.value)} fill={b.color} />
                <SvgText x={b.at + bar / 2} y={base - heightOf(b.value) - 4} style={{ fontSize: 8 }} fill={COLORS.ink} textAnchor="middle">
                  {number(b.value)}
                </SvgText>
              </React.Fragment>
            ))}
            <SvgText x={x} y={base + 13} style={{ fontSize: 7.4 }} fill={COLORS.text} textAnchor="middle">
              {item.label}
            </SvgText>
          </React.Fragment>
        );
      })}
      <Rect x={CHART_WIDTH - 246} y={2} width={8} height={8} fill={COLORS.brand} />
      <SvgText x={CHART_WIDTH - 235} y={9} style={{ fontSize: 7.4 }} fill={COLORS.text}>Esta semana</SvgText>
      <Rect x={CHART_WIDTH - 168} y={2} width={8} height={8} fill={PREVIOUS} />
      <SvgText x={CHART_WIDTH - 157} y={9} style={{ fontSize: 7.4 }} fill={COLORS.text}>Média semanal das 4 semanas anteriores</SvgText>
    </Svg>
  );
}

export const TASK_BOARD_PATH = "/espaco-trabalho/tarefas";

/** `siteUrl` is the address of the system (no trailing slash); the link points to the task board. */
export function TeamWeeklyDocument({ report, siteUrl, logoSrc }: { report: WeeklyReport; siteUrl: string; logoSrc?: string }) {
  const boardUrl = `${siteUrl.replace(/\/+$/, "")}${TASK_BOARD_PATH}`;
  const { window: w, numbers: n } = report;
  const period = `${formatDocumentDate(w.startDate)} a ${formatDocumentDate(w.endDate)}`;
  const sum = (pick: (p: WeeklyReport["people"][number]) => number) => report.people.reduce((total, p) => total + pick(p), 0);

  return (
    <DocumentShell
      title="Relatório Semanal da Equipe"
      subtitle={`Semana de ${period}`}
      code={`RSE-${w.endDate.replaceAll("-", "")}`}
      issuedOn={formatDocumentDate(w.endDate)}
      logoSrc={logoSrc}
    >
      <Section number={1} title="Desempenho geral da semana" aside={period}>
        <Stats
          items={[
            { label: "Tarefas concluídas", value: n.completed },
            { label: "Tarefas atrasadas", value: n.lateTasks },
            { label: "Concluídas no prazo", value: n.onTimeRate === null ? "—" : `${n.onTimeRate}%` },
            { label: "Eventos ESO em atraso", value: report.lateEso },
          ]}
        />
        <View style={{ height: 6 }} />
        <Stats
          items={[
            { label: "OMs registradas", value: n.omsRegistered },
            { label: "OMs encerradas", value: n.omsClosed },
            { label: "OMs em aberto", value: n.omsOpen },
            { label: "OMs vencidas", value: n.omsLate },
          ]}
        />
      </Section>

      <Section number={2} title="Comparação com o mês anterior" keepTogether>
        <ComparisonChart items={report.comparison} />
        <Text style={[mutedText, { marginTop: 4 }]}>
          A barra cinza é a média por semana das quatro semanas anteriores, calculada no mesmo momento de cada semana (sexta-feira, 8h).
        </Text>
      </Section>

      <Section number={3} title="Tarefas concluídas e atrasadas" aside={`${report.people.length} colaborador(es)`}>
        <DataTable
          columns={[
            { header: "Colaborador", flex: 3 },
            { header: "Tarefas concluídas", flex: 1.3, align: "center" },
            { header: "Tarefas atrasadas", flex: 1.3, align: "center" },
            { header: "OMs atrasadas", flex: 1.1, align: "center" },
            { header: "ESO em atraso", flex: 1.1, align: "center" },
          ]}
          rows={report.people.map((p) => [p.name, p.completed, p.lateTasks.length, p.lateOms.length, p.lateEso.length])}
          footer={["Total", sum((p) => p.completed), sum((p) => p.lateTasks.length), sum((p) => p.lateOms.length), sum((p) => p.lateEso.length)]}
          emptyText="Nenhuma tarefa, OM ou evento ESO no período."
        />
        <Text style={[mutedText, { marginTop: 4 }]}>
          Atrasada: não concluída e com prazo anterior ao dia do relatório. Concluídas: movidas para “Feito!” de segunda-feira até o momento do relatório.
        </Text>
        <Text style={{ marginTop: 10, fontSize: 8.6 }}>Para consultar as tarefas que estão atrasadas:</Text>
        <Link src={boardUrl} style={s.link}>{boardUrl}</Link>
      </Section>
    </DocumentShell>
  );
}
