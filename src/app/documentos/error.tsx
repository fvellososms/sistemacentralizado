"use client";

import { useEffect } from "react";
import { Alert, Button } from "@/components/ui";

export default function ErroDoPortal({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error("Erro no Portal de Documentos:", error);
  }, [error]);

  return (
    <Alert tone="danger" title="Não foi possível mostrar esta tela do Portal de Documentos" action={<Button onClick={reset}>Tentar novamente</Button>}>
      O restante do sistema continua funcionando.
    </Alert>
  );
}
