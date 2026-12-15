# ELIOS Review Desk

A Word-like screen for reading, marking and editing the Typst thesis. The thesis stays as code in this repository. The Review Desk is a static web page that reads the sources straight from GitHub with your own token. It contains no thesis text, so serving the page publishes nothing.

Boris chose this setup on 2026-11-27 (U16 in `thesis/decisions/DECISIONS.md`).

## What it does

| View | What you see | Where it comes from |
|---|---|---|
| **Read** | The whole thesis as continuous pages in Times New Roman, with BAB I / A. / 1. numbering, chapter-scoped figure and table numbers, citations as (Author, Year) and a chapter outline | `lib/typst-html.js` renders the Typst sources in the browser. Every paragraph knows its file and line range |
| **Pages** | The real compiled PDF, page by page, with the `make verify` result | The *Review build* workflow (`.github/workflows/review-build.yml`) compiles every push to `thesis/calibration` and `review/**` and stores the PDF on the `review-build` branch |
| **Citations** | Each stored quotation (*kutipan langsung*) with its page (`hlm.`), Claude's paraphrase with its label (*belum ditinjau* / *ditinjau Boris*), and the reference library: the 71 reviewed sources, which ones the thesis cites, and the Mendeley-only sources once `MENDELEY_LIBRARY.bib` (PR #8) is on the branch | `thesis/references/citation_bank/bank.json`, `REFERENCES_REVIEWED.csl.json`, `MENDELEY_LIBRARY.bib` |

