# Thesis checks

Scans the Typst thesis (BAB I–IV) for format, citation, table and consistency issues and writes each new finding as a Review Desk mark. Boris asked for this on 2026-11-28 (U23 in `thesis/decisions/DECISIONS.md`).

```bash
make check                                                    # report new findings; changes nothing
python3 scripts/checks/thesis_check.py scan --group tables    # one group
python3 scripts/checks/thesis_check.py scan --create-marks    # also open a mark per new finding (GITHUB_TOKEN)
python3 scripts/checks/thesis_check.py rules                  # every rule and its basis
make check-test                                               # unit tests
```

In Claude Code the same is `/check-docs`, or one group with `/check-format`, `/check-citations`, `/check-tables` or `/check-consistency`. `/fix-accepted-marks` turns accepted marks into a pull request, and `/cite-bank` manages the [citation bank](../../thesis/references/citation_bank/README.md).

## Language and order (U25)

All notes (message, question, suggested fix, rule line) are written in Indonesian. The Review Desk buttons stay English. The Review Desk lists marks in thesis order: file order from the lock, then paragraph, then place in the paragraph; a mark whose text moved is placed by its quote. A new mark therefore appears where its text is, whatever its number, and filtering by kind keeps that order.

## Cross-reading after an edit

K06–K08 run in every scan and catch mechanical conflicts. For contradictions that need reading (an opinion, a definition, the research question against a later section), `/check-consistency` has Claude read the changed text against the rest and file K09 marks with `propose`. A K09 mark is only accepted by the script if its quote and its evidence quotes exist in the thesis, and its fix may only use words already in the thesis or decided by Boris. Run it after every PR that changes thesis text.

## The loop, and why it never asks twice

1. A scan finds issues and opens one mark per **new** finding (at most 40 per run). Findings never get `agent-ready` on their own.
2. In the Review Desk, Boris chooses per mark:
   - **Accept**: Claude may fix it. For a question, his answer goes in the Accept box.
   - **Dismiss**: won't fix. The mark is closed as *not planned* and labelled `wont-fix`.
   - **Mark resolved**: he fixed it himself.
3. `/fix-accepted-marks` applies the accepted ones in a PR that says `Refs #n`.
4. The next scan first copies every mark's status into [`thesis/reports/checks/FINDINGS_LEDGER.json`](../../thesis/reports/checks/FINDINGS_LEDGER.json), then reports only findings that are not in the ledger.

Each finding has a **fingerprint**: the rule id, the chapter and the quoted sentence after normalising case, spacing, Typst escapes, citations and punctuation. A finding is skipped when the ledger holds the same fingerprint, or a quote under the same rule and chapter that is at least 90% similar, whatever its status (open, accepted, dismissed or resolved). So:

- Accepting, dismissing or resolving a mark ends it. Rescanning does not raise it again.
- Small edits to the sentence (a comma, a typo fix elsewhere in it) do not bring it back.
- It comes back only when the sentence changed materially **and** the rule still applies to the new text. That is a new problem, not a repeat.

GitHub issues are the source of truth for status; the ledger is the committed record of it, kept current by `sync` (which every scan runs first when it can read the issues).

## Answering a question mark

Some findings are questions, because the answer is a fact only Boris knows or a choice no guideline settles. They have kind `question` or a **Question:** line.

| Your answer in the Accept box | What happens |
|---|---|
| **Ya** or **Tidak** (the buttons fill it in) | Applied directly. Each yes/no question stores in advance exactly what "Ya" and "Tidak" do, for example "replace 3.5 with 3,5" or "keep the text". |
| Your explanation, in a sentence or more | Claude rewrites the marked text so it says what you said, in polished academic Indonesian, and opens a PR for you to review. Only facts from your answer and the existing text are used. A source or number you did not give becomes `[CITATION NEEDED]` or a follow-up question. |
| Anything unclear (empty, "?", "mungkin") | Claude asks one short follow-up on the mark and labels it `needs-answer`. Answer with Accept again. |

Words that count as yes: ya, iya, yes, benar, betul, setuju, ok, oke, boleh. As no: tidak, no, bukan, salah, jangan, belum, nggak. "Ya, tapi …" counts as an explanation.

## Rules

| Id | Group | Checks | Basis |
|---|---|---|---|
| F01 | format | Foreign terms in italics | EYD V |
| F02 | format | No space before `, . ; :`, a space after them and before `(` | EYD V |
| F03 | format | Repeated words | Copyediting |
| F04 | format | `82%`, not `82 %` | EYD V |
| F05 | format | Decimal comma (`3,5`); asked, since `1.2` may be a version | EYD V |
| F06 | format | `Gambar 1.1` typed by hand instead of a label reference | FORMAT_RESOLUTION_POLICY FC06 |
| C01 | citations | Plain-text citations such as `(Verawati et al., 2022)`. A unique match in the reviewed library gets the exact `#cite()`; otherwise it is a question | CLAUDE.md citation rules |
| C02 | citations | Open `[CITATION NEEDED]` placeholders | CLAUDE.md citation rule 1 |
| C03 | citations | Page number in an in-text citation (surname and year only) | G01 p. 60, U46 |
| T01 | tables | Table has a label | FC06 |
| T02 | tables | Table is referred to in the text before it appears | FC06 |
| T03 | tables | Header row marked, so it repeats on a new page | Template |
| T04 | tables | Source as one `Sumber:` line under the table (asked; no G01/G02 rule located) | Working convention |
| T05 | tables | No near-zero columns; fits the 14 cm text width | G01 p.58 margins |
| T06 | tables | Captions in one style (Title Case, no full stop) | Consistency |
| T07 | tables | No vertical lines | G01 p.59 IV.F |
| K01 | consistency | One spelling per term (asked: which form wins) | Consistency |
| K02 | consistency | Abbreviation written out at first use | EYD V |
| K03 | consistency | 89% / 88% are simulated examples and must say so | CLAUDE.md data rule 3 |
| K04 | consistency | Reliability, Aiken V/CVI, N-gain, practicality, effectiveness (asked) | Scope decision 2026-11-10 |
| K05 | consistency | MQTT or ESP32-CAM instead of MaixCAM2 + WebSocket (asked) | Project instructions |
| K06 | consistency | A score and its percentage disagree (`41/50 … 86%`); the fix is the arithmetic on the thesis's own numbers (asked) | CLAUDE.md data rule 7 |
| K07 | consistency | The same counted thing (ahli, butir, aspek, komponen …) given two different numbers; the fix uses the number found more often (asked) | Consistency |
| K08 | consistency | One abbreviation written out in two different ways; the fix uses the wording found more often (asked) | EYD V; consistency |
| K09 | consistency | Not a scan rule: contradictions Claude finds by reading changed text against the rest, loaded with `thesis_check.py propose` (see [check-consistency](../../.claude/skills/check-consistency/SKILL.md)) | Evidence quoted in the mark |

The template enforces two table rules itself, so they never need a mark: whole numbers in cells are right aligned (G01 p.59 IV.F), and a table caption sticks to its table instead of staying alone at the foot of a page.

## Limits

- The checks read the Typst sources, not the PDF. Page breaks and widths are judged by `make verify` plus looking at the rendered page.
- They do not judge argument, style or whether a source supports a claim. Those stay with Boris and his supervisor.
- BAB V and front matter are skipped unless named with `--files`.
