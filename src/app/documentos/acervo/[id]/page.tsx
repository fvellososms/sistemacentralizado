"use client";

import { use } from "react";
import { DocumentDetail } from "@/components/documentos/DocumentDetail";

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return <DocumentDetail id={use(params).id} />;
}
