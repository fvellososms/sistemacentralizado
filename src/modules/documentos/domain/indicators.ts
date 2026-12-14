/** Expected list (the goal) against what was registered. Deleted documents must not be passed in. */
export interface ExpectedItem {
  subcategoryId: number;
  documentId: number | null;
  name: string;
}

export interface RegisteredDocument {
  id: number;
  subcategoryId: number;
}

export interface Compliance {
  expected: number; // goal: expected items plus extras
  registered: number;
  missing: number;
  extras: number;
  percent: number | null; // null: no goal defined
}

function summarize(expected: number, registered: number, extras: number): Compliance {
  return {
    expected,
    registered,
    extras,
    missing: expected - registered,
    percent: expected ? Math.round((registered / expected) * 10000) / 100 : null,
  };
}

/** Totals over the given subcategories (all of them when omitted). */
export function complianceOf(
  items: readonly ExpectedItem[],
  documents: readonly RegisteredDocument[],
  subcategoryIds?: ReadonlySet<number>
): Compliance {
  const inScope = (x: { subcategoryId: number }) => !subcategoryIds || subcategoryIds.has(x.subcategoryId);
  const existing = new Set(documents.map((d) => d.id));
  const linked = new Set(items.flatMap((i) => (i.documentId === null ? [] : [i.documentId])));
  const scoped = items.filter(inScope);
  const attended = scoped.filter((i) => i.documentId !== null && existing.has(i.documentId)).length;
  const extras = documents.filter((d) => inScope(d) && !linked.has(d.id)).length;
  return summarize(scoped.length + extras, attended + extras, extras);
}

export function missingItems(items: readonly ExpectedItem[], documents: readonly RegisteredDocument[]): ExpectedItem[] {
  const existing = new Set(documents.map((d) => d.id));
  return items.filter((i) => i.documentId === null || !existing.has(i.documentId));
}

export const GROWTH_PERIODS = { semana: "Semana", mes: "Mês", semestre: "Semestre", ano: "Ano", maximo: "Tudo" } as const;
export type GrowthPeriod = keyof typeof GROWTH_PERIODS;

export interface GrowthPoint {
  key: string; // YYYY-MM-DD (by day) or YYYY-MM (by month)
  added: number;
  total: number; // size of the collection at the end of the bucket
}

function lastDays(today: string, count: number): string[] {
  const end = Date.parse(`${today}T12:00:00Z`);
  return Array.from({ length: count }, (_, i) => new Date(end - (count - 1 - i) * 86_400_000).toISOString().slice(0, 10));
}

function lastMonths(today: string, count: number): string[] {
  const [year, month] = today.split("-").map(Number);
  return Array.from({ length: count }, (_, i) =>
    new Date(Date.UTC(year, month - 1 - (count - 1 - i), 1)).toISOString().slice(0, 7)
  );
}

export function growthSeries(createdOn: readonly string[], period: GrowthPeriod, today: string): GrowthPoint[] {
  let keys: string[];
  if (period === "semana") keys = lastDays(today, 7);
  else if (period === "mes") keys = lastDays(today, 30);
  else if (period === "semestre") keys = lastMonths(today, 6);
  else if (period === "ano") keys = lastMonths(today, 12);
  else {
    const first = createdOn.reduce((min, d) => (d < min ? d : min), today);
    const months = (Number(today.slice(0, 4)) - Number(first.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - Number(first.slice(5, 7));
    keys = lastMonths(today, months + 1);
  }
  const length = keys[0].length;
  let total = createdOn.filter((d) => d.slice(0, length) < keys[0]).length;
  return keys.map((key) => {
    const added = createdOn.filter((d) => d.slice(0, length) === key).length;
    total += added;
    return { key, added, total };
  });
}
