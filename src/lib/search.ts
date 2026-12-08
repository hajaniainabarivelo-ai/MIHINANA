export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’`]/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  const current = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    current[0] = i;
    for (let j = 1; j <= b.length; j++) {
      current[j] =
        a[i - 1] === b[j - 1]
          ? previous[j - 1]
          : 1 + Math.min(previous[j], current[j - 1], previous[j - 1]);
    }
    for (let j = 0; j <= b.length; j++) previous[j] = current[j];
  }
  return previous[b.length];
}

export function matchesSearch(text: string, query: string): boolean {
  const normalizedText = normalizeText(text);
  const terms = normalizeText(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  return terms.every((term) => {
    if (normalizedText.includes(term)) return true;
    const words = normalizedText.split(/\s+/).filter(Boolean);
    return words.some((word) => {
      if (word.startsWith(term) || term.startsWith(word)) return true;
      if (term.length >= 4 && word.length >= 4) {
        return levenshtein(word, term) <= (term.length >= 7 ? 2 : 1);
      }
      return false;
    });
  });
}