// Reading-view renderer: turns the thesis's Typst sources into HTML for review.
// It covers the subset the thesis uses (headings, paragraphs, #emph/#strong, citations,
// #numbered list items, figures with images or tables, #align/#text title pages).
// Every block keeps the file and line range it came from, so a mark or an edit can
// point at the exact source. Page breaks, spacing and numbering of the real PDF come
// from the Typst compiler (the Pages view), not from this file.

const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"];
const TEXT_WIDTH_CM = 14; // A4 21 cm minus 4 cm left and 3 cm right margins
const BLOCK_CALLS = new Set(["figure", "table", "align", "numbered", "pagebreak", "v", "import", "set", "show", "let", "include", "outline", "bibliography", "block", "pad", "grid", "image"]);

export function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// ---------- scanning helpers ----------

// Index just past the bracket that closes the one at `start` (src[start] is ( [ or {).
// Code brackets track strings; markup brackets track escapes and embedded #calls.
export function matchClose(src, start) {
  const stack = [src[start]];
  let i = start + 1;
  const closer = { "(": ")", "[": "]", "{": "}" };
  while (i < src.length && stack.length) {
    const top = stack[stack.length - 1];
    const c = src[i];
    if (top === "[") {
      if (c === "\\") { i += 2; continue; }
      if (c === "/" && src[i + 1] === "/" && (i === 0 || src[i - 1] !== ":")) {
        const nl = src.indexOf("\n", i); i = nl < 0 ? src.length : nl; continue;
      }
      if (c === "[") stack.push("[");
      else if (c === "]") stack.pop();
      else if (c === "#") {
        const m = /^#[A-Za-z_][\w.-]*/.exec(src.slice(i, i + 80));
        if (m && src[i + m[0].length] === "(") { i += m[0].length; stack.push("("); i++; continue; }
      }
      i++;
      continue;
    }
    if (c === '"') {
      i++;
      while (i < src.length && src[i] !== '"') i += src[i] === "\\" ? 2 : 1;
      i++;
      continue;
    }
    if (c === "(" || c === "[" || c === "{") stack.push(c);
    else if (c === closer[top]) stack.pop();
    i++;
  }
  return i;
}