**Marking.** Select text (or hover a paragraph and click *Mark*), choose a kind (typo, punctuation/numbering, UNJ guideline, unclear, rewrite, citation, note) and write a comment. The mark becomes a GitHub issue labelled `review-mark`, `mark:<kind>`, `bab-N` and, if you leave the box ticked, `agent-ready`. **Accept** on a mark (for example one of Claude's suggestions) asks Claude to write the fix: it adds `agent-ready`, and anything you type in the box is posted on the issue as your instruction. Claude then rewrites the text and merges the pull request itself once `make verify` passes (U24); a scheduled task picks up accepted marks, so you can keep reviewing. The marked words are highlighted (the whole paragraph only when the mark covers it), and clicking a highlight lists that paragraph's marks; citation marks are not highlighted, they show only the paragraph's small badge. In the Read view a small ○ after a citation means its source has no reviewed quote yet (*belum diverifikasi*); and the outline shows how many marks each section has. The page checks GitHub every 25 seconds while the tab is visible (and when you return to it). A change to marks (new, closed, dismissed, answered) redraws the list and highlights only when the list is showing, so a mark you are typing is never lost.

**Live updates.** When the branch you are viewing gets a new commit, the text, marks and header commit refresh by themselves and the reading position is kept; on the Pages tab a newer build replaces the PDF. If the editor is open, the new version waits until you close it. The *↻ Refresh* button does the same check at once. The page remembers where you were (paragraph, selected mark, the marks list's scroll position, open Accept/Dismiss boxes, view) in this browser, so a refresh or a full reload puts you back in the same place. A small green *Updated hh:mm* appears in the header after each refresh. The checks use ETags, so GitHub answers "not modified" without using the rate limit.

**Order.** The marks list follows the thesis (chapter, then paragraph, then place in the paragraph), not the mark number, also when filtered by kind or chapter. A new mark appears where its text is.

**Thesis checks.** `/check-docs` (or `make check`) scans the thesis and adds its findings as marks labelled `source:check`, with the rule id shown on the mark. **Dismiss** closes a mark as won't fix (`wont-fix`, *not planned*) with an optional reason, and later scans will not raise it again. Question marks (kind *Question for Boris*) show the question and **Ya** / **Tidak** buttons in the Accept box; for anything longer, type your explanation and Claude writes the polished version as a PR. See [`scripts/checks/README.md`](../../scripts/checks/README.md).

**Citations.** Search by author, title, words of a quote or page. Click a library entry, or *Show in thesis*, to list every sentence that cites it on the branch you are viewing; clicking a sentence opens the Read view there. *Kutipan langsung dipakai* and *Parafrase dipakai* appear when the stored wording is found in a citing sentence; *Dasar kalimat skripsi* appears when the sentence recorded for that quote (`thesis_sentence` in the bank) is still in the text, and disappears once the sentence changes. *Copy quotation with citation* and *Copy paraphrase with citation* copy the same Typst text as `citebank.py insert` (`“…” #cite(<id>, supplement: [hlm. 12])`, or a block quotation at 40 words or more); *Copy #cite* copies a bare citation. *Add quote* stores words you paste from the PDF with their page, and *Mark reviewed* approves a paraphrase you have read against the source. Both change `bank.json` the same way the `citebank.py add` and `approve` commands do, and are saved like an edit: a pull request from the main branch, or a commit on the `review/…` branch you are viewing. Nothing on this page writes a quotation or paraphrase for you. Paraphrases come only from Claude (`/cite-bank`), written from the stored quotation. A *✓ verified* chip means the quotation was matched against the source PDF and its paraphrase is reviewed.

**Source PDFs (U43).** A red PDF icon sits next to every stored quotation that has a PDF page (`pdf` in `bank.json`), and after each citation in the Read view whose source has one. Clicking it opens a pop-up with the source PDF at that page and the quoted sentence highlighted in yellow; ‹ › move between pages and *Buka di tab baru* opens the whole PDF. On a scanned book without a text layer (Sugiyono 2015, Gall et al. 2003, Erickson 2001) the pop-up opens the right page but cannot highlight, and says so. The PDFs are copyrighted and private, so they are never committed or uploaded: `make review` now starts `scripts/review_server.py`, which serves the page as before plus `/refs/referensi/…` from `~/SKRIPSI/REFERENSI SKRIPSI` and `/refs/books/…` from the repository's git-ignored `books/` folder, on 127.0.0.1 only and only `.pdf` files inside those two folders. Set `ELIOS_REFERENSI` or `ELIOS_BOOKS` if the folders move. On any other host the PDF button uses the Supabase bucket below, or says the PDF is unavailable. In the Citations view each library row also has a *PDF sumber* button that opens all of that source's quotations with a PDF page. The local server sends `Cache-Control: no-store`, so a reload after `git pull` always gets the new page (no hard refresh needed).

**Source PDFs from Supabase (U44).** The books and articles can live in a **private** Supabase Storage bucket, so the pop-up works on any computer and on a hosted copy. The page asks Supabase for a link that expires after 10 minutes, and only after you sign in; nobody without your login can read the bucket. It tries Supabase first and the local folders second. One-time setup:

1. Create a Supabase project. In *Authentication → Sign In / Providers*, turn **off** *Allow new users to sign up*, then in *Authentication → Users* add one user (your e-mail and a password). That user is the only account that can read the PDFs.
2. In *SQL Editor*, run:
   ```sql
   create policy "review desk reads thesis references"
   on storage.objects for select to authenticated
   using (bucket_id = 'thesis-references');
   ```
   Add no insert, update or delete policy: uploads use the service-role key from your own computer only.
3. On your Mac, add to `<repo>/.env` (git-ignored; never commit it or paste it into a chat):
   ```
   SUPABASE_URL=https://<project>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=<service_role / secret key from Project Settings → API Keys>
   ```
   Then run `python3 scripts/refs_to_supabase.py --dry-run` to see what will go up, and `python3 scripts/refs_to_supabase.py` to create the private bucket `thesis-references` and upload every PDF that a quotation in `bank.json` points to (it reads the same folders as `make review`; re-run it after adding sources). Objects are named by a SHA-256 of their folder path, because Storage rejects the spaces and brackets in the file names. The script refuses to upload into a bucket that is public.
4. In the Review Desk, open ⚙ Settings → *Source PDFs (Supabase)*, fill in the project URL, the **anon / publishable** key (not the service-role key), your e-mail and password, and click *Sign in to Supabase*. The browser keeps the URL, the anon key and the session, never the password; *Sign out* removes the session.

**Editing.** Click *Edit* on a selection, a paragraph or a mark. The chapter's Typst source opens on the left with a live preview on the right. *Propose change* creates a `review/<chapter>-<time>` branch from the current commit, commits the file and opens a pull request into `thesis/calibration`. Nothing is ever written to `thesis/calibration` directly. While you view a `review/…` branch, *Save to branch* adds commits to that same pull request.

Chapters with a `frozen_sha256` in `structure.lock.json` are frozen (U12). Since U24 none is, so the editor shows no freeze warning; if a freeze is added back, their pull requests fail `make verify` until it is lifted.

**Applied marks.** When Claude has applied an accepted mark and its pull request is merged, it adds the label `claude-applied` and a comment linking the pull request (the `/fix-accepted-marks` flow does this, so it also covers the inbox pickup). The Review Desk shows such a mark with a green *✓ Selesai diproses* chip, a green highlight on the marked words, and a filter *Selesai diproses (applied)* in the state menu. In that filter, *Resolve all applied* closes all of them after one confirmation; *Mark resolved* still closes them one by one. Claude never closes the issue itself.

**Instant pickup.** Accept, Dismiss, *Mark resolved* and a new agent-ready mark each also post one comment on a draft pull request titled *Review Desk inbox (do not merge)* (label `review-inbox`; the page creates it on first use). Claude's session watches that pull request, so a click wakes Claude within seconds instead of waiting for the hourly scheduled task, which stays as the fallback. The comment is best effort: if it fails the click still works. Never merge the inbox pull request. It only works while a Claude session is watching it; otherwise the hourly task picks the mark up.

## Getting started

1. Create a fine-grained token at <https://github.com/settings/personal-access-tokens/new>. Under repository access, choose only `elios-paper`. Set **Contents**, **Issues** and **Pull requests** to *Read and write*.
2. Run `make review` and open <http://localhost:8765>. Any static host also works (see below).
3. Paste the token when the page asks for it. It is kept in that browser's local storage only, so you paste it once per browser, not every time. *Forget token* in ⚙︎ removes it.

After the first time, `make review` is the only step: it first runs `scripts/review_sync.sh` (a fast-forward `git pull` on `thesis/calibration`; with local changes or another branch it prints why it skipped and carries on), then it starts the server and opens the page (on macOS). Marks that someone else adds, for example Claude, appear within a minute, or as soon as you switch back to the tab.

The Pages view appears after the *Review build* workflow has run once. It starts on the next push, or you can run it by hand from the Actions tab.

### Hosting it so it opens anywhere

The folder is plain HTML, CSS and JavaScript with no build step and no thesis content. It can be served from any static host, for example GitHub Pages from a separate public repository that holds only this folder. The token and all thesis data stay between your browser and GitHub. The only outside file it loads is pdf.js from jsDelivr, for the Pages view and the source viewer. The reference PDFs are never part of a static host: they come only from `scripts/review_server.py` on your own computer.

## For agents: picking up marks

Find work with `gh issue list --label review-mark --label agent-ready --state open`. Each issue body ends with a machine-readable comment:

```
<!-- review-mark {"v":1,"file":"thesis/typst/chapters/bab-2.typ","startLine":12,"endLine":14,"kind":"typo","quote":"…","section":"BAB II › A. …","ref":"thesis/calibration","commit":"<sha>"} -->
```

- Lines refer to `commit`. If the file has changed since then, find the paragraph by `quote`.
- Follow `CLAUDE.md`. Work on a branch, open a PR that says `Refs #<issue>`, and leave closing the issue to Boris.
- An accepted (`agent-ready`) mark approves that one change: edit only the marked text (U22). No chapter is frozen (U24). Merge an accepted-mark PR yourself once CI and `make verify` pass (U24).
- Issues without `agent-ready` are Boris's own notes. Leave them alone.
- **Accept** in the marks list adds `agent-ready` and may post Boris's answer or instruction as an issue comment. Read the comments: they outrank the mark's own suggestion.
- Notes written by Claude are in Indonesian (U25). Marks from the thesis checks carry `check`, `fingerprint` and, for questions, `question` (with what *Ya* and *Tidak* do) in the JSON. Use `/fix-accepted-marks`, which reads them through `scripts/checks/thesis_check.py plan`.
- A `wont-fix` label means Boris dismissed the mark. Leave it alone.

## Files

| Path | Purpose |
|---|---|
| `index.html`, `style.css`, `app.js` | The page and its interface |
| `lib/typst-html.js` | Typst → HTML reading-view renderer with source line mapping |
| `lib/marks.js` | Mark ⇄ issue format, labels, locating a mark after lines move, `sortMarks` (thesis order) |
| `lib/citations.js` | Citations view logic: bank states, insert text, add and approve, library rows. It mirrors `citation_bank/citebank.py` |
| `lib/github.js` | Minimal GitHub REST client (contents, issues, branches, pull requests) |
| `test/review-desk.test.mjs` | `node --test apps/review-desk/test/*.test.mjs`. It renders the real thesis sources and checks citations, images, numbering and the issue round-trip |
| `test/citations.test.mjs` | Runs `citebank.py` next to `lib/citations.js` and checks they give the same insert text, the same `bank.json` after add and approve, and the same cited sources |

## Limits

- The Read view approximates the layout. Page breaks, page numbers, DAFTAR ISI page numbers and the exact bibliography formatting come only from the compiled PDF (Pages view).
- The editor is a plain text area with live preview, not rich-text WYSIWYG. Edits are made in the Typst source, so `#emph[...]` and `#cite(<id>)` stay visible.
- One person at a time. If the file changed on GitHub after you opened it, saving is refused, and you reload and re-apply.
