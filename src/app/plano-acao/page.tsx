"use client";

/**
 * MÓDULO ISOLADO — Plano de Ação – Maturidade Digital (rota /plano-acao)
 *
 * Para REMOVER por completo, faça só isto:
 *   1. Apague a pasta  src/app/plano-acao/  (page.tsx, plano.ts e plano.test.ts). Isso já remove a rota.
 *   2. Em  src/components/nav-items.ts  apague as DUAS linhas marcadas com
 *      "PLANO-ACAO: remover junto com o módulo" (o ícone ListChecks no import e o item de menu).
 *   3. Armazenamento: o progresso fica no localStorage de cada navegador, na chave  plano_acao_v1.
 *      Não existe tabela, API nem migração. A chave pode ficar esquecida (ocupa poucos bytes) ou ser
 *      apagada pelo botão "Limpar progresso" antes da remoção.
 * Nenhum outro arquivo importa este módulo, e ele não altera nada do sistema.
 */

import React, { useMemo, useState, useSyncExternalStore } from "react";
import { CalendarDays, ChevronDown, ListChecks, RotateCcw, User } from "lucide-react";
import { AppLayout } from "@/components/AppLayout";
import { Alert, Button, ConfirmDialog } from "@/components/ui";
import {
  ETAPAS,
  FILTROS,
  PLANO_ACAO_STORAGE_KEY,
  TODAS_AS_ACOES,
  alternar,
  filtrarAcoes,
  lerSalvo,
  prazoLegivel,
  progresso,
  serializar,
  type Filtro,
} from "./plano";

// ---------------------------------------------------------------------------
// Armazenamento: localStorage com aviso entre abas e plano B em memória
// ---------------------------------------------------------------------------
const ouvintes = new Set<() => void>();
let memoria: string | null = null; // só é usada se o navegador não deixar gravar
let usandoMemoria = false;

const avisar = () => ouvintes.forEach((f) => f());

function assinar(f: () => void) {
  ouvintes.add(f);
  window.addEventListener("storage", f); // outra aba alterou o progresso
  return () => {
    ouvintes.delete(f);
    window.removeEventListener("storage", f);
  };
}

function lerBruto(): string | null {
  if (usandoMemoria) return memoria;
  try {
    return localStorage.getItem(PLANO_ACAO_STORAGE_KEY);
  } catch {
    return memoria;
  }
}

function gravarBruto(valor: string | null) {
  try {
    if (valor === null) localStorage.removeItem(PLANO_ACAO_STORAGE_KEY);
    else localStorage.setItem(PLANO_ACAO_STORAGE_KEY, valor);
    usandoMemoria = false;
  } catch {
    // Armazenamento cheio ou bloqueado: o progresso vale só até fechar a página, e a tela avisa.
    usandoMemoria = true;
    memoria = valor;
  }
  avisar();
}

// ---------------------------------------------------------------------------
// Tela
// ---------------------------------------------------------------------------
function Barra({ valor, rotulo, className = "" }: { valor: number; rotulo: string; className?: string }) {
  return (
    <div
      role="progressbar"
      aria-label={rotulo}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={valor}
      className={`h-2 rounded-full bg-slate-100 overflow-hidden ${className}`}
    >
      <div className="h-full rounded-full bg-emerald-500 transition-all duration-300" style={{ width: `${valor}%` }} />
    </div>
  );
}

