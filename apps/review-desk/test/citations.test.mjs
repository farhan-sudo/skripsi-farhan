// The Citations view must agree with citation_bank/citebank.py: same insert text, same bank.json
// after add and approve, same cited-source list.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import {
  insertSnippet, addPassage, savePdfPassage, approvePassage, bankPassages, libraryRows, citedKeys, parseMendeleyBib, sha256Hex, matches,
} from "../lib/citations.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const PY = process.platform === "win32" ? "python" : "python3";
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const csl = JSON.parse(read("thesis/references/REFERENCES_REVIEWED.csl.json"));
// A bank with no passages: these tests add their own, whatever the real bank holds.
const EMPTY_BANK = JSON.stringify({ ...JSON.parse(read("thesis/references/citation_bank/bank.json")), sources: {} }, null, 2) + "\n";

// Run citebank.py against a temporary bank.json and return what it printed and the bank it wrote.
function citebank(bankText, script) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "citebank-"));
  const bank = path.join(dir, "bank.json");
  fs.writeFileSync(bank, bankText);
  const out = execFileSync(PY, ["-c", `
import sys, json, argparse
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, "thesis/references/citation_bank"))})
import citebank as cb
from pathlib import Path
cb.BANK = Path(${JSON.stringify(bank)})
NS = argparse.Namespace
${script}
`], { encoding: "utf8" });
  return { out, bank: fs.readFileSync(bank, "utf8") };
}

const key = csl[0].id;
const SHORT = "Kalimat   pendek  dengan #tanda [kurung] dan \\ garis.";
const LONG = Array.from({ length: 45 }, (_, i) => `kata${i}`).join(" ");

test("adding a quotation writes the same bank.json as citebank.py add", () => {
  const js = addPassage(EMPTY_BANK, { key, page: "12", quote: SHORT, rec: csl[0] });
  const py = citebank(EMPTY_BANK, `cb.cmd_add(NS(key=${JSON.stringify(key)}, page="12", quote=${JSON.stringify(SHORT)}, quote_file=None, origin="pasted-from-source"))`);
  assert.equal(js.text, py.bank);
  assert.match(py.out, new RegExp(`Added ${js.id} `));
  assert.equal(addPassage(js.text, { key, page: "12", quote: SHORT, rec: csl[0] }).duplicate, true);
  assert.throws(() => addPassage(EMPTY_BANK, { key, page: " ", quote: SHORT, rec: csl[0] }), /page/);
  assert.throws(() => addPassage(EMPTY_BANK, { key, page: "3", quote: "  ", rec: csl[0] }), /Empty quote/);
});

