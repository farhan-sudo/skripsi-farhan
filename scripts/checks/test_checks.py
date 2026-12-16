"""Tests for the thesis checks: python3 -m unittest discover -s scripts/checks"""
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import ledger as L  # noqa: E402
import marks as M  # noqa: E402
import rules as R  # noqa: E402
import thesis_check  # noqa: E402
from typst_text import ROOT, parse  # noqa: E402

FIXTURE = """= BAB UJI

== Bagian

Robot ini memakai machine learning dan #emph[computer vision] untuk memilah sampah(Windrawan et al., 2024). Kata kata ini diulang.

Nilainya 3.5 dari 5 dan 82 % peserta menjawab. Sistem memakai MQTT untuk komunikasi.

#figure(
table(
  columns: (0.5fr, 0.003fr, 0.497fr,),
  [No], [], [Skor],
  [1], [], [12],
),
  caption: [rekap skor validasi.],
)

(Al-Ezzi & Ansari, 2022)
"""


def run_fixture(text=FIXTURE, groups=R.GROUPS):
    build = ROOT / "build"
    build.mkdir(exist_ok=True)
    with tempfile.NamedTemporaryFile("w", suffix=".typ", dir=build, delete=False, encoding="utf-8") as fh:
        fh.write(text)
    rel = str(Path(fh.name).relative_to(ROOT))
    try:
        found = R.run({rel: parse(rel)}, groups)
    finally:
        Path(fh.name).unlink()
    for f in found:
        f["fingerprint"] = L.fingerprint(f["check"], f["chapter"], f["quote"])
    return found


class Rules(unittest.TestCase):
    def setUp(self):
        self.found = run_fixture()
        self.ids = {f["check"] for f in self.found}

    def test_each_rule_fires_on_the_fixture(self):
        for check in ("F01", "F02", "F03", "F04", "F05", "C01", "T01", "T03", "T04", "T05", "T06", "K05"):
            self.assertIn(check, self.ids, check)

    def test_page_in_an_in_text_citation_is_caught(self):
        found = run_fixture("= BAB UJI\n\n== Bagian\n\nRobot membantu belajar #cite(<x>, supplement: [hlm. 12]). Lagi (#cite(<y>, form: none)Ariska et al., 2024, hlm. 422).\n\nTanpa halaman #cite(<x>).\n")
        self.assertEqual(sum(f["check"] == "C03" for f in found), 2)

    def test_italic_term_is_not_flagged(self):
        terms = [f["message"] for f in self.found if f["check"] == "F01"]
        self.assertTrue(any("machine learning" in t for t in terms))
        self.assertFalse(any("computer vision" in t for t in terms))

    def test_plain_citation_resolves_only_from_the_library(self):
        alezzi = [f for f in self.found if f["check"] == "C01" and "Al-Ezzi" in f["message"]][0]
        self.assertIn("#cite(<", alezzi["fix"]["with"])
        lib_ids = {r["id"] for r in R._library()}
        self.assertIn(alezzi["fix"]["with"].split("<")[1].split(">")[0], lib_ids)

    def test_every_finding_names_its_basis(self):
        for f in self.found:
            self.assertTrue(f["rule"] and f["basis"], f["check"])

    def test_real_thesis_scans_cleanly(self):
        found = thesis_check.collect(R.GROUPS, None)
        self.assertIsInstance(found, list)
        self.assertEqual(len({f["fingerprint"] for f in found}), len(found))
        self.assertFalse([f for f in found if f["chapter"] == "bab-5"], "BAB V drafting is disabled")


CROSS = """= BAB UJI

== Bagian

Hasil validasi ahli aplikasi adalah 41/50 atau 86% dari skor maksimum. Penilaian dilakukan oleh dua ahli.

Penilaian dilakukan oleh tiga ahli, yaitu per aspek. Tiga ahli menilai instrumen.

Convolutional Neural Network (CNN) dipakai. Di bagian lain Computer Network Node (CNN) dipakai.
"""


