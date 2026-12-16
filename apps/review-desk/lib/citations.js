// Citation library for the Review Desk: the citation bank (thesis/references/citation_bank/bank.json),
// the reviewed library (REFERENCES_REVIEWED.csl.json) and, when present, MENDELEY_LIBRARY.bib.
// The rules mirror citation_bank/citebank.py so the page and the command line agree:
// quotes come only from the bank, paraphrases are tied to their quote's SHA-256, and only
// reviewed-library sources can be inserted into the thesis.

import { citeLabel } from "./typst-html.js";

export const BANK_PATH = "thesis/references/citation_bank/bank.json";
export const MENDELEY_PATH = "thesis/references/MENDELEY_LIBRARY.bib";
export const LONG_QUOTE_WORDS = 40; // same as citebank.py: 40 words or more is a block quotation
export const UNREVIEWED = "Parafrase Claude, belum ditinjau";
export const REVIEWED_LABEL = "Parafrase AI, ditinjau Farhan";

export async function sha256Hex(text) {
  const buf = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function jakartaToday(now = new Date()) {
  return new Date(now.getTime() + 7 * 3600e3).toISOString().slice(0, 10);
}

// NO_PARAPHRASE | STALE_PARAPHRASE | UNREVIEWED | REVIEWED, as in citebank.py passage_state()
export function passageState(p, quoteSha) {
  if (p.status === "belum_diverifikasi") return "UNVERIFIED"; // no quote was read; Boris checks the source
  const para = p.paraphrase;
  if (!para) return "NO_PARAPHRASE";
  if (para.quote_sha256 !== quoteSha) return "STALE_PARAPHRASE";
  return para.reviewed ? "REVIEWED" : "UNREVIEWED";
}

const words = (s) => s.trim().split(/\s+/).filter(Boolean).length;

// The Typst text to paste after a sentence; same output as `citebank.py insert`.
// In-text citations are surname and year only, with no page (G01 p. 60, U46); the page stays in
// the bank so the quote can be checked against the source.
export function insertSnippet(key, p, { paraphrase = false } = {}) {
  const cite = `#cite(<${key}>)`;
  if (paraphrase) return `${p.paraphrase.text.replace(/\.+$/, "")} ${cite}.`;
  const quote = p.quote.replace(/\\/g, "\\\\").replace(/#/g, "\\#").replace(/\[/g, "\\[").replace(/\]/g, "\\]");
  if (words(p.quote) >= LONG_QUOTE_WORDS) return `#quote(block: true)[${quote} ${cite}]`;
  return `“${quote}” ${cite}`;
}

export function citedKeys(files) {
  const keys = new Set();
  for (const [path, src] of files) {
    if (!/\/chapters\/bab-[^/]*\.typ$/.test(path)) continue;
    for (const m of src.matchAll(/cite\(\s*<([^>\s]+)>/g)) keys.add(m[1]);
  }
  return keys;
}

// Same field extraction as citebank.py mendeley_library(), plus author and year for display.
export function parseMendeleyBib(text) {
  const out = [];
  for (const m of (text || "").matchAll(/^@\w+\{([^,\s]+),([\s\S]*?)^\}/gm)) {
    const body = m[2];
    const field = (name) => {
      const f = body.match(new RegExp(`^\\s*${name}\\s*=\\s*\\{+(.*?)\\}+,?\\s*$`, "mi"));
      return f ? f[1].trim() : "";
    };
    out.push({ key: m[1], title: field("title"), doi: field("doi").toLowerCase(), author: field("author") || field("editor"), year: field("year") });
  }
  return out;
}

const normTitle = (t) => (t || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const yearOf = (r) => ((r.issued || {})["date-parts"] || [[""]])[0][0];

// One row per source: every reviewed-library record, then Mendeley entries that match no reviewed record.
export function libraryRows({ csl = [], bank, mendeley = [], cited = new Set() }) {
  const sources = (bank && bank.sources) || {};
  const rows = csl.map((r) => ({
    key: r.id,
    label: citeLabel(r),
    title: r.title || "",
    year: String(yearOf(r) || ""),
    doi: (r.DOI || "").toLowerCase(),
    library: "reviewed",
    cited: cited.has(r.id),
    passages: (sources[r.id]?.passages || []).filter((p) => p.status !== "belum_diverifikasi").length,
  }));
  rows.sort((a, b) => a.label.localeCompare(b.label));
  const dois = new Set(rows.filter((r) => r.doi).map((r) => r.doi));
  const titles = new Set(rows.map((r) => normTitle(r.title)));
  for (const e of mendeley) {
    if ((e.doi && dois.has(e.doi)) || titles.has(normTitle(e.title))) continue;
    const fam = e.author ? e.author.split(/\s+and\s+/).map((a) => a.split(",")[0].trim()) : [];
    const who = fam.length === 0 ? "?" : fam.length === 1 ? fam[0] : fam.length === 2 ? `${fam[0]} & ${fam[1]}` : `${fam[0]} et al.`;
    rows.push({
      key: e.key, label: `${who}, ${e.year || "t.t."}`,
      title: e.title, year: e.year, doi: e.doi, library: "mendeley", cited: cited.has(e.key),
      passages: (sources[e.key]?.passages || []).length,
    });
  }
  return rows;
}

// Flatten the bank into one item per passage, with its state.
export async function bankPassages(bank, csl = []) {
  const byId = new Map(csl.map((r) => [r.id, r]));
  const out = [];
  for (const [key, src] of Object.entries((bank && bank.sources) || {})) {
    for (const p of src.passages || []) {
      const rec = byId.get(key);
      out.push({
        key, passage: p, id: p.id,
        label: rec ? citeLabel(rec) : (src.label || key),
        title: rec ? rec.title || "" : "",
        insertable: src.library === "IN_REVIEWED_LIBRARY" && !!rec,
        state: passageState(p, await sha256Hex(p.quote)),
        words: words(p.quote),
      });
    }
  }
  return out;
}

export function matches(item, query) {
  const q = normTitle(query);
  if (!q) return true;
  const hay = normTitle([item.key, item.label, item.title, item.doi, item.passage?.quote, item.passage?.paraphrase?.text, item.passage?.page].join(" "));
  return q.split(" ").every((w) => hay.includes(w));
}

// Letters and digits only, so a stored quote or paraphrase can be found in the rendered thesis.
const squash = (t) => (t || "").replace(/#\w+\[/g, " ").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

// [start, end) of each sentence in a rendered paragraph; a full stop inside “…” does not split.
export function splitSentences(text) {
  const out = [];
  let depth = 0, start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "“") depth++;
    else if (ch === "”") depth = Math.max(0, depth - 1);
    else if (!depth && ".!?".includes(ch) && /^\s+[“(]?\p{Lu}/u.test(text.slice(i + 1, i + 6))) { out.push([start, i + 1]); start = i + 1; }
  }
  if (start < text.length) out.push([start, text.length]);
  return out;
}

// A sentence without its "(Author, 2023, hlm. 5)" citations, which the bank does not store.
const withoutCites = (t) => (t || "").replace(/\([^()]*\b(19|20)\d\d\b[^()]*\)/g, "");

// How the thesis text uses a passage: its quote or stored paraphrase word for word, or it is the
// source recorded for a sentence that is still there (never when the source does not support it).
// ponytail: exact wording only; an edited sentence drops the link until the bank's thesis_sentence is updated.
export function usedIn(passage, thesisText) {
  const has = (t, hay = thesisText) => squash(t).length >= 20 && squash(hay).includes(squash(t));
  return {
    quote: has(passage.quote),
    paraphrase: has(passage.paraphrase?.text),
    sentence: passage.support !== "tidak" && has(withoutCites(passage.thesis_sentence), withoutCites(thesisText)),
  };
}

// Sources with at least one stored quote whose paraphrase is reviewed. Citations of any other source
// get the small "belum diverifikasi" mark in the Read view.
export function verifiedKeys(bank) {
  return new Set(Object.entries((bank && bank.sources) || {})
    .filter(([, s]) => (s.passages || []).some((p) => p.quote && p.paraphrase?.reviewed))
    .map(([key]) => key));
}

// Boris approves a paraphrase: the same change as `citebank.py approve`, serialised the way
// save_bank() writes it (sources sorted, two-space indent, trailing newline).
export async function approvePassage(bankText, id, today = jakartaToday()) {
  const bank = JSON.parse(bankText);
  let found = null;
  for (const src of Object.values(bank.sources || {})) for (const p of src.passages || []) if (p.id === id) found = p;
  if (!found) throw new Error(`No passage ${id} in the bank on this branch.`);
  const state = passageState(found, await sha256Hex(found.quote));
  if (state !== "UNREVIEWED" && state !== "REVIEWED") throw new Error(`${id} is ${state}; nothing to approve.`);
  Object.assign(found.paraphrase, { reviewed: true, label: REVIEWED_LABEL, reviewed_on: today, reviewed_by: "farhan" });
  bank.sources = Object.fromEntries(Object.entries(bank.sources).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  return JSON.stringify(bank, null, 2) + "\n";
}

// The label citebank.py stores for a reviewed source ("Family (Year)"); passage ids are built from it.
export function bankLabel(rec) {
  const fam = (rec.author || []).map((a) => a.family || a.literal || "?");
  const who = fam.length === 1 ? fam[0] : fam.length === 2 ? `${fam[0]} & ${fam[1]}` : fam.length ? `${fam[0]} et al.` : "?";
  return `${who} (${yearOf(rec)})`;
}

// Boris pastes a passage from the PDF: the same change as `citebank.py add KEY --page P --quote Q`.
// source is { rec } for a reviewed-library record or { mendeley } for a Mendeley-only entry.
export function addPassage(bankText, { key, page, quote, rec, mendeley, today = jakartaToday() }) {
  const bank = JSON.parse(bankText);
  const text = (quote || "").replace(/\s+/g, " ").trim();
  const pg = String(page ?? "").trim();
  if (!text) throw new Error("Empty quote. Paste the exact words from the source.");
  if (!pg) throw new Error("A passage needs its page (or 'n.p.' if the source has none).");
  let status, label;
  if (rec) [status, label] = ["IN_REVIEWED_LIBRARY", bankLabel(rec)];
  else if (mendeley) [status, label] = ["NOT_IN_REVIEWED_LIBRARY", (mendeley.title || "").slice(0, 60)];
  else throw new Error(`${key} is in neither REFERENCES_REVIEWED.csl.json nor MENDELEY_LIBRARY.bib.`);
  bank.sources = bank.sources || {};
  const src = bank.sources[key] || (bank.sources[key] = { label, library: status, passages: [] });
  const dup = src.passages.find((p) => p.quote === text);
  if (dup) return { text: null, id: dup.id, duplicate: true };
  const id = `${label.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 16)}-p${pg.toLowerCase().replace(/[^0-9a-z]+/g, "")}-${src.passages.length + 1}`;
  src.passages.push({ id, page: pg, quote: text, origin: "pasted-from-source", quote_checked: true, added: today, paraphrase: null });
  bank.sources = Object.fromEntries(Object.entries(bank.sources).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  return { text: JSON.stringify(bank, null, 2) + "\n", id, duplicate: false };
}

// Save or replace a verbatim quote selected directly inside the PDF source viewer,
// preserving its exact PDF file + page locator (and optional thesis_sentence link).
export function savePdfPassage(bankText, { key, page, quote, rec, pdf, replaceId = null, thesisSentence = "", today = jakartaToday() }) {
  const bank = JSON.parse(bankText);
  const text = (quote || "").replace(/\s+/g, " ").trim();
  const pg = String(page ?? "").trim();
  if (!text) throw new Error("Pilih teks di halaman PDF terlebih dahulu.");
  if (!pg) throw new Error("Nomor halaman PDF tidak valid.");
  bank.sources = bank.sources || {};
  const label = rec ? bankLabel(rec) : (bank.sources[key]?.label || key);
  const src = bank.sources[key] || (bank.sources[key] = { label, library: "IN_REVIEWED_LIBRARY", passages: [] });
  if (replaceId) {
    const existing = src.passages.find((p) => p.id === replaceId);
    if (existing) {
      existing.page = pg;
      existing.quote = text;
      existing.quote_checked = true;
      existing.origin = "selected-in-pdf";
      if (pdf) existing.pdf = { root: pdf.root, path: pdf.path, page: Number(pg) || pdf.page || 1 };
      if (thesisSentence) existing.thesis_sentence = thesisSentence;
      bank.sources = Object.fromEntries(Object.entries(bank.sources).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
      return { text: JSON.stringify(bank, null, 2) + "\n", id: existing.id, updated: true };
    }
  }
  const dup = src.passages.find((p) => p.quote === text && String(p.page) === pg);
  if (dup) return { text: null, id: dup.id, duplicate: true };
  const id = `${label.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 16)}-p${pg.toLowerCase().replace(/[^0-9a-z]+/g, "")}-${src.passages.length + 1}`;
  const entry = {
    id,
    page: pg,
    quote: text,
    origin: "selected-in-pdf",
    quote_checked: true,
    support: "ya",
    added: today,
    pdf: pdf ? { root: pdf.root, path: pdf.path, page: Number(pg) || pdf.page || 1 } : undefined,
    paraphrase: null,
  };
  if (thesisSentence) entry.thesis_sentence = thesisSentence;
  src.passages.push(entry);
  bank.sources = Object.fromEntries(Object.entries(bank.sources).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  return { text: JSON.stringify(bank, null, 2) + "\n", id, updated: false, duplicate: false };
}
