# Citation bank

A store of original passages from the sources, each with its page, and a Claude paraphrase of each that is clearly labelled. It works like a small Mendeley notebook next to the thesis. The commands are in [`citebank.py`](citebank.py) and the agent rules in [`.claude/skills/cite-bank`](../../../.claude/skills/cite-bank/SKILL.md).

| Field | Meaning |
|---|---|
| `sources.<id>` | An id from [`REFERENCES_REVIEWED.csl.json`](../REFERENCES_REVIEWED.csl.json), the same id `#cite(<id>)` uses. A Mendeley-only source is stored with `library: NOT_IN_REVIEWED_LIBRARY` and cannot be inserted until Boris approves adding it to the library. |
| `passages[].quote`, `page` | The exact words from the source and their page: pasted by Boris, or read by Claude in the PDF the researcher supplied (U43). |
| `passages[].origin`, `quote_checked` | `pasted-from-source` is checked when added. `mendeley-note` waits until Boris confirms it is the source's own words. `read-from-pdf-by-claude`, `read-from-page-image-by-claude` (scanned books) and `ocr-checked-by-claude` are passages Claude read in the researcher's PDF (U43). |
| `passages[].lang`, `translation` | Language of a quote that is neither Indonesian nor English (ISO code, e.g. `ru`), and a labelled Indonesian translation with the `quote_sha256` it was made from (U45). The quote stays in the original language so it can be checked against the PDF. A self-made translation is cited as a paraphrase, without quotation marks, with author, year and page (APA 7, 8.31), so the Review Desk offers no *Copy quotation* for it. |
| `passages[].pdf` | Where the passage is: `root` (`referensi` = the researcher's `REFERENSI SKRIPSI` folder, `books` = the repository's git-ignored `books/` folder), `path` inside it, and the PDF page (not the printed page). The Review Desk's PDF button opens it there (U43). The PDF itself is never committed. |
| `passages[].paraphrase` | Claude's paraphrase, written from the stored quote only. `quote_sha256` ties it to that exact quote, so editing the quote makes the paraphrase stale and `check` fails. `reviewed` turns true when Boris approves it, or when Claude reviews it because Boris asked (`approve --by-claude`, U26); `reviewed_by` and the label say which. |

Entries marked `status: belum_diverifikasi` (added 2026-11-28 for BAB II section 3) have an empty quote and no page: Claude could not read the source, so the entry only records the sentence used in the thesis. The Citations tab shows them as *belum diverifikasi*; they cannot be paraphrased, approved or inserted until Boris adds the source's own words with a page.

The bank started empty. `citebank.py status` lists the 67 sources the thesis cites and shows that none of them has stored original text yet: the cloud threads have no access to the PDFs, so nothing was filled in for him.

## Everyday use

```bash
B=thesis/references/citation_bank/citebank.py
python3 $B add <id> --page 12 --quote "kalimat persis dari PDF"   # or ask Claude: /cite-bank
python3 $B todo                                                  # Claude writes the paraphrases
python3 $B insert <passage-id>                                   # “kutipan” #cite(<id>)
python3 $B insert <passage-id> --paraphrase                      # parafrase #cite(<id>).
python3 $B approve <passage-id>                                  # after you have read the paraphrase
python3 $B check
```

Every passage keeps its page (`hlm.`, `page_prefix` in `bank.json`) so it can be checked against the source, but the thesis text never shows it: in-text citations are surname and year only (G01 p. 60, U46; see [`CITATION_STYLE_SPEC.md`](../CITATION_STYLE_SPEC.md)).

In the Review Desk (`make review`), the **Citations** tab shows the same bank: every quotation with its page, each paraphrase with its label, copy buttons for the insert text, *Add quote* and *Mark reviewed*. See [`apps/review-desk/README.md`](../../../apps/review-desk/README.md).

## Mendeley

`scripts/integrations/mendeley_sync.py annotations` exports your Mendeley notes and highlights to `build/mendeley_annotations.json` (git-ignored), and `citebank.py import-mendeley` matches them to the library by DOI or title. Mendeley's API returns the words of notes but only the position of highlights, so highlighted passages are listed as text unavailable rather than guessed. The library list itself comes from `MENDELEY_LIBRARY.bib`, which PR #8 adds.