export default function PlanoAcaoPage() {
  const bruto = useSyncExternalStore(assinar, lerBruto, () => null);
  const semArmazenamento = useSyncExternalStore(assinar, () => usandoMemoria, () => false);
  const feitas = useMemo(() => lerSalvo(bruto), [bruto]);

  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [fechadas, setFechadas] = useState<ReadonlySet<string>>(new Set());
  const [limpando, setLimpando] = useState(false);

  const geral = progresso(TODAS_AS_ACOES, feitas);
  const contagem: Record<Filtro, number> = {
    todas: geral.total,
    pendentes: geral.total - geral.feitas,
    concluidas: geral.feitas,
  };
  const etapas = ETAPAS.map((etapa) => ({
    etapa,
    progresso: progresso(etapa.acoes, feitas),
    visiveis: filtrarAcoes(etapa.acoes, feitas, filtro),
  }));
  const nenhuma = etapas.every((e) => e.visiveis.length === 0);

  const alternarAcao = (id: string) => gravarBruto(serializar(alternar(feitas, id)));
  const alternarEtapa = (id: string) =>
    setFechadas((atual) => {
      const novo = new Set(atual);
      if (novo.has(id)) novo.delete(id);
      else novo.add(id);
      return novo;
    });

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-[20px] md:text-[22px] font-semibold text-slate-900 tracking-tight flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
              <ListChecks className="w-4.5 h-4.5 text-emerald-600" strokeWidth={2} />
            </div>
            <span>Plano de Ação – Maturidade Digital</span>
          </h1>
          <p className="text-[12.5px] text-slate-500 mt-1">
            Acompanhe a execução do plano de ação da empresa. As semanas contam a partir do início do plano. Suas marcações ficam salvas neste navegador e não aparecem para outras pessoas ou aparelhos.
          </p>
        </div>

        {semArmazenamento && (
          <Alert tone="warning" title="Não foi possível salvar neste navegador">
            O navegador não deixou gravar o progresso. As marcações valem só até você fechar ou recarregar esta página.
          </Alert>
        )}

        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 md:p-6" aria-label="Progresso geral">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10.5px] font-medium uppercase tracking-wider text-slate-400">Progresso geral</p>
              <p className="text-3xl font-semibold tracking-tight text-slate-900 mt-1 tabular-nums">{geral.percentual}%</p>
              <p className="text-[12.5px] text-slate-500 mt-0.5">
                {geral.feitas} de {geral.total} ações concluídas
              </p>
            </div>
            <Button variant="ghost" size="sm" disabled={geral.feitas === 0} onClick={() => setLimpando(true)}>
              <RotateCcw className="w-3.5 h-3.5" />
              Limpar progresso
            </Button>
          </div>
          <Barra valor={geral.percentual} rotulo="Progresso geral do plano" className="mt-4 h-2.5" />

          <ul className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {etapas.map(({ etapa, progresso: p }, i) => (
              <li key={etapa.id}>
                <a href={`#etapa-${etapa.id}`} title={`Etapa ${i + 1} – ${etapa.nome}`} className="block rounded-xl border border-slate-200/80 p-3 hover:border-slate-300 hover:bg-slate-50/60 transition">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-[11.5px] font-medium text-slate-700 truncate">Etapa {i + 1}</span>
                    <span className="text-[11.5px] font-semibold text-slate-900 tabular-nums">{p.feitas}/{p.total}</span>
                  </span>
                  <span className="block text-[11px] text-slate-500 truncate mt-0.5">{etapa.nome}</span>
                  <Barra valor={p.percentual} rotulo={`Etapa ${i + 1}: ${etapa.nome}`} className="mt-2" />
                </a>
              </li>
            ))}
          </ul>
        </section>

        <div role="group" aria-label="Filtrar ações" className="flex flex-wrap gap-2">
          {FILTROS.map((f) => (
            <Button key={f.id} size="sm" variant={filtro === f.id ? "primary" : "secondary"} aria-pressed={filtro === f.id} onClick={() => setFiltro(f.id)}>
              {f.rotulo} <span className="tabular-nums opacity-70">({contagem[f.id]})</span>
            </Button>
          ))}
        </div>

        {nenhuma ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
            <p className="text-[14px] font-semibold text-slate-900">
              {filtro === "pendentes" ? "Nenhuma ação pendente. O plano está completo!" : "Nenhuma ação concluída ainda."}
            </p>
            <p className="text-[12.5px] text-slate-500 mt-1">Troque o filtro para ver as outras ações.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {etapas.map(({ etapa, progresso: p, visiveis }, i) => {
              if (filtro !== "todas" && visiveis.length === 0) return null;
              const aberta = !fechadas.has(etapa.id);
              return (
                <section key={etapa.id} id={`etapa-${etapa.id}`} className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden scroll-mt-24">
                  <button
                    type="button"
                    onClick={() => alternarEtapa(etapa.id)}
                    aria-expanded={aberta}
                    aria-controls={`acoes-${etapa.id}`}
                    className="w-full flex items-center gap-3 px-4 sm:px-6 py-4 text-left hover:bg-slate-50/60 transition"
                  >
                    <span className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 text-[12px] font-semibold flex items-center justify-center shrink-0">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14.5px] font-semibold text-slate-900 tracking-tight">{etapa.nome}</span>
                      <Barra valor={p.percentual} rotulo={`Progresso da etapa ${i + 1}`} className="mt-2" />
                    </span>
                    <span className="text-[12.5px] font-medium text-slate-600 tabular-nums shrink-0">{p.feitas}/{p.total}</span>
                    <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition ${aberta ? "rotate-180" : ""}`} aria-hidden />
                  </button>

                  {aberta && (
                    <ul id={`acoes-${etapa.id}`} className="divide-y divide-slate-100 border-t border-slate-100">
                      {visiveis.map((acao) => {
                        const feita = feitas.has(acao.id);
                        return (
                          <li key={acao.id}>
                            <label className="flex items-start gap-3 px-4 sm:px-6 py-3.5 cursor-pointer hover:bg-slate-50/70 transition">
                              <input
                                type="checkbox"
                                className="mt-0.5 h-5 w-5 shrink-0 accent-emerald-600"
                                checked={feita}
                                onChange={() => alternarAcao(acao.id)}
                              />
                              <span className="min-w-0 flex-1">
                                <span className="flex items-start gap-2">
                                  <span className="mt-px shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-600">{acao.id}</span>
                                  <span className={`text-[13.5px] leading-snug ${feita ? "text-slate-400 line-through" : "text-slate-800"}`}>{acao.descricao}</span>
                                </span>
                                <span className={`mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] ${feita ? "text-slate-400" : "text-slate-500"}`}>
                                  <span className="inline-flex items-center gap-1">
                                    <User className="w-3.5 h-3.5" aria-hidden />
                                    {acao.responsavel}
                                  </span>
                                  <span className="inline-flex items-center gap-1" title={acao.prazo}>
                                    <CalendarDays className="w-3.5 h-3.5" aria-hidden />
                                    {prazoLegivel(acao.prazo)}
                                  </span>
                                </span>
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={limpando}
        title="Limpar o progresso?"
        description="Todas as ações marcadas como concluídas voltam a ficar pendentes neste navegador. Isso não pode ser desfeito."
        confirmLabel="Limpar progresso"
        tone="danger"
        onConfirm={() => {
          gravarBruto(null);
          setLimpando(false);
        }}
        onCancel={() => setLimpando(false)}
      />
    </AppLayout>
  );
}
