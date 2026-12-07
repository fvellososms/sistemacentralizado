"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, RefreshCw, WifiOff } from "lucide-react";
import {
  DATABASE_STATUS_MESSAGES,
  DATABASE_STATUS_POLL_MS,
  statusFromHealth,
  type DatabaseStatus,
} from "@/shared/health/database-status";

/**
 * Warns when the database (or the connection) is down, because lists then come back empty and look like
 * "nothing registered". Checks /api/health when the screen opens, every minute and when the window is focused again.
 */
export function DatabaseStatusBanner() {
  const [status, setStatus] = useState<DatabaseStatus>("ok");
  const [checking, setChecking] = useState(false);

  /** Asks /api/health; a request that fails by itself means there is no connection. */
  const request = useCallback(
    () =>
      fetch("/api/health", { cache: "no-store" })
        .then(async (res) => {
          const body = (await res.json().catch(() => ({}))) as { database?: unknown };
          return statusFromHealth({ httpStatus: res.status, database: body.database });
        })
        .catch(() => statusFromHealth(null)),
    []
  );

  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (document.visibilityState === "visible") void request().then((next) => active && setStatus(next));
    };
    void request().then((next) => active && setStatus(next));
    const timer = setInterval(refresh, DATABASE_STATUS_POLL_MS);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [request]);

  const recheck = () => {
    setChecking(true);
    void request()
      .then(setStatus)
      .finally(() => setChecking(false));
  };

  if (status === "ok") return null;
  const message = DATABASE_STATUS_MESSAGES[status];
  const Icon = status === "offline" ? WifiOff : AlertTriangle;

  return (
    <div role="alert" className="mb-4 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-amber-900">
      <Icon className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-600" strokeWidth={2} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold">{message.title}</p>
        <p className="mt-0.5 text-[12.5px] leading-relaxed text-amber-800">{message.text}</p>
      </div>
      <button
        type="button"
        onClick={recheck}
        disabled={checking}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-[12px] font-medium text-amber-900 transition hover:bg-amber-100 disabled:opacity-60"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`} aria-hidden />
        Verificar de novo
      </button>
    </div>
  );
}
