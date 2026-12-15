// Run with: node --test apps/review-desk/test/
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import os from "node:os";
import { renderThesis, renderFile, renderInline, citeLabel, matchClose } from "../lib/typst-html.js";
import { buildIssue, parseIssue, locateMark, partLabel, sortMarks } from "../lib/marks.js";
import { utf8ToBase64 } from "../lib/github.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const PY = process.platform === "win32" ? "python" : "python3";
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const lock = JSON.parse(read("thesis/typst/structure.lock.json"));
const csl = JSON.parse(read("thesis/references/REFERENCES_REVIEWED.csl.json"));

function thesisFiles() {
  const files = new Map();
  for (const g of ["unnumbered", "front_matter", "chapters", "back_matter"]) {
    for (const e of lock[g]) if (e.file) files.set(`thesis/typst/${e.file}`, read(`thesis/typst/${e.file}`));
  }
  return files;
}

test("renders every thesis file with all citations resolved and no raw Typst calls", () => {
  const r = renderThesis({ lock, files: thesisFiles(), csl });
  assert.ok(r.blocks.length > 20, `only ${r.blocks.length} blocks`);
  assert.doesNotMatch(r.html, /cite-missing/);
  assert.doesNotMatch(r.html, /class="typst-code"/);
  assert.ok(!r.blocks.some((b) => /template\.typ|leading-single/.test(b.text)), "an #import or #set line leaked into the text");
  // every image reference in the sources becomes an <img>
  let refs = 0;
  for (const src of thesisFiles().values()) refs += (src.match(/image\("/g) || []).length;
  assert.equal((r.html.match(/<img /g) || []).length, refs);
});

test("headings follow the UNJ numbering (BAB I / A. / 1.) from the lock", () => {
  const r = renderThesis({ lock, files: thesisFiles(), csl });
  const texts = r.outline.map((o) => o.text);
  assert.ok(texts.includes("BAB I PENDAHULUAN"));
  assert.ok(texts.includes("A. Latar Belakang"));
  assert.ok(texts.includes("BAB III METODE PENELITIAN"));
});

test("every block points at real lines of its source file", () => {
  const files = thesisFiles();
  const r = renderThesis({ lock, files, csl });
  for (const b of r.blocks) {
    const n = files.get(b.file).split("\n").length;
    assert.ok(b.startLine >= 1 && b.endLine >= b.startLine && b.endLine <= n, `${b.id} ${b.file} ${b.startLine}-${b.endLine}`);
  }
  const h = r.blocks.find((b) => b.kind === "h" && b.text.includes("Latar Belakang"));
  assert.match(files.get(h.file).split("\n")[h.startLine - 1], /^== Latar Belakang/);
});

test("figure and table numbering is scoped to the chapter", () => {
  const r = renderThesis({ lock, files: thesisFiles(), csl });
  // cross references to labelled tables resolve to their number
  assert.doesNotMatch(r.html, /class="ref" data-ref="[^"]+">@/);
  assert.match(r.html, /Tabel 3\.1 Teknik Pengumpulan Data/);
  assert.match(r.html, /data-ref="tab-pengumpulan-data">Tabel 3\.1</);
});

test("inline markup, escapes and hidden citations", () => {
  const bib = new Map(csl.map((x) => [x.id, x]));
  const ctx = { bib, cited: new Set() };
  const key = csl[0].id;
  const html = renderInline(`#emph[Sustainable] sosio\\-ekologis #cite(<${key}>) (#cite(<${key}>, form: none)Ariska et al., 2024)`, ctx);
  assert.match(html, /<em>Sustainable<\/em> sosio-ekologis/);
  assert.match(html, new RegExp(`\\(${citeLabel(csl[0]).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\)`));
  assert.match(html, /cite-hidden/);
  assert.match(html, /Ariska et al\., 2024\)/);
});

test("tables honour colspan and rowspan", () => {
  const src = "#table(\n  columns: 3,\n  table.header(table.cell(rowspan: 2)[No], table.cell(colspan: 2)[Nilai], [1], [2]),\n  [a], [b], [c],\n)\n";
  const r = renderFile(src, "thesis/typst/chapters/bab-9.typ", { bib: new Map(), cited: new Set() }, { nextId: 1, outline: [], counters: [], chapter: 9, fig: 0, tab: 0, section: "", numbered: true });
  assert.match(r.html, /<th rowspan="2"><p>No<\/p><\/th><th colspan="2"><p>Nilai<\/p><\/th><\/tr><tr class="th"><th><p>1<\/p><\/th><th><p>2<\/p><\/th><\/tr><tr><td><p>a<\/p>/);
});

test("bracket matching ignores escaped brackets and strings", () => {
  const s = '#f("a)b", [x \\] y [z]])';
  assert.equal(matchClose(s, 2), s.length);
});

test("a mark round-trips through the issue body", () => {
  const mark = { file: "thesis/typst/chapters/bab-2.typ", startLine: 12, endLine: 14, kind: "typo", quote: "teks --> dengan salah ketik", comment: "Perbaiki ejaan", section: "BAB II › A. Konsep", agentReady: true, ref: "thesis/calibration", commit: "abcdef1234567" };
  const issue = buildIssue(mark);
  assert.deepEqual(issue.labels, ["review-mark", "mark:typo", "bab-2", "agent-ready"]);
  assert.ok(issue.title.startsWith("[typo] BAB II"));
  const parsed = parseIssue({ number: 7, html_url: "u", title: issue.title, state: "open", body: issue.body, labels: issue.labels.map((name) => ({ name })) });
  assert.equal(parsed.file, mark.file);
  assert.equal(parsed.startLine, 12);
  assert.equal(parsed.quote, mark.quote);
  assert.equal(parsed.comment, "Perbaiki ejaan");
  assert.equal(parsed.agentReady, true);
});

test("marks find their paragraph even after lines move", () => {
  const blocks = [
    { id: "b1", file: "f", startLine: 1, endLine: 1, text: "Judul" },
    { id: "b2", file: "f", startLine: 3, endLine: 3, text: "Kalimat pertama yang ditandai." },
  ];
  assert.equal(locateMark({ file: "f", startLine: 3, endLine: 3, quote: "pertama yang" }, blocks).id, "b2");
  assert.equal(locateMark({ file: "f", startLine: 9, endLine: 9, quote: "pertama yang" }, blocks).id, "b2");
  assert.equal(partLabel("thesis/typst/front/abstrak.typ"), "front-matter");
});

test("UTF-8 text is base64-encoded for the contents API", () => {
  assert.equal(Buffer.from(utf8ToBase64("Kisi‑kisi “ELIOS” é"), "base64").toString("utf8"), "Kisi‑kisi “ELIOS” é");
});

// The thesis checks (scripts/checks) write marks from Python. Every finding they report on the
// real thesis must parse here and land on its paragraph, with its quote found in that paragraph.
test("marks written by the thesis checks parse and find their paragraph", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "checks-"));
  const none = path.join(dir, "issues.json");
  const out = path.join(dir, "new.json");
  fs.writeFileSync(none, "[]");
  execFileSync(PY, [path.join(ROOT, "scripts/checks/thesis_check.py"), "scan", "--all", "--max", "1000", "--issues", none, "--json", out], { cwd: ROOT, stdio: "pipe" });
  const findings = JSON.parse(fs.readFileSync(out, "utf8"));
  assert.ok(Array.isArray(findings));
  const r = renderThesis({ lock, files: thesisFiles(), csl });
  const norm = (s) => s.replace(/\s+/g, " ").trim().toLowerCase();
  for (const f of findings) {
    const m = parseIssue({ number: 1, html_url: "u", title: f.issue.title, state: "open", body: f.issue.body, labels: f.issue.labels.map((name) => ({ name })) });
    assert.ok(m, `${f.check} did not parse`);
    assert.equal(m.fingerprint, f.fingerprint);
    assert.equal(m.agentReady, false);
    const block = locateMark(m, r.blocks);
    assert.ok(block, `${f.check} ${f.file}:${f.startLine} found no paragraph`);
    assert.ok(norm(block.text).includes(norm(m.quote).slice(0, 80)), `${f.check} ${f.file}:${f.startLine} quote "${m.quote.slice(0, 60)}" not in "${block.text.slice(0, 80)}"`);
  }
});

