// Pure visual-editor helpers for generating clean Typst snippets
// (formatting, tables, figures, equations) without requiring users to memorize syntax.

export function escapeTypstCell(text) {
  return String(text ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/\[/g, "\\[")
    .replace(/\]/g, "\\]")
    .trim();
}

export function wrapSelection(text, start, end, before, after, fallback = "teks") {
  const s = Math.max(0, Math.min(start, text.length));
  const e = Math.max(s, Math.min(end, text.length));
  const selected = text.slice(s, e) || fallback;
  const inserted = `${before}${selected}${after}`;
  const next = text.slice(0, s) + inserted + text.slice(e);
  return {
    text: next,
    selStart: s + before.length,
    selEnd: s + before.length + selected.length,
  };
}

export function insertAtCursor(text, start, end, snippet) {
  const s = Math.max(0, Math.min(start, text.length));
  const e = Math.max(s, Math.min(end, text.length));
  const next = text.slice(0, s) + snippet + text.slice(e);
  const pos = s + snippet.length;
  return { text: next, selStart: pos, selEnd: pos };
}

export function prefixLines(text, start, end, prefix, fallback = "Judul bagian") {
  const s = Math.max(0, Math.min(start, text.length));
  const e = Math.max(s, Math.min(end, text.length));
  if (s === e) {
    const lineStart = text.lastIndexOf("\n", s - 1) + 1;
    const lineEndIdx = text.indexOf("\n", s);
    const lineEnd = lineEndIdx < 0 ? text.length : lineEndIdx;
    const current = text.slice(lineStart, lineEnd);
    const body = current.trim() ? current : fallback;
    const replaced = `${prefix}${body}`;
    return {
      text: text.slice(0, lineStart) + replaced + text.slice(lineEnd),
      selStart: lineStart + prefix.length,
      selEnd: lineStart + replaced.length,
    };
  }
  const chunk = text.slice(s, e).split("\n").map((l) => `${prefix}${l}`).join("\n");
  return {
    text: text.slice(0, s) + chunk + text.slice(e),
    selStart: s,
    selEnd: s + chunk.length,
  };
}

export function buildTableTypst({ rows = [], caption = "Judul Tabel", hasHeader = true, label = "" }) {
  const cleanRows = rows.filter((r) => Array.isArray(r) && r.length > 0);
  if (!cleanRows.length) return "";
  const cols = Math.max(...cleanRows.map((r) => r.length));
  const padRow = (r) => Array.from({ length: cols }, (_, i) => `[${escapeTypstCell(r[i] ?? "")}]`).join(", ");
  const lines = [
    "#figure(",
    "  table(",
    `    columns: ${cols},`,
  ];
  let bodyStart = 0;
  if (hasHeader && cleanRows.length > 0) {
    lines.push(`    table.header(${padRow(cleanRows[0])}),`);
    bodyStart = 1;
  }
  for (let i = bodyStart; i < cleanRows.length; i++) {
    lines.push(`    ${padRow(cleanRows[i])},`);
  }
  lines.push("  ),");
  lines.push(`  caption: [${escapeTypstCell(caption || "Judul Tabel")}],`);
  lines.push(`)${label ? ` <${label.replace(/[^a-zA-Z0-9:_-]/g, "")}>` : ""}`);
  return `\n${lines.join("\n")}\n`;
}

export function buildFigureTypst({ relPath, caption = "Keterangan Gambar", width = "75%", source = "", label = "" }) {
  const w = /^\d+%$/.test(String(width || "").trim()) ? String(width).trim() : "75%";
  const safePath = String(relPath || "").replace(/"/g, "");
  const cap = escapeTypstCell(caption || "Keterangan Gambar");
  const lines = [
    `#figure(image("${safePath}", width: ${w}), caption: [${cap}])${label ? ` <${label.replace(/[^a-zA-Z0-9:_-]/g, "")}>` : ""}`,
  ];
  if (source && source.trim()) {
    lines.push(`#sumber[${source.trim()}]`);
  }
  return `\n${lines.join("\n")}\n`;
}

export function buildEquationTypst({ expr = "", display = true }) {
  const clean = String(expr || "").trim();
  if (!clean) return "";
  return display ? `\n$ ${clean} $\n` : `$${clean}$`;
}

export const MATH_SYMBOLS = [
  { label: "a/b", insert: "(a) / (b)", title: "Pecahan / Fraction" },
  { label: "x²", insert: "x^2", title: "Pangkat / Power" },
  { label: "xᵢ", insert: "x_i", title: "Subskrip / Subscript" },
  { label: "√x", insert: "sqrt(x)", title: "Akar / Square root" },
  { label: "∑", insert: "sum_(i=1)^n ", title: "Sigma / Sum" },
  { label: "∫", insert: "integral_a^b ", title: "Integral" },
  { label: "×", insert: " times ", title: "Kali / Multiply" },
  { label: "·", insert: " dot ", title: "Titik kali / Dot" },
  { label: "±", insert: " plus.minus ", title: "Kurang-lebih / Plus-minus" },
  { label: "≤", insert: " <= ", title: "Kurang dari sama dengan" },
  { label: "≥", insert: " >= ", title: "Lebih dari sama dengan" },
  { label: "α", insert: "alpha", title: "Alpha" },
  { label: "β", insert: "beta", title: "Beta" },
  { label: "η", insert: "eta", title: "Eta (efisiensi)" },
  { label: "μ", insert: "mu", title: "Mu" },
  { label: "ρ", insert: "rho", title: "Rho" },
  { label: "Δ", insert: "Delta ", title: "Delta" },
  { label: "°", insert: "degree", title: "Derajat / Degree" },
];

export const MATH_TEMPLATES = [
  { id: "power", label: "Daya (P = V × I)", expr: "P = V times I" },
  { id: "eff", label: "Efisiensi (η)", expr: 'eta_"net" = (P_"mpp" - P_"aux") / (G_"POA" dot A)' },
  { id: "pump", label: "Daya Pompa", expr: 'P_"pump" = (dot(m)_w g H) / eta_"pump"' },
  { id: "reynolds", label: "Bilangan Reynolds", expr: '"Re" = (4 Gamma) / mu' },
  { id: "pid", label: "PID Diskret", expr: "u(k) = K_p dot e(k) + K_i dot sum_(j=0)^k e(j) dot Delta t + K_d dot (e(k) - e(k-1)) / (Delta t)" },
];
