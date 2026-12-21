import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { moduleEnabled } from "@/config/installation";

/** The module can be switched off for an installation (see config/installation.ts). */
export default function Layout({ children }: { children: ReactNode }) {
  if (!moduleEnabled("plano-acao")) notFound();
  return children;
}
