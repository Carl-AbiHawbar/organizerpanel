// Accent/diacritic-insensitive, typo-tolerant search helpers.
// Goal: typing "tiesto" still finds "Tiësto", and a small typo like
// "tiepto" still finds it too. Used by every client-side search field.

/** Lowercase + strip diacritics, so "Tiësto" -> "tiesto". */
export function normalizeText(input: unknown): string {
  return String(input ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

// Bounded Levenshtein edit distance: bails out early once it's clearly over `max`.
function editDistance(a: string, b: string, max: number): number {
  const al = a.length;
  const bl = b.length;
  if (Math.abs(al - bl) > max) return max + 1;
  if (!al) return bl;
  if (!bl) return al;
  let prev = new Array<number>(bl + 1);
  let curr = new Array<number>(bl + 1);
  for (let j = 0; j <= bl; j++) prev[j] = j;
  for (let i = 1; i <= al; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    const ac = a.charCodeAt(i - 1);
    for (let j = 1; j <= bl; j++) {
      const cost = ac === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > max) return max + 1;
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[bl];
}

// How many typos to forgive for a typed word, scaled by its length so short
// words stay strict (avoids matching everything) and long words stay forgiving.
function toleranceFor(len: number): number {
  if (len <= 3) return 0;
  if (len <= 5) return 1;
  if (len <= 8) return 2;
  return 3;
}

/**
 * True when `query` matches `haystack`, ignoring case + accents and tolerating
 * small typos. Every word the user typed must match somewhere in the haystack.
 */
export function smartMatch(haystack: unknown, query: unknown): boolean {
  const q = normalizeText(query);
  if (!q) return true;
  const h = normalizeText(haystack);
  if (!h) return false;
  if (h.includes(q)) return true;

  const hWords = h.split(/\s+/).filter(Boolean);
  const qWords = q.split(/\s+/).filter(Boolean);

  return qWords.every((qw) => {
    if (h.includes(qw)) return true;
    const tol = toleranceFor(qw.length);
    if (tol === 0) return false;
    return hWords.some((hw) => {
      if (editDistance(qw, hw, tol) <= tol) return true;
      // Let a typed word match the start of a longer word ("festiv" ~ "festivals").
      if (hw.length > qw.length && editDistance(qw, hw.slice(0, qw.length), tol) <= tol) return true;
      return false;
    });
  });
}