class CrossChecks(unittest.TestCase):
    def setUp(self):
        self.found = run_fixture(CROSS, ("consistency",))

    def test_score_that_disagrees_with_its_percentage_is_caught_with_the_arithmetic_fix(self):
        k06 = [f for f in self.found if f["check"] == "K06"]
        self.assertEqual(len(k06), 1)
        self.assertIn("82%", k06[0]["message"])
        self.assertEqual(k06[0]["question"]["on_yes"]["with"], "41/50 atau 82%")

    def test_same_count_written_two_ways_is_caught(self):
        k07 = [f for f in self.found if f["check"] == "K07"]
        self.assertEqual(len(k07), 1)
        self.assertEqual(k07[0]["question"]["on_yes"]["with"], "tiga ahli")

    def test_abbreviation_with_two_expansions_is_caught_but_a_plural_is_not(self):
        k08 = [f for f in self.found if f["check"] == "K08"]
        self.assertEqual(len(k08), 1)
        self.assertIn("CNN", k08[0]["message"])
        plural = run_fixture("= B\n\n== S\n\nConvolutional Neural Network (CNN) satu. Convolutional Neural Networks (CNN) dua.\n", ("consistency",))
        self.assertFalse([f for f in plural if f["check"] == "K08"])

    def test_notes_are_written_in_indonesian(self):
        for f in run_fixture() + self.found:
            issue = M.build_issue(f)
            self.assertIn("Aturan `", issue["body"])
            self.assertNotIn("Suggested fix", issue["body"])
            self.assertNotIn("Found by the thesis checks", issue["body"])
            self.assertNotRegex(f["message"], r"\b(is typed|is not|has no|does not|is written)\b")


class Ledger(unittest.TestCase):
    def finding(self, quote, check="F03", chapter="bab-2"):
        return {"check": check, "chapter": chapter, "file": f"thesis/typst/chapters/{chapter}.typ",
                "quote": quote, "fingerprint": L.fingerprint(check, chapter, quote)}

    def test_markup_case_and_spacing_do_not_change_the_fingerprint(self):
        a = L.fingerprint("F03", "bab-2", "Kata kata ini  diulang.")
        b = L.fingerprint("F03", "bab-2", "kata kata ini diulang")
        c = L.fingerprint("F03", "bab-2", "Kata kata ini \\- diulang")
        self.assertEqual(a, b)
        self.assertEqual(a, c)
        self.assertNotEqual(a, L.fingerprint("F03", "bab-3", "Kata kata ini diulang."))

    def test_known_findings_are_skipped_until_the_text_changes_materially(self):
        led = {"version": 1, "findings": {}}
        f = self.finding("Mahasiswa mempelajari materi materi pengelolaan sampah di laboratorium fisika.")
        L.record(led, f, issue=7, status="dismissed")
        self.assertIsNotNone(L.known(led, "F03", "bab-2", f["quote"]))
        self.assertIsNotNone(L.known(led, "F03", "bab-2", "Mahasiswa mempelajari materi materi pengelolaan sampah di laboratorium fisika!"))
        self.assertIsNone(L.known(led, "F03", "bab-2", "Dosen menjelaskan konsep konsep energi terbarukan kepada mahasiswa."))
        self.assertIsNone(L.known(led, "F02", "bab-2", f["quote"]), "another check is another finding")

    def test_sync_reads_status_from_issues(self):
        f = {**self.finding("Kata kata ini diulang."), "kind": "typo", "file": "thesis/typst/chapters/bab-2.typ",
             "startLine": 3, "endLine": 3, "section": "", "message": "m", "rule": "r", "basis": "b"}
        body = M.build_issue(f)["body"]
        led = {"version": 1, "findings": {}}
        cases = [
            ({"state": "open", "labels": []}, "open"),
            ({"state": "open", "labels": [{"name": "agent-ready"}]}, "accepted"),
            ({"state": "closed", "state_reason": "not_planned", "labels": []}, "dismissed"),
            ({"state": "closed", "labels": ["wont-fix"]}, "dismissed"),
            ({"state": "open", "labels": [{"name": "wont-fix"}, {"name": "agent-ready"}]}, "dismissed"),
            ({"state": "closed", "state_reason": "completed", "labels": []}, "resolved"),
        ]
        for issue, expected in cases:
            L.sync(led, [{"number": 9, "body": body, **issue}])
            self.assertEqual(led["findings"][f["fingerprint"]]["status"], expected)
        L.sync(led, [{"number": 10, "body": "a hand-made mark without check data", "state": "open", "labels": []}])
        self.assertEqual(len(led["findings"]), 1)

    def test_hand_made_mark_on_the_same_words_covers_a_finding(self):
        body = '<!-- review-mark {"v":1,"file":"thesis/typst/chapters/bab-1.typ","quote":"(Putri et al., 2025)","kind":"citation"} -->'
        hand = L.hand_marks([{"number": 27, "state": "open", "labels": [], "body": body}])
        f = {"file": "thesis/typst/chapters/bab-1.typ", "quote": "dalam kegiatan praktikum (Putri et al., 2025)"}
        self.assertEqual(L.covered_by_hand_mark(hand, f)["issue"], 27)
        self.assertIsNone(L.covered_by_hand_mark(hand, {**f, "file": "thesis/typst/chapters/bab-2.typ"}))

    def test_scan_skips_everything_once_recorded(self):
        found = thesis_check.collect(R.GROUPS, None)
        led = {"version": 1, "findings": {}}
        for f in found:
            L.record(led, f, issue=1, status="dismissed")
        self.assertFalse([f for f in thesis_check.collect(R.GROUPS, None) if not L.known(led, f["check"], f["chapter"], f["quote"])])


