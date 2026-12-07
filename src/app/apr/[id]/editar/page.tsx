import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppLayout } from "@/components/AppLayout";
import { Alert } from "@/components/ui";
import { AprWizard } from "@/components/apr/AprWizard";
import { AprPdfButton } from "@/components/apr/AprPdfButton";
import { carregarApr, getUsuarioAtual } from "@/modules/apr/server";
import { DATABASE_UNAVAILABLE_MESSAGE } from "@/shared/errors/database-errors";

export const dynamic = "force-dynamic";

export default async function EditarAprPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [a, usuario] = await Promise.all([
    carregarApr(Number(id)).catch((error: unknown) => {
      console.warn("Edição da APR: falha ao consultar o banco.", error);
      return undefined;
    }),
    getUsuarioAtual(),
  ]);
  if (a === null) notFound();
  // Without the database the page still opens (with a notice) instead of crashing.
  if (!a) {
    return (
      <AppLayout>
        <Alert tone="warning" title="Não foi possível carregar a APR">{DATABASE_UNAVAILABLE_MESSAGE}</Alert>
        <Link href="/apr" className="text-[13px] font-medium text-slate-600 hover:underline">Voltar à lista</Link>
      </AppLayout>
    );
  }
  if (a.status === "aprovada" || a.status === "aguardando_aprovacao") redirect(`/apr/${a.id}`);

  const obraNome = a.obraCodigo ? `${a.obraCodigo} · ${a.obraNome}` : a.obraNome;
  return (
    <AppLayout>
      
      <div className="mb-6">
        <div className="text-sm text-slate-500 mb-2">
          <Link href="/apr" className="hover:underline">APR</Link> / <Link href={`/apr/${a.id}`} className="hover:underline">{a.codigo}</Link> / Editar
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Editar {a.codigo}</h1>
            <p className="text-slate-600 mt-1">Continue a elaboração de onde parou.</p>
          </div>
          <AprPdfButton aprId={a.id} codigo={a.codigo} />
        </div>
      </div>

      <AprWizard inicial={a} obraNome={obraNome} usuarioNome={usuario.nome} />
    </AppLayout>
  );
}
