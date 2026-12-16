// Unit tests for apps/review-desk/lib/typst-highlight.js
import test from "node:test";
import assert from "node:assert/strict";
import { highlightTypst } from "../lib/typst-highlight.js";

test("highlightTypst highlights Typst keywords, functions, strings, numbers, comments, headings, labels and math", () => {
  const src = [
    "// Header comment",
    '#set par(justify: false, first-line-indent: 0cm)',
    '#text(size: 14pt, weight: "bold")[JUDUL]',
    "= PENDAHULUAN",
    "Nilai $P = V times I$ merujuk @tab-1 #cite(<alezzi2022>).",
  ].join("\n");
  const html = highlightTypst(src);

  assert.match(html, /class="ln-no"[^>]*>1</);
  assert.match(html, /class="ln-no"[^>]*>5</);
  assert.match(html, /class="tok-com">\/\/ Header comment</);
  assert.match(html, /class="tok-kw">#set</);
  assert.match(html, /class="tok-kw">false</);
  assert.match(html, /class="tok-num">0cm</);
  assert.match(html, /class="tok-fn">#text</);
  assert.match(html, /class="tok-num">14pt</);
  assert.match(html, /class="tok-str">&quot;bold&quot;</);
  assert.match(html, /class="tok-head">= PENDAHULUAN</);
  assert.match(html, /class="tok-math">\$P = V times I\$</);
  assert.match(html, /class="tok-lbl">@tab-1</);
  assert.match(html, /class="tok-fn">#cite</);
  assert.match(html, /class="tok-lbl">&lt;alezzi2022&gt;</);
});

test("highlightTypst does not highlight prose words before space-parenthesis like 'fotovoltaik (PV)'", () => {
  const html = highlightTypst("Sel fotovoltaik (PV) memakai text(size: 10pt)[ok].");
  assert.doesNotMatch(html, /class="tok-fn">fotovoltaik</);
  assert.match(html, /class="tok-fn">text</);
});

test("highlightTypst handles multi-line block comments and preserves blank line height", () => {
  const html = highlightTypst("/* start\nend */\n\n#v(1fr)");
  assert.equal((html.match(/class="hl-ln"/g) || []).length, 4);
  assert.match(html, /class="tok-com">\/\* start</);
  assert.match(html, /class="tok-com">end \*\//);
  assert.match(html, /class="tok-num">1fr</);
});