class Answers(unittest.TestCase):
    def test_classify(self):
        for text, kind in [("Ya", "yes"), ("ya.", "yes"), ("Iya benar", "yes"), ("yes", "yes"), ("Tidak", "no"),
                           ("bukan", "no"), ("", "unclear"), ("?", "unclear"), ("mungkin", "unclear"),
                           ("ya, tapi tabel ini dari Riduwan 2015", "explanation"),
                           ("Tabel ini saya susun sendiri dari kisi-kisi", "explanation")]:
            self.assertEqual(M.classify_answer(text), kind, text)

    def test_yes_applies_the_stored_fix_and_no_dismisses(self):
        mark = {"question": {"text": "Use X?", "yes_no": True, "on_yes": {"action": "replace", "find": "a", "with": "b"},
                             "on_no": {"action": "dismiss"}}}
        self.assertEqual(M.plan_for_answer(mark, "Ya")["do"], "apply")
        self.assertEqual(M.plan_for_answer(mark, "tidak")["do"], "dismiss")
        self.assertEqual(M.plan_for_answer(mark, "hmm")["do"], "ask")
        self.assertEqual(M.plan_for_answer(mark, "ya tapi hanya di BAB II saja")["do"], "write")

    def test_numbered_options_are_picked_by_number(self):
        mark = {"question": {"text": "Which? (1) A; (2) B", "yes_no": False, "options": ["id-a", "id-b"]}}
        self.assertEqual(M.plan_for_answer(mark, "2")["option"], "id-b")
        self.assertEqual(M.plan_for_answer(mark, "3")["do"], "ask")
        self.assertEqual(M.plan_for_answer(mark, "tidak ada")["do"], "ask")
        mark["question"]["on_none"] = {"action": "write", "instruction": "CITATION NEEDED"}
        self.assertEqual(M.plan_for_answer(mark, "Tidak ada.")["instruction"], "CITATION NEEDED")

    def test_open_question_needs_words_not_yes(self):
        mark = {"question": {"text": "Which page?", "yes_no": False}}
        self.assertEqual(M.plan_for_answer(mark, "ya")["do"], "ask")

    def test_answer_comes_from_borises_accept_comment_only(self):
        comments = [
            {"user": {"login": "PhysicsEDU-Boris"}, "body": M.ACCEPT_PREFIX + " Instruction from Boris:\n\nTidak"},
            {"user": {"login": "someone-else"}, "body": M.ACCEPT_PREFIX + " Instruction from Boris:\n\nYa"},
        ]
        self.assertEqual(M.answer_from_comments(comments), "Tidak")


class IssueFormat(unittest.TestCase):
    def test_issue_carries_the_mark_json_the_review_desk_reads(self):
        f = [x for x in run_fixture() if x.get("question")][0]
        issue = M.build_issue(f, commit="abc1234def")
        data = json.loads(L.MARK_JSON.search(issue["body"]).group(1))
        for key in ("file", "startLine", "endLine", "kind", "quote", "fingerprint", "check", "question"):
            self.assertIn(key, data)
        self.assertIn("review-mark", issue["labels"])
        self.assertNotIn("agent-ready", issue["labels"], "findings wait for Boris to accept them")
        self.assertIn("**Comment**\n\n", issue["body"])


if __name__ == "__main__":
    unittest.main()
