// Find a stored quotation in a PDF page's text layer, so the source viewer can highlight it.
// Pure functions (no pdf.js here) so they can be tested in Node.

// URL of a passage's PDF on the local server (`make review`, scripts/review_server.py).
export function refUrl(pdf) {
  if (!pdf || !pdf.root || !pdf.path) return null;
  return `/refs/${encodeURIComponent(pdf.root)}/${pdf.path.split("/").map(encodeURIComponent).join("/")}`;
}

// Letters and digits only, lower case, ligatures expanded; each kept char remembers where it came from.
function squashItems(items) {
  const chars = [], map = [];
  items.forEach((it, i) => {
    const s = it.str || "";
    for (let j = 0; j < s.length; j++) {
      for (const c of s[j].normalize("NFKC").toLowerCase()) {
        if (/[\p{L}\p{N}]/u.test(c)) { chars.push(c); map.push([i, j]); }
      }
    }
  });
  return { text: chars.join(""), map };
}

const squash = (s) => [...(s || "").normalize("NFKC").toLowerCase()].filter((c) => /[\p{L}\p{N}]/u.test(c)).join("");

// Character spans [{item, from, to}] covering the quote on this page, or [] when it is not there.
// Exact match first; otherwise the longest opening and closing pieces of the quote that are found
// (a scan with OCR errors, or a quote that runs onto the next page), joined when they are in order.
export function findQuote(items, quote) {
  const { text, map } = squashItems(items);
  const q = squash(quote);
  if (!q || !text) return [];
  let start = text.indexOf(q), end = start < 0 ? -1 : start + q.length;
  if (start < 0) {
    const piece = (fromEnd) => {
      for (let n = Math.min(q.length, 120); n >= 24; n = Math.floor(n * 0.8)) {
        const s = fromEnd ? q.slice(-n) : q.slice(0, n);
        const at = text.indexOf(s);
        if (at >= 0) return [at, at + n];
      }
      return null;
    };
    const head = piece(false), tail = piece(true);
    if (head && tail && tail[0] >= head[0] && tail[1] - head[0] <= q.length * 1.5) [start, end] = [head[0], tail[1]];
    else if (head) [start, end] = head;
    else if (tail) [start, end] = tail;
    else return [];
  }
  const spans = new Map();
  for (let k = start; k < end; k++) {
    const [i, j] = map[k];
    const s = spans.get(i) || { item: i, from: j, to: j + 1 };
    s.from = Math.min(s.from, j);
    s.to = Math.max(s.to, j + 1);
    spans.set(i, s);
  }
  return [...spans.values()];
}

// Does the page have a usable text layer? Scanned pages without OCR have none.
export function hasText(items) {
  return squashItems(items).text.length > 40;
}
