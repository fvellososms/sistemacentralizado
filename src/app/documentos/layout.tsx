import type { ReactNode } from "react";
import { AppLayout } from "@/components/AppLayout";
import { PortalShell } from "@/components/documentos/PortalShell";

/** The system frame stays outside the module's error screen, so the menu keeps working if a screen breaks. */
export default function DocumentosLayout({ children }: { children: ReactNode }) {
  return (
    <AppLayout>
      <PortalShell>{children}</PortalShell>
    </AppLayout>
  );
}
