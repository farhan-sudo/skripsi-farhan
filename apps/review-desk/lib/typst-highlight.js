// Lightweight Typst Web App-style syntax highlighter (zero dependencies, pure JS).
// Emits one <div class="hl-ln"> per logical line with a non-selectable line number gutter
// so wrapped prose lines stay 100% aligned with the overlaid transparent <textarea>.

import { escapeHtml } from "./typst-html.js";

const KEYWORDS = new Set([
  "set", "let", "show", "import", "include", "if", "else", "for", "while", "in",
  "return", "break", "continue", "as", "not", "and", "or", "none", "auto", "true", "false",
]);

function highlightCodeSegment(seg) {
  // Single-pass tokenizer for Typst syntax tokens inside a line (outside block comments)
  const re = /(\/\/.*$)|("(?:\\.|[^"\\])*")|(\$[^$\n]*\$)|(<[A-Za-z][\w:.-]*>)|(@[A-Za-z][\w:.-]*)|(\\[\\#$@<>*_\[\]])|(#[A-Za-z_][\w.-]*)|(\b(?:set|let|show|import|include|if|else|for|while|in|return|break|continue|none|auto|true|false)\b)|(\b[A-Za-z_][\w.-]*(?=\s*\())|(-?\b\d+(?:\.\d+)?(?:pt|cm|mm|em|fr|in|deg|rad|%)?\b)/g;
  let out = "";
  let last = 0;
  let m;
  while ((m = re.exec(seg))) {
    if (m.index > last) out += escapeHtml(seg.slice(last, m.index));
    const [full, com, str, math, lbl, ref, esc, hashId, kw, fnCall, num] = m;
    if (com) out += `<span class="tok-com">${escapeHtml(com)}</span>`;
    else if (str) out += `<span class="tok-str">${escapeHtml(str)}</span>`;
    else if (math) out += `<span class="tok-math">${escapeHtml(math)}</span>`;
    else if (lbl || ref) out += `<span class="tok-lbl">${escapeHtml(full)}</span>`;
    else if (esc) out += `<span class="tok-esc">${escapeHtml(esc)}</span>`;
    else if (hashId) {
      const bare = hashId.slice(1);
      const cls = KEYWORDS.has(bare) ? "tok-kw" : "tok-fn";
      out += `<span class="${cls}">${escapeHtml(hashId)}</span>`;
    } else if (kw) out += `<span class="tok-kw">${escapeHtml(kw)}</span>`;
    else if (fnCall) out += `<span class="tok-fn">${escapeHtml(fnCall)}</span>`;
    else if (num) out += `<span class="tok-num">${escapeHtml(num)}</span>`;
    else out += escapeHtml(full);
    last = m.index + full.length;
  }
  if (last < seg.length) out += escapeHtml(seg.slice(last));
  return out;
}

export function highlightLine(line, state = { inBlockComment: false }) {
  if (state.inBlockComment) {
    const close = line.indexOf("*/");
    if (close < 0) return `<span class="tok-com">${escapeHtml(line)}</span>`;
    state.inBlockComment = false;
    return `<span class="tok-com">${escapeHtml(line.slice(0, close + 2))}</span>${highlightLine(line.slice(close + 2), state)}`;
  }

  // Handle block comment start /* ... */
  const open = line.indexOf("/*");
  if (open >= 0) {
    const before = line.slice(0, open);
    const close = line.indexOf("*/", open + 2);
    if (close >= 0) {
      return highlightLine(before, state)
        + `<span class="tok-com">${escapeHtml(line.slice(open, close + 2))}</span>`
        + highlightLine(line.slice(close + 2), state);
    }
    state.inBlockComment = true;
    return highlightLine(before, state) + `<span class="tok-com">${escapeHtml(line.slice(open))}</span>`;
  }

  // Heading lines (=, ==, ===, ...)
  const hm = /^(\s*={1,6}\s+)(.*)$/.exec(line);
  if (hm) {
    return `<span class="tok-head">${escapeHtml(hm[1])}${highlightCodeSegment(hm[2])}</span>`;
  }

  return highlightCodeSegment(line);
}

export function highlightTypst(source) {
  const lines = String(source ?? "").replace(/\r\n/g, "\n").split("\n");
  const state = { inBlockComment: false };
  return lines.map((ln, idx) => {
    const body = highlightLine(ln, state);
    // Keep non-empty height for blank lines so line numbers never collapse
    return `<div class="hl-ln"><span class="ln-no" aria-hidden="true">${idx + 1}</span>${body || "\u200b"}</div>`;
  }).join("");
}
