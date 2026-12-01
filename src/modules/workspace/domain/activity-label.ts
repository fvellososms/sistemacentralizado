import type { ActivityRecord } from "./activities.ts";

/** "Visita: Revisões · PETMAX (26/11/2026)", used in the audit log. */
export function activityLabel(a: Pick<ActivityRecord, "source" | "category" | "company" | "occurredOn">): string {
  const kind = a.source === "visita" ? "Visita" : "Atividade";
  return `${kind}: ${a.category} · ${a.company} (${a.occurredOn.split("-").reverse().join("/")})`;
}
