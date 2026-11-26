/**
 * Non-conformities linked to an RDO photo. Stored in `nonConformityText`, one per line,
 * so photos saved with a single one keep working.
 */

export function splitPhotoNcs(text: string | null | undefined): string[] {
  return (text ?? "").split("\n").map((line) => line.trim()).filter(Boolean);
}

export function joinPhotoNcs(list: readonly string[]): string {
  const clean = list.map((item) => item.replace(/\s*[\r\n]+\s*/g, " ").trim()).filter(Boolean);
  return [...new Set(clean)].join("\n");
}

/** Adds the item when missing, removes it when present. */
export function togglePhotoNc(text: string | null | undefined, item: string): string {
  const selected = splitPhotoNcs(text);
  const [target] = splitPhotoNcs(joinPhotoNcs([item]));
  if (!target) return joinPhotoNcs(selected);
  return joinPhotoNcs(selected.includes(target) ? selected.filter((s) => s !== target) : [...selected, target]);
}