test("dismissed marks are recognised from the label or the close reason", () => {
  const issue = buildIssue({ file: "thesis/typst/chapters/bab-1.typ", startLine: 1, endLine: 1, kind: "question", quote: "x", comment: "y" });
  assert.ok(issue.labels.includes("mark:question"));
  const base = { number: 3, html_url: "u", title: issue.title, body: issue.body };
  assert.equal(parseIssue({ ...base, state: "closed", state_reason: "not_planned", labels: [] }).dismissed, true);
  assert.equal(parseIssue({ ...base, state: "closed", labels: [{ name: "wont-fix" }] }).dismissed, true);
  assert.equal(parseIssue({ ...base, state: "closed", state_reason: "completed", labels: [] }).dismissed, false);
});

test("applied marks are recognised from the claude-applied label", () => {
  const issue = buildIssue({ file: "thesis/typst/chapters/bab-1.typ", startLine: 1, endLine: 1, kind: "typo", quote: "x", comment: "y", agentReady: true });
  const base = { number: 4, html_url: "u", title: issue.title, body: issue.body, state: "open" };
  assert.equal(parseIssue({ ...base, labels: [{ name: "agent-ready" }, { name: "claude-applied" }] }).applied, true);
  assert.equal(parseIssue({ ...base, labels: [{ name: "agent-ready" }] }).applied, false);
});

