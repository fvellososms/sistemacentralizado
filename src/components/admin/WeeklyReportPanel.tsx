"use client";

import React, { useState } from "react";
import { Button, ConfirmDialog } from "@/components/ui";
import { Notice, Panel, readApiError, useFetched, type NoticeState } from "@/components/workspace/shared";
import { formatDateTime } from "./AdminShell";

interface Status {
  recipient: string | null;
  sender: string | null;
  siteConfigured: boolean;
  lastSent: { friday: string; at: string } | null;
  lastAttempt: { at: string; manual: boolean; ok: boolean; detail: string } | null;
}

const fetchStatus = async (): Promise<Status | null> => {
  const res = await fetch("/api/admin/relatorio-semanal");
  if (!res.ok) throw new Error(await readApiError(res, "Não foi possível consultar o relatório semanal."));
  return res.json();
};

const day = (iso: string) => iso.split("-").reverse().join("/");

/** Shows where the Friday report goes and lets the administrator send it right away to check the setup. */
export function WeeklyReportPanel() {
  const { data, loading, error, reload } = useFetched<Status | null>(fetchStatus, null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<NoticeState>(null);

  const send = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/relatorio-semanal", { method: "POST" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Não foi possível enviar.");
      setNotice(body.sent ? { ok: true, text: `Relatório enviado para ${body.to}.` } : { ok: false, text: `Não foi enviado: ${body.reason}` });
    } catch (e) {
      setNotice({ ok: false, text: e instanceof Error ? e.message : "Não foi possível enviar." });
    } finally {
      setBusy(false);
      setConfirming(false);
      reload();
    }
  };

  const missing = data && (!data.recipient || !data.sender || !data.siteConfigured);

  return (
    <Panel
      title="Relatório semanal da equipe"
      description="Enviado por e-mail toda sexta-feira, às 8h, com o resumo das entregas atrasadas e o PDF anexado."
      action={<Button variant="secondary" size="sm" disabled={!data || Boolean(missing)} onClick={() => setConfirming(true)}>Enviar agora</Button>}
    >
      <div className="p-6 space-y-3 text-[13px] text-slate-700">
        <Notice notice={notice} onClose={() => setNotice(null)} />
        {loading && <p className="text-slate-500">Carregando…</p>}
        {error && <p role="alert" className="text-amber-800">{error}</p>}
        {data && (
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[11rem_1fr]">
            <dt className="text-slate-500">Destinatário</dt>
            <dd className="font-medium">{data.recipient ?? <span className="text-amber-700">não configurado (RELATORIO_SEMANAL_EMAIL)</span>}</dd>
            <dt className="text-slate-500">Enviado por</dt>
            <dd className="font-medium">{data.sender ?? <span className="text-amber-700">e-mail não configurado (SMTP_*)</span>}</dd>
            <dt className="text-slate-500">Endereço do site</dt>
            <dd className="font-medium">{data.siteConfigured ? "configurado" : <span className="text-amber-700">não configurado (SITE_URL)</span>}</dd>
            <dt className="text-slate-500">Último envio com sucesso</dt>
            <dd className="font-medium">{data.lastSent ? `relatório de ${day(data.lastSent.friday)}, em ${formatDateTime(data.lastSent.at)}` : "nenhum ainda"}</dd>
            {data.lastAttempt && (
              <>
                <dt className={data.lastAttempt.ok ? "text-slate-500" : "text-red-700"}>Última tentativa</dt>
                <dd className={data.lastAttempt.ok ? "font-medium" : "text-red-700"}>
                  {formatDateTime(data.lastAttempt.at)} ({data.lastAttempt.manual ? "manual" : "automática"}): {data.lastAttempt.detail}
                </dd>
              </>
            )}
          </dl>
        )}
      </div>

      <ConfirmDialog
        open={confirming}
        title="Enviar o relatório agora?"
        description={`O relatório, com os dados de hoje, será enviado para ${data?.recipient ?? ""}. Isso não substitui o envio de sexta-feira.`}
        confirmLabel="Enviar agora"
        loading={busy}
        onConfirm={send}
        onCancel={() => setConfirming(false)}
      />
    </Panel>
  );
}
