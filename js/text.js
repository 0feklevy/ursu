// Diacritics-tolerant answer checking for Romanian.
// Comma-below (ș ț) and cedilla (ş ţ) forms are treated as the same letter.

const CEDILLA = { "ş": "ș", "Ş": "Ș", "ţ": "ț", "Ţ": "Ț" };

function tidy(s) {
  return String(s ?? "")
    .replace(/[şŞţŢ]/g, (c) => CEDILLA[c])
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[“”„«»"]/g, "")
    .replace(/[‐-―]/g, "-")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[.,!?;:…()\[\]]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Strict form: case/punctuation-insensitive, but diacritics must match. */
export const strict = tidy;

/** Folded form: also drops all diacritics (ă→a, â→a, î→i, ș→s, ț→t). */
export function fold(s) {
  return tidy(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ș/g, "s").replace(/ț/g, "t");
}

/**
 * Compare a typed answer with the acceptable answers.
 * Returns "exact", "almost" (right letters, wrong or missing diacritics) or "wrong".
 */
export function checkText(input, accepted) {
  const list = (Array.isArray(accepted) ? accepted : [accepted]).filter(Boolean);
  const a = strict(input);
  if (!a) return "wrong";
  if (list.some((x) => strict(x) === a)) return "exact";
  const f = fold(input);
  if (list.some((x) => fold(x) === f)) return "almost";
  return "wrong";
}

/** Fold for searching in both languages. */
export function searchKey(s) { return fold(s).replace(/[֑-ׇ]/g, ""); }
