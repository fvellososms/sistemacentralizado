/** Comparison form of a text: no accents, lower case, single spaces. Used by search and unique names. */
export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function levenshtein(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[b.length];
}

const words = (value: string) => normalizeText(value).split(/[^a-z0-9]+/).filter(Boolean);

/** Typo tolerant match: every typed word must start, or be close to, a word of the text. */
export function fuzzyMatch(query: string, text: string): boolean {
  const typed = normalizeText(query);
  if (!typed) return true;
  if (normalizeText(text).includes(typed)) return true;
  const targets = words(text);
  return words(query).every((word) => {
    // Numbers identify documents ("PT-002" is not "PT-005"), so they tolerate no typo.
    if (/^\d+$/.test(word)) return targets.some((t) => t.startsWith(word));
    const tolerance = word.length <= 2 ? 0 : word.length <= 4 ? 1 : word.length <= 7 ? 2 : 3;
    return targets.some((t) => t.startsWith(word) || levenshtein(word, t) <= tolerance);
  });
}
