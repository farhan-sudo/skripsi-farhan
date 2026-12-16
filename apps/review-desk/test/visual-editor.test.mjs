// Unit tests for apps/review-desk/lib/visual-editor.js
import test from "node:test";
import assert from "node:assert/strict";
import {
  sliceLines, spliceFileLines, insertAfterLine, classifyBlock,
  extractHeadingParts, typstInlineToVisualHtml, visualNodesToTypst,
} from "../lib/visual-editor.js";

const txt = (v) => ({ nodeType: 3, nodeValue: v });
const el = (tagName, childNodes = [], { className = "", dataset = {} } = {}) => ({
  nodeType: 1, tagName, childNodes, className, dataset,
  getAttribute: (k) => (k === "data-cite" ? dataset.cite : null),
});

test("sliceLines, spliceFileLines and insertAfterLine perform surgical line edits", () => {
  const file = "#import \"../template.typ\": placeholder\n\n= BAB I\n\n== Latar Belakang\n\n#placeholder()\n\n== Tujuan\n";
  assert.equal(sliceLines(file, 7, 7), "#placeholder()");

  const replaced = spliceFileLines(file, 7, 7, "Paragraf pertama.\n\nParagraf kedua.");
  assert.match(replaced, /== Latar Belakang\n\nParagraf pertama\.\n\nParagraf kedua\.\n\n== Tujuan/);

  const inserted = insertAfterLine(replaced, 9, "== Subbab Baru\n\nIsi baru.");
  assert.match(inserted, /Paragraf kedua\.\n\n== Subbab Baru\n\nIsi baru\.\n\n== Tujuan/);
});

test("classifyBlock separates safe inline blocks from complex Typst macros", () => {
  assert.equal(classifyBlock({ kind: "p" }, "#placeholder()"), "placeholder");
  assert.equal(classifyBlock({ kind: "h" }, "== Latar Belakang"), "heading");
  assert.equal(classifyBlock({ kind: "p" }, "Teks biasa dengan #emph[italic] dan #cite(<k>)."), "paragraph");
  assert.equal(classifyBlock({ kind: "p" }, '$ P = V times I $'), "complex");
  assert.equal(classifyBlock({ kind: "p" }, "#sumber[#cite(<k>)]"), "complex");
  assert.equal(classifyBlock({ kind: "p" }, "Lihat @tab-1 di bawah."), "complex");
  assert.equal(classifyBlock({ kind: "figure" }, '#figure(image("a.png"))'), "complex");
  assert.deepEqual(extractHeadingParts("=== Efek Fotovoltaik"), { level: 3, hashes: "===", text: "Efek Fotovoltaik" });
});

test("typstInlineToVisualHtml converts bold, italic, escapes and citation chips", () => {
  const bib = new Map([["alezzi2022", { id: "alezzi2022", author: [{ family: "Al-Ezzi" }, { family: "Ansari" }], issued: { "date-parts": [[2022]] } }]]);
  const html = typstInlineToVisualHtml("Sel *surya* memakai #emph[silicon] 100\\% #cite(<alezzi2022>).", bib);
  assert.match(html, /<strong>surya<\/strong>/);
  assert.match(html, /<em>silicon<\/em>/);
  assert.match(html, /100%/);
  assert.match(html, /class="v-cite" data-cite="alezzi2022" contenteditable="false"\>\(Al-Ezzi &amp; Ansari, 2022\)/);
});

test("visualNodesToTypst serializes formatting, citations, and Enter-split paragraphs cleanly", () => {
  const root = el("DIV", [
    txt("Paragraf "),
    el("STRONG", [txt("tebal")]),
    txt(" dan "),
    el("EM", [txt("miring")]),
    txt(" "),
    el("SPAN", [txt("(Al-Ezzi, 2022)"), el("BUTTON", [txt("×")], { className: "v-cite-x" })], { className: "v-cite", dataset: { cite: "alezzi2022" } }),
    txt("."),
    el("DIV", [txt("Paragraf kedua dengan harga $10 & #tag.")]),
  ]);
  const out = visualNodesToTypst(root);
  assert.equal(out, "Paragraf *tebal* dan #emph[miring] #cite(<alezzi2022>).\n\nParagraf kedua dengan harga \\$10 & \\#tag.");
});