test("marks are listed in thesis order, not by mark number, and a new mark slots in by position", () => {
  const blocks = [
    { id: "a1", file: "bab-1", startLine: 3, endLine: 3, text: "Paragraf pertama bab satu." },
    { id: "a2", file: "bab-1", startLine: 5, endLine: 5, text: "Paragraf kedua dengan kata target di tengah." },
    { id: "b1", file: "bab-2", startLine: 3, endLine: 3, text: "Paragraf bab dua." },
  ];
  const mk = (number, file, startLine, quote) => ({ number, file, startLine, endLine: startLine, quote });
  const marks = [mk(40, "bab-2", 3, "bab dua"), mk(41, "bab-1", 5, "target"), mk(42, "bab-1", 5, "kedua"), mk(43, "bab-1", 3, "pertama"),
    mk(44, "bab-1", 4, "hilang sama sekali"), mk(45, "bab-9", 1, "")];
  assert.deepEqual(sortMarks(marks, blocks).map((m) => m.number), [43, 44, 42, 41, 40, 45]);
  // filtering by kind afterwards keeps the order
  assert.deepEqual(sortMarks(marks, blocks).filter((m) => m.number % 2 === 1).map((m) => m.number), [43, 41, 45]);
  const added = [...marks, mk(99, "bab-1", 3, "bab satu")];
  assert.deepEqual(sortMarks(added, blocks).map((m) => m.number), [43, 44, 99, 42, 41, 40, 45]);
});

test("GitHub.changed sends the ETag and reports 304 as unchanged", async () => {
  const { GitHub } = await import("../lib/github.js");
  const seen = [];
  const replies = [
    { status: 200, ok: true, headers: new Map([["ETag", 'W/"a"']]), json: async () => ({ n: 1 }) },
    { status: 304, ok: false, headers: new Map() },
    { status: 200, ok: true, headers: new Map([["ETag", 'W/"b"']]), json: async () => ({ n: 2 }) },
  ];
  const gh = new GitHub({ token: "t", owner: "o", repo: "r", fetchImpl: async (url, init) => { seen.push(init); return replies.shift(); } });
  assert.deepEqual(await gh.changed("k", "/x"), { same: false, data: { n: 1 } });
  assert.deepEqual(await gh.changed("k", "/x"), { same: true });
  assert.equal(seen[1].headers["If-None-Match"], 'W/"a"');
  assert.equal(seen[1].cache, "no-store");
  assert.deepEqual(await gh.changed("k", "/x"), { same: false, data: { n: 2 } });
  assert.equal(seen[2].headers["If-None-Match"], 'W/"a"');
});
