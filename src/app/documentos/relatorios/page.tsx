import { Suspense } from "react";
import { ReportView } from "@/components/documentos/ReportView";

export default function Page() {
  return (
    <Suspense>
      <ReportView />
    </Suspense>
  );
}
