// Visual block-level Typst <-> HTML editor helpers for Notion/Word-style inline writing.
// Pure functions (no DOM dependency required) so they are 100% unit-testable in Node.

import { citeLabel, escapeHtml, matchClose } from "./typst-html.js";

export function sliceLines(fileText, startLine, endLine) {
  const lines = String(fileText || "").replace(/\r\n/g, "\n").split("\n");
  return lines.slice(Math.max(0, startLine - 1), Math.min(lines.length, endLine)).join("\n");
}

export function spliceFileLines(fileText, startLine, endLine, replacement) {
  const lines = String(fileText || "").replace(/\r\n/g, "\n").split("\n");
  const s = Math.max(0, startLine - 1);
  const e = Math.min(lines.length, endLine);
  const clean = String(replacement ?? "").replace(/\r\n/g, "\n").trim();
  const repLines = clean ? clean.split("\n") : [];
  lines.splice(s, e - s, ...repLines);
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}

export function insertAfterLine(fileText, afterLine, snippet) {
  const lines = String(fileText || "").replace(/\r\n/g, "\n").split("\n");
  const at = Math.max(0, Math.min(lines.length, afterLine));
  const clean = String(snippet ?? "").replace(/\r\n/g, "\n").trim();
  if (!clean) return lines.join("\n");
  const insert = ["", ...clean.split("\n"), ""];
  lines.splice(at, 0, ...insert);
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}

// Classify whether a rendered block can be safely edited inline as rich visual text
// without risking corruption of complex Typst macros/equations/figures.
export function classifyBlock(block, rawTypst) {
  const raw = String(rawTypst || "").trim();
  if (!raw) return "complex";
  if (raw === "#placeholder()") return "placeholder";
  if (block.kind === "h" && /^={1,5}\s+/.test(raw) && !raw.includes("\n") && !/<[\w:.-]+>\s*$/.test(raw)) {
    return "heading";
  }
  if (block.kind === "p") {
    if (/^\$[\s\S]*\$$/.test(raw)) return "complex"; // display equation
    if (/^#(sumber|sumber-perlu|quote|align|block|pad|figure|table|image|set|show|import|let)\b/.test(raw)) return "complex";
    // Inline math $...$ or cross-ref @label stays in code/equation editor so syntax is never lost
    if (/(?<!\\)\$/.test(raw) || /(?<![\\\w])@[A-Za-z]/.test(raw)) return "complex";
    return "paragraph";
  }
  return "complex";
}

export function extractHeadingParts(rawLine) {
  const m = /^(={1,5})\s+(.*)$/.exec(String(rawLine || "").trim());
  if (!m) return null;
  return { level: m[1].length, hashes: m[1], text: m[2].trim() };
}

export function escapeTypstProse(text) {
  return String(text || "").replace(/[\\#$@<>*_]/g, (ch) => "\\" + ch);
}

// Convert a single Typst inline paragraph into visual contenteditable HTML.
// Keeps bold (<strong>), italic (<em>), and atomic citation chips (.v-cite).
export function typstInlineToVisualHtml(src, bibMap = new Map()) {
  let out = "";
  let i = 0;
  const s = String(src || "");
  while (i < s.length) {
    if (s[i] === "\\" && i + 1 < s.length) {
      out += escapeHtml(s[i + 1]);
      i += 2;
      continue;
    }
    if (s.startsWith("#cite(", i)) {
      const end = matchClose(s, i + 5);
      const args = s.slice(i + 6, end - 1);
      const km = /<([^>\s]+)>/.exec(args);
      if (km) {
        const key = km[1];
        const rec = bibMap.get(key);
        const label = rec ? citeLabel(rec) : key;
        out += `<span class="v-cite" data-cite="${escapeHtml(key)}" contenteditable="false">(${escapeHtml(label)})<button type="button" class="v-cite-x" tabindex="-1" title="×">×</button></span>`;
        i = end;
        continue;
      }
    }
    if (s.startsWith("#emph[", i) || s.startsWith("#strong[", i)) {
      const isEm = s.startsWith("#emph[", i);
      const openIdx = i + (isEm ? 5 : 7);
      const end = matchClose(s, openIdx);
      const inner = s.slice(openIdx + 1, end - 1);
      const tag = isEm ? "em" : "strong";
      out += `<${tag}>${typstInlineToVisualHtml(inner, bibMap)}</${tag}>`;
      i = end;
      continue;
    }
    if (s[i] === "*" && s[i + 1] !== " ") {
      const close = s.indexOf("*", i + 1);
      if (close > i + 1 && !s.slice(i + 1, close).includes("\n")) {
        out += `<strong>${typstInlineToVisualHtml(s.slice(i + 1, close), bibMap)}</strong>`;
        i = close + 1;
        continue;
      }
    }
    out += escapeHtml(s[i]);
    i++;
  }
  return out;
}

// Convert a contenteditable DOM tree (or mock node tree) back into clean Typst.
// Supports Enter-created <div>/<p> splits -> separate Typst paragraphs (\n\n).
export function visualNodesToTypst(root) {
  function walkInline(node) {
    if (!node) return "";
    if (node.nodeType === 3) {
      return escapeTypstProse(String(node.nodeValue || "").replace(/\u00a0/g, " "));
    }
    if (node.nodeType !== 1) return "";
    const tag = String(node.tagName || "").toUpperCase();
    const cls = String(node.className || "");
    if (cls.includes("v-cite-x")) return "";
    if (cls.includes("v-cite") || node.dataset?.cite) {
      const key = node.dataset?.cite || node.getAttribute?.("data-cite");
      return key ? `#cite(<${key}>)` : "";
    }
    if (tag === "BR") return "\n";
    const children = Array.from(node.childNodes || []).map(walkInline).join("");
    if (tag === "STRONG" || tag === "B") return children.trim() ? `*${children}*` : "";
    if (tag === "EM" || tag === "I") return children.trim() ? `#emph[${children}]` : "";
    return children;
  }

  // Group top-level children so <div>/<p> blocks created by Enter become separate paragraphs (\n\n).
  const paragraphs = [];
  let current = "";
  const flush = () => {
    const cleaned = current.replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n").trim();
    if (cleaned) paragraphs.push(cleaned);
    current = "";
  };

  for (const child of Array.from(root?.childNodes || [])) {
    if (child.nodeType === 1) {
      const tag = String(child.tagName || "").toUpperCase();
      if (tag === "DIV" || tag === "P") {
        flush();
        const part = walkInline(child).replace(/[ \t]+/g, " ").replace(/^\n+|\n+$/g, "").trim();
        if (part) paragraphs.push(part);
        continue;
      }
    }
    current += walkInline(child);
  }
  flush();

  // Also treat explicit double newlines from Shift+Enter / paste as paragraph splits
  return paragraphs
    .flatMap((p) => p.split(/\n{2,}/).map((x) => x.replace(/\n/g, " ").trim()).filter(Boolean))
    .join("\n\n");
}
