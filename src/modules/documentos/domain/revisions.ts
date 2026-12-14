const EXTENSION = /\.(?=[a-z0-9]*[a-z])[a-z0-9]{1,5}$/i;
const REVISION_MARK = /\bREV\.?\s*(\d+)$/i;

export const revisionLabel = (n: number) => `Rev. ${String(n).padStart(2, "0")}`;

function splitName(name: string) {
  const extension = name.match(EXTENSION)?.[0] ?? "";
  return { base: name.slice(0, name.length - extension.length), extension };
}

/** A document first registered as "PLANTA REV.03.pdf" starts at revision 3; any other starts at 1. */
export function firstRevisionNumber(name: string): number {
  return Number(splitName(name).base.match(REVISION_MARK)?.[1]) || 1;
}

export const nextRevisionNumber = (existing: readonly number[]) => Math.max(0, ...existing) + 1;

/** Name shown to people: "PLANTA.pdf" at revision 4 is "PLANTA REV.04.pdf". The stored name never changes. */
export function nameWithRevision(name: string, revision: number): string {
  const { base, extension } = splitName(name);
  const mark = `REV.${String(revision).padStart(2, "0")}`;
  return `${REVISION_MARK.test(base) ? base.replace(REVISION_MARK, mark) : `${base} ${mark}`}${extension}`;
}
