"use client";

import React, { createContext, useCallback, useContext } from "react";
import { Alert, Button } from "@/components/ui";
import { inputClass, useFetched } from "@/components/workspace/shared";
import { VALIDITY, type PortalProfile, type Validity } from "@/modules/documentos";

export const field = `${inputClass} border-slate-200`;

export const PortalContext = createContext<{ profile: PortalProfile; projectId: number; projectName: string } | null>(null);

export function usePortal() {
  const value = useContext(PortalContext);
  if (!value) throw new Error("usePortal fora do Portal de Documentos");
  return value;
}

export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(`/api/documentos${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || "A operação não foi concluída.");
  return data as T;
}

/** Loads a portal address and again whenever it changes. */
export function useApi<T>(path: string) {
  const fetcher = useCallback(() => api<T>(path), [path]);
  return useFetched<T | null>(fetcher, null);
}

export function LoadState({ loading, error, reload }: { loading: boolean; error: string | null; reload: () => void }) {
  if (error)
    return (
      <Alert tone="warning" action={<Button variant="secondary" size="sm" onClick={reload}>Tentar novamente</Button>}>
        {error}
      </Alert>
    );
  return loading ? <p className="py-10 text-center text-[13px] text-slate-500">Carregando…</p> : null;
}

const VALIDITY_STYLE: Record<Validity, string> = {
  vigente: "bg-emerald-50 text-emerald-700 border-emerald-100",
  a_vencer: "bg-amber-50 text-amber-700 border-amber-100",
  vencido: "bg-red-50 text-red-700 border-red-100",
};

export function ValidityBadge({ value }: { value: Validity }) {
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap ${VALIDITY_STYLE[value]}`}>
      {VALIDITY[value]}
    </span>
  );
}

export const formatDate = (iso: string | null | undefined) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");
export const formatMoment = (iso: string) => new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
export const formatPercent = (p: number | null) => (p === null ? "sem meta" : `${p.toLocaleString("pt-BR")}%`);

export const th = "px-4 py-3 text-left text-[11.5px] font-semibold text-slate-500 whitespace-nowrap";
export const td = "px-4 py-3 text-[13px] text-slate-700 border-t border-slate-100";
export const linkButton = "text-[12.5px] font-medium text-blue-700 hover:underline";

export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead className="bg-slate-50">
          <tr>{head.map((h) => <th key={h} className={th}>{h}</th>)}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export interface Category {
  id: number;
  name: string;
  subcategories: { id: number; name: string }[];
}

/** Printed pages carry the project and the date of issue; on screen this is hidden. */
export function PrintHeader({ title }: { title: string }) {
  const { projectName } = usePortal();
  return (
    <div className="portal-print hidden print:block mb-4">
      <h1 className="text-lg font-semibold">{title}</h1>
      <p className="text-[12px]">Empreendimento: {projectName}</p>
      <p className="text-[12px]">Emitido em {new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</p>
    </div>
  );
}