test("insert text matches citebank.py for short, long and paraphrased passages", async () => {
  let bank = addPassage(EMPTY_BANK, { key, page: "12", quote: SHORT, rec: csl[0] }).text;
  bank = addPassage(bank, { key, page: "40-41", quote: LONG, rec: csl[0] }).text;
  const data = JSON.parse(bank);
  const [p1, p2] = data.sources[key].passages;
  p1.paraphrase = { text: "Parafrase contoh.", by: "claude", label: "x", quote_sha256: await sha256Hex(p1.quote), written: "2026-11-28", reviewed: false };
  const py = citebank(JSON.stringify(data), `
b = cb.load_bank(); ps = b["sources"][${JSON.stringify(key)}]["passages"]
print(json.dumps([cb.snippet(${JSON.stringify(key)}, ps[0], False, "hlm."), cb.snippet(${JSON.stringify(key)}, ps[1], False, "hlm."), cb.snippet(${JSON.stringify(key)}, ps[0], True, "hlm.")]))`);
  const expected = JSON.parse(py.out.trim().split("\n").pop());
  assert.deepEqual([insertSnippet(key, p1), insertSnippet(key, p2), insertSnippet(key, p1, { paraphrase: true })], expected);
  assert.match(expected[1], /^#quote\(block: true\)/);
});

test("approving a paraphrase writes the same bank.json as citebank.py approve; stale ones are refused", async () => {
  const added = addPassage(EMPTY_BANK, { key, page: "7", quote: SHORT, rec: csl[0] });
  const data = JSON.parse(added.text);
  const p = data.sources[key].passages[0];
  p.paraphrase = { text: "Parafrase.", by: "claude", label: "Parafrase Claude, belum ditinjau", quote_sha256: await sha256Hex(p.quote), written: "2026-11-28", reviewed: false };
  const withPara = JSON.stringify(data, null, 2) + "\n";
  const py = citebank(withPara, `cb.cmd_approve(NS(id=${JSON.stringify(added.id)}))`);
  assert.equal(await approvePassage(withPara, added.id), py.bank);
  const [item] = await bankPassages(JSON.parse(py.bank), csl);
  assert.equal(item.state, "REVIEWED");
  p.quote += " diubah";
  await assert.rejects(approvePassage(JSON.stringify(data), added.id), /STALE_PARAPHRASE/);
});

test("the library lists every reviewed source and the same cited keys as citebank.py", () => {
  const files = new Map(fs.readdirSync(path.join(ROOT, "thesis/typst/chapters")).filter((f) => f.endsWith(".typ"))
    .map((f) => [`thesis/typst/chapters/${f}`, read(`thesis/typst/chapters/${f}`)]));
  const cited = citedKeys(files);
  const py = JSON.parse(citebank(EMPTY_BANK, "print(json.dumps(cb.cited_keys()))").out);
  assert.deepEqual([...cited].sort(), [...py].sort());
  const rows = libraryRows({ csl, bank: JSON.parse(EMPTY_BANK), cited });
  assert.equal(rows.length, csl.length);
  assert.equal(rows.filter((r) => r.cited).length, py.filter((k) => csl.some((r) => r.id === k)).length);
  assert.ok(rows.every((r) => r.library === "reviewed" && r.passages === 0));
  assert.ok(matches(rows.find((r) => r.doi), rows.find((r) => r.doi).doi));
});

test("Mendeley entries that duplicate a reviewed record are folded in; the rest are listed as Mendeley only", () => {
  const dup = csl.find((r) => r.DOI);
  const bib = `@article{dupKey,\n    title = {{Whatever}},\n    year = {2020},\n    doi = {${dup.DOI.toUpperCase()}}\n}\n\n@book{NewOne2019,\n    title = {{Test fixture title not in the library}},\n    year = {2019},\n    author = {Fixture, Ann and Sample, Bo}\n}\n`;
  const m = parseMendeleyBib(bib);
  assert.deepEqual(m.map((e) => e.key), ["dupKey", "NewOne2019"]);
  const rows = libraryRows({ csl, mendeley: m });
  const extra = rows.filter((r) => r.library === "mendeley");
  assert.equal(extra.length, 1);
  assert.equal(extra[0].label, "Fixture & Sample, 2019");
  assert.equal(extra[0].title, "Test fixture title not in the library");
});

test("an entry without a quote is UNVERIFIED, cannot be approved and is not counted as a stored quote", async () => {
  const bank = {
    sources: {
      "k1": { label: "A (2020)", library: "IN_REVIEWED_LIBRARY", passages: [{
        id: "a-belumdiverifikasi-1", page: "", quote: "", status: "belum_diverifikasi", quote_checked: false,
        paraphrase: { text: "Kalimat.", by: "thesis-text", quote_sha256: await sha256Hex(""), reviewed: false },
      }] },
    },
  };
  const [item] = await bankPassages(bank, [{ id: "k1", title: "T", author: [{ family: "A" }], issued: { "date-parts": [[2020]] } }]);
  assert.equal(item.state, "UNVERIFIED");
  await assert.rejects(approvePassage(JSON.stringify(bank), "a-belumdiverifikasi-1"), /UNVERIFIED/);
  const rows = libraryRows({ csl: [{ id: "k1", title: "T", author: [{ family: "A" }], issued: { "date-parts": [[2020]] } }], bank });
  assert.equal(rows[0].passages, 0);
});

test("sentences, passage use and the unverified mark", async () => {
  const { splitSentences, usedIn, verifiedKeys } = await import("../lib/citations.js");
  const text = "Satu (Rao et al., 2017). Dua: “First part. Second part” (X, 2022, hlm. 4). Tiga.";
  assert.deepEqual(splitSentences(text).map(([a, b]) => text.slice(a, b).trim()),
    ["Satu (Rao et al., 2017).", "Dua: “First part. Second part” (X, 2022, hlm. 4).", "Tiga."]);
  const p = { quote: "First part. Second part of the quotation", paraphrase: { text: "Bagian #emph[pertama] dan bagian kedua kutipan" } };
  assert.deepEqual(usedIn(p, "Dua: “First part. Second part of the quotation” (X)."), { quote: true, paraphrase: false, sentence: false });
  assert.deepEqual(usedIn(p, "Bagian pertama dan bagian kedua kutipan (X)."), { quote: false, paraphrase: true, sentence: false });
  const s = { ...p, support: "ya", thesis_sentence: "Aplikasi ponsel terhubung dengan mikrokontroler lewat jaringan." };
  const now = "Aplikasi ponsel terhubung dengan mikrokontroler lewat jaringan (Cameron, 2023, hlm. 566).";
  assert.equal(usedIn(s, now).sentence, true);
  assert.equal(usedIn({ ...s, support: "tidak" }, now).sentence, false);
  assert.equal(usedIn(s, now.replace("ponsel", "komputer")).sentence, false);
  const bank = { sources: {
    a: { passages: [{ quote: "q", paraphrase: { reviewed: true } }] },
    b: { passages: [{ quote: "q", paraphrase: { reviewed: false } }] },
    c: { passages: [{ quote: "", status: "belum_diverifikasi", paraphrase: { reviewed: false } }] },
  } };
  assert.deepEqual([...verifiedKeys(bank)], ["a"]);
});

test("savePdfPassage adds and replaces PDF-selected quotations with locator", () => {
  const added = savePdfPassage(EMPTY_BANK, {
    key,
    page: "3",
    quote: "A PV cell converts sunlight directly into electricity.",
    rec: csl[0],
    pdf: { root: "referensi", path: "sample.pdf", page: 3 },
  });
  assert.equal(added.duplicate, false);
  const parsed = JSON.parse(added.text);
  assert.equal(parsed.sources[key].passages[0].pdf.page, 3);
  assert.equal(parsed.sources[key].passages[0].origin, "selected-in-pdf");

  const replaced = savePdfPassage(added.text, {
    key,
    page: "4",
    quote: "Updated verbatim quote from page four.",
    rec: csl[0],
    pdf: { root: "referensi", path: "sample.pdf", page: 4 },
    replaceId: added.id,
  });
  assert.equal(replaced.updated, true);
  const parsed2 = JSON.parse(replaced.text);
  assert.equal(parsed2.sources[key].passages.length, 1);
  assert.equal(parsed2.sources[key].passages[0].page, "4");
  assert.equal(parsed2.sources[key].passages[0].quote, "Updated verbatim quote from page four.");
});