// Split the inside of a call's parentheses at top-level commas.
export function splitArgs(inner) {
  const out = [];
  let depth = 0, cur = "", i = 0;
  while (i < inner.length) {
    const c = inner[i];
    if (c === '"') {
      let j = i + 1;
      while (j < inner.length && inner[j] !== '"') j += inner[j] === "\\" ? 2 : 1;
      cur += inner.slice(i, j + 1); i = j + 1; continue;
    }
    if (c === "(" || c === "[" || c === "{") {
      const end = matchClose(inner, i);
      cur += inner.slice(i, end); i = end; continue;
    }
    if (c === "," && depth === 0) { if (cur.trim()) out.push(cur.trim()); cur = ""; i++; continue; }
    cur += c; i++;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.map((a) => {
    const m = /^([A-Za-z_][\w-]*)\s*:\s*([\s\S]*)$/.exec(a);
    return m && !a.startsWith("[") ? { name: m[1], value: m[2].trim() } : { name: null, value: a };
  });
}

// Parse `name(args)[body][body]` starting at src[i] === "#" (or at the name).
// Returns { name, args, bodies, end }.
export function parseCall(src, i) {
  if (src[i] === "#") i++;
  const m = /^[A-Za-z_][\w.-]*/.exec(src.slice(i, i + 80));
  if (!m) return null;
  const name = m[0];
  let j = i + name.length;
  let args = [];
  if (src[j] === "(") {
    const end = matchClose(src, j);
    args = splitArgs(src.slice(j + 1, end - 1));
    j = end;
  }
  const bodies = [];
  while (src[j] === "[") {
    const end = matchClose(src, j);
    bodies.push(src.slice(j + 1, end - 1));
    j = end;
  }
  return { name, args, bodies, end: j };
}

const named = (args, key) => (args.find((a) => a.name === key) || {}).value;
const positional = (args) => args.filter((a) => a.name === null).map((a) => a.value);
const unquote = (s) => (s && /^".*"$/.test(s) ? s.slice(1, -1).replace(/\\"/g, '"') : s);
const unbracket = (s) => (s && s.startsWith("[") && s.endsWith("]") ? s.slice(1, -1) : s);

// ---------- citations ----------

export function citeLabel(rec) {
  if (!rec) return null;
  const names = (rec.author || rec.editor || []).map((a) => a.family || a.literal || a.given || "?");
  const year = rec.issued && rec.issued["date-parts"] && rec.issued["date-parts"][0] && rec.issued["date-parts"][0][0];
  let who = names[0] || rec.title || "?";
  if (names.length === 2) who = `${names[0]} & ${names[1]}`;
  else if (names.length > 2) who = `${names[0]} et al.`;
  return `${who}, ${year || "t.t."}`;
}

export function referenceEntry(rec) {
  const names = (rec.author || rec.editor || []).map((a) =>
    a.literal || [a.family, (a.given || "").split(/[\s-]+/).filter(Boolean).map((g) => g[0] + ".").join(" ")].filter(Boolean).join(", "));
  const who = names.length > 1 ? names.slice(0, -1).join(", ") + ", & " + names[names.length - 1] : names[0] || "";
  const year = rec.issued && rec.issued["date-parts"] && rec.issued["date-parts"][0] && rec.issued["date-parts"][0][0];
  const vol = rec.volume ? `, <em>${escapeHtml(rec.volume)}</em>${rec.issue ? `(${escapeHtml(rec.issue)})` : ""}` : "";
  const pages = rec.page ? `, ${escapeHtml(rec.page)}` : "";
  const container = rec["container-title"] ? ` <em>${escapeHtml(rec["container-title"])}</em>${vol}${pages}.` : "";
  const doi = rec.DOI ? ` https://doi.org/${escapeHtml(rec.DOI)}` : "";
  return `${escapeHtml(who)} (${year || "t.t."}). ${escapeHtml(rec.title || "")}.${container}${doi}`;
}

// ---------- inline markup ----------

export function renderInline(src, ctx) {
  let out = "";
  let i = 0;
  let em = false, strong = false;
  while (i < src.length) {
    const c = src[i];
    if (c === "\\") {
      const n = src[i + 1];
      if (n === undefined) { i++; continue; }
      if (n === " " || n === "\n") { out += "<br>"; i += 2; continue; }
      if (n === "u" && src[i + 2] === "{") {
        const end = src.indexOf("}", i);
        out += escapeHtml(String.fromCodePoint(parseInt(src.slice(i + 3, end), 16)));
        i = end + 1; continue;
      }
      out += escapeHtml(n); i += 2; continue;
    }
    if (c === "/" && src[i + 1] === "/" && src[i - 1] !== ":") {
      const nl = src.indexOf("\n", i); i = nl < 0 ? src.length : nl; continue;
    }
    if (c === "#") {
      const call = parseCall(src, i);
      if (call) { out += renderInlineCall(call, ctx); i = call.end; if (src[i] === ";") i++; continue; }
    }
    if (c === "@") {
      const m = /^@([\w:.-]*\w)/.exec(src.slice(i));
      if (m) { out += citeHtml(m[1], "normal", ctx); i += m[0].length; continue; }
    }
    if (c === "<") {
      const m = /^<[\w:.-]+>/.exec(src.slice(i));
      if (m) { i += m[0].length; continue; }
    }
    if (c === "$") {
      const end = src.indexOf("$", i + 1);
      if (end > i) { out += `<span class="math">${escapeHtml(src.slice(i + 1, end).trim())}</span>`; i = end + 1; continue; }
    }
    if (c === "_" ) { out += em ? "</em>" : "<em>"; em = !em; i++; continue; }
    if (c === "*") { out += strong ? "</strong>" : "<strong>"; strong = !strong; i++; continue; }
    if (c === "~") { out += "&nbsp;"; i++; continue; }
    if (c === "-" && src.startsWith("---", i)) { out += "—"; i += 3; continue; }
    if (c === "-" && src.startsWith("--", i)) { out += "–"; i += 2; continue; }
    if (c === "\n") { out += " "; i++; continue; }
    out += escapeHtml(c);
    i++;
  }
  if (strong) out += "</strong>";
  if (em) out += "</em>";
  return out;
}

function citeHtml(key, form, ctx, supplement) {
  const rec = ctx.bib && ctx.bib.get(key);
  if (!rec) {
    if (ctx.definedLabels && ctx.definedLabels.has(key)) return `<span class="ref" data-ref="${escapeHtml(key)}">@${escapeHtml(key)}</span>`;
    return `<span class="cite cite-missing" title="Not in the reviewed library">@${escapeHtml(key)}</span>`;
  }
  ctx.cited.add(key);
  if (form === "none") return `<span class="cite-hidden" data-cite="${escapeHtml(key)}"></span>`;
  const label = citeLabel(rec) + (supplement ? `, ${supplement}` : "");
  const text = form === "prose" ? label.replace(/, (\S+)$/, " ($1)") : `(${label})`;
  return `<span class="cite" data-cite="${escapeHtml(key)}"${supplement ? ` data-supp="${escapeHtml(supplement)}"` : ""} title="${escapeHtml(rec.title || "")}">${escapeHtml(text)}</span>`;
}

function renderInlineCall(call, ctx) {
  const body = call.bodies.map((b) => renderInline(b, ctx)).join("");
  switch (call.name) {
    case "emph": return `<em>${body}</em>`;
    case "strong": return `<strong>${body}</strong>`;
    case "underline": return `<u>${body}</u>`;
    case "smallcaps": return `<span style="font-variant:small-caps">${body}</span>`;
    case "super": return `<sup>${body}</sup>`;
    case "sub": return `<sub>${body}</sub>`;
    case "upper": return body.toUpperCase();
    case "text": {
      const size = named(call.args, "size");
      const weight = named(call.args, "weight");
      const style = [size ? `font-size:${escapeHtml(size)}` : "", weight === '"bold"' ? "font-weight:bold" : ""].filter(Boolean).join(";");
      return style ? `<span style="${style}">${body}</span>` : body;
    }
    case "cite": {
      const target = positional(call.args)[0] || "";
      const key = target.replace(/^<|>$/g, "").replace(/^label\("(.*)"\)$/, "$1");
      const form = unquote(named(call.args, "form")) || "normal";
      const sup = named(call.args, "supplement");
      return citeHtml(key, form === "none" ? "none" : form, ctx, sup ? renderInline(unbracket(sup), ctx) : "");
    }
    case "placeholder": return '<em class="placeholder">[Bagian ini belum ditulis.]</em>';
    case "highlight": return `<mark>${body}</mark>`;
    case "linebreak": return "<br>";
    case "image": return ctx.file ? imageHtml(call, ctx.file, "") : "";
    case "v": case "h": case "pagebreak": case "set": case "show": case "import": case "let": case "label": return "";
    case "link": return `<a href="${escapeHtml(unquote(positional(call.args)[0] || ""))}" target="_blank" rel="noopener">${body || escapeHtml(unquote(positional(call.args)[0] || ""))}</a>`;
    case "footnote": return `<sup class="footnote" title="${escapeHtml(stripTags(body))}">*</sup>`;
    default:
      if (body) return body;
      return `<code class="typst-code">#${escapeHtml(call.name)}</code>`;
  }
}

export function stripTags(html) {
  return html.replace(/<br>|<\/(p|td|th|figcaption|li)>/g, " ").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
}

// Content blocks such as a table cell: paragraphs separated by blank lines.
function renderFlow(src, ctx) {
  return src.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => {
    return `<p>${renderInline(p, ctx)}</p>`;
  }).join("") || "";
}

// ---------- tables ----------

function tableHtml(call, ctx) {
  const colsArg = named(call.args, "columns");
  let ncols = 1;
  if (colsArg) ncols = colsArg.startsWith("(") ? splitArgs(colsArg.slice(1, -1)).length : parseInt(colsArg, 10) || 1;
  const cells = [];
  const collect = (args, header) => {
    for (const a of args) {
      if (a.name) continue;
      const v = a.value;
      if (v.startsWith("[")) cells.push({ body: v.slice(1, -1), colspan: 1, rowspan: 1, header });
      else if (/^table\.(header|footer)\(/.test(v)) {
        const inner = parseCall(v, 0);
        collect(inner.args, v.startsWith("table.header"));
      } else if (/^table\.cell\(/.test(v)) {
        const cc = parseCall(v, 0);
        cells.push({ body: cc.bodies[0] || "", colspan: parseInt(named(cc.args, "colspan") || "1", 10), rowspan: parseInt(named(cc.args, "rowspan") || "1", 10), header });
      } else if (/^table\.(hline|vline)/.test(v)) {
        /* rules are drawn by the template */
      } else if (/^image\(/.test(v)) {
        cells.push({ body: v, colspan: 1, rowspan: 1, header, image: parseCall(v, 0) });
      } else cells.push({ body: v, colspan: 1, rowspan: 1, header, code: true });
    }
  };
  collect(call.args, false);
  // Place cells on the grid the way Typst does (row-major, skipping occupied slots).
  const occupied = [];
  const rows = [];
  let r = 0, col = 0;
  const isTaken = (rr, cc) => occupied[rr] && occupied[rr][cc];
  for (const cell of cells) {
    while (isTaken(r, col) || col >= ncols) { col++; if (col >= ncols) { col = 0; r++; } }
    const span = Math.min(cell.colspan, ncols - col);
    for (let dr = 0; dr < cell.rowspan; dr++) for (let dc = 0; dc < span; dc++) {
      (occupied[r + dr] = occupied[r + dr] || [])[col + dc] = true;
    }
    (rows[r] = rows[r] || []).push({ ...cell, colspan: span });
    col += span;
  }
  const body = rows.map((row) => {
    const header = row.every((c) => c.header);
    return `<tr${header ? ' class="th"' : ""}>` + row.map((c) => {
      const tag = c.header ? "th" : "td";
      const attrs = (c.colspan > 1 ? ` colspan="${c.colspan}"` : "") + (c.rowspan > 1 ? ` rowspan="${c.rowspan}"` : "");
      const content = c.image ? (ctx.file ? imageHtml(c.image, ctx.file, "") : "") : c.code ? `<code class="typst-code">${escapeHtml(c.body)}</code>` : renderFlow(c.body, ctx);
      return `<${tag}${attrs}>${content}</${tag}>`;
    }).join("") + "</tr>";
  }).join("");
  return `<table>${body}</table>`;
}

// ---------- blocks ----------

function resolvePath(fromFile, rel) {
  const parts = fromFile.split("/").slice(0, -1);
  for (const seg of rel.split("/")) {
    if (seg === "..") parts.pop();
    else if (seg !== ".") parts.push(seg);
  }
  return parts.join("/");
}

function imageHtml(call, file, alt) {
  const path = resolvePath(file, unquote(positional(call.args)[0] || ""));
  const w = named(call.args, "width");
  const pct = w && /cm$/.test(w) ? Math.min(100, (parseFloat(w) / TEXT_WIDTH_CM) * 100).toFixed(1) + "%" : w && /%$/.test(w) ? w : "80%";
  return `<img data-src="${escapeHtml(path)}" alt="${escapeHtml(alt)}" style="width:${pct}">`;
}

function headingNumber(level, counters) {
  const n = counters[level - 1];
  if (level === 1) return `BAB ${ROMAN[n] || n}`;
  if (level === 2) return String.fromCharCode(64 + n) + ".";
  if (level === 3) return `${n}.`;
  if (level === 4) return String.fromCharCode(96 + n) + ")";
  return `(${n})`;
}

// Render one source file. `state` carries numbering across files.
export function renderFile(src, file, ctx, state) {
  const lineStarts = [0];
  for (let k = 0; k < src.length; k++) if (src[k] === "\n") lineStarts.push(k + 1);
  const lineAt = (pos) => { let lo = 0, hi = lineStarts.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (lineStarts[mid] <= pos) lo = mid; else hi = mid - 1; } return lo + 1; };
  const html = [];
  const blocks = [];
  const numbered = state.numbered;
  ctx.file = file;
  const emit = (kind, start, end, inner, extra = "") => {
    const id = `b${state.nextId++}`;
    const startLine = lineAt(start), endLine = lineAt(Math.max(start, end - 1));
    blocks.push({ id, file, kind, startLine, endLine, text: stripTags(inner).replace(/\s+/g, " ").trim(), section: state.section });
    html.push(`<div class="blk blk-${kind}" id="${id}" data-file="${escapeHtml(file)}" data-start="${startLine}" data-end="${endLine}"${extra}>${inner}</div>`);
  };

  let i = 0;
  let para = null; // { start, end }
  const flush = () => {
    if (!para) return;
    const text = src.slice(para.start, para.end);
    const inner = renderInline(text.trim(), ctx);
    if (stripTags(inner).trim() || /<(span class="cite|img)/.test(inner)) emit("p", para.start, para.end, inner);
    para = null;
  };

  while (i < src.length) {
    const eol = src.indexOf("\n", i) < 0 ? src.length : src.indexOf("\n", i);
    const line = src.slice(i, eol);
    const t = line.trim();
    const lead = i + (line.length - line.trimStart().length);
    if (!t) { flush(); i = eol + 1; continue; }
    if (t.startsWith("//")) { i = eol + 1; continue; }
    const hm = /^(=+)\s+(.*)$/.exec(t);
    if (hm) {
      flush();
      const level = hm[1].length;
      const textHtml = renderInline(hm[2].replace(/\s*<[\w:.-]+>\s*$/, ""), ctx);
      let label = "";
      if (numbered && level <= 5) {
        state.counters[level - 1] = (state.counters[level - 1] || 0) + 1;
        state.counters.length = level;
        if (level === 1) { state.counters[0] = state.chapter; state.fig = 0; state.tab = 0; }
        label = headingNumber(level, state.counters);
      }
      const plainText = stripTags(textHtml);
      const title = level === 1 ? `${label ? `<span class="hnum">${label}</span>` : ""}<span>${textHtml.toUpperCase()}</span>` : `${label ? `<span class="hnum">${label}</span> ` : ""}${textHtml}`;
      state.section = level === 1 ? `${label ? label + " " : ""}${plainText}` : `${state.section.split(" › ")[0]} › ${label ? label + " " : ""}${plainText}`;
      const id = `b${state.nextId}`;
      state.outline.push({ level, text: `${label ? label + " " : ""}${plainText}`, id, file });
      emit("h", i, eol, `<h${Math.min(level + 1, 6)}>${title}</h${Math.min(level + 1, 6)}>`, ` data-level="${level}"`);
      i = eol + 1;
      continue;
    }
    if (src[lead] === "#") {
      const nameMatch = /^#([A-Za-z_][\w.-]*)/.exec(t);
      if (nameMatch && BLOCK_CALLS.has(nameMatch[1])) {
        flush();
        const call = parseCall(src, lead);
        const end = call.end;
        const name = call.name;
        if (name === "figure") {
          const content = positional(call.args)[0] || "";
          const caption = named(call.args, "caption");
          const capHtml = caption ? renderInline(unbracket(caption), ctx) : "";
          let inner = "";
          let kind = "image";
          if (/^(table|#table)\(/.test(content)) { kind = "table"; inner = tableHtml(parseCall(content, 0), ctx); }
          else if (/(^|[^\w.])image\(/.test(content)) {
            const imgs = [];
            const re = /(^|[^\w.])image\(/g;
            let m;
            while ((m = re.exec(content))) {
              const call = parseCall(content, m.index + m[1].length);
              imgs.push(imageHtml(call, file, stripTags(capHtml)));
              re.lastIndex = call.end;
            }
            inner = imgs.join(" ");
          }
          else inner = renderFlow(unbracket(content), ctx);
          let num = "";
          if (numbered) { if (kind === "table") state.tab++; else state.fig++; num = `${state.chapter}.${kind === "table" ? state.tab : state.fig}`; }
          const lbl = /^[ \t]*<([\w:.-]+)>/.exec(src.slice(end, end + 120));
          if (lbl && num) ctx.labels.set(lbl[1], `${kind === "table" ? "Tabel" : "Gambar"} ${num}`);
          const cap = capHtml ? `<figcaption>${kind === "table" ? "Tabel" : "Gambar"}${num ? " " + num : ""} ${capHtml}</figcaption>` : "";
          emit(kind === "table" ? "table" : "figure", lead, end, `<figure>${kind === "table" ? cap + inner : inner + cap}</figure>`);
        } else if (name === "table") {
          emit("table", lead, end, `<figure>${tableHtml(call, ctx)}</figure>`);
        } else if (name === "numbered") {
          const pos = positional(call.args);
          const label = unquote(pos[0] || "");
          const level = parseInt(pos[1] || "0", 10) || 0;
          const bodyHtml = renderInline((call.bodies[0] || "").trim(), ctx);
          emit("li", lead, end, `<span class="li-label">${escapeHtml(label)}</span><span class="li-body">${bodyHtml}</span>`, ` style="margin-left:${(level * 0.75).toFixed(2)}cm"`);
        } else if (name === "align" || name === "block" || name === "pad") {
          const al = unquote(positional(call.args)[0] || "") || "left";
          const at = (call.bodies[0] || "").search(/#(grid|table)\(/);
          const grid = at >= 0 ? parseCall(call.bodies[0], at + 1) : null;
          const inner = (call.bodies[0] || "").replace(/#v\([^)]*\)/g, "\n\n");
          const parts = grid ? [] : inner.split(/\n\s*\n/).map((p) => renderInline(p.trim(), ctx)).filter((h) => stripTags(h).trim());
          if (grid) emit("figure", lead, end, `<figure style="text-align:center">${tableHtml(grid, ctx)}</figure>`);
          else if (parts.length) emit("p", lead, end, parts.map((p) => `<p>${p}</p>`).join(""), ` style="text-align:${al === "center" ? "center" : "left"};text-indent:0"`);
        } else if (name === "image") {
          emit("figure", lead, end, `<figure>${imageHtml(call, file, "")}</figure>`);
        } else if (name === "pagebreak") {
          html.push('<div class="pagebreak"></div>');
        }
        // import, set, show, let, v, outline, bibliography: nothing to read
        i = end;
        const rest = src.indexOf("\n", i);
        const lineRule = ["import", "set", "show", "let", "include"].includes(name);
        if (rest < 0 && lineRule) i = src.length;
        else if (rest >= 0 && (lineRule || !src.slice(i, rest).trim())) i = rest + 1;
        continue;
      }
    }
    if (!para) para = { start: lead, end: eol };
    else para.end = eol;
    i = eol + 1;
  }
  flush();
  return { html: html.join("\n"), blocks };
}

// Cross references (@gbr-…, @tbl-…) become "Gambar 2.3" once the figure is numbered.
export function resolveRefs(html, ctx) {
  return html.replace(/<span class="ref" data-ref="([^"]+)">@[^<]*<\/span>/g, (all, key) =>
    ctx.labels && ctx.labels.has(key) ? `<span class="ref" data-ref="${key}">${ctx.labels.get(key)}</span>` : all);
}

// ---------- whole thesis ----------

// files: Map of repo path -> source text. lock: structure.lock.json. csl: array of CSL records.
export function renderThesis({ lock, files, csl, base = "thesis/typst" }) {
  const bib = new Map((csl || []).map((r) => [r.id, r]));
  const definedLabels = new Set();
  for (const src of files.values()) for (const m of String(src).matchAll(/<([A-Za-z][\w:.-]*)>/g)) definedLabels.add(m[1]);
  const ctx = { bib, cited: new Set(), labels: new Map(), definedLabels };
  const state = { nextId: 1, outline: [], counters: [], chapter: 0, fig: 0, tab: 0, section: "", numbered: false };
  const parts = [];
  const blocks = [];
  const fileInfo = {};
  const groups = [["unnumbered", false], ["front_matter", false], ["chapters", true], ["back_matter", false]];
  for (const [group, numbered] of groups) {
    for (const entry of lock[group] || []) {
      state.numbered = numbered;
      if (entry.file) {
        const path = `${base}/${entry.file}`;
        if (numbered) state.chapter = ROMAN.indexOf(entry.number) || state.chapter + 1;
        state.section = entry.heading || entry.part;
        fileInfo[path] = { part: entry.part || `BAB ${entry.number}`, heading: entry.heading, frozen: !!entry.frozen_sha256, group };
        const src = files.get(path);
        if (src == null) { parts.push(`<section class="part missing" data-file="${escapeHtml(path)}"><p class="note">${escapeHtml(path)} could not be loaded.</p></section>`); continue; }
        const r = renderFile(src, path, ctx, state);
        blocks.push(...r.blocks);
        parts.push(`<section class="part" data-file="${escapeHtml(path)}" data-group="${group}">${r.html}</section>`);
      } else if (entry.generated) {
        const id = `g-${entry.generated}`;
        state.outline.push({ level: 1, text: entry.heading, id, file: null });
        let inner = `<p class="note">Generated by Typst. See the Pages view for the real page numbers.</p>`;
        if (entry.generated === "contents") inner = "<!--TOC-->";
        if (entry.generated === "bibliography") inner = "<!--BIB-->";
        parts.push(`<section class="part generated" id="${id}" data-group="${group}"><div class="blk blk-h"><h2><span>${escapeHtml(entry.heading)}</span></h2></div>${inner}</section>`);
      }
    }
  }
  let html = parts.join("\n");
  const toc = `<ul class="toc">${state.outline.filter((o) => o.level <= 3 && o.file !== undefined).map((o) => `<li class="toc-l${o.level}"><a href="#${o.id}">${escapeHtml(o.text)}</a></li>`).join("")}</ul>`;
  html = html.replace("<!--TOC-->", toc);
  for (const id of (lock.uncited_bibliography && lock.uncited_bibliography.ids) || []) if (bib.has(id)) ctx.cited.add(id);
  const refs = [...ctx.cited].map((k) => bib.get(k)).filter(Boolean)
    .sort((a, b) => (citeLabel(a) || "").localeCompare(citeLabel(b) || ""))
    .map((r) => `<p class="ref-entry">${referenceEntry(r)}</p>`).join("");
  html = html.replace("<!--BIB-->", refs);
  html = resolveRefs(html, ctx);
  return { html, blocks, outline: state.outline, fileInfo, cited: [...ctx.cited], labels: ctx.labels };
}
