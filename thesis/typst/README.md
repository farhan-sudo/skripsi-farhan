# Typst thesis pipeline

Working typeset version of the ELIOS skripsi. The canonical manuscript is still the researcher's DOCX (M01, with 95 Mendeley citation fields); nothing here replaces or edits it.

## BAB I–IV from M01

`convert_m01.py` generates `chapters/bab-1.typ` … `bab-4.typ` and `figures/m01/` from M01. It opens the DOCX as a read-only ZIP and checks its SHA-256 against `thesis/source/SHA256SUMS.json` before and after. Running it twice gives byte-identical output, and `M01_CONVERSION.json` records what it found.

- Each Mendeley control becomes a citation by its CSL id. Where the researcher overrode the control text (17 of 95), that exact text is kept and the source is registered with `#cite(<id>, form: none)`.
- Word list labels are computed from M01's numbering definitions and kept literally; captions become numbered figures, and the converter checks that every M01 caption number matches Typst's chapter numbering.
- DAFTAR PUSTAKA lists only sources cited in the text (G01, U46), so `uncited_bibliography` in `structure.lock.json` is empty. Verawati (2022) was kept there while BAB III cited it as plain text; U43 removed that citation. Diraya (2021) went with the Likert analysis (U19).
- BAB I–III were frozen (U12) and copyedited (U14); they now differ from M01 by those copyedits and later edits. The freeze was lifted at the researcher's request (U24), so every `frozen_sha256` is `null` and chapters can be edited in a normal PR.
- BAB IV's M01 draft text was removed at the researcher's request (U13); BAB IV and BAB V hold headed placeholders (`#placeholder()`). `convert_m01.py` only overwrites a chapter file that still starts with its generated header, so `make m01` cannot bring removed or edited text back.

## Why Typst rather than LaTeX

- **Verification loop.** A full compile takes well under a second and reports errors with file and line, so `make verify` can run on every change and in every agent thread. A LaTeX build needs a TeX distribution of several GB and a multi-pass `latexmk`/`biber` run with noisy logs.
- **Live preview.** `typst watch` or the Tinymist editor extension re-renders on each keystroke, the same experience as Overleaf, offline.
- **Structure is queryable.** The compiler can report every heading and citation in the compiled document, which is how the chapter lock is checked instead of grepping source text.
- **UNJ format fits.** Every rule in `THESIS_FORMAT_SPEC.json` and the FC01–FC08 working decisions is expressible in `template.typ` (A4, 4/3/3/3 cm margins, TNR 12 pt at 1.5 lines, BAB I / A. / 1. / a) / (1) headings, chapter-scoped table/figure/equation numbers, no vertical table rules, roman then arabic pagination).
- **Trade-off.** Supervisors who want Word tracked changes cannot get them from Typst or LaTeX. Use the PDF for review and keep DOCX snapshots for comment rounds until the department accepts PDF.

## Commands

| Command | What it does |
|---|---|
| `make setup` | Creates `.venv` and installs the pinned compiler (`requirements-thesis.txt`) |
| `make bib` | Converts `thesis/references/REFERENCES_REVIEWED.csl.json` to `build/references.bib` (needs `pandoc`) |
| `make pdf` | Builds `build/thesis.pdf` |
| `make preview` | Live preview with the Typst CLI (`brew install typst`) |
| `make m01` | Regenerates BAB I–IV from the protected M01 DOCX (read-only, hash-checked) |
| `make verify` | Self-test of the checker, then the full check below (`thesis/typst/verify.py`) |
| `make sample` | Builds `build/sample-page.pdf`, a DUMMY one-page sample (`tests/sample-page.typ`) with one verified citation, and checks it is exactly one page |

For preview in VS Code, install the recommended **Tinymist** extension, run `make bib` once, open `thesis/typst/main.typ` and choose *Typst Preview*.

## What `make verify` checks

1. The bibliography converts from the reviewed CSL JSON with no duplicate or lost ids. Names Mendeley stored whole (organisations such as "Electro-Craft Corporation") are kept whole.
2. Every section file named in `structure.lock.json` exists, and any chapter with a `frozen_sha256` is byte-identical to its frozen hash.
3. Every citation (`@key`, `#cite(<key>)`) exists in the bibliography; `@label` references to labels defined in the source are not counted as citations.
4. `main.typ` compiles to `build/thesis.pdf` with zero errors and zero warnings. The only tolerated warning is a missing Times New Roman when a metric-compatible substitute (Liberation Serif, TeX Gyre Termes) rendered instead; it is printed as a NOTE.
5. The compiled top-level headings match the lock exactly, in order: front matter, `BAB I`–`BAB V` with their titles, then back matter.

The self-test compiles a fixture with one real citation and a table cross-reference, and confirms that a fixture citing a key absent from the bibliography fails.

## Rules for writing here

- Section order and titles live only in `structure.lock.json`; `main.typ` reads them. Changing a chapter title or adding a section is an architecture change: edit the lock in its own reviewed PR.
- Cite with the CSL id, for example `@bd748480-2dde-36d2-baa5-31068703867f`. Never add a key that is not in the reviewed library.
- When a chapter is verified, record `sha256sum` of its file as `frozen_sha256`. Any later edit then fails verification until the hash is deliberately updated.
- Chapter titles follow the 2026 UNJ guide (G02 Bagian 4.C.1, U18): PENDAHULUAN, KAJIAN TEORI, METODE PENELITIAN, HASIL PENELITIAN DAN ANALISIS DATA, PENUTUP.
