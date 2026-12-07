"use client";

import { useEffect } from "react";

/**
 * Last resort: replaces the whole page when even the root layout breaks. It cannot use the app's styles or
 * components (they may be what failed), so everything here is plain HTML with inline styles.
 */
export default function ErroGlobal({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Erro grave no sistema:", error);
  }, [error]);

  return (
    <html lang="pt-BR">
      <body style={{ margin: 0, fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif", background: "#F7F9FB", color: "#1F2A37" }}>
        <main role="alert" style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
          <div style={{ maxWidth: 420, width: "100%", background: "#fff", border: "1px solid #E2E8F0", borderRadius: 16, padding: 24, textAlign: "center" }}>
            <h1 style={{ fontSize: 18, margin: "0 0 8px" }}>O sistema encontrou um problema</h1>
            <p style={{ fontSize: 14, lineHeight: 1.6, color: "#475569", margin: "0 0 20px" }}>
              Não foi possível carregar a página. Seus dados não foram apagados. Tente de novo; se continuar, avise o administrador.
            </p>
            <button
              type="button"
              onClick={reset}
              style={{ background: "#0F172A", color: "#fff", border: 0, borderRadius: 12, padding: "10px 18px", fontSize: 14, fontWeight: 500, cursor: "pointer", marginRight: 8 }}
            >
              Tentar novamente
            </button>
            <a href="/dashboard" style={{ display: "inline-block", border: "1px solid #E2E8F0", borderRadius: 12, padding: "10px 18px", fontSize: 14, color: "#334155", textDecoration: "none" }}>
              Ir para o início
            </a>
            {error.digest && <p style={{ fontSize: 12, color: "#94A3B8", margin: "16px 0 0" }}>Código do erro: {error.digest}</p>}
          </div>
        </main>
      </body>
    </html>
  );
}
