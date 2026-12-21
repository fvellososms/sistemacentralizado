/**
 * Classes dos campos de formulário, no padrão do restante do sistema (RDO, workspace, qualidade).
 * Fica em shared/ para ser usado por componentes "use client" e por páginas que só leem as classes.
 */
export const campoRotulo = "block text-[11.5px] font-semibold text-slate-700 mb-1.5";

export function campoClasse({ erro = false, compacto = false }: { erro?: boolean; compacto?: boolean } = {}): string {
  const tamanho = compacto ? "px-2.5 py-1.5 text-xs" : "px-3.5 py-2.5 text-[13px]";
  const borda = erro ? "border-red-500" : "border-slate-200";
  return `w-full rounded-xl border bg-white font-medium transition placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-slate-100 focus:border-slate-300 ${tamanho} ${borda}`;
}
