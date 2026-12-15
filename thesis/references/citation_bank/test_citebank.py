"""Tests for the citation bank: python3 -m unittest discover -s thesis/references/citation_bank"""
import contextlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import citebank as C  # noqa: E402

KEY = next(iter(C.reviewed_library()))


class Bank(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp()) / "bank.json"
        self.tmp.write_text(json.dumps({"version": 1, "page_prefix": "hlm.", "sources": {}}), encoding="utf-8")
        self.real, C.BANK = C.BANK, self.tmp

    def tearDown(self):
        C.BANK = self.real

    def run_cli(self, *args):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(io.StringIO()):
            code = C.main(list(args))
        return code, out.getvalue()

    def only_passage(self):
        return next(iter(C.load_bank()["sources"].values()))["passages"][0]

    def test_quote_paraphrase_insert_and_staleness(self):
        self.run_cli("add", KEY, "--page", "12", "--quote", "Kalimat asli   dari sumber.")
        pid = self.only_passage()["id"]
        _, out = self.run_cli("insert", pid)
        self.assertEqual(out.strip(), f"“Kalimat asli dari sumber.” #cite(<{KEY}>)")
        with self.assertRaises(SystemExit):
            self.run_cli("insert", pid, "--paraphrase")
        self.run_cli("paraphrase", pid, "--text", "Parafrase uji.")
        self.assertEqual(C.passage_state(self.only_passage()), "UNREVIEWED")
        _, out = self.run_cli("insert", pid, "--paraphrase")
        self.assertEqual(out.strip(), f"Parafrase uji #cite(<{KEY}>).")
        bank = C.load_bank()
        next(iter(bank["sources"].values()))["passages"][0]["quote"] = "Kalimat yang diubah."
        C.save_bank(bank)
        self.assertEqual(self.run_cli("check")[0], 1, "a paraphrase of an edited quote must fail the check")

    def test_delegated_review_is_not_labelled_as_boris(self):
        self.run_cli("add", KEY, "--page", "1", "--quote", "Teks.")
        pid = self.only_passage()["id"]
        self.run_cli("paraphrase", pid, "--text", "Parafrase.")
        self.run_cli("approve", pid, "--by-claude")
        self.assertEqual(self.only_passage()["paraphrase"]["label"], C.DELEGATED_LABEL)
        self.assertEqual(C.passage_state(self.only_passage()), "REVIEWED")

    def test_unknown_key_and_empty_quote_are_refused(self):
        with self.assertRaises(SystemExit):
            self.run_cli("add", "no-such-key", "--page", "1", "--quote", "x")
        with self.assertRaises(SystemExit):
            self.run_cli("add", KEY, "--page", "1", "--quote", "   ")

    def test_mendeley_note_needs_confirmation_before_a_paraphrase(self):
        self.run_cli("add", KEY, "--page", "4", "--quote", "Catatan Mendeley.", "--origin", "mendeley-note")
        pid = self.only_passage()["id"]
        with self.assertRaises(SystemExit):
            self.run_cli("paraphrase", pid, "--text", "x")
        self.run_cli("confirm", pid)
        self.run_cli("paraphrase", pid, "--text", "Parafrase.")
        self.assertEqual(C.passage_state(self.only_passage()), "UNREVIEWED")

    def test_long_quotes_become_block_quotes(self):
        self.run_cli("add", KEY, "--page", "7", "--quote", " ".join(["kata"] * 45))
        _, out = self.run_cli("insert", self.only_passage()["id"])
        self.assertTrue(out.startswith("#quote(block: true)["))

    def test_mendeley_highlights_without_text_are_not_invented(self):
        lib = C.reviewed_library()[KEY]
        ann = Path(tempfile.mkdtemp()) / "a.json"
        ann.write_text(json.dumps([
            {"document_id": "abcdef12", "title": lib["title"], "doi": lib["doi"], "type": "highlight", "text": None, "pages": [3]},
            {"document_id": "abcdef12", "title": lib["title"], "doi": lib["doi"], "type": "sticky_note", "text": "Catatan saya", "pages": [5]},
        ]), encoding="utf-8")
        _, out = self.run_cli("import-mendeley", str(ann))
        passages = C.load_bank()["sources"][KEY]["passages"]
        self.assertEqual([p["quote"] for p in passages], ["Catatan saya"])
        self.assertFalse(passages[0]["quote_checked"])
        self.assertIn("TEXT_UNAVAILABLE", out)


if __name__ == "__main__":
    unittest.main()
