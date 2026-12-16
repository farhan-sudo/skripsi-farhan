// Unit tests for visual editor helpers and bilingual i18n dictionary.
import test from "node:test";
import assert from "node:assert/strict";
import { wrapSelection, prefixLines, buildTableTypst, buildFigureTypst, buildEquationTypst, insertAtCursor } from "../lib/editor-tools.js";
import { t, kindText, STRINGS } from "../lib/i18n.js";

test("wrapSelection wraps selected text or inserts fallback", () => {
  const r1 = wrapSelection("Halo dunia ini", 5, 10, "*", "*");
  assert.equal(r1.text, "Halo *dunia* ini");
  assert.equal(r1.text.slice(r1.selStart, r1.selEnd), "dunia");

  const r2 = wrapSelection("Halo ", 5, 5, "#emph[", "]", "miring");
  assert.equal(r2.text, "Halo #emph[miring]");
});

test("prefixLines prefixes current line or multi-line selection", () => {
  const r1 = prefixLines("Paragraf satu\nJudul baru\nParagraf dua", 16, 16, "== ");
  assert.equal(r1.text, "Paragraf satu\n== Judul baru\nParagraf dua");

  const r2 = prefixLines("satu\ndua", 0, 8, "- ");
  assert.equal(r2.text, "- satu\n- dua");
});

test("buildTableTypst produces valid Typst table with header and caption", () => {
  const typ = buildTableTypst({
    rows: [["No", "Parameter", "Nilai"], ["1", "Suhu [C]", "35"]],
    caption: "Hasil Uji",
    hasHeader: true,
    label: "tab-uji",
  });
  assert.match(typ, /#figure\(/);
  assert.match(typ, /columns: 3,/);
  assert.match(typ, /table\.header\(\[No\], \[Parameter\], \[Nilai\]\),/);
  assert.match(typ, /\[1\], \[Suhu \\\[C\\\]\], \[35\],/);
  assert.match(typ, /caption: \[Hasil Uji\],/);
  assert.match(typ, /<tab-uji>/);
});

test("buildFigureTypst and buildEquationTypst generate clean Typst", () => {
  const fig = buildFigureTypst({ relPath: "../figures/uploads/a.png", caption: "Grafik", width: "80%", source: "Dokumentasi" });
  assert.match(fig, /#figure\(image\("\.\.\/figures\/uploads\/a\.png", width: 80%\), caption: \[Grafik\]\)/);
  assert.match(fig, /#sumber\[Dokumentasi\]/);

  assert.equal(buildEquationTypst({ expr: "P = V times I", display: true }), "\n$ P = V times I $\n");
  assert.equal(buildEquationTypst({ expr: "x^2", display: false }), "$x^2$");
  assert.equal(insertAtCursor("ab", 1, 1, "#cite(<k>)").text, "a#cite(<k>)b");
});

test("i18n covers matching keys for Indonesian and English", () => {
  assert.deepEqual(Object.keys(STRINGS.id).sort(), Object.keys(STRINGS.en).sort());
  assert.equal(t("id", "downloadPdf"), "Unduh PDF");
  assert.equal(t("en", "downloadPdf"), "Download PDF");
  assert.equal(kindText("id", "rewrite"), "Perlu ditulis ulang");
  assert.equal(kindText("en", "rewrite"), "Needs rewriting");
});
