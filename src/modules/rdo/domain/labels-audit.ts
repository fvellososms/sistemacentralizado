/** "RDO nº 3 (26/11/2026)", used in the audit log. */
export function rdoLabel(rdo: { rdoNumber?: number | null; date?: string | null } | null | undefined): string {
  if (!rdo?.rdoNumber) return "RDO";
  const date = rdo.date ? ` (${rdo.date.split("-").reverse().join("/")})` : "";
  return `RDO nº ${rdo.rdoNumber}${date}`;
}
