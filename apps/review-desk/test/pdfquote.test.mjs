// The source viewer finds a stored quotation in a PDF page's text items (lib/pdfquote.js).
import test from "node:test";
import assert from "node:assert/strict";
import { findQuote, hasText, refUrl } from "../lib/pdfquote.js";

const items = [
  { str: "Chapter 1 Hello Flutter. What is Flutter? Flutter is a set of tool-" },
  { str: "ing that allows us to create beautiful apps that run on iOS," },
  { str: " Android, the Web, and desktop. Flutter is free." },
];

test("an exact quote across items, hyphenation and punctuation ignored", () => {
  const spans = findQuote(items, "Flutter is a set of tooling that allows us to create beautiful apps that run on iOS, Android, the Web, and desktop.");
  assert.deepEqual(spans.map((s) => s.item), [0, 1, 2]);
  assert.equal(items[0].str.slice(spans[0].from), "Flutter is a set of tool-");
  assert.equal(items[2].str.slice(spans[2].from, spans[2].to), "Android, the Web, and desktop");
});

test("ligatures and OCR noise in the middle still find the sentence ends", () => {
  const page = [{ str: "In the previous chapter, the buck converter was introduced as a means of reducing the de voltage, using only nondissipative switches, inductors, and capacitors. The switch" }];
  const spans = findQuote(page, "In the previous chapter, the buck converter was introduced as a means of reducing the dc voltage, using only nondissipative switches, inductors, and capacitors.");
  assert.equal(spans.length, 1);
  assert.equal(page[0].str.slice(spans[0].from, spans[0].to), "In the previous chapter, the buck converter was introduced as a means of reducing the de voltage, using only nondissipative switches, inductors, and capacitors");
  assert.deepEqual(findQuote([{ str: "ﬁnancial" }], "financial"), [{ item: 0, from: 0, to: 8 }]);
});

test("a missing quote, a scanned page and the local URL", () => {
  assert.deepEqual(findQuote(items, "Robots sort waste on campus with a camera and a gripper arm."), []);
  assert.equal(hasText([]), false);
  assert.equal(hasText(items), true);
  assert.equal(refUrl({ root: "referensi", path: "BAB II/Payne (2019) - Flutter #1.pdf", page: 25 }), "/refs/referensi/BAB%20II/Payne%20(2019)%20-%20Flutter%20%231.pdf");
  assert.equal(refUrl(null), null);
});
